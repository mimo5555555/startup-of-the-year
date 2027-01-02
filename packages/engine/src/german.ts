// German as a target language (German step 1): Berlin's dictionary, slots and reactions, compared the German way. A session
// learns German with `new ConversationSession({ ..., language: DE })`, or every session does after `setTargetLanguage(DE)`.
import { BERLIN_CHARACTERS, BERLIN_PACK, BERLIN_SCENARIOS, DE_FRIENDLY, DE_LEXICON, DE_REACTIONS, DE_SLOTS, DE_SPEECH, DE_WORDS, segmentWords } from '@lw/content';
import { captureGermanCountry, captureGermanDestination, captureGermanName, deContains, deFoldWord, deMatchForms, hasArabic, hasGermanLetters, hasJapanese, parseGermanNumbers } from '@lw/core';
import { BARE_NUMBER, politeIn, townWords } from './known';
import type { GlobalIntent, TargetLanguage } from './matching';

/** The things a learner says anywhere in a conversation, in German; keys are compared from the start of a word. */
export const DE_GLOBAL_INTENTS: GlobalIntent[] = [
  {
    id: 'slow',
    any: [
      ...['langsam', 'langsamer', 'etwas langsamer', 'können Sie langsamer sprechen', 'können Sie bitte langsamer sprechen', 'können Sie etwas langsamer sprechen', 'kannst du langsamer sprechen'],
      ...['kannst du bitte langsamer sprechen', 'kannst du etwas langsamer sprechen', 'sprechen Sie bitte langsamer', 'sprich bitte langsamer'],
    ],
    priority: 9,
  },
  {
    id: 'repeat',
    any: [
      ...['noch einmal', 'nochmal', 'noch mal', 'wiederholen', 'können Sie das wiederholen', 'können Sie das bitte wiederholen', 'kannst du das wiederholen', 'kannst du das bitte wiederholen'],
      ...['können Sie das noch einmal sagen', 'kannst du das noch einmal sagen', 'können Sie das bitte noch einmal sagen', 'kannst du das bitte noch einmal sagen', 'wie bitte', 'was haben Sie gesagt', 'was hast du gesagt'],
    ],
    alone: ['Was?', 'Hä?'],
    priority: 8,
  },
  { id: 'repeat', any: ['wie viel', 'wieviel', 'wie teuer', 'was kost', 'was macht', 'der preis'], priority: 7, afterPrice: true },
  { id: 'repeat', any: ['rechnung$', 'zahlen$', 'bezahlen$'], priority: 7, afterPrice: true, bill: true },
  {
    id: 'dont_understand',
    any: [
      ...['verstehe nicht', 'versteh nicht', 'verstehe das nicht', 'verstehe es nicht', 'verstehe Sie nicht', 'verstehe dich nicht', 'verstehe ich nicht', 'verstehe ich leider nicht', 'verstehe leider nicht'],
      ...['nicht verstanden', 'habe nicht verstanden', 'habe das nicht verstanden', 'habe es nicht verstanden', 'habe Sie nicht verstanden', 'habe dich nicht verstanden', 'nichts verstanden', 'verstehe nichts', 'verstehe gar nichts', 'verstehe kein Wort'],
    ],
    priority: 8,
  },
  { id: 'understood', any: [], alone: ['ich verstehe', 'verstehe', 'ich verstehe das', 'ah, ich verstehe', 'ich habe verstanden', 'ach so'], priority: 1 },
  { id: 'how_are_you', any: ['wie geht', 'wie gehts'], priority: 5 },
  { id: 'thanks', any: ['danke', 'vielen dank'], priority: 5 },
  { id: 'goodbye', any: ['tschuss', 'auf wiedersehen', 'wiedersehen', 'bis bald', 'bis dann', 'bis morgen', 'bis spater', 'ciao'], priority: 5 },
  { id: 'greet', any: ['hallo', 'guten tag', 'guten morgen', 'guten abend', 'moin', 'servus'], priority: 3 },
  { id: 'excuse', any: ['entschuldigung', 'entschuldigen sie', 'verzeihung'], priority: 2 },
];

