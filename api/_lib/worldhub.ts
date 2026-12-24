// The shared world's rooms (docs/SHARED_WORLD.md): who is in which private room, their last position, the recent chat, and the relaying
// between them. It knows nothing about WebSockets (api/world.ts hands it a `Sock` per connection) so the tests drive it with fakes.
//
// One relay process holds the rooms of the connections it serves. On Vercel a WebSocket stays on the function instance it opened on, and two
// friends can land on different instances: with a `Bus` (Redis pub/sub, api/_lib/worldbus.ts) the instances tell each other about joins,
// leaves, chat and voice signals, and forward positions only for rooms that really are split. Without one, everything stays in this
// instance's memory (fine for one instance, the local relay and the tests).
//
// The bus keeps nothing: a message sent while an instance was not listening (it was starting, or Redis was away) never reaches it. So each
// instance says who it serves and asks the same of the others whenever its link comes up, and again when it hears of a player it does not
// know. The first player of a room that is new to an instance waits for those answers before they come in: they then find everyone there.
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

/** A player as the instances tell each other: `since` is when their connection was opened (a player who reconnects elsewhere is on two for a moment). */
export interface BusMember extends MemberInfo {
  since: number;
}

/** What one relay instance tells the others about a room. */
export type BusMsg =
  | { k: 'join'; m: BusMember }
  | { k: 'leave'; pid: string }
  | { k: 'away'; pid: string; away: boolean }
  | { k: 's'; pid: string; pose: Pose }
  | { k: 'chat'; line: ChatLine }
  | { k: 'voice'; pid: string; on: boolean }
  | { k: 'rtc'; from: string; to: string; d: unknown }
  /** asks every instance with this room for its `here` */
  | { k: 'who' }
  /** everyone the sender serves in this room, and its recent chat */
  | { k: 'here'; members: BusMember[]; chat: ChatLine[] }
  /** the sender still serves these players (a heartbeat) */
  | { k: 'hb'; pids: string[] };

export interface Bus {
  /** to every instance listening to this room; lost when the link is down */
  publish(room: string, from: string, msg: BusMsg): void;
  /**
   * Listens to a room. `live` is called each time the listening has really begun and publishing works: once at first, and again after every
   * lost connection. What the others said before that is lost.
   */
  subscribe(room: string, fn: (from: string, msg: BusMsg) => void, live: () => void): () => void;
}

interface Member extends BusMember {
  /** this instance's socket for the player; null while away, and for a player on another instance */
  sock: Sock | null;
  /** the relay instance the player is connected to */
  inst: string;
  /** connected here, but the other instances are still being asked who is there: not welcomed yet, and unknown to everyone else */
  waiting: boolean;
  awaySince: number;
  /** a remote player: when another instance last vouched for them */
  seen: number;
}

interface Room {
  id: string;
  members: Map<string, Member>;
  chat: ChatLine[];
  unsub: (() => void) | null;
  /** new here: the other instances are being asked who is there, and whoever comes in meanwhile waits */
  asking: boolean;
  /** when this instance last introduced itself */
  metAt: number;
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
  /** a one-time timer (the tests run it on their own clock) */
  later?: (fn: () => void, ms: number) => void;
  /** told to every player: open the next connection after about this many ms (the platform ends each one at its time limit) */
  renewMs?: number;
}

export interface Conn {
  message(raw: string): void;
  close(): void;
}

