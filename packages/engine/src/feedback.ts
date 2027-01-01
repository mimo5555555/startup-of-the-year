import { normJa } from '@lw/core';
import type { LanguagePlugin, Register } from '@lw/game';
import { LEXICON, plainText, resolveLine, tokenize, type Gloss, type ResolvedLine, type Scenario } from '@lw/content';
import type { ConversationSession, Turn } from './dialogue';
import { isReliableSpeech, type SpeechPolicy } from './speechScore';

export type CorrectionCategory = 'grammar' | 'vocabulary' | 'naturalness';

/** `register`: casual with staff / stiff with a friend (§11.4). Kept beside `category` ('naturalness') so a UI that only knows the three categories still renders it. */
export type CorrectionKind = 'register';

export interface Correction {
  turnId: number;
  /** character range in the learner's written text */
  span: [number, number];
  category: CorrectionCategory;
  severity: 1 | 2 | 3;
  original: string;
  better: string;
  explanation: Gloss;
  kind?: CorrectionKind;
  /** a note, not a mistake ("distant, not wrong"): shown but costs no accuracy */
  soft?: boolean;
}

/** What the register rules need beyond the session (§11.4); every field is optional and the defaults reproduce the pre-register behaviour. */
export interface FeedbackOptions {
  /** the register the character speaks in: `ScenarioMeta.register`, already overridden by the friend's `casual` flag. Default: casual for Mio, polite otherwise. */
  register?: Register;
  /** the character is a friend: plain ありがとう / ごめん and casual forms are not "casual with staff". Default: Mio. */
  friend?: boolean;
  /** the pack's `LanguagePlugin.registerMarkers`; without it only the two legacy wording rules run */
  markers?: LanguagePlugin['registerMarkers'];
  /** per-scenario casual forms (a mismatch with polite/keigo) and polite/stiff forms (a mismatch with a casual friend) */
  casualMarkers?: string[];
  politeMarkers?: string[];
  /** STT confidence by learner turn id; a speech turn below `BALANCE.speech.correctionConfidence` yields `maybe` notes, not corrections. Falls back to `turn.confidence` if the session records it. */
  speechConfidence?: Record<number, number>;
  /** `BALANCE.speech` when the caller has it (the engine cannot import it at runtime); defaults to the pinned copy */
  speechPolicy?: SpeechPolicy;
}

export interface FeedbackReport {
  scores: { goal: number; fluency: number; accuracy: number | null };
  corrections: Correction[];
  /** what the rules would have said about speech turns recognised below the correction confidence: "maybe" notes (§11.4), never scored */
  maybe?: Correction[];
  focusNext: Gloss[];
  praise: Gloss;
  /** lines the app wrote for the learner: not graded, offered for saving */
  phrasesLearned: ResolvedLine[];
  stats: { independent: number; assisted: number; fallbacks: number; hints: number; goalDone: number; goalTotal: number; durationSec: number };
  /** "rule" in this sample: a stand-in for the on-device feedback model */
  source: 'rule' | 'model';
}

interface RuleCtx {
  scenario: Scenario;
  text: string;
  register: Register;
  friend: boolean;
  markers: LanguagePlugin['registerMarkers'] | undefined;
  casualMarkers: string[];
  politeMarkers: string[];
}
type Rule = (turn: Turn, ctx: RuleCtx) => Correction[];

const POLITE = ['ください', 'おねがい', 'お願い', 'いただ', 'です', 'ます'];

function span(text: string, needle: string): [number, number] {
  const i = text.indexOf(needle);
  return i >= 0 ? [i, i + needle.length] : [0, text.length];
}

const wrongParticle: Rule = (turn, { text }) => {
  const m = /(が|は)(ください)/.exec(text);
  if (!m) return [];
  const better = text.replace(/(が|は)(ください)/, 'を$2');
  return [
    {
      turnId: turn.id,
      span: [m.index, m.index + 2],
      category: 'grammar',
      severity: 2,
      original: text,
      better,
      explanation: {
        en: 'What you ask for takes を: ～をください ("please give me ～").',
        ar: 'الشيء المطلوب تتبعه أداة を: ～をください («من فضلك أعطني ～»).',
      },
    },
  ];
};

const englishWord: Rule = (turn, { text }) => {
  const out: Correction[] = [];
  const re = /[A-Za-z][A-Za-z'-]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const word = m[0].toLowerCase();
    if (LEXICON.has(m[0])) continue; // e.g. Wi-Fi is written that way in Japanese too
    const entry = LEXICON.all().find((e) => !e.g && e.en.toLowerCase().replace(/ \(.*\)$/, '') === word);
    if (!entry) continue;
    out.push({
      turnId: turn.id,
      span: [m.index, m.index + m[0].length],
      category: 'vocabulary',
      severity: 2,
      original: text,
      better: text.slice(0, m.index) + entry.s + text.slice(m.index + m[0].length),
      explanation: {
        en: `"${m[0]}" in Japanese is ${entry.s}${entry.r ? ` (${entry.r})` : ''}.`,
        ar: `«${m[0]}» باليابانية هي ${entry.s}${entry.r ? ` (${entry.r})` : ''}.`,
      },
    });
  }
  return out;
};

