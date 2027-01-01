// Russian text (Russian step 1, Moscow): the forms the engine matches on, the reading aid (Cyrillic in Latin letters, the stress kept),
// numbers said and written, prices in rubles, a name or a country given in a sentence. Pure functions; the dictionary lives in
// @lw/content (moscow/), the engine's `RU` target language puts them together.
// What Russian needs that the Latin-script languages did not: a learner may type in Latin letters (「privet」, 「spasibo」), so the matching
// reads Latin as Cyrillic; letters a learner confuses or leaves out (й/ы/и, ь and ъ, ё/е, э/е, щ/ш) are folded; the stress, written
// only in learners' books (молоко́), is kept for the reading aid and ignored when matching; and numbers change with what they count (один
// рубль, два рубля, пять рублей; одна тысяча, две тысячи).
import { destinationIn, properNoun } from './names';

/** sounds a learner says while thinking; never part of a request */
const FILLERS = new Set(['э', 'эм', 'ээ', 'эээ', 'мм', 'ммм', 'хм', 'em', 'mm', 'hm']);

/** the stress marks of a learners' text (молоко́) and the grave of some dictionaries */
const STRESS = /[̀́]/g;

/** Lower case, punctuation as spaces, the stress marks gone, fillers out, spaces collapsed; a decimal comma stays (12,50). */
export function ruBase(text: string): string {
  return text
    .normalize('NFD')
    .replace(STRESS, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}\s,]+/gu, ' ')
    // a comma between digits is a decimal comma (12,50); any other is punctuation
    .replace(/(\d),(?=\d)|,/g, (m: string, digit?: string) => (digit ? m : ' '))
    .split(/\s+/)
    .filter((w) => w && !FILLERS.has(w))
    .join(' ');
}

// ---------- Latin and Cyrillic ----------

/** Latin typing as Cyrillic, the longest spelling first (shch before sh before s); 「y」 after a vowel is й, else ы */
const LAT_TO_CYR: Array<[RegExp, string]> = [
  [/shch|sch/g, 'щ'],
  [/zh/g, 'ж'],
  [/kh/g, 'х'],
  [/ch/g, 'ч'],
  [/sh/g, 'ш'],
  [/ts|tz/g, 'ц'],
  [/yu|ju|iu/g, 'ю'],
  [/ya|ja|ia/g, 'я'],
  [/yo|jo/g, 'ё'],
  [/ye|je/g, 'е'],
  [/([aeiouаеёиоуыэюя])y/g, '$1й'],
  [/y/g, 'ы'],
];
const LAT_ONE: Record<string, string> = {
  a: 'а', b: 'б', v: 'в', w: 'в', g: 'г', d: 'д', e: 'е', z: 'з', i: 'и', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р',
  s: 'с', t: 'т', u: 'у', f: 'ф', h: 'х', c: 'к', q: 'к', x: 'кс',
};

/** A word typed in Latin letters read as Cyrillic: privet → привет, khorosho → хорошо, spasibo → спасибо (lower case in, lower case out). */
export function latinToCyrillic(word: string): string {
  let w = word;
  for (const [re, c] of LAT_TO_CYR) w = w.replace(re, c);
  return w.replace(/[a-z]/g, (ch) => LAT_ONE[ch] ?? ch);
}

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: "'", э: 'e', ю: 'yu', я: 'ya',
};

/**
 * The reading aid: Russian in Latin letters, the way a learner's book writes it (привет → privet, хорошо → khorosho, щи → shchi, день →
 * den'), a capital kept, and the stress mark of a stressed word kept on its vowel (молоко́ → molokó). Anything not Cyrillic stays.
 */
export function ruToLatin(text: string): string {
  let out = '';
  const chars = Array.from(text.normalize('NFD'));
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    // ё in NFD is е with a diaeresis, й is и with a breve: put them back together first
    const next = chars[i + 1];
    let c = ch;
    if (next === '̈' && (ch === 'е' || ch === 'Е')) {
      c = ch === 'е' ? 'ё' : 'Ё';
      i++;
    } else if (next === '̆' && (ch === 'и' || ch === 'И')) {
      c = ch === 'и' ? 'й' : 'Й';
      i++;
    }
    const lower = c.toLowerCase();
    const lat = CYR_TO_LAT[lower];
    if (lat === undefined) {
      out += c;
      continue;
    }
    out += c !== lower && lat ? lat.charAt(0).toUpperCase() + lat.slice(1) : lat;
  }
  return out.normalize('NFC');
}

/** Has the text any Cyrillic letter? */
export const hasCyrillic = (text: string): boolean => /[Ѐ-ӿ]/.test(text);

