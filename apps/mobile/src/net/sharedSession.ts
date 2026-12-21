// One player's connection to a shared world (docs/SHARED_WORLD.md): says hello, keeps the room's players in step, sends this player's
// position at most STATE_HZ times a second (only when it changed, and now and then while standing), and reconnects by itself as the
// same player after a dropped connection. No React here: the app's store (shared.ts) listens to the events.
import {
  IDLE_STATE_MS,
  STATE_HZ,
  WORLD_PROTO,
  parseServerMsg,
  type ChatLine,
  type ErrorCode,
  type MemberInfo,
  type Pose,
} from '../../../../api/_lib/worldproto';

export type SharedStatus = 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'failed';

export interface SessionEvents {
  status(s: SharedStatus): void;
  /** the room as the relay knows it (on every (re)connect: whoever is missing from `members` has left) */
  welcome(members: MemberInfo[], chat: ChatLine[], shared: boolean): void;
  /** someone joined, or came back, or changed their look */
  join(m: MemberInfo): void;
  leave(pid: string): void;
  away(pid: string, away: boolean): void;
  pose(pid: string, p: Pose): void;
  chat(line: ChatLine): void;
  voice(pid: string, on: boolean): void;
  rtc(from: string, d: unknown): void;
  error(code: ErrorCode): void;
}

/** the part of the browser's WebSocket used here (a fake one in the tests) */
export interface WsLike {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((e: unknown) => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code: number; reason?: string }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}

export interface SessionOptions {
  url: string;
  room: string;
  pid: string;
  name: string;
  look: unknown;
  /** this player's position now */
  pose(): Pose;
  events: Partial<SessionEvents>;
  open?: (url: string) => WsLike;
  now?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (h: unknown) => void;
}

const OPEN = 1;
/** waits before reconnecting: quick at first, then up to 10 s apart; after about two minutes the app stops and offers to try again */
const BACKOFF_MS = [400, 1000, 2000, 4000, 7000, 10_000];
const GIVE_UP_MS = 120_000;
const PING_MS = 15_000;
/** nothing heard for this long: the connection is dead even if the browser has not noticed (a phone that changed networks) */
const SILENT_MS = 40_000;
/** errors after which reconnecting cannot help */
const FINAL: readonly ErrorCode[] = ['full', 'version', 'replaced'];

export class SharedSession {
  status: SharedStatus = 'connecting';
  private ws: WsLike | null = null;
  private tries = 0;
  /** when the connection was lost (null: it is up) */
  private downSince: number | null = null;
  private retry: unknown = null;
  private ended = false;
  private lastSent: Pose | null = null;
  private lastSentAt = 0;
  private lastPingAt = 0;
  private lastHeard = 0;
  private now: () => number;
  private setT: (fn: () => void, ms: number) => unknown;
  private clearT: (h: unknown) => void;

  constructor(private o: SessionOptions) {
    this.now = o.now ?? (() => Date.now());
    this.setT = o.setTimeout ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearT = o.clearTimeout ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  }

  start() {
    this.ended = false;
    this.connect();
  }

  get connected() {
    return this.status === 'connected';
  }

  private setStatus(s: SharedStatus) {
    if (this.status === s) return;
    this.status = s;
    this.o.events.status?.(s);
  }

  private connect() {
    if (this.ended) return;
    const open = this.o.open ?? ((u: string) => new WebSocket(u) as unknown as WsLike);
    let ws: WsLike;
    try {
      ws = open(this.o.url);
    } catch {
      return this.dropped(0);
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.lastHeard = this.now();
      this.lastPingAt = this.now();
      const pose = this.o.pose();
      this.raw({ t: 'hello', v: WORLD_PROTO, room: this.o.room, pid: this.o.pid, name: this.o.name, look: this.o.look, pose });
      this.lastSent = pose;
      this.lastSentAt = this.now();
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      this.lastHeard = this.now();
      this.onMessage(e.data);
    };
    ws.onclose = (e) => {
      // a socket this session already replaced (or left) closing late changes nothing
      if (this.ws !== ws) return;
      this.ws = null;
      this.dropped(e.code);
    };
    ws.onerror = () => undefined;
  }