const bareRequest: Rule = (turn, { text }) => {
  if (!turn.request || !turn.ideal) return [];
  if (POLITE.some((p) => text.includes(p))) return [];
  return [
    {
      turnId: turn.id,
      span: [0, text.length],
      category: 'naturalness',
      severity: 1,
      original: text,
      better: turn.ideal.written,
      explanation: {
        en: 'A bare word sounds abrupt. Add ください or お願いします to make it a polite request.',
        ar: 'الكلمة وحدها تبدو حادّة. ومع ください أو お願いします تصبح طلبًا مهذبًا.',
      },
    },
  ];
};

const bluntWant: Rule = (turn, { text }) => {
  const m = /ほしい(?!です)/.exec(text);
  if (!m || /です|ます/.test(text.slice(m.index + 3))) return [];
  return [
    {
      turnId: turn.id,
      span: [m.index, m.index + 3],
      category: 'naturalness',
      severity: 2,
      original: text,
      better: turn.ideal?.written ?? text.replace('ほしい', 'ください'),
      explanation: {
        en: 'ほしい on its own is blunt with staff. ～をください or ～がほしいです is more polite.',
        ar: 'كلمة ほしい وحدها فظّة مع الموظفين. ～をください أو ～がほしいです أكثر تهذيبًا.',
      },
    },
  ];
};

const missingDesu: Rule = (turn, { text }) => {
  const m = /^(?:わたし|私|ぼく|僕)は([^、。\s]+?)[。.!！]*$/.exec(text);
  if (!m || /です|ます|でした|から|ました/.test(text)) return [];
  const better = text.replace(/[。.!！]*$/, '') + 'です。';
  return [
    {
      turnId: turn.id,
      span: [text.length - 1, text.length],
      category: 'grammar',
      severity: 2,
      original: text,
      better,
      explanation: {
        en: 'Finish a polite sentence with です: わたしは〜です.',
        ar: 'الجملة المهذبة تنتهي بـ です: わたしは〜です.',
      },
    },
  ];
};

const shortThanks: Rule = (turn, { friend, register, text }) => {
  if (friend || register === 'casual') return [];
  if (normJa(text) !== 'ありがとう') return [];
  return [
    {
      turnId: turn.id,
      span: span(text, 'ありがとう'),
      category: 'naturalness',
      severity: 1,
      original: text,
      better: 'ありがとうございます。',
      explanation: {
        en: 'ありがとう is for friends. With staff, use ありがとうございます.',
        ar: 'ありがとう للأصدقاء، ومع الموظفين ありがとうございます.',
      },
    },
  ];
};

const casualSorry: Rule = (turn, { friend, register, text }) => {
  if (friend || register === 'casual' || !text.includes('ごめん')) return [];
  return [
    {
      turnId: turn.id,
      span: span(text, 'ごめん'),
      category: 'naturalness',
      severity: 1,
      original: text,
      better: text.replace(/ごめん(なさい)?/, 'すみません'),
      explanation: {
        en: 'ごめん is casual. With someone you do not know, say すみません.',
        ar: 'ごめん عامية. ومع الغرباء: すみません.',
      },
    },
  ];
};

// ---------- register (§11.4) ----------

const HIRAGANA = /[\u3041-\u3096]/;
const SHORT_MARKER = 3;

/**
 * The earliest marker in `text`. A short marker (くれ, うん, だよ) only counts when no hiragana continues the word, so くれました,
 * うんと and ただよう are not hits; a following ね / よ / か is a sentence particle and does count. Rules are conservative: unsure means no hit.
 */
function findMarker(text: string, markers: readonly string[]): { marker: string; index: number } | null {
  let best: { marker: string; index: number } | null = null;
  for (const marker of markers) {
    if (!marker) continue;
    for (let i = text.indexOf(marker); i >= 0; i = text.indexOf(marker, i + 1)) {
      const next = text[i + marker.length];
      if (marker.length > SHORT_MARKER || next === undefined || !HIRAGANA.test(next) || 'ねよか'.includes(next)) {
        if (!best || i < best.index) best = { marker, index: i };
        break;
      }
    }
  }
  return best;
}

/** plain -> polite for the forms the shared markers list; unknown forms keep the ideal line (or the text) as `better` */
const TO_POLITE: Array<[string, string]> = [['だよ', 'ですよ'], ['だね', 'ですね'], ['じゃん', 'ですよね'], ['だぜ', 'ですよ'], ['ちょうだい', 'ください'], ['くれ', 'ください'], ['ごめん', 'すみません'], ['うん', 'はい'], ['いいよ', 'いいですよ']];
/** formal -> plain, longest first; a form with no entry (させていただ...) has no automatic rewrite */
const TO_PLAIN: Array<[string, string]> = [['でございます', 'だ'], ['ございます', ''], ['いたします', 'する'], ['おります', 'いる'], ['いらっしゃいます', 'いる']];

