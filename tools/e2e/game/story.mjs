// The story by the goal card alone, in the REAL UI: a new player picks Spanish, Dutch, German or Russian and then only ever presses the goal
// card, "Talk" and the first reply option. Never a word saved, never a line typed: the story must lead on from the first hello, past breakfast,
// to the end of the chapter asked for (`--to`, 2 by default, 8 = the ending and Free Walk), all on one day. On a PC (1366x768, a mouse and no touch) or on a phone
// (--phone: 390x844, touch), in English or Arabic (--ar). On the way: every shop open from the first day, every reply option in sight and
// clickable with the mouse, the card always a story goal (never "Practise again"), the bonus goals in the Quests screen, the wallet = its
// ledger, no horizontal scroll, no console error; Chapter 7's party begins when everything is ready, with its people on the spot, and is over
// after its closing scene; Chapter 8's newcomer is not in town before it; after the ending a shop still sells. The first two goals are walked to, the others jumped to; a shift is played by its result
// (tools/e2e/game/jobs-eu.mjs plays the real one).
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/story.mjs [es|nl|de|ru ...] [--ar] [--phone] [--to=2] [--from=7]
// (without a language: es, nl, de; `--from`: the chapters before it are filed as played)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { launch } from '../browser.mjs';
import { assertNoConsoleErrors, assertNoHScroll, liveGame } from './_common.mjs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173/';
const args = process.argv.slice(2);
const AR = args.includes('--ar');
const PHONE = args.includes('--phone');
const TO = Number(args.find((a) => a.startsWith('--to='))?.slice(5) ?? 2);
const FROM = Number(args.find((a) => a.startsWith('--from='))?.slice(7) ?? 1);
const langs = args.filter((a) => /^(es|nl|de|ru)$/.test(a));
const shots = new URL('../shots/game/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });

// the packs the app plays, read from their source: which row of a person's list a goal means
const bundled = await build({ entryPoints: [new URL('../../../packages/content/src/index.ts', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' });
const content = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString('base64')}`);
const PACKS = { es: content.MADRID_PACK, nl: content.AMSTERDAM_PACK, de: content.BERLIN_PACK, ru: content.MOSCOW_PACK };

async function story(L) {
  const pack = PACKS[L];
  const LAST = Math.max(...pack.chapters.map((c) => c.n));
  const T0 = Date.now();
  const step = (m) => console.log(`• [${L}${AR ? ' ar' : ''} ${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
  const { browser, context, page, logs } = await launch({ width: PHONE ? 390 : 1366, height: PHONE ? 844 : 768, dpr: 1, mobile: PHONE, locale: AR ? 'ar-EG' : 'en-US' });
  // the app's own pauses (a person thinking, a toast) run four times as fast, so a chapter takes seconds; the 3D world keeps real time
  await context.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms = 0, ...a) => real(fn, ms > 100 ? ms / 4 : ms, ...a);
  });
  const tag = `story-${L}${AR ? '-ar' : ''}${PHONE ? '-phone' : ''}`;
  const shot = (n) => page.screenshot({ path: `${shots}${tag}-${n}.png` });
  const sleep = (ms) => page.waitForTimeout(ms);
  const screen = () => page.evaluate(() => window.__lw.useStore.getState().screen);
  const game = () => liveGame(page);

  /** closes what opens by itself: story beats (the first dream offered, no diary), culture cards */
  async function settle() {
    for (let i = 0, calm = 0; i < 160; i++) {
      if (await page.locator('.cul-scrim').count()) await page.locator('.cul-scrim .btn.primary').click();
      else if ((await screen()) === 'beat') await page.locator('.panel .btn.primary:not(:disabled), .panel [data-step=diary] [data-skip]').last().click({ timeout: 4000 }).catch(() => {});
      else if (++calm >= 4) return;
      else {
        await sleep(100);
        continue;
      }
      calm = 0;
      await sleep(120);
    }
    throw new Error('overlays did not clear');
  }
  async function check(where) {
    await assertNoHScroll(page, where);
    assertNoConsoleErrors(logs);
    const g = await game();
    assert.equal(g.wallet.cash + g.wallet.ic, pack.economy.startCash + g.totals.earned - g.totals.spent, `${where}: wallet = ledger totals`);
  }
  /** plays the conversation on screen with the first reply option not said yet until it is done */
  async function converse() {
    await page.waitForSelector('.prep, .convo', { timeout: 25000 });
    if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
    await page.waitForSelector('.convo', { timeout: 25000 });
    const said = new Set();
    for (let turn = 0; turn < 30; turn++) {
      await page.waitForFunction(() => (document.querySelectorAll('.sg').length > 0 || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
      if (await page.locator('.done-card').count()) break;
      const row = await page.evaluate(() => {
        const e = document.querySelector('.suggest');
        const r = e.getBoundingClientRect();
        const cut = [...e.children].filter((c) => c.getBoundingClientRect().right > r.right + 1 || c.getBoundingClientRect().left < r.left - 1);
        return { options: [...e.querySelectorAll('.sg')].map((c) => c.innerText.split('\n')[0]), cut: cut.map((c) => c.innerText.split('\n')[0]) };
      });
      // a phone swipes the row; with a mouse every option is in sight
      if (!PHONE) assert.deepEqual(row.cut, [], 'every reply option is in sight on a PC');
      const i = Math.max(0, row.options.findIndex((o) => !said.has(o)));
      said.add(row.options[i]);
      const n = await page.locator('.msg.char').count();
      await page.locator('.sg').nth(i).click();
      await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), n, { timeout: 40000 }).catch(() => {});
    }
    await page.waitForSelector('.done-card', { timeout: 10000 });
    await page.locator('.done-card .btn.primary').click();
    await page.waitForSelector('.feedback .dbf-card', { timeout: 25000 });
    await page.locator('.panel-foot .btn.primary').click();
    await sleep(300);
  }

  try {
    // ---- a new player ----
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForSelector('.onb');
    await page.getByRole('button', { name: AR ? 'العربية' : 'English' }).first().click();
    await page.locator(`[data-learn=${L}]`).click();
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.locator('.onb-foot .btn.primary').click()]);
    await page.waitForSelector('.onb');
    const next = () => page.locator('.onb-foot .btn.primary').click();
    await next();
    await page.fill('#name', 'Sam');
    await next();
    await next();
    await next();
    for (const i of [2, 4, 5]) await page.locator('.chips.wrap .chip').nth(i).click();
    await next();
    await page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 });
    // no tour, no voice and the light graphics: the run is about the story
    await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true, autoSpeak: false, graphics: 'low' }));
    await sleep(800);
    await settle();
    if (FROM > 1) {
      const before = pack.chapters.filter((c) => c.n < FROM);
      const played = {
        n: FROM,
        completed: before.map((c) => c.n),
        done: Object.fromEntries(before.flatMap((c) => c.objectives.filter((o) => o.bonus === undefined).map((o) => [o.id, 0]))),
        beats: before.flatMap((c) => [c.beats.open, c.beats.close]),
        purchases: Math.max(0, ...before.flatMap((c) => c.objectives.filter((o) => o.pred.k === 'purchases' && o.bonus === undefined).map((o) => o.pred.n))),
      };
      await page.evaluate(({ n, completed, done, beats, purchases }) => {
        const s = window.__lw.getGame();
        window.__lw.useGame.getState().setGame({ ...s, chapter: { ...s.chapter, n, completed, done }, beats, stats: { ...s.stats, purchases } });
        window.__lw.dispatch({ t: 'day_observed', nowMs: Date.now() });
      }, played);
      await settle();
    }
    const closed = await page.evaluate((ids) => ids.filter((id) => !window.__world.isShopOpen(id)), pack.shops.map((s) => s.id));
    assert.deepEqual(closed, [], 'every shop is open on the first day');
    const party = pack.party;
    const people = await page.evaluate((ids) => ids.filter((id) => !window.__world.approachPoint(id)), Object.keys(pack.interactions));
    assert.equal(people.length, 1, `one person is not in town yet, Chapter 8's newcomer (${people.join(', ')})`);
    step(`a new player on the street, every shop open, ${people[0]} not in town yet`);

    // ---- goal after goal ----
    const day = (await game()).clock.dayIndex;
    let walks = 0;
    let chapter = FROM;
    const story = [];
    let partied = false;
    for (let k = 0; k < 100; k++) {
      await settle();
      const g = await game();
      // the street turns to the party when the host's row opens, and back when the chapter's closing scene is over
      const fest = await page.evaluate(() => window.__world.isFestival());
      if (fest !== partied) {
        if (fest) {
          assert.equal(g.chapter.n, party.chapter, 'the party begins in its chapter');
          const far = await page.evaluate(({ who, to }) => {
            const at = Object.fromEntries(window.__world.actors().map((a) => [a.id, a.home]));
            return who.filter((id) => Math.hypot(at[id].x - at[to].x, at[id].z - at[to].z) > 20);
          }, { who: party.guests, to: party.host });
          assert.deepEqual(far, [], 'the friends are at the party');
          await shot('party');
          step(`the party has begun: ${party.host}, ${party.guests.join(', ')}`);
        } else {
          assert.ok(g.chapter.n > party.chapter && g.beats.includes(party.beat), 'the party is over after its closing scene');
          assert.deepEqual(await page.evaluate((ids) => ids.filter((id) => !window.__world.approachPoint(id)), people), [], 'the newcomer has come to town');
          step(`the party is over; ${people[0]} has come to town`);
        }
        partied = fest;
      }
      if (g.chapter.n !== chapter) {
        await check(`chapter ${chapter} done`);
        step(`chapter ${chapter} done: ${story.join(', ')}; wallet ${g.wallet.cash / 100}`);
        await shot(`chapter-${chapter}-done`);
        chapter = g.chapter.n;
        story.length = 0;
      }
      if (g.chapter.n > TO) break;
      await page.waitForSelector('.hud-track', { timeout: 15000 });
      const card = await page.evaluate(() => {
        const e = document.querySelector('.hud-track');
        return { kind: e.dataset.goal, text: e.innerText.replace(/\s+/g, ' '), buy: !!e.querySelector('[data-con=buy]'), id: window.__lw.useUi.getState().trackerLock?.id };
      });
      assert.equal(card.kind, 'objective', `chapter ${g.chapter.n}: the goal card shows the story (${JSON.stringify(card)})`);
      const def = pack.chapters.find((c) => c.n === g.chapter.n).objectives.find((o) => o.id === card.id);
      assert.ok(def && def.bonus === undefined, `the card's goal is one of the chapter's: ${JSON.stringify(card)}`);
      const text = AR ? def.text.ar : def.text.en;
      assert.ok(card.text.includes(text.replace(/\s+/g, ' ')), `the card says 「${text}」 (${card.text})`);

      // press the card: the player walks to the right person
      await page.locator('.hud-track').click();
      await page.waitForFunction(() => window.__world.walking || window.__world.nearby, null, { timeout: 8000 });
      if (walks < 2) {
        walks += 1;
        await page.waitForFunction(() => !window.__world.walking && !!window.__world.nearby, null, { timeout: 45000 });
      } else
        await page.evaluate(() => {
          const w = window.__world;
          const to = w.moveTarget;
          if (!to) return;
          const near = [...w.actors()].sort((a, b) => Math.hypot(a.home.x - to.x, a.home.z - to.z) - Math.hypot(b.home.x - to.x, b.home.z - to.z))[0];
          w.cancelWalk();
          w.teleportNear(near.id);
        });
      await page.waitForFunction(() => !!window.__world.nearby, null, { timeout: 15000 });
      const who = await page.evaluate(() => window.__world.nearby);
      await sleep(200);

      // Talk, and the row the goal means
      const rows = pack.interactions[who] ?? [];
      const scenario = (id) => pack.scenarioMeta.find((m) => m.id === id);
      const p = def.pred;
      const row = card.buy
        ? rows.find((r) => scenario(r.scenarioId)?.shop)
        : p.k === 'scenario'
          ? rows.find((r) => r.scenarioId === p.id)
          : p.k === 'gift'
            ? rows.find((r) => r.kind === 'gift')
            : p.k === 'shift'
              ? rows.find((r) => r.kind === 'shift')
              : (['purchases', 'own'].includes(p.k) && rows.find((r) => scenario(r.scenarioId)?.shop)) || rows.find((r) => r.kind === 'scenario');
      assert.ok(row, `${who} has a row for ${def.id} (${p.k})`);
      const what = `${def.id}${card.buy ? ' (buy a present)' : ''} with ${who}`;
      await page.locator('.talk-btn').click();
      await page.waitForSelector(`[data-opt="${row.id}"], .prep, .convo, [data-shift-card]`, { timeout: 15000 });
      if (await page.locator(`[data-opt="${row.id}"]`).count()) {
        assert.equal(await page.locator(`[data-opt="${row.id}"][aria-disabled=true], [data-opt="${row.id}"]:disabled`).count(), 0, `${row.id} is open`);
        await page.locator(`[data-opt="${row.id}"]`).click();
      }
      const before = JSON.stringify([g.chapter, g.stats, g.owned]);
      if (row.kind === 'shift') {
        await page.waitForSelector('[data-shift-card]', { timeout: 15000 });
        await shot(`shift-${def.id}`);
        // the offer is there; the shift itself by its result (jobs-eu.mjs serves the customers)
        await page.evaluate((job) => {
          const customers = [0, 1, 2, 3, 4].map((i) => ({ templateId: `t${i}`, served: true, assist: 'none', tasks: [{ kind: 'order', ok: true }, { kind: 'total', ok: true, input: 'pick' }, { kind: 'thanks', ok: true, input: 'pick' }] }));
          window.__lw.dispatch({ t: 'shift_done', jobId: job, result: { id: `e2e${Date.now()}`, jobId: job, customers, quit: false, durationSec: 200, assistWaived: true } });
          window.__lw.useStore.getState().go('world');
        }, p.job);
      } else if (row.kind === 'gift') {
        await page.waitForSelector('[data-gift-sheet] [data-item]', { timeout: 15000 });
        await page.locator('[data-gift-sheet] [data-item]').first().click();
        await shot(`gift-${def.id}`);
        await page.locator('[data-act=hand-over]').click();
        await converse();
      } else await converse();
      await settle();
      const now = await game();
      assert.notEqual(JSON.stringify([now.chapter, now.stats, now.owned]), before, `${what} moved the game on`);
      // a goal that asks for a conversation, a shift or a present is met by having it once
      if (!card.buy && ['scenario', 'shift', 'gift'].includes(p.k) && (p.n ?? 1) === 1) assert.ok(now.chapter.done[def.id], `${what} is done after one go`);
      story.push(what);
    }
    const end = await game();
    assert.ok(end.chapter.n > TO, `chapters ${FROM} to ${TO} are done (at ${end.chapter.n})`);
    assert.equal(end.clock.dayIndex, day, 'all on one day');
    assert.equal(Object.keys(end.chapter.done).filter((id) => /[a-z]c\d_[34]$/.test(id) && pack.chapters.flatMap((c) => c.objectives).find((o) => o.id === id)?.bonus !== undefined).length, 0, 'no bonus goal was needed');

    // ---- the Quests screen: the next chapter (or Free Walk) and the bonus goals ----
    await page.evaluate(() => window.__lw.useStore.getState().go('quests'));
    await page.waitForSelector('[data-screen=quests] [data-pane=story]', { timeout: 10000 });
    await sleep(400);
    assert.ok(Number(await page.locator('[data-bonus]').getAttribute('data-bonus')) >= 2, 'the bonus goals are listed on their own');
    assert.equal(await page.locator('[data-bonus] .qst-bonus-pay').count(), await page.locator('[data-bonus] [data-obj]').count(), 'each says what it pays');
    if (TO < LAST) assert.equal(await page.locator(`[data-chapter="${TO + 1}"]`).count(), 1, `chapter ${TO + 1} is on`);
    else assert.equal(await page.locator('[data-freewalk]').count(), 1, 'Free Walk after the ending');
    await shot('quests');
    await check('the Quests screen');
    if (TO >= LAST) {
      // ---- after the ending the town goes on: a shop still sells ----
      const [keeper, rows] = Object.entries(pack.interactions).find(([, list]) => list.some((r) => pack.scenarioMeta.find((m) => m.id === r.scenarioId)?.shop));
      const row = rows.find((r) => pack.scenarioMeta.find((m) => m.id === r.scenarioId)?.shop);
      await page.evaluate((id) => {
        window.__lw.useStore.getState().go('world');
        window.__world.teleportNear(id);
      }, keeper);
      await page.waitForFunction((id) => window.__world.nearby === id, keeper, { timeout: 15000 });
      await page.locator('.talk-btn').click();
      await page.waitForSelector(`[data-opt="${row.id}"], .prep, .convo`, { timeout: 15000 });
      if (await page.locator(`[data-opt="${row.id}"]`).count()) await page.locator(`[data-opt="${row.id}"]`).click();
      const had = (await game()).stats.purchases;
      await converse();
      await settle();
      assert.ok((await game()).stats.purchases > had, `${keeper} sells after the ending`);
      await check('shopping in Free Walk');
      step(`Free Walk: ${keeper} still sells`);
    }
    step(`the story led on to ${TO < LAST ? `chapter ${TO + 1}` : 'Free Walk'} by the goal card alone; the bonus goals wait in Quests`);
  } catch (e) {
    await shot('failed').catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
}

for (const L of langs.length ? langs : ['es', 'nl', 'de']) await story(L);
console.log(`story e2e passed (${AR ? 'ar' : 'en'}, ${PHONE ? 'phone' : 'PC'}, ${(langs.length ? langs : ['es', 'nl', 'de']).join(' ')}, chapters 1-${TO})`);
