// Russian in Moscow in the REAL UI at 360 px, English or Arabic (--ar):
//   onboarding: pick the UI language, then "Русский · Russian in Moscow" (five languages, none still to come) -> the app restarts in Russian
//   (its own saves) and onboarding goes on in the UI language just picked -> Dasha's welcome beat at «Зерно» -> Anya at the entrance, typed:
//   Меня зовут Сэм, Я из Египта, Я люблю готовить, the Latin letters (stress marked) under every word -> «Зерно»: a cappuccino and syrniki
//   (С вас 570 ₽) by card: exactly 570 ₽ -> the bulochnaya: a loaf and a Tula gingerbread, cash: exactly 410 ₽, the gingerbread in the bag ->
//   Russian step 3: small talk at «Зерно» as a regular (вы), a plain return, Anya's chat of the day -> Chapter 2: Misha at the archway
//   (hockey) in his recorded voice, the stolovaya (borscht, buckwheat, kompot: exactly 460 ₽) -> Chapter 3:
//   the flower kiosk: four roses refused (even numbers are for funerals), five: exactly 750 ₽ -> the gingerbread handed to Anya from the
//   Friends screen -> Settings: back to Japanese -> Tokyo, its save untouched, the Russian save kept. After every step: no horizontal
//   scroll, no console error, the wallet = its ledger.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/moscow.mjs [--ar]
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, liveGame, skipBeats, start } from './_common.mjs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173/';
const t = await start('moscow');
const { page } = t;
const AR = t.arabic;
const T0 = Date.now();
const step = (m) => console.log(`• [${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
const screen = () => page.evaluate(() => window.__lw.useStore.getState().screen);
const START = 300000;

async function check(where) {
  await assertNoHScroll(page, where);
  assertNoConsoleErrors(t.logs);
  const g = await liveGame(page);
  assert.equal(g.wallet.cash + g.wallet.ic, START + g.totals.earned - g.totals.spent, `${where}: wallet = ledger totals`);
}

async function settle() {
  for (let i = 0; i < 40; i++) {
    if (await page.locator('.cul-scrim').count()) await page.locator('.cul-scrim .btn.primary').click();
    else if ((await screen()) === 'beat') await skipBeats(page);
    else if (await page.locator('.word-scrim .word-close').count()) await page.locator('.word-scrim .word-close').last().click();
    else if (await page.locator('.hud-sheet').count()) await page.keyboard.press('Escape');
    else return;
    await t.sleep(250);
  }
  throw new Error('overlays did not clear');
}

const lastLine = async () => (await page.locator('.msg.char').last().innerText()).split('\n')[0];
async function type(text) {
  await page.waitForSelector('#say', { timeout: 40000 });
  const n = await page.locator('.msg.char').count();
  await page.fill('#say', text);
  await page.locator('.send').click();
  await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), n, { timeout: 40000 });
  await t.sleep(250);
  return lastLine();
}
const chips = () => page.locator('.sg').evaluateAll((els) => els.map((e) => e.innerText.split('\n')[0]));
async function pick(i = 0) {
  const m = await page.locator('.msg.char').count();
  await page.locator('.sg').nth(i).click();
  await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), m, { timeout: 40000 });
  await t.sleep(250);
  return lastLine();
}
async function talkTo(id, opt) {
  await settle();
  await page.evaluate((x) => window.__world.teleportNear(x), id);
  await page.waitForFunction((x) => window.__world.nearby === x, id, { timeout: 20000 });
  await t.sleep(900);
  await page.locator('.talk-btn').click();
  await t.sleep(600);
  // several things to do with this character: the Interaction sheet, pick the one asked for
  if (opt) {
    await page.waitForSelector(`[data-opt="${opt}"]`, { timeout: 15000 });
    await page.locator(`[data-opt="${opt}"]`).click();
    await t.sleep(600);
  }
  await page.waitForSelector('.prep, .convo', { timeout: 25000 });
  if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
  await page.waitForSelector('.convo', { timeout: 25000 });
  await page.waitForFunction(() => document.querySelectorAll('.msg.char').length > 0 && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
}
async function finishConvo() {
  await page.waitForSelector('.done-card', { timeout: 40000 });
  await page.locator('.done-card .btn.primary').click();
  await page.waitForSelector('.feedback .dbf-card', { timeout: 25000 });
  await t.sleep(300);
  await page.locator('.panel-foot .btn.primary').click();
  await t.sleep(800);
}
const spent = (g0, g) => g0.wallet.cash - g.wallet.cash + (g.totals.earned - g0.totals.earned);
const setChapter = async (n) => {
  await settle();
  await page.evaluate((c) => {
    const lw = window.__lw;
    const g = lw.getGame();
    lw.useGame.getState().setGame({ ...g, chapter: { ...g.chapter, n: c } });
  }, n);
  await t.sleep(1200);
};
const setVisits = (id, n) =>
  page.evaluate(([sid, count]) => {
    const lw = window.__lw;
    const g = lw.getGame();
    lw.useGame.getState().setGame({ ...g, runs: { ...g.runs, [sid]: { ...g.runs[sid], count } } });
  }, [id, n]);
const voiceStats = () => page.evaluate(() => ({ ...window.__lwVoice, missed: [...window.__lwVoice.missed] }));

// ---------------------------------------------------------------------------------------------------------------
await page.goto(BASE, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.onb');
await page.getByRole('button', { name: AR ? 'العربية' : 'English' }).first().click();
assert.equal(await page.locator('[data-learn]').count(), 5, 'five languages to learn');
assert.equal(await page.locator('.soon .chip').count(), 0, 'none still to come');
await page.locator('[data-learn=ru]').click();
assert.ok((await page.locator('[data-learn=ru]').innerText()).includes('Русский'), 'Russian named in Russian');
assert.ok((await page.locator('.hero-sub').innerText()).includes(AR ? 'موسكو' : 'Moscow'), 'the tagline follows the pick');
await t.shot('pick');
const jaSave = await page.evaluate(() => localStorage.getItem('lw.v1.state'));
assert.ok(jaSave, 'the Japanese app has its own save');
await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.locator('.onb-foot .btn.primary').click()]);
await page.waitForSelector('.onb');
assert.equal(await page.evaluate(() => localStorage.getItem('lw.target')), 'ru');
assert.equal(await page.evaluate(() => document.documentElement.dir), AR ? 'rtl' : 'ltr', 'the UI language carried over the restart');
const next = () => page.locator('.onb-foot .btn.primary').click();
await next();
await page.fill('#name', 'Sam');
await next();
await next();
await next();
for (const i of [2, 4, 5]) await page.locator('.chips.wrap .chip').nth(i).click();
await next();
await page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 });
await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true }));
await t.sleep(1500);
assert.equal((await liveGame(page)).packId, 'ru', 'the Moscow pack');
assert.equal((await liveGame(page)).wallet.cash, START, '3 000 ₽ to start');
assert.equal(await screen(), 'beat', 'Dasha’s welcome');
await t.shot('welcome');
step('onboarding in Russian: the restart, the UI language kept, the Moscow pack, Dasha’s welcome');

// the street and the boulevard, before anyone is spoken to
await settle();
await t.sleep(800);
await t.shot('street');
await page.evaluate(() => window.__world.teleportNear('misha'));
await t.sleep(900);
await t.shot('bulvar');

// Anya at the entrance of the block: the reading aid on by default
await talkTo('anya');
const aid = await page.locator('.msg.char .ja.translit .rm').allInnerTexts();
assert.ok(aid.includes('privét'), `the Latin letters under the words, stress marked (${aid.slice(0, 6).join(' ')})`);
await t.shot('anya-translit');
await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ romaji: false }));
await t.sleep(300);
assert.ok((await lastLine()).startsWith('Привет! Это ты будешь жить в нашей квартире?'), 'Anya says ты');
assert.ok((await type('Меня зовут Сэм.')).startsWith('Очень приятно'), 'the name');
assert.ok((await type('Я из Египта.')).includes('Как здорово!'), 'the country');
await t.shot('anya');
assert.ok((await type('Я люблю готовить.')).startsWith('Супер! Тогда будем готовить вместе.'), 'the hobby');
await finishConvo();
await check('after Anya');
step('Anya: the reading aid (privét), then name, country and hobby typed in Russian');

// a coffee at «Зерно»
await talkTo('dasha');
assert.equal(await lastLine(), 'Здравствуйте! Что будете заказывать?');
let g0 = await liveGame(page);
await type('Капучино, пожалуйста.');
assert.equal(await type('Да, сырники, пожалуйста.'), 'С вас 570 ₽. Картой или наличными?');
await t.shot('pay');
assert.equal(await type('Картой.'), 'Спасибо! Хорошего дня!');
await finishConvo();
assert.equal(spent(g0, await liveGame(page)), 57000, 'exactly 570 ₽: a cappuccino and syrniki');
await check('after the coffee shop');
let voice = await voiceStats();
assert.ok(!voice.missed.length || voice.missed.some((x) => x.startsWith('dasha|')), 'Dasha speaks with the device voice');
step('«Зерно»: typed Russian, 「С вас 570 ₽」, exactly 570 ₽ charged');

// the bulochnaya: a loaf and the present to take home
await talkTo('galina');
assert.equal(await lastLine(), 'Здравствуйте. Что вам?');
g0 = await liveGame(page);
assert.ok((await type('Батон, пожалуйста.')).includes('тульский пряник'), 'Galina offers the gingerbread');
assert.equal(await type('И тульский пряник, пожалуйста.'), 'С вас 410 ₽. Картой или наличными?');
await type('Наличными.');
await finishConvo();
let g = await liveGame(page);
assert.equal(spent(g0, g), 41000, 'exactly 410 ₽: a loaf and a gingerbread');
assert.equal(g.owned.mos_pryanik?.qty, 1, 'the gingerbread is in the bag');
await check('after the bulochnaya');
step('the bulochnaya: a loaf and a Tula gingerbread, cash: exactly 410 ₽');

// Russian step 3: Dasha knows you now. A visit with small talk (the third in turn, with вы), then a plain return (the fourth)
// (the story moved on to Chapter 2 the same day, so Dasha also offers a shift: the sheet asks which)
await setVisits('mos_kofeinya', 2);
await talkTo('dasha', 'dasha_shop');
const remark = await lastLine();
assert.ok(remark.startsWith('Здравствуйте! ') && remark !== 'Здравствуйте! Что будете заказывать?', `Dasha makes small talk (${remark})`);
assert.ok(/(Вам нравится|У вас есть планы|Вы сегодня отдыхаете|Как прошли выходные)/.test(remark), `with вы (${remark})`);
const cs = await chips();
assert.ok(/^(Да|Очень хорошо)/.test(cs[0]), `the yes chip is on top (${cs.join(' | ')})`);
await t.shot('smalltalk');
const talkReply = await pick(0);
assert.ok(talkReply.endsWith('Итак, что будете заказывать?'), `a reply, then back to the coffee (${talkReply})`);
assert.ok(!(await chips()).includes(cs[0]), 'answered: the small talk chips are gone');
g0 = await liveGame(page);
await type('Капучино, пожалуйста.');
assert.equal(await type('Нет, спасибо, это всё.'), 'С вас 250 ₽. Картой или наличными?');
await type('Картой.');
await finishConvo();
assert.equal(spent(g0, await liveGame(page)), 25000, 'exactly 250 ₽ for the cappuccino');
await check('after the small talk');
step(`small talk at «Зерно»: 「${remark}」 → ${cs[0]} → 「${talkReply}」; a cappuccino, 250 ₽`);
await setVisits('mos_kofeinya', 3);
await talkTo('dasha', 'dasha_shop');
assert.equal(await lastLine(), 'Здравствуйте! Рада вас снова видеть! Что будете заказывать?', 'a regular is greeted as one');
await type('Американо, пожалуйста.');
await type('Нет, спасибо, это всё.');
await type('Картой.');
await finishConvo();
await check('after the return');
step('a plain return: 「Рада вас снова видеть!」, an americano');

// Anya's chat of the day (Small talk on the Interaction sheet, now the first meeting is done): greet, answer, react, goodbye
await talkTo('anya', 'anya_talk');
const hello = await lastLine();
assert.ok(hello.startsWith('Привет, Sam!'), `Anya greets by name (${hello})`);
const ask = await type('Привет! Хорошо, спасибо.');
assert.ok(ask.endsWith('?'), `Anya asks today’s question (${ask})`);
await t.shot('chat');
const react = await pick(0);
assert.ok(react.length > 3, `Anya reacts (${react})`);
assert.equal(await type('Правда? Как здорово!'), 'Было очень приятно поболтать! До завтра!');
await type('До завтра!');
await finishConvo();
await check('after the chat');
step(`a chat with Anya: 「${hello}」 → 「${ask}」 → 「${react}」`);

// Chapter 2: Misha at the archway, in his recorded voice; the stolovaya
await setChapter(2);
await talkTo('misha');
assert.ok((await lastLine()).startsWith('Привет! Ты живёшь с Аней, да?'), 'Misha at the archway');
await type('Да, я живу с Аней.');
assert.ok((await type('Меня зовут Сэм.')).includes('хоккей'), 'hockey');
await type('Да, очень!');
assert.ok((await type('Давай! С удовольствием.')).startsWith('Супер! Тогда до субботы'), 'Saturday’s match');
await t.shot('misha');
await finishConvo();
await check('after Misha');
voice = await voiceStats();
const manifest = await page.evaluate(() => fetch('voice-ru/manifest.json').then((r) => (r.ok ? r.json() : { entries: {} })).catch(() => ({ entries: {} })));
if (Object.keys(manifest.entries ?? {}).length > 0) assert.ok(voice.recorded > 0, `Misha’s lines played from their recordings (${JSON.stringify({ ...voice, missed: voice.missed.length })})`);
step(`Misha (hockey); voices: ${voice.recorded} lines from recordings, ${voice.fallback} by the device voice`);

await talkTo('nina');
assert.ok((await lastLine()).startsWith('Здравствуйте! Что будете?'), 'Nina at the stolovaya');
g0 = await liveGame(page);
assert.equal(await type('Борщ, пожалуйста.'), 'Со сметаной?');
await type('Да, со сметаной.');
await type('Гречку с котлетой, пожалуйста.');
assert.equal(await type('Да, компот.'), 'С вас 460 ₽. Картой или наличными?');
await t.shot('stolovaya');
assert.equal(await type('Картой, пожалуйста.'), 'Приятного аппетита!');
await finishConvo();
assert.equal(spent(g0, await liveGame(page)), 46000, 'exactly 460 ₽: borscht, buckwheat with a cutlet, a kompot');
await check('after the stolovaya');
step('Chapter 2: the stolovaya, the first course, the second and kompot: exactly 460 ₽');

// Chapter 3: the flower kiosk, an odd number of roses
await setChapter(3);
await talkTo('rustam');
assert.equal(await lastLine(), 'Здравствуйте! Какие цветы вам?');
g0 = await liveGame(page);
assert.ok((await type('Четыре розы, пожалуйста.')).includes('похоронах'), 'four roses: Rustam explains, kindly');
assert.equal(await type('Пять, пожалуйста.'), 'Красивые! Упаковать?');
assert.equal(await type('Да, пожалуйста.'), 'С вас 750 ₽. Картой или наличными?');
await t.shot('tsvety');
await type('Картой.');
await finishConvo();
g = await liveGame(page);
assert.equal(spent(g0, g), 75000, 'exactly 750 ₽: five roses by the stem');
assert.equal(g.owned['tsvety:rozy']?.qty, 5, 'five roses in the bag');
await check('after the flower kiosk');
step('Chapter 3: the flower kiosk, four roses refused, five: exactly 750 ₽');

// a present for Anya from the Friends screen: the gingerbread
await settle();
await page.locator('.icon-btn.glass[aria-expanded]').first().click();
await page.locator('[data-menu=friends]').click();
await page.waitForSelector('[data-screen=friends]');
if (!(await page.locator('[data-card=anya]').count())) await page.locator('[data-friend=anya] .frd-head').click();
await page.locator('[data-friend=anya] [data-act=gift]').click();
await page.waitForSelector('[data-gift-sheet] [data-item=mos_pryanik]');
await page.locator('[data-item=mos_pryanik]').click();
await t.sleep(500);
await assertNoHScroll(page, 'gift sheet');
await t.shot('gift-sheet');
const ap0 = (await liveGame(page)).friends.anya?.ap ?? 0;
await page.locator('[data-act=hand-over]').click();
await page.waitForSelector('.convo', { timeout: 30000 });
await page.waitForSelector('.sg', { timeout: 30000 });
assert.equal((await chips())[0], 'У меня для тебя тульский пряник!', 'the hand-over chip names the gingerbread');
const thanks = await pick(0);
assert.ok(/спасибо/i.test(thanks), `Anya thanks you (${thanks})`);
await pick(0);
assert.equal(await lastLine(), 'Спасибо, Sam! Ты золото.');
await pick(0);
await page.waitForSelector('.done-card', { timeout: 30000 });
await page.locator('.done-card .btn.primary').click();
await page.waitForSelector('[data-gift-reaction]', { timeout: 25000 });
await t.shot('gift-reaction');
await assertNoHScroll(page, 'gift reaction');
g = await liveGame(page);
assert.equal(g.owned.mos_pryanik, undefined, 'the gingerbread is given away');
assert.ok(g.friends.anya.ap > ap0, `Anya is closer: +${g.friends.anya.ap - ap0}`);
await page.locator('.panel-foot .btn.primary').click();
await t.sleep(700);
await settle();
await check('gift handed over');
step(`a present for Anya: the gingerbread (「${thanks}」), +${g.friends.anya.ap - ap0} affinity`);

// back to Japanese: Tokyo, and the Japanese save is still there
await settle();
assert.equal(await page.evaluate(() => localStorage.getItem('lw.v1.state')), jaSave, 'the Japanese save is untouched');
assert.ok((await page.evaluate(() => localStorage.getItem('lw.ru.v1.state')))?.includes('"Sam"'), 'the Russian profile is in the Russian save');
await page.evaluate(() => window.__lw.useStore.getState().go('settings'));
await page.waitForSelector('[data-learn=ja]');
assert.equal(await page.locator('[data-learn]').count(), 5);
await t.shot('settings');
await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.locator('[data-learn=ja]').click()]);
assert.equal(await page.evaluate(() => localStorage.getItem('lw.target')), 'ja');
assert.ok(await page.evaluate(() => !!localStorage.getItem('lw.ru.v1.state')), 'the Russian save stays for next time');
step('Settings: back to Japanese (the Russian save kept, the Japanese one untouched)');

await t.browser.close();
console.log(`moscow e2e passed (${AR ? 'ar' : 'en'}) in ${Math.round((Date.now() - T0) / 1000)}s`);