const rewrite = (text: string, hit: { marker: string; index: number }, table: Array<[string, string]>): string | null => {
  const to = table.find(([from]) => from === hit.marker)?.[1];
  return to === undefined ? null : text.slice(0, hit.index) + to + text.slice(hit.index + hit.marker.length);
};

/** casual forms with staff: a naturalness correction; unsure (a friend, a casual register, no marker list) says nothing */
const casualWithStaff: Rule = (turn, { text, register, friend, markers, casualMarkers }) => {
  if (friend || register === 'casual') return [];
  const hit = findMarker(text, [...(markers?.[register].bad ?? []), ...casualMarkers]);
  if (!hit) return [];
  return [
    {
      turnId: turn.id,
      span: [hit.index, hit.index + hit.marker.length],
      category: 'naturalness',
      kind: 'register',
      severity: 1,
      original: text,
      better: rewrite(text, hit, TO_POLITE) ?? turn.ideal?.written ?? text,
      explanation:
        register === 'keigo'
          ? {
              en: `「${hit.marker}」 is casual speech. In a formal setting like this, use the polite form (です／ます／ください).`,
              ar: `«${hit.marker}» أسلوب عامّي. في موقف رسمي كهذا الأنسب الصيغة المهذبة (です／ます／ください).`,
            }
          : {
              en: `「${hit.marker}」 is casual speech. With staff, use the polite form (です／ます／ください).`,
              ar: `«${hit.marker}» أسلوب عامّي. مع الموظفين الأنسب الصيغة المهذبة (です／ます／ください).`,
            },
    },
  ];
};

/** keigo with a friend who has switched to plain speech: "distant, not wrong" (a soft note) */
const stiffWithFriend: Rule = (turn, { text, register, markers, politeMarkers }) => {
  if (register !== 'casual') return [];
  const hit = findMarker(text, [...(markers?.casual.bad ?? []), ...politeMarkers]);
  if (!hit) return [];
  return [
    {
      turnId: turn.id,
      span: [hit.index, hit.index + hit.marker.length],
      category: 'naturalness',
      kind: 'register',
      soft: true,
      severity: 1,
      original: text,
      better: rewrite(text, hit, TO_PLAIN) ?? text,
      explanation: {
        en: `「${hit.marker}」 is very formal. Your friend has switched to casual speech, so it sounds a little distant. It is not wrong.`,
        ar: `«${hit.marker}» رسمية جدًا. صديقك انتقل إلى الكلام العادي، فتبدو بعيدة قليلًا. وهي ليست خطأ.`,
      },
    },
  ];
};

const RULES: Rule[] = [wrongParticle, englishWord, bluntWant, bareRequest, missingDesu, shortThanks, casualSorry, casualWithStaff, stiffWithFriend];

// ---------- German (Sie and du) ----------

/** A word or phrase of a table: what is looked for, and what the text before it has to be like. */
interface Form {
  re: RegExp;
  before: RegExp;
}
type Forms = Array<[Form, string]>;
const NO_LETTER_BEFORE = /(?:^|[^\p{L}])$/u;
/** a German word or phrase on word boundaries (umlauts are letters too) */
const deWord = (w: string, flags = 'iu'): Form => ({ re: new RegExp(`${w}(?![\\p{L}])`, flags), before: NO_LETTER_BEFORE });

/**
 * Every place where a form stands, from the left. What stands before it is looked at here and not with a lookbehind: an iPhone older than
 * iOS 16.4 cannot read one, and the whole app stays a blank page there (`packages/engine/test/old-iphones.test.ts` keeps them out).
 */
function* places(text: string, { re, before }: Form): Generator<RegExpExecArray> {
  const look = new RegExp(re.source, `${re.flags}g`);
  for (let m = look.exec(text); m; m = look.exec(text)) {
    if (before.test(text.slice(0, m.index))) yield m;
    else look.lastIndex = m.index + 1;
  }
}

/** the informal forms and their Sie forms, longest first: 「Kannst du mir helfen?」 → 「Können Sie mir helfen?」 */
const DU_TO_SIE: Forms = [
  [deWord('kannst du'), 'können Sie'],
  [deWord('hast du'), 'haben Sie'],
  [deWord('bist du'), 'sind Sie'],
  [deWord('willst du'), 'wollen Sie'],
  [deWord('möchtest du'), 'möchten Sie'],
  [deWord('du'), 'Sie'],
  [deWord('dir'), 'Ihnen'],
  [deWord('dich'), 'Sie'],
  [deWord('deine'), 'Ihre'],
  [deWord('dein'), 'Ihr'],
];
/** the formal forms a friend would not use, and their du forms; 「Sie」 alone could be "she", so only after a verb (case matters) */
const SIE_TO_DU: Forms = [
  [deWord('[Kk]önnen Sie', 'u'), 'kannst du'],
  [deWord('[Hh]aben Sie', 'u'), 'hast du'],
  [deWord('[Ss]ind Sie', 'u'), 'bist du'],
  [deWord('[Ww]ollen Sie', 'u'), 'willst du'],
  [deWord('[Mm]öchten Sie', 'u'), 'möchtest du'],
  [deWord('Ihnen', 'u'), 'dir'],
];

