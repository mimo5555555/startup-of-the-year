// The shared world's link between relay instances (api/_lib/worldhub.ts `Bus`): Redis pub/sub, one channel per room. Used only when
// REDIS_URL is set (Upstash for Redis from Vercel's Marketplace sets it); the hub sends positions over it only for a room whose players
// really are on different instances, so a normal session costs a handful of Redis commands (a join, a leave, chat, voice signals).
// Nothing is stored in Redis: no keys, only messages passing through, so a message published while an instance is not listening is
// lost to it. So an instance that has just started, or whose connection was cut (a hosted Redis closes idle ones), first listens, is told so by
// `live`, and only then introduces itself to the others.
import Redis, { type RedisOptions } from 'ioredis';
import type { Bus, BusMsg } from './worldhub';

const PREFIX = 'lw:world:';
const ERROR_LOG_MS = 60_000;

/** What the health check (GET /api/world) says about the link: both connections up, on their way (or retrying), or given up. */
export type RedisState = 'connected' | 'connecting' | 'down';

/** From ioredis' connection statuses ('wait' | 'connecting' | 'connect' | 'ready' | 'reconnecting' | 'close' | 'end'). */
export function redisState(...statuses: string[]): RedisState {
  if (statuses.length && statuses.every((s) => s === 'ready')) return 'connected';
  if (statuses.some((s) => s === 'end')) return 'down';
  return 'connecting';
}

/** A Redis error for the function's log, without the password of the URL (Redis' own messages don't carry it, but never risk it). */
export function redisErrorText(err: unknown, url: string): string {
  let text = String((err as { message?: unknown } | null)?.message ?? err);
  let secret = '';
  try {
    secret = decodeURIComponent(new URL(url).password);
  } catch {
    // not a URL: nothing to hide
  }
  if (secret) text = text.split(secret).join('***');
  return text.slice(0, 300); // cut after hiding, so no piece of the password survives a cut
}

export interface RedisBus extends Bus {
  /** for the health check; costs no Redis command */
  state(): RedisState;
  /** waits for both connections to be up, `ms` at most */
  linked(ms: number): Promise<void>;
  /** ends both connections (the tests; a function instance simply goes away) */
  close(): void;
}

/** one open room */
interface Listener {
  fn(from: string, msg: BusMsg): void;
  live(): void;
  /** Redis has confirmed that the present connection listens to this room */
  on: boolean;
}

export function redisBus(url: string, log: (line: string) => void = (line) => console.warn(line)): RedisBus {
  const opts: RedisOptions = {
    connectTimeout: 5000,
    // a command without any answer for this long means a dead connection (an instance that was frozen, a lost route): it is opened again
    socketTimeout: 5000,
    // a connection that only listens sends nothing, so it is probed: a dead one is noticed, at no Redis command
    keepAlive: 15_000,
    // nothing waits for Redis or is sent late: whoever missed a message hears it all again when the link is up (`live`)
    enableOfflineQueue: false,
    autoResendUnfulfilledCommands: false,
    // (done here, room by room, to know when each one is really listened to)
    autoResubscribe: false,
  };
  const pub = new Redis(url, opts);
  const sub = new Redis(url, opts);
  // a Redis hiccup must not end the relay: the rooms keep working on this instance and the bus comes back with the connection. The
  // function's log (seen only by the project's owners) gets the reason, at most once a minute per connection.
  const lastLogged = { pub: 0, sub: 0 };
  let closed = false;
  const onError = (which: 'pub' | 'sub') => (err: unknown) => {
    const t = Date.now();
    if (t - lastLogged[which] < ERROR_LOG_MS) return;
    lastLogged[which] = t;
    log(`[world] redis (${which}): ${redisErrorText(err, url)}`);
  };
  pub.on('error', onError('pub'));
  sub.on('error', onError('sub'));
  // a command that Redis answers with a refusal (the plan's monthly limit, say) is worth a line too; one lost with its connection is not
  const refused = (which: 'pub' | 'sub') => (err: unknown) => {
    if ((err as { name?: unknown } | null)?.name === 'ReplyError') onError(which)(err);
  };

  const rooms = new Map<string, Listener>();
  const tell = (l: Listener) => {
    if (l.on && pub.status === 'ready') l.live();
  };
  const listen = (l: Listener, room: string) => {
    if (sub.status !== 'ready') return; // its 'ready' comes back to every open room
    sub.subscribe(PREFIX + room).then(() => {
      if (rooms.get(room) !== l) return;
      l.on = true;
      tell(l);
    }, refused('sub'));
  };
  sub.on('ready', () => rooms.forEach(listen));
  sub.on('close', () => rooms.forEach((l) => (l.on = false)));
  pub.on('ready', () => rooms.forEach(tell));
  sub.on('message', (channel: string, payload: string) => {
    const l = rooms.get(channel.slice(PREFIX.length));
    if (!l) return;
    try {
      const { f, m } = JSON.parse(payload) as { f: string; m: BusMsg };
      if (typeof f === 'string' && m && typeof m === 'object') l.fn(f, m);
    } catch {
      // not ours
    }
  });
  return {
    // (after a disconnect() during a retry wait, ioredis can leave the status at 'reconnecting': hence `closed`)
    state: () => (closed ? 'down' : redisState(pub.status, sub.status)),
    linked: (ms) =>
      new Promise((done) => {
        const up = () => closed || redisState(pub.status, sub.status) === 'connected';
        if (up()) return done();
        const end = () => {
          clearTimeout(timer);
          pub.off('ready', look);
          sub.off('ready', look);
          done();
        };
        const look = () => {
          if (up()) end();
        };
        const timer = setTimeout(end, ms);
        pub.on('ready', look);
        sub.on('ready', look);
      }),
    close() {
      closed = true;
      pub.disconnect();
      sub.disconnect();
    },
    publish(room, from, msg) {
      pub.publish(PREFIX + room, JSON.stringify({ f: from, m: msg })).catch(refused('pub'));
    },
    subscribe(room, fn, live) {
      const l: Listener = { fn, live, on: false };
      rooms.set(room, l);
      listen(l, room);
      return () => {
        if (rooms.get(room) !== l) return;
        rooms.delete(room);
        sub.unsubscribe(PREFIX + room).catch(() => undefined);
      };
    },
  };
}
