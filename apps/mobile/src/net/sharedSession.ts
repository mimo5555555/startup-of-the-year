// One player's connection to a shared world (docs/SHARED_WORLD.md): says hello, keeps the room's players in step, sends this player's
// position at most STATE_HZ times a second (only when it changed, and now and then while standing), and reconnects by itself as the
// same player after a dropped connection. The server ends every connection after a few minutes: before that, the next one is opened and
// takes over once it is welcomed, so nobody sees a gap. A chat line that a dying connection took with it is said again on the next one.
// No React here: the app's store (shared.ts) listens to the events.
import {
  IDLE_STATE_MS,
  STATE_HZ,
  WORLD_PROTO,
  cleanText,
  parseServerMsg,
  type ChatLine,
  type ClientMsg,
  type ErrorCode,
  type MemberInfo,
  type Pose,
  type ServerMsg,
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
  /** this player's microphone is on: told with every hello, so the others never see it wrong after a reconnect */
  voice?(): boolean;
  events: Partial<SessionEvents>;
  open?: (url: string) => WsLike;
  now?: () => number;
  random?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (h: unknown) => void;
}

/** what this session sends, a hello and the chat aside (those have their own ways) */
type Outgoing = Exclude<ClientMsg, { t: 'hello' | 'chat' }>;

const OPEN = 1;
/** waits before reconnecting: quick at first, then up to 10 s apart; after about two minutes the app stops and offers to try again */
const BACKOFF_MS = [400, 1000, 2000, 4000, 7000, 10_000];
const GIVE_UP_MS = 120_000;
const PING_MS = 15_000;
/** a ping without an answer for this long: the connection is dead even if the browser has not noticed (a phone that changed networks) */
const ANSWER_MS = 12_000;
/** a new connection that is not welcomed within this time is given up */
const WELCOME_MS = 20_000;
/** the next connection could not be opened: how soon to try again, while the present one lasts */
const RENEW_AGAIN_MS = 15_000;
/** the connection was cut while the next one was being opened: how long that may take before it is called a reconnect */
const GAP_MS = 1500;
/** errors after which reconnecting cannot help */
const FINAL: readonly ErrorCode[] = ['full', 'version', 'replaced'];

export class SharedSession {
  status: SharedStatus = 'connecting';
  /** the connection in use: welcomed, and not closed */
  private ws: WsLike | null = null;
  /** a connection being opened: the first, the one after a loss, or (`ws` still up) the one that will take over from it */
  private next: WsLike | null = null;
  private nextSince = 0;
  /** `next` has said hello while `ws` was up: the server answers there from now on, so what is said meanwhile waits for its welcome */
  private handing = false;
  /** when that was (a server that lets `ws` go shortly after means this, not another tab) */
  private handedAt = -Infinity;
  private held: Outgoing[] = [];
  /** this player's chat lines that have not come back from the server yet; `out`: sent on the connection in use */
  private unheard: { text: string; out: boolean }[] = [];
  /** the ids of those that did */
  private heard = new Set<string>();
  /** when to open the connection that takes over */
  private renewAt = Infinity;
  private tries = 0;
  /** when the connection was lost (null: it is up) */
  private downSince: number | null = null;
  private retry: unknown = null;
  private ended = false;
  private lastSent: Pose | null = null;
  private lastSentAt = 0;
  private lastPingAt = 0;
  /** the first ping without an answer (or anything else from the server) so far */
  private askedAt: number | null = null;
  private now: () => number;
  private random: () => number;
  private setT: (fn: () => void, ms: number) => unknown;
  private clearT: (h: unknown) => void;

  constructor(private o: SessionOptions) {
    this.now = o.now ?? (() => Date.now());
    this.random = o.random ?? Math.random;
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
    if (this.ended || this.next) return;
    const open = this.o.open ?? ((u: string) => new WebSocket(u) as unknown as WsLike);
    let ws: WsLike;
    try {
      ws = open(this.o.url);
    } catch {
      if (!this.ws) this.dropped(0);
      return;
    }
    this.next = ws;
    this.nextSince = this.now();
    ws.onopen = () => {
      if (this.next !== ws) return;
      const pose = this.o.pose();
      this.handing = !!this.ws;
      if (this.handing) this.handedAt = this.now();
      this.put(ws, { t: 'hello', v: WORLD_PROTO, room: this.o.room, pid: this.o.pid, name: this.o.name, look: this.o.look, pose, voice: this.o.voice?.() ?? false });
    };
    ws.onmessage = (e) => {
      const inUse = this.ws === ws;
      if (!inUse && this.next !== ws) return; // left behind
      const msg = parseServerMsg(e.data);
      if (!msg) return;
      if (inUse) this.askedAt = null;
      else if (msg.t === 'welcome') this.takeOver(ws);
      // While one connection takes over from another, neither's refusal ends the session: the server lets the old one go ('replaced') as
      // soon as the new one says hello, and when it refuses the new one the old one simply goes on. (It closes the one it refused: below.)
      if (msg.t === 'error' && msg.code !== 'rate' && this.ws && (this.next || (msg.code === 'replaced' && this.justHanded()))) return;
      this.onMessage(msg);
    };
    ws.onclose = (e) => {
      if (this.next === ws) this.nextFailed(e.code);
      else if (this.ws === ws) this.lost(e.code === 4001 && this.justHanded() ? 1006 : e.code);
    };
    ws.onerror = () => undefined;
  }

  /** A next connection said hello a moment ago (and came to nothing): the server let the present one go for it. */
  private justHanded() {
    return this.now() - this.handedAt < WELCOME_MS;
  }

