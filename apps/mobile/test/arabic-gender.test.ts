import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * docs/GAME_DESIGN.md §8.5 "Arabic gender": the app's own Arabic never guesses the player's gender. No imperative and no
 * second-person verb aimed at the player, in either form: «اكتب» and «تريد» say "man" as surely as «اكتبي» and «تريدين»
 * say "woman". The strings use a verbal noun, the passive, «يمكن» or «يُرجى» + verbal noun instead (see strings/goen-pay.ts).
 * The possessive «ـك» and the unvowelled past («قلت») read the same for both, so they stay. NPC lines (Gloss.arF,
 * profile.arAddress) are a separate matter and do not live in these files.
 */

const words = (s: string) => s.trim().split(/\s+/);

/**
 * Written as they read once the harakat are stripped. Grow the list when a sweep finds a new word. Left out on purpose,
 * because they are everyday words too: غير "other", بدل "instead", رتب "ranks", شغل "work", فعل "verb", وصل "receipt",
 * قدم "foot", نزل "inn", ابن "son", أنه "that he", تعلم "learning", تسوق "shopping", تخطي "skipping", غني "rich",
 * كوني "my being", ألقي "I throw", تنس "tennis", and تبدأ, تعمل, تكون, which also mean "it starts, works, will be".
 */
