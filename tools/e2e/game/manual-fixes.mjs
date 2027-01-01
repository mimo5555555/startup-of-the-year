// The fixes from the manual test of December 2026, played in the browser. A fresh profile, English or Arabic (--ar), at 360 px (or 1280 px
// with --wide):
// 1. Greetings' Start lesson and the completion's Back to the city keep a 44 to 64 px button at narrow, short and wide windows (no stretch).
// 2. A quiz answer is marked in words and with an icon on the picked and on the right option, with a verdict and a live region for screen
//    readers (not colour alone); the verdict text is the page text colour at 4.5:1 or more.
// 3. The typing hint is the item's own words (はい or hai, not こんにちは); a wrong answer shows the answer, says it can be tried again or skipped
//    with Next, and leaves the field open; the second try is accepted as practice.
// 4. The wrong quiz and typing answers count on Progress (Lesson quiz, Lesson typing, with a caption) and the signs count says it counts signs.
// 5. The Arabic word search finds مرحبًا by مرحبا, English and romaji still work, the page is right to left, and the review intervals are
//    words in the reader's language (no 1m, 10m, 3d).
// 6. From Hanako's school, the walk to Yuki goes around the planter and arrives; a Stop chip shows while walking and stops a walk.
// Screenshots in tools/e2e/shots/game/. Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/manual-fixes.mjs [--ar] [--wide]
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, onboard, skipBeats, start } from './_common.mjs';

const wide = process.argv.includes('--wide');
const [W, H] = wide ? [1280, 800] : [360, 780];
const t = await start(wide ? 'manual-fixes-wide' : 'manual-fixes', { width: W, height: H });
const { page } = t;
const L = t.arabic
  ? { or: ' أو ', optRight: 'الصحيحة', optWrong: 'الإجابة المختارة', quizRight: 'إجابة صحيحة!', sayInput: 'الإجابة، باليابانية أو بالحروف اللاتينية', sayWrong: 'ليست تمامًا. الإجابة الصحيحة:', sayNext: 'يمكن المحاولة مرة أخرى، أو المتابعة بزر «التالي».', retried: 'صحيح! (المحاولة الثانية للتدريب فقط، بلا نقاط.)', errQuiz: 'اختبار الدروس', errTyping: 'الكتابة في الدروس', errorsSub: 'تُحسب من الملاحظات بعد كل محادثة ومن الإجابات الخاطئة في الدروس.', found: 'لافتات اكتُشفت في طوكيو', walking: 'في الطريق إلى هناك' }
  : { or: ' or ', optRight: 'Correct', optWrong: 'Your answer', quizRight: 'Correct!', sayInput: 'Your answer, in Japanese or in romaji', sayWrong: 'Not quite. The answer is:', sayNext: 'Try again, or go on with Next.', retried: 'Right! (A second try is practice: no points.)', errQuiz: 'Lesson quiz', errTyping: 'Lesson typing', errorsSub: 'Counted from the feedback after each conversation and from wrong lesson answers.', found: 'Signs found in Tokyo', walking: 'Walking there' };
/** the kana and kanji of a text (drops romaji, punctuation and spaces) */
const jp = (s) => (s ?? '').replace(/[^\u3040-\u30ff\u3400-\u9fff々]/g, '');
const text = (sel) => page.evaluate((s) => document.querySelector(s)?.textContent ?? null, sel);
const next = () => page.locator('.lesson .panel-foot .btn.primary').click();
/** the quiz option with exactly this meaning (a part of it is not enough: "No" is in "Good afternoon" too); the first one when there is none */
const option = async (meaning) => {
  const all = await page.$$eval('.lesson .option .opt-text', (es) => es.map((e) => e.textContent.trim()));
  return page.locator('.lesson .option').nth(Math.max(0, all.indexOf(meaning)));
};
const SIZES = [[320, 568], [360, 780], [640, 360], [768, 1024], [1280, 800], [1440, 900]];

/** The contrast of an element's text on its own background (both opaque here), WCAG 2. */
const contrast = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    const rgb = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (m) return m[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number);
      const k = c.match(/color\(srgb ([^)]+)\)/);
      return k ? k[1].split(/[\s/]+/).filter(Boolean).slice(0, 3).map((v) => Number(v) * 255) : null;
    };
    const lum = ([r, g, b]) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const cs = getComputedStyle(el);
    const [a, b] = [lum(rgb(cs.color)), lum(rgb(cs.backgroundColor))].sort((x, y) => y - x);
    return { ratio: (a + 0.05) / (b + 0.05), size: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor };
  }, sel);