  /** The connection in use is gone. A next one that is being opened takes over when it is welcomed. */
  private lost(code: number) {
    this.ws = null;
    this.downSince ??= this.now();
    if (!this.next) this.dropped(code);
  }

  /** `ws` was welcomed: it is the connection in use from now on, and the one before it is let go. */
  private takeOver(ws: WsLike) {
    const old = this.ws;
    this.ws = ws;
    this.next = null;
    this.handing = false;
    this.handedAt = -Infinity;
    this.lastPingAt = this.now();
    this.askedAt = null;
    this.lastSent = null; // (what was sent before may not have arrived: the position goes out again)
    this.shut(old, 1000, 'renewed');
  }

  /** The connection being opened came to nothing. */
  private nextFailed(code: number) {
    this.next = null;
    this.handing = false;
    if (!this.ws) return this.dropped(code);
    // the present one is still up: it goes on, and says what waited
    this.flush();
  }

  /** What waited for a connection goes out on the one in use. */
  private flush() {
    for (const m of this.held.splice(0)) this.raw(m);
    for (const l of this.unheard) l.out ||= this.putChat(l.text);
  }

  /** A chat line from the server: when it is this player's own, it has arrived. */
  private hear(line: ChatLine) {
    if (line.pid !== this.o.pid || this.heard.has(line.id)) return;
    this.heard.add(line.id);
    const i = this.unheard.findIndex((l) => l.text === line.text);
    if (i >= 0) this.unheard.splice(i, 1);
  }

  private shut(ws: WsLike | null, code: number, reason: string) {
    try {
      ws?.close(code, reason);
    } catch {
      // already closed
    }
  }

  private onMessage(msg: ServerMsg) {
    const ev = this.o.events;
    switch (msg.t) {
      case 'welcome':
        this.tries = 0;
        this.downSince = null;
        // (not to the second, so friends who came in together do not all renew at once)
        this.renewAt = msg.renew ? this.now() + msg.renew * (0.9 + 0.1 * this.random()) : Infinity;
        this.setStatus('connected');
        // (the lines the server got before the last connection ended are in its chat; the others are said again)
        msg.chat.forEach((l) => this.hear(l));
        for (const l of this.unheard) l.out = false;
        this.flush();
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
        this.hear(msg.line);
        ev.chat?.(msg.line);
        break;
      case 'voice':
        ev.voice?.(msg.pid, msg.on);
        break;
      case 'rtc':
        ev.rtc?.(msg.from, msg.d);
        break;
      case 'error':
        if (msg.code === 'rate') this.unheard.shift(); // (answered in order: the oldest one still unheard is the one refused)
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
    const [ws, next] = [this.ws, this.next];
    this.ws = this.next = null;
    this.handing = false;
    this.held = [];
    this.unheard = [];
    this.shut(ws, 1000, 'end');
    this.shut(next, 1000, 'end');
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

  /**
   * The device is online again, or the page is looked at again: a connection being waited for is tried at once, and one that may have died
   * meanwhile is asked.
   */
  wake() {
    if (this.ended) return;
    if (this.retry) {
      this.clearT(this.retry);
      this.retry = null;
      this.connect();
    } else this.lastPingAt = -Infinity;
  }

  private put(ws: WsLike, msg: ClientMsg): boolean {
    if (ws.readyState !== OPEN) return false;
    try {
      ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  private putChat(text: string): boolean {
    return !!this.ws && this.put(this.ws, { t: 'chat', text });
  }

  /** the next connection is about to take over, or is the only one left: what is said now waits for its welcome */
  private get waits(): boolean {
    return this.handing || (!this.ws && !!this.next && this.status === 'connected');
  }

  private raw(msg: Outgoing): boolean {
    if (this.waits) {
      if (msg.t === 's' || msg.t === 'ping') return false; // (old news by then)
      this.held.push(msg);
      return true;
    }
    return !!this.ws && this.put(this.ws, msg);
  }

  /**
   * Called by the app about ten times a second: sends this player's position when it changed (or every IDLE_STATE_MS while standing),
   * pings the relay, notices a connection that went silent, and opens the next one in time.
   */
  tick() {
    if (this.ended) return;
    const t = this.now();
    const { ws, next } = this;
    if (next && t - this.nextSince > WELCOME_MS) {
      this.nextFailed(1006);
      this.shut(next, 4004, 'silent');
    }
    if (!ws && this.status === 'connected' && this.downSince !== null && t - this.downSince > GAP_MS) this.setStatus('reconnecting');
    if (!ws || ws.readyState !== OPEN) return;
    if (this.askedAt !== null && t - this.askedAt > ANSWER_MS) {
      this.lost(1006);
      this.shut(ws, 4004, 'silent');
      return;
    }
    if (t >= this.renewAt) {
      this.renewAt = t + RENEW_AGAIN_MS;
      this.connect();
    }
    if (t - this.lastPingAt > PING_MS) {
      this.lastPingAt = t;
      if (this.raw({ t: 'ping' })) this.askedAt ??= t;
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

  /** Says a chat line; it is kept until the server has it, and said again on the next connection if this one dies first. */
  sendChat(text: string): boolean {
    const line = { text: cleanText(text), out: false };
    if (!line.text) return false;
    if (!this.waits && !(line.out = this.putChat(line.text))) return false;
    this.unheard.push(line);
    return true;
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
    if (this.ws) this.put(this.ws, { t: 'bye' });
    if (this.next) this.put(this.next, { t: 'bye' });
    this.end('closed');
  }
}