const HELLO_WAIT_MS = 10_000;
/** a room new to this instance: how long the others have to answer once they were asked, and how long a slow or absent Redis can hold it up */
export const ROLL_CALL_MS = 400;
export const ROLL_CALL_MAX_MS = 1200;
/** a missed message was noticed: introductions are repeated at most this often */
const MEET_AGAIN_MS = 3000;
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
  const later = opts.later ?? ((fn: () => void, ms: number) => void (setTimeout(fn, ms) as { unref?: () => void }).unref?.());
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
  const refuse = (sock: Sock, code: ErrorCode) => {
    send(sock, { t: 'error', code });
    sock.close(code === 'version' ? 4002 : code === 'full' ? 4003 : code === 'replaced' ? 4001 : 4000, code);
  };
  const info = (m: Member): MemberInfo => ({ pid: m.pid, name: m.name, look: m.look, x: m.x, z: m.z, h: m.h, m: m.m, place: m.place, voice: m.voice, away: m.away });
  const vouch = (m: Member): BusMember => ({ ...info(m), since: m.since });
  /** to every player of the room connected here, but `except` */
  const local = (room: Room, msg: ServerMsg, except?: string) => {
    const json = JSON.stringify(msg);
    for (const m of room.members.values()) {
      if (m.sock && !m.waiting && m.pid !== except) {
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
  /** some of the room's players are on another instance */
  const split = (room: Room) => {
    for (const m of room.members.values()) if (m.inst !== inst) return true;
    return false;
  };

  function openRoom(id: string): Room | null {
    const had = rooms.get(id);
    if (had) return had;
    if (rooms.size >= maxRooms) return null;
    const room: Room = { id, members: new Map(), chat: [], unsub: null, asking: !!bus, metAt: 0, lastHb: 0, emptySince: 0 };
    rooms.set(id, room);
    if (bus) {
      later(() => settle(room), ROLL_CALL_MAX_MS);
      room.unsub = bus.subscribe(
        id,
        (from, msg) => fromBus(room, from, msg),
        () => {
          if (rooms.get(id) !== room) return;
          meet(room);
          if (room.asking) later(() => settle(room), ROLL_CALL_MS);
        },
      );
    }
    return room;
  }

  /** Says who this instance serves, with the recent chat. */
  function rollCall(room: Room) {
    const members = [...room.members.values()].filter((m) => m.inst === inst && !m.waiting).map(vouch);
    if (members.length || room.chat.length) publish(room, { k: 'here', members, chat: room.chat });
  }

  /** Introduces this instance to the others that have the room, and asks them to do the same. */
  function meet(room: Room) {
    room.metAt = now();
    rollCall(room);
    publish(room, { k: 'who' });
  }

  /** The other instances have had their time to answer: whoever waited comes in. */
  function settle(room: Room) {
    if (!room.asking || rooms.get(room.id) !== room) return;
    room.asking = false;
    for (const m of [...room.members.values()]) if (m.waiting) enter(room, m);
  }

  /** A player connected here comes in: they are told who is there, and everyone there is told of them. */
  function enter(room: Room, m: Member) {
    const others = [...room.members.values()].filter((x) => x.pid !== m.pid && !x.waiting);
    if (others.length >= ROOM_MAX) {
      // (known only now: the room is full of players on other instances)
      room.members.delete(m.pid);
      if (m.sock) refuse(m.sock, 'full');
      return;
    }
    m.waiting = false;
    send(m.sock, { t: 'welcome', you: m.pid, room: room.id, members: others.map(info), chat: room.chat, shared: !!bus, ...(opts.renewMs ? { renew: opts.renewMs } : {}) });
    // the others: a new player, or the same one back (the app treats a join of someone it knows as an update)
    local(room, { t: 'join', m: info(m) }, m.pid);
    publish(room, { k: 'join', m: vouch(m) });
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
    /** a player `from` serves; when that is news here, a message was missed: everyone introduces themselves again */
    const theirs = (pid: string): Member | null => {
      const m = room.members.get(pid);
      if (m?.inst === from) {
        m.seen = t;
        return m;
      }
      if (t - room.metAt >= MEET_AGAIN_MS) meet(room);
      return null;
    };
    switch (msg.k) {
      case 'who':
        rollCall(room);
        break;
      case 'here': {
        // everyone that instance serves: a player it no longer names has left
        const named = new Set(msg.members.map((m) => m.pid));
        for (const m of [...room.members.values()]) if (m.inst === from && !named.has(m.pid)) remove(room, m.pid, false);
        for (const m of msg.members) upsertRemote(room, from, m, t);
        mergeChat(room, msg.chat);
        break;
      }
      case 'join':
        upsertRemote(room, from, msg.m, t);
        break;
      case 'leave':
        if (room.members.get(msg.pid)?.inst === from) remove(room, msg.pid, false);
        break;
      case 'away': {
        const m = theirs(msg.pid);
        if (!m) break;
        m.away = msg.away;
        local(room, { t: 'away', pid: msg.pid, away: msg.away });
        break;
      }
      case 's': {
        const m = theirs(msg.pid);
        if (!m) break;
        Object.assign(m, msg.pose);
        local(room, { t: 's', pid: msg.pid, ...msg.pose });
        break;
      }
      case 'chat':
        mergeChat(room, [msg.line]);
        break;
      case 'voice': {
        const m = theirs(msg.pid);
        if (!m) break;
        m.voice = msg.on;
        local(room, { t: 'voice', pid: msg.pid, on: msg.on });
        break;
      }
      case 'rtc': {
        const m = room.members.get(msg.to);
        if (m?.sock && !m.waiting) send(m.sock, { t: 'rtc', from: msg.from, d: msg.d });
        break;
      }
      case 'hb':
        msg.pids.forEach(theirs);
        break;
    }
  }

  /** a player another instance serves: added, or updated */
  function upsertRemote(room: Room, from: string, mi: BusMember, t: number) {
    const had = room.members.get(mi.pid);
    if (had && had.inst !== from) {
      // One player, two connections: they reconnected on another instance, and the older one is not cleared away yet. The newer counts (every
      // instance decides alike, whatever the order it hears of them), and one that has dropped never takes over from one that is alive here.
      if (had.since > mi.since || (had.since === mi.since && had.inst > from) || (had.sock && mi.away)) return;
      if (had.sock) refuse(had.sock, 'replaced');
    }
    const m: Member = { ...mi, sock: null, inst: from, waiting: false, awaySince: 0, seen: t };
    room.members.set(mi.pid, m);
    local(room, { t: 'join', m: info(m) });
  }

  /** Lines written on another instance: those this one does not have yet are kept in their order, and go to the players here. */
  function mergeChat(room: Room, lines: ChatLine[]) {
    const had = new Set(room.chat.map((l) => l.id));
    const fresh = lines.filter((l) => !had.has(l.id));
    if (!fresh.length) return;
    room.chat = [...room.chat, ...fresh].sort((a, b) => a.at - b.at).slice(-CHAT_KEEP);
    for (const line of fresh) if (room.chat.includes(line)) local(room, { t: 'chat', line });
  }

  function connect(sock: Sock): Conn {
    pending.set(sock, now());
    let room: Room | null = null;
    let pid: string | null = null;
    let bad = 0;
    const stateTimes: number[] = [];
    const chatTimes: number[] = [];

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
          if (++bad >= BAD_LIMIT) refuse(sock, 'bad');
          else send(sock, { t: 'error', code: 'bad' });
          return;
        }
        if (msg.t === 'ping') return send(sock, { t: 'pong' });
        if (msg.t === 'hello') {
          if (room) return;
          if (msg.v !== WORLD_PROTO) return refuse(sock, 'version');
          const r = openRoom(msg.room);
          if (!r) return refuse(sock, 'full');
          const had = r.members.get(msg.pid);
          if (!had && r.members.size >= ROOM_MAX) return refuse(sock, 'full');
          // the same player again (their next connection, one that dropped unnoticed, or a second tab with the same id)
          if (had?.sock && had.sock !== sock) refuse(had.sock, 'replaced');
          pending.delete(sock);
          room = r;
          pid = msg.pid;
          const t = now();
          const m: Member = { pid, name: msg.name, look: msg.look, ...msg.pose, voice: msg.voice ?? had?.voice ?? false, away: false, sock, inst, since: t, waiting: r.asking, awaySince: 0, seen: t };
          r.members.set(pid, m);
          r.emptySince = 0;
          if (!r.asking) enter(r, m);
          return;
        }
        const m = me();
        if (!room || !m || m.sock !== sock || (m.waiting && msg.t !== 'bye')) return;
        switch (msg.t) {
          case 's': {
            if (!within(stateTimes, 1000, STATE_BURST)) return;
            const pose: Pose = { x: msg.x, z: msg.z, h: msg.h, m: msg.m, place: msg.place };
            Object.assign(m, pose);
            local(room, { t: 's', pid: m.pid, ...pose }, m.pid);
            // positions cross instances only for a room that really is split (the usual case is one instance: no Redis traffic)
            if (split(room)) publish(room, { k: 's', pid: m.pid, pose });
            return;
          }
          case 'chat': {
            if (!within(chatTimes, 5000, CHAT_BURST)) return send(sock, { t: 'error', code: 'rate' });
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
        if (m.waiting) {
          // nobody has heard of them yet
          room.members.delete(m.pid);
          if (room.members.size === 0) room.emptySince = now();
          return;
        }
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
      if (bus && t - room.lastHb > HB_MS && split(room)) {
        const mine = [...room.members.values()].filter((m) => m.inst === inst && !m.away && !m.waiting).map((m) => m.pid);
        room.lastHb = t;
        if (mine.length) publish(room, { k: 'hb', pids: mine });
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
