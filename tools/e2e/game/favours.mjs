// The favour of the day in the four towns, in the REAL UI, every line typed in the town's language (docs/GAME_DESIGN.md §11.7). A player who has
// finished the story opens the app on a new day: the street says who needs something, and the goal card leads to that friend. The favour is promised
// (the friend explains the way to the shop), the debrief leads to the shop, the thing is bought there by talking and is the friend's at once, the
// friend gets it, hears a wrong price first and then the right one, and pays it back with a little on top. Quests keeps the steps; the wallet lists the
// money; the next day it is somebody else. One run per language, side by side, on a PC (1366x768) or a phone (--phone), in English or Arabic (--ar).
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/favours.mjs [es|nl|de|ru ...] [--ar] [--phone]
import assert from 'node:assert/strict';
import { openTown, townPacks } from './_town.mjs';

const args = process.argv.slice(2);
const AR = args.includes('--ar');
const PHONE = args.includes('--phone');
const picked = args.filter((a) => /^(es|nl|de|ru)$/.test(a));
const PACKS = await townPacks();
/** a Tuesday: no party in any town */
const DAY = '2027-01-05';
const EVE = '2027-01-04';

/** the favour that is played, who sells the thing and in which row, and what is typed: the promise and the way, the shopping, the hand-over */
const TOWNS = {
  es: { id: 'lucia_barra', keeper: 'carmen', row: 'carmen_shop', ask: ['Vale.', '¿Dónde está?', 'Entendido, gracias.'], buy: ['Una barra de pan, por favor.', 'Nada más, gracias.', 'En efectivo.'], hand: ['Aquí tienes.', 'Dos euros.', 'Un euro con diez.'] },
  nl: { id: 'daan_kroket', keeper: 'mo', row: 'mo_shop', ask: ['Tuurlijk!', 'Waar is dat?', 'Oké, bedankt.'], buy: ['Een kroket, graag.', 'Nee, dank u.', 'Pinnen, graag.'], hand: ['Alsjeblieft.', 'Vier euro.', 'Drie euro.'] },
  de: { id: 'lena_brezel', keeper: 'jana', row: 'jana_shop', ask: ['Sicher!', 'Wo ist das?', 'Verstanden, danke.'], buy: ['Eine Brezel, bitte.', 'Nein, danke, das ist alles.', 'In bar, bitte.'], hand: ['Hier, bitte.', 'Zwei Euro.', 'Ein Euro zwanzig.'] },
  ru: { id: 'anya_baton', keeper: 'galina', row: 'galina_shop', ask: ['Конечно.', 'А где это?', 'Понятно, спасибо.'], buy: ['Батон, пожалуйста.', 'Нет, это всё.', 'Картой.'], hand: ['Вот, держи.', 'Сто рублей.', 'Шестьдесят рублей.'] },
};
/** the friends by their first names, as the goals say them */
const NAMES = {
  es: { lucia: { en: 'Lucía', ar: 'لوسيا' }, javi: { en: 'Javi', ar: 'خافي' }, nadia: { en: 'Nadia', ar: 'نادية' } },
  nl: { sanne: { en: 'Sanne', ar: 'سانه' }, daan: { en: 'Daan', ar: 'دان' }, noor: { en: 'Noor', ar: 'نور' } },
  de: { lena: { en: 'Lena', ar: 'لينا' }, kofi: { en: 'Kofi', ar: 'كوفي' }, jonas: { en: 'Jonas', ar: 'يوناس' } },
  ru: { anya: { en: 'Anya', ar: 'آنيا' }, misha: { en: 'Misha', ar: 'ميشا' }, leila: { en: 'Leila', ar: 'ليلى' } },
};

