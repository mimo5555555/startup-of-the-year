import { hasJapanese, hasKanji, normJa, toKatakana } from '@lw/core';
import { JP_PACK, LEXICON, REACTIONS, SLOTS, segmentFree, type IntentDef, type Lexicon, type Line, type SceneNode, type SlotOption, type Token } from '@lw/content';
import type { TownTalk } from './sayit';
import { speechNormalize, stripFillers, type NumberParser } from './speechNormalize';

// ---------------------------------------------------------------------------------------------------------------
// The target language: everything the engine needs to know about the language the learner is learning
// ---------------------------------------------------------------------------------------------------------------

/** The global moves a learner can make anywhere (ask to slow down, say thanks…), with the keys that call them. */
export interface GlobalIntent {
  /** 'understood': 「I understand」 gets the question once more */
  id: 'slow' | 'repeat' | 'dont_understand' | 'understood' | 'thanks' | 'excuse' | 'how_are_you' | 'greet' | 'goodbye';
  any: string[];
  /** words that say it only when nothing else is said: 「¿Cómo?」, 「Was?」 */
  alone?: string[];
  priority: number;
  /** it asks a price. Right after one was said it gets that once more: 「how much is it?」 at the till (`asksPrice` for everywhere else) */
  afterPrice?: boolean;
  /** of these: the bill is asked for, no price */
  bill?: boolean;
}

/**
 * What the character says to a global move, to a yes where more than a yes was asked (`go_ahead`: 「Anything else?」 「Yes.」 「Go ahead.」), when nothing was
 * understood (`fallback`), and when it ends there after too many misunderstandings (`give_up`).
 */
export type Reactions = Record<'greet' | 'thanks' | 'excuse' | 'how_are_you' | 'slow' | 'goodbye' | 'go_ahead' | 'fallback' | 'give_up', Line> &
  /** asked what something costs: {price}, {price} for {unit} (half a kilo), and 「Which one?」 when nothing was named; told that it is dear, 「No problem」.
   * A language without them has no such answer */
  Partial<Record<'price' | 'price_per' | 'which' | 'dear', Line>>;

/**
 * The language being learned (docs/ROADMAP.md, "other languages"). The engine reads text only through this: how free text is
 * normalised and searched for keywords, how it is split into words, how numbers are read, what a name sounds like, and its own tables
 * (the dictionary, the slots, the global moves and the character's reactions). Japanese is the default (`JA`); a session can be given
 * another (`SessionOptions.language`), and `setTargetLanguage` changes the default for the calls that take none.
 */
export interface TargetLanguage {
  /** 'ja', 'de' */
  id: string;
  /** BCP-47 for speech recognition and synthesis: 'ja-JP', 'de-DE' */
  locale: string;
  lexicon: Lexicon;
  slots: Record<string, SlotOption[]>;
  reactions: Reactions;
  /** the reactions that a friend has other words for than a stranger (「Tschüss!」, not 「Auf Wiedersehen!」) */
  friendly?: Partial<Reactions>;
  globalIntents: GlobalIntent[];
  /** the words of a plain yes, with the please and the thank-you that go with it (`plainYes`) */
  yes: readonly string[];
  /** the talk at a counter (a language without it has none of these moves) */
  counter?: {
    /** once a price was told: 「I'll take it」 (`takesIt`), and the word that asks for the next price (「And the omelette?」, `asksNext`) */
    take: readonly string[];
    and: readonly string[];
    /** 「That's a bit expensive」: nothing is bought, and nobody minds */
    dear: readonly string[];
    /** something else is named: 「not」 (it is not wanted), 「rather」 (it comes in place of the first), 「another」 (one more of the same) */
    not: readonly string[];
    rather: readonly string[];
    again: readonly string[];
    /** to take away or to have here: said to anybody who sells food, whether it is asked or not */
    here: readonly string[];
    /** 「That's all」, said with an order or after it. The first one means nothing else anywhere; `no` is the plain no */
    done: readonly string[];
    no: string;
  };
  /** a text normalised two ways for keyword search (§12.4) */
  matchForms(text: string): MatchForms;
  /** a normalised keyword is long enough to mean something (a one-kana key would match inside anything) */
  keyUsable(key: MatchForms): boolean;
  /** whether a normalised keyword occurs in a normalised text (Japanese: anywhere; a spaced language: at a word start) */
  contains(text: string, key: string): boolean;
  /** numerals in free text unified to digits, and the integers found */
  parseNumbers(text: string): { text: string; numbers: number[] };
  /** free text (what the learner typed or said) as dictionary tokens */
  segment(text: string): Token[];
  /** a spoken name ("I am Sam") and a country ("I am from Egypt"), as written */
  captureName(text: string): string | null;
  captureCountry(text: string): string | null;
  /** the country something is sent to ("To Iceland"), as written; a language without it hears only the listed ones */
  captureDestination?(text: string): string | null;
  /** whether typed text is in this language (else it is the learner's own, to be translated) */
  isTarget(text: string): boolean;
  /** how the learner's own English and Arabic are put into this language (sayit.ts); without it they are not. Japanese has its phrasebook (translator.ts) */
  say?: TownTalk;
}