/** applies every replacement that matches ($1, $2: the rule's groups, kept as written); keeps a capital at the start of the sentence */
function rewriteDe(text: string, table: Forms): string {
  let out = text;
  for (const [form, to] of table) {
    let done = '';
    let from = 0;
    for (const m of places(out, form)) {
      const filled = to.replace(/\$(\d)/g, (_, n: string) => m[Number(n)] ?? '');
      done += out.slice(from, m.index) + (/^\p{Lu}/u.test(m[0]) ? filled.charAt(0).toUpperCase() + filled.slice(1) : filled);
      from = m.index + m[0].length;
    }
    out = done + out.slice(from);
  }
  return out;
}

function firstHit(text: string, table: Forms): { marker: string; index: number } | null {
  for (const [form] of table) {
    for (const m of places(text, form)) return { marker: m[0], index: m.index };
  }
  return null;
}

/** The informal "you" with staff (German du, Dutch je): a note with the polite form, made whole (「Können Sie mir helfen?」). */
function informalWithStaff(table: Forms, explain: (marker: string, better: string) => Gloss): Rule {
  return (turn, { text, register, friend }) => {
    if (friend || register === 'casual') return [];
    const hit = firstHit(text, table);
    if (!hit) return [];
    const better = rewriteDe(text, table);
    return [
      {
        turnId: turn.id,
        span: [hit.index, hit.index + hit.marker.length],
        category: 'naturalness',
        kind: 'register',
        severity: 1,
        original: text,
        better,
        explanation: explain(hit.marker, better),
      },
    ];
  };
}

/** The formal "you" with a friend who says the informal one (German Sie, Dutch u): distant, not wrong (a soft note). */
function formalWithFriend(table: Forms, explain: (marker: string) => Gloss): Rule {
  return (turn, { text, register }) => {
    if (register !== 'casual') return [];
    const hit = firstHit(text, table);
    if (!hit) return [];
    return [
      {
        turnId: turn.id,
        span: [hit.index, hit.index + hit.marker.length],
        category: 'naturalness',
        kind: 'register',
        soft: true,
        severity: 1,
        original: text,
        better: rewriteDe(text, table),
        explanation: explain(hit.marker),
      },
    ];
  };
}

const deDuWithStaff = informalWithStaff(DU_TO_SIE, (m, better) => ({
  en: `「${m}」 is the informal du. With staff and people you do not know, Germans say Sie: 「${better}」.`,
  ar: `«${m}» هي صيغة du غير الرسمية. مع الموظفين والغرباء يقول الألمان Sie: «${better}».`,
}));
const deSieWithFriend = formalWithFriend(SIE_TO_DU, (m) => ({
  en: `「${m}」 is the formal Sie. Your friend says du to you, so Sie sounds a little distant. It is not wrong.`,
  ar: `«${m}» هي صيغة Sie الرسمية. صديقك يخاطبك بـ du، فتبدو Sie بعيدة قليلًا. وهي ليست خطأ.`,
}));

// ---------- Dutch (u and je) ----------

/** the informal forms and their u forms, longest first: 「Kun je mij helpen?」 → 「Kunt u mij helpen?」 */
const JE_TO_U: Forms = [
  [deWord('kun je'), 'kunt u'],
  [deWord('kan je'), 'kunt u'],
  [deWord('heb je'), 'heeft u'],
  [deWord('wil je'), 'wilt u'],
  [deWord('ben je'), 'bent u'],
  [deWord('jij'), 'u'],
  [deWord('jou'), 'u'],
  [deWord('jouw'), 'uw'],
  [deWord('je'), 'u'],
];
/** the polite forms a friend would not use, and their je forms */
const U_TO_JE: Forms = [
  [deWord('kunt u'), 'kun je'],
  [deWord('heeft u'), 'heb je'],
  [deWord('wilt u'), 'wil je'],
  [deWord('bent u'), 'ben je'],
  [deWord('uw'), 'je'],
  [deWord('u'), 'je'],
];
const nlJeWithStaff = informalWithStaff(JE_TO_U, (m, better) => ({
  en: `「${m}」 is the informal je. With staff and people you do not know, u is the polite form: 「${better}」. (Many Amsterdammers say je, but u is always safe.)`,
  ar: `«${m}» هي صيغة je غير الرسمية. مع الموظفين والغرباء الصيغة المهذبة هي u: «${better}». (كثير من أهل أمستردام يقولون je، لكن u مناسبة دائمًا.)`,
}));
const nlUWithFriend = formalWithFriend(U_TO_JE, (m) => ({
  en: `「${m}」 is the polite u. Your friend says je to you, so u sounds a little distant. It is not wrong.`,
  ar: `«${m}» هي صيغة u المهذبة. صديقك يخاطبك بـ je، فتبدو u بعيدة قليلًا. وهي ليست خطأ.`,
}));

// ---------- Spanish (usted and tú) ----------