async function visit(L) {
  const pack = PACKS[L];
  const T = TOWNS[L];
  const lang = AR ? 'ar' : 'en';
  const def = pack.favours.list.find((x) => x.id === T.id);
  const price = pack.menu.find((m) => m.id === def.item).price;
  const t = await openTown('favours', L, { ar: AR, phone: PHONE, now: `${DAY}T10:00:00` });
  const { page, step, shot, sleep, game } = t;
  const flat = (s) => s.replace(/\s+/g, ' ').replace(/[\u2066-\u2069]/g, '');
  const text = async (selector) => flat(await page.locator(selector).first().innerText());
  const morning = (s) => {
    s.chapter = { ...s.chapter, n: 9, done: Object.fromEntries(pack.chapters.flatMap((c) => c.objectives.filter((o) => o.bonus === undefined && !o.dream).map((o) => [o.id, EVE]))), completed: pack.chapters.map((c) => c.n) };
    s.beats = pack.chapters.flatMap((c) => [c.beats.open, c.beats.close]);
    s.friends = Object.fromEntries(pack.friends.map((f) => [f.id, { ...s.friends[f.id], met: true }]));
    // the story's conversations have been played (one that waits to be played comes before a favour in the friend's list)
    for (const row of Object.values(pack.interactions).flat()) if (row.story && row.scenarioId) s.runs[row.scenarioId] ??= { ...Object.values(s.runs)[0], count: 1 };
    s.clock = { ...s.clock, lastLocalDate: EVE };
  };
  /** the street's word about a new favour; its friend */
  const heard = async () => {
    const toast = await page.waitForFunction((end) => [...document.querySelectorAll('.toast')].map((e) => e.innerText).find((x) => x.includes(end)), AR ? 'بحاجة إلى شيء اليوم' : 'needs something today.', { timeout: 20000, polling: 50 });
    const said = await toast.jsonValue();
    const f = (await game()).favour;
    const who = pack.favours.list.find((x) => x.id === f.id).friend;
    assert.ok(said.includes(NAMES[L][who][lang]), `the toast names ${who} (${said})`);
    return { id: f.id, who };
  };
  const quests = async () => {
    await t.go('quests');
    await page.locator('.qst-tabs [data-tab=today]').click();
  };
  /** a button walks the player to somebody */
  const walk = async (button, who) => {
    await page.locator(button).click();
    await page.waitForFunction(() => window.__world.walking, null, { timeout: 8000 });
    await page.waitForFunction(() => !window.__world.walking, null, { timeout: 90000 });
    assert.equal(await page.evaluate(() => window.__world.nearby), who, `the walk ends in front of ${who}`);
  };
  try {
    await t.onboard();

    // ---- a new morning after the story ----
    await t.withSave(morning);
    const today = await heard();
    await shot('1-the-morning');
    await t.settle();
    assert.ok((await text('.hud-track')).includes(pack.favours.ask[today.who][lang]), 'the goal card has the favour');
    step(`the street says that ${today.who} needs something, and the goal card leads there`);

    // ---- asked and promised (always the same favour, whatever this day's draw was) ----
    await page.evaluate((id) => {
      const s = window.__lw.getGame();
      window.__lw.useGame.getState().setGame({ ...s, favour: { ...s.favour, id, step: 0 } });
      window.__lw.dispatch({ t: 'day_observed', nowMs: Date.now() });
    }, T.id);
    await sleep(300);
    await walk('.hud-track', def.friend);
    await page.locator('.talk-btn').click();
    await page.waitForSelector('[data-opt="favour"]');
    assert.equal(await page.locator('[data-opt]').first().getAttribute('data-opt'), 'favour', 'it is the first thing in the friend’s list');
    await sleep(300);
    await shot('2-the-list');
    await t.check('the friend’s list');
    await page.locator('[data-opt="favour"]').click();
    await t.type(T.ask);
    await shot('3-promised');
    await t.feedback();
    let g = await game();
    assert.equal(g.favour.step, 1, 'promised');
    assert.ok((await text('[data-favour-news=next]')).includes(def.buy[lang]), 'the debrief says what to buy');
    await page.locator('[data-favour-news]').scrollIntoViewIfNeeded();
    await shot('4-what-next');
    await t.check('the debrief of the promise');
    step('promised; the debrief says what to buy');

    // ---- Quests, and the friend in the meantime ----
    await t.go('world');
    await t.settle();
    await quests();
    await page.waitForSelector('[data-favour="1"]');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-favour-step]')].map((e) => e.dataset.favourStep + e.dataset.done)), ['ask1', 'buy0']);
    await shot('5-quests');
    await t.check('Quests');
    await t.go('world');
    await t.meet(def.friend);
    await page.locator('.talk-btn').click();
    await page.waitForSelector('[data-opt="favour"]');
    assert.ok((await text('[data-opt="favour"]')).includes(def.buy[lang]), 'the row says what to buy first');
    assert.equal(await page.locator('[data-opt="favour"][aria-disabled=true], [data-opt="favour"]:disabled').count(), 1, 'and is locked');
    await sleep(300);
    await shot('6-not-yet');
    await page.keyboard.press('Escape');

    // ---- the shop, from the card in Quests ----
    await quests();
    await walk('[data-act=favour-walk]', T.keeper);
    const before = await game();
    await t.talk(T.row);
    await t.type(T.buy);
    await t.feedback();
    g = await game();
    assert.equal(g.favour.step, 2, 'bought');
    assert.equal(g.owned[def.item]?.qty ?? 0, before.owned[def.item]?.qty ?? 0, 'it is the friend’s: not in the player’s own bag');
    assert.equal(g.totals.spent - before.totals.spent, price, 'paid once');
    assert.ok((await text('[data-favour-news=next]')).includes(def.bring[lang]), 'the debrief says where to bring it');
    step('bought by talking; the debrief leads back to the friend');

    // ---- handed over ----
    await walk('[data-favour-news] [data-act=favour-walk]', def.friend);
    await t.settle();
    const ap = (await game()).friends[def.friend].ap;
    await t.talk('favour');
    await t.type(T.hand);
    await shot('7-handed-over');
    await t.feedback();
    g = await game();
    const tip = pack.favours.tip;
    assert.deepEqual([g.favour.step, g.favour.done], [3, 1], 'done');
    assert.deepEqual(g.ledger.filter((e) => e.kind === 'favour').map((e) => e.delta), [price + tip], 'the price comes back, with a little on top');
    assert.ok(g.friends[def.friend].ap > ap, 'and the friend is closer');
    await page.locator('[data-favour-news=done]').scrollIntoViewIfNeeded();
    await shot('8-paid-back');
    await t.check('the debrief of the hand-over');
    await page.locator('.panel-foot .btn.primary').click();
    await sleep(300);
    await t.settle();
    await quests();
    await page.waitForSelector('[data-favour="done"]');
    assert.equal(await page.locator('[data-favours]').getAttribute('data-favours'), '1');
    await shot('9-done');
    await t.check('Quests, done');
    await t.go('wallet');
    await page.getByRole('tab', { name: AR ? 'الإيصالات' : 'Receipts' }).click();
    await page.waitForFunction((w) => document.querySelector('.panel').innerText.includes(w), AR ? 'خدمة' : 'Favour', { timeout: 8000 });
    await shot('10-wallet');
    await t.check('the wallet');
    step(`handed over: a wrong price first, then the right one; ${(price + tip) / 100} back`);

    // ---- the next day it is somebody else ----
    await t.go('world');
    await t.withSave(morning);
    const next = await heard();
    assert.notEqual(next.who, def.friend, 'somebody else needs something');
    assert.equal((await game()).favour.done, 1, 'and the count goes on');
    await t.settle();
    step(`the next day it is ${next.who}`);
  } catch (e) {
    await shot('failed').catch(() => {});
    throw e;
  } finally {
    await t.browser.close();
  }
}

const langs = picked.length ? picked : Object.keys(TOWNS);
const results = await Promise.allSettled(langs.map(visit));
const failed = results.flatMap((r, i) => (r.status === 'rejected' ? [[langs[i], r.reason]] : []));
for (const [L, e] of failed) console.error(`✗ [${L}]`, e);
if (failed.length) process.exit(1);
console.log(`favours e2e passed (${AR ? 'ar' : 'en'}, ${PHONE ? 'phone' : 'PC'}, ${langs.join(' ')})`);
