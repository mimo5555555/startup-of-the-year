// The shared world's rooms (docs/SHARED_WORLD.md): who is in which private room, their last position, the recent chat, and the relaying
// between them. It knows nothing about WebSockets (api/world.ts hands it a `Sock` per connection) so the tests drive it with fakes.
//
// One relay process holds the rooms of the connections it serves. On Vercel a WebSocket stays on the function instance it opened on, and two
// friends can land on different instances: with a `Bus` (Redis pub/sub, api/_lib/worldbus.ts) the instances tell each other about joins,
// leaves, chat and voice signals, and forward positions only for rooms that really are split. Without one, everything stays in this
// instance's memory (fine for one instance, the local relay and the tests).
import {
  AWAY_GRACE_MS,
  CHAT_KEEP,
  ROOM_MAX,
  WORLD_PROTO,
  parseClientMsg,
  type ChatLine,
  type ErrorCode,
  type MemberInfo,
  type Pose,
  type ServerMsg,
} from './worldproto';

export interface Sock {
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

/** What one relay instance tells the others about a room. */
export type BusMsg =
  | { k: 'join'; m: MemberInfo }
  | { k: 'leave'; pid: string }
  | { k: 'away'; pid: string; away: boolean }
  | { k: 's'; pid: string; pose: Pose }
  | { k: 'chat'; line: ChatLine }
  | { k: 'voice'; pid: string; on: boolean }
  | { k: 'rtc'; from: string; to: string; d: unknown }
  | { k: 'who' }
  | { k: 'here'; members: MemberInfo[]; chat: ChatLine[] }
  | { k: 'hb'; pids: string[] };

export interface Bus {
  publish(room: string, from: string, msg: BusMsg): void;
  subscribe(room: string, fn: (from: string, msg: BusMsg) => void): () => void;
}

interface Member extends MemberInfo {
  /** this instance's socket for the player; null while away, and for a player on another instance */
  sock: Sock | null;
  /** the relay instance the player is connected to */
  inst: string;
  awaySince: number;
  /** a remote player: when another instance last vouched for them */
  seen: number;
}

interface Room {
  id: string;
  members: Map<string, Member>;
  chat: ChatLine[];
  unsub: (() => void) | null;
  /** the other instances that have this room, and when each was last heard from */
  remote: Map<string, number>;
  lastHb: number;
  emptySince: number;
}

export interface HubOptions {
  /** this instance's id (random by default) */
  inst?: string;
  bus?: Bus | null;
  now?: () => number;
  /** an id for a chat line */
  id?: () => string;
  /** rooms one instance keeps at most (memory guard) */
  maxRooms?: number;
}

export interface Conn {
  message(raw: string): void;
  close(): void;
}

const HELLO_WAIT_MS = 10_000;
const REMOTE_TTL_MS = 35_000;
const HB_MS = 10_000;
const EMPTY_KEEP_MS = 60_000;
/** positions per second one connection may send (the app sends 10) */
const STATE_BURST = 25;
/** chat lines in 5 s */
const CHAT_BURST = 5;
const BAD_LIMIT = 5;

const rand = () => Math.random().toString(36).slice(2, 10);

export function createHub(opts: HubOptions = {}) {
  const inst = opts.inst ?? rand() + rand();
  const bus = opts.bus ?? null;
  const now = opts.now ?? (() => Date.now());
  const newId = opts.id ?? (() => rand() + rand());
  const maxRooms = opts.maxRooms ?? 500;
  const rooms = new Map<string, Room>();
  const pending = new Map<Sock, number>();

  const send = (sock: Sock | null, msg: ServerMsg) => {
    if (!sock) return;
    try {
      sock.send(JSON.stringify(msg));
    } catch {
      // a socket closing under us: its close handler cleans up
    }
  };
  const info = (m: Member): MemberInfo => ({ pid: m.pid, name: m.name, look: m.look, x: m.x, z: m.z, h: m.h, m: m.m, place: m.place, voice: m.voice, away: m.away });
  /** to every player of the room connected here, but `except` */
  const local = (room: Room, msg: ServerMsg, except?: string) => {
    const json = JSON.stringify(msg);
    for (const m of room.members.values()) {
      if (m.sock && m.pid !== except) {
        try {
          m.sock.send(json);
        } catch {
          // closing
        }
      }
    }
  };
  const publish = (room: Room, msg: BusMsg) => bus?.publish(room.id, inst, msg);
  const localCount = (room: Room) => [...room.members.values()].filter((m) => m.inst === inst).length;

  function openRoom(id: string): Room | null {
    const had = rooms.get(id);
    if (had) return had;
    if (rooms.size >= maxRooms) return null;
    const room: Room = { id, members: new Map(), chat: [], unsub: null, remote: new Map(), lastHb: 0, emptySince: 0 };
    rooms.set(id, room);
    if (bus) {
      room.unsub = bus.subscribe(id, (from, msg) => fromBus(room, from, msg));
      // anyone else with this room says who is there (and its chat)
      publish(room, { k: 'who' });
    }
    return room;
  }

  function closeRoom(room: Room) {
    room.unsub?.();
    rooms.delete(room.id);
  }

  function remove(room: Room, pid: string, tellBus: boolean) {
    if (!room.members.delete(pid)) return;
    local(room, { t: 'leave', pid });
    if (tellBus) publish(room, { k: 'leave', pid });
    if (room.members.size === 0) room.emptySince = now();
  }

  function fromBus(room: Room, from: string, msg: BusMsg) {
    if (from === inst || rooms.get(room.id) !== room) return;
    const t = now();
    room.remote.set(from, t);
    switch (msg.k) {
      case 'who': {
        const mine = [...room.members.values()].filter((m) => m.inst === inst).map(info);
        if (mine.length) publish(room, { k: 'here', members: mine, chat: room.chat });
        break;
      }
      case 'here': {
        // a roll call: never displaces a player connected here (only a new connection elsewhere, a `join`, does)
        for (const m of msg.members) if (room.members.get(m.pid)?.inst !== inst) upsertRemote(room, from, m, t);
        if (msg.chat.length > room.chat.length) room.chat = msg.chat.slice(-CHAT_KEEP);
        break;
      }
      case 'join':
        upsertRemote(room, from, msg.m, t);
        break;
      case 'leave': {
        const m = room.members.get(msg.pid);
        if (m && m.inst === from) remove(room, msg.pid, false);
        break;
      }
      case 'away': {
        const m = room.members.get(msg.pid);
        if (m && m.inst === from) {
          m.away = msg.away;
          m.seen = t;
          local(room, { t: 'away', pid: msg.pid, away: msg.away });
        }
        break;
      }
      case 's': {
        const m = room.members.get(msg.pid);
        if (m && m.inst === from) {
          Object.assign(m, msg.pose);
          m.seen = t;
          local(room, { t: 's', pid: msg.pid, ...msg.pose });
        }
        break;
      }
      case 'chat':
        if (!room.chat.some((l) => l.id === msg.line.id)) {
          room.chat = [...room.chat, msg.line].slice(-CHAT_KEEP);
          local(room, { t: 'chat', line: msg.line });
        }
        break;
      case 'voice': {
        const m = room.members.get(msg.pid);
        if (m && m.inst === from) {
          m.voice = msg.on;
          local(room, { t: 'voice', pid: msg.pid, on: msg.on });
        }
        break;
      }
      case 'rtc': {
        const m = room.members.get(msg.to);
        if (m?.sock) send(m.sock, { t: 'rtc', from: msg.from, d: msg.d });
        break;
      }
      case 'hb':
        for (const pid of msg.pids) {
          const m = room.members.get(pid);
          if (m && m.inst === from) m.seen = t;
        }
        break;
    }
  }

  /** a player another instance serves: added, or updated (a reconnect that landed there takes over from here) */
  function upsertRemote(room: Room, from: string, mi: MemberInfo, t: number) {
    const had = room.members.get(mi.pid);
    if (had?.sock) {
      // the same player connected again on the other instance: this connection is stale
      send(had.sock, { t: 'error', code: 'replaced' });
      had.sock.close(4001, 'replaced');
    }
    const m: Member = { ...mi, sock: null, inst: from, awaySince: 0, seen: t };
    room.members.set(mi.pid, m);
    local(room, { t: 'join', m: info(m) });
  }

  function connect(sock: Sock): Conn {
    pending.set(sock, now());
    let room: Room | null = null;
    let pid: string | null = null;
    let bad = 0;
    const stateTimes: number[] = [];
    const chatTimes: number[] = [];

    const fail = (code: ErrorCode, close = true) => {
      send(sock, { t: 'error', code });
      if (close) sock.close(code === 'version' ? 4002 : code === 'full' ? 4003 : 4000, code);
    };
    const within = (list: number[], windowMs: number, max: number) => {
      const t = now();
      while (list.length && t - list[0] > windowMs) list.shift();
      if (list.length >= max) return false;
      list.push(t);
      return true;
    };
    const me = () => (room && pid ? room.members.get(pid) ?? null : null);

    return {
      message(raw: string) {
        const msg = parseClientMsg(raw);
        if (!msg) {
          if (++bad >= BAD_LIMIT) fail('bad');
          else send(sock, { t: 'error', code: 'bad' });
          return;
        }
        if (msg.t === 'ping') return send(sock, { t: 'pong' });
        if (msg.t === 'hello') {
          if (room) return;
          if (msg.v !== WORLD_PROTO) return fail('version');
          const r = openRoom(msg.room);
          if (!r) return fail('full');
          const had = r.members.get(msg.pid);
          if (!had && r.members.size >= ROOM_MAX) {
            if (r.members.size === 0) closeRoom(r);
            return fail('full');
          }
          if (had?.sock && had.sock !== sock) {
            // the same player again (a reconnect before the old socket timed out, or a second tab with the same id)
            send(had.sock, { t: 'error', code: 'replaced' });
            had.sock.close(4001, 'replaced');
          }
          pending.delete(sock);
          room = r;
          pid = msg.pid;
          const m: Member = { pid: msg.pid, name: msg.name, look: msg.look, ...msg.pose, voice: had?.voice ?? false, away: false, sock, inst, awaySince: 0, seen: now() };
          r.members.set(msg.pid, m);
          r.emptySince = 0;
          send(sock, {
            t: 'welcome',
            you: msg.pid,
            room: r.id,
            members: [...r.members.values()].filter((x) => x.pid !== msg.pid).map(info),
            chat: r.chat,
            shared: !!bus,
          });
          // the others: a new player, or the same one back (the app treats a join of someone it knows as an update)
          local(r, { t: 'join', m: info(m) }, msg.pid);
          publish(r, { k: 'join', m: info(m) });
          return;
        }
        const m = me();
        if (!room || !m || m.sock !== sock) return;
        switch (msg.t) {
          case 's': {
            if (!within(stateTimes, 1000, STATE_BURST)) return;
            const pose: Pose = { x: msg.x, z: msg.z, h: msg.h, m: msg.m, place: msg.place };
            Object.assign(m, pose);
            local(room, { t: 's', pid: m.pid, ...pose }, m.pid);
            // positions cross instances only for a room that really is split (the usual case is one instance: no Redis traffic)
            if (room.remote.size) publish(room, { k: 's', pid: m.pid, pose });
            return;
          }
          case 'chat': {
            if (!within(chatTimes, 5000, CHAT_BURST)) return fail('rate', false);
            const line: ChatLine = { id: newId(), pid: m.pid, name: m.name, text: msg.text, at: now() };
            room.chat = [...room.chat, line].slice(-CHAT_KEEP);
            local(room, { t: 'chat', line });
            publish(room, { k: 'chat', line });
            return;
          }
          case 'voice':
            if (m.voice === msg.on) return;
            m.voice = msg.on;
            local(room, { t: 'voice', pid: m.pid, on: msg.on }, m.pid);
            publish(room, { k: 'voice', pid: m.pid, on: msg.on });
            return;
          case 'rtc': {
            const to = room.members.get(msg.to);
            if (!to || to.pid === m.pid) return;
            if (to.sock) send(to.sock, { t: 'rtc', from: m.pid, d: msg.d });
            else if (to.inst !== inst) publish(room, { k: 'rtc', from: m.pid, to: to.pid, d: msg.d });
            return;
          }
          case 'bye': {
            const r = room;
            room = null;
            remove(r, m.pid, true);
            sock.close(1000, 'bye');
            return;
          }
        }
      },
      close() {
        pending.delete(sock);
        const m = me();
        if (!room || !m || m.sock !== sock) return;
        // dropped, not gone: the others see "reconnecting" until the grace period ends (a phone switching networks, a relay restart)
        m.sock = null;
        m.away = true;
        m.awaySince = now();
        local(room, { t: 'away', pid: m.pid, away: true });
        publish(room, { k: 'away', pid: m.pid, away: true });
      },
    };
  }

  /** Housekeeping, about once a second: drop the players who did not come back, the silent remote ones, empty rooms. */
  function tick() {
    const t = now();
    for (const [sock, since] of pending) {
      if (t - since > HELLO_WAIT_MS) {
        pending.delete(sock);
        sock.close(4000, 'no hello');
      }
    }
    for (const room of [...rooms.values()]) {
      for (const m of [...room.members.values()]) {
        if (m.inst === inst && m.away && t - m.awaySince > AWAY_GRACE_MS) remove(room, m.pid, true);
        else if (m.inst !== inst && t - m.seen > REMOTE_TTL_MS) remove(room, m.pid, false);
      }
      for (const [i, seen] of room.remote) if (t - seen > REMOTE_TTL_MS + 5000) room.remote.delete(i);
      const mine = [...room.members.values()].filter((m) => m.inst === inst && !m.away).map((m) => m.pid);
      if (bus && mine.length && room.remote.size && t - room.lastHb > HB_MS) {
        room.lastHb = t;
        publish(room, { k: 'hb', pids: mine });
      }
      // nobody connected here any more: this instance lets the room go (others keep theirs)
      if (localCount(room) === 0 && (room.members.size === 0 ? t - room.emptySince > EMPTY_KEEP_MS : true)) closeRoom(room);
    }
  }

  return {
    inst,
    shared: !!bus,
    connect,
    tick,
    /** for the tests and the health check */
    stats: () => ({ rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + localCount(r), 0) }),
    roomOf: (id: string) => {
      const r = rooms.get(id);
      return r ? { members: [...r.members.values()].map((m) => ({ ...info(m), local: m.inst === inst })), chat: r.chat } : null;
    },
  };
}

export type Hub = ReturnType<typeof createHub>;
