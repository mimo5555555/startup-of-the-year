// The daily job: once a day Vercel calls this address (`crons` in vercel.json), and it writes the time into the game's Redis. Upstash deletes
// a free database that gets no request for about 30 days, and a month in which nobody opens a shared world would be one
// (docs/SHARED_WORLD.md, "Plans"). A call by hand only reads that time: Vercel's free plan keeps an hour of logs, so this is how to see
// that the job runs by itself. (Reading and writing are commands that Upstash counts; the greetings of a new connection and PING are not.)
//
//   GET /api/daily  -> { ok, redis, lastRun }   'used': Redis answered, `lastRun` is when Vercel last called (null: not yet);
//                                               'off': no REDIS_URL, so nothing to keep;
//                                               'unreachable' (503, which Vercel shows as a failed run): the function's log says why
//
// Anybody can call it, so an instance asks Redis at most once an hour: calling it again and again does not use up the month's commands.
import type { IncomingMessage, ServerResponse } from 'node:http';
import Redis from 'ioredis';
import { redisErrorText } from './_lib/worldbus';

const KEY = 'lw:daily:last';
/** the time of the last run goes by itself when the job has been off for longer than this */
const KEEP_S = 60 * 86_400;
const TIMEOUT_MS = 5_000;
export const AGAIN_MS = 3_600_000;

/**
 * Over a connection of its own: writes `run` (the time of this scheduled run) when there is one, and answers with the time of the last run.
 * Rejects with the reason when Redis did not take it.
 */
export async function askRedis(url: string, run: string | null): Promise<string | null> {
  // one try: the next run is tomorrow, long before a month is over
  const redis = new Redis(url, { lazyConnect: true, connectTimeout: TIMEOUT_MS, commandTimeout: TIMEOUT_MS, retryStrategy: () => null });
  let reason: unknown = null; // (a failed connect() itself only says "Connection is closed.")
  redis.on('error', (err) => (reason ??= err));
  try {
    await redis.connect();
    if (run) {
      await redis.set(KEY, run, 'EX', KEEP_S);
      return run;
    }
    return await redis.get(KEY);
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
export function dailyJob(ask: (url: string, run: string | null) => Promise<string | null>, log: (line: string) => void) {
  let lastRun: string | null = null;
  const askedAt = { run: -Infinity, hand: -Infinity };
  return async (method: string, url: string | undefined, caller: string, now: number): Promise<Reply> => {
    if (method !== 'GET') return { status: 405, body: { error: 'method' } };
    if (!url) return { status: 200, body: { ok: true, redis: 'off' } };
    const by = caller.startsWith('vercel-cron/') ? 'run' : 'hand';
    if (now - askedAt[by] >= AGAIN_MS) {
      const who = by === 'run' ? 'the daily run' : 'a call by hand';
      try {
        lastRun = await ask(url, by === 'run' ? new Date(now).toISOString() : null);
      } catch (err) {
        log(`[daily] redis did not answer (${who}): ${redisErrorText(err, url)}`);
        return { status: 503, body: { ok: false, redis: 'unreachable' } };
      }
      askedAt[by] = now;
      log(`[daily] redis answered, so the database counts as used (${who}); last daily run: ${lastRun ?? 'none yet'}`);
    }
    return { status: 200, body: { ok: true, redis: 'used', lastRun } };
  };
}

const job = dailyJob(askRedis, (line) => console.log(line));

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const reply = await job(req.method ?? 'GET', process.env.REDIS_URL, String(req.headers['user-agent'] ?? ''), Date.now());
  res.statusCode = reply.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(reply.body));
}
