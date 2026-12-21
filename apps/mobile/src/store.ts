import { create } from 'zustand';
import {
  SafeLocalStore,
  emptyDay,
  levelFromXp,
  loadJson,
  localDate,
  newSrsCard,
  newStreak,
  reviewCard,
  saveJson,
  touchStreak,
  uid,
  xpForLoop,
  type DayStat,
  type Grade,
  type SrsCard,
  type StreakState,
} from '@lw/core';
import type { AvatarSpec, Gloss, L1, Lesson } from '@lw/content';
import { romajiText, tokenize, GREETINGS } from '@lw/content';
import type { FeedbackReport } from '@lw/engine';
import type { ConversationFacts } from '@lw/game';
import type { UiLang } from './i18n';
import { useGame } from './game/gameStore';
import { useUi } from './ui';
import { LEXICON, STORE_PREFIX, TARGET, takePendingUiLang } from './target';

/** The closed set of routes; the game's screens (docs/GAME_DESIGN.md §15.4 row 2A); every one is built except `letter` (chapter 8), which goes back to the street. */
export type Screen =
  | 'onboarding'
  | 'world'
  | 'feedback'
  | 'vocab'
  | 'stats'
  | 'settings'
  | 'lesson'
  | 'quests'
  | 'friends'
  | 'phone'
  | 'shift'
  | 'prepare'
  | 'wallet'
  | 'letter'
  | 'culture'
  | 'beat'
  /** Goen stage 1 (docs/GOEN.md): the Shrine panel and the Season screen */
  | 'shrine'
  | 'season'
  /** 耳トレ, the daily ear training (from the Quests screen) */
  | 'ears'
  /** the crane game at the game centre (a tap on a crane machine) */
  | 'crane'
  /** the Mini-theatre: episodes with timed subtitles and the town's song (the menu) */
  | 'theatre'
  /** AI video calls: a chat or an interview with an AI character (the menu, a friend's card) */
  | 'calls';

export interface Profile {
  name: string;
  l1: L1;
  level: 'A1' | 'A2';
  goal: 'travel' | 'work' | 'relocation' | 'casual';
  age: 'kids' | 'teens' | 'adults' | 'seniors';
  topics: string[];
  avatar: AvatarSpec;
  createdAt: string;
}

export interface VocabItem {
  id: string;
  kind: 'word' | 'phrase';
  s: string;
  r?: string;
  rom: string;
  meaning: Partial<Gloss>;
  source: 'sign' | 'conversation' | 'lesson' | 'phrase' | 'starter' | 'goal' | 'correction' | 'prepare' | 'echo';
  /** the pack's id for a card made from game data (a pocket line id, a culture card id), so `GameView` can match it; absent = `s` */
  key?: string;
  example?: { ja: string; en: string; ar: string };
  savedAt: string;
  card: SrsCard;
}

export interface LoopRecord {
  id: string;
  scenarioId: string;
  at: string;
  seconds: number;
  goalDone: number;
  goalTotal: number;
  xp: number;
  independent: number;
  assisted: number;
}

export interface Settings {
  furigana: boolean;
  romaji: boolean;
  autoSpeak: boolean;
  autoTranslate: boolean;
  /** hide the characters' lines until tapped: hear first, read after */
  listenFirst: boolean;
  graphics: 'auto' | 'high' | 'low';
  /** Koko's tour of the HUD has been seen (or skipped); false shows it again ("Replay the tour") */
  seenTutorial: boolean;
  /** Koko's nudge when the player seems stuck, and its first-visit note on each screen */
  guideTips: boolean;
  /** the screens whose first-visit note Koko has already shown */
  guideSeen: string[];
}

export interface ReportData {
  report: FeedbackReport;
  scenarioId: string;
  xp: number;
  levelBefore: number;
  levelAfter: number;
  turns: Array<{ id: number; speaker: 'character' | 'learner'; written: string; en: string; ar: string; assisted: boolean; tokens: import('@lw/content').Token[] }>;
}

interface Persisted {
  profile: Profile | null;
  vocab: VocabItem[];
  xp: number;
  streak: StreakState;
  days: Record<string, DayStat>;
  loops: LoopRecord[];
  completed: Record<string, { count: number; best: number }>;
  lessonsDone: string[];
  discovered: string[];
  errors: Record<string, number>;
  settings: Settings;
  uiLang: UiLang;
}

interface State extends Persisted {
  ready: boolean;
  screen: Screen;
  report: ReportData | null;
  lessonId: string | null;
  /** character to start talking to as soon as the city is on screen ("practise again") */
  pendingTalk: string | null;
  toast: { id: number; text: string; tone?: 'good' | 'info' } | null;