/**
 * The two forms a Russian key and a Russian utterance are compared in. `loose`: the base form with ё as е (все = всё, as most Russians
 * write); `folded`: also Latin typing read as Cyrillic (privet = привет), and the letters a learner confuses or leaves out made one: й, ы
 * and и; э and е; щ and ш; ь and ъ dropped (день = ден, добрый = добрии), the same on both sides.
 */
export function ruMatchForms(text: string): { loose: string; folded: string } {
  const loose = ruBase(text).replace(/ё/g, 'е');
  const folded = loose
    .split(' ')
    .map((w) => (/[a-z]/.test(w) ? latinToCyrillic(w) : w))
    .join(' ')
    .replace(/ё/g, 'е')
    .replace(/э/g, 'е')
    .replace(/[йы]/g, 'и')
    .replace(/щ/g, 'ш')
    .replace(/[ьъ]/g, '');
  return { loose, folded };
}

/** A key matches at the start of a word (「рубл」 is in 「рублей」, never in 「серебро」); a key of one or two letters is a whole word (「не」 is not in 「небо」). */
export const ruContains = (text: string, key: string): boolean =>
  key.length <= 2 ? ` ${text} `.includes(` ${key} `) : (' ' + text).includes(' ' + key);

/** The fold the dictionary check uses: a typed 「privet」 or 「vse」 is the word привет, всё. */
export const ruFoldWord = (word: string): string => ruMatchForms(word).folded;

// ---------- numbers ----------

const UNITS = ['ноль', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
const TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
const HUNDREDS = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];

export type RuGender = 'm' | 'f' | 'n';

/** The form of a noun after a number: 1, 21 рубль; 2-4, 22 рубля; 5-20, 25 рублей (11-14 always the third). */
export function ruPlural(n: number, forms: readonly [one: string, few: string, many: string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a >= 11 && a <= 14) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
}

function under1000(n: number, g: RuGender): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const words: string[] = [];
  if (h) words.push(HUNDREDS[h]!);
  if (rest >= 20) {
    words.push(TENS[Math.floor(rest / 10)]!);
    if (rest % 10) words.push(unit(rest % 10, g));
  } else if (rest || !h) words.push(rest < 3 ? unit(rest, g) : UNITS[rest]!);
  return words.join(' ');
}
/** one and two agree with what they count: один рубль, одна копейка, одно яблоко; два рубля, две копейки */
function unit(u: number, g: RuGender): string {
  if (u === 1) return g === 'f' ? 'одна' : g === 'n' ? 'одно' : 'один';
  if (u === 2) return g === 'f' ? 'две' : 'два';
  return UNITS[u]!;
}

/**
 * 0..999,999 in words, as Russian writes them, agreeing with what is counted: 21 → двадцать один (рубль), 2 → две (копейки), 1000 →
 * тысяча, 2000 → две тысячи, 5000 → пять тысяч, 21000 → двадцать одна тысяча, 1200 → тысяча двести.
 */
export function russianNumber(n: number, g: RuGender = 'm'): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new RangeError(`russianNumber: ${n} is outside 0..999999`);
  if (n < 1000) return under1000(n, g);
  const k = Math.floor(n / 1000);
  const rest = n % 1000;
  const thousands = k === 1 ? 'тысяча' : `${under1000(k, 'f')} ${ruPlural(k, ['тысяча', 'тысячи', 'тысяч'])}`;
  return `${thousands}${rest ? ` ${under1000(rest, g)}` : ''}`;
}

/** the value of every number word (folded: ё as е), with the genders of one and two and the forms of a thousand */
const VALUE = new Map<string, number>();
UNITS.forEach((w, i) => VALUE.set(w, i));
TENS.forEach((w, i) => w && VALUE.set(w, i * 10));
HUNDREDS.forEach((w, i) => w && VALUE.set(w, i * 100));
for (const [w, v] of [['одна', 1], ['одно', 1], ['две', 2], ['тысяча', 1000], ['тысячи', 1000], ['тысяч', 1000]] as const) VALUE.set(w, v);
/** number words in the folded form an utterance is read in (Latin typing read as Cyrillic, й/ы as и, ь gone) */
const FOLDED_VALUE = new Map<string, number>([...VALUE].map(([w, v]) => [ruFoldWord(w), v]));
const isThousand = (w: string): boolean => FOLDED_VALUE.get(w) === 1000 && /^тисяч/.test(w);

/** One number word (any form a learner may type) to its value, or null: двести → 200, две → 2, dvesti → 200. */
export function parseRussianNumberWord(word: string): number | null {
  return FOLDED_VALUE.get(ruFoldWord(word)) ?? null;
}

