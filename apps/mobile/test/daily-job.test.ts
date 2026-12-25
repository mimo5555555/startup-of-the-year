// The daily job (api/daily.ts, `crons` in vercel.json) that keeps a free Redis database from being deleted for lack of use, with a fake way
// to Redis. Against a real Redis: tools/e2e/game/world-redis.mjs, part 8.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import vercel from '../../../vercel.json';
import { AGAIN_MS, dailyJob, sendOne } from '../../../api/daily';

const URL_ = 'rediss://default:hunter2@example-123.upstash.io:6379';
const CRON = 'vercel-cron/1.0';
const HOUR = 3_600_000;

function setUp(answer: () => Promise<void> = async () => undefined) {
  const sent: string[] = [];
  const lines: string[] = [];
  const job = dailyJob(
    (url) => {
      sent.push(url);
      return answer();
    },
    (line) => lines.push(line),
  );
  return { sent, lines, job };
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

  it('sends Redis one message a day and says so in the log', async () => {
    const { sent, lines, job } = setUp();
    for (let day = 0; day < 3; day++) expect(await job('GET', URL_, CRON, day * 24 * HOUR)).toEqual({ status: 200, body: { ok: true, redis: 'used' } });
    expect(sent).toEqual([URL_, URL_, URL_]);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('[daily] redis took the message, so the database counts as used (the daily run)');
  });

  it('called over and over, sends one message an hour at most', async () => {
    const { sent, lines, job } = setUp();
    for (let i = 0; i < 500; i++) expect((await job('GET', URL_, 'curl/8', i * 1000)).body).toEqual({ ok: true, redis: 'used' });
    expect(sent).toHaveLength(1);
    expect(lines).toEqual(['[daily] redis took the message, so the database counts as used (a call by hand)']);
    await job('GET', URL_, CRON, AGAIN_MS);
    expect(sent).toHaveLength(2);
  });

  it('a Redis that does not take it: a failed run with the reason in the log, never the password, and the next call tries again', async () => {
    let down = true;
    const { sent, lines, job } = setUp(async () => {
      if (down) throw new Error('WRONGPASS invalid username-password pair hunter2');
    });
    expect(await job('GET', URL_, CRON, 0)).toEqual({ status: 503, body: { ok: false, redis: 'unreachable' } });
    expect(lines).toEqual(['[daily] redis did not take the message (the daily run): WRONGPASS invalid username-password pair ***']);
    down = false;
    expect((await job('GET', URL_, CRON, 1000)).status).toBe(200);
    expect(sent).toHaveLength(2);
  });

  it('does nothing without a Redis, and answers GET only', async () => {
    const { sent, lines, job } = setUp();
    expect(await job('GET', undefined, CRON, 0)).toEqual({ status: 200, body: { ok: true, redis: 'off' } });
    expect((await job('POST', URL_, CRON, 0)).status).toBe(405);
    expect([sent, lines]).toEqual([[], []]);
  });

  it('gives up at once, with the reason, when nothing answers at the address', async () => {
    const t = Date.now();
    await expect(sendOne('redis://:hunter2@127.0.0.1:1')).rejects.toThrow(/ECONNREFUSED/);
    expect(Date.now() - t).toBeLessThan(2000);
  });
});
