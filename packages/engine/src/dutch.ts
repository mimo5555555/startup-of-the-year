// Dutch as a target language (Dutch step 1): Amsterdam's dictionary, slots and reactions, compared the Dutch way. A session learns
// Dutch with `new ConversationSession({ ..., language: NL })`, or every session does after `setTargetLanguage(NL)`.
import { AMSTERDAM_CHARACTERS, AMSTERDAM_PACK, AMSTERDAM_SCENARIOS, NL_FRIENDLY, NL_LEXICON, NL_REACTIONS, NL_SLOTS, NL_SPEECH, NL_WORDS, segmentWords } from '@lw/content';
import { captureDutchCountry, captureDutchDestination, captureDutchName, hasArabic, hasJapanese, nlContains, nlFoldWord, nlMatchForms, parseDutchNumbers } from '@lw/core';
import { BARE_NUMBER, politeIn, townWords } from './known';
import type { GlobalIntent, TargetLanguage } from './matching';

/** The things a learner says anywhere in a conversation, in Dutch; keys are compared from the start of a word. */
export const NL_GLOBAL_INTENTS: GlobalIntent[] = [
  {
    id: 'slow',
    any: [
      ...['langzaam', 'langzamer', 'rustig', 'wat langzamer', 'iets langzamer', 'kunt u langzamer praten', 'kun je langzamer praten', 'kunt u wat langzamer praten', 'kun je wat langzamer praten'],
      ...['kunt u iets langzamer praten', 'kun je iets langzamer praten', 'praat wat langzamer', 'praat langzamer'],
    ],
    priority: 9,
  },
  {
    id: 'repeat',
    any: [
      ...['nog een keer', 'nog eens', 'herhalen', 'kunt u dat herhalen', 'kun je dat herhalen', 'kunt u het herhalen', 'kun je het herhalen', 'kunt u dat nog een keer zeggen', 'kun je dat nog een keer zeggen'],
      ...['kunt u het nog een keer zeggen', 'kun je het nog een keer zeggen', 'wat zegt u', 'wat zei u', 'wat zeg je', 'wat zei je', 'pardon'],
    ],
    alone: ['Wat?', 'Hè?'],
    priority: 8,
  },
  { id: 'repeat', any: ['hoeveel is', 'hoeveel kost', 'hoeveel$', 'hoe duur', 'wat kost', 'wat is de prijs', 'de prijs'], priority: 7, afterPrice: true },
  { id: 'repeat', any: ['rekening$', 'afrekenen$', 'betalen$'], priority: 7, afterPrice: true, bill: true },
  {
    id: 'dont_understand',
    any: [
      ...['begrijp het niet', 'begrijp ik niet', 'begrijp dat niet', 'begrijp je niet', 'begrijp u niet', 'snap het niet', 'snap ik niet', 'snap dat niet', 'niet begrepen', 'heb het niet begrepen'],
      ...['heb dat niet begrepen', 'versta het niet', 'versta ik niet', 'versta je niet', 'versta u niet', 'niet verstaan', 'heb het niet verstaan', 'heb dat niet verstaan', 'heb je niet verstaan', 'heb u niet verstaan', 'snap er niets van', 'begrijp er niets van', 'begrijp niets'],
    ],
    priority: 8,
  },
  { id: 'understood', any: [], alone: ['ik begrijp het', 'ik snap het', 'ah, ik begrijp het', 'begrijp ik', 'snap ik', 'duidelijk'], priority: 1 },
  { id: 'how_are_you', any: ['hoe gaat het', 'hoe gaat', 'alles goed'], priority: 5 },
  { id: 'thanks', any: ['dank u', 'dank je', 'bedankt', 'dankjewel', 'dankuwel'], priority: 5 },
  { id: 'goodbye', any: ['doei', 'tot ziens', 'dag dag', 'tot straks', 'tot later', 'tot morgen', 'tot snel', 'fijne dag'], priority: 5 },
  { id: 'greet', any: ['hallo', 'hoi', 'goedemorgen', 'goedemiddag', 'goedenavond', 'goedendag', 'hey'], priority: 3 },
  { id: 'excuse', any: ['sorry', 'excuseer', 'neem me niet kwalijk'], priority: 2 },
];

/** A plain yes in Dutch, with the please and the thank-you that go with it: the answer to an offer. */
export const NL_YES = ['ja', 'ja hoor', 'jawel', 'graag', 'heel graag', 'alstublieft', 'alsjeblieft', 'prima', 'oké', 'oke', 'ok', 'goed', 'is goed', 'goed idee', 'zeker', 'natuurlijk', 'tuurlijk', 'doe maar', 'lekker', 'leuk', 'klopt', 'waarom niet', 'geen probleem', 'dat is goed', 'in orde', 'jazeker', 'top', 'perfect', 'precies', 'inderdaad', 'begrepen', 'ja, eentje', 'ja, een', 'ja, dank u', 'ja, dank u wel', 'ja, dank je', 'ja, dank je wel', 'ja, dankjewel', 'ja, bedankt'];

/** every dictionary word in its folded form: a typed 「cafe」 or 「een」 is a Dutch word */
const KNOWN = new Set(NL_WORDS.map((e) => nlFoldWord(e.s)));
const fold = (text: string): string => nlMatchForms(text).folded;
const inAmsterdam = townWords({ scenarios: AMSTERDAM_SCENARIOS, slots: NL_SLOTS, globalIntents: NL_GLOBAL_INTENTS, yes: NL_YES, known: (w) => KNOWN.has(w), fold });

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
  friendly: NL_FRIENDLY,
  globalIntents: NL_GLOBAL_INTENTS,
  yes: NL_YES,
  counter: {
    take: ['ik neem het', 'ik neem hem', 'ik neem ze', 'ik neem die', 'ik neem dat', 'ik neem er een', 'die neem ik', 'dat neem ik', 'dan neem ik het', 'dan neem ik die', 'dan neem ik er een', 'ik wil er een', 'die wil ik', 'doe er maar een', 'doe maar een', 'een graag', 'eentje graag', 'ik koop het', 'ik koop hem'],
    and: ['en$'],
    dear: ['duur$', 'dure$', 'veel geld'],
    not: ['niet$', 'geen', 'nee$', 'zonder'],
    rather: ['liever', 'toch$', 'in plaats', 'eigenlijk', 'bij nader inzien'],
    again: ['nog een', 'nog eentje', 'nog twee'],
    here: ['mee te nemen', 'meenemen', 'voor hier', 'hier opeten', 'hier opdrinken'],
    done: ['dat was het', 'dat is alles', 'dat was alles', 'dat is het', 'verder niets', 'verder niks', 'niets meer', 'niks meer', 'anders niets', 'anders niks', 'meer niet'],
    no: 'nee',
  },
  matchForms: nlMatchForms,
  keyUsable: (f) => f.loose.length >= 2 || /^\d$/.test(f.loose),
  contains: nlContains,
  parseNumbers: parseDutchNumbers,
  segment: (text) => segmentWords(text, NL_LEXICON),
  captureName: captureDutchName,
  captureCountry: captureDutchCountry,
  captureDestination: captureDutchDestination,
  isTarget: isDutch,
  say: { speech: NL_SPEECH, scenarios: AMSTERDAM_SCENARIOS, polite: politeIn(AMSTERDAM_PACK), words: NL_WORDS, people: AMSTERDAM_CHARACTERS },
};
