// Koko, the guide: the first visit to the street opens Koko's tour of the HUD (a card per part that is on screen, a spotlight on it,
// the stick on a phone; Back and Next; the last card names the first goal), and it does not come back once done. Koko's button on the
// HUD (44 px, clear of the other controls), the sheet it opens: the next goal and "Take me there" (the walk starts), a question from the
// chips answered at once, a typed one answered by heart (the dev server has no AI: the same answer as the chip), a question Koko cannot
// answer, the tour again; next to a character, E or Enter starts no talk while the sheet is open. The nudge after a quiet while (English run). A screen's note the first time only (Quests, Wallet, Settings),
// the tips switched off in Settings (no note on Progress), the tour replayed from Settings. English or Arabic (--ar), 360 px, no
// horizontal scroll, no console errors. Screenshots in tools/e2e/shots/game/.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/guide.mjs [--ar]
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, onboard, openSettings, skipBeats, start } from './_common.mjs';

const t = await start('guide');
const { page } = t;
const AR = /[؀-ۿ]/;

/** what each card of the tour points at (src/guide/guideLogic.ts) */
const TARGETS = {
  stick: ['.hud .stick'],
  goal: ['.hud .hud-track'],
  signs: ['.hud .found'],
  wallet: ['.hud .hud-wallet'],
  level: ['.hud .lvl', '.hud .flame'],
  menu: ['.hud [data-guide=menu]'],
  map: ['.hud .minimap'],
  koko: ['.hud .guide-btn'],
};

const rectOf = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
}, sel);
const unionOf = (sels) => page.evaluate((list) => {
  let x = Infinity, y = Infinity, r = -Infinity, b = -Infinity;
  for (const s of list) for (const el of document.querySelectorAll(s)) {
    const q = el.getBoundingClientRect();
    if (!q.width || !q.height) continue;
    x = Math.min(x, q.left); y = Math.min(y, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
  }
  return x === Infinity ? null : { x, y, r, b };
}, sels);
const [W, H] = await page.evaluate(() => [window.innerWidth, window.innerHeight]); // 360 x 780, or E2E_SIZE
const overlap = (a, b) => !!a && !!b && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
const inside = (a) => a.x >= -1 && a.y >= -1 && a.r <= W + 1 && a.b <= H + 1;
const screen = () => page.evaluate(() => window.__lw.useStore.getState().screen);
const settings = () => page.evaluate(() => window.__lw.useStore.getState().settings);
const go = (s) => page.evaluate((x) => window.__lw.useStore.getState().go(x), s);
const toWorld = async () => {
  await go('world');
  await page.waitForSelector('.hud', { timeout: 15000 });
  await t.sleep(300);
};
const kokoLines = () => page.locator('.guide-log .guide-say.koko:not(.thinking):not([data-hint])').allInnerTexts();

await onboard(page, { arabic: t.arabic, tour: true });
await skipBeats(page).catch(() => {});

t.step("Koko's tour opens on the street, Koko in the middle with the tour or a skip");
await page.waitForSelector('.guide-tour', { timeout: 15000 });
await t.sleep(1000);
assert.equal(await page.getAttribute('.guide-tour', 'data-step'), 'hello');
assert.equal(await page.getAttribute('.guide-tour', 'dir'), t.arabic ? 'rtl' : 'ltr');
assert.equal(await page.locator('.guide-tour .guide-dim').count(), 1, 'the street dimmed behind the first card');
assert.equal(await page.locator('.guide-tour .guide-skip').count(), 1, 'a skip');
assert.equal(await page.locator('.guide-tour .guide-back').count(), 0, 'no Back on the first card');
const hello = await page.locator('.guide-tour .guide-say').innerText();
if (t.arabic) assert.match(hello, AR, 'Koko speaks Arabic');
assert.ok(inside(await rectOf('.guide-card')), 'the card is on screen');
await assertNoHScroll(page, 'tour');
for (const s of ['.guide-tour .guide-next', '.guide-tour .guide-skip']) {
  const r = await rectOf(s);
  assert.ok(r.h >= 43.5, `${s} is at least 44 px tall (${r.h})`);
}
await t.shot('01-hello');

t.step('every card: the spotlight on its part of the HUD, the card clear of it and on screen; Back goes back');
const seen = [];
let byeText = '';
for (let i = 0; i < 20; i++) {
  const step = await page.getAttribute('.guide-tour', 'data-step');
  seen.push(step);
  await t.sleep(450);
  const card = await rectOf('.guide-card');
  assert.ok(inside(card), `${step}: the card is on screen (${JSON.stringify(card)})`);
  if (TARGETS[step] && step !== 'stick') assert.equal(await page.locator('.guide-spot').count(), 1, `${step}: a spotlight`);
  if (await page.locator('.guide-spot').count()) {
    const spot = await rectOf('.guide-spot');
    const target = await unionOf(TARGETS[step] ?? []);
    assert.ok(target, `${step}: what the spotlight is on is on screen`);
    assert.ok(spot.x <= target.x + 1 && spot.y <= target.y + 1 && spot.r >= target.r - 1 && spot.b >= target.b - 1, `${step}: the spotlight covers its target`);
    assert.ok(!overlap(spot, card), `${step}: the card does not cover the spotlight`);
  }
  if (['stick', 'menu', 'koko'].includes(step)) await t.shot(`02-${step}`);
  if (step === 'look' && !seen.includes('back-checked')) {
    await page.locator('.guide-tour .guide-back').click();
    await t.sleep(300);
    assert.equal(await page.getAttribute('.guide-tour', 'data-step'), 'stick', 'Back goes back a card');
    seen.push('back-checked');
    await page.locator('.guide-tour .guide-next').click();
    await t.sleep(300);
    continue;
  }
  if (step === 'bye') {
    byeText = await page.locator('.guide-tour .guide-say').innerText();
    assert.equal(await page.locator('.guide-tour .guide-skip').count(), 0, 'no skip on the last card');
    await t.shot('03-bye');
    break;
  }
  await page.locator('.guide-tour .guide-next').click();
  await t.sleep(200);
}
const steps = seen.filter((s) => s !== 'back-checked');
console.log('  tour:', steps.join(' '));
assert.equal(steps[0], 'hello');
assert.equal(steps.at(-1), 'bye');
for (const s of ['stick', 'look', 'talk', 'wallet', 'menu', 'map', 'koko']) assert.ok(steps.includes(s), `the tour shows ${s}`);
// a phone (a touch screen): the stick, with a spotlight
assert.ok(steps.includes('goal'), 'the first goal is on the card, and the tour shows it');

t.step('done: the tour goes and stays gone after a reload');
await page.locator('.guide-tour .guide-next').click();
await t.sleep(400);
assert.equal(await page.locator('.guide-tour').count(), 0, 'the tour is gone');
assert.equal((await settings()).seenTutorial, true, 'seen');
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 });
await skipBeats(page).catch(() => {});
await page.waitForSelector('.hud', { timeout: 15000 });
await t.sleep(800);
assert.equal(await page.locator('.guide-tour').count(), 0, 'no tour after a reload');

