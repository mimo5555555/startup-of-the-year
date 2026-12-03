// Moscow's Chapters 4-6 (Russian step 4) in the REAL UI at 360 px, English or Arabic (--ar): a Russian profile meets Anya, then the save
// moves on chapter by chapter. Chapter 4: the apteka (「У меня болит горло」, the lozenges, by card: exactly 350 ₽), and at three hearts
// Anya's walk through the old courtyards (Hang out on the Interaction sheet; a pink wall; ты to the old lady on the bench is whispered
// back as вы, then said with вы; the feedback notes the ты with its вы form). Chapter 5: the café-bar «Огонёк» (a mors, garlic croutons,
// 「На здоровье!」 is not a toast, 「За дружбу!」, the bill, cash: exactly 490 ₽). Chapter 6: the registration at the MFC «Мои документы»
// (the queue ticket, the papers, the street, the house and the flat, a signature). After every step: no horizontal scroll, no console
// error, the wallet = its ledger.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/moscow-chapters.mjs [--ar]
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, liveGame, skipBeats, start } from './_common.mjs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173/';
const t = await start('moscow-chapters');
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
/** ends the conversation; returns the better forms the feedback shows */
async function finishConvo(shot) {
  await page.waitForSelector('.done-card', { timeout: 40000 });
  await page.locator('.done-card .btn.primary').click();
  await page.waitForSelector('.feedback .dbf-card', { timeout: 25000 });
  await t.sleep(300);
  const better = await page.locator('.fix-better').allInnerTexts();
  if (shot) await t.shot(shot);
  await page.locator('.panel-foot .btn.primary').click();
  await t.sleep(800);
  return better;
}

const setChapter = async (n) => {
  await settle();
  await page.evaluate((c) => {
    const lw = window.__lw;
    const g0 = lw.getGame();
    lw.useGame.getState().setGame({ ...g0, chapter: { ...g0.chapter, n: c } });
  }, n);
  await t.sleep(1200);
};
/** a friend close enough for a hang-out (three hearts and more) */
const closeFriend = (friend) =>
  page.evaluate((f) => {
    const lw = window.__lw;
    const g = lw.getGame();
    lw.useGame.getState().setGame({ ...g, friends: { ...g.friends, [f]: { ...g.friends[f], met: true, ap: 2000 } } });
  }, friend);
const spent = (g0, g) => g0.wallet.cash - g.wallet.cash + (g.totals.earned - g0.totals.earned);

// ---------------------------------------------------------------------------------------------------------------
await page.goto(BASE, { waitUntil: 'load' });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('lw.target', 'ru');
});
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.onb');
await page.getByRole('button', { name: AR ? 'العربية' : 'English' }).first().click();
const next = () => page.locator('.onb-foot .btn.primary').click();
await next();
await page.fill('#name', 'Sam');
await next();
await next();
await next();
for (const i of [2, 4, 5]) await page.locator('.chips.wrap .chip').nth(i).click();
await next();
await page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 });
await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true, romaji: false }));
await t.sleep(1500);
assert.equal((await liveGame(page)).packId, 'ru', 'the Moscow pack');
step('a Russian profile');

// the first meeting with Anya (her chat of the day and the hang-out open after it)
await talkTo('anya');
await type('Меня зовут Сэм.');
await type('Я из Египта.');
await type('Я люблю готовить.');
await finishConvo();
await check('after meeting Anya');

// Chapter 4: the apteka; Anya's courtyards at three hearts
await setChapter(4);
await settle();
await page.evaluate(() => window.__world.teleportNear('boris'));
await t.sleep(1500);
await t.shot('fronts-east');
let g0 = await liveGame(page);
await talkTo('boris');
assert.equal(await lastLine(), 'Здравствуйте. Что вас беспокоит?');
assert.equal(await type('У меня болит горло.'), 'Понятно. Советую вот эти леденцы от горла. Будете брать?');
assert.equal(await type('Да, пожалуйста.'), 'С вас 350 ₽. Картой или наличными?');
await t.shot('apteka');
assert.equal(await type('Картой.'), 'Вот, пожалуйста. Выздоравливайте!');
await finishConvo();
assert.equal(spent(g0, await liveGame(page)), 35000, 'exactly 350 ₽ for the lozenges');
await check('after the apteka');
step('the apteka: 「У меня болит горло」, the lozenges, 350 ₽ by card');