/**
 * The tú forms a learner says to staff and their usted forms. Spanish drops the pronoun, so only forms that can only be tú count (「¿Me
 * pones un café?」, 「¿Tienes pan?」, 「tú」); a bare 「tiene」 could be "he has", so usted is found only by its pronoun.
 */
const TU_TO_USTED: Forms = [
  [deWord('me pones'), 'me pone'],
  [deWord('me das'), 'me da'],
  [deWord('puedes'), 'puede'],
  [deWord('tienes'), 'tiene'],
  [deWord('quieres'), 'quiere'],
  [deWord('sabes'), 'sabe'],
  [deWord('eres'), 'es'],
  [deWord('estás'), 'está'],
  [deWord('tú'), 'usted'],
  [deWord('ti'), 'usted'],
];
/** usted with its verb, so the tú form is whole Spanish (「¿Puede usted…?」 → 「¿Puedes…?」, never 「¿Puede tú…?」); then usted alone */
const USTED_TO_TU: Forms = [
  [deWord('puede usted'), 'puedes'],
  [deWord('usted puede'), 'tú puedes'],
  [deWord('tiene usted'), 'tienes'],
  [deWord('usted tiene'), 'tú tienes'],
  [deWord('quiere usted'), 'quieres'],
  [deWord('usted quiere'), 'tú quieres'],
  [deWord('es usted'), 'eres'],
  [deWord('usted es'), 'tú eres'],
  [deWord('está usted'), 'estás'],
  [deWord('usted está'), 'tú estás'],
  [deWord('usted'), 'tú'],
];
/**
 * tú in a polite setting (an older shopkeeper, an office): a soft note, never a mistake. Madrid says tú in bars and to most staff of its
 * own age; usted is the safe choice with older people and officials. A casual setting (the bar, the churrería) gets no note at all.
 */
const esInformal = informalWithStaff(TU_TO_USTED, (m, better) => ({
  en: `「${m}」 is the informal tú. In Madrid tú is normal in bars and with young staff, but with an older shopkeeper or at an office usted is more polite: 「${better}」.`,
  ar: `«${m}» هي صيغة tú غير الرسمية. في مدريد تُقال tú عادةً في المقاهي ومع الموظفين الشباب، لكن مع صاحب متجر كبير في السن أو في مكتب رسمي تكون usted أكثر تهذيبًا: «${better}».`,
}));
const esTuWithStaff: Rule = (turn, ctx) => esInformal(turn, ctx).map((c) => ({ ...c, soft: true }));
const esUstedWithFriend = formalWithFriend(USTED_TO_TU, (m) => ({
  en: `「${m}」 is the polite usted. Your friend says tú to you, so usted sounds a little distant. It is not wrong.`,
  ar: `«${m}» هي صيغة usted المهذبة. صديقك يخاطبك بـ tú، فتبدو usted بعيدة قليلًا. وهي ليست خطأ.`,
}));

// ---------- Russian (вы and ты) ----------

/**
 * The ты forms a learner says to staff or a stranger and their вы forms, the longest first (「у тебя」 before 「тебя」). Unlike Madrid's tú,
 * ты to a shop assistant you do not know is a real slip in Russian, as German du is; 「Привет」 too is for friends.
 */
const TY_TO_VY: Forms = [
  [deWord('у тебя'), 'у вас'],
  [deWord('можешь'), 'можете'],
  [deWord('хочешь'), 'хотите'],
  [deWord('будешь'), 'будете'],
  [deWord('подскажи'), 'подскажите'],
  [deWord('скажи'), 'скажите'],
  [deWord('покажи'), 'покажите'],
  [deWord('дай'), 'дайте'],
  [deWord('тебя'), 'вас'],
  [deWord('тебе'), 'вам'],
  [deWord('твой'), 'ваш'],
  [deWord('твоя'), 'ваша'],
  [deWord('ты'), 'вы'],
  [deWord('привет'), 'здравствуйте'],
];
/** the вы forms a friend would not use, and their ты forms (вы could be several people: only ever a soft note) */
const VY_TO_TY: Forms = [
  [deWord('у вас'), 'у тебя'],
  [deWord('можете'), 'можешь'],
  [deWord('хотите'), 'хочешь'],
  [deWord('будете'), 'будешь'],
  [deWord('скажите'), 'скажи'],
  [deWord('вас'), 'тебя'],
  [deWord('вам'), 'тебе'],
  [deWord('ваш'), 'твой'],
  [deWord('ваша'), 'твоя'],
  [deWord('вы'), 'ты'],
  [deWord('здравствуйте'), 'привет'],
];
const ruTyWithStaff = informalWithStaff(TY_TO_VY, (m, better) => ({
  en: `「${m}」 is the informal ты (or a hello for friends). Russians say вы to staff and to people they do not know: 「${better}」.`,
  ar: `«${m}» صيغة ты غير الرسمية (أو تحية للأصدقاء). يخاطب الروس الموظفين ومن لا يعرفونهم بصيغة вы: «${better}».`,
}));
const ruVyWithFriend = formalWithFriend(VY_TO_TY, (m) => ({
  en: `「${m}」 is the polite вы. Your friend says ты to you, so вы sounds a little distant. It is not wrong.`,
  ar: `«${m}» هي صيغة вы المهذبة. صديقك يخاطبك بـ ты، فتبدو вы بعيدة قليلًا. وهي ليست خطأ.`,
}));