/** the number phrase that starts at words[i] (folded): сто двадцать пять, две тысячи пятьсот, тысяча двести */
function numberPhrase(words: string[], i: number): { value: number; end: number } | null {
  let total = 0;
  let current = 0;
  let j = i;
  let any = false;
  let last = Infinity;
  while (j < words.length) {
    const w = words[j]!;
    const v = FOLDED_VALUE.get(w);
    if (v === undefined) break;
    if (isThousand(w)) {
      if (total) break;
      total = (current || 1) * 1000;
      current = 0;
      last = Infinity;
    } else {
      // a phrase falls in value as it goes: сто двадцать пять, never пять двадцать
      const size = v >= 100 ? 100 : v >= 20 ? 10 : 1;
      if (size >= last || (current && v >= 10 && current % 100 !== 0 && size <= 10)) break;
      current += v;
      last = v >= 10 && v < 20 ? 1 : size;
    }
    any = true;
    j++;
  }
  return any ? { value: total + current, end: j } : null;
}

/** rubles and kopecks, any form (folded): рубль, рубля, рублей, руб, р; копейка, копейки, копеек, коп */
const RUBLE = /^(?:рубл|руб$|р$)/;
const KOPECK = /^(?:копе|коп$)/;
/** an amount in digits: 120, 1200, 12,50, 12.50 */
const DIGITS = /^\d+(?:[.,]\d{1,2})?$/;

/**
 * Every number in a Russian utterance, in order, in rubles: digits (120, 1 200, 12,50, 120 ₽) and words (сто двадцать, тысяча двести),
 * Cyrillic or typed in Latin letters (dvesti). A price counts as one number: 「сто двадцать рублей пятьдесят копеек」 → 120.5; 「пятьдесят
 * копеек」 → 0.5. The text comes back as it was.
 */
export function parseRussianNumbers(text: string): { text: string; numbers: number[] } {
  const words = text
    .normalize('NFKC')
    // digits grouped with a space (1 200, 12 000): one number
    .replace(/(\d)[\s  ](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)\s*₽/g, '$1 руб')
    // 120р, 50коп: the number and its unit
    .replace(/(\d)(?=\p{L})/gu, '$1 ')
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean)
    .map((w) => (DIGITS.test(w) ? w : ruFoldWord(w)));
  const numbers: number[] = [];
  for (let i = 0; i < words.length; ) {
    const w = words[i]!;
    let value: number;
    let end: number;
    if (DIGITS.test(w)) {
      value = Number(w.replace(',', '.'));
      end = i + 1;
    } else {
      const p = numberPhrase(words, i);
      if (!p) {
        i++;
        continue;
      }
      ({ value, end } = p);
    }
    const next = words[end] ?? '';
    if (KOPECK.test(next)) {
      numbers.push(Math.round(value) / 100);
      i = end + 1;
      continue;
    }
    if (RUBLE.test(next)) {
      // kopecks after the rubles: 「сто двадцать рублей пятьдесят (копеек)」
      const k = end + 1 < words.length ? (DIGITS.test(words[end + 1]!) ? { value: Number(words[end + 1]), end: end + 2 } : numberPhrase(words, end + 1)) : null;
      // the kopecks need their word, or a value a price would have (「двести рублей два кофе」 is 200 and then 2)
      if (k && k.value < 100 && Number.isInteger(k.value) && (k.value >= 10 || KOPECK.test(words[k.end] ?? ''))) {
        numbers.push(Math.round(value * 100 + k.value) / 100);
        i = KOPECK.test(words[k.end] ?? '') ? k.end + 1 : k.end;
        continue;
      }
      numbers.push(value);
      i = end + 1;
      continue;
    }
    numbers.push(value);
    i = end;
  }
  return { text, numbers };
}

/**
 * A price in kopecks as Moscow writes and says it: 12000 → 120 ₽ / сто двадцать рублей; 120000 → 1 200 ₽ / тысяча двести рублей; 2150 →
 * 21,50 ₽ / двадцать один рубль пятьдесят копеек. Prices in shops are whole rubles; the kopecks show only when there are some.
 */