await closeFriend('anya');
await talkTo('anya', 'anya_hang');
assert.ok((await lastLine()).includes('старые московские дворы'), 'Anya draws the old courtyards');
assert.ok((await type('Да, с удовольствием!')).includes('арка'), 'the arch');
assert.equal(await type('Как красиво!'), 'Я рисую этот дом. Какой цвет для стены: жёлтый или розовый?');
assert.ok((await type('Розовый, конечно.')).startsWith('Розовый? Красиво, пусть будет розовый дом!'), 'a pink wall');
assert.equal(await type('Привет! Хочешь посмотреть?'), 'Ой, с бабушкой лучше на «вы»: «Здравствуйте! Хотите посмотреть?»');
await t.shot('dvory');
assert.ok((await type('Здравствуйте! Хотите посмотреть?')).startsWith('Молодец, Sam!'), 'the old lady loved the drawing');
await type('Да, очень нравятся!');
const notes = await finishConvo('dvory-feedback');
assert.ok(notes.some((x) => x.includes('Здравствуйте! Хотите посмотреть?')), `the ты to the old lady is noted with its вы form (${notes.join(' | ')})`);
await check('after the courtyards');
step('Chapter 4: Anya’s courtyards at three hearts (a pink wall; ты to the old lady whispered back, then вы; noted in the feedback)');

// Chapter 5: the café-bar «Огонёк»
await setChapter(5);
g0 = await liveGame(page);
await talkTo('kostya');
assert.equal(await lastLine(), 'Добрый вечер! Что будете пить?');
assert.equal(await type('Морс, пожалуйста.'), 'Пожалуйста! Что-нибудь к напитку? Есть гренки с чесноком и драники.');
assert.equal(await type('Гренки, пожалуйста.'), 'Приятного вечера! Ну, за что пьём?');
assert.equal(await type('На здоровье!'), 'Ха! «На здоровье» отвечают на «спасибо». А тост — это «За …!»: «За дружбу!»');
assert.equal(await type('За дружбу!'), 'Что-нибудь ещё?');
assert.equal(await type('Нет, спасибо. Счёт, пожалуйста.'), 'С вас 490 ₽. Картой или наличными?');
await t.shot('kafebar');
assert.equal(await type('Наличными.'), 'Спасибо! Хорошего вечера!');
await finishConvo();
assert.equal(spent(g0, await liveGame(page)), 49000, 'exactly 490 ₽: a mors and garlic croutons');
await check('after «Огонёк»');
step('«Огонёк»: a mors, croutons, 「На здоровье」 is no toast, 「За дружбу!」, the bill, 490 ₽ in cash');

// Chapter 6: the registration at the MFC
await setChapter(6);
await settle();
await page.evaluate(() => window.__world.teleportNear('svetlana'));
await t.sleep(1500);
await t.shot('fronts-west');
await talkTo('svetlana');
assert.equal(await lastLine(), 'Здравствуйте. У вас есть талон?');
assert.equal(await type('Да, номер сорок два.'), 'Хорошо. Чем могу помочь?');
assert.equal(await type('Мне нужна регистрация.'), 'Ваш паспорт и миграционную карту, пожалуйста.');
assert.equal(await type('Вот, пожалуйста.'), 'Спасибо. По какому адресу вы живёте?');
assert.equal(await type('Мясницкая улица, дом десять.'), 'А какая квартира?');
assert.equal(await type('Квартира двенадцать.'), 'Проверьте, всё правильно? И распишитесь вот здесь.');
assert.equal(await type('Да, всё правильно.'), 'Готово! Вот ваша регистрация. Добро пожаловать в Москву, Sam!');
await t.shot('mfc');
await type('Большое спасибо!');
await finishConvo();
await check('after the MFC');
const done = (await liveGame(page)).runs?.mos_mfc?.count ?? 0;
assert.ok(done >= 1, 'the registration is counted');
step('the MFC: the ticket, the papers, the street, the house and the flat, the signature');

await t.browser.close();
console.log(`moscow-chapters e2e passed (${AR ? 'ar' : 'en'}) in ${Math.round((Date.now() - T0) / 1000)}s`);