/** A plain yes in German, with the please and the thank-you that go with it: the answer to an offer. */
export const DE_YES = ['ja', 'jawohl', 'klar', 'na klar', 'gern', 'gerne', 'sehr gern', 'sehr gerne', 'bitte', 'bitte schön', 'natürlich', 'okay', 'ok', 'in Ordnung', 'alles klar', 'gut', 'super', 'prima', 'genau', 'gute Idee', 'auf jeden Fall', 'warum nicht', 'kein Problem', 'sehr gut', 'perfekt', 'einverstanden', 'stimmt', 'richtig', 'verstanden', 'passt', 'ja, eine', 'ja, einen', 'ja, eins', 'ja, danke', 'ja, vielen Dank'];

/** every dictionary word in its folded form: a typed 「brotchen」 or 「broetchen」 is a German word */
const KNOWN = new Set(DE_WORDS.map((e) => deFoldWord(e.s)));
const fold = (text: string): string => deMatchForms(text).folded;
const inBerlin = townWords({ scenarios: BERLIN_SCENARIOS, slots: DE_SLOTS, globalIntents: DE_GLOBAL_INTENTS, yes: DE_YES, known: (w) => KNOWN.has(w), fold });

/**
 * Is a line German (to be answered) rather than English or Arabic (to be helped with)? Arabic or Japanese script never is; ä/ö/ü/ß or a bare
 * number, price or time always is; otherwise its words tell (known.ts: 「Kaffee, bitte」 and 「verstanden」 are, 「a coffee please」 is not).
 */
export function isGerman(text: string): boolean {
  const t = text.normalize('NFKC').trim();
  if (!t || hasArabic(t) || hasJapanese(t)) return false;
  // (without its dots 「nö」 looks like the English 「no」, and that is what a beginner types)
  if (/^no\b[\s.,!]*$/i.test(t)) return false;
  return hasGermanLetters(t) || BARE_NUMBER.test(t) || inBerlin(fold(t));
}

export const DE: TargetLanguage = {
  id: 'de',
  locale: 'de-DE',
  lexicon: DE_LEXICON,
  slots: DE_SLOTS,
  reactions: DE_REACTIONS,
  friendly: DE_FRIENDLY,
  globalIntents: DE_GLOBAL_INTENTS,
  yes: DE_YES,
  counter: {
    take: ['das nehme ich', 'den nehme ich', 'die nehme ich', 'dann nehme ich das', 'dann nehme ich den', 'dann nehme ich die', 'dann nehme ich eins', 'dann nehme ich einen', 'dann nehme ich eine', 'ich nehme das', 'ich nehme den', 'ich nehme die', 'ich nehme es', 'ich nehme ihn', 'ich nehme sie', 'ich nehme eins', 'ich nehme einen', 'ich nehme eine', 'eins, bitte', 'einen, bitte', 'eine, bitte'],
    and: ['und'],
    dear: ['teuer$', 'teure$', 'viel geld'],
    not: ['nicht$', 'kein', 'nein$', 'ohne'],
    rather: ['lieber', 'doch$', 'statt', 'anstatt', 'eigentlich'],
    again: ['noch ein', 'noch zwei'],
    here: ['mitnehmen', 'to go', 'für hier', 'hier essen', 'hier trinken'],
    done: ['das wars', 'das war es', 'das war alles', 'das ist alles', 'das wäre alles', 'sonst nichts', 'nichts mehr', 'mehr nicht', 'weiter nichts', 'nichts weiter'],
    no: 'nein',
  },
  matchForms: deMatchForms,
  keyUsable: (f) => f.loose.length >= 2 || /^\d$/.test(f.loose),
  contains: deContains,
  parseNumbers: parseGermanNumbers,
  segment: (text) => segmentWords(text, DE_LEXICON),
  captureName: captureGermanName,
  captureCountry: captureGermanCountry,
  captureDestination: captureGermanDestination,
  isTarget: isGerman,
  say: { speech: DE_SPEECH, scenarios: BERLIN_SCENARIOS, polite: politeIn(BERLIN_PACK), words: DE_WORDS, people: BERLIN_CHARACTERS },
};