let currentLanguage: TargetLanguage | null = null;
/** The default target language of the calls that are given none; `null` restores Japanese. */
export function setTargetLanguage(lang: TargetLanguage | null): void {
  currentLanguage = lang;
}
/** The default target language: Japanese unless `setTargetLanguage` said otherwise. */
export function targetLanguage(): TargetLanguage {
  return currentLanguage ?? JA;
}

let numberParser: NumberParser | null = null;
/** Replaces the pack's number reader (tests, or a pack whose language plugin is not the Japanese one); `null` restores `JP_PACK.lang.parseNumbers`. */
export function setNumberParser(fn: NumberParser | null): void {
  numberParser = fn;
  keyCache.clear(); // keys were normalised with the previous reader
}

/** Digits, kanji and kana numerals in free text: the unified text and the integers found (D26). */
export function parseNumbersIn(text: string): { text: string; numbers: number[] } {
  return (numberParser ?? JP_PACK.lang.parseNumbers)(text);
}

/** A text normalised two ways; a keyword matches in either (§12.4). */
export interface MatchForms {
  /** long-vowel marks dropped: 「kohi」 is コーヒー typed the way beginners type it */
  loose: string;
  /** long-vowel marks lengthen the vowel and づ/ず, ぢ/じ, を/お fold: ありがとー is ありがとう */
  folded: string;
}

/**
 * Normalise for matching (§12.4): numbers are unified (450円, 四百五十円 and よんひゃくごじゅうえん become one token); dictionary
 * words written with kanji are replaced by their reading, so 辛い and からい (or 水 and みず) match the same keyword; then fillers
 * (えーと), script and punctuation are flattened.
 */
function jaMatchForms(text: string): MatchForms {
  const tokens = segmentFree(parseNumbersIn(text.normalize('NFKC')).text, LEXICON);
  const read = tokens.map((t) => (!t.raw && !t.punct && t.r ? t.r : t.s)).join('');
  return { loose: normJa(stripFillers(read)), folded: normJa(speechNormalize(read)) };
}

/** Normalise free text for keyword search in the target language (Japanese by default). */
export function matchForms(text: string, lang: TargetLanguage = targetLanguage()): MatchForms {
  return lang.matchForms(text);
}

/** The one normal form other modules compare with (the copy rule, duplicate turns, `TurnFacts.norm`): the folded one. */
export const normMatch = (text: string, lang: TargetLanguage = targetLanguage()): string => lang.matchForms(text).folded;

/** Normalised keywords, per language; a key too short to mean anything is null. */
const keyCache = new Map<string, MatchForms | null>();
function nk(k: string, lang: TargetLanguage): MatchForms | null {
  const id = `${lang.id}\u0000${k}`;
  let v = keyCache.get(id);
  if (v === undefined) {
    const f = lang.matchForms(k);
    v = lang.keyUsable(f) ? f : null;
    keyCache.set(id, v);
  }
  return v;
}

const hasWord = (text: string, word: string): boolean => ` ${text} `.includes(` ${word} `);

