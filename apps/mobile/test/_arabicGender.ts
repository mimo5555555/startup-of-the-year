// The Arabic words that address the reader as a man or as a woman: imperatives and second-person verbs, both forms of each (either one
// picks a gender). For the tests that check a text never guesses the player's gender (GAME_DESIGN §8.5). A possessive suffix («مشترياتك»)
// is written the same for both and is not listed.
export const GENDERED = new Set([
  'احصل', 'احصلي', 'استخدم', 'استخدمي', 'حاول', 'حاولي', 'واصل', 'واصلي', 'اطلب', 'اطلبي', 'أدخل', 'أدخلي', 'ادخل', 'احفظ', 'احفظي',
  'انسخ', 'انسخي', 'تحقق', 'تحققي', 'راسل', 'راسلي', 'اشتر', 'اشتري', 'اسأل', 'اسألي', 'اضغط', 'اضغطي', 'اختر', 'اختاري', 'اكتب', 'اكتبي',
  'تدفع', 'تدفعين', 'تعود', 'تعودين', 'تكسب', 'تكسبها', 'تكسبين', 'تريد', 'تريدين', 'تستطيع', 'تستطيعين', 'تحتاج', 'تحتاجين', 'أنتَ', 'أنتِ',
  'راجع', 'راجعي', 'تواصل', 'تواصلي', 'اقرأ', 'اقرئي', 'احتفظ', 'احتفظي', 'شارك', 'شاركي', 'تشارك', 'تشاركين', 'اتصل', 'اتصلي', 'أرسل',
  'أرسلي', 'ارسل', 'تأكد', 'تأكدي', 'افتح', 'افتحي', 'العب', 'العبي', 'تلعب', 'تلعبين', 'تشتري', 'تشترين', 'توافق', 'توافقين', 'تملك', 'تملكين',
]);

/** The words in `texts` that guess the reader's gender (harakat dropped, a leading و or ف peeled off), as "where: word". */
export function genderedWords(texts: Record<string, string> | readonly string[]): string[] {
  const entries = Array.isArray(texts) ? texts.map((v, i) => [String(i), v] as const) : Object.entries(texts);
  const bad: string[] = [];
  for (const [where, text] of entries) {
    for (const w of text.replace(/[ً-ْ]/g, '').split(/[^\p{L}]+/u).filter(Boolean)) {
      const bare = w.length > 3 && /^[وف]/.test(w) && GENDERED.has(w.slice(1)) ? w.slice(1) : w;
      if (GENDERED.has(bare)) bad.push(`${where}: ${w}`);
    }
  }
  return bad;
}
