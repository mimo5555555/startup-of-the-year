// Koko, the guide (src/guide/): the tour's cards follow what the HUD shows; the questions answered by heart (English and Arabic, the
// shrine's only where there is one); the nudge's rule; the first-visit notes; Koko's words (every key in both languages, none of the
// Arabic guessing the player's gender); the client's choice between the AI and the answers by heart; the saved settings repaired.
import './_fakeStorage';
import { beforeEach, describe, expect, it } from 'vitest';
import { STRINGS, translate, type StringKey } from '../src/i18n';
import {
  ASK_CHIPS,
  NOTE_SCREENS,
  NUDGE_AFTER_MS,
  NUDGE_GAP_MS,
  NUDGE_MAX,
  faqAnswer,
  faqQuestion,
  hintLine,
  matchFaq,
  normalizeQuestion,
  noteShows,
  nudgeDue,
  nudgeLine,
  tourSteps,
  tourText,
  type FaqTopic,
  type TourEnv,
} from '../src/guide/guideLogic';
import { GUIDE_API, answerQuestion, askServer, chipsFor, guideStatus, resetGuideStatus, topicsFor } from '../src/guide/guideClient';
import { useGuide } from '../src/guide/guideStore';
import { repairPersisted, repairSettings, useStore } from '../src/store';

const en = STRINGS.en as Record<string, string>;
const ar = STRINGS.ar as Record<string, string>;
const FULL: TourEnv = { touch: true, signs: true, level: true, goal: true };
const BARE: TourEnv = { touch: false, signs: false, level: false, goal: false };

describe("Koko's tour", () => {
  it('points at each part of the HUD that is on screen, in order, and says goodbye with the first goal', () => {
    expect(tourSteps(FULL).map((s) => s.id)).toEqual(['hello', 'stick', 'look', 'goal', 'talk', 'signs', 'wallet', 'level', 'menu', 'map', 'koko', 'bye']);
    expect(tourSteps(BARE).map((s) => s.id)).toEqual(['hello', 'stick', 'look', 'talk', 'wallet', 'menu', 'map', 'koko', 'bye']);
    // the stick on a touch screen; on a computer the keys, on a card in the middle
    expect(tourSteps(FULL)[1]!.targets).toEqual(['.hud .stick']);
    expect(tourSteps(BARE)[1]!.targets).toEqual([]);
    expect(tourText(tourSteps(FULL)[1]!, FULL)).toBe('guide.tour.stick');
    expect(tourText(tourSteps(BARE)[1]!, BARE)).toBe('guide.tour.keys');
    expect(tourText(tourSteps(FULL).at(-1)!, FULL)).toBe('guide.tour.bye');
    expect(tourText(tourSteps(BARE).at(-1)!, BARE)).toBe('guide.tour.byeFree');
    expect(translate('en', 'guide.tour.bye', { goal: 'Greetings with Hanako' })).toContain('Greetings with Hanako');
    expect(translate('ar', 'guide.tour.bye', { goal: 'التحيات' })).toContain('التحيات');
    // the first and the last card point at nothing: Koko in the middle
    expect(tourSteps(FULL)[0]!.targets).toEqual([]);
    expect(tourSteps(FULL).at(-1)!.targets).toEqual([]);
  });

  it('has the words of every card in both languages', () => {
    for (const env of [FULL, BARE, { ...BARE, touch: true }, { ...FULL, goal: false }])
      for (const step of tourSteps(env)) {
        const key = tourText(step, env);
        expect(en[key]?.trim(), `en ${key}`).toBeTruthy();
        expect(ar[key]?.trim(), `ar ${key}`).toBeTruthy();
      }
    for (const k of ['guide.tour.start', 'guide.tour.skip', 'guide.tour.next', 'guide.tour.back', 'guide.tour.done', 'guide.tour.step'] as const) expect(ar[k]).toBeTruthy();
    expect(translate('en', 'guide.tour.step', { n: 3, total: 11 })).toBe('3 of 11');
  });
});