  hydrate(): void;
  go(screen: Screen): void;
  setUiLang(l: UiLang): void;
  updateSettings(p: Partial<Settings>): void;
  completeOnboarding(p: Profile): void;
  setLevel(level: 'A1' | 'A2'): void;
  /** `dueInMin`: the card first comes due that many minutes from now instead of at once (cards made by game goals) */
  saveWord(item: Omit<VocabItem, 'id' | 'savedAt' | 'card'>, opts?: { dueInMin?: number }): VocabItem;
  removeWord(id: string): void;
  reviewWord(id: string, grade: Grade): void;
  discover(id: string): boolean;
  addXp(n: number): void;
  recordLoop(input: {
    scenarioId: string;
    report: FeedbackReport;
    turns: ReportData['turns'];
    /** the settled conversation (agent 2C builds it with the engine's `facts()`); present = also sent to the game as `conversation_done` */
    facts?: ConversationFacts;
  }): ReportData;
  completeLesson(id: string, xp: number): void;
  /**
   * A wrong first answer in a lesson's quiz or typing practice: counted with the conversation mistakes on the Progress screen
   * (`errors.lesson_quiz`, `errors.lesson_typing`).
   */
  recordLessonMistake(kind: 'quiz' | 'typing'): void;
  /** Brings these saved words (by `s`) to the front of the review: due now, unless already due or parked by the daily cap. */
  reviewSoon(words: readonly string[]): void;
  say(text: string, tone?: 'good' | 'info'): void;
  setPendingTalk(id: string | null): void;
  /** clears only the game save (wallet, chapter, friends...), keeping vocabulary, XP and settings (§14.7) */
  resetGameProgress(): void;
  /** clears both stores */
  reset(): void;
}

const DEFAULT_SETTINGS: Settings = {
  furigana: true,
  // Russian starts with its reading aid on: a beginner cannot read Cyrillic yet (Japanese has furigana for that)
  romaji: TARGET === 'ru',
  autoSpeak: true,
  autoTranslate: false,
  listenFirst: false,
  graphics: 'auto',
  seenTutorial: false,
  guideTips: true,
  guideSeen: [],
};

// each language being learned has its own profile, notebook and settings (Japanese keeps the prefix it always had)
const store = new SafeLocalStore(STORE_PREFIX);
const KEY = 'state';

function initialPersisted(): Persisted {
  // the UI language chosen in the other language's onboarding comes first (the player picked it a moment ago)
  const pending = takePendingUiLang();
  const lang: UiLang =
    pending === 'ar' || pending === 'en' ? pending : typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  return {
    profile: null,
    vocab: [],
    xp: 0,
    streak: newStreak(),
    days: {},
    loops: [],
    completed: {},
    lessonsDone: [],
    discovered: [],
    errors: {},
    settings: { ...DEFAULT_SETTINGS },
    uiLang: lang,
  };
}

/** German's first five: the greetings every Berlin conversation opens and closes with */
const DE_STARTERS = [
  { ja: 'Hallo!', en: 'Hello!', ar: 'مرحبًا!' },
  { ja: 'Guten Morgen!', en: 'Good morning!', ar: 'صباح الخير!' },
  { ja: 'Bitte.', en: 'Please.', ar: 'من فضلك.' },
  { ja: 'Danke!', en: 'Thanks!', ar: 'شكرًا!' },
  { ja: 'Tschüss!', en: 'Bye!', ar: 'باي!' },
];

/** Dutch's first five: the greetings every Amsterdam conversation opens and closes with (u with the staff) */
const NL_STARTERS = [
  { ja: 'Hallo!', en: 'Hello!', ar: 'مرحبًا!' },
  { ja: 'Goedemorgen!', en: 'Good morning!', ar: 'صباح الخير!' },
  { ja: 'Graag.', en: 'Please.', ar: 'من فضلك.' },
  { ja: 'Dank u wel!', en: 'Thank you!', ar: 'شكرًا!' },
  { ja: 'Doei!', en: 'Bye!', ar: 'باي!' },
];

/** Spanish's first five: the greetings every Madrid conversation opens and closes with */
const ES_STARTERS = [
  { ja: '¡Hola!', en: 'Hello!', ar: 'مرحبًا!' },
  { ja: '¡Buenos días!', en: 'Good morning!', ar: 'صباح الخير!' },
  { ja: 'Por favor.', en: 'Please.', ar: 'من فضلك.' },
  { ja: '¡Gracias!', en: 'Thanks!', ar: 'شكرًا!' },
  { ja: '¡Hasta luego!', en: 'See you later!', ar: 'إلى اللقاء!' },
];