// ---------- French (vous and tu) ----------

/** an apostrophe as typed: curly, straight, or none (「s’il」, 「s'il」, 「sil」) */
const AP = "['’]?";
/** an object pronoun between the subject and the verb, kept as it is: 「tu me donnes」 → 「vous me donnez」 */
const OBJ = "((?:me |m['’]|nous |en |y |le |la |les |l['’])?)";

/**
 * The tu forms a learner says to staff and their vous forms, the longest first (「s’il te plaît」 before 「te」, 「tu as」 before 「tu」). In
 * France tu to a shopkeeper or a waiter is a real slip, as German du is; so is a 「Salut」 or 「Coucou」 to open with, which is for friends
 * (a shop is entered with 「Bonjour」). An inverted question is found with its hyphen or a space (「peux-tu」, 「peux tu」). A tu form in -es
 * is an -er verb's (or ouvrir's, offrir's), whose vous form is -ez (aimes → aimez); the ones that change an accent are listed first.
 */
const TU_TO_VOUS: Forms = [
  [deWord(`s${AP}il te pla[iî]t`), 's’il vous plaît'],
  [deWord(`je t${AP}en prie`), 'je vous en prie'],
  [deWord('stp'), 'svp'],
  [{ re: /(?:salut|coucou)(?!\p{L})/iu, before: /^[\s«"“]*$/ }, 'bonjour'],
  [deWord("t['’]as"), 'vous avez'],
  [deWord("t['’]es"), 'vous êtes'],
  [deWord(`tu t${AP}appelles`), 'vous vous appelez'],
  [deWord('tu as'), 'vous avez'],
  [deWord('as[- ]tu'), 'avez-vous'],
  [deWord('tu en as'), 'vous en avez'],
  [deWord('en as[- ]tu'), 'en avez-vous'],
  [deWord('tu peux'), 'vous pouvez'],
  [deWord('peux[- ]tu'), 'pouvez-vous'],
  [deWord('tu pourrais'), 'vous pourriez'],
  [deWord('pourrais[- ]tu'), 'pourriez-vous'],
  [deWord('tu veux'), 'vous voulez'],
  [deWord('veux[- ]tu'), 'voulez-vous'],
  [deWord('tu es'), 'vous êtes'],
  [deWord('es[- ]tu'), 'êtes-vous'],
  [deWord('tu sais'), 'vous savez'],
  [deWord('sais[- ]tu'), 'savez-vous'],
  [deWord('tu fais'), 'vous faites'],
  [deWord('tu vas'), 'vous allez'],
  [deWord('vas[- ]tu'), 'allez-vous'],
  [deWord('tu prends'), 'vous prenez'],
  [deWord(`tu ${OBJ}mets`), 'vous $1mettez'],
  [deWord(`tu ${OBJ}vends`), 'vous $1vendez'],
  [deWord('tu viens'), 'vous venez'],
  [deWord('tu connais'), 'vous connaissez'],
  [deWord(`tu ${OBJ}dis`), 'vous $1dites'],
  [deWord(`tu ${OBJ}paies`), 'vous $1payez'],
  [deWord(`tu ${OBJ}ach[èe]tes`), 'vous $1achetez'],
  [deWord(`tu ${OBJ}pr[ée]f[èe]res`), 'vous $1préférez'],
  [deWord(`tu ${OBJ}(\\p{L}{2,})es`), 'vous $1$2ez'],
  [deWord('donne[- ]moi'), 'donnez-moi'],
  [deWord('mets[- ]moi'), 'mettez-moi'],
  [deWord('excuse[- ]moi'), 'excusez-moi'],
  [deWord('dis[- ]moi'), 'dites-moi'],
  [deWord('montre[- ]moi'), 'montrez-moi'],
  [deWord('tu'), 'vous'],
  [deWord('toi'), 'vous'],
  [deWord('te'), 'vous'],
  [{ re: /t['’](?=\p{L})/iu, before: NO_LETTER_BEFORE }, 'vous '],
  [deWord('ton'), 'votre'],
  [deWord('ta'), 'votre'],
  [deWord('tes'), 'vos'],
];
/**
 * The vous forms a friend would not use, and their tu forms (a soft note: vous could be several people). Only whole phrases: a bare vous
 * or votre is left alone (votre is ton or ta by the noun), and of the -ez verbs only the -er ones listed, since an irregular verb's tu
 * form is not -es (vous devez, tu dois).
 */
const VOUS_TO_TU: Forms = [
  [deWord(`s${AP}il vous pla[iî]t`), 's’il te plaît'],
  [deWord('je vous en prie'), 'je t’en prie'],
  [deWord('svp'), 'stp'],
  [deWord('vous vous appelez'), 'tu t’appelles'],
  [deWord('vous avez'), 'tu as'],
  [deWord('avez[- ]vous'), 'as-tu'],
  [deWord('vous en avez'), 'tu en as'],
  [deWord('vous pouvez'), 'tu peux'],
  [deWord('pouvez[- ]vous'), 'peux-tu'],
  [deWord('vous pourriez'), 'tu pourrais'],
  [deWord('pourriez[- ]vous'), 'pourrais-tu'],
  [deWord('vous voulez'), 'tu veux'],
  [deWord('voulez[- ]vous'), 'veux-tu'],
  [deWord('vous [êe]tes'), 'tu es'],
  [deWord('[êe]tes[- ]vous'), 'es-tu'],
  [deWord('vous savez'), 'tu sais'],
  [deWord('savez[- ]vous'), 'sais-tu'],
  [deWord('vous faites'), 'tu fais'],
  [deWord('vous allez'), 'tu vas'],
  [deWord('allez[- ]vous'), 'vas-tu'],
  [deWord('vous venez'), 'tu viens'],
  [deWord('vous prenez'), 'tu prends'],
  [deWord('vous connaissez'), 'tu connais'],
  [deWord('vous dites'), 'tu dis'],
  [deWord(`vous ${OBJ}(aim|ador|parl|habit|regard|mang|cherch|travaill|jou|pens|trouv|rest|pass|aid|apport|donn|montr|recommand|conseill|prépar|commenc|écout|étudi|dessin|cuisin|voyag|détest)ez`), 'tu $1$2es'],
  [deWord('excusez[- ]moi'), 'excuse-moi'],
  [deWord('donnez[- ]moi'), 'donne-moi'],
  [deWord('dites[- ]moi'), 'dis-moi'],
  [deWord('mettez[- ]moi'), 'mets-moi'],
  [deWord('et vous'), 'et toi'],
  [deWord('chez vous'), 'chez toi'],
];
const frTuWithStaff = informalWithStaff(TU_TO_VOUS, (m, better) => ({
  en: `「${m}」 is the informal tu (or a hello for friends). In France you say vous to staff and to people you do not know, and a shop starts with «Bonjour»: 「${better}」.`,
  ar: `«${m}» صيغة tu غير الرسمية (أو تحية للأصدقاء). في فرنسا يُخاطَب الموظفون ومن لا نعرفهم بصيغة vous، ويبدأ الحديث في المتجر بـ«Bonjour»: «${better}».`,
}));
const frVousWithFriend = formalWithFriend(VOUS_TO_TU, (m) => ({
  en: `「${m}」 is the polite vous. Your friend says tu to you, so vous sounds a little distant. It is not wrong.`,
  ar: `«${m}» هي صيغة vous المهذبة. صديقك يخاطبك بـ tu، فتبدو vous بعيدة قليلًا. وهي ليست خطأ.`,
}));

/** the rules of each target language; a language without its own rules gets no corrections, only its scores */
const RULES_BY_LANGUAGE: Record<string, Rule[]> = {
  ja: RULES,
  de: [deDuWithStaff, deSieWithFriend],
  nl: [nlJeWithStaff, nlUWithFriend],
  es: [esTuWithStaff, esUstedWithFriend],
  ru: [ruTyWithStaff, ruVyWithFriend],
  fr: [frTuWithStaff, frVousWithFriend],
};

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));

export function evaluateSession(session: ConversationSession, opts: FeedbackOptions = {}): FeedbackReport {
  const { scenario } = session;
  const isMio = scenario.characterId === 'mio'; // the legacy stand-in for "a friend"; callers with pack data pass register and friend
  const ctxBase = {
    scenario,
    register: opts.register ?? (isMio ? 'casual' : 'polite'),
    friend: opts.friend ?? isMio,
    markers: opts.markers,
    casualMarkers: opts.casualMarkers ?? [],
    politeMarkers: opts.politeMarkers ?? [],
  } satisfies Omit<RuleCtx, 'text'>;
  const sum = session.summary();
  const learnerTurns = session.turns.filter((t) => t.speaker === 'learner');
  const independent = learnerTurns.filter((t) => !t.assisted);

  const corrections: Correction[] = [];
  const maybe: Correction[] = [];
  for (const turn of independent) {
    if (!turn.matched && !turn.line.written) continue;
    const text = turn.line.written;
    // a node can name another listener (a stranger met during a friend's hang-out): its line is judged as said to them
    const nodeRegister = turn.nodeId ? scenario.nodes[turn.nodeId]?.register : undefined;
    const ctx: RuleCtx = nodeRegister ? { ...ctxBase, text, register: nodeRegister, friend: false } : { ...ctxBase, text };
    const found = (RULES_BY_LANGUAGE[session.lang.id] ?? []).flatMap((r) => r(turn, ctx));
    // one correction per turn is enough to learn from; keep the most severe
    found.sort((a, b) => b.severity - a.severity);
    // a speech turn the recogniser was unsure of may just be mis-heard: its findings are "maybe" notes (§11.4)
    const conf = opts.speechConfidence?.[turn.id] ?? (turn as Turn & { confidence?: number }).confidence;
    const unsure = turn.mode === 'speech_ja' && conf !== undefined && !isReliableSpeech(conf, opts.speechPolicy);
    const seen = new Set<string>();
    for (const c of found) {
      const key = `${c.turnId}:${c.category}`;
      if (!seen.has(key)) {
        seen.add(key);
        (unsure ? maybe : corrections).push(c);
      }
    }
  }
  corrections.sort((a, b) => b.severity - a.severity || Number(!!a.soft) - Number(!!b.soft)); // a soft note never outranks a mistake
  const top = corrections.slice(0, 5);
  const mistakes = top.filter((c) => !c.soft);

  const goal = clamp((sum.goalDone / Math.max(1, sum.goalTotal)) * 100);
  const total = sum.independentTurns + sum.assistedTurns;
  const ratio = total ? sum.independentTurns / total : 0;
  const fluency = clamp(35 + 55 * ratio + Math.min(10, total) - 7 * sum.fallbacks - 2 * sum.hintsUsed, 10, 100);
  const penalty = mistakes.reduce((n, c) => n + c.severity * 8, 0) + sum.fallbacks * 6;
  const accuracy = sum.independentTurns ? clamp(100 - penalty, 20, 100) : null;

  const focusNext: Gloss[] = [];
  const top1 = mistakes[0];
  if (top1) {
    const label: Record<CorrectionCategory, Gloss> = {
      grammar: { en: 'Grammar: ', ar: 'القواعد: ' },
      vocabulary: { en: 'Vocabulary: ', ar: 'المفردات: ' },
      naturalness: { en: 'Sounding natural: ', ar: 'الطبيعية: ' },
    };
    focusNext.push({ en: label[top1.category].en + top1.explanation.en, ar: label[top1.category].ar + top1.explanation.ar });
  }
  if (total >= 2 && ratio < 0.5) {
    focusNext.push({
      en: 'Try answering one line without a suggestion or translation next time.',
      ar: 'تحدٍّ للمرة القادمة: إجابة سطر واحد دون اقتراح أو ترجمة.',
    });
  }
  if (goal < 100 && focusNext.length < 2) {
    const missing = scenario.steps.find((s) => !session.stepsDone.has(s.id));
    if (missing) focusNext.push({ en: `Finish the goal: ${missing.text.en.toLowerCase()}.`, ar: `الهدف الناقص: ${missing.text.ar}.` });
  }
  if (sum.fallbacks >= 2 && focusNext.length < 2) {
    focusNext.push({
      en: 'When you miss something, say もう一度お願いします. It is always polite.',
      ar: 'إذا فاتك شيء: もう一度お願いします. إنها دائمًا مهذبة.',
    });
  }
  if (!focusNext.length) {
    focusNext.push({
      en: 'Next, try a conversation at a new place to meet more vocabulary.',
      ar: 'الخطوة التالية: محادثة في مكان جديد، ومعها مفردات أكثر.',
    });
  }

  let praise: Gloss;
  if (goal === 100 && !mistakes.length && sum.independentTurns >= 2) {
    praise = { en: 'You finished every goal and your own sentences had no mistakes.', ar: 'أكملت جميع الأهداف وكانت جملك خالية من الأخطاء.' };
  } else if (goal === 100) {
    praise = { en: 'You finished every goal in this conversation.', ar: 'أكملت جميع أهداف هذه المحادثة.' };
  } else if (sum.independentTurns >= 1 && !mistakes.length) {
    praise = { en: 'The sentences you wrote yourself were correct.', ar: 'الجمل التي كتبتها بنفسك كانت صحيحة.' };
  } else if (total >= 1) {
    praise = { en: `You completed ${sum.goalDone} of ${sum.goalTotal} goals. Every conversation adds words you can reuse.`, ar: `أكملت ${sum.goalDone} من ${sum.goalTotal} أهداف. كل محادثة تضيف كلمات يمكنك إعادة استخدامها.` };
  } else {
    praise = { en: 'You showed up. Next time, say something and see what happens.', ar: 'لقد حضرت. وفي المرة القادمة: جملة واحدة، ولنرَ ما يحدث.' };
  }

  const seen = new Set<string>();
  const phrasesLearned: ResolvedLine[] = [];
  for (const t of learnerTurns.filter((x) => x.assisted && x.matched)) {
    if (!seen.has(t.line.written)) {
      seen.add(t.line.written);
      phrasesLearned.push(t.line);
    }
  }

  return {
    scores: { goal, fluency, accuracy },
    corrections: top,
    maybe,
    focusNext: focusNext.slice(0, 2),
    praise,
    phrasesLearned,
    stats: {
      independent: sum.independentTurns,
      assisted: sum.assistedTurns,
      fallbacks: sum.fallbacks,
      hints: sum.hintsUsed,
      goalDone: sum.goalDone,
      goalTotal: sum.goalTotal,
      durationSec: sum.durationSec,
    },
    source: 'rule',
  };
}

export { resolveLine, plainText, tokenize };