/** Start lesson and Back to the city: a normal button height at every window size (the tester saw them stretched to the panel's height). */
const assertButtonSizes = async (where) => {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await t.sleep(150);
    const r = await page.evaluate(() => {
      const b = document.querySelector('.lesson .center-col > .btn.primary').getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height) };
    });
    assert.ok(r.h >= 44 && r.h <= 64, `${where} at ${w}x${h}: button ${r.w}x${r.h}`);
    assert.ok(r.w <= 421 && r.w >= Math.min(200, w - 48), `${where} at ${w}x${h}: button ${r.w}x${r.h}`);
    await assertNoHScroll(page, `${where} at ${w}x${h}`);
  }
  await page.setViewportSize({ width: W, height: H });
  await t.sleep(150);
};

t.step(`onboarding (${t.arabic ? 'Arabic' : 'English'}, ${W}x${H})`);
await onboard(page, { arabic: t.arabic });
await t.sleep(1200);
await skipBeats(page).catch(() => {});
await page.evaluate(() => {
  const s = window.__lw.useStore;
  s.setState({ lessonId: 'greetings' });
  s.getState().go('lesson');
});
await page.waitForSelector('.lesson .center-col > .btn.primary');

t.step('1. Start lesson keeps its height at narrow, short and wide windows');
await assertButtonSizes('Start lesson');
await t.shot('01-start');
await page.locator('.lesson .center-col > .btn.primary').click();

t.step('the cards (their words and meanings, to answer the quiz)');
const meaningOf = new Map();
for (let n = 0; n < 20 && !(await page.locator('.lesson .options').count()); n++) {
  const ja = jp(await text('.lesson-card .ja'));
  const meaning = (await text('.lesson-card .meaning'))?.trim();
  if (ja && meaning) meaningOf.set(ja, meaning);
  await next();
  await t.sleep(120);
}
assert.ok(meaningOf.size >= 5, `cards seen: ${meaningOf.size}`);

t.step('2. a wrong quiz pick is marked in words and with an icon, and read out');
const quizJa = jp(await text('.lesson-card .ja'));
const right = meaningOf.get(quizJa);
assert.ok(right, `the quiz word ${quizJa} was on a card`);
const opts = await page.$$eval('.lesson .option .opt-text', (es) => es.map((e) => e.textContent.trim()));
const wrongIdx = opts.findIndex((o) => o !== right);
await page.locator('.lesson .option').nth(wrongIdx).click();
await t.sleep(200);
const after = await page.$$eval('.lesson .option', (bs) =>
  bs.map((b) => ({ text: b.querySelector('.opt-text').textContent.trim(), state: b.dataset.state ?? '', tag: b.querySelector('.opt-tag')?.textContent.trim() ?? '', icon: !!b.querySelector('.opt-tag svg'), disabled: b.disabled })),
);
assert.equal(after[wrongIdx].state, 'wrong');
assert.equal(after[wrongIdx].tag, L.optWrong);
assert.ok(after[wrongIdx].icon, 'an icon on the wrong pick');
const rightOpt = after.find((o) => o.text === right);
assert.equal(rightOpt.state, 'right');
assert.equal(rightOpt.tag, L.optRight);
assert.ok(rightOpt.icon, 'an icon on the right answer');
assert.ok(after.every((o) => o.disabled), 'the options are locked after a pick');
assert.equal(after.filter((o) => o.state).length, 2, 'only the pick and the right answer are marked');
const quizVerdict = await text('.lesson .verdict.wrong');
assert.ok(quizVerdict?.includes(right), `verdict: ${quizVerdict}`);
assert.ok((await text('.lesson [role=status]'))?.includes(right), 'the live region says the right meaning');
const qc = await contrast('.lesson .verdict.wrong');
assert.ok(qc.ratio >= 4.5 && qc.size >= 16, `quiz verdict ${qc.color} on ${qc.bg}: ${qc.ratio.toFixed(2)}:1 at ${qc.size}px`);
await t.shot('02-quiz-wrong');
await next();
await t.sleep(150);

t.step('a right pick says so, in words and to a screen reader');
const ja2 = jp(await text('.lesson-card .ja'));
await (await option(meaningOf.get(ja2))).click();
await t.sleep(200);
assert.ok((await text('.lesson .verdict.right'))?.includes(L.quizRight));
assert.ok((await text('.lesson [role=status]'))?.includes(L.quizRight));
await next();
await t.sleep(150);
for (let n = 0; n < 12 && !(await page.locator('.lesson input.say').count()); n++) {
  const ja = jp(await text('.lesson-card .ja'));
  await (await option(meaningOf.get(ja))).click();
  await t.sleep(120);
  await next();
  await t.sleep(150);
}