export function rubleText(kopecks: number): { written: string; words: string; en: string; ar: string } {
  if (!Number.isInteger(kopecks) || kopecks < 0 || kopecks > 99_999_999) throw new RangeError(`rubleText: ${kopecks} kopecks`);
  const r = Math.floor(kopecks / 100);
  const k = kopecks % 100;
  const grouped = String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const written = `${grouped}${k ? `,${String(k).padStart(2, '0')}` : ''} ₽`;
  const rubles = `${russianNumber(r)} ${ruPlural(r, ['рубль', 'рубля', 'рублей'])}`;
  const kop = `${russianNumber(k, 'f')} ${ruPlural(k, ['копейка', 'копейки', 'копеек'])}`;
  const words = r === 0 ? kop : k ? `${rubles} ${kop}` : rubles;
  const plain = `${r.toLocaleString('en-US')}${k ? `.${String(k).padStart(2, '0')}` : ''}`;
  return { written, words, en: `${plain} ${r === 1 && !k ? 'ruble' : 'rubles'}`, ar: `${plain} روبل` };
}

// ---------- a name, a country ----------

/** words that follow 「я」 without being a name (folded): я из Египта, я студент, я тоже, я люблю… */
const NOT_A_NAME = new Set(
  [
    'из', 'не', 'тоже', 'очень', 'здесь', 'тут', 'уже', 'еще', 'просто', 'студент', 'студентка', 'турист', 'туристка', 'врач', 'инженер',
    'учитель', 'учительница', 'новый', 'новая', 'рад', 'рада', 'люблю', 'живу', 'хочу', 'работаю', 'учусь', 'учу', 'буду', 'был', 'была',
    'иду', 'знаю', 'думаю', 'могу', 'понимаю', 'говорю', 'плохо', 'хорошо', 'нормально', 'да', 'нет', 'в', 'на', 'с', 'и', 'а', 'же',
    'египтянин', 'египтянка', 'араб', 'арабка', 'русский', 'русская', 'приехал', 'приехала', 'отлично', 'спасибо', 'привет', 'извините',
    'ладно', 'конечно', 'супер', 'мое', 'моё', 'кого', 'новенький', 'новенькая', 'новичок', 'сосед', 'соседка', 'иностранец', 'иностранка',
    'понял', 'поняла', 'понятно', 'ясно', 'точно', 'именно', 'верно', 'правильно',
  ].map(ruFoldWord),
);

/** Pulls a name out of 「Меня зовут Сэм」, 「Моё имя Сэм」, 「Я Сэм」, 「На имя Сэм」, 「menya zovut Sam」 or a bare 「Сэм.」 (the answer to 「Как тебя зовут?」). */
export function captureRussianName(text: string): string | null {
  const t = text
    .normalize('NFKC')
    .trim()
    .replace(/^(?:привет|здравствуйте|добрый день|да|ну|privet|zdravstvuyte)[,!.\s]+/iu, '');
  const m =
    /(?:меня\s+зовут|моё\s+имя|мое\s+имя|на\s+имя|зовут|menya\s+zovut|moyo\s+imya|moe\s+imya|na\s+imya|zovut)\s+([\p{L}'-]+)/iu.exec(t) ??
    /(?:^|[\s,])(?:я|ya)\s+([\p{L}'-]+)[.!]?$/iu.exec(t) ??
    /^([\p{Lu}][\p{L}'-]*)[.!]?$/u.exec(t);
  if (!m) return null;
  const name = m[1]!.trim();
  if (!name || name.length > 24 || NOT_A_NAME.has(ruFoldWord(name))) return null;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Pulls a country out of 「Я из Египта」, 「Я приехал из Марокко」 or 「ya iz Egipta」: the word after 「из」, as said (the genitive: Египта). */
export function captureRussianCountry(text: string): string | null {
  const m = /(?:^|[\s,])(?:из|iz)\s+([\p{L}-]+(?:\s+[\p{Lu}][\p{L}-]*)?)/iu.exec(text.normalize('NFKC'));
  if (!m) return null;
  const v = properNoun(m[1]!);
  if (/^(?:дома|москвы|moskvy|doma)$/iu.test(v)) return null;
  return v.charAt(0).toUpperCase() + v.slice(1);
}

const RUSSIAN_DESTINATION = {
  lead: new Set(['в', 'во', 'на', 'v', 'vo', 'na']),
  article: new Set<string>(),
  polite: new Set(['пожалуйста', 'спасибо', 'pozhaluysta', 'spasibo']),
  not: new Set(['дом', 'домой', 'мою', 'моей', 'мой', 'другую', 'страну', 'нет', 'что', 'как', 'где', 'куда', 'это', 'хорошо', 'ладно', 'почту', 'почта', 'посылку', 'посылка', 'открытку', 'открытка', 'письмо', 'москву']),
};
/** Pulls the country something is sent to out of 「Во Францию」, 「Это на Кипр」 or a bare 「Исландия」, as said. */
export const captureRussianDestination = (text: string): string | null => destinationIn(text, RUSSIAN_DESTINATION);
