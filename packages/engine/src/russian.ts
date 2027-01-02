// Russian as a target language (Russian step 1): Moscow's dictionary, slots and reactions, compared the Russian way. A session learns
// Russian with `new ConversationSession({ ..., language: RU })`, or every session does after `setTargetLanguage(RU)`.
import { MOSCOW_CHARACTERS, MOSCOW_PACK, MOSCOW_SCENARIOS, RU_FRIENDLY, RU_LEXICON, RU_REACTIONS, RU_SLOTS, RU_SPEECH, RU_WORDS, segmentWords } from '@lw/content';
import { captureRussianCountry, captureRussianDestination, captureRussianName, hasArabic, hasCyrillic, hasJapanese, parseRussianNumbers, ruContains, ruFoldWord, ruMatchForms } from '@lw/core';
import { politeIn, townWords } from './known';
import type { GlobalIntent, TargetLanguage } from './matching';

/** The things a learner says anywhere in a conversation, in Russian (or typed in Latin letters); keys are compared from the start of a word. */
export const RU_GLOBAL_INTENTS: GlobalIntent[] = [
  {
    id: 'slow',
    any: ['помедленнее', 'медленнее', 'медленно', 'говорите помедленнее', 'говори помедленнее', 'говорите медленнее', 'говори медленнее', 'можно помедленнее', 'можно медленнее', 'не так быстро', 'чуть помедленнее', 'немного помедленнее'],
    priority: 9,
  },
  {
    id: 'repeat',
    any: [
      ...['повторите', 'повтори', 'повторить', 'повторите еще раз', 'можете повторить', 'можешь повторить', 'вы можете повторить', 'ты можешь повторить', 'можно повторить', 'не могли бы вы повторить'],
      ...['еще раз', 'можно еще раз', 'скажите еще раз', 'скажи еще раз', 'что вы сказали', 'что ты сказал', 'как вы сказали', 'как ты сказал'],
    ],
    alone: ['Что?', 'А?', 'Чего?', 'Как?'],
    priority: 8,
  },
  { id: 'repeat', any: ['сколько', 'какая цена', 'цена$', 'почем'], priority: 7, afterPrice: true },
  { id: 'repeat', any: ['счёт$', 'рассчитайте', 'расплатиться$', 'оплатить$', 'заплатить$'], priority: 7, afterPrice: true, bill: true },
  {
    id: 'dont_understand',
    any: [
      ...['не понимаю', 'я не понимаю', 'я вас не понимаю', 'я тебя не понимаю', 'я это не понимаю', 'я ничего не понимаю', 'ничего не понимаю', 'не понял', 'не поняла', 'я не понял', 'я не поняла'],
      ...['я вас не понял', 'я вас не поняла', 'я тебя не понял', 'я тебя не поняла', 'я ничего не понял', 'я ничего не поняла', 'непонятно'],
    ],
    priority: 8,
  },
  { id: 'understood', any: [], alone: ['понимаю', 'я понимаю', 'понял', 'поняла', 'я понял', 'я поняла', 'ясно'], priority: 1 },
  { id: 'how_are_you', any: ['как дела', 'как вы', 'как ты'], priority: 5 },
  { id: 'thanks', any: ['спасибо', 'большое спасибо', 'благодарю'], priority: 5 },
  { id: 'goodbye', any: ['до свидания', 'пока$', 'всего доброго', 'до встречи', 'до завтра', 'увидимся'], priority: 5 },
  { id: 'greet', any: ['здравствуйте', 'привет', 'добрый день', 'доброе утро', 'добрый вечер'], priority: 3 },
  { id: 'excuse', any: ['извините', 'простите', 'извини', 'прости'], priority: 2 },
];

/** A plain yes in Russian, with the please and the thank-you that go with it: the answer to an offer. */
export const RU_YES = ['да', 'ага', 'конечно', 'давай', 'давайте', 'хорошо', 'ладно', 'окей', 'ок', 'пожалуйста', 'с удовольствием', 'отлично', 'хочу', 'буду', 'хорошая идея', 'точно', 'верно', 'почему нет', 'почему бы и нет', 'нет проблем', 'без проблем', 'договорились', 'идёт', 'годится', 'понятно', 'замечательно', 'очень хорошо', 'да, один', 'да, одну', 'да, одно', 'да, спасибо'];

/** every dictionary word in its folded form: a typed 「privet」 or 「vse」 is a Russian word */
const KNOWN = new Set(RU_WORDS.map((e) => ruFoldWord(e.s)));
const fold = (text: string): string => ruMatchForms(text).folded;
const inMoscow = townWords({ scenarios: MOSCOW_SCENARIOS, slots: RU_SLOTS, globalIntents: RU_GLOBAL_INTENTS, yes: RU_YES, known: (w) => KNOWN.has(w), fold, latin: true });
const PRICE = /^\s*\d+(?:[\s.,:]\d+)*\s*(?:₽|€|р\.?|руб\.?|рубл\S*)?\s*$/i;

/**
 * Is a line Russian (to be answered) rather than English or Arabic (to be helped with)? Arabic or Japanese script never is; Cyrillic always
 * is; a bare number, price or time is; a line in Latin letters is Russian typed without a Russian keyboard when its words, read as Cyrillic,
 * are (known.ts: 「spasibo」, 「tochno」, 「kapuchino pozhaluysta」; 「a coffee please」 is not).
 */
export function isRussian(text: string): boolean {
  const t = text.normalize('NFKC').trim();
  if (!t || hasArabic(t) || hasJapanese(t)) return false;
  return hasCyrillic(t) || PRICE.test(t) || inMoscow(fold(t));
}

export const RU: TargetLanguage = {
  id: 'ru',
  locale: 'ru-RU',
  lexicon: RU_LEXICON,
  slots: RU_SLOTS,
  reactions: RU_REACTIONS,
  friendly: RU_FRIENDLY,
  globalIntents: RU_GLOBAL_INTENTS,
  yes: RU_YES,
  counter: {
    take: ['беру', 'я беру', 'я его беру', 'я её беру', 'беру его', 'беру её', 'беру их', 'возьму', 'я возьму', 'я это возьму', 'возьму его', 'возьму её', 'возьму одну', 'возьму один', 'тогда', 'один, пожалуйста', 'одну, пожалуйста', 'одно, пожалуйста'],
    and: ['а', 'и'],
    dear: ['дорого$', 'дорогой$', 'дорогая$', 'дорогое$', 'дорогие$', 'дороговато$', 'много денег'],
    not: ['не$', 'нет$', 'без$', 'ничего'],
    rather: ['лучше', 'вместо', 'передумал', 'всё-таки'],
    again: ['ещё'],
    here: ['с собой', 'на вынос', 'поем здесь', 'выпью здесь', 'здесь поем', 'здесь выпью'],
    done: ['это всё', 'больше ничего', 'ничего больше', 'вот и всё', 'на этом всё', 'всё, спасибо', 'нет, всё'],
    no: 'нет',
  },
  matchForms: ruMatchForms,
  keyUsable: (f) => f.loose.length >= 1,
  contains: ruContains,
  parseNumbers: parseRussianNumbers,
  segment: (text) => segmentWords(text, RU_LEXICON),
  captureName: captureRussianName,
  captureCountry: captureRussianCountry,
  captureDestination: captureRussianDestination,
  isTarget: isRussian,
  say: { speech: RU_SPEECH, scenarios: MOSCOW_SCENARIOS, polite: politeIn(MOSCOW_PACK), words: RU_WORDS, people: MOSCOW_CHARACTERS },
};
