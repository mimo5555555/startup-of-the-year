// The shared world in the app (docs/SHARED_WORLD.md): opt-in, private, off until the learner starts one or accepts an invitation.
// This store holds what the screens show (status, who is in, chat, voice) and wires the connection (sharedSession.ts) to the 3D world
// (positions go straight to the world, ten times a second, without React) and to voice (voice.ts). Solo play never touches any of it:
// nothing connects until `host()` or `join()`.
import { create } from 'zustand';
import { CHAT_MAX, cleanName, cleanRoomCode, newPlayerId, newRoomCode, poseOf, type ChatLine, type ErrorCode, type MemberInfo, type Pose } from '../../../../api/_lib/worldproto';
import { apart, hearing, hearOf, towards, type Hear } from './hearing';
import { SharedSession, type SharedStatus, type WsLike } from './sharedSession';
import { VoiceMesh, type MicState, type PeerVoice } from './voice';

/** what the shared world needs from the 3D world (TokyoWorld implements it) */
export interface SharedWorldView {
  playerPose(): Pose;
  playerLook(): unknown;
  setRemote(pid: string, name: string, look: unknown): void;
  poseRemote(pid: string, pose: Pose): void;
  awayRemote(pid: string, away: boolean): void;
  sayRemote(pid: string, text: string): void;
  /** the player's own chat line, over their own head */
  sayOwn(text: string): void;
  removeRemote(pid: string): void;
  clearRemotes(): void;
}

export interface SharedMember {
  pid: string;
  name: string;
  place: string;
  voice: boolean;
  away: boolean;
  /** the voice connection with them (when both have voice on) */
  call: PeerVoice | null;
  /** how well their voice is heard from here, by distance (while this player's voice is on) */
  hear: Hear;
}

export interface SharedState {
  status: 'off' | SharedStatus;
  room: string | null;
  you: string;
  members: SharedMember[];
  chat: ChatLine[];
  unread: number;
  /** the newest line that came in while connected (what the relay remembered from before is not news) */
  news: ChatLine | null;
  mic: MicState;
  level: number;
  error: ErrorCode | 'unreachable' | null;
  /** the relay links its instances (Redis): friends on different server instances still meet */
  linked: boolean;
  /** an invitation from the address bar, waiting for the learner's yes */
  invite: { room: string; from: string } | null;
  /** the shared-world sheet is open */
  sheet: boolean;
  /** the chat over the street is open */
  chatOpen: boolean;
  openSheet(on: boolean): void;
  openChat(on: boolean): void;
  host(): void;
  join(room: string): void;
  leave(): void;
  retry(): void;
  say(text: string): boolean;
  voiceOn(): Promise<void>;
  voiceOff(): void;
  mute(on: boolean): void;
  readChat(): void;
  acceptInvite(): void;
  dismissInvite(): void;
}

const PID_KEY = 'lw.world.pid';
const ROOM_KEY = 'lw.world.room';
const URL_KEY = 'lw.world.url';
const CHAT_SHOWN = 50;
/** someone the relay does not name after a reconnect: how long they still count as on their way back (it may have restarted under both) */
const MISSING_MS = 10_000;

const ss = () => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};
const random = (n: number) => {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
};

/** this tab's player id: kept for the tab's life, so a reload or a dropped connection comes back as the same player */
function playerId(): string {
  const s = ss();
  const had = s?.getItem(PID_KEY);
  if (had && /^[a-z0-9]{8,24}$/.test(had)) return had;
  const id = newPlayerId(random);
  s?.setItem(PID_KEY, id);
  return id;
}