/** The text is made of these phrases and of nothing else. */
function madeOf(text: string, phrases: readonly string[], lang: TargetLanguage): boolean {
  const norm = lang.matchForms(text);
  // (Japanese has no spaces between its words)
  const end = lang.id === 'ja' ? '' : ' ';
  return (['loose', 'folded'] as const).some((form) => {
    if (!norm[form]) return false;
    // the longest first: 「ja danke」 is a yes, 「danke」 alone is none
    const keys = phrases.map((k) => nk(k, lang)?.[form]).filter((k): k is string => !!k).sort((a, b) => b.length - a.length);
    let rest = norm[form] + end;
    while (rest) {
      const key = keys.find((k) => rest.startsWith(k + end));
      if (!key) return false;
      rest = rest.slice(key.length + end.length);
    }
    return true;
  });
}

/** A yes and nothing more: 「Sí, por favor」, 「Ja, graag」, 「はい、お願いします」. */
export const plainYes = (text: string, lang: TargetLanguage = targetLanguage()): boolean => madeOf(text, lang.yes, lang);

/** 「Good, I'll take it」 and nothing more, once a price was told; a plain yes says as much. */
export const takesIt = (text: string, lang: TargetLanguage = targetLanguage()): boolean => madeOf(text, [...lang.yes, ...(lang.counter?.take ?? [])], lang);

/** 「And the omelette?」, once a price was told. With a please or a yes in it, it is an order. */
export function asksNext(text: string, lang: TargetLanguage = targetLanguage()): boolean {
  const norm = lang.matchForms(text);
  const first = norm.loose.split(' ')[0];
  // (a word of one letter, which no keyword may be)
  return !!lang.counter?.and.some((w) => lang.matchForms(w).loose === first) && !lang.yes.some((k) => keyHit(norm, `${k}$`, lang));
}

/** whether one of these words or phrases is in the text */
export const says = (text: string, keys: readonly string[], lang: TargetLanguage = targetLanguage()): boolean => {
  const norm = lang.matchForms(text);
  return keys.some((k) => keyHit(norm, k, lang));
};

/** 「A juice, that's all.」 without the words that say so; null when none of `keys` is in it. */
export function withoutWords(text: string, keys: readonly string[], lang: TargetLanguage = targetLanguage()): string | null {
  const found = keys.filter((k) => says(text, [k], lang));
  if (!found.length) return null;
  const words = found.map((k) => lang.matchForms(k.replace(/\$$/, '')).folded).sort((a, b) => b.length - a.length);
  const left = (clause: string): string => words.reduce((t, k) => t.split(` ${k} `).join(' '), ` ${lang.matchForms(clause).folded} `);
  return text
    .split(/[,;.!?]+(?:\s+|$)/)
    .map((clause) => (says(clause, found, lang) ? left(clause) : clause).trim())
    .filter(Boolean)
    .join(', ');
}

/** The text without its yes and its please: what is left of 「A headache, please」 is no yes. */
export function withoutYes(text: string, lang: TargetLanguage = targetLanguage()): string {
  const keys = lang.yes.map((k) => lang.matchForms(k).folded).filter(Boolean).sort((a, b) => b.length - a.length);
  return keys.reduce((t, k) => t.split(` ${k} `).join(' '), ` ${lang.matchForms(text).folded} `).trim();
}

/**
 * How much of the text a keyword covers (its length), 0 when it is not in the text. A spaced language finds a key at the start of a
 * word; a key written with a `$` at its end has to end the word too: 「groß$」 is not in 「Größe」, 「ja$」 is not in 「Jacke」.
 */
function keyHit(norm: MatchForms, k: string, lang: TargetLanguage): number {
  if (k.endsWith('$')) {
    const w = nk(k.slice(0, -1), lang);
    if (!w) return 0;
    if (hasWord(norm.loose, w.loose)) return w.loose.length;
    return w.folded && hasWord(norm.folded, w.folded) ? w.folded.length : 0;
  }
  const key = nk(k, lang);
  // one Latin letter (the sizes S, M and L) counts only as a word of its own
  if (!key) return /^[a-z]$/i.test(k) && norm.loose.split(' ').includes(k.toLowerCase()) ? 1 : 0;
  if (lang.contains(norm.loose, key.loose)) return key.loose.length;
  return key.folded && lang.contains(norm.folded, key.folded) ? key.folded.length : 0;
}

