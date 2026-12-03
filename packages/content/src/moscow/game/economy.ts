// Moscow's money (Russian step 2): rubles and kopecks, written the Russian way (1 200 ₽; kopecks only when there are some, 21,50 ₽). Every
// amount of the pack is in kopecks; BALANCE amounts written against the yen reference are scaled by `incomeScale`.
import type { CurrencyDef, EconomyDef, LanguagePlugin, PackRules, TaxRegime } from '@lw/game';
import { parseRussianNumbers, rubleText, ruMatchForms, russianNumber } from '@lw/core';

export const RUB: CurrencyDef = { code: 'RUB', symbol: '₽', minorPerMajor: 100, symbolPlacement: 'suffix', groupSep: ' ', decimalSep: ',', roundTo: 100, wholeWithoutMinor: true, spoken: 'рублей' };

/**
 * 400 ₽ an hour: what a café or shop job pays in Moscow (the reference wage). The legal minimum is lower, and at it one cappuccino would cost
 * more than an hour's work, which no other city of the game asks of the player. 3 000 ₽ to start with (Anya hands it over with the keys), a
 * big ticket from 3 000 ₽.
 */
export const RU_ECONOMY: EconomyDef = { refWage: 40000, incomeScale: 40000 / 1150, startCash: 300000, walletCap: 99_999_999, bigTicket: 300000 };

/**
 * Prices include НДС (VAT): 22 % standard (cafés, the canteen, flowers, the café-bar), 10 % for basic food (bread, pirozhki) and for
 * medicines, none on city transport.
 */
export const RU_TAX: TaxRegime = { inclusive: true, rates: { standard: 0.22, food: 0.1, medicine: 0.1, transport: 0 }, takeOutRate: 0.1, eatInRate: 0.22 };

/** No haggling in the shops; a small tip in cafés (none at the canteen's till); shoes off at home, slippers on. */
export const RU_RULES: PackRules = { negotiation: {}, haggling: false, shoesOff: true, tipping: 'small', pointsCard: false, deliveryFee: 0 };

/** The game's Russian: numbers in words, prices as written and said (1 200 ₽ / тысяча двести рублей), numbers said in kopecks, ты / вы. */
export const RU_LANGUAGE: LanguagePlugin = {
  readNumber: (n) => russianNumber(n),
  priceMarkup: (n) => {
    const t = rubleText(n);
    return { markup: t.written, reading: t.words, gloss: { en: t.en, ar: t.ar } };
  },
  parseNumbers: (text) => {
    const r = parseRussianNumbers(text);
    return { text: r.text, numbers: r.numbers.map((x) => Math.round(x * 100)) };
  },
  speechNormalize: (text) => ruMatchForms(text).folded,
  registerMarkers: {
    polite: { good: ['вы', 'вас', 'пожалуйста', 'здравствуйте', 'можно'], bad: ['ты', 'тебя', 'можешь', 'хочешь', 'привет'] },
    keigo: { good: ['вы', 'вас', 'пожалуйста', 'здравствуйте', 'можно'], bad: ['ты', 'тебя', 'можешь', 'хочешь', 'привет'] },
    casual: { good: ['ты', 'привет'], bad: ['вы', 'здравствуйте'] },
  },
};
