// The shared world's link between relay instances (api/_lib/worldhub.ts `Bus`): Redis pub/sub, one channel per room. Used only when
// REDIS_URL is set (Upstash for Redis from Vercel's Marketplace sets it); the hub sends positions over it only for a room whose players
// really are on different instances, so a normal session costs a handful of Redis commands (a join, a leave, chat, voice signals).
import Redis from 'ioredis';
import type { Bus, BusMsg } from './worldhub';

const PREFIX = 'lw:world:';

export function redisBus(url: string): Bus {
  const opts = { maxRetriesPerRequest: 2, connectTimeout: 5000, lazyConnect: false };
  const pub = new Redis(url, opts);
  const sub = new Redis(url, opts);
  // a Redis hiccup must not end the relay: the rooms keep working on this instance and the bus comes back with the connection
  pub.on('error', () => undefined);
  sub.on('error', () => undefined);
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