/** the text without some phrases of whole words (`SlotOption.not`) */
function without(norm: MatchForms, phrases: string[], lang: TargetLanguage): MatchForms {
  const cut = (text: string, phrase: string): string => (phrase ? ` ${text} `.replaceAll(` ${phrase} `, ' ').trim() : text);
  return phrases.reduce((t, p) => {
    const k = nk(p, lang);
    return k ? { ...t, loose: cut(t.loose, k.loose), folded: cut(t.folded, k.folded) } : t;
  }, norm);
}

export function findSlotJa(slot: string, norm: MatchForms, allowed?: string[], lang: TargetLanguage = targetLanguage()): { opt: SlotOption; len: number } | null {
  let best: { opt: SlotOption; len: number } | null = null;
  for (const opt of lang.slots[slot] ?? []) {
    if (allowed && !allowed.includes(opt.id)) continue;
    const text = opt.not ? without(norm, opt.not, lang) : norm;
    for (const k of opt.keys.ja) {
      const len = keyHit(text, k, lang);
      if (len && (!best || len > best.len)) best = { opt, len };
    }
  }
  return best;
}

export interface IntentHit {
  intent: IntentDef;
  score: number;
  option?: SlotOption;
  /** `IntentDef.alsoSlots` that the same utterance filled; they never block a turn */
  also?: Array<{ slot: string; option: SlotOption }>;
  rawCountry?: string;
  rawName?: string;
  /** the first number in the utterance (`say_total`, `haggle`), however it was written */
  number?: number;
  /** every number in the utterance, in order (`say_total`: 「三万円と三万円で六万円です」 says the total as its last number) */
  numbers?: number[];
}

const GREETING_PREFIX = /^(?:はじめまして|こんにちは|こんばんは|おはようございます|おはよう|どうも)[、。!！\s]*/;

/** Pull a spoken name out of "わたしは〇〇です" style sentences. */
export function captureName(text: string): string | null {
  let t = text.normalize('NFKC').trim();
  t = t.replace(GREETING_PREFIX, '').replace(GREETING_PREFIX, '');
  // 「はい、サムです。」 answers 「お名前は？」: the name is サム
  t = t.replace(/^(?:はい|ええ)[、,\s]+/, '');
  const m =
    /(?:わたし|私|わたくし|ぼく|僕|おれ|俺)(?:の名前)?は\s*(.+?)\s*(?:です|と申します|といいます|と言います|だ)/.exec(t) ??
    /^\s*(.+?)\s*(?:です|と申します|といいます|と言います)[。.!！]*$/.exec(t);
  if (!m) return null;
  const name = m[1].replace(/^[、。\s]+|[、。\s]+$/g, '').replace(/さん$/, '');
  if (!name || name.length > 20 || /^(わたし|私|ぼく|僕|おれ|俺|はい|いいえ)$/.test(name)) return null;
  return name;
}

/** Pull a country out of "〇〇から来ました" when it is not in the slot list. */
export function captureCountry(text: string): string | null {
  const t = text.normalize('NFKC').trim().replace(GREETING_PREFIX, '');
  const m = /^(?:わたし|私|ぼく|僕)?(?:は)?\s*([^\s、。]{1,14}?)\s*(?:から|の出身|出身|です)/.exec(t);
  if (!m) return null;
  const v = m[1];
  if (!v || /^(わたし|私|ぼく|僕|どこ|なに|何)$/.test(v)) return null;
  return v;
}

/**
 * Whether the numbers of a line say this price (2.5): as one number (「2,50」, 「dos cincuenta」), or as the whole part and the cents after it
 * (「twee vijftig」, 「1 con 10」, 「un euro y diez céntimos」, which is read as 1 and 0.1).
 */
export function saysAmount(numbers: readonly number[], amount: number): boolean {
  const cents = Math.round(amount * 100);
  return numbers.some((n, i) => {
    if (Math.round(n * 100) === cents) return true;
    const after = numbers[i + 1];
    if (after === undefined || !Number.isInteger(n) || after >= 100) return false;
    return Math.round(n * 100 + (Number.isInteger(after) ? after : after < 1 ? after * 100 : NaN)) === cents;
  });
}

