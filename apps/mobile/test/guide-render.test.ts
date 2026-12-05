// Koko on screen, rendered to static markup in both directions (no DOM; a zustand store is read as its initial state, so what a test
// shows is set on both): the pigeon, the tour's first card, the button and its bubble, the sheet with and without a goal, a screen's note.
import './_fakeStorage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement, type ReactElement } from 'react';
import { CHARACTERS } from '@lw/content';
import { translate } from '../src/i18n';
import { GuideButton } from '../src/guide/GuideButton';
import { GuideNote } from '../src/guide/GuideNote';
import { GuideSheet } from '../src/guide/GuideSheet';
import { GuideTour } from '../src/guide/GuideTour';
import { Koko } from '../src/guide/Koko';
import { useGuide } from '../src/guide/guideStore';
import { useStore, type Profile } from '../src/store';

const profile: Profile = { name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar: CHARACTERS[0].avatar, createdAt: '2030-01-15T00:00:00.000Z' };
const html = (el: ReactElement) => renderToStaticMarkup(el);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const setLang = (lang: 'en' | 'ar') => {
  useStore.setState({ uiLang: lang });
  Object.assign(useStore.getInitialState(), { uiLang: lang });
};
const guideInitial = { ...useGuide.getInitialState() };
const setGuide = (s: Partial<ReturnType<typeof useGuide.getState>>) => {
  useGuide.setState(s);
  Object.assign(useGuide.getInitialState(), s);
};

beforeEach(() => {
  useStore.getState().reset();
  useStore.setState({ profile, ready: true });
  setLang('en');
  // (a layout effect on the server: React says so once; nothing to see here)
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  Object.assign(useGuide.getInitialState(), guideInitial);
  useGuide.getState().reset();
  vi.restoreAllMocks();
});

describe('Koko', () => {
  it('is a pigeon drawn in SVG, its mood and its talking on the outside, hidden from screen readers', () => {
    const a = html(createElement(Koko, { mood: 'smug', size: 60 }));
    expect(a).toMatch(/^<svg[^>]*class="koko"[^>]*data-mood="smug"[^>]*aria-hidden="true"/);
    expect(a).toContain('width="60"');
    for (const part of ['koko-head', 'koko-body', 'koko-eyes', 'koko-led']) expect(a).toContain(part);
    expect(html(createElement(Koko, { mood: 'excited', talking: true }))).toContain('class="koko talking"');
  });
});

describe("Koko's tour", () => {
  it('opens on Koko saying hello, with the tour or a skip, in both directions', () => {
    const env = { touch: true, signs: true, level: true, goal: true };
    const en = html(createElement(GuideTour, { env, goal: 'Greetings' }));
    expect(en).toContain('class="guide-tour"');
    expect(en).toContain('data-step="hello"');
    expect(en).toContain('role="dialog"');
    expect(en).toContain(esc(translate('en', 'guide.tour.hello')));
    expect(en).toContain(`class="guide-skip">${esc(translate('en', 'guide.tour.skip'))}`);
    expect(en).toContain(`guide-next">${esc(translate('en', 'guide.tour.start'))}`);
    expect(en).not.toContain('guide-back');
    // the first card has no target: Koko in the middle, the street dimmed
    expect(en).toContain('guide-card guide-center');
    expect(en).toContain('guide-dim');
    setLang('ar');
    const ar = html(createElement(GuideTour, { env, goal: 'التحيات' }));
    expect(ar).toContain('dir="rtl"');
    expect(ar).toContain(esc(translate('ar', 'guide.tour.hello')));
    expect(ar).toContain(esc(translate('ar', 'guide.tour.skip')));
  });
});

describe("Koko's button and sheet", () => {
  it('sits on the HUD as a button named for Koko, with the bubble when Koko speaks', () => {
    const quiet = html(createElement(GuideButton, { goal: 'Greetings', busy: false }));
    expect(quiet).toContain(`class="guide-btn" aria-label="${esc(translate('en', 'guide.open'))}"`);
    expect(quiet).not.toContain('guide-bubble');
    setGuide({ bubble: { key: 'guide.nudge.0', vars: { goal: 'Greetings' } } });
    const talking = html(createElement(GuideButton, { goal: 'Greetings', busy: false }));
    expect(talking).toContain('guide-bubble');
    expect(talking).toContain(esc(translate('en', 'guide.nudge.0', { goal: 'Greetings' })));
  });

  it('opens on the next goal with "Take me there", a question and the tour again', () => {
    expect(html(createElement(GuideSheet, { goal: 'Greetings', onGo: () => {} }))).toBe('');
    setGuide({ sheet: true, opens: 1 });
    const s = html(createElement(GuideSheet, { goal: 'Greetings with Hanako', onGo: () => {} }));
    expect(s).toContain('guide-sheet');
    expect(s).toContain(esc(translate('en', 'guide.hint.0')));
    expect(s).toContain('<strong dir="auto">Greetings with Hanako</strong>');
    for (const k of ['guide.go', 'guide.ask', 'guide.replay'] as const) expect(s).toContain(esc(translate('en', k)));
    // with nothing left to do: no "Take me there"
    const free = html(createElement(GuideSheet, { goal: null, onGo: () => {} }));
    expect(free).toContain(esc(translate('en', 'guide.hint.none')));
    expect(free).not.toContain('guide-go');
    // the exchanges so far, the player's own marked
    setGuide({ log: [{ who: 'me', text: 'Where is the cafe?' }, { who: 'koko', text: 'Follow the card. Coo!' }] });
    const log = html(createElement(GuideSheet, { goal: null, onGo: () => {} }));
    expect(log).toContain('guide-say me');
    expect(log).toContain('Where is the cafe?');
    expect(log).toContain('Follow the card. Coo!');
  });
});

describe("a screen's note", () => {
  it('shows the first time, with the tips on, and not again', () => {
    const a = html(createElement(GuideNote, { screen: 'quests' }));
    expect(a).toContain('data-note="quests"');
    expect(a).toContain(esc(translate('en', 'guide.note.quests')));
    expect(a).toContain(esc(translate('en', 'guide.note.ok')));
    useStore.getState().updateSettings({ guideSeen: ['quests'] });
    expect(html(createElement(GuideNote, { screen: 'quests' }))).toBe('');
    useStore.getState().updateSettings({ guideSeen: [], guideTips: false });
    expect(html(createElement(GuideNote, { screen: 'wallet' }))).toBe('');
  });
});
