// AI video calls in the REAL UI at 360 px, English or Arabic (--ar), with /api/call answered by a scripted partner (the real model is
// never called here):
//   the menu's "Video calls" -> the setup: the city's friends and the host, the subjects, the levels, the privacy note -> a call with Yuki
//   about food: the caption with tappable words (one glossed by the call), the translation, a suggestion tapped, a typed line, a
//   correction under it -> hanging up: the goodbye and the summary (what went well, the correction, the words, saving one to the notebook,
//   what Yuki will remember, XP) -> "Call again": the request carries what Yuki remembers -> an interview with the host (only the host
//   is offered) -> a turn that fails (429) and its retry -> the calls on a break (the account cannot pay): the call says so, the setup
//   too, and they are back when the break is over -> the calls switched off on the server: the setup says so, no start button.
//   After every step: no horizontal scroll, no console error.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/calls.mjs [--ar]
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, onboard, skipBeats, start } from './_common.mjs';

const t = await start('calls');
const { page } = t;
const AR = t.arabic;
const T0 = Date.now();
const step = (m) => console.log(`• [${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
const check = async (where) => {
  await assertNoHScroll(page, where);
  assertNoConsoleErrors(t.logs);
};

// ---------------------------------------------------------------------------------------------------------------
// The scripted partner
// ---------------------------------------------------------------------------------------------------------------
const requests = [];
let enabled = true;
let paused = false;
let failNext = 0;
const turn = (body) => {
  const mine = body.history.filter((h) => h.who === 'me');
  const tr = (en, ar) => (body.ui === 'ar' ? ar : en);
  const base = { reading: '', mood: 'happy', feedback: null, glossary: [], ended: false, summary: null };
  if (body.end)
    return {
      ...base,
      reply: 'またね、サムさん！',
      translation: tr('See you, Sam!', 'إلى اللقاء يا سام!'),
      ended: true,
      summary: {
        praise: tr('You told me about your ramen in full sentences.', 'حدّثتني عن الرامن بجمل كاملة.'),
        tips: [tr('Use を before the verb: ラーメンを食べました.', 'استخدم を قبل الفعل: ラーメンを食べました.')],
        remember: ['Sam ate ramen today.', 'Sam likes spicy food.'],
      },
    };
  if (body.topic === 'job_cafe')
    return { ...base, reply: 'こんにちは。店長の森です。カフェで働いたことがありますか？', translation: tr('Hello. I am Mori, the manager. Have you worked in a café?', 'مرحبًا. أنا موري، المديرة. هل عملت في مقهى؟'), mood: 'neutral', suggestions: [{ text: 'はい、あります。', meaning: tr('Yes, I have.', 'نعم، عملت.') }] };
  if (mine.length === 0)
    return {
      ...base,
      reply: 'サムさん、こんにちは！今日は何を食べましたか？',
      reading: 'さむさん、こんにちは！ きょうは なにを たべましたか？',
      translation: tr('Hi Sam! What did you eat today?', 'أهلًا يا سام! ماذا أكلت اليوم؟'),
      glossary: [{ word: '食べました', meaning: tr('ate', 'أكلت') }],
      suggestions: [
        { text: 'ラーメンを食べました。', meaning: tr('I ate ramen.', 'أكلت رامن.') },
        { text: 'まだです。', meaning: tr('Not yet.', 'ليس بعد.') },
      ],
    };
  if (mine.length === 1)
    return { ...base, reply: 'いいですね！ラーメンが好きですか？', translation: tr('Nice! Do you like ramen?', 'جميل! هل تحب الرامن؟'), mood: 'excited', suggestions: [{ text: 'はい、大好きです。', meaning: tr('Yes, I love it.', 'نعم، أحبه كثيرًا.') }] };
  return {
    ...base,
    reply: 'わたしも辛いのが好きです！',
    translation: tr('I like spicy food too!', 'أنا أيضًا أحب الطعام الحار!'),
    mood: 'surprised',
    feedback: { said: mine.at(-1).text, better: '辛いラーメンが好きです', note: tr('Put が after what you like.', 'ضع が بعد ما تحبه.') },
    suggestions: [{ text: 'そうですか！', meaning: tr('Really!', 'حقًا!') }],
  };
};
await page.route('**/api/call', async (route) => {
  const req = route.request();
  if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(paused ? { enabled: false, paused } : { enabled }) });
  const body = req.postDataJSON();
  requests.push(body);
  await new Promise((r) => setTimeout(r, 300));
  if (paused) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'paused' }) });
  if (failNext > 0) {
    failNext--;
    return route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'busy' }) });
  }
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ reply: turn(body) }) });
});

// ---------------------------------------------------------------------------------------------------------------
await onboard(page, { arabic: AR });
await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true, autoSpeak: false }));
await skipBeats(page);
await t.sleep(800);
step('onboarded (Japanese, Tokyo)');

const openCalls = async () => {
  await page.locator('.icon-btn.glass[aria-expanded]').first().click();
  await page.locator('[data-menu=calls]').click();
  await page.waitForSelector('[data-screen=calls]');
};
await openCalls();
await page.waitForSelector('[data-act=start-call]:not([disabled])', { timeout: 15000 });
const partners = await page.locator('[data-partner]').evaluateAll((els) => els.map((e) => e.getAttribute('data-partner')));
assert.ok(partners.includes('yuki') && partners.at(-1) === 'call_host', `the friends, then the host (${partners})`);
assert.equal(await page.locator('[data-topic]').count(), 10, 'ten subjects to chat about');
assert.equal(await page.locator('[data-level]').count(), 4);
assert.ok((await page.locator('.call-privacy').innerText()).includes('Claude'), 'the privacy note names the service');
await page.locator('[data-partner=yuki]').click();
await page.locator('[data-topic=food]').click();
await t.shot('setup');
await check('setup');
step(`the setup: ${partners.length} partners, 10 subjects, 4 levels, the privacy note`);

// the call
await page.locator('[data-act=start-call]').click();
await page.waitForSelector('[data-screen=call]');
await page.waitForSelector('.call-line[data-who=ai]', { timeout: 15000 });
assert.equal(requests[0].history.length, 0, 'the call opens with the character');
assert.equal(requests[0].partner.name, 'Yuki');
assert.equal(requests[0].topic, 'food');
assert.equal(requests[0].ui, AR ? 'ar' : 'en');
const words = async () => (await page.locator('.call-line[data-who=ai] .jp').allInnerTexts()).join('');
const caption = await words();
assert.ok(caption.replace(/\s/g, '').includes('今日は何を食べましたか'), `the caption (${caption})`);
assert.ok(await page.locator('.call-reading').count(), 'the reading in hiragana');
// the translation toggles (it starts on when the learner has auto-translate on)
const trOn = (await page.locator('.call-tr').count()) > 0;
await page.locator('[data-act=translate]').click();
assert.equal((await page.locator('.call-tr').count()) > 0, !trOn, 'the translation toggles');
if (trOn) await page.locator('[data-act=translate]').click();
assert.ok((await page.locator('.call-tr').innerText()).length > 3, 'the translation');
await t.shot('call');
await check('the call');
// a word glossed by the call itself
const glossed = page.locator('.call-line[data-who=ai] .tok.tap', { hasText: '食べました' });
if (await glossed.count()) {
  await glossed.first().click();
  await page.waitForSelector('.word-scrim');
  await t.shot('word');
  await page.locator('.word-scrim .word-close').last().click();
}
// a suggestion, then a typed line
assert.equal(await page.locator('.call-sg').count(), 2, 'two suggestions');
await page.locator('.call-sg').first().click();
await page.waitForFunction(() => document.querySelectorAll('.call-line[data-who=me]').length === 1 && document.querySelector('[data-screen=call]')?.getAttribute('data-call-waiting') === '0', null, { timeout: 15000 });
assert.equal(requests[1].history.at(-1).text, 'ラーメンを食べました。', 'the suggestion was said');
assert.ok((await words()).includes('ラーメンが好きですか'), 'Yuki answers what was said');
await page.fill('#call-say', '辛いラーメン好き');
await page.locator('[data-act=send]').click();
await page.waitForSelector('[data-call-fix]', { timeout: 15000 });
assert.ok((await page.locator('[data-call-fix]').innerText()).includes('辛いラーメンが好きです'), 'the correction under the line');
await t.shot('fix');
await page.locator('[data-act=transcript]').click();
assert.equal(await page.locator('[data-call-log] p').count(), 5, 'the transcript: three lines of Yuki, two of yours');
await page.locator('[data-act=transcript]').click();
await check('mid-call');
step('the call: caption, reading, translation, a glossed word, a suggestion, a typed line and its correction, the transcript');

// hang up: the goodbye and the summary
const xp0 = await page.evaluate(() => window.__lw.useStore.getState().xp);
const vocab0 = await page.evaluate(() => window.__lw.useStore.getState().vocab.length);
await page.locator('[data-act=end-call]').click();
await page.waitForSelector('[data-screen=call-summary]', { timeout: 15000 });
assert.equal(requests.at(-1).end, true, 'the goodbye was asked for');
assert.ok((await page.locator('[data-call-praise]').innerText()).length > 10, 'what went well');
assert.ok((await page.locator('.call-fixes').innerText()).includes('辛いラーメンが好きです'), 'the correction in the summary');
await page.locator('[data-save]').first().click();
assert.equal(await page.evaluate(() => window.__lw.useStore.getState().vocab.length), vocab0 + 1, 'a word saved to the notebook');
assert.equal(await page.evaluate(() => window.__lw.useStore.getState().xp), xp0 + 6, '+6 XP: two things said');
await t.shot('summary');
await check('summary');
step('hanging up: the summary, a word saved, +6 XP');

// call again: Yuki remembers
await page.locator('[data-act=call-again]').click();
await page.waitForSelector('.call-line[data-who=ai]', { timeout: 15000 });
assert.deepEqual(requests.at(-1).memory, ['Sam ate ramen today.', 'Sam likes spicy food.'], 'the new call carries what Yuki remembers');
await page.locator('[data-act=end-call]').click();
await page.waitForSelector('[data-screen=call-summary]', { timeout: 15000 });
await page.locator('[data-act=call-done]').click();
await page.waitForSelector('[data-screen=calls]');
assert.ok(await page.locator('[data-memory]').count(), 'the setup says what Yuki remembers');
step('call again: the request carries what Yuki remembers; the setup shows it');

// an interview: the host only
await page.locator('[data-mode=interview]').click();
assert.deepEqual(await page.locator('[data-partner]').evaluateAll((els) => els.map((e) => e.getAttribute('data-partner'))), ['call_host'], 'an interview is the host’s');
assert.equal(await page.locator('[data-topic]').count(), 5, 'five interviews');
await page.locator('[data-topic=job_cafe]').click();
failNext = 1;
await page.locator('[data-act=start-call]').click();
await page.waitForSelector('[data-call-error=busy]', { timeout: 15000 });
await t.shot('error');
await page.locator('[data-act=retry]').click();
await page.waitForSelector('.call-line[data-who=ai]', { timeout: 15000 });
assert.equal(requests.at(-1).topic, 'job_cafe');
assert.equal(requests.at(-1).partner.role, 'host');
await t.shot('interview');
await check('interview');
await page.locator('[data-act=end-call]').click();
await page.waitForSelector('[data-screen=call-summary]', { timeout: 15000 });
await page.locator('[data-act=call-done]').click();
step('an interview with the host: a busy line, the retry, the café manager’s first question');

// the calls on a break: nothing can be paid for right now
await page.waitForSelector('[data-act=start-call]:not([disabled])', { timeout: 15000 });
paused = true;
await page.locator('[data-act=start-call]').click();
await page.waitForSelector('[data-call-error=paused]', { timeout: 15000 });
const breakText = (await page.locator('[data-call-error=paused]').innerText()).trim();
assert.ok(breakText.includes(AR ? 'استراحة' : 'taking a break'), `a calm word, not an error (${breakText})`);
await t.shot('break');
await check('a break during a call');
await page.locator('[data-act=end-call]').click();
await page.waitForSelector('[data-screen=call-summary]', { timeout: 15000 });
await page.locator('[data-act=call-done]').click();
await page.waitForSelector('[data-call-status=paused]', { timeout: 15000 });
assert.ok(await page.locator('[data-act=start-call][disabled]').count(), 'no call during the break');
await t.shot('break-setup');
await check('the setup during a break');
paused = false;
await page.evaluate(() => window.__lw.useStore.getState().go('world'));
await page.evaluate(() => window.__lw.useStore.getState().go('calls'));
await page.waitForSelector('[data-act=start-call]:not([disabled])', { timeout: 15000 });
step('a break: said calmly in the call and on the setup, and the calls are back when it is over');

// the calls switched off on the server
enabled = false;
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => !!window.__lw, null, { timeout: 60000 });
await skipBeats(page);
await t.sleep(600);
await page.evaluate(() => window.__lw.useStore.getState().go('calls'));
await page.waitForSelector('[data-call-status=off]', { timeout: 15000 });
assert.ok(await page.locator('[data-act=start-call][disabled]').count(), 'no call without the server');
await t.shot('off');
await check('off');
step('the calls switched off on the server: the setup says so, the start button is off');

await t.browser.close();
console.log(`calls e2e passed (${AR ? 'ar' : 'en'}) in ${Math.round((Date.now() - T0) / 1000)}s`);