function evalIntent(it: IntentDef, norm: MatchForms, raw: string, lang: TargetLanguage): IntentHit | null {
  if (it.none?.some((k) => keyHit(norm, k, lang))) return null;
  let score = 0;
  let matchedSomething = false;

  if (it.all) {
    for (const group of it.all) {
      const hits = group.map((k) => keyHit(norm, k, lang)).filter(Boolean);
      if (!hits.length) return null;
      score += 10 + Math.max(...hits);
      matchedSomething = true;
    }
  }
  if (it.any) {
    const hits = it.any.map((k) => keyHit(norm, k, lang)).filter(Boolean);
    if (!hits.length) return null;
    score += 5 + Math.max(...hits);
    matchedSomething = true;
  }
  if (it.plainYes) {
    if (!plainYes(raw, lang)) return null;
    score += 5 + norm.loose.length;
    matchedSomething = true;
  }
  if (it.amount !== undefined) {
    const { numbers } = lang.parseNumbers(raw.normalize('NFKC'));
    if (!numbers.length || (it.amount !== 'other' && !saysAmount(numbers, it.amount))) return null;
    score += it.amount === 'other' ? 12 : 16;
    matchedSomething = true;
  }
  let option: SlotOption | undefined;
  let rawCountry: string | undefined;
  if (it.slot) {
    const f = findSlotJa(it.slot, norm, it.slotOptions, lang);
    if (f) {
      option = f.opt;
      score += 8 + f.len;
      matchedSomething = true;
    } else if (it.capture === 'country' || it.capture === 'destination') {
      // a bare word can be a country, but never one that asks to repeat or slow down, nor 「Perfect.」
      const c = it.capture === 'country' ? lang.captureCountry(raw) : matchGlobal(raw, lang) || plainYes(raw, lang) ? null : (lang.captureDestination?.(raw) ?? null);
      if (c) rawCountry = c;
      else if (it.slotRequired) return null;
    } else if (it.slotRequired) {
      return null;
    }
  }
  let rawName: string | undefined;
  if (it.capture === 'name') {
    const n = lang.captureName(raw);
    if (n) rawName = n;
    else if (it.captureRequired) return null;
    // the name alone is the answer (「In whose name?」 「Sam.」), but never a thank-you, 「again, please」 or 「Understood.」
    if (it.captureRequired && !matchedSomething) {
      if (matchGlobal(raw, lang) || plainYes(raw, lang)) return null;
      matchedSomething = true;
    }
  }
  if (!matchedSomething && !rawCountry) return null;
  score += it.boost ?? 0;
  const hit: IntentHit = { intent: it, score, option, rawCountry, rawName };
  if (it.alsoSlots) {
    const also: NonNullable<IntentHit['also']> = [];
    for (const slot of it.alsoSlots) {
      const f = findSlotJa(slot, norm, undefined, lang);
      if (f) also.push({ slot, option: f.opt });
    }
    if (also.length) hit.also = also;
  }
  return hit;
}

/** the text is this phrase and nothing else */
const isOnly = (norm: MatchForms, k: string, lang: TargetLanguage): boolean => nk(k, lang)?.loose === norm.loose;

/** the global moves that ask for help with what was just said */
const HELP: ReadonlySet<GlobalIntent['id']> = new Set(['slow', 'repeat', 'dont_understand']);

/** the text without these phrases, each with the rest of the word it ends in (「langsam」 in 「langsamer」) */
function cutOut(norm: MatchForms, phrases: string[], lang: TargetLanguage): MatchForms {
  const keys = phrases.map((p) => nk(p, lang)).filter((k): k is MatchForms => !!k);
  const cut = (form: 'loose' | 'folded'): string =>
    keys
      .map((k) => k[form])
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .reduce((t, k) => (lang.id === 'ja' ? t.replaceAll(k, '') : ` ${t} `.replaceAll(new RegExp(` ${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\S*(?= )`, 'g'), '').trim()), norm[form]);
  return { loose: cut('loose'), folded: cut('folded') };
}