t.step('3. the typing hint is the item own words; a wrong answer can be tried again');
const sayJa = jp(await text('.lesson-card .ja.dim-text'));
const input = page.locator('.lesson input.say');
const placeholder = await input.getAttribute('placeholder');
assert.equal(jp(placeholder), sayJa, `placeholder "${placeholder}" for ${sayJa}`);
assert.ok(placeholder.includes(L.or), placeholder);
if (sayJa !== 'こんにちは') assert.ok(!placeholder.includes('こんにちは'), placeholder);
assert.equal(await input.getAttribute('aria-label'), L.sayInput);
await input.fill('zzz');
await page.locator('.lesson .send').click();
await t.sleep(250);
const sayVerdict = await text('.lesson .verdict.say-answer');
assert.ok(sayVerdict?.includes(L.sayWrong) && sayVerdict.includes(L.sayNext), `typing verdict: ${sayVerdict}`);
assert.equal(jp(await text('.lesson .verdict.say-answer .ja')), sayJa, 'the answer is shown');
assert.equal(await input.isDisabled(), false, 'the field stays open for a second try');
assert.ok((await text('.lesson [role=status]'))?.includes(L.sayNext), 'the live region says what happens next');
// its lines sit on the verdict box's background (theirs is transparent): the box's colours are the ones to measure
const px = await page.$$eval('.lesson .say-answer-head, .lesson .say-answer-next', (es) => es.map((e) => parseFloat(getComputedStyle(e).fontSize)));
assert.ok(px.length === 2 && px.every((v) => v >= 15), `typing verdict text sizes: ${px.join(', ')}`);
const sc = await contrast('.lesson .verdict.say-answer');
assert.ok(sc.ratio >= 4.5, `typing verdict ${sc.color} on ${sc.bg}: ${sc.ratio.toFixed(2)}:1`);
await t.shot('03-typing-wrong');
await input.fill(placeholder.split(L.or)[0].trim());
await page.locator('.lesson .send').click();
await t.sleep(250);
assert.ok((await text('.lesson .verdict.right'))?.includes(L.retried), 'a right second try is practice');
assert.equal(await input.isDisabled(), true);
await t.shot('04-typing-retried');
for (let n = 0; n < 12 && !(await page.locator('.lesson .done-badge').count()); n++) {
  await next();
  await t.sleep(150);
}
await page.waitForSelector('.lesson .done-badge');
const review = jp(await text('.lesson .done-review'));
assert.ok(review.includes(sayJa) && review.includes(quizJa), `the done screen names what comes back first: ${review}`);

t.step('1. Back to the city keeps its height too');
await assertButtonSizes('Back to the city');
await t.shot('05-done');
await page.locator('.lesson .center-col > .btn.primary').click();
await t.sleep(500);
await skipBeats(page).catch(() => {});

t.step('4. the lesson mistakes count on Progress, with what the section counts');
const errors = await page.evaluate(() => window.__lw.useStore.getState().errors);
assert.ok(errors.lesson_quiz >= 1 && errors.lesson_typing >= 1, JSON.stringify(errors));
const due = await page.evaluate(() => window.__lw.useStore.getState().vocab.filter((v) => Date.parse(v.card.due) <= Date.now()).map((v) => v.s));
assert.ok(due.includes(sayJa) && due.includes(quizJa), `due now: ${due.join(' ')}`);
await page.evaluate(() => window.__lw.useStore.getState().go('stats'));
await page.waitForSelector('.panel');
await t.sleep(300);
const stats = await page.locator('.panel').innerText();
for (const s of [L.errQuiz, L.errTyping, L.errorsSub, L.found]) assert.ok(stats.includes(s), `Progress shows "${s}"`);
await assertNoHScroll(page, 'progress');
await t.shot('06-progress');

