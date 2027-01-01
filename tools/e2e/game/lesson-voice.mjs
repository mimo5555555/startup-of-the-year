// Audio and speech recognition in the Greetings lesson, where a device supports them (manual test, item 7). The tester's device had no
// Japanese voice, so the app showed text only; audio and recognition were not checked there. This browser gets what a phone with Japanese
// installed has: a ja-JP system voice (speechSynthesis) and speech recognition. The recognition is a stand-in that "hears" a set answer:
// this container has no microphone a real recogniser could transcribe, so it proves the app's side (asks in Japanese, marks what comes
// back), not a real engine. Checked: every card's word is said in Japanese, from its recording (VOICEVOX) or by the ja-JP voice, and again
// from the card's speaker button; the typing step's microphone takes a wrong spoken answer (try again) and a right one (practice); and a
// second browser with neither a Japanese voice nor recognition still shows every word and no microphone, with no error.
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, onboard, skipBeats, start } from './_common.mjs';

const fakeSpeech = () => {
  const spoken = (window.__spoken = []);
  const voices = [
    { name: 'Kyoko (test)', lang: 'ja-JP', localService: true, default: false, voiceURI: 'kyoko-test' },
    { name: 'Samantha (test)', lang: 'en-US', localService: true, default: true, voiceURI: 'samantha-test' },
  ];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    onvoiceschanged: null,
    getVoices: () => voices,
    speak(u) {
      spoken.push({ text: u.text, lang: u.lang, voice: u.voice ? u.voice.name : null });
      synth.speaking = true;
      setTimeout(() => u.onstart && u.onstart({}), 10);
      setTimeout(() => {
        synth.speaking = false;
        if (u.onend) u.onend({});
      }, 200);
    },
    cancel() {
      synth.speaking = false;
    },
    pause() {},
    resume() {},
    addEventListener() {},
    removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      Object.assign(this, { text, lang: '', rate: 1, pitch: 1, volume: 1, voice: null });
    }
  };
  class FakeRecognition {
    constructor() {
      (window.__recs ??= []).push(this);
    }
    start() {
      setTimeout(() => this.onstart && this.onstart({}), 20);
      setTimeout(() => {
        const alt = { transcript: window.__sttAnswer ?? '', confidence: 0.92 };
        const res = [alt];
        res.isFinal = true;
        if (this.onresult) this.onresult({ resultIndex: 0, results: [res] });
      }, 250);
      setTimeout(() => this.onend && this.onend({}), 320);
    }
    stop() {
      setTimeout(() => this.onend && this.onend({}), 10);
    }
    abort() {}
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
};
const noSpeech = () => {
  const synth = { speaking: false, pending: false, paused: false, getVoices: () => [], speak() {}, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
};

const jp = (s) => (s ?? '').replace(/\s+/g, '');
async function toLesson(t) {
  await onboard(t.page);
  await skipBeats(t.page);
  await t.page.evaluate(() => {
    const s = window.__lw.useStore;
    s.setState({ lessonId: 'greetings' });
    s.getState().go('lesson');
  });
  await t.page.waitForSelector('.lesson .center-col > .btn.primary');
  await t.page.locator('.lesson .center-col > .btn.primary').click();
}
const next = (t) => t.page.locator('.lesson .panel-foot .btn.primary').click();
const text = (t, sel) => t.page.locator(sel).first().textContent();

// ---------------- a device with a Japanese voice and speech recognition ----------------
{
  const t = await start('lesson-voice');
  await t.context.addInitScript(fakeSpeech);
  await toLesson(t);
  const said = async () => t.page.evaluate(() => ({ device: window.__spoken.slice(), rec: window.__lwVoice.recorded, fallback: window.__lwVoice.fallback }));

  t.step('every card word is said in Japanese, as the card opens and again from its speaker button');
  const meaningOf = new Map();
  const cards = [];
  for (let n = 0; n < 20 && !(await t.page.locator('.lesson .options').count()); n++) {
    const ja = jp(await text(t, '.lesson-card .ja'));
    meaningOf.set(ja, (await text(t, '.lesson-card .meaning'))?.trim());
    await t.sleep(350);
    const before = await said();
    await t.page.locator('.lesson-card ~ * .btn.soft, .lesson .btn.soft').first().click();
    await t.sleep(400);
    const after = await said();
    const byDevice = after.device.slice(before.device.length);
    const byRecording = after.rec - before.rec;
    assert.ok(byRecording > 0 || byDevice.some((u) => jp(u.text) === ja && /^ja/i.test(u.lang)), `the speaker button says ${ja} (recording or ja-JP voice)`);
    for (const u of byDevice) assert.equal(u.voice, 'Kyoko (test)', `a device line uses the Japanese voice: ${JSON.stringify(u)}`);
    cards.push({ ja, how: byRecording > 0 ? 'recording' : 'ja-JP voice' });
    await next(t);
    await t.sleep(150);
  }
  assert.ok(cards.length >= 5, `cards: ${cards.length}`);
  const stats = await said();
  const english = stats.device.filter((u) => !/^ja/i.test(u.lang));
  assert.equal(english.length, 0, `nothing Japanese is read by an English voice: ${JSON.stringify(english)}`);
  t.step(`cards: ${cards.map((c) => `${c.ja} (${c.how})`).join(', ')}; recordings played ${stats.rec}, device lines ${stats.device.length}`);

  t.step('the quiz (right answers) to the typing step');
  for (let n = 0; n < 14 && !(await t.page.locator('.lesson input.say').count()); n++) {
    const ja = jp(await text(t, '.lesson-card .ja'));
    const all = await t.page.$$eval('.lesson .option .opt-text', (es) => es.map((e) => e.textContent.trim()));
    await t.page.locator('.lesson .option').nth(Math.max(0, all.indexOf(meaningOf.get(ja)))).click(); // the whole answer: "No" is in "Good afternoon" too
    await t.sleep(150);
    await next(t);
    await t.sleep(150);
  }

  t.step('the microphone: a wrong spoken answer can be tried again, a right one counts as practice');
  const mic = t.page.locator('.lesson .mic');
  assert.equal(await mic.count(), 1, 'the typing step offers the microphone where recognition exists');
  const placeholder = await t.page.locator('.lesson input.say').getAttribute('placeholder');
  const answer = placeholder.split(' or ')[0].trim();
  await t.page.evaluate(() => (window.__sttAnswer = 'さようなら'));
  await mic.click();
  await t.page.waitForSelector('.lesson .verdict.say-answer', { timeout: 5000 });
  const lang = await t.page.evaluate(() => window.__recs.at(-1).lang);
  assert.equal(lang, 'ja-JP', 'recognition listens for Japanese');
  assert.equal(await t.page.locator('.lesson input.say').inputValue(), 'さようなら', 'what was heard is shown in the field');
  assert.equal(await t.page.locator('.lesson input.say').isDisabled(), false, 'a wrong spoken answer can be tried again');
  await t.shot('mic-wrong');
  await t.page.evaluate((a) => (window.__sttAnswer = a), answer);
  await mic.click();
  await t.page.waitForSelector('.lesson .verdict.right', { timeout: 5000 });
  assert.match(await text(t, '.lesson .verdict.right'), /practice/);
  await t.shot('mic-right');
  t.step(`heard "さようなら" (wrong, retry kept), then "${answer}" (right, practice)`);
  assertNoConsoleErrors(t.logs);
  await t.browser.close();
}

// ---------------- a device with neither (the tester's): text only, no microphone, no error ----------------
{
  const t = await start('lesson-voice-none');
  await t.context.addInitScript(noSpeech);
  await toLesson(t);
  t.step('no Japanese voice and no recognition: every word is on its card, the speaker button does no harm');
  const seen = [];
  for (let n = 0; n < 20 && !(await t.page.locator('.lesson .options').count()); n++) {
    const ja = jp(await text(t, '.lesson-card .ja'));
    assert.ok(ja.length > 0, 'the word is shown');
    seen.push(ja);
    await t.page.locator('.lesson .btn.soft').first().click();
    await t.sleep(200);
    await next(t);
    await t.sleep(120);
  }
  assert.ok(seen.length >= 5);
  for (let n = 0; n < 14 && !(await t.page.locator('.lesson input.say').count()); n++) {
    await t.page.locator('.lesson .option').first().click();
    await t.sleep(120);
    await next(t);
    await t.sleep(120);
  }
  assert.equal(await t.page.locator('.lesson .mic').count(), 0, 'no microphone button without recognition: typing only');
  await t.shot('none-typing');
  assertNoConsoleErrors(t.logs);
  await t.browser.close();
}
console.log('lesson-voice: OK');
