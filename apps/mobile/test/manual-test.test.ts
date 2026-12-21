// Regression tests for the manual test of December 2026 (items 1 to 5; item 6, the walk to Yuki, is packages/world/test/nav.test.ts,
// and tools/e2e/game/manual-fixes.mjs plays all of them in a phone-sized and a desktop browser).
import { putSaved } from './_fakeStorage';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { CHARACTERS } from '@lw/content';
import { formatInterval, intervalParts, newSrsCard, previewDueIn, previewIntervals } from '@lw/core';
import { flushNow, useStore, type Profile } from '../src/store';
import { STRINGS } from '../src/i18n';
import { intervalLabel } from '../src/intervals';
import { foldArabic, searchMatches } from '../src/search';
import { Lesson } from '../src/screens/Lesson';
import { Stats } from '../src/screens/Stats';
import { PARKED_DUE } from '../src/game/srsHooks';

const profile: Profile = { name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar: CHARACTERS[0].avatar, createdAt: '2030-01-15T00:00:00.000Z' };
const setLang = (lang: 'en' | 'ar') => {
  useStore.setState({ uiLang: lang });
  Object.assign(useStore.getInitialState(), { uiLang: lang });
};
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const lessonSrc = readFileSync(new URL('../src/screens/Lesson.tsx', import.meta.url), 'utf8');
const rule = (sel: string) => {
  const m = css.match(new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`));
  return m?.[1] ?? '';
};

beforeEach(() => {
  useStore.getState().hydrate();
  useStore.getState().reset();
  useStore.setState({ profile, ready: true });
  setLang('en');
});

describe('1. the lesson buttons keep their own height at any width', () => {
  it('Start lesson and Back to the city are block buttons (not `wide`, whose flex: 1 grows in a column)', () => {
    useStore.setState({ lessonId: 'greetings' });
    Object.assign(useStore.getInitialState(), { lessonId: 'greetings', profile });
    const html = renderToStaticMarkup(createElement(Lesson));
    expect(html).toMatch(/<button class="btn primary block"[^>]*>Start lesson/);
    expect(lessonSrc).not.toMatch(/center-col[\s\S]{0,400}btn primary wide/);
    expect((lessonSrc.match(/btn primary block/g) ?? []).length).toBe(2);
  });

  it('a block button does not grow or shrink in its column, and is at most 420px wide', () => {
    const block = rule('.btn.block');
    expect(block).toMatch(/flex: 0 0 auto/);
    expect(block).toMatch(/max-width: 420px/);
    expect(block).toMatch(/height: auto/);
  });
});

describe('2 and 3. lesson feedback is not colour alone, and the typing hint is the item own words', () => {
  it('the verdict text is the page text colour (not green or brown on a tinted box) at 17px, with a coloured edge', () => {
    const v = rule('.verdict');
    expect(v).toMatch(/color: var\(--fg\)/);
    expect(v).toMatch(/font-size: 17px/);
    expect(v).toMatch(/border-inline-start: 5px solid/);
    expect(rule('.verdict.almost')).not.toMatch(/#8a5a00/);
    // the amber edge exists in the light theme and both dark ones
    expect((css.match(/--warn: #/g) ?? []).length).toBe(3);
  });

  it('an answered quiz option carries a mark and a word; a live region reads the result out', () => {
    expect(lessonSrc).toMatch(/className=\{`opt-tag \$\{state\}`\}/);
    expect(lessonSrc).toMatch(/t\('l\.opt\.right'\) : t\('l\.opt\.wrong'\)/);
    expect(lessonSrc).toMatch(/role="status" aria-live="polite"/);
    for (const lang of ['en', 'ar'] as const) {
      for (const k of ['l.quiz.right', 'l.quiz.wrong', 'l.opt.right', 'l.opt.wrong', 'l.say.wrong', 'l.say.next', 'l.say.retried', 'l.say.input'] as const)
        expect(STRINGS[lang][k], `${lang} ${k}`).toBeTruthy();
    }
  });

  it('the typing hint names the item being practised, never the fixed こんにちは', () => {
    expect(lessonSrc).not.toContain('こんにちは / konnichiwa');
    expect(lessonSrc).toMatch(/placeholder=\{t\('l\.say\.placeholder', \{ ja: sayItems\[i\]\.ja, rom: sayItems\[i\]\.rom \}\)\}/);
    expect(STRINGS.en['l.say.placeholder'].replace('{ja}', 'はい').replace('{rom}', 'hai')).toBe('はい or hai');
    expect(STRINGS.ar['l.say.placeholder'].replace('{ja}', 'はい').replace('{rom}', 'hai')).toBe('はい أو hai');
    // a wrong answer says it can be tried again or skipped
    expect(STRINGS.en['l.say.next']).toBe('Try again, or go on with Next.');
    expect(lessonSrc).toMatch(/disabled=\{verdict === 'right'\}/);
  });
});

describe('4. lesson mistakes count on Progress and come back first in the review', () => {
  it('a wrong quiz and a wrong typing answer are counted, beside the conversation mistakes already there', () => {
    useStore.setState({ errors: { grammar: 2 } });
    useStore.getState().recordLessonMistake('quiz');
    useStore.getState().recordLessonMistake('quiz');
    useStore.getState().recordLessonMistake('typing');
    expect(useStore.getState().errors).toEqual({ grammar: 2, lesson_quiz: 2, lesson_typing: 1 });
  });

  it('Progress names both kinds and says what the section counts; the signs count says it counts signs', () => {
    const errors = { naturalness: 1, lesson_quiz: 3, lesson_typing: 1 };
    useStore.setState({ errors });
    Object.assign(useStore.getInitialState(), { errors, profile });
    const en = renderToStaticMarkup(createElement(Stats));
    expect(en).toContain('Lesson quiz');
    expect(en).toContain('Lesson typing');
    expect(en).toContain('Naturalness');
    expect(en).toContain('Counted from the feedback after each conversation and from wrong lesson answers.');
    expect(en).toContain('Signs found in Tokyo');
    expect(en).not.toContain('Words found in Tokyo');
    setLang('ar');
    const ar = renderToStaticMarkup(createElement(Stats));
    expect(ar).toContain('اختبار الدروس');
    expect(ar).toContain('لافتات اكتُشفت في طوكيو');
    Object.assign(useStore.getInitialState(), { errors: {} });
  });

  it('reviewSoon brings a missed word forward, leaves a due one and a parked one alone', () => {
    const future = new Date(Date.now() + 5 * 86_400_000).toISOString();
    const st = useStore.getState();
    const a = st.saveWord({ kind: 'phrase', s: 'はい', rom: 'hai', meaning: { en: 'Yes', ar: 'نعم' }, source: 'lesson' });
    const b = st.saveWord({ kind: 'phrase', s: 'いいえ', rom: 'iie', meaning: { en: 'No', ar: 'لا' }, source: 'lesson' });
    const c = st.saveWord({ kind: 'phrase', s: 'すみません', rom: 'sumimasen', meaning: { en: 'Excuse me', ar: 'المعذرة' }, source: 'lesson' });
    const set = (id: string, due: string) => useStore.setState({ vocab: useStore.getState().vocab.map((v) => (v.id === id ? { ...v, card: { ...v.card, due } } : v)) });
    set(a.id, future);
    set(c.id, PARKED_DUE);
    const dueB = useStore.getState().vocab.find((v) => v.id === b.id)!.card.due;
    useStore.getState().reviewSoon(['はい', 'いいえ', 'すみません']);
    const after = (id: string) => useStore.getState().vocab.find((v) => v.id === id)!.card;
    expect(Date.parse(after(a.id).due)).toBeLessThanOrEqual(Date.now());
    expect(after(b.id).due).toBe(dueB);
    expect(after(c.id).due).toBe(PARKED_DUE);
    // nothing else about the card changes (no lapse, no new interval)
    expect(after(a.id).reps).toBe(a.card.reps);
  });

  it('an existing save keeps its progress: the new counts are added to the old ones and written back', () => {
    const old = {
      profile,
      vocab: [{ id: 'w_1', kind: 'phrase', s: 'はい', rom: 'hai', meaning: { en: 'Yes', ar: 'نعم' }, source: 'lesson', savedAt: '2026-11-01T00:00:00.000Z', card: { ...newSrsCard(), due: '2099-01-01T00:00:00.000Z' } }],
      xp: 420,
      errors: { grammar: 3, vocabulary: 1 },
      lessonsDone: ['greetings'],
      discovered: ['cafe'],
    };
    putSaved('lw.v1.state', old);
    useStore.getState().hydrate();
    expect(useStore.getState().errors).toEqual({ grammar: 3, vocabulary: 1 });
    useStore.getState().recordLessonMistake('typing');
    useStore.getState().reviewSoon(['はい']);
    flushNow();
    const saved = JSON.parse((globalThis as unknown as { localStorage: Storage }).localStorage.getItem('lw.v1.state')!);
    expect(saved.errors).toEqual({ grammar: 3, vocabulary: 1, lesson_typing: 1 });
    expect(saved.xp).toBe(420);
    expect(saved.lessonsDone).toEqual(['greetings']);
    expect(saved.discovered).toEqual(['cafe']);
    expect(Date.parse(saved.vocab[0].card.due)).toBeLessThanOrEqual(Date.now());
  });
});

describe('5. Arabic search and review intervals', () => {
  const word = { s: 'こんにちは', rom: 'konnichiwa', meaning: { en: 'Hello / Good afternoon', ar: 'مرحبًا / طاب يومك' } };
  const thanks = { s: 'ありがとうございます', rom: 'arigatō gozaimasu', meaning: { en: 'Thank you', ar: 'شكرًا جزيلًا' } };

  it('finds مرحبًا by مرحبا, and the other spellings people type', () => {
    expect(searchMatches('مرحبا', word)).toBe(true);
    expect(searchMatches('مرحبًا', word)).toBe(true);
    expect(searchMatches('شكرا', thanks)).toBe(true);
    expect(searchMatches('شكرا جزيلا', thanks)).toBe(true);
    expect(searchMatches('مرحبا', thanks)).toBe(false);
    expect(foldArabic('أهلًا')).toBe(foldArabic('اهلا'));
    expect(foldArabic('إلى')).toBe(foldArabic('الي'));
    expect(foldArabic('مدرسة')).toBe(foldArabic('مدرسه'));
    expect(foldArabic('جميـــل')).toBe('جميل');
    expect(foldArabic('قِطّة')).toBe(foldArabic('قطه'));
  });

  it('still finds by English, romaji with or without the long-vowel mark, and Japanese as typed', () => {
    expect(searchMatches('hello', word)).toBe(true);
    expect(searchMatches('HELLO', word)).toBe(true);
    expect(searchMatches('konnichiwa', word)).toBe(true);
    expect(searchMatches('arigato', thanks)).toBe(true);
    expect(searchMatches('こんにちは', word)).toBe(true);
    // dropping marks is for Latin and Arabic only: か does not find が
    expect(searchMatches('か', { s: 'がっこう', rom: 'gakkō', meaning: { en: 'school', ar: 'مدرسة' } })).toBe(false);
  });

  it('words the intervals in the reader language: English words, Arabic words with the right number agreement', () => {
    const min = 60_000;
    const day = 86_400_000;
    expect(intervalLabel(1 * min, 'en')).toBe('1 min');
    expect(intervalLabel(10 * min, 'en')).toBe('10 min');
    expect(intervalLabel(5 * 60 * min, 'en')).toBe('5 hr');
    expect(intervalLabel(1 * day, 'en')).toBe('1 day');
    expect(intervalLabel(3 * day, 'en')).toBe('3 days');
    expect(intervalLabel(60 * day, 'en')).toBe('2 months');
    expect(intervalLabel(1 * min, 'ar')).toBe('دقيقة');
    expect(intervalLabel(2 * min, 'ar')).toBe('دقيقتان');
    expect(intervalLabel(10 * min, 'ar')).toBe('10 دقائق');
    expect(intervalLabel(15 * min, 'ar')).toBe('15 دقيقة');
    expect(intervalLabel(3 * 60 * min, 'ar')).toBe('3 ساعات');
    expect(intervalLabel(3 * day, 'ar')).toBe('3 أيام');
    expect(intervalLabel(12 * day, 'ar')).toBe('12 يومًا');
    expect(intervalLabel(60 * day, 'ar')).toBe('شهران');
    expect(intervalLabel(400 * day, 'ar')).toBe('سنة');
    // no Latin unit letters in the Arabic labels (the manual test saw 1m, 10m, 3d)
    for (const ms of [min, 10 * min, 7 * 60 * min, 3 * day, 45 * day, 800 * day]) expect(intervalLabel(ms, 'ar')).not.toMatch(/[a-z]/i);
  });

  it('the review card shows the same intervals as before, only worded (core keeps its short form)', () => {
    const card = newSrsCard();
    const now = new Date('2030-01-15T10:00:00.000Z');
    const ms = previewDueIn(card, now);
    const short = previewIntervals(card, now);
    for (const g of ['again', 'hard', 'good', 'easy'] as const) {
      expect(formatInterval(ms[g])).toBe(short[g]);
      const { n } = intervalParts(ms[g]);
      expect(intervalLabel(ms[g], 'en')).toMatch(new RegExp(`^${n} `));
    }
  });
});
