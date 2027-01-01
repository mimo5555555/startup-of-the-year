// Is a typed (or heard) line in the town's language? In Latin script only the words can tell. The dictionary has the words the characters say; a
// learner knows others, and the conversations listen for many of them: 「exacto」, 「estupendo」, 「tuurlijk」, 「verstanden」, 「20:00」. With the
// dictionary alone a good answer like that was taken for English and got a translation panel instead of a reply.
import type { Scenario, SlotOption } from '@lw/content';
import type { GlobalIntent } from './matching';

/** A bare number, price or time is anybody's language: 「2,50 €」, 「8」, 「20:30」, 「17.30h」. */
export const BARE_NUMBER = /^\s*€?\s*\d+(?:[\s.,:]\d{1,2})?\s*(?:€|euros?|cents?|c[eé]ntimos?|centimes?|h)?\s*$/i;

interface Heard {
  /** keys that are whole words, and keys that are the beginning of one (「ocupad」) */
  lines: Set<string>;
  begins: Set<string>;
  /** the words of both that are long enough to mean something, and that no English sentence of the town has */
  words: Set<string>;
  stems: Set<string>;
  /** every word of the town's English sentences */
  english: Set<string>;
}

/** the shortest word that says something about the language, and the shortest beginning of one */
const WORD = 4;
const STEM = 5;

export interface TownWords {
  scenarios: readonly Scenario[];
  slots: Record<string, SlotOption[]>;
  globalIntents: readonly GlobalIntent[];
  /** the words of a plain yes */
  yes: readonly string[];
  /** the dictionary's own test */
  known: (word: string) => boolean;
  /** how the language compares a text: lower case, without its accents, one space between words */
  fold: (text: string) => string;
  /** the town writes in other letters, and this is how it looks in Latin ones: a little word that English has too (「do」, 「on」, 「my」) says nothing */
  latin?: boolean;
}

function listen({ scenarios, slots, globalIntents, yes, fold }: TownWords): Heard {
  const english = new Set<string>();
  const keys = new Set<string>([...globalIntents.flatMap((g) => g.any), ...yes]);
  for (const options of Object.values(slots)) for (const o of options) o.keys.ja.forEach((k) => keys.add(k));
  for (const sc of scenarios)
    for (const node of Object.values(sc.nodes)) {
      for (const it of node.intents) [...(it.any ?? []), ...(it.all ?? []).flat()].forEach((k) => keys.add(k));
      for (const text of [...node.say.map((v) => v.line.en), ...(node.suggestions ?? []).map((s) => s.en)]) fold(text).split(' ').forEach((w) => english.add(w));
    }
  const out: Heard = { lines: new Set(), begins: new Set(), words: new Set(), stems: new Set(), english };
  for (const key of keys) {
    // (a topic of small talk is no word)
    if (key.startsWith('#')) continue;
    const whole = key.endsWith('$');
    const text = fold(whole ? key.slice(0, -1) : key);
    if (!text) continue;
    (whole ? out.lines : out.begins).add(text);
    const words = text.split(' ');
    words.forEach((w, i) => {
      if (/^\d/.test(w) || english.has(w)) return;
      if (!whole && i === words.length - 1 && w.length >= STEM) out.stems.add(w);
      else if (w.length >= WORD) out.words.add(w);
    });
  }
  return out;
}

/** whether a text is one of these, or begins with one that is long enough and ends with the same word */
function beginsWith(text: string, beginnings: ReadonlySet<string>): boolean {
  if (beginnings.has(text)) return true;
  for (let n = STEM; n < text.length; n++) if (beginnings.has(text.slice(0, n)) && !text.slice(n).includes(' ')) return true;
  return false;
}

/**
 * Whether a folded line is the town's language: it is an answer a conversation listens for, as it stands; or at least half of its words are words of
 * the dictionary or of such answers (「un café, por favor」 is, 「a coffee please」 is not).
 */
export function townWords(town: TownWords): (folded: string) => boolean {
  let heard: Heard | null = null;
  return (folded) => {
    // built with the first line: most sessions of the game never type one
    const h = (heard ??= listen(town));
    // (「yes」, read as Russian, is the letter of a size; the letters themselves, S, M and L, are an answer)
    const english = (w: string): boolean => town.latin === true && w.length > 1 && w.length < WORD && h.english.has(w);
    if (!english(folded) && (h.lines.has(folded) || beginsWith(folded, h.begins))) return true;
    const words = folded.split(' ').filter((w) => w && !/^\d/.test(w));
    const known = words.filter((w) => (town.known(w) && !english(w)) || h.words.has(w) || beginsWith(w, h.stems)).length;
    return known > 0 && known * 2 >= words.length;
  };
}

/** Which conversations of a town are with strangers: those its pack does not call casual. */
export function politeIn(pack: { scenarioMeta: ReadonlyArray<{ id: string; register: string }> }): (scenarioId: string) => boolean {
  const casual = new Set(pack.scenarioMeta.filter((m) => m.register === 'casual').map((m) => m.id));
  return (id) => !casual.has(id);
}