t.step('a toast on the street shows under the HUD, not over the wallet or the goal card');
await page.evaluate(() => window.__lw.useStore.getState().say('Switched to lighter graphics to keep things smooth.'));
await page.waitForFunction(() => getComputedStyle(document.querySelector('.toast') ?? document.body).opacity === '1' && !!document.querySelector('.toast'));
await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.toast')).transform).m42 === 0); // it has come down into its place
const toast = await rectOf('.toast');
for (const s of ['.hud .hud-wallet', '.hud .hud-track', '.hud .lvl', '.hud .minimap', '.hud [data-guide=menu]']) {
  const r = await rectOf(s);
  assert.ok(!overlap(toast, r), `the toast is clear of ${s} (${JSON.stringify({ toast, [s]: r })})`);
}
await t.shot('04a-toast');
// the goal card comes a moment after the message (the street has just opened): the message makes room for it
const late = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const card = document.querySelector('.hud .hud-track');
  const twin = card.cloneNode(true);
  const gap = document.createComment('');
  card.replaceWith(gap);
  window.__lw.useStore.getState().say('Saved to your words.');
  await wait(300);
  gap.replaceWith(twin);
  await wait(300);
  const [a, b] = [document.querySelector('.toast'), twin].map((el) => el.getBoundingClientRect());
  twin.replaceWith(card);
  return { toast: a.top, card: b.bottom };
});
assert.ok(late.toast >= late.card, `the toast makes room for a goal card that comes later (${JSON.stringify(late)})`);

t.step("Koko's button: on the HUD, 44 px, clear of the other controls");
const btn = await rectOf('.hud .guide-btn');
assert.ok(btn && btn.w >= 43.5 && btn.h >= 43.5, `Koko's button is at least 44 px (${btn?.w}x${btn?.h})`);
assert.ok(inside(btn), "Koko's button is on screen");
for (const s of ['.hud .stick', '.hud .minimap', '.hud .hud-wallet', '.hud .hud-track', '.hud [data-guide=menu]', '.hud .lvl', '.hud .found', '.hud .talk-btn', '.hud .hud-jump', '.hud .sw-invite-btn'])
  assert.ok(!overlap(btn, await rectOf(s)), `Koko's button is clear of ${s}`);