describe('the questions Koko answers by heart', () => {
  const cases: Array<[string, FaqTopic]> = [
    ['How do I earn money?', 'money'],
    ['what should I do now', 'stuck'],
    ['How do I talk to people?', 'talk'],
    ['what is a streak', 'level'],
    ['how do I review my words', 'words'],
    ['can I video call someone?', 'calls'],
    ['what are goen coins', 'goen'],
    ['where are my quests', 'quests'],
    ['change the language to Arabic', 'settings'],
    ['the microphone does not hear me', 'mic'],
    ['كيف أكسب المال؟', 'money'],
    ['ماذا أفعل الآن؟', 'stuck'],
    ['كيف أتحدث مع الناس؟', 'talk'],
    ['ما هي سلسلة الأيام؟', 'level'],
    ['كيف أراجع الكلمات؟', 'words'],
    ['أريد مكالمة فيديو', 'calls'],
    ['ما هي عملات غوإن؟', 'goen'],
    ['كيف أغير اللغة إلى الإنجليزية؟', 'settings'],
    ['الميكروفون لا يسمعني', 'mic'],
    ['عايز فلوس، أعمل إيه؟', 'money'],
    ['how do I jump?', 'move'],
    ['which keys do I use to walk', 'move'],
    ['كيف أقفز؟', 'move'],
    ['How do I play with a friend?', 'friends'],
    ['where is the chat with my friend', 'friends'],
    ['can I invite someone', 'friends'],
    ["can my friend hear my voice", 'friends'],
    ['is there multiplayer', 'friends'],
    ['كيف ألعب مع صديقي؟', 'friends'],
    ['أين الدردشة؟', 'friends'],
    ['كيف أدعو أصدقائي', 'friends'],
    // "what do I do" is the last resort: a question that names something gets that thing's answer
    ["I'm lost, no idea what now", 'stuck'],
    ['help! what should I do to earn money?', 'money'],
    ['أنا تايه، أعمل إيه؟', 'stuck'],
  ];
  it.each(cases)('«%s» → %s', (q, topic) => {
    expect(matchFaq(q, topicsFor(true))).toBe(topic);
  });

  it('knows when it has no answer, and leaves the shrine out where there is none', () => {
    expect(matchFaq('what is the capital of France')).toBeNull();
    expect(matchFaq('')).toBeNull();
    expect(matchFaq('؟؟ !!')).toBeNull();
    expect(matchFaq('what are goen coins', topicsFor(false))).not.toBe('goen');
    expect(topicsFor(false)).not.toContain('goen');
    expect(chipsFor(true)).toEqual([...ASK_CHIPS]);
    expect(chipsFor(false)).toEqual(ASK_CHIPS.filter((t) => t !== 'goen'));
  });

  it('folds Arabic spelling, short vowels and punctuation before it looks', () => {
    expect(normalizeQuestion('أَهْلاً بِكَ!')).toBe('اهلا بك');
    expect(normalizeQuestion('مدرسة إلى مستشفى')).toBe('مدرسه الي مستشفي');
    expect(normalizeQuestion('  Hello,   WORLD?! ')).toBe('hello world');
  });

  it('has a question and an answer for every topic, in both languages', () => {
    for (const t of topicsFor(true)) {
      for (const key of [faqAnswer(t), ...(ASK_CHIPS.includes(t) ? [faqQuestion(t)] : [])]) {
        expect(en[key]?.trim(), `en ${key}`).toBeTruthy();
        expect(ar[key]?.trim(), `ar ${key}`).toBeTruthy();
      }
    }
  });
});

describe('the nudge and the first-visit notes', () => {
  it('pipes up after a while without a touch, minutes apart, three times at most', () => {
    expect(nudgeDue({ idleMs: NUDGE_AFTER_MS - 1, sinceLastMs: null, shown: 0 })).toBe(false);
    expect(nudgeDue({ idleMs: NUDGE_AFTER_MS, sinceLastMs: null, shown: 0 })).toBe(true);
    expect(nudgeDue({ idleMs: NUDGE_AFTER_MS, sinceLastMs: NUDGE_GAP_MS - 1, shown: 1 })).toBe(false);
    expect(nudgeDue({ idleMs: NUDGE_AFTER_MS, sinceLastMs: NUDGE_GAP_MS, shown: 1 })).toBe(true);
    expect(nudgeDue({ idleMs: 10 * NUDGE_AFTER_MS, sinceLastMs: 10 * NUDGE_GAP_MS, shown: NUDGE_MAX })).toBe(false);
  });

  it('takes turns with its lines, and names the goal when there is one', () => {
    expect([0, 1, 2, 3].map((n) => nudgeLine(n, true))).toEqual(['guide.nudge.0', 'guide.nudge.1', 'guide.nudge.2', 'guide.nudge.0']);
    expect(nudgeLine(1, false)).toBe('guide.nudge.free');
    for (const k of ['guide.nudge.0', 'guide.nudge.1', 'guide.nudge.2']) expect(en[k]).toContain('{goal}');
    expect([0, 1, 2, 3, 4, -1].map(hintLine)).toEqual(['guide.hint.0', 'guide.hint.1', 'guide.hint.2', 'guide.hint.3', 'guide.hint.0', 'guide.hint.1']);
  });

  it('shows a screen its note once, with the tips on', () => {
    expect(noteShows('quests', { guideTips: true, guideSeen: [] })).toBe(true);
    expect(noteShows('quests', { guideTips: true, guideSeen: ['quests'] })).toBe(false);
    expect(noteShows('quests', { guideTips: false, guideSeen: [] })).toBe(false);
    for (const s of NOTE_SCREENS) {
      expect(en[`guide.note.${s}`]?.trim(), s).toBeTruthy();
      expect(ar[`guide.note.${s}`]?.trim(), s).toBeTruthy();
    }
  });
});