t.step('5. the Arabic word search ignores diacritics; the page is right to left');
if (!t.arabic) await page.evaluate(() => window.__lw.useStore.getState().setUiLang('ar'));
await page.evaluate(() => window.__lw.useStore.getState().go('vocab'));
await page.waitForSelector('[role=tab]');
await page.getByRole('tab').nth(1).click();
await t.sleep(200);
assert.equal(await page.evaluate(() => document.querySelector('.panel')?.getAttribute('dir')), 'rtl');
for (const [q, min] of [['مرحبا', 1], ['مرحبًا', 1], ['شكرا', 1], ['hello', 1], ['konnichiwa', 1], ['こんにちは', 1], ['zzzz', 0]]) {
  await page.fill('#vsearch', q);
  await t.sleep(120);
  const rows = await page.locator('.word-row').allInnerTexts();
  assert.ok(min ? rows.length >= min : rows.length === 0, `search ${q}: ${rows.length} rows`);
  if (q === 'مرحبا') assert.ok(rows.some((r) => r.includes('こんにちは')), 'مرحبا finds こんにちは');
}
await t.shot('07-search-ar');
await page.getByRole('tab').nth(0).click();
await t.sleep(300);
if (!(await page.locator('.rate-grid .rate').count()) && (await page.locator('.rate-row .btn.primary').count())) {
  await page.locator('.rate-row .btn.primary').click();
  await t.sleep(250);
}
const labelsAr = await page.$$eval('.rate-grid .rate small', (es) => es.map((e) => e.textContent.trim()));
if (labelsAr.length) {
  assert.equal(labelsAr.length, 4);
  for (const l of labelsAr) assert.ok(!/[a-z]/i.test(l), `Arabic interval "${l}"`);
  await t.shot('08-intervals-ar');
  await page.evaluate(() => window.__lw.useStore.getState().setUiLang('en'));
  await t.sleep(200);
  const labelsEn = await page.$$eval('.rate-grid .rate small', (es) => es.map((e) => e.textContent.trim()));
  for (const l of labelsEn) assert.match(l, /^\d+ (min|hr|days?|months?|years?)$/, `English interval "${l}"`);
  if (t.arabic) await page.evaluate(() => window.__lw.useStore.getState().setUiLang('ar'));
} else {
  console.log('  no card to rate in this profile: the interval words are covered by apps/mobile/test/manual-test.test.ts');
}
if (!t.arabic) await page.evaluate(() => window.__lw.useStore.getState().setUiLang('en'));
await page.evaluate(() => window.__lw.useStore.getState().go('world'));
await t.sleep(500);
await skipBeats(page).catch(() => {});

t.step('6. the walk from Hanako to Yuki arrives, with a Stop chip while walking');
await page.evaluate(() => window.__world.teleportNear('hanako'));
await t.sleep(600);
// the spot "next up" walks to (approachPoint: Yuki faces +z, radius 5.4 x 0.62)
await page.evaluate(() => {
  const w = window.__world;
  const p = w.npcPosition('yuki');
  w.walkTo(p.x, p.z + 5.4 * 0.62);
});
const t0 = Date.now();
await page.waitForSelector('.walk-stop', { timeout: 2000 });
assert.ok((await page.locator('.walk-stop').innerText()).includes(L.walking));
const chip = await page.locator('.walk-stop').boundingBox();
assert.ok(chip.height >= 44, `Stop chip ${Math.round(chip.width)}x${Math.round(chip.height)}`);
await t.shot('09-walking');
let s = null;
while (Date.now() - t0 < 12_000) {
  await t.sleep(200);
  s = await page.evaluate(() => ({ moving: !!window.__world.moveTarget, nearby: window.__world.snapshot().nearby }));
  if (!s.moving) break;
}
assert.equal(s.moving, false, 'the walk ended within 12 s');
assert.equal(s.nearby, 'yuki', `arrived beside Yuki (nearby: ${s.nearby})`);
await t.sleep(200);
assert.equal(await page.locator('.walk-stop').count(), 0, 'the Stop chip goes away on arrival');
console.log(`  arrived in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await t.shot('10-arrived');

t.step('the Stop chip stops a walk');
await page.evaluate(() => window.__world.walkTo(60, 8));
await page.waitForSelector('.walk-stop', { timeout: 2000 });
await t.sleep(500);
await page.locator('.walk-stop').click();
await t.sleep(300);
const p1 = await page.evaluate(() => window.__world.snapshot().player);
await t.sleep(600);
const p2 = await page.evaluate(() => window.__world.snapshot().player);
assert.ok(Math.hypot(p2.x - p1.x, p2.z - p1.z) < 0.05, 'the player stands still after Stop');
assert.equal(await page.locator('.walk-stop').count(), 0);

await assertNoHScroll(page, 'final');
assertNoConsoleErrors(t.logs);
await t.browser.close();
console.log('manual-fixes e2e ok');