const GENDERED = new Set([
  // imperatives: masculine, then feminine
  ...words(`
    ابحث ابحثي  ابتسم ابتسمي  ابدأ ابدئي  ابق ابقي  اترك اتركي  اتصل اتصلي  اجعل اجعلي  اجعلها اجعليها  احجز احجزي
    احصل احصلي  احفظ احفظي  احفظها احفظيها  اختبر اختبري  اختر اختاري  اخلع اخلعي  ادخل ادخلي  ادع ادعي  ادفع ادفعي
    اذهب اذهبي  ارجع ارجعي  اركب اركبي  ارفع ارفعي  ارم ارمي  استخدم استخدمي  استرح استريحي  استعد استعدي  استمتع استمتعي
    استمع استمعي  اسأل اسألي  اسحب اسحبي  اسمح اسمحي  اسمع اسمعي  اشتر اشتري  اشكر اشكري  اشكره اشكريه  اصعد اصعدي
    اضغط اضغطي  اطلب اطلبي  اعرض اعرضي  اعمل اعملي  افتح افتحي  افتحها افتحيها  افعل افعلي  اقترب اقتربي  اقرأ اقرئي
    اقض اقضي  اكتب اكتبي  اكتبها اكتبيها  اكسب اكسبي  البس البسي  البسه البسيه  الصق الصقي  الصقه الصقيه  المس المسي
    امسح امسحي  امش امشي  انتبه انتبهي  انتظر انتظري  انحن انحني  انس انسي  انسخ انسخي  انطق انطقي  انطقها انطقيها
    انظر انظري  انقر انقري
    أجب أجيبي  أخبر أخبري  أدخل أدخلي  أرسل أرسلي  أرني أريني  أزل أزيلي  أضف أضيفي  أضفها أضيفيها  أطفئ أطفئي
    أظهر أظهري  أعد أعيدي  أكد أكدي  أكمل أكملي  أنفق أنفقي  تابع تابعي  تأكد تأكدي  تحدث تحدثي  تحقق تحققي  تدرب تدربي
    تذكر تذكري  ترجم ترجمي  تعال تعالي  تفضل تفضلي  تكلم تكلمي  تمن تمني  جرب جربي  حاول حاولي  خذ خذي  دع دعي  دعني دعيني  راجع راجعي
    راسل راسلي  ركز ركزي  زر زوري  ساعد ساعدي  سلمها سلميها  شارك شاركي  شاهد شاهدي  صفق صفقي  ضع ضعي  ضعه ضعيه
    ضعها ضعيها  عد عودي  عدل عدلي  قرر قرري  قل قولي  قلها قوليها  لاحظ لاحظي  مرر مرري  مررها مرريها  واصل واصلي
  `),
  // one form only, where the other is an everyday word (see above)
  ...words('تخط ألق غن كن رتبي ثبتي'),
  // words that describe or address the player
  ...words('مستعد مستعدة عالق عالقة مبتدئ مبتدئة عزيزي عزيزتي'),
  // second person (present, subjunctive, jussive): masculine, feminine, feminine without its ن
  ...words(`
    تأخذ تأخذين تأخذي  تبحث تبحثين تبحثي  تبدئين تبدئي  تترك تتركين تتركي  تتجول تتجولين تتجولي  تتحدث تتحدثين تتحدثي
    تتدرب تتدربين تتدربي  تتردد تترددين تترددي  تتعرف تتعرفين تتعرفي  تتعلم تتعلمين تتعلمي  تتعلمها تتعلمينها تتعلميها
    تتصل تتصلين تتصلي  تتكلم تتكلمين تتكلمي  تتمكن تتمكنين تتمكني  تتمنى تتمنين تتمني  تتمناه تتمنينه تتمنيه  تجد تجدين تجدي
    تجرب تجربين تجربي  تحب تحبين تحبي  تحبه تحبينه تحبيه  تحتاج تحتاجين تحتاجي  تحتفظ تحتفظين تحتفظي  تحصل تحصلين تحصلي  تحفظ تحفظين تحفظي
    تخاف تخافين تخافي تخف  تخجل تخجلين تخجلي  تختار تختارين تختاري  تخسر تخسرين تخسري  تدفع تدفعين تدفعي  تذهب تذهبين تذهبي
    تركب تركبين تركبي  تركبها تركبينها تركبيها  ترغب ترغبين ترغبي  تريد تريدين تريدي  تزور تزورين تزوري  تستخدم تستخدمين تستخدمي
    تستطيع تستطيعين تستطيعي  تستعد تستعدين تستعدي  تستمتع تستمتعين تستمتعي  تسمح تسمحين تسمحي  تسمع تسمعين تسمعي
    تشاء تشائين تشائي  تشاهد تشاهدين تشاهدي  تشتري تشترين  تشتريه تشترينه  تشعر تشعرين تشعري  تصل تصلين تصلي
    تصيبها تصيبينها تصيبيها  تضع تضعين تضعي  تضغط تضغطين تضغطي  تعرف تعرفين تعرفي  تعملين تعملي  تعود تعودين تعودي
    تغادر تغادرين تغادري  تغني تغنين  تفعل تفعلين تفعلي  تفهم تفهمين تفهمي  تقترب تقتربين تقتربي  تقرأ تقرئين تقرئي
    تقلق تقلقين تقلقي  تقول تقولين تقولي  تقوله تقولينه تقوليه  تقولها تقولينها تقوليها  تكتب تكتبين تكتبي  تكسب تكسبين تكسبي
    تكسبها تكسبينها تكسبيها  تكونين تكوني  تلتقط تلتقطين تلتقطي  تلعب تلعبين تلعبي  تلمس تلمسين تلمسي  تملك تملكين تملكي
    تملكه تملكينه تملكيه  تمرر تمررين تمرري  تمررها تمررينها تمرريها  تنال تنالين تنالي  تنتظر تنتظرين تنتظري  تنسى تنسين تنسي
    تنطق تنطقين تنطقي  تنظر تنظرين تنظري  تنقر تنقرين تنقري  تنهي تنهين  تود تودين تودي
  `),
]);

/** Words that guess only with their harakat on: «أنتَ / أنتِ» and a vowelled «ـكَ / ـكِ» (لكَ، غرفتكِ). */
const VOWELLED = /(?:^أنت|ك)[\u064E\u0650]$/u; // fatha or kasra
/** …and the few words that end in a ك of their own. */
const OWN_KAF = new Set(words('ذلك تلك هناك هنالك كذلك'));

/**
 * Genuinely ambiguous words, allowed in one string each: the key, then the words it may use. Each needs a reason.
 * The last test fails when an entry is no longer needed.
 */
const ALLOW: Record<string, string[]> = {};

const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g; // tanwin, short vowels, shadda, sukun, dagger alif, tatweel

/** The word, then the word without a و/ف "and, so" in front (longer words only: «وصل» is a word of its own), with a
 *  leading إ read as ا («إضغط» is a common spelling of «اضغط»), and without a future س or a «ل» "so that" in front of
 *  a تـ verb («ستكسب»، «لتحصل»). */
