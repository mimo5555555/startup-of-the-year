// The street parties of Chapter 7 in the four towns, in the REAL UI (docs/GAME_DESIGN.md §11.7). A player who finished the story while it had six
// chapters comes back on a party day: Chapter 7 opens (its first scene, its goals), the street is quiet (no party of another town, no friends gone,
// though it is a Saturday), the host's row is there and says what is missing. Everything ready: the street turns to the party and a toast says so; the
// goal card walks the player to the host; their conversation is played; the closing scene plays on the spot, under the fireworks where there are some;
// then the street is itself again and Chapter 8's newcomer is there. Last, a player done with all eight chapters opens the app on a party day: it is back.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/town-party.mjs [es|nl|de|ru ...] [--ar] [--phone]
import assert from 'node:assert/strict';
import { openTown, townPacks } from './_town.mjs';

const args = process.argv.slice(2);
const AR = args.includes('--ar');
const PHONE = args.includes('--phone');
const picked = args.filter((a) => /^(es|nl|de|ru)$/.test(a));
const PACKS = await townPacks();
/** a day of each town's party: a Saturday, King's Day */
const DAY = { es: '2027-01-02', nl: '2027-04-27', de: '2027-01-02', ru: '2027-01-02' };
const EVE = { es: '2027-01-01', nl: '2027-04-26', de: '2027-01-01', ru: '2027-01-01' };