/** where the relay is: this site's /api/world (a test may point a tab at another relay) */
export function relayUrl(): string {
  let override: string | null = null;
  try {
    override = localStorage.getItem(URL_KEY);
  } catch {
    override = null;
  }
  if (override && /^wss?:\/\//.test(override)) return override;
  const { protocol, host } = location;
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/api/world`;
}

/** the address of an invitation: this page with the room and, for the welcome line only, the inviter's name */
export function inviteLink(room: string, from: string): string {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('world', room);
  if (from) u.searchParams.set('from', from);
  return u.toString();
}

/** An invitation in the address bar (?world=<code>&from=<name>), read once at start. */
export function inviteFromUrl(href: string): { room: string; from: string } | null {
  try {
    const u = new URL(href);
    const room = cleanRoomCode(u.searchParams.get('world'));
    return room ? { room, from: cleanName(u.searchParams.get('from')) } : null;
  } catch {
    return null;
  }
}

function dropInviteFromUrl() {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has('world')) return;
    u.searchParams.delete('world');
    u.searchParams.delete('from');
    history.replaceState(history.state, '', u.toString());
  } catch {
    // not in a browser
  }
}

interface Live {
  session: SharedSession;
  voice: VoiceMesh;
  timer: ReturnType<typeof setInterval>;
  /** the device came online, or the page is looked at again */
  wake(): void;
}

let world: SharedWorldView | null = null;
let live: Live | null = null;
let selfName = '';
/** a room to connect to once the 3D world is there (an invitation accepted, or a reload, before the street was drawn) */
let pending: string | null = null;
/** what is known of each other player, to draw them again in a world built anew */
const looks = new Map<string, unknown>();
const poses = new Map<string, Pose>();
/** the open-socket factory (tests replace it) */
let openSocket: ((url: string) => WsLike) | undefined;

const fallbackPose = (): Pose => ({ x: 0, z: 0, h: 0, m: 0, place: 'tokyo' });

export const useShared = create<SharedState>()((set, get) => {
  const members = new Map<string, SharedMember>();
  /** missing since the last welcome, and until when they are waited for */
  const missing = new Map<string, number>();
  /** how loud each player's voice is here right now, on its way to where their distance puts it */
  const loud = new Map<string, number>();
  const publish = () => set({ members: [...members.values()].sort((a, b) => a.name.localeCompare(b.name)) });
  const upsert = (m: MemberInfo) => {
    const had = members.get(m.pid);
    missing.delete(m.pid);
    members.set(m.pid, { pid: m.pid, name: m.name, place: m.place, voice: m.voice, away: m.away, call: had?.call ?? null, hear: had?.hear ?? 'none' });
    looks.set(m.pid, m.look);
    poses.set(m.pid, poseOf(m));
    world?.setRemote(m.pid, m.name, m.look);
    world?.poseRemote(m.pid, m);
    world?.awayRemote(m.pid, m.away);
    live?.voice.setRemote(m.pid, m.voice);
    // someone already here: their connection, or ours, was opened anew
    if (had) live?.voice.revive(m.pid);
  };
  const forget = (pid: string) => {
    missing.delete(pid);
    members.delete(pid);
    looks.delete(pid);
    poses.delete(pid);
    loud.delete(pid);
    world?.removeRemote(pid);
    live?.voice.setRemote(pid, false);
  };
  const addChat = (line: ChatLine) => {
    const chat = get().chat;
    if (chat.some((l) => l.id === line.id)) return;
    set({ chat: [...chat, line].slice(-CHAT_SHOWN), unread: line.pid === get().you ? get().unread : get().unread + 1, news: line });
    if (line.pid !== get().you) world?.sayRemote(line.pid, line.text);
    // "too many at once" is over as soon as a line of this player's gets through again
    else if (get().error === 'rate') set({ error: null });
  };

  function stop(status: 'off' | SharedStatus = 'off') {
    if (live) {
      clearInterval(live.timer);
      globalThis.removeEventListener?.('online', live.wake);
      globalThis.document?.removeEventListener('visibilitychange', live.wake);
      live.voice.dispose();
      live = null;
    }
    members.clear();
    missing.clear();
    looks.clear();
    poses.clear();
    loud.clear();
    pending = null;
    world?.clearRemotes();
    set({ status, members: [], mic: 'off', level: 0 });
  }

  function connect(room: string) {
    stop();
    const you = playerId();
    ss()?.setItem(ROOM_KEY, room);
    set({ status: 'connecting', room, you, chat: [], unread: 0, news: null, error: null, linked: false });
    // the others see this player's name, look and place from the first message: it waits for the street to be drawn
    if (!world) {
      pending = room;
      return;
    }
    let joined = false;
    const session: SharedSession = new SharedSession({
      url: relayUrl(),
      room,
      pid: you,
      name: selfName || 'Player',
      look: world?.playerLook() ?? null,
      pose: () => world?.playerPose() ?? fallbackPose(),
      voice: () => voice.on,
      open: openSocket,
      events: {
        status: (s) => {
          set({ status: s });
          if (s === 'failed' && !get().error) set({ error: 'unreachable' });
          // A call goes from player to player, so it goes on while the connection comes back. Given up, this player is out of the room.
          if (s === 'failed') live?.voice.disable();
        },
        welcome: (list, chat, linked) => {
          // The room as the relay has it now. Anyone missing has left meanwhile, or (a relay that restarted) is not back yet: they show as
          // reconnecting, and leave when they stay away.
          const ids = new Set(list.map((m) => m.pid));
          for (const m of members.values()) {
            if (ids.has(m.pid) || missing.has(m.pid)) continue;
            missing.set(m.pid, Date.now() + MISSING_MS);
            m.away = true;
            world?.awayRemote(m.pid, true);
          }
          for (const m of list) upsert(m);
          const seen = new Set(get().chat.map((l) => l.id));
          const missed = chat.filter((l) => !seen.has(l.id));
          // coming in, the lines from before are there to read; after a dropped connection, what was written meanwhile is news
          if (joined) for (const l of missed) addChat(l);
          else set({ chat: [...get().chat, ...missed].slice(-CHAT_SHOWN) });
          joined = true;
          set({ error: null, linked });
          publish();
        },
        join: (m) => {
          upsert(m);
          publish();
        },
        leave: (pid) => {
          forget(pid);
          publish();
        },
        away: (pid, away) => {
          const m = members.get(pid);
          if (!m) return;
          m.away = away;
          world?.awayRemote(pid, away);
          publish();
        },
        pose: (pid, p) => {
          const m = members.get(pid);
          if (!m) return;
          poses.set(pid, p);
          world?.poseRemote(pid, p);
          if (m.place !== p.place) {
            m.place = p.place;
            publish();
          }
        },
        chat: addChat,
        voice: (pid, on) => {
          const m = members.get(pid);
          if (!m) return;
          m.voice = on;
          live?.voice.setRemote(pid, on);
          publish();
        },
        rtc: (from, d) => void live?.voice.signal(from, d),
        error: (code) => set({ error: code }),
      },
    });
    const voice: VoiceMesh = new VoiceMesh({
      self: you,
      send: (to, d) => session.sendRtc(to, d),
      ice: async () => {
        const res = await fetch(relayUrl().replace(/^ws/, 'http'), { cache: 'no-store' });
        const body = (await res.json()) as { ice?: RTCIceServer[] };
        return Array.isArray(body.ice) && body.ice.length ? body.ice : [{ urls: ['stun:stun.l.google.com:19302'] }];
      },
      onPeer: (pid, state) => {
        const m = members.get(pid);
        if (!m) return;
        m.call = state;
        publish();
      },
      onMic: (mic) => {
        set({ mic });
        session.sendVoice(mic === 'on' || mic === 'muted');
      },
      onLevel: (level) => set({ level }),
    });
    /** voices by distance: ten times a second, each friend as loud as they are near */
    const listen = () => {
      const me = voice.on ? world?.playerPose() : null;
      if (!me) return;
      let changed = false;
      for (const m of members.values()) {
        const at = poses.get(m.pid);
        const goal = at ? hearing(apart(me, at)) : 0;
        const now = towards(loud.get(m.pid) ?? goal, goal);
        loud.set(m.pid, now);
        voice.setVolume(m.pid, now);
        const hear = hearOf(goal);
        changed ||= m.hear !== hear;
        m.hear = hear;
      }
      if (changed) publish();
    };
    const tick = () => {
      session.tick();
      listen();
      // (someone this player is still talking with has not left, whatever the relay knows)
      const gone = [...missing].filter(([pid, until]) => Date.now() > until && !voice.alive(pid));
      if (!gone.length) return;
      for (const [pid] of gone) forget(pid);
      publish();
    };
    const wake = () => {
      if (!globalThis.document?.hidden) session.wake();
    };
    globalThis.addEventListener?.('online', wake);
    globalThis.document?.addEventListener('visibilitychange', wake);
    live = { session, voice, timer: setInterval(tick, 100), wake };
    session.start();
  }

  return {
    status: 'off',
    room: null,
    you: '',
    members: [],
    chat: [],
    unread: 0,
    news: null,
    mic: 'off',
    level: 0,
    error: null,
    linked: false,
    invite: null,
    sheet: false,
    chatOpen: false,
    // (one of the two at a time: the sheet covers the street, the chat sits on it)
    openSheet(on) {
      set(on ? { sheet: true, chatOpen: false } : { sheet: false });
    },
    openChat(on) {
      if (on && get().status !== 'off') set({ chatOpen: true, sheet: false, unread: 0 });
      else set({ chatOpen: false });
    },
    host() {
      connect(newRoomCode(random));
    },
    join(room) {
      const code = cleanRoomCode(room);
      if (code) connect(code);
    },
    leave() {
      live?.voice.disable();
      live?.session.leave();
      pending = null;
      ss()?.removeItem(ROOM_KEY);
      stop('off');
      set({ room: null, chat: [], unread: 0, news: null, error: null, chatOpen: false });
    },
    retry() {
      const room = get().room;
      if (room) connect(room);
    },
    say(text) {
      const t = text.trim().slice(0, CHAT_MAX);
      const sent = !!t && !!live?.session.sendChat(t);
      // the player's own words over their own head, as the others see them
      if (sent) world?.sayOwn(t);
      return sent;
    },
    async voiceOn() {
      await live?.voice.enable();
    },
    voiceOff() {
      live?.voice.disable();
    },
    mute(on) {
      live?.voice.setMuted(on);
    },
    readChat() {
      set({ unread: 0 });
    },
    acceptInvite() {
      const inv = get().invite;
      set({ invite: null });
      dropInviteFromUrl();
      if (inv) connect(inv.room);
    },
    dismissInvite() {
      set({ invite: null });
      dropInviteFromUrl();
    },
  };
});

/**
 * Called by the world screen when the 3D world exists (and with null when it goes): the shared world draws the other players in it, and
 * reads this player's position and look from it. `name` is the learner's display name.
 */
export function attachSharedWorld(view: SharedWorldView | null, name: string) {
  world = view;
  selfName = cleanName(name);
  if (!view) return;
  // the players already known (a world rebuilt while connected) are drawn again, where they were
  for (const m of useShared.getState().members) {
    view.setRemote(m.pid, m.name, looks.get(m.pid) ?? null);
    const p = poses.get(m.pid);
    if (p) view.poseRemote(m.pid, p);
    view.awayRemote(m.pid, m.away);
  }
  // a room chosen before the street was there
  if (pending) {
    const room = pending;
    pending = null;
    useShared.getState().join(room);
  }
}

/** At start: an invitation in the address bar waits for a yes; a tab that was in a room (a reload) goes back in. */
export function bootShared() {
  if (typeof location === 'undefined') return;
  const inv = inviteFromUrl(location.href);
  const again = cleanRoomCode(ss()?.getItem(ROOM_KEY));
  if (inv && inv.room !== again) useShared.setState({ invite: inv });
  else if (again) {
    dropInviteFromUrl();
    useShared.getState().join(again);
  }
}

/** The voice calls' audio so far (bytes sent and received per player, and how loud each plays here): for the e2e test, which must see sound arrive. */
export const voiceStats = () => live?.voice.stats() ?? Promise.resolve({});

/** for the tests: replace the WebSocket (a fake relay) */
export function setSocketFactory(fn: ((url: string) => WsLike) | undefined) {
  openSocket = fn;
}
