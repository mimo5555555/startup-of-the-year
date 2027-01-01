// Dutch as a target language (Dutch step 1): Amsterdam's dictionary, slots and reactions, compared the Dutch way. A session learns
// Dutch with `new ConversationSession({ ..., language: NL })`, or every session does after `setTargetLanguage(NL)`.
import { AMSTERDAM_SCENARIOS, NL_LEXICON, NL_REACTIONS, NL_SLOTS, NL_WORDS, segmentWords } from '@lw/content';
import { captureDutchCountry, captureDutchDestination, captureDutchName, hasArabic, hasJapanese, nlContains, nlFoldWord, nlMatchForms, parseDutchNumbers } from '@lw/core';
import { BARE_NUMBER, townWords } from './known';
import type { GlobalIntent, TargetLanguage } from './matching';

/** The things a learner says anywhere in a conversation, in Dutch; keys are compared from the start of a word. */
export const NL_GLOBAL_INTENTS: GlobalIntent[] = [
  { id: 'slow', any: ['langzaam', 'langzamer', 'rustig'], priority: 9 },
  { id: 'repeat', any: ['nog een keer', 'nog eens', 'herhalen', 'wat zegt u', 'wat zei u', 'pardon'], priority: 8 },
  { id: 'dont_understand', any: ['begrijp het niet', 'begrijp ik niet', 'snap het niet', 'niet begrepen', 'versta het niet'], priority: 8 },
  { id: 'how_are_you', any: ['hoe gaat het', 'hoe gaat', 'alles goed'], priority: 5 },
  { id: 'thanks', any: ['dank u', 'dank je', 'bedankt', 'dankjewel', 'dankuwel'], priority: 5 },
  { id: 'goodbye', any: ['doei', 'tot ziens', 'dag dag', 'tot straks', 'tot later', 'fijne dag'], priority: 5 },
  { id: 'greet', any: ['hallo', 'hoi', 'goedemorgen', 'goedemiddag', 'goedenavond', 'goedendag', 'hey'], priority: 3 },
  { id: 'excuse', any: ['sorry', 'excuseer', 'neem me niet kwalijk'], priority: 2 },
];

/** every dictionary word in its folded form: a typed 「cafe」 or 「een」 is a Dutch word */
const KNOWN = new Set(NL_WORDS.map((e) => nlFoldWord(e.s)));
const fold = (text: string): string => nlMatchForms(text).folded;
const inAmsterdam = townWords({ scenarios: AMSTERDAM_SCENARIOS, slots: NL_SLOTS, globalIntents: NL_GLOBAL_INTENTS, known: (w) => KNOWN.has(w), fold });

/**
 * Is a line Dutch (to be answered) rather than English or Arabic (to be helped with)? Arabic or Japanese script never is; a bare number,
 * price or time always is; otherwise its words tell (known.ts: 「een koffie graag」 and 「tuurlijk」 are, 「a coffee please」 is not).
 */
export function isDutch(text: string): boolean {
  const t = text.normalize('NFKC').trim();
  if (!t || hasArabic(t) || hasJapanese(t)) return false;
  return BARE_NUMBER.test(t) || inAmsterdam(fold(t));
}

export const NL: TargetLanguage = {
  id: 'nl',
  locale: 'nl-NL',
  lexicon: NL_LEXICON,
  slots: NL_SLOTS,
  reactions: NL_REACTIONS,
  globalIntents: NL_GLOBAL_INTENTS,
  matchForms: nlMatchForms,
  keyUsable: (f) => f.loose.length >= 2 || /^\d$/.test(f.loose),
  contains: nlContains,
  parseNumbers: parseDutchNumbers,
  segment: (text) => segmentWords(text, NL_LEXICON),
  captureName: captureDutchName,
  captureCountry: captureDutchCountry,
  captureDestination: captureDutchDestination,
  isTarget: isDutch,
};
