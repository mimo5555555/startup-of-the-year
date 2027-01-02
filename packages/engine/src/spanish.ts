// Spanish as a target language (Spanish step 1): Madrid's dictionary, slots and reactions, compared the Spanish way. A session learns
// Spanish with `new ConversationSession({ ..., language: ES })`, or every session does after `setTargetLanguage(ES)`.
import { ES_FRIENDLY, ES_LEXICON, ES_REACTIONS, ES_SLOTS, ES_SPEECH, ES_WORDS, MADRID_CHARACTERS, MADRID_PACK, MADRID_SCENARIOS, segmentWords } from '@lw/content';
import { captureSpanishCountry, captureSpanishDestination, captureSpanishName, esContains, esFoldWord, esMatchForms, hasArabic, hasJapanese, parseSpanishNumbers } from '@lw/core';
import { BARE_NUMBER, politeIn, townWords } from './known';
import type { GlobalIntent, TargetLanguage } from './matching';

/** The things a learner says anywhere in a conversation, in Spanish; keys are compared from the start of a word, accents or not. */
export const ES_GLOBAL_INTENTS: GlobalIntent[] = [
  {
    id: 'slow',
    any: ['mas despacio', 'despacio', 'mas lento', 'mas lentamente', 'puede hablar mas despacio', 'puedes hablar mas despacio', 'hable mas despacio', 'habla mas despacio', 'un poco mas despacio', 'puede hablar un poco mas despacio', 'puedes hablar un poco mas despacio'],
    priority: 9,
  },
  {
    id: 'repeat',
    any: [
      ...['otra vez', 'una vez mas', 'repetir', 'repite', 'repita', 'puede repetir', 'puedes repetir', 'lo puede repetir', 'lo puedes repetir', 'me lo puede repetir', 'me lo puedes repetir'],
      ...['puede decirlo otra vez', 'puedes decirlo otra vez', 'que has dicho', 'que ha dicho', 'como dices', 'como dice'],
    ],
    alone: ['¿Cómo?', '¿Qué?', '¿Eh?'],
    priority: 8,
  },
  { id: 'repeat', any: ['cuanto es', 'cuanto son', 'cuanto cuesta', 'cuanto vale', 'cuanto seria', 'cuanto le debo', 'cuanto te debo', 'cuanto$', 'a cuanto', 'que precio', 'el precio', 'que cuesta', 'que vale$'], priority: 7, afterPrice: true },
  { id: 'repeat', any: ['cuenta$', 'cobras$', 'cobra$', 'cobrar$', 'pagar$'], priority: 7, afterPrice: true, bill: true },
  {
    id: 'dont_understand',
    any: [
      ...['no entiendo', 'no entiendo nada', 'no lo entiendo', 'no te entiendo', 'no le entiendo', 'no entendi', 'no he entendido', 'no he entendido nada', 'no lo he entendido', 'no te he entendido'],
      ...['no le he entendido', 'no comprendo', 'no lo comprendo'],
    ],
    priority: 8,
  },
  { id: 'understood', any: [], alone: ['entiendo', 'lo entiendo', 'ya entiendo', 'ah, entiendo', 'comprendo'], priority: 1 },
  { id: 'how_are_you', any: ['que tal', 'como estas', 'como esta usted'], priority: 5 },
  { id: 'thanks', any: ['gracias', 'muchas gracias', 'mil gracias'], priority: 5 },
  { id: 'goodbye', any: ['adios', 'hasta luego', 'hasta manana', 'hasta pronto', 'chao', 'nos vemos'], priority: 5 },
  { id: 'greet', any: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'buenas'], priority: 3 },
  { id: 'excuse', any: ['perdon', 'perdona', 'perdone', 'disculpa', 'disculpe', 'lo siento'], priority: 2 },
];

/** A plain yes in Spanish, with the please and the thank-you that go with it: the answer to an offer. */
export const ES_YES = ['sí', 'que sí', 'claro', 'por supuesto', 'vale', 'de acuerdo', 'bueno', 'venga', 'ok', 'okay', 'perfecto', 'genial', 'estupendo', 'buena idea', 'exacto', 'eso es', 'cómo no', 'por qué no', 'sin problema', 'no hay problema', 'está bien', 'muy bien', 'bien', 'con mucho gusto', 'así es', 'entendido', 'sí, uno', 'sí, una', 'por favor', 'porfa', 'sí, gracias', 'vale, gracias'];

/** every dictionary word in its folded form: a typed 「cafe」 or 「espanol」 is a Spanish word */
const KNOWN = new Set(ES_WORDS.map((e) => esFoldWord(e.s)));
const fold = (text: string): string => esMatchForms(text).folded;
const inMadrid = townWords({ scenarios: MADRID_SCENARIOS, slots: ES_SLOTS, globalIntents: ES_GLOBAL_INTENTS, yes: ES_YES, known: (w) => KNOWN.has(w), fold });

/**
 * Is a line Spanish (to be answered) rather than English or Arabic (to be helped with)? Arabic or Japanese script never is; a bare number,
 * price or time always is; otherwise its words tell (known.ts: 「un café, por favor」 and 「exacto」 are, 「a coffee please」 is not).
 */
export function isSpanish(text: string): boolean {
  const t = text.normalize('NFKC').trim();
  if (!t || hasArabic(t) || hasJapanese(t)) return false;
  return BARE_NUMBER.test(t) || inMadrid(fold(t));
}

export const ES: TargetLanguage = {
  id: 'es',
  locale: 'es-ES',
  lexicon: ES_LEXICON,
  slots: ES_SLOTS,
  reactions: ES_REACTIONS,
  friendly: ES_FRIENDLY,
  globalIntents: ES_GLOBAL_INTENTS,
  yes: ES_YES,
  counter: {
    take: ['me lo llevo', 'me la llevo', 'me los llevo', 'me las llevo', 'lo quiero', 'la quiero', 'los quiero', 'las quiero', 'lo compro', 'la compro', 'quiero uno', 'quiero una', 'ponme uno', 'ponme una', 'póngame uno', 'póngame una', 'uno, por favor', 'una, por favor', 'pues', 'entonces'],
    and: ['y'],
    dear: ['caro$', 'cara$', 'caros$', 'caras$', 'mucho dinero'],
    not: ['no$', 'sin$', 'nada', 'tampoco'],
    rather: ['mejor', 'prefiero', 'preferiría', 'en vez', 'en lugar', 'cambio', 'cambiar', 'al final'],
    again: ['otro', 'otra', 'otros', 'otras'],
    here: ['para llevar', 'para aquí', 'para tomar aquí', 'para comer aquí'],
    done: ['nada más', 'eso es todo', 'es todo', 'solo eso', 'solo esto', 'con eso basta', 'ya está'],
    no: 'no',
  },
  matchForms: esMatchForms,
  keyUsable: (f) => f.loose.length >= 2 || /^\d$/.test(f.loose),
  contains: esContains,
  parseNumbers: parseSpanishNumbers,
  segment: (text) => segmentWords(text, ES_LEXICON),
  captureName: captureSpanishName,
  captureCountry: captureSpanishCountry,
  captureDestination: captureSpanishDestination,
  isTarget: isSpanish,
  say: { speech: ES_SPEECH, scenarios: MADRID_SCENARIOS, polite: politeIn(MADRID_PACK), words: ES_WORDS, people: MADRID_CHARACTERS },
};
