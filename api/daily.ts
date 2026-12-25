// The daily job: once a day Vercel calls this address (`crons` in vercel.json), and it sends the game's Redis one message. Upstash deletes a
// free database that gets no request for about 30 days, and a month in which nobody opens a shared world would be one
// (docs/SHARED_WORLD.md, "Plans"). The message goes to a channel nobody listens to, so nothing is stored. It is a PUBLISH because the
// greetings of a new connection and PING are not commands that Upstash counts.
//
//   GET /api/daily  -> { ok, redis }   'used': Redis has had its message; 'off': no REDIS_URL, so nothing to keep;
//                                      'unreachable' (503, which Vercel shows as a failed run): the function's log says why
//
// Anybody can call it, so an instance sends at most one message an hour: calling it again and again does not use up the month's commands.
import type { IncomingMessage, ServerResponse } from 'node:http';
import Redis from 'ioredis';
import { redisErrorText } from './_lib/worldbus';

const CHANNEL = 'lw:daily';
const TIMEOUT_MS = 5_000;
export const AGAIN_MS = 3_600_000;

/** Sends Redis one message over a connection of its own; rejects with the reason when Redis did not take it. */
export async function sendOne(url: string): Promise<void> {
  // one try: the next run is tomorrow, long before a month is over
  const redis = new Redis(url, { lazyConnect: true, connectTimeout: TIMEOUT_MS, commandTimeout: TIMEOUT_MS, retryStrategy: () => null });
  let reason: unknown = null; // (a failed connect() itself only says "Connection is closed.")
  redis.on('error', (err) => (reason ??= err));
  try {
    await redis.connect();
    await redis.publish(CHANNEL, new Date().toISOString());
  } catch (err) {
    throw reason ?? err;
  } finally {
    redis.disconnect();
  }
}

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

/** The job, with its way to Redis and its log (the real ones below, fakes in the tests). */
export function dailyJob(send: (url: string) => Promise<void>, log: (line: string) => void) {
  let sentAt = -Infinity;
  return async (method: string, url: string | undefined, caller: string, now: number): Promise<Reply> => {
    if (method !== 'GET') return { status: 405, body: { error: 'method' } };
    if (!url) return { status: 200, body: { ok: true, redis: 'off' } };
    if (now - sentAt >= AGAIN_MS) {
      const by = caller.startsWith('vercel-cron/') ? 'the daily run' : 'a call by hand';
      try {
        await send(url);
      } catch (err) {
        log(`[daily] redis did not take the message (${by}): ${redisErrorText(err, url)}`);
        return { status: 503, body: { ok: false, redis: 'unreachable' } };
      }
      sentAt = now;
      log(`[daily] redis took the message, so the database counts as used (${by})`);
    }
    return { status: 200, body: { ok: true, redis: 'used' } };
  };
}

const job = dailyJob(sendOne, (line) => console.log(line));

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const reply = await job(req.method ?? 'GET', process.env.REDIS_URL, String(req.headers['user-agent'] ?? ''), Date.now());
  res.statusCode = reply.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(reply.body));
}