function forms(w: string): string[] {
  const out = new Set([w]);
  if (w.length > 3 && /^[وف]/.test(w)) out.add(w.slice(1));
  for (const f of [...out]) {
    if (f.startsWith('إ')) out.add(`ا${f.slice(1)}`);
    if (f.length > 3 && /^[سل]ت/.test(f)) out.add(f.slice(1));
  }
  return [...out];
}

/** Every word in `text` that guesses the reader's gender, as written. */
function gendered(text: string): string[] {
  const hits: string[] = [];
  for (const raw of text.normalize('NFC').split(/[^\p{L}\p{M}]+/u).filter(Boolean)) {
    const w = raw.replace(HARAKAT, '');
    if (forms(w).some((f) => GENDERED.has(f)) || (VOWELLED.test(raw.replace(/\u0640/g, '')) && !OWN_KAF.has(w))) hits.push(raw);
  }
  return hits;
}

const STRINGS_DIR = new URL('../src/strings/', import.meta.url);
const FILES = readdirSync(fileURLToPath(STRINGS_DIR)).filter((f) => f.endsWith('.ts')).sort();

/** Every Arabic UI string: the `ar` of each strings/*.ts, keyed `file key`, and any Arabic literal in src/i18n*. */
async function arabicStrings(): Promise<Array<[where: string, key: string, text: string]>> {
  const out: Array<[string, string, string]> = [];
  for (const f of FILES) {
    const mod = (await import(/* @vite-ignore */ new URL(f, STRINGS_DIR).href)) as { ar?: Record<string, string> };
    expect(Object.keys(mod.ar ?? {}).length, `${f} exports its Arabic as ar`).toBeGreaterThan(0);
    for (const [k, v] of Object.entries(mod.ar ?? {})) out.push([f, k, v]);
  }
  const src = new URL('../src/', import.meta.url);
  for (const f of readdirSync(fileURLToPath(src)).filter((n) => /^i18n.*\.tsx?$/.test(n))) {
    const code = readFileSync(new URL(f, src), 'utf8');
    for (const m of code.matchAll(/(['"`])((?:(?!\1)[^\n])*[؀-ۿ](?:(?!\1)[^\n])*)\1/g)) out.push([f, `literal ${m[2]}`, m[2]]);
  }
  return out;
}

describe('the gender guard (§8.5)', () => {
  it('finds imperatives and second-person verbs in both forms, behind و/ف/س/ل and under the harakat', () => {
    expect(gendered('اكتبي رسالتك، ثم اضغطْ «إرسال».')).toEqual(['اكتبي', 'اضغطْ']);
    expect(gendered('وستحصلين على ¥{n} إن تريد، فإضغط هنا لتكسب')).toEqual(['وستحصلين', 'تريد', 'فإضغط', 'لتكسب']);
    expect(gendered('أنتَ هنا. أنتِ هنا. هذا لكِ')).toEqual(['أنتَ', 'أنتِ', 'لكِ']);
    // neutral: verbal nouns, passives, the possessive, the unvowelled past and «أنت», short words that only start with و
    expect(gendered('كتابة رسالتك، ثم الضغط على «إرسال». يُكتب هنا. هل وصلت؟ أنت هنا، لكن ذلكَ وعد.')).toEqual([]);
  });
});

describe('the app’s own Arabic', () => {
  it('never guesses the player’s gender: no imperative or second-person verb aimed at the player (GAME_DESIGN §8.5)', async () => {
    const bad: string[] = [];
    for (const [f, k, v] of await arabicStrings()) {
      const hits = gendered(v).filter((w) => !(ALLOW[k] ?? []).includes(w));
      if (hits.length) bad.push(`${f} ${k}: ${hits.join(' ')}`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps the allow-list short: every entry still names a key that needs it', async () => {
    const all = new Map((await arabicStrings()).map(([, k, v]) => [k, v]));
    const stale = Object.entries(ALLOW).flatMap(([k, ws]) => ws.filter((w) => !gendered(all.get(k) ?? '').includes(w)).map((w) => `${k}: ${w}`));
    expect(stale).toEqual([]);
  });
});
