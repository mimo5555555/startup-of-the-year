// The word list's search. A learner types without the marks the dictionary has: 「مرحبا」 must find 「مرحبًا」 (manual test: it found
// nothing), 「privet」 finds 「privét」, 「cafe」 finds 「café」. The Japanese itself is matched as typed (dropping marks would make
// か find が).

/**
 * Arabic folded the way Arabic search usually is: no harakat or tanween (fatha, damma, kasra, shadda, sukun, superscript alef, Quranic
 * marks), no tatweel, one alef for آ أ إ ٱ, ى as ي, ة as ه.
 */
export function foldArabic(s: string): string {
  return s
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647');
}

/** Latin and Cyrillic folded: lower case, accents and stress marks dropped. */
export const foldLatin = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

interface Searchable {
  s: string;
  rom: string;
  meaning: { en?: string; ar?: string };
}

/** Whether a saved word matches what was typed: its surface as typed, its reading and English meaning without accents, its Arabic meaning folded. */
export function searchMatches(query: string, v: Searchable): boolean {
  const k = query.trim().toLowerCase();
  if (!k) return true;
  const latin = foldLatin(k);
  const arabic = foldArabic(k);
  return (
    v.s.toLowerCase().includes(k) ||
    foldLatin(v.rom).includes(latin) ||
    foldLatin(v.meaning.en ?? '').includes(latin) ||
    (!!arabic && foldArabic(v.meaning.ar ?? '').includes(arabic))
  );
}