  private onMessage(data: unknown) {
    const msg = parseServerMsg(data);
    if (!msg) return;
    const ev = this.o.events;
    switch (msg.t) {
      case 'welcome':
        this.tries = 0;
        this.downSince = null;
        this.setStatus('connected');
        ev.welcome?.(msg.members, msg.chat, msg.shared);
        break;
      case 'join':
        ev.join?.(msg.m);
        break;
      case 'leave':
        ev.leave?.(msg.pid);
        break;
      case 'away':
        ev.away?.(msg.pid, msg.away);
        break;
      case 's':
        ev.pose?.(msg.pid, { x: msg.x, z: msg.z, h: msg.h, m: msg.m, place: msg.place });
        break;
      case 'chat':
        ev.chat?.(msg.line);
        break;
      case 'voice':
        ev.voice?.(msg.pid, msg.on);
        break;
      case 'rtc':
        ev.rtc?.(msg.from, msg.d);
        break;
      case 'error':
        ev.error?.(msg.code);
        if (FINAL.includes(msg.code)) this.end('failed');
        break;
      case 'pong':
        break;
    }
  }

  private dropped(code: number) {
    if (this.ended) return;
    // 4001: another connection of this player took over; 4002/4003: a newer app is needed, or the room is full
    if (code === 4001 || code === 4002 || code === 4003) return this.end('failed');
    const t = this.now();
    if (this.downSince === null) this.downSince = t;
    if (t - this.downSince > GIVE_UP_MS) return this.end('failed');
    this.setStatus(this.tries === 0 && this.status === 'connecting' ? 'connecting' : 'reconnecting');
    const wait = BACKOFF_MS[Math.min(this.tries, BACKOFF_MS.length - 1)];
    this.tries++;
    this.retry = this.setT(() => {
      this.retry = null;
      this.connect();
    }, wait);
  }

  private end(status: SharedStatus) {
    this.ended = true;
    if (this.retry) this.clearT(this.retry);
    this.retry = null;
    const ws = this.ws;
    this.ws = null;
    try {
      ws?.close(1000, 'end');
    } catch {
      // already closed
    }
    this.setStatus(status);
  }

  /** Try again after `failed` (the app's button). */
  retryNow() {
    if (!this.ended && this.status !== 'failed') return;
    this.tries = 0;
    this.downSince = null;
    this.status = 'connecting';
    this.o.events.status?.('connecting');
    this.start();
  }

  private raw(msg: unknown): boolean {
    const ws = this.ws;
    if (!ws || ws.readyState !== OPEN) return false;
    try {
      ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Called by the app about ten times a second: sends this player's position when it changed (or every IDLE_STATE_MS while standing),
   * pings the relay, and notices a connection that went silent.
   */
  tick() {
    if (this.ended || !this.ws || this.ws.readyState !== OPEN) return;
    const t = this.now();
    // (an open socket has been heard from: onopen sets lastHeard)
    if (t - this.lastHeard > SILENT_MS) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.close(4004, 'silent');
      } catch {
        // gone
      }
      return this.dropped(1006);
    }
    if (t - this.lastPingAt > PING_MS) {
      this.lastPingAt = t;
      this.raw({ t: 'ping' });
    }
    if (this.status !== 'connected' || t - this.lastSentAt < 1000 / STATE_HZ - 5) return;
    const p = this.o.pose();
    const a = this.lastSent;
    const changed = !a || a.place !== p.place || Math.abs(a.x - p.x) > 0.02 || Math.abs(a.z - p.z) > 0.02 || Math.abs(a.h - p.h) > 0.03 || Math.abs(a.m - p.m) > 0.2;
    if (!changed && t - this.lastSentAt < IDLE_STATE_MS) return;
    if (this.raw({ t: 's', ...p })) {
      this.lastSent = p;
      this.lastSentAt = t;
    }
  }

  sendChat(text: string): boolean {
    return this.raw({ t: 'chat', text });
  }

  sendVoice(on: boolean): boolean {
    return this.raw({ t: 'voice', on });
  }

  sendRtc(to: string, d: unknown): boolean {
    return this.raw({ t: 'rtc', to, d });
  }

  /** Leave on purpose: the others are told at once, and nothing reconnects. */
  leave() {
    if (this.ended) return;
    this.raw({ t: 'bye' });
    this.end('closed');
  }
}
