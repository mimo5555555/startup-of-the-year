// French text (French step 1, Paris): the forms the engine matches on, numbers said and written, prices in euro, a name or a country
// given in a sentence. Pure functions; the dictionary lives in @lw/content (paris/), the engine's `FR` target language puts them together.
// What French needs that Spanish did not: an elided word (l’eau, s’il, qu’est-ce) and an inverted question (pouvez-vous) are joined to the
// next by an apostrophe or a hyphen, which the matching reads as a word break and which a learner may leave out (「sil vous plait」,
// 「laddition」); numbers count in twenties from 70 to 99 (soixante-dix, quatre-vingts, quatre-vingt-dix-neuf; Belgium's and
// Switzerland's septante and nonante are understood too); and a price is said 「deux euros cinquante」 or just 「deux cinquante」.
import { properNoun } from './names';

/** sounds a learner says while thinking; never part of a request */
const FILLERS = new Set(['euh', 'euuh', 'heu', 'bah', 'hum', 'hmm', 'mm', 'mmm', 'em', 'ehm']);

/**
 * Lower case, punctuation as spaces (the apostrophe of l’eau and the hyphen of est-ce too: they join two words), fillers out, spaces
 * collapsed; a decimal comma stays (2,50).
 */
export function frBase(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s,]+/gu, ' ')
    // a comma between digits is a decimal comma (2,50); any other is punctuation
    .replace(/(\d),(?=\d)|,/g, (m: string, digit?: string) => (digit ? m : ' '))
    .split(/\s+/)
    .filter((w) => w && !FILLERS.has(w))
    .join(' ');
}

/** the accents and the cedilla off, œ and æ written out: café = cafe, ça = ca, œuf = oeuf */
const unaccent = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');

/**
 * The two forms a French key and a French utterance are compared in. `loose`: the base form with the accents folded (café = cafe, ça =
 * ca, as typed without a French keyboard) and an elided word apart from the next (l’addition = l addition); `folded`: the apostrophes
 * left out instead (s’il vous plaît = sil vous plait, as typed without one), a double consonant single and ph as f (a learner's
 * 「apelle」), the same on both sides.
 */