/** Russian's first five: the greetings every Moscow conversation opens and closes with */
const RU_STARTERS = [
  { ja: 'Здравствуйте!', en: 'Hello! (polite)', ar: 'مرحبًا! (رسمي)' },
  { ja: 'Привет!', en: 'Hi! (to friends)', ar: 'أهلًا! (للأصدقاء)' },
  { ja: 'Пожалуйста.', en: 'Please.', ar: 'من فضلك.' },
  { ja: 'Спасибо!', en: 'Thank you!', ar: 'شكرًا!' },
  { ja: 'До свидания!', en: 'Goodbye!', ar: 'إلى اللقاء!' },
];

function starterWords(): Array<Omit<VocabItem, 'id' | 'savedAt' | 'card'>> {
  return { ja: GREETINGS.cards.slice(0, 5), de: DE_STARTERS, nl: NL_STARTERS, es: ES_STARTERS, ru: RU_STARTERS }[TARGET].map((c) => {
    const tok = tokenize(c.ja, LEXICON).tokens;
    return {
      kind: 'phrase' as const,
      s: c.ja,
      r: undefined,
      rom: romajiText(tok),
      meaning: { en: c.en, ar: c.ar },
      source: 'starter' as const,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// A damaged or hand-edited save is repaired, never trusted: every screen and the game's `GameView` read these fields without checks, so
// one wrong type (a null list, a card without a due date) would be a blank screen with no way out but clearing the site data.
// ---------------------------------------------------------------------------------------------------------------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strList = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x !== ''))] : []);
const fin = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);

const validCard = (c: unknown): c is SrsCard =>
  isObj(c) && typeof c.due === 'string' && Number.isFinite(Date.parse(c.due)) && ['stability', 'difficulty', 'reps', 'lapses', 'state'].every((k) => typeof c[k] === 'number' && Number.isFinite(c[k]));

function repairVocab(v: unknown): VocabItem[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: VocabItem[] = [];
  for (const raw of v) {
    if (!isObj(raw) || typeof raw.s !== 'string' || raw.s === '') continue;
    const id = typeof raw.id === 'string' && raw.id !== '' && !seen.has(raw.id) ? raw.id : uid('w_');
    seen.add(id);
    out.push({
      ...(raw as unknown as VocabItem),
      id,
      kind: raw.kind === 'phrase' ? 'phrase' : 'word',
      rom: typeof raw.rom === 'string' ? raw.rom : '',
      meaning: isObj(raw.meaning) ? (raw.meaning as VocabItem['meaning']) : {},
      source: typeof raw.source === 'string' ? (raw.source as VocabItem['source']) : 'goal',
      savedAt: typeof raw.savedAt === 'string' && Number.isFinite(Date.parse(raw.savedAt)) ? raw.savedAt : new Date().toISOString(),
      card: validCard(raw.card) ? raw.card : newSrsCard(),
    });
  }
  return out;
}

/**
 * Saved settings over the defaults; a field of the wrong type (an old or hand-edited save) keeps its default. A save from before Koko
 * (no `guideTips` yet) saw the old tip card, not Koko's tour: the tour runs once for it too.
 */
export function repairSettings(saved: unknown): Settings {
  const out = { ...DEFAULT_SETTINGS, ...(isObj(saved) ? saved : {}) } as Settings;
  if (isObj(saved) && !('guideTips' in saved)) out.seenTutorial = false;
  if (typeof out.seenTutorial !== 'boolean') out.seenTutorial = DEFAULT_SETTINGS.seenTutorial;
  if (typeof out.guideTips !== 'boolean') out.guideTips = DEFAULT_SETTINGS.guideTips;
  out.guideSeen = strList(out.guideSeen);
  return out;
}

/** The saved value as a `Persisted`, with every field the right shape (what cannot be read falls back to a fresh value). */
export function repairPersisted(saved: unknown, base: Persisted): Persisted {
  const src = isObj(saved) ? saved : {};
  const streak = isObj(src.streak) && typeof src.streak.days === 'number' && Number.isFinite(src.streak.days) ? ({ ...base.streak, ...src.streak } as StreakState) : base.streak;
  const objMap = <T,>(v: unknown, ok: (x: unknown) => boolean): Record<string, T> =>
    isObj(v) ? (Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) as Record<string, T>) : {};
  return {
    profile: isObj(src.profile) && typeof src.profile.name === 'string' && isObj(src.profile.avatar) ? (src.profile as unknown as Profile) : null,
    vocab: repairVocab(src.vocab),
    xp: fin(src.xp, 0),
    streak,
    days: objMap<DayStat>(src.days, isObj),
    loops: Array.isArray(src.loops) ? (src.loops.filter(isObj) as unknown as LoopRecord[]) : [],
    completed: objMap<{ count: number; best: number }>(src.completed, (x) => isObj(x) && typeof x.count === 'number' && typeof x.best === 'number'),
    lessonsDone: strList(src.lessonsDone),
    discovered: strList(src.discovered),
    errors: objMap<number>(src.errors, (x) => typeof x === 'number' && Number.isFinite(x)),
    settings: repairSettings(src.settings),
    uiLang: src.uiLang === 'ar' || src.uiLang === 'en' ? src.uiLang : base.uiLang,
  };
}

let nextToast = 1;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Where a settled conversation's facts go. `bridge.init` installs `bridge.dispatch` here (the bridge imports this store, so the
 * store cannot import the bridge); until then, or without facts, `recordLoop` only does the v1 bookkeeping.
 */
let onLoopFacts: ((facts: ConversationFacts) => void) | null = null;
export const setLoopFactsHook = (fn: ((facts: ConversationFacts) => void) | null) => {
  onLoopFacts = fn;
};

/**
 * The streak omamori (docs/GOEN.md): the game's held charms bridge one missed day when no freeze is left. `bridge.init` installs it like the
 * loop-facts hook: `charms` reads the game state, `used` dispatches `goen_charm_used` for the day. Without it the streak works as before.
 */
let streakCharm: { charms: () => number; used: (day: string) => void } | null = null;
export const setStreakCharmHook = (hook: { charms: () => number; used: (day: string) => void } | null) => {
  streakCharm = hook;
};
function touch(streak: StreakState): StreakState {
  const today = localDate();
  const r = touchStreak(streak, today, streakCharm?.charms() ?? 0);
  if (r.usedCharm) streakCharm?.used(today);
  return r.state;
}

export const useStore = create<State>()((set, get) => ({
  ...initialPersisted(),
  ready: false,
  screen: 'onboarding',
  report: null,
  lessonId: null,
  pendingTalk: null,
  toast: null,

  hydrate() {
    const saved = loadJson<unknown>(store, KEY, null);
    const base = initialPersisted();
    const merged: Persisted = repairPersisted(saved, base);
    set({ ...merged, ready: true, screen: merged.profile ? 'world' : 'onboarding' });
  },

  go(screen) {
    set({ screen });
  },

  setUiLang(uiLang) {
    const p = get().profile;
    set({ uiLang, profile: p ? { ...p, l1: uiLang } : p });
  },

  updateSettings(p) {
    set({ settings: { ...get().settings, ...p } });
  },

  completeOnboarding(profile) {
    const state = get();
    const vocab = state.vocab.length
      ? state.vocab
      : starterWords().map((w) => ({ ...w, id: uid('w_'), savedAt: new Date().toISOString(), card: newSrsCard() }));
    set({ profile, uiLang: profile.l1, vocab, screen: 'world' });
  },

  setLevel(level) {
    const p = get().profile;
    if (p) set({ profile: { ...p, level } });
  },

  saveWord(item, opts) {
    const existing = get().vocab.find((v) => v.s === item.s);
    if (existing) return existing;
    const card = newSrsCard();
    if (opts?.dueInMin) card.due = new Date(Date.now() + opts.dueInMin * 60_000).toISOString();
    const created: VocabItem = { ...item, id: uid('w_'), savedAt: new Date().toISOString(), card };
    const today = localDate();
    const day = { ...(get().days[today] ?? emptyDay()) };
    day.words += 1;
    set({ vocab: [created, ...get().vocab], days: { ...get().days, [today]: day } });
    return created;
  },

  removeWord(id) {
    set({ vocab: get().vocab.filter((v) => v.id !== id) });
  },

  reviewWord(id, grade) {
    set({ vocab: get().vocab.map((v) => (v.id === id ? { ...v, card: reviewCard(v.card, grade) } : v)) });
  },

  discover(id) {
    const s = get();
    if (s.discovered.includes(id)) return false;
    const today = localDate();
    const day = { ...(s.days[today] ?? emptyDay()) };
    day.xp += 2;
    const streak = touch(s.streak);
    set({ discovered: [...s.discovered, id], xp: s.xp + 2, days: { ...s.days, [today]: day }, streak });
    return true;
  },

  addXp(n) {
    const s = get();
    const today = localDate();
    const day = { ...(s.days[today] ?? emptyDay()) };
    day.xp += n;
    set({ xp: s.xp + n, days: { ...s.days, [today]: day }, streak: touch(s.streak) });
  },

  recordLoop({ scenarioId, report, turns, facts }) {
    const s = get();
    const st = report.stats;
    const xp = xpForLoop({ goalDone: st.goalDone, goalTotal: st.goalTotal, independentTurns: st.independent, assistedTurns: st.assisted, durationSec: st.durationSec });
    const today = localDate();
    const day = { ...(s.days[today] ?? emptyDay()) };
    day.seconds += st.durationSec;
    day.loops += 1;
    day.xp += xp;
    const prev = s.completed[scenarioId] ?? { count: 0, best: 0 };
    const errors = { ...s.errors };
    for (const c of report.corrections) errors[c.category] = (errors[c.category] ?? 0) + 1;
    const rec: LoopRecord = {
      id: uid('l_'),
      scenarioId,
      at: new Date().toISOString(),
      seconds: st.durationSec,
      goalDone: st.goalDone,
      goalTotal: st.goalTotal,
      xp,
      independent: st.independent,
      assisted: st.assisted,
    };
    const levelBefore = levelFromXp(s.xp);
    const levelAfter = levelFromXp(s.xp + xp);
    set({
      xp: s.xp + xp,
      days: { ...s.days, [today]: day },
      loops: [rec, ...s.loops].slice(0, 60),
      completed: { ...s.completed, [scenarioId]: { count: prev.count + 1, best: Math.max(prev.best, report.scores.goal) } },
      errors,
      streak: touch(s.streak),
    });
    const data: ReportData = { report, scenarioId, xp, levelBefore, levelAfter, turns };
    set({ report: data });
    // E10: the report is about to show, so what it is based on is on disk first
    flushNow();
    if (facts) onLoopFacts?.(facts);
    return data;
  },

  completeLesson(id, xp) {
    const s = get();
    if (s.lessonsDone.includes(id)) return;
    set({ lessonsDone: [...s.lessonsDone, id] });
    get().addXp(xp);
  },

  recordLessonMistake(kind) {
    const key = `lesson_${kind}`;
    const errors = get().errors;
    set({ errors: { ...errors, [key]: (errors[key] ?? 0) + 1 } });
  },

  reviewSoon(words) {
    if (!words.length) return;
    const now = Date.now();
    const iso = new Date(now).toISOString();
    let changed = false;
    const vocab = get().vocab.map((v) => {
      // a card parked by the daily cap (srsHooks' PARKED_DUE, year 9999) stays parked
      const due = Date.parse(v.card.due);
      if (!words.includes(v.s) || due >= PARKED_FROM || due <= now) return v;
      changed = true;
      return { ...v, card: { ...v.card, due: iso } };
    });
    if (changed) set({ vocab });
  },

  say(text, tone = 'info') {
    set({ toast: { id: nextToast++, text, tone } });
  },

  setPendingTalk(id) {
    set({ pendingTalk: id });
  },

  resetGameProgress() {
    useGame.getState().resetGame();
    useUi.getState().clearRequests();
  },

  reset() {
    // both stores, so the two never disagree (§14.7)
    useGame.getState().resetGame();
    useUi.getState().clearRequests();
    store.remove(KEY);
    set({ ...initialPersisted(), ready: true, screen: 'onboarding', report: null, lessonId: null, pendingTalk: null, toast: null });
  },
}));

/** srsHooks' parked cards are due from this date on (not imported: srsHooks reads this store) */
const PARKED_FROM = Date.parse('9000-01-01T00:00:00.000Z');

function snapshot(s: State): Persisted {
  return {
    profile: s.profile,
    vocab: s.vocab,
    xp: s.xp,
    streak: s.streak,
    days: s.days,
    loops: s.loops,
    completed: s.completed,
    lessonsDone: s.lessonsDone,
    discovered: s.discovered,
    errors: s.errors,
    settings: s.settings,
    uiLang: s.uiLang,
  };
}

/** Writes the legacy save now (a settled conversation, `pagehide`, `visibilitychange: hidden`). */
export function flushNow() {
  const s = useStore.getState();
  if (!s.ready) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  saveJson(store, KEY, snapshot(s));
}

// Save a moment after anything changes. Storage can be blocked (private windows, embeds); SafeLocalStore copes.
useStore.subscribe((s) => {
  if (!s.ready) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveJson(store, KEY, snapshot(useStore.getState()));
  }, 250);
});

export const dueCount = (vocab: VocabItem[], now = new Date()) => vocab.filter((v) => new Date(v.card.due) <= now).length;
export type { Lesson };