async function visit(L) {
  const pack = PACKS[L];
  const party = pack.party;
  const lang = AR ? 'ar' : 'en';
  const t = await openTown('town-party', L, { ar: AR, phone: PHONE, now: `${DAY[L]}T18:00:00` });
  const { page, step, shot, sleep, game } = t;
  const chapter = (n) => pack.chapters.find((c) => c.n === n);
  const story = (n) => chapter(n).objectives.filter((o) => o.bonus === undefined && !o.dream);
  const filed = (...ns) => Object.fromEntries(ns.flatMap((n) => story(n).map((o) => [o.id, EVE[L]])));
  const beats = (...ns) => ns.flatMap((n) => [chapter(n).beats.open, chapter(n).beats.close]);
  const fest = () => page.evaluate(() => ({ on: window.__world.isFestival(), ...(window.__world.festivalInfo() ?? {}) }));
  const newcomer = Object.keys(pack.interactions).find((id) => pack.interactions[id].some((r) => r.id === { es: 'giulia_way', nl: 'tiago_weg', de: 'camila_weg', ru: 'arman_doroga' }[L]));
  const toastSays = (text) => page.waitForFunction((x) => document.querySelector('.toast')?.innerText.includes(x), text, { timeout: 8000, polling: 50 });
  const row = pack.interactions[party.host].find((r) => r.scenarioId === party.scenario);
  try {
    await t.onboard();

    // ---- back after the old ending: the story goes on ----
    await t.withSave((s) => {
      s.chapter = { ...s.chapter, n: 9, done: filed(1, 2, 3, 4, 5, 6), completed: [1, 2, 3, 4, 5, 6] };
      s.beats = beats(1, 2, 3, 4, 5, 6);
      s.clock = { ...s.clock, lastLocalDate: EVE[L] };
    });
    await page.waitForSelector('.panel [data-beat], .panel.beat, .panel', { timeout: 20000 });
    await page.waitForFunction(() => window.__lw.useStore.getState().screen === 'beat', null, { timeout: 20000 });
    await shot('1-chapter-7-opens');
    await t.settle();
    let g = await game();
    assert.equal(g.chapter.n, 7, 'the story goes on with Chapter 7');
    assert.deepEqual(g.chapter.completed, [1, 2, 3, 4, 5, 6]);
    await page.waitForSelector('.hud-track');
    const card = await page.locator('.hud-track').innerText();
    assert.ok(card.replace(/\s+/g, ' ').includes(story(7)[0].text[lang].replace(/\s+/g, ' ')), `the goal card has the first goal of Chapter 7 (${card})`);
    let f = await fest();
    assert.equal(f.on, false, 'no party before the preparations, though it is its day of the week');
    assert.deepEqual(f.guests ?? [], [], 'nobody has gone anywhere');
    assert.equal(await page.evaluate((id) => window.__world.approachPoint(id), newcomer), null, `${newcomer} is not in town yet`);
    await t.meet(party.host);
    await page.locator('.talk-btn').click();
    await page.waitForSelector(`[data-opt="${row.id}"]`);
    const locked = await page.locator(`[data-opt="${row.id}"]`).innerText();
    assert.ok(locked.includes(row.lockNote[lang]), `the party's row says what is missing (${locked})`);
    await sleep(300);
    await shot('2-what-is-missing');
    await t.check('the host’s list');
    await page.keyboard.press('Escape');
    await t.go('world');
    step('Chapter 7 is on, the street is quiet, the host’s row says what is missing');

    // ---- everything ready: the party begins ----
    const last = story(7).find((o) => o.pred.k === 'purchases');
    await page.evaluate(
      ({ done, n }) => {
        const s = window.__lw.getGame();
        window.__lw.useGame.getState().setGame({ ...s, chapter: { ...s.chapter, done: { ...s.chapter.done, ...done } }, stats: { ...s.stats, purchases: n } });
        window.__lw.dispatch({ t: 'day_observed', nowMs: Date.now() });
      },
      { done: Object.fromEntries(story(7).filter((o) => o.id !== last.id && o.pred.id !== party.scenario).map((o) => [o.id, EVE[L]])), n: last.pred.n },
    );
    await toastSays(party.starts[lang]);
    f = await fest();
    assert.equal(f.on, true, 'the party is on');
    assert.deepEqual([...f.guests].sort(), [party.host, ...party.guests].sort(), 'with the three friends');
    await sleep(2500);
    await shot('3-the-street');
    step('the party has begun, and a toast said so');

    // ---- the goal card walks there ----
    await page.locator('.hud-track').click();
    await page.waitForFunction(() => window.__world.walking, null, { timeout: 8000 });
    await page.waitForFunction(() => !window.__world.walking, null, { timeout: 60000 });
    assert.equal(await page.evaluate(() => window.__world.nearby), party.host, 'the walk ends in front of the host');
    await sleep(600);
    await shot('4-at-the-party');
    await t.check('at the party');
    await t.talk(row.id);
    await page.waitForSelector('.convo', { timeout: 25000 });
    await page.waitForFunction(() => document.querySelectorAll('.sg').length > 0 && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
    await sleep(600);
    await shot('5-talking');
    await t.converse({ onDone: () => shot('6-done') });
    step('walked to the host and talked');

    // ---- the closing scene, on the spot ----
    await page.waitForFunction(() => window.__lw.useStore.getState().screen === 'beat', null, { timeout: 15000 });
    await page.waitForFunction((x) => (window.__world.festivalInfo()?.fireworks ?? false) === x, !!party.fireworks, { timeout: 8000 });
    f = await fest();
    assert.equal(f.on, true, 'the party is still on behind the closing scene');
    const spot = await page.evaluate(() => ({ me: window.__world.snapshot().player, stage: window.__world.district.festival.stage }));
    assert.ok(Math.hypot(spot.me.x - spot.stage.x, spot.me.z - spot.stage.z) < 0.3, `the player stands on the scene's spot (${JSON.stringify(spot)})`);
    await sleep(2500);
    await shot('7-closing');
    await t.check('the closing scene');
    await t.settle();
    await page.waitForFunction(() => !window.__world.isFestival(), null, { timeout: 10000 });
    g = await game();
    assert.equal(g.chapter.n, 8, 'Chapter 8 is on');
    f = await fest();
    assert.deepEqual(f.guests ?? [], [], 'the friends are home again');
    assert.ok(await page.evaluate((id) => window.__world.approachPoint(id), newcomer), `${newcomer} has come to town`);
    await sleep(2500);
    await shot('8-the-next-morning');
    step(`the closing scene played on the spot${party.fireworks ? ', under the fireworks' : ''}; the street is itself again, ${newcomer} is there`);

    // ---- all eight chapters done, a party day later ----
    await t.withSave((s) => {
      s.chapter = { ...s.chapter, n: 9, done: { ...s.chapter.done, ...filed(8) }, completed: [1, 2, 3, 4, 5, 6, 7, 8] };
      s.beats = [...new Set([...s.beats, ...beats(8)])];
      s.clock = { ...s.clock, lastLocalDate: EVE[L] };
    });
    await toastSays(party.back[lang]);
    await t.settle();
    assert.equal((await game()).chapter.n, 9, 'Free Walk after the ending');
    f = await fest();
    assert.equal(f.on, true, 'the party is back on its day');
    await t.go('quests');
    await page.waitForSelector('[data-freewalk][data-story-done="1"]', { timeout: 10000 });
    const ending = await page.locator('.qst-story-done').innerText();
    assert.ok(!/Sakura|ساكورا/.test(ending), `the ending is this town's (${ending})`);
    await shot('9-the-ending');
    await t.go('world');
    await t.meet(party.host);
    await t.talk(row.id);
    await page.waitForSelector('.prep, .convo', { timeout: 25000 });
    await t.check('the party again');
    step('all eight chapters done: the party is back on its day, and can be played again');
  } catch (e) {
    await shot('failed').catch(() => {});
    throw e;
  } finally {
    await t.browser.close();
  }
}

const langs = picked.length ? picked : ['es', 'nl', 'de', 'ru'];
const results = await Promise.allSettled(langs.map(visit));
const failed = results.flatMap((r, i) => (r.status === 'rejected' ? [[langs[i], r.reason]] : []));
for (const [L, e] of failed) console.error(`✗ [${L}]`, e);
if (failed.length) process.exit(1);
console.log(`town party e2e passed (${AR ? 'ar' : 'en'}, ${PHONE ? 'phone' : 'PC'}, ${langs.join(' ')})`);