export function frMatchForms(text: string): { loose: string; folded: string } {
  const loose = unaccent(frBase(text));
  const folded = unaccent(frBase(text.replace(/['’‘`´]/g, '')))
    .replace(/([b-df-hj-np-tv-z])\1/g, '$1')
    .replace(/ph/g, 'f');
  return { loose, folded };
}

/** the elided words (l’, d’, j’, qu’…) as a learner types them glued to the next word, without the apostrophe: laddition, daccord */
const ELIDED = new Set(['c', 'd', 'j', 'l', 'm', 'n', 's', 't', 'qu']);

/**
 * A key matches at the start of a word: 「croissant」 is in 「croissants」, never in 「pas de croissant」's 「de」. A key of one or two
 * letters is a whole word (「un」 is not in 「une」, 「ou」 not in 「oui」). A key that opens with a vowel or an h also matches after an
 * elided word typed without its apostrophe (「addition」 in 「laddition」, 「accord」 in 「daccord」).
 */
export function frContains(text: string, key: string): boolean {
  if (key.length <= 2) return ` ${text} `.includes(` ${key} `);
  const elidable = /^[aeiouyh]/.test(key);
  for (let at = text.indexOf(key); at >= 0; at = text.indexOf(key, at + 1)) {
    const word = text.lastIndexOf(' ', at - 1) + 1;
    if (word === at || (elidable && ELIDED.has(text.slice(word, at)))) return true;
  }
  return false;
}

/** The fold the dictionary check uses on one word: a typed 「cafe」 or 「apelle」 is the word café, appelle. */
export const frFoldWord = (word: string): string => frMatchForms(word).folded;

// ---------- numbers ----------

const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const TENS = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

/** 0..99 as French writes it: vingt et un, soixante et onze, quatre-vingts; `final`: nothing follows (quatre-vingts, but quatre-vingt mille) */
function under100(n: number, final = true): string {
  if (n <= 16) return UNITS[n]!;
  if (n < 20) return `dix-${UNITS[n - 10]}`;
  if (n < 70) {
    const t = TENS[Math.floor(n / 10)]!;
    const u = n % 10;
    return u === 0 ? t : u === 1 ? `${t} et un` : `${t}-${UNITS[u]}`;
  }
  // 70 to 79 count on from soixante (soixante-dix, soixante et onze), 80 to 99 from quatre-vingts (quatre-vingt-un, quatre-vingt-dix)
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${under100(n - 60)}`;
  if (n === 80) return final ? 'quatre-vingts' : 'quatre-vingt';
  return `quatre-vingt-${under100(n - 80)}`;
}

/** 0..999; the hundreds take an s when nothing follows (deux cents, but deux cent un and deux cent mille) */
function under1000(n: number, final = true): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (!h) return under100(rest, final);
  const head = h === 1 ? 'cent' : `${UNITS[h]} cent${!rest && final ? 's' : ''}`;
  return rest ? `${head} ${under100(rest, final)}` : head;
}

/**
 * 0..999,999 in words, as France writes them (the traditional spelling: hyphens under a hundred, 「et」 before un and onze): 21 → vingt
 * et un, 71 → soixante et onze, 80 → quatre-vingts, 81 → quatre-vingt-un, 200 → deux cents, 280 → deux cent quatre-vingts, 80000 →
 * quatre-vingt mille.
 */
export function frenchNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new RangeError(`frenchNumber: ${n} is outside 0..999999`);
  if (n < 1000) return under1000(n);
  const k = Math.floor(n / 1000);
  const rest = n % 1000;
  return `${k === 1 ? 'mille' : `${under1000(k, false)} mille`}${rest ? ` ${under1000(rest)}` : ''}`;
}

/** the value of every number word, by its folded form (no accents); 「une」, the plural 「vingts」 and 「cents」, and the Belgian and Swiss tens */
const VALUE = new Map<string, number>();
UNITS.forEach((w, i) => VALUE.set(unaccent(w), i));
for (const [w, v] of [
  ['une', 1], ['vingt', 20], ['vingts', 20], ['trente', 30], ['quarante', 40], ['cinquante', 50], ['soixante', 60], ['septante', 70],
  ['huitante', 80], ['octante', 80], ['nonante', 90], ['cent', 100], ['cents', 100], ['mille', 1000],
] as const)
  VALUE.set(w, v);
/** 「un」 and 「une」 are articles before a noun (un café): a number alone, before euro, centime or mille, or inside a number */
const ARTICLES = new Set(['un', 'une']);
const EURO = /^euros?$/;
const CENTS = /^(?:centimes?|cts?|cents?)$/;

/** One number word to its value (seize → 16, vingts → 20, nonante → 90), or null. 「un」 and 「une」 are articles, not numbers, on their own. */
export function parseFrenchNumberWord(word: string): number | null {
  const w = unaccent(word.toLowerCase());
  if (ARTICLES.has(w)) return null;
  return VALUE.get(w) ?? null;
}

type Part = 'start' | 'unit' | 'dix' | 'teen' | 'tens' | 'hundred';

/**
 * The number phrase that starts at words[i] (folded, split at hyphens), or null: units and teens (zéro to seize), dix-sept to dix-neuf,
 * the tens with their unit (vingt-deux, trente et un), soixante-dix to soixante-dix-neuf, quatre-vingts to quatre-vingt-dix-neuf, the
 * hundreds (cent, deux cents) and the thousands (mille, deux mille). `end` is the index after the phrase; 「deux trois」 is two numbers.
 */
function numberPhrase(words: string[], i: number): { value: number; end: number } | null {
  let total = 0;
  let current = 0;
  let last: Part = 'start';
  let any = false;
  let j = i;
  for (; j < words.length; j++) {
    const w = words[j]!;
    if (w === 'et') {
      // 「vingt et un」, 「soixante et onze」: 「et」 between the tens and un, une or onze; any other 「et」 ends the number
      const nx = words[j + 1];
      if (last === 'tens' && (nx === 'un' || nx === 'une' || nx === 'onze')) continue;
      break;
    }
    const v = VALUE.get(w);
    if (v === undefined) break;
    if (v === 1000) {
      if (total) break;
      total = (current || 1) * 1000;
      current = 0;
      last = 'start';
    } else if (v === 100) {
      // 「cent」, 「deux cents」: once, alone or after a unit from two to nine
      if (!(last === 'start' && current === 0) && !(last === 'unit' && current >= 2 && current <= 9)) break;
      current = (current || 1) * 100;
      last = 'hundred';
    } else if (v === 20 && last === 'unit' && current % 100 === 4) {
      // 「quatre-vingts」: four twenties
      current += 76;
      last = 'tens';
    } else if (v >= 20) {
      if (last !== 'start' && last !== 'hundred') break;
      current += v;
      last = 'tens';
    } else if (v >= 10) {
      // 「dix」 to 「seize」: alone, or after soixante and quatre-vingt (soixante-dix, soixante et onze, quatre-vingt-douze)
      const sixtyOrEighty = last === 'tens' && (current % 100 === 60 || current % 100 === 80);
      if (last !== 'start' && last !== 'hundred' && !sixtyOrEighty) break;
      current += v;
      last = v === 10 ? 'dix' : 'teen';
    } else {
      // zéro to neuf: alone, after the tens (vingt-deux, quatre-vingt-un) or after dix (dix-sept)
      if (ARTICLES.has(w) && !any && words[j + 1] !== undefined && !/^(?:euros?|centimes?|mille)$/.test(words[j + 1]!)) break;
      if (v === 0 && any) break;
      const fits = last === 'start' || last === 'hundred' || (last === 'tens' && current % 10 === 0) || (last === 'dix' && v >= 7);
      if (!fits) break;
      current += v;
      last = 'unit';
    }
    any = true;
  }
  return any ? { value: total + current, end: j } : null;
}

/** an amount in digits once its thousands are joined: 2, 2,50, 2.50, 1234,56 */
const DIGITS = /^\d+(?:[.,]\d{1,2})?$/;

/** the number at words[i]: digits, or a phrase of number words */
function numberAt(words: string[], i: number): { value: number; end: number; digits: boolean } | null {
  const w = words[i]!;
  if (DIGITS.test(w)) return { value: Number(w.replace(',', '.')), end: i + 1, digits: true };
  const p = numberPhrase(words, i);
  return p ? { ...p, digits: false } : null;
}

/**
 * Every number in a French utterance, in order: digits (2, 2,50, 1 234,56) and words (deux, soixante-dix, quatre-vingt-dix-neuf). A price
 * counts as one number however it is said: 「deux euros cinquante」, 「deux euros et cinquante centimes」, 「deux cinquante」, 「2,50 €」,
 * 「2€50」 → 2.5; 「cinquante centimes」 → 0.5; 「un euro vingt」 → 1.2. The text comes back as it was.
 */
export function parseFrenchNumbers(text: string): { text: string; numbers: number[] } {
  const words = text
    .normalize('NFKC')
    .toLowerCase()
    // digits grouped with a space (1 234,56 €): one number
    .replace(/(\d)\s(?=\d{3}(?!\d))/g, '$1')
    // 2€50: the cents after the sign
    .replace(/(\d)\s*€\s*(\d{2})(?!\d)/g, '$1,$2 euros ')
    .replace(/€\s*(\d[\d.,]*\d|\d)/g, '$1 euros ')
    .replace(/(\d)\s*€/g, '$1 euros')
    .split(/[^\p{L}\p{N}\p{M},.]+/u)
    .map((w) => unaccent(w.replace(/^[,.]+|[,.]+$/g, '')))
    .filter(Boolean);
  const numbers: number[] = [];
  /** cents after a price in euro: 「(et) cinquante (centimes)」, in words or two digits; under ten only with their word (deux euros cinq centimes) */
  const centsAt = (k: number): { value: number; end: number } | null => {
    const start = words[k] === 'et' ? k + 1 : k;
    if (start >= words.length) return null;
    const c = /^\d{1,2}$/.test(words[start]!) ? { value: Number(words[start]), end: start + 1 } : numberPhrase(words, start);
    if (!c || c.value >= 100) return null;
    const named = CENTS.test(words[c.end] ?? '');
    if (c.value < 10 && !named) return null;
    return { value: c.value, end: named ? c.end + 1 : c.end };
  };
  for (let i = 0; i < words.length; ) {
    const n = numberAt(words, i);
    if (!n) {
      i++;
      continue;
    }
    const { value, end } = n;
    const next = words[end];
    if (next && CENTS.test(next)) {
      numbers.push(Math.round(value) / 100);
      i = end + 1;
      continue;
    }
    if (next && EURO.test(next)) {
      const c = Number.isInteger(value) ? centsAt(end + 1) : null;
      if (c) {
        numbers.push(Math.round(value * 100 + c.value) / 100);
        i = c.end;
        continue;
      }
      numbers.push(value);
      i = end + 1;
      continue;
    }
    // 「deux cinquante」: euros and cents, said the short way
    if (!n.digits && value < 100 && end < words.length && !DIGITS.test(words[end]!)) {
      const c = numberPhrase(words, end);
      if (c && c.value >= 10 && c.value < 100) {
        numbers.push(Math.round(value * 100 + c.value) / 100);
        i = c.end;
        continue;
      }
    }
    numbers.push(value);
    i = end;
  }
  return { text, numbers };
}

/**
 * A price in cents as France writes and says it: 250 → 2,50 € / deux euros cinquante; 300 → trois euros; 100 → un euro; 205 → deux
 * euros cinq centimes; 50 → cinquante centimes; 123456 → 1 234,56 €.
 */
export function euroTextFr(cents: number): { written: string; words: string; en: string; ar: string } {
  if (!Number.isInteger(cents) || cents < 0 || cents > 99_999_999) throw new RangeError(`euroTextFr: ${cents} cents`);
  const e = Math.floor(cents / 100);
  const c = cents % 100;
  const grouped = String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const written = `${grouped},${String(c).padStart(2, '0')} €`;
  const centimes = (n: number) => `${frenchNumber(n)} ${n === 1 ? 'centime' : 'centimes'}`;
  // the cents after the euros without their word (deux euros cinquante), except under ten (deux euros cinq centimes)
  const after = c >= 10 ? ` ${frenchNumber(c)}` : c ? ` ${centimes(c)}` : '';
  const words = e === 0 ? (c ? centimes(c) : 'zéro euro') : `${frenchNumber(e)} ${e === 1 ? 'euro' : 'euros'}${after}`;
  const plain = `${e.toLocaleString('en-US')}.${String(c).padStart(2, '0')}`;
  return { written, words, en: `€${plain}`, ar: `${plain} يورو` };
}

// ---------- a name, a country ----------

/**
 * words that follow 「je suis」 or 「moi, c’est」 without being a name: a preposition (je suis de Paris), a job, a nationality, a feeling,
 * in both genders; and the words a bare answer may be that are no name (Merci. Bonjour.)
 */
const NOT_A_NAME = new Set([
  'de', 'du', 'des', 'un', 'une', 'le', 'la', 'les', 'en', 'au', 'aux', 'a', 'tres', 'trop', 'ici', 'bien', 'pas', 'ne', 'plus', 'moi',
  'toi', 'lui', 'elle', 'nous', 'vous', 'sur', 'dans', 'avec', 'pour', 'chez', 'content', 'contente', 'ravi', 'ravie', 'enchante',
  'enchantee', 'heureux', 'heureuse', 'desole', 'desolee', 'pret', 'prete', 'fatigue', 'fatiguee', 'malade', 'nouveau', 'nouvelle',
  'etudiant', 'etudiante', 'eleve', 'professeur', 'professeure', 'prof', 'medecin', 'docteur', 'ingenieur', 'ingenieure', 'infirmier',
  'infirmiere', 'cuisinier', 'cuisiniere', 'serveur', 'serveuse', 'touriste', 'etranger', 'etrangere', 'arabe', 'egyptien', 'egyptienne',
  'marocain', 'marocaine', 'algerien', 'algerienne', 'tunisien', 'tunisienne', 'syrien', 'syrienne', 'libanais', 'libanaise', 'saoudien',
  'saoudienne', 'jordanien', 'jordanienne', 'irakien', 'irakienne', 'palestinien', 'palestinienne', 'soudanais', 'soudanaise', 'turc',
  'turque', 'francais', 'francaise', 'anglais', 'anglaise', 'americain', 'americaine', 'allemand', 'allemande', 'espagnol', 'espagnole',
  'italien', 'italienne', 'japonais', 'japonaise', 'chinois', 'chinoise', 'vegetarien', 'vegetarienne', 'celibataire', 'oui', 'non',
  'ok', 'merci', 'bonjour', 'bonsoir', 'salut', 'pardon', 'bon', 'bonne', 'ca', 'cela', 'ce', 'voila', 'parti', 'partie',
]);

/** Pulls a name out of 「Je m’appelle Sam」, 「Moi, c’est Sam」, 「Je suis Sam」, 「Mon prénom est Sam」 or a bare 「Sam.」 (the answer to 「Tu t’appelles comment ?」). */
export function captureFrenchName(text: string): string | null {
  const t = text
    .normalize('NFKC')
    .trim()
    .replace(/^(?:bonjour|bonsoir|salut|coucou|oui|alors|enchantée?|enchantee?)[\s,!.]+/iu, '');
  const m =
    /(?:je\s+m['’]?\s*appelle|moi\s*,?\s*c['’]?\s*est|mon\s+(?:pr[ée]nom|nom)\s*,?\s*(?:est|c['’]?\s*est)|je\s+suis|appel(?:le|ez)[-\s]moi)\s+([\p{L}'’-]+(?:\s+[\p{L}'’-]+)?)/iu.exec(t) ??
    /^([\p{Lu}][\p{L}'’-]*)[.!]?$/u.exec(t);
  if (!m) return null;
  const name = properNoun(m[1]!);
  const first = name.split(/\s+/)[0]!;
  // the first word decides: 「je suis de Paris」 and 「je suis d’Égypte」 are where from, 「je suis étudiante」 a job
  if (!name || name.length > 24 || NOT_A_NAME.has(unaccent(first.toLowerCase())) || /^(?:[cdjlmnst]|qu)['’]/iu.test(first)) return null;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** places said after 「de」 that are no country: 「je viens d’ici」, 「je suis de Paris」, 「de rien」 */
const NOT_A_COUNTRY = new Set(['ici', 'la', 'paris', 'loin', 'rien', 'chez', 'coin', 'quartier', 'bonne', 'retour', 'nouveau', 'temps', 'toute', 'tout']);

/**
 * Pulls a country out of 「Je viens d’Égypte」, 「Je suis du Maroc」 or a bare 「Des États-Unis.」, with its preposition, as it reads
 * after a friend's 「Ah, tu viens …」: d’Égypte, du Maroc, de Syrie, des États-Unis. A learner's 「de l’Égypte」, 「de la Syrie」 or 「de le
 * Maroc」 is said back the usual way (d’Égypte, de Syrie, du Maroc).
 */
export function captureFrenchCountry(text: string): string | null {
  const t = text.normalize('NFKC').trim();
  for (const m of t.matchAll(COUNTRY)) {
    const place = properNoun(m[2]!);
    if (NOT_A_COUNTRY.has(unaccent(place.split(' ')[0]!.toLowerCase()))) continue;
    const country = place.charAt(0).toUpperCase() + place.slice(1);
    const said = unaccent(m[1]!.toLowerCase()).replace(/['’]/g, ' ').replace(/\s+/g, ' ').trim();
    const prep = said === 'du' || said === 'de le' ? 'du ' : said === 'des' || said === 'de les' ? 'des ' : /^[aeiouy]/i.test(unaccent(country)) ? 'd’' : 'de ';
    return `${prep}${country}`;
  }
  return null;
}

/** 「(je) viens / suis / originaire」 or a bare answer, the preposition (de, d’, du, des; de l’, de la…), the place and maybe a second word */
const COUNTRY =
  /(?:^|\b(?:viens|venons|suis|originaire)\s+|^moi\s*,?\s*(?:je\s+viens\s+)?)(de\s+(?:l['’]\s*|la\s+|le\s+|les\s+)?|d['’]\s*|du\s+|des\s+)([\p{L}-]+(?:\s+(?:d['’])?[\p{L}-]+)?)/giu;
