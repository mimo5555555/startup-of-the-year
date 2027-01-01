// French as a target language (French step 1): Paris's dictionary, slots and reactions, compared the French way. A session learns French
// with `new ConversationSession({ ..., language: FR })`, or every session does after `setTargetLanguage(FR)`.
import { FR_LEXICON, FR_REACTIONS, FR_SLOTS, FR_WORDS, PARIS_SCENARIOS, segmentWords } from '@lw/content';
import { captureFrenchCountry, captureFrenchName, frContains, frFoldWord, frMatchForms, hasArabic, hasJapanese, parseFrenchNumbers } from '@lw/core';
import { townWords } from './known';
import type { GlobalIntent, TargetLanguage } from './matching';

/**
 * The things a learner says anywhere in a conversation, in French; keys are compared from the start of a word, accents and apostrophes
 * or not. A conversation's own intents come first, so 「Comment ça marche ?」 at the Métro is a question, not a 「Pardon ?」; a bare
 * 「comment」 is no key here for that reason, nor 「une autre fois」 (another time, not again).
 */
export const FR_GLOBAL_INTENTS: GlobalIntent[] = [
  { id: 'slow', any: ['plus lentement', 'moins vite', 'lentement', 'plus doucement', 'vous pouvez parler plus lentement', 'tu peux parler plus lentement', 'parlez plus lentement', 'parle plus lentement'], priority: 9 },
  { id: 'repeat', any: ['répétez', 'répète', 'répéter', 'vous pouvez répéter', 'tu peux répéter', 'pouvez-vous répéter', 'encore une fois', 'vous avez dit quoi', 'tu as dit quoi', 'qu’est-ce que vous avez dit', 'qu’est-ce que tu as dit'], priority: 8 },
  { id: 'repeat', any: ['combien', 'quel est le prix'], priority: 7, afterPrice: true },
  { id: 'dont_understand', any: ['je ne comprends pas', 'je comprends pas', 'pas compris', 'je n’ai pas compris', 'j’ai pas compris', 'je ne comprends rien'], priority: 8 },
  { id: 'how_are_you', any: ['ça va', 'comment allez-vous', 'comment vas-tu', 'vous allez bien', 'tu vas bien'], priority: 5 },
  { id: 'thanks', any: ['merci', 'merci beaucoup', 'je vous remercie', 'je te remercie'], priority: 5 },
  { id: 'goodbye', any: ['au revoir', 'à bientôt', 'bonne journée', 'bonne soirée', 'à plus tard', 'à demain', 'à la prochaine'], priority: 5 },
  { id: 'greet', any: ['bonjour', 'bonsoir', 'salut', 'coucou'], priority: 3 },
  { id: 'excuse', any: ['pardon', 'excusez-moi', 'excuse-moi', 'désolé'], priority: 2 },
];

/** A plain yes in French, with the please and the thank-you that go with it: the answer to an offer. */
export const FR_YES = ['oui', 'ouais', 'd’accord', 'bien sûr', 'volontiers', 'avec plaisir', 'ok', 'parfait', 'très bien', 'bonne idée', 'pas de problème', 'pourquoi pas', 'entendu', 'oui, un', 'oui, une', 's’il vous plaît', 's’il te plaît', 'exactement', 'oui, merci'];

/** every dictionary word in its folded form, a hyphenated one as its parts: a typed 「cafe」, 「plait」 or 「excusez moi」 is French */
const KNOWN = new Set(FR_WORDS.flatMap((e) => frFoldWord(e.s).split(' ')));
/** an elided word typed onto the next without its apostrophe (sil, laddition, jaime): the word after it is what counts */
const GLUED = /^(?:qu|[cdjlmnst])(?=[aeiouyh])/;
const isKnown = (w: string): boolean => KNOWN.has(w) || (GLUED.test(w) && KNOWN.has(w.replace(GLUED, '')));
const PRICE = /^\s*€?\s*\d+(?:[\s.,:h]\d+)*\s*(?:€|euros?|centimes?|h)?\s*$/i;
const fold = (text: string): string => frMatchForms(text).folded;
const inParis = townWords({ scenarios: PARIS_SCENARIOS, slots: FR_SLOTS, globalIntents: FR_GLOBAL_INTENTS, yes: FR_YES, known: isKnown, fold });

/**
 * Is a line French (to be answered) rather than English or Arabic (to be helped with)? Arabic or Japanese script never is; a bare number
 * price or time always is; otherwise its words tell, typed with accents and apostrophes or without (known.ts: 「Un café, s’il vous plaît」
 * and 「un cafe sil vous plait」 are; 「a coffee please」 is not).
 */
export function isFrench(text: string): boolean {
  const t = text.normalize('NFKC').trim();
  if (!t || hasArabic(t) || hasJapanese(t)) return false;
  return PRICE.test(t) || inParis(fold(t));
}

export const FR: TargetLanguage = {
  id: 'fr',
  locale: 'fr-FR',
  lexicon: FR_LEXICON,
  slots: FR_SLOTS,
  reactions: FR_REACTIONS,
  globalIntents: FR_GLOBAL_INTENTS,
  yes: FR_YES,
  matchForms: frMatchForms,
  keyUsable: (f) => f.loose.length >= 2 || /^\d$/.test(f.loose),
  contains: frContains,
  parseNumbers: parseFrenchNumbers,
  segment: (text) => segmentWords(text, FR_LEXICON),
  captureName: captureFrenchName,
  captureCountry: captureFrenchCountry,
  isTarget: isFrench,
};
