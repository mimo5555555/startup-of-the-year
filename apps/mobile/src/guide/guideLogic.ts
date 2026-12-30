// Koko, the guide: what it says and when, without React. The tour's cards (one per part of the HUD that is on screen), the questions it
// answers by heart (an AI answers the rest when the server has a key: guideClient.ts), the nudge when the player seems stuck, and the
// first-visit note of each screen.
import type { StringKey } from '../i18n';

export type KokoMood = 'happy' | 'excited' | 'smug' | 'shocked' | 'thinking' | 'wink';

export type TourStepId = 'hello' | 'stick' | 'look' | 'goal' | 'talk' | 'signs' | 'wallet' | 'level' | 'menu' | 'map' | 'koko' | 'bye';

export interface TourStep {
  id: TourStepId;
  /** what the card points at: the spotlight covers every one of these on screen; none, a card in the middle */
  targets: string[];
  mood: KokoMood;
}

/** What the HUD shows right now: the tour points only at what is there. */
export interface TourEnv {
  /** a touch screen shows the stick; a computer walks with the keys */
  touch: boolean;
  /** the found-words counter (the signs of the city) */
  signs: boolean;
  /** the level and streak chips (the phone icon takes their place later) */
  level: boolean;
  /** a next goal on the tracker card */
  goal: boolean;
}

export function tourSteps(env: TourEnv): TourStep[] {
  const steps: Array<TourStep | false> = [
    { id: 'hello', targets: [], mood: 'excited' },
    { id: 'stick', targets: env.touch ? ['.hud .stick'] : [], mood: 'smug' },
    { id: 'look', targets: [], mood: 'happy' },
    env.goal && { id: 'goal', targets: ['.hud .hud-track'], mood: 'excited' },
    { id: 'talk', targets: [], mood: 'happy' },
    env.signs && { id: 'signs', targets: ['.hud .found'], mood: 'excited' },
    { id: 'wallet', targets: ['.hud .hud-wallet'], mood: 'wink' },
    env.level && { id: 'level', targets: ['.hud .lvl', '.hud .flame'], mood: 'smug' },
    { id: 'menu', targets: ['.hud [data-guide=menu]'], mood: 'happy' },
    { id: 'map', targets: ['.hud .minimap'], mood: 'smug' },
    { id: 'koko', targets: ['.hud .guide-btn'], mood: 'wink' },
    { id: 'bye', targets: [], mood: 'excited' },
  ];
  return steps.filter((s): s is TourStep => !!s);
}

/** The words of a card: walking is the stick on a phone and the keys on a computer; the last card names the first goal when there is one. */
export function tourText(step: TourStep, env: TourEnv): StringKey {
  if (step.id === 'stick') return env.touch ? 'guide.tour.stick' : 'guide.tour.keys';
  if (step.id === 'bye') return env.goal ? 'guide.tour.bye' : 'guide.tour.byeFree';
  return `guide.tour.${step.id}`;
}

/** The sheet's opening line before the goal: one of four, by turn, so a second tap does not say the same thing. */
export const hintLine = (n: number): StringKey => (['guide.hint.0', 'guide.hint.1', 'guide.hint.2', 'guide.hint.3'] as const)[Math.abs(Math.trunc(n)) % 4]!;

// ---------------------------------------------------------------------------------------------------------------
// The questions Koko answers by heart
// ---------------------------------------------------------------------------------------------------------------

export type FaqTopic = 'money' | 'talk' | 'friends' | 'move' | 'level' | 'words' | 'calls' | 'goen' | 'stuck' | 'quests' | 'settings' | 'mic';

/** The questions offered as chips, in this order (Goen only where the pack has a shrine). */
export const ASK_CHIPS: readonly FaqTopic[] = ['stuck', 'money', 'talk', 'friends', 'level', 'words', 'calls', 'goen'];

export const faqQuestion = (topic: FaqTopic): StringKey => `guide.q.${topic as 'money'}`;
export const faqAnswer = (topic: FaqTopic): StringKey => `guide.a.${topic as 'money'}`;

/**
 * The words that point at each answer, English and Arabic (as normalized by `normalizeQuestion`). A Latin word matches the start of a
 * word of the question (earn: earning); an Arabic one the start of a word once its attached و ف ب ل ك and ال are taken off. A phrase
 * (with a space) matches anywhere in the question.
 */
