// The shared world's link between relay instances (api/_lib/worldhub.ts `Bus`): Redis pub/sub, one channel per room. Used only when
// REDIS_URL is set (Upstash for Redis from Vercel's Marketplace sets it); the hub sends positions over it only for a room whose players
// really are on different instances, so a normal session costs a handful of Redis commands (a join, a leave, chat, voice signals).
// Nothing is stored in Redis: no keys, only messages passing through.
import Redis from 'ioredis';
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
  /** ends both connections (the tests; a function instance simply goes away) */
  close(): void;
}

export function redisBus(url: string, log: (line: string) => void = (line) => console.warn(line)): RedisBus {
  const opts = { maxRetriesPerRequest: 2, connectTimeout: 5000, lazyConnect: false };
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
  const handlers = new Map<string, (from: string, msg: BusMsg) => void>();
  sub.on('message', (channel: string, payload: string) => {
    const fn = handlers.get(channel.slice(PREFIX.length));
    if (!fn) return;
    try {
      const { f, m } = JSON.parse(payload) as { f: string; m: BusMsg };
      if (typeof f === 'string' && m && typeof m === 'object') fn(f, m);
    } catch {
      // not ours
    }
  });
  return {
    // (after a disconnect() during a retry wait, ioredis can leave the status at 'reconnecting': hence `closed`)
    state: () => (closed ? 'down' : redisState(pub.status, sub.status)),
    close() {
      closed = true;
      pub.disconnect();
      sub.disconnect();
    },
    publish(room, from, msg) {
      pub.publish(PREFIX + room, JSON.stringify({ f: from, m: msg })).catch(() => undefined);
    },
    subscribe(room, fn) {
      handlers.set(room, fn);
      sub.subscribe(PREFIX + room).catch(() => undefined);
      return () => {
        handlers.delete(room);
        sub.unsubscribe(PREFIX + room).catch(() => undefined);
      };
    },
  };
}
