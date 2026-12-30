// The three places every European town has beside its own (packages/content/src/townshops.ts), in the REAL UI, every line typed in the town's
// language: a T-shirt is chosen, tried on (the mirror in the conversation and the avatar on the street wear it, nothing is bought yet), is too
// small, comes a size bigger, is paid once and worn at once; the Wardrobe takes it off and puts it on again; then a postcard and the stand in
// the street. One run per language, side by side, on a PC (1366x768) or a phone (--phone: 390x844, touch), in English or Arabic (--ar).
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/newshops.mjs [es|nl|de|ru ...] [--ar] [--phone]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launch } from '../browser.mjs';
import { assertNoConsoleErrors, assertNoHScroll, liveGame, savedGame } from './_common.mjs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173/';
const args = process.argv.slice(2);
const AR = args.includes('--ar');
const PHONE = args.includes('--phone');
const picked = args.filter((a) => /^(es|nl|de|ru)$/.test(a));
const shots = new URL('../shots/game/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });

const ORANGE = '#f07f23';
/** who keeps the place, their row, the lines typed there and what each place takes (cents, kopecks) */
const TOWNS = {
  es: {
    item: 'mad_tee',
    clothes: ['sofia', 'sofia_shop', 1200, ['Hola, busco una camiseta.', 'La M, por favor.', 'Naranja.', '¿Puedo probármela?'], ['Me queda pequeña.'], ['Sí, me queda bien.', 'Me la llevo.', 'Con tarjeta.']],
    post: ['begona', 'begona_desk', 175, ['Quiero enviar una postal.', 'A Egipto.', 'No es urgente.', 'En efectivo.']],
    stand: ['toni', 'toni_cart', 380, ['Un helado, por favor.', 'Una tarrina.', 'Limón.', 'Dos bolas.', 'Con tarjeta.']],
  },
  nl: {
    item: 'ams_tee',
    clothes: ['lotte', 'lotte_shop', 1400, ['Hallo, ik zoek een T-shirt.', 'De medium.', 'Oranje.', 'Waar is de paskamer?'], ['Het is te klein.'], ['Ja, het zit goed.', 'Ik neem het.', 'Pinnen, graag.']],
    post: ['marloes', 'marloes_desk', 165, ['Een kaart, alstublieft.', 'Naar Egypte.', 'Er is geen haast.', 'Contant.']],
    stand: ['willem', 'willem_stall', 1200, ['Bloemen, graag.', 'Een bos rozen.', 'Rood.', 'Nee, voor thuis.', 'Pinnen.']],
  },
  de: {
    item: 'berlin_tee',
    clothes: ['pauline', 'pauline_shop', 1200, ['Hallo, ich suche ein T-Shirt.', 'Größe M, bitte.', 'Orange.', 'Kann ich das anprobieren?'], ['Es ist zu klein.'], ['Ja, es passt.', 'Ich nehme es.', 'Mit Karte, bitte.']],
    post: ['thomas', 'thomas_desk', 125, ['Eine Postkarte, bitte.', 'Nach Ägypten.', 'Nicht eilig.', 'Bar.']],
    stand: ['enzo', 'enzo_cart', 380, ['Ein Eis, bitte.', 'Im Becher.', 'Haselnuss.', 'Zwei Kugeln, bitte.', 'Mit Karte.']],
  },
  ru: {
    item: 'mos_tee',
    clothes: ['vika', 'vika_shop', 119000, ['Здравствуйте, я ищу футболку.', 'Размер M.', 'Оранжевый.', 'Можно померить?'], ['Она мне мала.'], ['Да, подходит.', 'Я беру.', 'Картой, пожалуйста.']],
    post: ['timofey', 'timofey_desk', 9000, ['Открытку, пожалуйста.', 'В Египет.', 'Не срочно.', 'Наличными.']],
    stand: ['gosha', 'gosha_cart', 25000, ['Мороженое, пожалуйста.', 'Стаканчик.', 'Лимонное.', 'Два шарика.', 'Картой.']],
  },
};

async function visit(L) {
  const T = TOWNS[L];
  const T0 = Date.now();
  const step = (m) => console.log(`• [${L}${AR ? ' ar' : ''} ${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
  const { browser, context, page, logs } = await launch({ width: PHONE ? 390 : 1366, height: PHONE ? 844 : 768, dpr: 1, mobile: PHONE, locale: AR ? 'ar-EG' : 'en-US' });
  // the app's own pauses run four times as fast (as in story.mjs)
  await context.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms = 0, ...a) => real(fn, ms > 100 ? ms / 4 : ms, ...a);
  });
  const shot = (n) => page.screenshot({ path: `${shots}newshops-${L}${AR ? '-ar' : ''}${PHONE ? '-phone' : ''}-${n}.png` });
  const sleep = (ms) => page.waitForTimeout(ms);
  const screen = () => page.evaluate(() => window.__lw.useStore.getState().screen);
  const game = () => liveGame(page);
  const go = (s) => page.evaluate((x) => window.__lw.useStore.getState().go(x), s);
  async function settle() {
    for (let i = 0, calm = 0; i < 160; i++) {
      if (await page.locator('.cul-scrim').count()) await page.locator('.cul-scrim .btn.primary').click();
      else if ((await screen()) === 'beat') await page.locator('.panel .btn.primary:not(:disabled), .panel [data-step=diary] [data-skip]').last().click({ timeout: 600 }).catch(() => {});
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
  const check = async (where) => {
    await assertNoHScroll(page, where);
    assertNoConsoleErrors(logs);
  };
  async function open(who, row) {
    await settle();
    await go('world');
    await page.evaluate((id) => window.__world.teleportNear(id), who);
    await page.waitForFunction((id) => window.__world.nearby === id, who, { timeout: 15000 });
    await page.locator('.talk-btn').click();
    await page.waitForSelector(`[data-opt="${row}"], .prep, .convo`, { timeout: 15000 });
    if (await page.locator(`[data-opt="${row}"]`).count()) await page.locator(`[data-opt="${row}"]`).click();
    await page.waitForSelector('.prep, .convo', { timeout: 25000 });
    if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
    await page.waitForSelector('.convo', { timeout: 25000 });
    await page.waitForFunction(() => document.querySelectorAll('.sg').length > 0 && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
  }
  /** types a line; the shopkeeper must have understood it (a line that was not has the mark `fb` on the answer) */
  async function say(text) {
    const n = await page.locator('.msg.char').count();
    await page.fill('#say', text);
    await page.locator('.send').click();
    await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), n, { timeout: 40000 });
    const answer = await page.evaluate(() => {
      const e = [...document.querySelectorAll('.msg.char')].at(-1);
      return { fb: e.classList.contains('fb'), line: e.innerText.replace(/\s+/g, ' ') };
    });
    assert.equal(answer.fb, false, `「${text}」 is understood (answer: ${answer.line})`);
  }
  async function finish(where) {
    await page.waitForSelector('.done-card', { timeout: 40000 });
    await shot(where);
    await page.locator('.done-card .btn.primary').click();
    await page.waitForSelector('.feedback .dbf-card', { timeout: 25000 });
    await check(`${where}: feedback`);
    await page.locator('.panel-foot .btn.primary').click();
    await sleep(300);
    await settle();
  }

  try {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForSelector('.onb', { timeout: 60000 });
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
    await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true, autoSpeak: false, graphics: 'low' }));
    await sleep(800);
    await settle();

    // ---- the clothes shop ----
    const [keeper, row, price, asked, tooSmall, taken] = T.clothes;
    const start = await game();
    let spent = start.totals.spent;
    await open(keeper, row);
    for (const line of asked) await say(line);
    await page.waitForSelector('[data-fitting] .fit-figure', { timeout: 15000 });
    await sleep(500);
    await shot('fitting');
    // the mirror hides nothing that is said: on a wide screen it hangs beside the conversation, on a phone above it
    const over = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const m = box(document.querySelector('[data-fitting]'));
      const s = box(document.querySelector('.convo-sheet'));
      return m.left < s.right && m.right > s.left && m.top < s.bottom && m.bottom > s.top;
    });
    assert.equal(over, false, 'the mirror does not cover the conversation');
    await check('the fitting room');
    let g = await game();
    assert.equal(g.owned[T.item], undefined, 'nothing is bought in the fitting room');
    assert.deepEqual(g.outfit.equipped, [], 'nothing is worn yet');
    assert.deepEqual([g.totals.spent, g.wallet.cash], [spent, start.wallet.cash], 'nothing is paid yet');
    for (const line of [...tooSmall, ...taken]) await say(line);
    await finish('clothes');
    g = await game();
    assert.equal(g.totals.spent - spent, price, 'the T-shirt costs its price, once');
    assert.equal(g.owned[T.item]?.qty, 1);
    assert.deepEqual(g.outfit, { equipped: [T.item], colours: { [T.item]: ORANGE } }, 'worn at once, in the colour asked for');
    spent = g.totals.spent;
    await go('world');
    await sleep(700);
    await shot('worn');
    step(`${T.item}: tried on, a size bigger, ${price / 100} paid once, worn`);

    // ---- the Wardrobe ----
    await go('wallet');
    await page.waitForSelector('[data-wardrobe]');
    await page.locator('[data-wardrobe]').scrollIntoViewIfNeeded();
    await sleep(300);
    await shot('wardrobe');
    await check('the Wardrobe');
    await page.locator(`[data-wear=${T.item}]`).first().click();
    await sleep(250);
    assert.deepEqual((await game()).outfit.equipped, [], 'Take off');
    await page.locator(`[data-wear=${T.item}]`).first().click();
    await sleep(250);
    assert.deepEqual((await game()).outfit.equipped, [T.item], 'Wear');
    step('the Wardrobe takes it off and puts it on again');

    // ---- the post office and the stand ----
    for (const [name, [who, desk, cost, lines]] of [['post', T.post], ['stand', T.stand]]) {
      await open(who, desk);
      for (const line of lines) await say(line);
      await finish(name);
      g = await game();
      assert.equal(g.totals.spent - spent, cost, `${name}: its price, once`);
      spent = g.totals.spent;
      step(`${name}: ${cost / 100} paid once`);
    }

    // ---- a reload keeps it all ----
    const cash = g.wallet.cash;
    assert.equal(cash, start.wallet.cash - start.totals.earned + start.totals.spent + g.totals.earned - g.totals.spent, 'the wallet is what came in less what went out');
    await savedGame(page);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 });
    g = await game();
    assert.deepEqual([g.outfit.equipped, g.wallet.cash], [[T.item], cash], 'a reload keeps the outfit and the wallet');
    await check('after a reload');
  } catch (e) {
    await shot('failed').catch(() => {});
    console.log(logs.slice(-6).join('\n'));
    throw e;
  } finally {
    await browser.close();
  }
}

const langs = picked.length ? picked : Object.keys(TOWNS);
const results = await Promise.allSettled(langs.map(visit));
results.forEach((r, i) => r.status === 'rejected' && console.log(`✗ [${langs[i]}] ${r.reason?.stack ?? r.reason}`));
assert.ok(results.every((r) => r.status === 'fulfilled'), 'every town passes');
console.log(`new shops e2e passed (${AR ? 'ar' : 'en'}, ${PHONE ? 'phone' : 'PC'}, ${langs.join(' ')})`);