t.step('the sheet: the next goal (the one the tour named) and Take me there');
await page.locator('.hud .guide-btn').click();
await page.waitForSelector('.guide-sheet', { timeout: 5000 });
await t.sleep(400);
const goal = (await page.locator('.guide-log [data-hint] strong').innerText()).trim();
assert.ok(goal.length > 2, 'the sheet names the next goal');
assert.ok(byeText.includes(goal), `the tour's last card named the same goal («${goal}»)`);
for (const s of ['.guide-go', '.guide-ask', '.guide-replay']) {
  const r = await rectOf(`.guide-sheet ${s}`);
  assert.ok(r && r.h >= 43.5, `${s} is at least 44 px tall`);
}
await assertNoHScroll(page, 'sheet');
await t.shot('04-sheet');
const before = await page.evaluate(() => window.__world.snapshot().player);
await page.locator('.guide-sheet .guide-go').click();
await t.sleep(1800);
assert.equal(await page.locator('.guide-sheet').count(), 0, 'the sheet closes');
const after = await page.evaluate(() => window.__world.snapshot().player);
assert.ok(Math.hypot(after.x - before.x, after.z - before.z) > 0.5, `Take me there walks (${JSON.stringify(before)} -> ${JSON.stringify(after)})`);

t.step('a question from the chips, answered at once; the same one typed, answered by heart; one Koko cannot answer');
await page.locator('.hud .guide-btn').click();
await page.waitForSelector('.guide-sheet');
await page.locator('.guide-sheet .guide-ask').click();
await page.waitForSelector('.guide-chips .guide-chip');
const chips = await page.locator('.guide-chip').evaluateAll((els) => els.map((e) => e.getAttribute('data-topic')));
assert.deepEqual(chips, ['stuck', 'money', 'talk', 'friends', 'level', 'words', 'calls', 'goen'], 'the chips (Tokyo has the shrine)');
for (const r of await page.locator('.guide-chip').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) assert.ok(r >= 43.5, 'chips are 44 px');
await page.locator('.guide-chip[data-topic=money]').click();
await t.sleep(300);
const afterChip = await kokoLines();
assert.equal(afterChip.length, 1, 'Koko answers the chip');
const moneyAnswer = afterChip[0];
assert.ok(moneyAnswer.length > 20);
if (t.arabic) assert.match(moneyAnswer, AR);
await page.fill('.guide-input', t.arabic ? 'كيف أكسب المال؟' : 'how can I earn money?');
await page.locator('.guide-send').click();
await page.waitForFunction((n) => document.querySelectorAll('.guide-log .guide-say.koko:not(.thinking):not([data-hint])').length > n, afterChip.length, { timeout: 30000 });
const afterTyped = await kokoLines();
assert.equal(afterTyped.at(-1), moneyAnswer, 'the typed question gets the same answer by heart (no AI on the dev server)');
assert.equal(await page.inputValue('.guide-input'), '', 'the box is empty again');
await page.fill('.guide-input', 'zzz qqq xyzzy');
await page.locator('.guide-send').click();
await page.waitForFunction((n) => document.querySelectorAll('.guide-log .guide-say.koko:not(.thinking):not([data-hint])').length > n, afterTyped.length, { timeout: 30000 });
const unknown = (await kokoLines()).at(-1);
assert.notEqual(unknown, moneyAnswer, 'a question Koko cannot answer gets its kind "no idea"');
assert.equal(await page.locator('.guide-log .guide-say.me').count(), 3, "the player's three questions are in the log");
await assertNoHScroll(page, 'questions');
await t.shot('05-questions');
await page.locator('.guide-sheet .word-close').click();
await t.sleep(300);

t.step('the tour again, from the sheet');
await page.locator('.hud .guide-btn').click();
await page.waitForSelector('.guide-sheet');
await page.locator('.guide-sheet .guide-replay').click();
await page.waitForSelector('.guide-tour', { timeout: 5000 });
assert.equal(await page.getAttribute('.guide-tour', 'data-step'), 'hello', 'from the first card');
await page.locator('.guide-tour .guide-skip').click();
await t.sleep(300);
assert.equal(await page.locator('.guide-tour').count(), 0, 'skipped');
assert.equal((await settings()).seenTutorial, true);