/**
 * What of a line can be an answer. 「No entiendo」, 「Noch einmal, bitte」 and 「もう一度お願いします」 ask for help, and the no or the please in them answers
 * nothing; what else is said may (「No entiendo. Un café, por favor」). Null when nothing is left. A conversation that listens for such a line itself
 * (「otra vez」, to somebody who shows the way) hears it whole.
 */
function answerIn(node: SceneNode, norm: MatchForms, lang: TargetLanguage): MatchForms | null {
  const moves = lang.globalIntents.filter((g) => HELP.has(g.id) && !g.afterPrice);
  const asked = moves.flatMap((g) => [...g.any.filter((k) => keyHit(norm, k, lang)), ...(g.alone ?? []).filter((k) => isOnly(norm, k, lang))]);
  if (!asked.length) return norm;
  // (「despacio」 answers 「How is your dream coming along?」; 「más despacio, por favor」 does not)
  const phrase = asked.reduce((a, b) => (b.length > a.length ? b : a));
  if (node.intents.some((it) => [...(it.any ?? []), ...(it.all ?? []).flat()].some((k) => keyHit(lang.matchForms(k), phrase, lang)))) return norm;
  const excuses = lang.globalIntents.filter((g) => g.id === 'excuse').flatMap((g) => g.any);
  const rest = cutOut(norm, [...asked, ...excuses, ...lang.yes], lang);
  return rest.loose ? rest : null;
}

/** Nothing is said but that help is needed: 「No entiendo」, 「Más despacio, por favor」. */
export const onlyAsksForHelp = (node: SceneNode, text: string, lang: TargetLanguage = targetLanguage()): boolean => {
  const norm = lang.matchForms(text);
  return !!norm.loose && !answerIn(node, norm, lang);
};

export function matchNodeIntent(node: SceneNode, text: string, lang: TargetLanguage = targetLanguage()): IntentHit | null {
  const said = lang.matchForms(text);
  const norm = said.loose ? answerIn(node, said, lang) : null;
  if (!norm) return null;
  let best: IntentHit | null = null;
  for (const it of node.intents) {
    const hit = evalIntent(it, norm, text, lang);
    if (hit && (!best || hit.score > best.score)) best = hit;
  }
  if (best) {
    const { numbers } = lang.parseNumbers(text.normalize('NFKC'));
    if (numbers[0] !== undefined) {
      best.number = numbers[0];
      best.numbers = numbers;
    }
  }
  return best;
}

export const GLOBAL_INTENTS: GlobalIntent[] = [
  { id: 'slow', any: ['ゆっくり', 'ゆっくりお願いします', 'ゆっくり話して', 'ゆっくり話してください', 'ゆっくり言って', 'ゆっくり言ってください', 'もう少しゆっくり'], priority: 9 },
  {
    id: 'repeat',
    any: ['もういちど', 'もう一度', 'もう一度言って', 'もう一度言ってください', 'くりかえ', 'くりかえして', 'くりかえしてください', 'もういっかい', 'もう一回言って', 'もう一回言ってください', 'もうすこし'],
    alone: ['何？', 'なに？', '何ですか', 'なんですか'],
    priority: 8,
  },
  { id: 'repeat', any: ['いくら', 'なんえん', '何円'], priority: 7, afterPrice: true },
  { id: 'dont_understand', any: ['わかりません', 'わかりませんでした', 'わからない', 'わからないです', 'わかんない', 'わからなかった', 'わからなかったです'], priority: 8 },
  { id: 'how_are_you', any: ['おげんき', 'げんきですか'], priority: 5 },
  { id: 'thanks', any: ['ありがとう'], priority: 5 },
  { id: 'goodbye', any: ['さようなら', 'じゃあね', 'またね', 'ばいばい'], priority: 5 },
  { id: 'greet', any: ['こんにちは', 'こんばんは', 'おはよう'], priority: 3 },
  { id: 'excuse', any: ['すみません', 'すいません', 'ごめん', 'ごめんなさい'], priority: 2 },
];