const FAQ_WORDS: Record<FaqTopic, string[]> = {
  stuck: ['stuck', 'lost', 'confus', 'what do i do', 'what should i do', 'what now', 'what next', 'where do i go', 'no idea', 'help', 'محتار', 'حائر', 'حيره', 'تايه', 'ضايع', 'ماذا افعل', 'ماذا علي', 'ايه اعمل', 'اعمل ايه', 'مساعده', 'ساعدني'],
  money: ['money', 'yen', 'euro', 'ruble', 'cash', 'earn', 'job', 'work', 'wallet', 'afford', 'buy', 'pay', 'price', 'rich', 'poor', 'broke', 'مال', 'فلوس', 'نقود', 'يورو', 'روبل', 'عمل', 'شغل', 'وظيف', 'محفظ', 'اشتري', 'شراء', 'سعر', 'اسعار', 'اكسب', 'كسب', 'ادفع', 'دفع'],
  talk: ['talk', 'speak', 'chat', 'convers', 'say', 'bubble', 'person', 'people', 'npc', 'character', 'اتحدث', 'تحدث', 'اتكلم', 'كلام', 'محادث', 'حديث', 'فقاع', 'شخص', 'ناس', 'شخصي'],
  friends: ['friend', 'together', 'invit', 'join', 'multiplayer', 'co op', 'real person', 'real people', 'play with', 'صديق', 'اصدقا', 'صاحب', 'اصحاب', 'دعوه', 'ادعو', 'دردش', 'نلعب', 'العب مع', 'اللعب مع', 'جماعي', 'سويا'],
  move: ['walk', 'move', 'jump', 'run', 'stick', 'joystick', 'keyboard', 'keys', 'space bar', 'امشي', 'مشي', 'اتحرك', 'حركه', 'اقفز', 'قفز', 'اجري', 'عصا', 'مسافه'],
  level: ['level', 'xp', 'streak', 'flame', 'experience', 'progress', 'مستوى', 'مستوي', 'خبره', 'شعله', 'سلسله', 'تقدم', 'نقاط'],
  words: ['word', 'vocab', 'review', 'flashcard', 'card', 'memor', 'remember', 'due', 'كلمه', 'كلمات', 'مفردات', 'مراجع', 'احفظ', 'حفظ', 'اتذكر', 'بطاق'],
  calls: ['call', 'video', 'camera', 'face', 'interview', 'ai', 'مكالم', 'فيديو', 'اتصال', 'مقابل', 'كاميرا'],
  goen: ['goen', 'shrine', 'coin', 'pack', 'premium', 'kyoto', 'purchase', 'غوإن', 'غوين', 'جوين', 'معبد', 'عملات', 'حزم', 'كيوتو'],
  quests: ['quest', 'goal', 'mission', 'task', 'objective', 'story', 'chapter', 'مهام', 'مهمه', 'هدف', 'اهداف', 'قصه', 'فصل'],
  settings: ['setting', 'language', 'arabic', 'english', 'furigana', 'romaji', 'graphic', 'sound', 'volume', 'translat', 'اعدادات', 'ضبط', 'لغه', 'عربي', 'انجليزي', 'رسوميات', 'صوت', 'ترجمه'],
  mic: ['mic', 'microphone', 'voice', 'record', 'hear me', 'ميكروفون', 'مايك', 'مايكروفون', 'تسجيل', 'صوتي'],
};

/** Lower case, Arabic without its short vowels and with its letter variants folded (أ إ آ → ا, ة → ه, ى → ي), punctuation as spaces. */
export function normalizeQuestion(q: string): string {
  return q
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** An Arabic word without what is written onto its front: و ف ب ل ك (one of them), then ال. */
const arStem = (w: string): string => {
  let s = w;
  if (s.length > 3 && /^[وفبلك]/.test(s)) s = s.slice(1);
  if (s.length > 3 && s.startsWith('ال')) s = s.slice(2);
  return s;
};

/**
 * The answer a question asks for, or null when none fits. The topic whose words match most wins (a phrase counts double, a long word
 * half again: 「العملات」 is Goen's coins before it is 「عمل」, work); ties go to the earlier topic. "What do I do?" is the last resort: a
 * question that also names something (money, a word, a call) gets that thing's answer.
 */
export function matchFaq(q: string, topics: readonly FaqTopic[] = Object.keys(FAQ_WORDS) as FaqTopic[]): FaqTopic | null {
  const text = normalizeQuestion(q);
  if (!text) return null;
  const words = text.split(' ');
  const stems = words.map(arStem);
  let best: FaqTopic | null = null;
  let bestScore = 0;
  let stuck = false;
  for (const topic of topics) {
    let score = 0;
    for (const raw of FAQ_WORDS[topic]) {
      const kw = normalizeQuestion(raw);
      if (!kw) continue;
      if (kw.includes(' ')) {
        if (` ${text} `.includes(` ${kw} `)) score += 2;
        continue;
      }
      const arabic = /[؀-ۿ]/.test(kw);
      const hit = arabic ? stems.some((w, i) => w.startsWith(kw) || words[i]!.startsWith(kw)) : words.some((w) => (kw.length <= 2 ? w === kw : w.startsWith(kw)));
      if (hit) score += kw.length >= 5 ? 1.5 : 1;
    }
    if (topic === 'stuck') stuck = score > 0;
    else if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best ?? (stuck ? 'stuck' : null);
}

// ---------------------------------------------------------------------------------------------------------------
// The nudge, and the first-visit notes
// ---------------------------------------------------------------------------------------------------------------

/** how long without a touch, a key or a step before Koko pipes up, how long between two nudges, and how many in one sitting */
export const NUDGE_AFTER_MS = 45_000;
export const NUDGE_GAP_MS = 180_000;
export const NUDGE_MAX = 3;

export function nudgeDue(s: { idleMs: number; sinceLastMs: number | null; shown: number }): boolean {
  return s.idleMs >= NUDGE_AFTER_MS && s.shown < NUDGE_MAX && (s.sinceLastMs === null || s.sinceLastMs >= NUDGE_GAP_MS);
}

/** The nudge's words, by turn; without a goal, the one that suggests something to do. */
export const nudgeLine = (n: number, hasGoal: boolean): StringKey =>
  hasGoal ? (['guide.nudge.0', 'guide.nudge.1', 'guide.nudge.2'] as const)[Math.abs(Math.trunc(n)) % 3]! : 'guide.nudge.free';

/** The screens that get a word from Koko the first time they open. */
export const NOTE_SCREENS = ['quests', 'calls', 'wallet', 'vocab', 'stats', 'settings', 'theatre', 'shrine', 'phone', 'friends'] as const;
export type NoteScreen = (typeof NOTE_SCREENS)[number];

/** Whether a screen's note shows: Koko's tips on, and not seen before. */
export const noteShows = (screen: NoteScreen, s: { guideTips: boolean; guideSeen: readonly string[] }): boolean => s.guideTips && !s.guideSeen.includes(screen);