t.step("next to a character with Koko's sheet open, E and Enter do not start a talk (Enter is the focused button's); closed, E does");
await page.evaluate(() => window.__world.teleportNear('tanaka'));
await page.waitForFunction(() => window.__world.nearby === 'tanaka', null, { timeout: 20000 });
await t.sleep(600);
const talking = () => page.locator('.msg.char, .prep, .hud-sheet:not(.guide-sheet)').count();
await page.locator('.hud .guide-btn').click();
await page.waitForSelector('.guide-sheet');
await page.keyboard.press('e');
await t.sleep(500);
assert.equal(await talking(), 0, 'E with the sheet open: no talk');
await page.locator('.guide-sheet .word-close').focus();
await page.keyboard.press('Enter');
await t.sleep(500);
assert.equal(await page.locator('.guide-sheet').count(), 0, 'Enter on the close button closes the sheet');
assert.equal(await talking(), 0, '... and starts no talk');
await page.keyboard.press('e');
await page.waitForSelector('.msg.char, .prep, .hud-sheet:not(.guide-sheet)', { timeout: 15000 });
if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
await page.waitForSelector('.msg.char', { timeout: 15000 });
await page.evaluate(() => window.__lw.useUi.getState().endConvo());
await page.waitForSelector('.hud', { timeout: 15000 });
await t.sleep(600);

if (!t.arabic) {
  t.step('the nudge: after a quiet while, Koko says what to do next; a tap on it opens the sheet');
  await page.waitForSelector('.guide-bubble', { timeout: 75000 });
  const bubble = await page.locator('.guide-bubble').innerText();
  assert.ok(bubble.includes(goal) || bubble.length > 20, `the nudge: «${bubble}»`);
  assert.ok(inside(await rectOf('.guide-bubble')), 'the bubble is on screen');
  assert.ok((await rectOf('.guide-bubble')).h >= 43.5, 'the bubble is a 44 px target');
  await t.shot('06-nudge');
  await page.locator('.guide-bubble').click();
  await page.waitForSelector('.guide-sheet');
  assert.equal(await page.locator('.guide-bubble').count(), 0, 'the bubble goes when the sheet opens');
  await page.locator('.guide-sheet .word-close').click();
  await t.sleep(300);
}

t.step("a screen's note the first time only: Quests (Got it), Wallet (left without it)");
await go('quests');
await page.waitForSelector('.guide-note[data-note=quests]', { timeout: 10000 });
await t.sleep(500);
const note = await rectOf('.guide-note');
assert.ok(inside(note), 'the note is on screen');
assert.ok((await rectOf('.guide-note-ok')).h >= 43.5, 'Got it is 44 px');
if (t.arabic) assert.match(await page.locator('.guide-note p').innerText(), AR);
await assertNoHScroll(page, 'quests note');
await t.shot('07-note');
await page.locator('.guide-note-ok').click();
await t.sleep(200);
assert.equal(await page.locator('.guide-note').count(), 0, 'Got it folds it away');
await toWorld();
await go('quests');
await t.sleep(600);
assert.equal(await page.locator('.guide-note').count(), 0, 'no note the second time');
await toWorld();
await go('wallet');
await page.waitForSelector('.guide-note[data-note=wallet]', { timeout: 10000 });
await toWorld();
await go('wallet');
await t.sleep(600);
assert.equal(await page.locator('.guide-note').count(), 0, 'a note counts as seen once shown');
assert.deepEqual((await settings()).guideSeen, ['quests', 'wallet']);

t.step('Settings: its note, the tips switched off (no note on Progress), the tour replayed');
await toWorld();
await openSettings(page);
await page.waitForSelector('.guide-note[data-note=settings]');
const tips = page.locator('[data-guide-settings] .row-switch');
assert.equal(await tips.getAttribute('aria-checked'), 'true', "Koko's tips start on");
await tips.scrollIntoViewIfNeeded();
await t.shot('08-settings');
await tips.click();
assert.equal(await tips.getAttribute('aria-checked'), 'false');
assert.equal((await settings()).guideTips, false);
await toWorld();
await go('stats');
await t.sleep(600);
assert.equal(await page.locator('.guide-note').count(), 0, 'no note with the tips off');
await toWorld();
await openSettings(page);
await page.locator('[data-guide-settings] .row-switch').click();
assert.equal((await settings()).guideTips, true, 'tips back on');
await page.locator('.guide-replay-tour').scrollIntoViewIfNeeded();
await page.locator('.guide-replay-tour').click();
await page.waitForSelector('.guide-tour', { timeout: 10000 });
assert.equal(await screen(), 'world', 'the tour runs on the street');
assert.equal(await page.getAttribute('.guide-tour', 'data-step'), 'hello');
await page.keyboard.press('Escape');
await t.sleep(300);
assert.equal(await page.locator('.guide-tour').count(), 0, 'Escape skips the tour');

await assertNoHScroll(page, 'end');
assertNoConsoleErrors(t.logs);
await t.browser.close();
console.log('guide ok');