describe("Koko's words", () => {
  const guideKeys = Object.keys(en).filter((k) => k.startsWith('guide.'));

  it('are all there, Arabic in Arabic and English in English', () => {
    expect(guideKeys.length).toBeGreaterThan(60);
    for (const k of guideKeys) {
      expect(ar[k], k).toMatch(/[؀-ۿ]/);
      expect(en[k], k).not.toMatch(/[؀-ۿ]/);
    }
  });

  it('never guess the player’s gender in Arabic: no imperative or second-person verb aimed at the player, no gendered praise', () => {
    // the masculine and feminine forms both: either one picks a gender (GAME_DESIGN §8.5); the player's own lines to Koko («خذني») are fine
    const GENDERED = new Set([
      'اضغط', 'اضغطي', 'انقر', 'انقري', 'اذهب', 'اذهبي', 'امش', 'امشي', 'ابدأ', 'ابدئي', 'اختر', 'اختاري', 'اكتب', 'اكتبي', 'قل', 'قولي',
      'انظر', 'انظري', 'جرب', 'جربي', 'افتح', 'افتحي', 'اسأل', 'اسألي', 'ارجع', 'ارجعي', 'تعال', 'تعالي', 'استمع', 'استمعي', 'تكلم', 'تكلمي',
      'تريد', 'تريدين', 'تستطيع', 'تستطيعين', 'تحتاج', 'تحتاجين', 'تحب', 'تحبين', 'تذهب', 'تذهبين', 'تضغط', 'تضغطين', 'تبحث', 'تبحثين',
      'مستعد', 'مستعدة', 'جاهز', 'جاهزة', 'عزيزي', 'عزيزتي', 'بطلة', 'أنتِ', 'أنتَ',
    ]);
    const bad: string[] = [];
    for (const k of guideKeys) {
      const words = ar[k]!.replace(/[ً-ْ]/g, '').split(/[^\p{L}]+/u).filter(Boolean);
      for (const w of words) {
        const bare = w.length > 3 && /^[وف]/.test(w) && GENDERED.has(w.slice(1)) ? w.slice(1) : w;
        if (GENDERED.has(bare)) bad.push(`${k}: ${w}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("the client's answers", () => {
  type Call = { url: string; init?: RequestInit };
  const json = (body: unknown, status = 200, type = 'application/json') => new Response(JSON.stringify(body), { status, headers: { 'content-type': type } });
  const fakeFetch = (get: () => Response | Promise<Response>, post: (body: Record<string, unknown>) => Response | Promise<Response>) => {
    const calls: Call[] = [];
    const fn = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (init?.method === 'POST') return post(JSON.parse(String(init.body)) as Record<string, unknown>);
      return get();
    }) as unknown as typeof fetch;
    return { fn, calls };
  };
  const tEn = (k: StringKey) => translate('en', k);
  const ctx = { ui: 'en' as const, lang: 'ja' as const, goal: 'Greetings with Hanako', goen: true, history: [] };

  beforeEach(() => resetGuideStatus());

  it("asks the AI when the server has it, with the question, the app's language, the city and the goal", async () => {
    const history = Array.from({ length: 9 }, (_, i) => ({ who: (i % 2 ? 'koko' : 'me') as 'me' | 'koko', text: `line ${i}` }));
    const { fn, calls } = fakeFetch(
      () => json({ enabled: true }),
      () => json({ answer: 'Tap the goal card at the top. Coo!' }),
    );
    const r = await answerQuestion('  where do I go?  ', { ...ctx, history }, tEn, fn);
    expect(r).toEqual({ text: 'Tap the goal card at the top. Coo!', source: 'ai' });
    expect(calls.map((c) => [c.url, c.init?.method ?? 'GET'])).toEqual([
      [GUIDE_API, 'GET'],
      [GUIDE_API, 'POST'],
    ]);
    const sent = JSON.parse(String(calls[1]!.init!.body)) as Record<string, unknown>;
    expect(sent).toMatchObject({ q: 'where do I go?', ui: 'en', lang: 'ja', goal: 'Greetings with Hanako', goen: true });
    expect((sent.history as unknown[]).length).toBe(6);
    // asked once a session
    await answerQuestion('another one', ctx, tEn, fn);
    expect(calls.filter((c) => !c.init?.method).length).toBe(1);
  });

  it('answers by heart when the AI is off, the page is not the server, or the answer does not come', async () => {
    const off = fakeFetch(() => json({ enabled: false }), () => json({ answer: 'never' }));
    expect(await answerQuestion('How do I earn money?', ctx, tEn, off.fn)).toEqual({ text: tEn('guide.a.money'), source: 'faq' });
    expect(off.calls.some((c) => c.init?.method === 'POST')).toBe(false);

    resetGuideStatus();
    const devPage = fakeFetch(() => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }), () => json({}));
    expect(await guideStatus(devPage.fn)).toBe('off');

    resetGuideStatus();
    const failing = fakeFetch(() => json({ enabled: true }), () => json({ error: 'model' }, 502));
    expect(await answerQuestion('my microphone is broken', ctx, tEn, failing.fn)).toEqual({ text: tEn('guide.a.mic'), source: 'faq' });
    expect(await answerQuestion('what is the capital of France', ctx, tEn, failing.fn)).toEqual({ text: tEn('guide.a.unknown'), source: 'none' });
  });

  it('answers by heart while the AI is on a break, and asks it again with the next question', async () => {
    let paused = true;
    const { fn } = fakeFetch(
      () => json(paused ? { enabled: false, paused: true } : { enabled: true }),
      () => json({ answer: 'Back from my crumbs!' }),
    );
    expect(await answerQuestion('How do I earn money?', ctx, tEn, fn)).toEqual({ text: tEn('guide.a.money'), source: 'faq' });
    paused = false;
    expect(await answerQuestion('How do I earn money?', ctx, tEn, fn)).toEqual({ text: 'Back from my crumbs!', source: 'ai' });
  });

  it('asks again after being offline, and gives up on an answer that takes too long', async () => {
    let fail = true;
    const flaky = fakeFetch(
      () => {
        if (fail) throw new TypeError('Failed to fetch');
        return json({ enabled: true });
      },
      () => json({ answer: 'ok' }),
    );
    expect(await guideStatus(flaky.fn)).toBe('offline');
    await Promise.resolve();
    fail = false;
    expect(await guideStatus(flaky.fn)).toBe('on');

    const slow = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))) as unknown as typeof fetch;
    expect(await askServer({ q: 'hi', ui: 'en', lang: 'ja', history: [] }, slow, 20)).toBeNull();
  });
});

describe("Koko's state and the saved settings", () => {
  beforeEach(() => useGuide.getState().reset());

  it('opens the sheet over the bubble, counts the opens and the nudges, keeps the last twelve lines', () => {
    const g = useGuide.getState();
    g.say('guide.nudge.0', { goal: 'x' });
    expect(useGuide.getState().bubble).toEqual({ key: 'guide.nudge.0', vars: { goal: 'x' } });
    g.openSheet();
    expect(useGuide.getState()).toMatchObject({ sheet: true, bubble: null, opens: 1 });
    g.nudged(1000);
    g.nudged(2000);
    expect(useGuide.getState()).toMatchObject({ nudges: 2, lastNudgeAt: 2000 });
    for (let i = 0; i < 15; i++) g.addLine({ who: 'me', text: `q${i}` });
    expect(useGuide.getState().log.map((l) => l.text)).toEqual(Array.from({ length: 12 }, (_, i) => `q${i + 3}`));
    g.reset();
    expect(useGuide.getState()).toMatchObject({ sheet: false, opens: 0, nudges: 0, log: [] });
  });

  it("starts with the tips on and the tour to see; a save from before Koko sees the tour once; a broken field keeps its default", () => {
    const fresh = useStore.getState().settings;
    expect(fresh).toMatchObject({ seenTutorial: false, guideTips: true, guideSeen: [] });
    // a save from before Koko: the old tip card was seen, Koko's tour was not
    expect(repairSettings({ seenTutorial: true, furigana: false })).toMatchObject({ seenTutorial: false, furigana: false, guideTips: true, guideSeen: [] });
    // a save from after: kept as it is
    expect(repairSettings({ seenTutorial: true, guideTips: false, guideSeen: ['quests', 3, null, 'calls', 'quests'] })).toMatchObject({
      seenTutorial: true,
      guideTips: false,
      guideSeen: ['quests', 'calls'],
    });
    expect(repairSettings({ seenTutorial: 'yes', guideTips: 'no', guideSeen: 'quests' })).toMatchObject({ seenTutorial: false, guideTips: true, guideSeen: [] });
    expect(repairSettings('junk')).toEqual(fresh);
    const base = { ...useStore.getState() } as unknown as Parameters<typeof repairPersisted>[1];
    expect(repairPersisted({ settings: { seenTutorial: true, guideTips: true, guideSeen: ['wallet'] } }, base).settings).toMatchObject({ seenTutorial: true, guideSeen: ['wallet'] });
  });
});
