// The daily job (api/daily.ts, `crons` in vercel.json) that keeps a free Redis database from being deleted for lack of use, with a fake way
// to Redis. Against a real Redis: tools/e2e/game/world-redis.mjs, part 8.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import vercel from '../../../vercel.json';
import { AGAIN_MS, askRedis, dailyJob } from '../../../api/daily';

const URL_ = 'rediss://default:hunter2@example-123.upstash.io:6379';
const CRON = 'vercel-cron/1.0';
const HOUR = 3_600_000;

/** the job over a pretend Redis that holds the time of the last run; `fail` makes it refuse */
function setUp(fail: () => Error | null = () => null) {
  /** what Redis was asked: a time written, or null for a read */
  const asked: Array<string | null> = [];
  const lines: string[] = [];
  const redis = { last: null as string | null };
  const job = dailyJob(
    async (url, run) => {
      expect(url).toBe(URL_);
      asked.push(run);
      const err = fail();
      if (err) throw err;
      if (run) redis.last = run;
      return redis.last;
    },
    (line) => lines.push(line),
  );
  return { asked, lines, redis, job };
}

describe('the daily job for the free Redis database', () => {
  it('is on the calendar once a day, which is all the free Vercel plan takes, and points at a function that exists', () => {
    expect(vercel.crons).toHaveLength(1);
    const { path, schedule } = vercel.crons[0]!;
    expect(existsSync(new URL(`../../..${path}.ts`, import.meta.url))).toBe(true);
    // one minute and one hour, every day (anything more often makes the whole deployment fail)
    expect(schedule).toMatch(/^([0-5]?\d) (1?\d|2[0-3]) \* \* \*$/);
    expect(Object.keys(vercel.functions)).toContain(`${path.slice(1)}.ts`);
  });

  it('writes the time into Redis once a day and says so in the log', async () => {
    const { asked, lines, job } = setUp();
    const days = ['2026-12-31T07:12:00.000Z', '2027-01-01T07:41:00.000Z', '2027-01-02T07:03:00.000Z'];
    for (const day of days) expect(await job('GET', URL_, CRON, Date.parse(day))).toEqual({ status: 200, body: { ok: true, redis: 'used', lastRun: day } });
    expect(asked).toEqual(days);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('[daily] redis answered, so the database counts as used (the daily run); last daily run: 2026-12-31T07:12:00.000Z');
  });

  it('a call by hand reads when Vercel last called, and is never taken for a run', async () => {
    const { asked, lines, redis, job } = setUp();
    expect((await job('GET', URL_, 'curl/8', 0)).body).toEqual({ ok: true, redis: 'used', lastRun: null });
    expect(asked).toEqual([null]);
    expect(lines[0]).toBe('[daily] redis answered, so the database counts as used (a call by hand); last daily run: none yet');
    // the run itself is another instance's: the next look, an hour later, finds it
    redis.last = '2026-12-31T07:12:00.000Z';
    expect((await job('GET', URL_, 'curl/8', AGAIN_MS)).body).toEqual({ ok: true, redis: 'used', lastRun: '2026-12-31T07:12:00.000Z' });
  });

  it('called over and over, asks Redis once an hour at most; the daily run counts by itself', async () => {
    const { asked, job } = setUp();
    for (let i = 0; i < 500; i++) expect((await job('GET', URL_, 'curl/8', i * 1000)).status).toBe(200);
    expect(asked).toHaveLength(1);
    for (let i = 0; i < 500; i++) await job('GET', URL_, CRON, 600_000 + i * 1000);
    expect(asked).toEqual([null, new Date(600_000).toISOString()]);
    // and a look right after it shows it
    expect((await job('GET', URL_, 'curl/8', 1_200_000)).body.lastRun).toBe(new Date(600_000).toISOString());
  });

  it('a Redis that does not take it: a failed run with the reason in the log, never the password, and the next call tries again', async () => {
    let down = true;
    const { asked, lines, job } = setUp(() => (down ? new Error('WRONGPASS invalid username-password pair hunter2') : null));
    expect(await job('GET', URL_, CRON, 0)).toEqual({ status: 503, body: { ok: false, redis: 'unreachable' } });
    expect(lines).toEqual(['[daily] redis did not answer (the daily run): WRONGPASS invalid username-password pair ***']);
    down = false;
    expect((await job('GET', URL_, CRON, 1000)).status).toBe(200);
    expect(asked).toHaveLength(2);
  });

  it('does nothing without a Redis, and answers GET only', async () => {
    const { asked, lines, job } = setUp();
    expect(await job('GET', undefined, CRON, 0)).toEqual({ status: 200, body: { ok: true, redis: 'off' } });
    expect((await job('POST', URL_, CRON, 0)).status).toBe(405);
    expect([asked, lines]).toEqual([[], []]);
  });

  it('gives up at once, with the reason, when nothing answers at the address', async () => {
    const t = Date.now();
    await expect(askRedis('redis://:hunter2@127.0.0.1:1', null)).rejects.toThrow(/ECONNREFUSED/);
    expect(Date.now() - t).toBeLessThan(2000);
  });
});