export function matchGlobal(text: string, lang: TargetLanguage = targetLanguage(), priced = false): GlobalIntent | null {
  const norm = lang.matchForms(text);
  let best: GlobalIntent | null = null;
  for (const g of lang.globalIntents) {
    if (g.afterPrice && !priced) continue;
    const said = g.any.some((k) => keyHit(norm, k, lang)) || (g.alone ?? []).some((k) => isOnly(norm, k, lang));
    if (said && (!best || g.priority > best.priority)) best = g;
  }
  return best;
}

/** 「¿Cuánto cuesta…?」, 「How much is it?」 */
export function asksPrice(text: string, lang: TargetLanguage = targetLanguage()): boolean {
  const norm = lang.matchForms(text);
  return lang.globalIntents.some((g) => g.afterPrice && !g.bill && g.any.some((k) => keyHit(norm, k, lang)));
}

/** A move that listens for the question itself: 「¿Cuánto es?」 at 「Anything else?」 leads to the till, the price of a ride to the list of them. */
export function answersPrice(it: IntentDef, text: string, lang: TargetLanguage = targetLanguage()): boolean {
  const norm = lang.matchForms(text);
  return [...(it.any ?? []), ...(it.all ?? []).flat()].some((k) => keyHit(norm, k, lang) && asksPrice(k, lang));
}

/** The text without the words that named these options (in German and Dutch with their endings): 「for five people」 is no 「at five」 as well. */
export function withoutNamed(text: string, named: Iterable<SlotOption>, lang: TargetLanguage = targetLanguage()): string {
  let left = ` ${lang.matchForms(text).folded} `;
  for (const option of named) {
    const keys = option.keys.ja.map((k) => nk(k.replace(/\$$/, ''), lang)?.folded ?? '').filter((k) => k && left.includes(` ${k}`));
    const key = keys.sort((a, b) => b.length - a.length)[0];
    if (!key) continue;
    const from = left.indexOf(` ${key}`);
    left = `${left.slice(0, from)}${left.slice(left.indexOf(' ', from + key.length + 1))}`;
  }
  return left.trim();
}

/** What a text names of these kinds: 「¿Cuánto cuesta medio kilo de fresas?」 is half a kilo, and strawberries. */
export function namedIn(text: string, kinds: Iterable<string>, lang: TargetLanguage = targetLanguage()): Record<string, string> {
  const norm = lang.matchForms(text);
  const found = [...kinds].flatMap((slot) => {
    const f = findSlotJa(slot, norm, undefined, lang);
    return f ? [[slot, f.opt.id] as const] : [];
  });
  return Object.fromEntries(found);
}

export { toKatakana };

/** Only digits (any width, with separators), optionally with ¥ in front or 円 / えん behind: a price or a quantity said as a number (§6.2). */
export const JA_NUMERIC = /^[¥￥]?\s*[0-9０-９][0-9０-９,，]*\s*(?:円|えん)?$/;

/** Written without spaces, 「いい」 (good) is in 「いいえ」 (no) and 「うん」 (yes) in 「ううん」 (no): a keyword is not looked for in there. */
const JA_NO = ['いいえ', 'ううん'];

/** Japanese, the first target language: everything above, read through the dictionary and folded as kana (§12.4). */
export const JA: TargetLanguage = {
  id: 'ja',
  locale: 'ja-JP',
  lexicon: LEXICON,
  slots: SLOTS,
  reactions: REACTIONS,
  globalIntents: GLOBAL_INTENTS,
  yes: ['はい', 'ええ', 'うん', 'お願いします', 'ぜひ', 'もちろん', 'いいですね', 'いいね', 'いいよ', 'はい、ありがとう', 'はい、ありがとうございます'],
  matchForms: jaMatchForms,
  keyUsable: (f) => f.loose.length >= 2 || (f.loose.length === 1 && hasKanji(f.loose)),
  contains: (text, key) => (JA_NO.some((w) => key.includes(w)) ? text : JA_NO.reduce((s, w) => s.replaceAll(w, ' '), text)).includes(key),
  parseNumbers: (text) => parseNumbersIn(text),
  segment: (text) => segmentFree(text, LEXICON),
  captureName,
  captureCountry,
  isTarget: (text) => hasJapanese(text) || JA_NUMERIC.test(text),
};
