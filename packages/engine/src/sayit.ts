// 「Say it your way」 in the European towns: a learner types or says something in English or Arabic, and the town's line that says it is found. Nothing is
// translated word by word. Every answer is a line somebody wrote: a reply option of a conversation, an everyday line of the town, or the line for one
// thing (`TownSpeech`, packages/content/src/townspeech). So it is good Spanish, Dutch, German or Russian, or there is no answer, and the learner is told
// so. What the line means is given with it whenever it says something else than the learner did.
import { COUNTRIES, SAYINGS, type Character, type Country, type L1, type LexEntry, type Line, type SayingId, type Scenario, type SceneNode, type Suggestion, type TownSpeech, type Vars } from '@lw/content';
import { matchNodeIntent, type TargetLanguage } from './matching';
import { normAr, normEn } from './normalize';
import type { TranslationResult } from './translator';

/** What a town gives this reader: its own lines, its conversations (every reply option is a line with its meaning), and which are held with strangers. */
export interface TownTalk {
  speech: TownSpeech;
  scenarios: readonly Scenario[];
  polite(scenarioId: string): boolean;
  /** its dictionary: whether a word is English or a name shows in the meanings */
  words: readonly LexEntry[];
  /** the people who are spoken to: 「Hi Lucía」 is a greeting, and nothing about Lucía */
  people: readonly Character[];
}

/** The moment something is said at: a reply option on the table comes first, and a friend is spoken to in other words than a stranger. */
export interface SayAt {
  scenario?: Scenario;
  nodeId?: string;
  flags?: Readonly<Record<string, boolean>>;
  /** the listener is a stranger (the formal 「you」); a friend when false */
  polite?: boolean;
  /** what the conversation's own variables are now: a reply option with {gift} in it can be said while there is one */
  vars?: Vars;
  /** a price was told a moment ago: 「And the omelette?」 asks for the next one */
  priced?: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// Reading English and Arabic
// ---------------------------------------------------------------------------------------------------------------

const table = (pairs: string): Record<string, string> => Object.fromEntries(pairs.split(/\s+/).flatMap((p) => {
  const [to, from] = p.split('=');
  return from.split(',').map((w) => [w, to] as const);
}));
const list = (words: string): ReadonlySet<string> => new Set(words.split(/\s+/));

/** numbers in words, as digits */
const EN_NUMBERS = table(
  '0=zero 1=one 2=two 3=three 4=four 5=five 6=six 7=seven 8=eight 9=nine 10=ten 11=eleven 12=twelve 13=thirteen 14=fourteen 15=fifteen 16=sixteen 17=seventeen 18=eighteen 19=nineteen 20=twenty 30=thirty 40=forty 50=fifty 60=sixty 70=seventy 80=eighty 90=ninety',
);
const AR_NUMBERS = table(
  '1=واحد,واحده 2=اثنان,اثنين,اثنتان,اثنتين,اتنين,تنين,ثنين 3=ثلاثه,ثلاث,تلاته,تلات 4=اربعه,اربع 5=خمسه,خمس 6=سته,ست 7=سبعه,سبع 8=ثمانيه,ثماني,ثمان,تمانيه,تمنيه,تمن 9=تسعه,تسع 10=عشره,عشر',
);
/** the hours of the clock in Arabic (「الثامنة」) */
const AR_HOURS = table('h1=واحده h2=ثانيه,تانيه h3=ثالثه,تالته h4=رابعه h5=خامسه h6=سادسه h7=سابعه h8=ثامنه,تامنه h9=تاسعه h10=عاشره h11=حاديه');
/** one word for the ways in which Arabic is spoken from Cairo to the Gulf */
const AR_SAME = table(
  'مايه=ماء,ميه,مويه,مي,مياه شي=شيء,شييا,شيا,حاجه ماذا=ايش,شو,ايه,وش,اش اين=وين,فين غدا=بكره,بكرا اليوم=النهارده,انهارده الان=دلوقتي,هلا,الحين,هلق,هسه الاثنين=الاتنين الثلاثاء=التلات,الثلاثا,التلاتاء الاربعاء=الاربع,الاربعا جيد=كويس,منيح,زين كثير=كتير احب=بحب,حب عيش=خبز صديق=صاحب ليس=مش,مو,موش الذي=اللي الم=يولمني,وجعاني,واجعني,يوجعني,بيوجعني,بتوجعني,توجعني,تولمني,وجع,الام راس=راسي,دماغ,دماغي حلق=حلقي,زوري,زور بطن=بطني نصف=نص جبن=جبنه بطاطا=بطاطس يوميه=ليوم دونر=دونير'
    // at the counter
    + ' كوب=كوبايه,كبايه,كاسه,كاس حليب=لبن برتقال=برتقان,بردقان برتقالي=برتقاني طماطم=بندوره,قوطه,طماطه فراوله=فريز حساء=شوربه,شربه,شوربا دجاج=فراخ,جاج,فرخه مقليه=محمره,مقلي كعك=كيك,كيكه,كعكه,تورته,جاتوه فطيره=تارت,تارته,فطير طاوله=ترابيزه,طربيزه,تربيزه تذكره=تيكت,تذاكر رساله=جواب,خطاب,مكتوب طرد=باكدج,باكيج هديه=كادو سعال=كحه زكام=رشح,انفلونزا التهاب=ملتهب,محتقن,احتقان كره=كوره,بوله,سكوب بسكويت=بسكوت,كونو,كون زهور=ورود,ازهار'
    + ' نقدا=نقدي,نقد,كاش بطاقه=كارت,كرت,كارد,فيزا كم=كام,قديش,شقد سعر=ثمن,تمن سعره=ثمنه,تمنه سعرها=ثمنها,تمنها'
    // what one wears, and its colours and sizes
    + ' حذاء=جزمه,جزم,كوتشي,كوتش,شوز,احذيه معطف=بالطو,كوت جاكيت=جاكت,جاكته,جكيت بنطال=بنطلون,سروال كنزه=بلوفر,سويتر,هودي قبعه=كاب,طاقيه,برنيطه,كاسكيت وشاح=شال,كوفيه,سكارف,لفحه,ايشارب مقاس=مقاسي,مقاسك,سايز وسط=متوسط,ميديم,ميديوم كبير=لارج صغير=سمول,زغير احمر=حمراء,حمرا ازرق=زرقاء,زرقا اخضر=خضراء,خضرا اصفر=صفراء,صفرا اسود=سوداء,سودا,ساده ابيض=بيضاء,بيضا بنفسجي=موف,ليلكي'
    + ' مصباح=لمبه,اباجوره دراجه=عجله,بسكليت,بسكليته كيف=ازاي,شلون ثم=وبعدين,وبعدها نصف=ونصف,ونص,والنصف,والنص باقه=بوكيه متي=امتي,ايمتي لماذا=ليه,ليش هنا=هون اخذ=اخد اصدقاء=اصحاب,صحاب عمل=شغل الاحد=الحد',
);

const words = (s: string): string[] => s.split(' ').filter(Boolean);

/** English as it is compared: lower case, no short forms, no articles, no punctuation; numbers are digits. */
export function tidyEn(input: string): string {
  const s = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\bcan(?:'t|t| not)\b/g, 'cannot')
    .replace(/\bwon'?t\b/g, 'will not')
    .replace(/\b(do|does|did|is|are|was|were|has|have|had|could|would|should|must|need)n'?t\b/g, '$1 not')
    .replace(/\bi'?m\b/g, 'i am')
    .replace(/\blet'?s\b/g, 'let us')
    .replace(/\b(it|that|there|here|what|where|how|who|when|he|she|name|everything|all)'s\b/g, '$1 is')
    .replace(/\b(it|that|what|where|how|there|here)s\b/g, '$1 is')
    .replace(/'ll\b/g, ' will')
    .replace(/'ve\b/g, ' have')
    .replace(/'re\b/g, ' are')
    .replace(/'d\b/g, ' would')
    .replace(/\bive\b/g, 'i have')
    .replace(/\b(you|they)re\b/g, '$1 are')
    .replace(/'s\b/g, '')
    .replace(/\bo'? ?clock\b/g, 'oclock')
    .replace(/\b([ap])\.? ?m\b\.?/g, '$1m')
    .replace(/\bt[- ]?shirt(s?)\b/g, 'tshirt$1')
    .replace(/\bfrench fries\b/g, 'fries')
    // the way, said in one way: 「go straight ahead」, 「turn left」, 「the first street on your right」
    .replace(/\b(?:(?:go|walk|keep|keep going|continue|carry|head) )?straight(?: (?:on|ahead|forward|along))?\b/g, 'straight on')
    .replace(/\b(?:(?:turn|go|take|make|walk|head|bear|keep) (?:(?:to |on )?(?:the |your |a ))?|(?:to|on) (?:the|your) )(left|right)(?: (?:hand )?side)?\b(?! (?:now|away|here|there|ahead))/g, 'on the $1')
    .replace(/\b(?:(?:take|at|in|into) )?(?:the )?(?:first|second|third|next) (?:street|road|turn|turning|corner|lane) (?=on the (?:left|right)\b)/g, '')
    // 「too large」 is how it fits, and 「a large, please」 the size
    .replace(/\btoo large\b/g, 'too big')
    .replace(/\b(?:an?|in|size) (?:size )?(s|m|l|small|medium|large)(?= size$| please$| one$|$)/g, (_, size: string) => `size ${size[0]}`)
    .replace(/\bok\b/g, 'okay')
    .replace(/\balright\b/g, 'all right')
    .replace(/\b(?:pls|plz)\b/g, 'please')
    .replace(/\bthx\b/g, 'thanks')
    .replace(/\bu\b/g, 'you')
    .replace(/\bgimme\b/g, 'give me')
    .replace(/\bgotta\b/g, 'have to')
    .replace(/\bi (?:have |think i )?(?:just )?(?:have )?(?:caught|picked up) (?=a |the )/g, 'i have ')
    .replace(/\b(?:may|could|might) (i|we)\b/g, 'can $1')
    // what hurts, said in one way: 「a headache」, 「my head hurts」, 「a sore throat」
    .replace(/\b(head|stomach|belly|tooth|back|ear)[- ]?aches?\b/g, '$1 pain')
    // 「a coffee, that's it」, which is no 「yes, that's it」
    .replace(/^(?!(?:yes|yeah|yep|right|exactly|okay|oh|ah) that is it)(.+) (?:and )?that is it(?=[,.!]? (?:thanks|thank you)[.!]?$|[.!]?$)/, '$1 that is all')
    .replace(/\bsore (throat|head|back)\b/g, '$1 pain')
    .replace(/\bmy (\w+) (?:hurts?|aches?|(?:is|are) (?:sore|hurting|aching))\b/g, '$1 pain')
    .replace(/\bpain in (?:my|the) (\w+)\b/g, '$1 pain')
    .replace(/(\d)(?=[a-z])/g, '$1 ');
  const out: string[] = [];
  for (const w of words(normEn(s))) {
    const n = EN_NUMBERS[w] ?? w;
    const last = out[out.length - 1];
    // 「fifty five」 is one number
    if (/^[1-9]$/.test(n) && last && /^[2-9]0$/.test(last) && n !== w) out[out.length - 1] = String(Number(last) + Number(n));
    else out.push(n);
  }
  return out.join(' ');
}

/** the word it is known by, also with 「the」 or 「and」 written onto it (الماء، والخبز) and with the ending of an object (خبزًا) */
function sameAr(word: string): string {
  if (AR_SAME[word]) return AR_SAME[word];
  const [, before, bare] = /^((?:[وفبك]?ال|[ول]?لل|[وبلف])?)(.+)$/.exec(word)!;
  const same = AR_SAME[bare] ?? (bare.length > 3 && bare.endsWith('ا') ? AR_SAME[bare.slice(0, -1)] : undefined);
  return same && (bare.length > 2 || before.endsWith('ال')) ? `${before}${same}` : word;
}

/** Arabic as it is compared: no vowel signs, one form of each letter, one word for what the dialects call differently; numbers are digits. */
export function tidyAr(input: string): string {
  const text = normAr(input)
    .replace(/(^| )(?:ال|لل|بال|ل|و)?صداع(?= |$)/g, '$1راس الم')
    .replace(/(^| )(ال|لل|ب|و)?(?:ايس ?كريم|بوظه|جيلاتي)(?= |$)/g, '$1$2مثلجات')
    .replace(/(^| )(ال|لل|ب|و)?(?:تي ?شي?رت|تيشرت)(?= |$)/g, '$1$2تيشيرت')
    .replace(/(^| )(ال|لل|ب|و)?(?:كارت |كرت )?(?:بوستال|بوست كارد)(?= |$)/g, '$1$2بطاقه بريديه')
    .replace(/(^| )(?:نزله|دور|عندي|واخد|خدت|اخدت) برد(?= |$)/g, '$1زكام')
    // the way, as it is told in Cairo and as it is written
    .replace(/(^| )(?:(?:امشي|روح|كمل|اذهب|سر|استمر|خليك) )?(?:علي طول|طوالي|دغري|للامام|لقدام|الي الامام)(?= |$)/g, '$1الي الامام')
    .replace(/(^| )(و?)(?:(?:لف|حود|خش|ادخل|اتجه|انعطف|اذهب|روح|خد) )?(?:(?:علي|الي|ناحيه|جهه) )?(?:ال|عال)?(شمال|يسار|يمين)(?: (?:ايدك|يدك))?(?= |$)/g, (_, before: string, and: string, side: string) => `${before}${and}علي ال${side === 'يمين' ? side : 'يسار'}`)
    .replace(/(^| )(?:(?:خد|خذ) )?(?:اول|ثاني|تاني|ثالث|تالت) (?:شارع|طريق|لفه|مفرق) (?=علي ال(?:يسار|يمين))/g, '$1')
    // 「قهوة بس كده」 is a coffee, and that is all
    .replace(/(^| )(?:و ?)?(?:بس (?:كده|كدا|هيك)|كده و?بس|وبس)(?= شكرا$|$)/g, '$1هذا كل شيء');
  return words(text)
    .map((raw) => {
      const w = sameAr(raw);
      if (AR_NUMBERS[w]) return AR_NUMBERS[w];
      // 「لأربعة」 for four, 「وثلاثة」 and three; 「الاثنين」 is a day
      const few = /^([ول])(.+)$/.exec(w);
      if (few && AR_NUMBERS[few[2]]) return few[1] === 'ل' ? `ل ${AR_NUMBERS[few[2]]}` : AR_NUMBERS[few[2]];
      const hour = /^(?:[وبف]?ال|لل|عال)(.+)$/.exec(w);
      if (hour && AR_HOURS[hour[1]]) return AR_HOURS[hour[1]];
      return w.length > 2 ? w.replace(/ء/g, '') : w;
    })
    .join(' ');
}

const tidy = (s: string, l1: L1): string => (l1 === 'ar' ? tidyAr(s) : tidyEn(s));

// how a wish begins and what makes it polite: 「I would like to have a coffee, please」 and 「a coffee」 are the same wish
const EN_FRAMES: RegExp[] = [
  // (「try it on」 keeps its verb)
  /^(?:i|we) would (?:like|love)(?: to)?(?: (?:have|order|buy|get|take|see|try(?! (?:it|this|that|them|these|on)\b)))? /,
  /^(?:i|we) (?:want|need|wish)(?: to)?(?: (?:have|order|buy|get|take|see|try(?! (?:it|this|that|them|these|on)\b)))? /,
  /^(?:i|we) (?:will|would) (?:have|take|get|buy|like|go for|go with) /,
  /^(?:i am|we are) going to (?:have|take|get|buy) /,
  /^(?:i|we) (?:take|buy) /,
  /^(?:i am|we are) looking for /,
  /^(?:can|could|may|might) (?:i|we)(?: please)? (?:have|get|order|buy|take) /,
  /^(?:can|could|would|will) you(?: please)? (?:give|get|bring|pass|make|show|sell) (?:me|us) /,
  /^(?:give|get|bring|pass|make|show|sell) (?:me|us) /,
  /^let (?:me|us) (?:have|get|take) /,
  /^for (?:me|us) /,
];
const AR_WANT = '(?:اريد|نريد|اود|نود|ارغب|بدي|بدنا|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|ابغي|ابي|نبغي|حاب|حابب|حابه|محتاج|محتاجه|احتاج)';
const AR_TAKE = '(?:اخذ|اطلب|اشتري|اشوف|اري|احصل علي|الحصول علي|اشرب|اكل|ناخذ|نطلب|نشتري|شراء?|طلب|تناول)';
const AR_FRAMES: RegExp[] = [
  new RegExp(`^(?:انا )?(?:كنت )?${AR_WANT}(?: ان| الي)?(?: ${AR_TAKE})? `),
  new RegExp(`^(?:هل )?(?:يمكنني|يمكن|يمكننا|ممكن|بامكاني|اقدر|ينفع)(?: ان)? ${AR_TAKE} `),
  /^(?:هل )?(?:يمكنك|ممكن|تقدر)(?: ان)? (?:تعطيني|تعطينا|تديني|تجيب لي|تجيبلي|اعطايي) /,
  /^(?:ساخذ|ساطلب|ساشتري|سناخذ|باخذ|هاخد|هاخذ|رح اخذ|اخذ|خليني اخذ) /,
  /^(?:اعطني|اعطيني|اديني|هات|هاتي|هات لي|هاتي لي|هاتلي|جيب لي|جيبلي|ناولني|ارني|وريني|فرجيني|ورجيني) /,
  /^(?:انا )?(?:ابحث عن|بدور علي|ادور علي|نفسي في) /,
  /^ممكن /,
];
const POLITE: Record<L1, RegExp> = {
  en: /(?:^| )(?:please|kindly|if possible|if you please)(?= |$)/g,
  ar: /(?:^| )(?:من فضلك|من فضلكم|لو سمحت|لو سمحتي|لو سمحتم|اذا سمحت|رجا|ارجوك|بليز|بعد اذنك|ان امكن|معلش|لو تسمح|لو تسمحي|لو تكرمت|الله يخليك|الله يخليكي|لو ممكن)(?= |$)/g,
};
const FILLERS: Record<L1, RegExp> = {
  en: /^(?:well|so|then|um|uh|uhm|oh|ah|hmm|and|also|maybe just|just|only) (?=\S)/,
  ar: /^(?:(?:و|يعني|امم|ايضا|كمان|فقط|بس|اذن|اذا|طيب) (?=\S)|و(?=(?:ب?كم|بكام|قديش) ))/,
};
const TAILS: Record<L1, RegExp> = { en: / (?:then|for me|for us|instead|too|as well)$/, ar: / (?:اذن|ايضا|كمان|لي)$/ };

/** words that say little by themselves */
const LITTLE: Record<L1, ReadonlySet<string>> = {
  en: list(
    'i me my mine you your we us our he she they them it this that these those is am are be been was were do does did to of in on at for with and or but so very really just also too there here any have has had will would can could may might shall should then than as by from about if 1 oclock pm am people person persons next coming not pain piece slice bit cup glass bottle plate portion bunch bag pair something',
  ),
  ar: list(
    'انا انت انتي نحن احنا هو هي هم هذا هذه ده دي هاد هاي هذي ذلك في من الي علي عن مع ل ب و او يا هل قد كان ان انه لي لك عندي لدي عندنا لدينا بس فقط ايضا كمان 1 الساعه ساعه يوم القادم القادمه الجاي الجايه اشخاص شخص افراد لا ما ليس لم لن اذن اذا جدا الم قطعه كوب فنجان زجاجه طبق باقه كيس زوج شي دواء كده برضه بقي خالص اوي قوي شويه شوي قليلا عليا دول بتاع بتاعت معايا معي ليا ثم ابعت ارسل ابعث اشحن ارسال',
  ),
};
const EN_SAME = table(
  'like=love,loves,enjoy,adore loaf=loaves beautiful=pretty,lovely,gorgeous,nice bill=check,cheque football=soccer delicious=tasty,yummy,yum film=movie,movies,films buy=purchase flat=apartment taxi=cab metro=subway,underground jumper=sweater,pullover,hoodie trainers=sneakers milk=milky photo=picture,pictures,pic,pics,photos fast=quick,quickly,urgent mother=mum,mom father=dad,daddy warm=hot speak=talk autumn=fall',
);
const NO_PLURAL = list('yes this is was does has us bus gas news jeans always glasses perhaps');
const NO_ING = list('morning evening something nothing anything everything during string spring bring thing king ring');
/** verbs that lose an e before -ing */
const LOSES_E = list('tak mak com hav liv leav danc writ driv mov gam cycl bak rid hik us lik lov chang choos clos arriv invit prepar');

/** the beginning that the forms of an English word share: 「cooking」 and 「cook」, 「strawberries」 and 「strawberry」 */
function stemEn(word: string): string {
  let w = EN_SAME[word] ?? word;
  if (/^[\d{]/.test(w) || w.length < 4) return w;
  if (/[^s]s$/.test(w) && !NO_PLURAL.has(w)) w = /..ies$/.test(w) ? `${w.slice(0, -3)}y` : /(?:sh|ch|x|ss|z|to)es$/.test(w) ? w.slice(0, -2) : w.slice(0, -1);
  if (w.length > 4 && w.endsWith('ing') && !NO_ING.has(w)) {
    const verb = w.slice(0, -3);
    w = LOSES_E.has(verb) ? `${verb}e` : verb.replace(/([bdglmnprt])\1$/, '$1');
    w = EN_SAME[w] ?? w;
  }
  return w;
}

/** an Arabic word without the little words written onto it (and, the, with, to) and without its ending */
function stemAr(word: string): string {
  if (/^[\dh{]/.test(word)) return word;
  let w = word;
  for (;;) {
    const cut = /^(?:وال|بال|كال|فال|عال|لل|ال)(.{3,})$/.exec(w)?.[1] ?? /^(?!واحد)[وبلف](.{4,})$/.exec(w)?.[1];
    if (!cut) break;
    w = cut;
  }
  while (w.length > 3 && /[اه]$/.test(w)) w = w.slice(0, -1);
  return w.length > 4 && w.endsWith('ات') ? w.slice(0, -2) : w;
}

interface Read {
  /** everything that was said, tidied */
  full: string;
  /** without 「please」 and the words a wish begins with */
  core: string;
  /** the core without the yes or no it begins with */
  body: string;
  lead: 'yes' | 'no' | null;
  tokens: string[];
  /** the body's words by their stems, each with what it weighs: much, or little */
  stems: Map<string, boolean>;
  not: boolean;
  ask: boolean;
  /** it begins with the word of a question (「how」, 「is」), not only with a question mark at its end */
  asks: boolean;
  /** 「do you have …?」: a question that an order answers */
  seeks: boolean;
  numbers: string;
  /** the words that say something, in alphabetical order: 「tomato toast」 and 「toast with tomato」 are the same. Empty when there is only one */
  bag: string;
}

const LEADS: Record<L1, { yes: ReadonlySet<string>; no: ReadonlySet<string>; after: RegExp }> = {
  en: { yes: list('yes yeah yep yup'), no: list('no nope nah'), after: /^(?:i|it|we|they|he|she|that|this|there|not|thanks|thank|sorry|only|just|\{)/ },
  ar: { yes: list('نعم ايوه ايوا اه اجل بلي'), no: list('لا كلا'), after: /^(?:انا|نحن|احنا|هذا|هذه|هو|هي|شكرا|ليس|عندي|لدي|اسف|متشكر|الجو)/ },
};
const NOT: Record<L1, RegExp> = {
  en: /(?:^| )(?:not|cannot|never|no|without|nothing|nobody|none|neither|nor)(?= |$)/,
  ar: /(?:^| )(?:لا|ليس|ليست|لست|لم|لن|بدون|من غير|مفيش|ماني|ما (?:احب|اعرف|بعرف|ادري|اريد|بدي|ابغي|ابي|عندي|فهمت|سمعت|اقدر|بقدر|في|اظن))(?= |$)/,
};
const ASKS: Record<L1, RegExp> = {
  en: /^(?:who|what|when|where|which|why|how|do|does|did|is|are|am|was|were|can|could|may|might|will|would|should|shall|have|has) /,
  ar: /^(?:هل|كم|بكم|بكام|قديش|ما (?:هو|هي|هذا|هذه|هذي|ذلك|اسم|سعر|السعر)|ماذا|اين|متي|كيف|ازاي|شلون|لماذا|ليش|ليه|مين|اي)(?: |$)/,
};
/** a question about a price, and what it is about: 「how much is the jacket」, 「what does the jacket cost」, 「بكم السترة」 */
const COSTS: Record<L1, RegExp[]> = {
  en: [
    /^how (?:much|expensive) (?:(?:is|are|for|does|do|would|will|costs?) )?(?:(?:the|this|that|these|those) )?(.+?)(?: (?:cost|costs|be|sell for|go for))?$/,
    /^(?:what|which) (?:does|do|would) (.+) cost$/,
    /^(?:(?:what|how much) (?:is|are) )?price (?:of|for) (.+)$/,
    /^(.+) how much(?: is it| are they)?$/,
  ],
  ar: [/^(?:ب?كم|بكام|قديش|ايش|ما)(?: هو| هي)?(?: (?:سعر|ثمن|يكلف|تكلف|تكلفه|حق|يساوي|تساوي))? (.+)$/, /^(?:سعر|ثمن) (.+)$/, /^(.+) (?:بكم|بكام|قديش|كم سعره|كم سعرها)$/],
};
/** what such a question may hold beside a thing: 「all together」, 「to send it」 */
const IN_ALL: Record<L1, ReadonlySet<string>> = {
  en: list('all everything altogether together both total totals sum whole lot order bill one ones thing things stuff cost costs price send sending post posting mail ship shipping'),
  ar: list('كل كله كلها كلهم الكل كلو مجموع المجموع حساب الحساب مبلغ المبلغ طلب الطلب سعر السعر ثمن الثمن دول دولا الاثنين اثنين شيء شي الشيء الاشياء ارسال الارسال ارسل ابعت شحن الشحن بريد البريد'),
};
/** it is a price that is asked, whatever of: nothing is ordered with it */
const PRICED: Record<L1, RegExp> = {
  en: /^(?:how (?:much|expensive)(?= |$)|(?:what|which) (?:does|do|would) .+ cost$|(?:what (?:is|are) )?(?:the )?(?:total )?(?:price|cost)s?(?= |$))|(?:^| )how much$/,
  ar: /^(?:بكم|بكام|قديش|كم (?:سعر|ثمن|يكلف|تكلف|الحساب|المجموع|المبلغ|السعر|الثمن)|(?:ما (?:هو )?)?(?:ال)?(?:سعر|ثمن))|(?:^| )(?:بكم|بكام|قديش|كم سعره|كم سعرها)$/,
};
/** how much of it, which is no other thing: 「a kilo of oranges」, 「two scoops of chocolate」 */
const AMOUNT: Record<L1, ReadonlySet<string>> = {
  en: list('kilo kilos kg half quarter gram grams pound pounds scoop scoops box tin whole small big large per each single'),
  ar: list('كيلو كيلوغرام نصف ربع غرام رطل كره كرتان كرتين باقه علبه كيس صغير صغيره كبير كبيره لكل كل واحد واحده'),
};
/** 「And the omelette?」, 「What about the omelette?」, right after a price */
const NEXT: Record<L1, RegExp[]> = {
  en: [/^(?:(?:and|or|so|ok|okay),? )?(?:what|how) about (.+)$/i, /^(?:and|or) ((?:the|this|that|these|those) .+)$/i, /^(?:and|or) (.+)\?$/i],
  ar: [/^(?:طيب )?و?(?:ماذا|شو|ايش|ايه) عن (.+)$/, /^(?:طيب )?و(ال.+)$/, /^(?:طيب )?و(.+)[?؟]$/],
};
const SEEKS: Record<L1, RegExp> = {
  en: /^(?:do you (?:have|sell)|have you got|is there|are there|you have) (?:any |also )?/,
  ar: /^(?:هل )?(?:عندك|عندكم|لديك|لديكم|يوجد|هناك|في عندكم|في عندك|فيه عندكم|فيه عندك|فيه|معاك|معاكم) /,
};

/** a text taken apart; `raw` still has its punctuation */
function read(raw: string, l1: L1): Read {
  const full = tidy(raw, l1);
  let core = full.replace(POLITE[l1], '').trim() || full;
  let framed = false;
  for (let again = true; again; ) {
    again = false;
    for (const re of [FILLERS[l1], ...(l1 === 'ar' ? AR_FRAMES : EN_FRAMES)]) {
      const next = core.replace(re, '').trim();
      if (next && next !== core) {
        framed ||= re !== FILLERS[l1];
        core = next;
        again = true;
        break;
      }
    }
  }
  const short = core.replace(TAILS[l1], '');
  // (「me too」 is a sentence)
  if (words(short).length > 1 || (short !== core && !LITTLE[l1].has(short))) core = short;
  const first = core.split(' ')[0];
  const rest = core.slice(first.length + 1);
  const { yes, no, after } = LEADS[l1];
  // 「no, it is cold」 begins with an answer, 「no sugar」 does not
  const answer = new RegExp(`^\\s*\\S+\\s*[,،.!:;–—-]`).test(raw) || after.test(rest);
  const lead = yes.has(first) ? 'yes' : no.has(first) && (!rest || answer) ? 'no' : null;
  let body = lead && rest ? rest : core;
  const seeks = SEEKS[l1].test(body);
  if (seeks) body = body.replace(SEEKS[l1], '') || body;
  const tokens = words(body);
  const stem = l1 === 'ar' ? stemAr : stemEn;
  const not = NOT[l1].test(lead === 'no' && !rest ? '' : body);
  const ask = !seeks && (ASKS[l1].test(body) || (!framed && /[?؟]\s*$/.test(raw)));
  const stems = new Map(tokens.map((w) => [stem(w), !LITTLE[l1].has(w)]));
  const much = [...stems].filter(([, m]) => m).map(([s]) => s);
  return {
    full,
    core,
    body,
    lead,
    tokens,
    stems,
    not,
    ask,
    asks: !seeks && ASKS[l1].test(body),
    seeks,
    numbers: tokens.filter((w) => /^h?\d+$/.test(w) && w !== '1').join(' '),
    bag: much.length > 1 ? `${much.sort().join(' ')}${not ? ' !' : ''}${ask ? ' ?' : ''}` : '',
  };
}

// ---------------------------------------------------------------------------------------------------------------
// A town's lines
// ---------------------------------------------------------------------------------------------------------------

/** the moment, and the yes or no that was said just before: 「yes」 is not followed by 「No, it is too hot」 */
interface Moment extends SayAt {
  after?: 'yes' | 'no';
  /** something was said before this in the same breath: 「a coffee, that's all」 goes on without the 「No, thanks」 of 「No, thanks. That's all.」 */
  then?: true;
}

interface Place {
  scenario: string;
  node: string;
  flag?: string;
  polite: boolean;
}

/** a line the town can say, with the ways to ask for it */
interface Said {
  id: string;
  line: Line;
  ways: Read[];
  /** those of its ways that only come close to it */
  loose: ReadonlySet<Read>;
  sayings: ReadonlySet<SayingId>;
  /** where it is a reply option; a line of the town's own has none */
  places: Place[];
  general: boolean;
  /** of two general lines, the one for a friend or the one for a stranger */
  to?: 'friend' | 'stranger';
  /** it speaks to its listener (「you」, 「here you are」, 「bye」), so a friend's line is no line for a stranger */
  personal: boolean;
  /** it begins with yes or no */
  lead: 'yes' | 'no' | null;
  /** it goes on from something said before (「And a coffee」, 「Then a doughnut」, 「Churros instead」): no way to begin an order */
  more: boolean;
  /** {name}, {gift} */
  vars: string[];
}

interface Hit {
  ids: string[];
  lines: Line[];
  vars: Vars;
  /** how sure this is, and how near to the moment the line is */
  score: number;
  near: number;
  /** nothing of what was said is missing */
  sure: boolean;
  /** and nothing was added */
  exact: boolean;
  /** its line begins with yes or no */
  lead?: 'yes' | 'no' | null;
}

/** a way to say something, or one that only comes close to it */
interface Way {
  read: Read;
  loose: boolean;
}

/** a reply option by the things it names (`slot/option`) */
interface Naming {
  said: Said;
  node: string;
  flag?: string;
  names: string[];
}

interface Key {
  slot: string;
  option: string;
  stems: string[];
}

/** a thing found in a text: which, and the words that name it */
interface Found {
  slot: string;
  option: string;
  from: number;
  to: number;
}

const NODE = 0.15;
const TALK = 0.08;
const GENERAL = 0.05;
const ELSEWHERE = 0;
/** how alike two texts have to be when neither says all of the other: less for an answer on the table, more for a line from another conversation */
const ALIKE = new Map([
  [NODE, 0.5],
  [TALK, 0.6],
  [GENERAL, 0.65],
  [ELSEWHERE, 0.75],
]);

/** a thing of one of these kinds is understood where somebody asks for it, and nowhere else: 「right」, 「two」, 「small」, 「chocolate」 (the ice cream) */
const ONLY_ASKED = list(
  'qty bolas kugeln shariki guests hour country fit way size payMethod postSpeed toast bring contents peso gewicht klacht sintoma beschwerde simptom giftItem giftFood helado sabor eis eissorte morozhenoe vkus bloemKleur clothesColour eatery',
);
/** what somebody likes to eat is no order: 「cheese, please」 */
const LIKES: Record<L1, RegExp> = {
  en: /(?:^| )(?:like|likes|love|loves|enjoy|adore|prefer|eat|eating|favou?rites?)(?= |$)/,
  ar: /(?:^| )و?(?:احب|نحب|اعشق|افضل|المفضل|المفضله|المفضلات|مفضلي|يعجبني|تعجبني|بيعجبني|بتعجبني|اكل|باكل)(?= |$)/,
};
const PERSONAL = /\b(?:you|your|yours|here|help|come|look|let|excuse|sorry|hi|hello|bye|see|wait|hey|me too)\b/i;
const GOES_ON = /^(?:and|then)\b|\b(?:instead|then)[,.]/i;
const VAR = /\{(\w+)\}/g;
/** how somebody is spoken to, with a name or without */
const TITLES: Record<L1, ReadonlySet<string>> = {
  en: list('mr mrs ms miss mister sir madam maam dr doctor'),
  ar: list('سيد السيد سيده السيده سيدي سيدتي استاذ الاستاذ استاذه الاستاذه انسه الانسه دكتور الدكتور دكتوره الدكتوره'),
};
/** an English word that is no name after 「I am …」 */
const NO_NAME = list(
  'from fine good well okay not here so very sorry new in on at looking just going a an the your my ready sure late early happy sad tired hungry thirsty cold hot sick ill lost busy free done back home it is what how and but learning studying living working visiting',
);
const NO_NAME_AR = list('من في بخير هنا جديد جديده جاهز جاهزه اسف اسفه لا ليس تمام كويس منيح طالب طالبه عايز عايزه اريد اسكن اعيش احب مشغول مشغوله تعبان تعبانه مريض مريضه ايضا كمان كذلك فقط وانت متاخر متاخره');

class TownReader {
  private readonly said: Said[] = [];
  private readonly byLine = new Map<string, Said>();
  private readonly full = new Map<string, Said[]>();
  private readonly core = new Map<string, Said[]>();
  private readonly body = new Map<string, Said[]>();
  private readonly bag = new Map<string, Said[]>();
  private readonly saying = new Map<SayingId, Said[]>();
  private readonly ways = new Map<SayingId, Way[]>();
  /** what a sentence says, by the sentence; true where it says it only about */
  private readonly meant = new Map<string, Map<SayingId, boolean>>();
  /** in how many lines a word is: 「like」 says less than 「croquettes」 */
  private readonly count = new Map<string, number>();
  private readonly keys: Key[] = [];
  private readonly vocabulary = new Set<string>();
  /** the same, and every word the dictionary explains its own with */
  private readonly english = new Set<string>();
  private readonly stemmed = new Set<string>();
  private starts: ReadonlySet<string> = new Set();
  private ends: ReadonlySet<string> = new Set();
  private countries: Array<{ country: Country; names: ReadonlySet<string>; people: ReadonlySet<string> }> = [];
  private readonly namings = new Map<string, Map<string, Naming[]>>();
  private people: ReadonlySet<string> = new Set();
  private readonly building: Generator<void, void>;

  constructor(
    private readonly lang: TargetLanguage,
    private readonly town: TownTalk,
    private readonly l1: L1,
  ) {
    this.building = this.build();
  }

  /** Reads what the town can say, a piece at a time until `enough`, or all that is left. True when nothing is left */
  prepare(enough: () => boolean = () => false): boolean {
    while (!this.building.next().done) if (enough()) return false;
    return true;
  }

  private *build(): Generator<void, void> {
    const { lang, town, l1 } = this;
    const ids = Object.keys(SAYINGS) as SayingId[];
    for (const id of ids) {
      yield;
      const list = [SAYINGS[id][l1], ...SAYINGS[id].is[l1].split('|')].map((w): Way => ({ read: read(w.replace(/^~/, ''), l1), loose: w.startsWith('~') }));
      this.ways.set(id, list);
      for (const { read: r, loose } of list)
        for (const text of new Set([r.full, r.core])) {
          const means = this.meant.get(text) ?? this.meant.set(text, new Map()).get(text)!;
          means.set(id, loose && means.get(id) !== false);
        }
    }
    const waysOf = (id: SayingId): Way[] => this.ways.get(id)!;

    // the town's own lines
    const own = (id: string, ja: string, list: Way[], more: Partial<Said> & { gloss: Line }): void => {
      this.add({ id, line: { ja, en: more.gloss.en, ar: more.gloss.ar }, ways: list.map((w) => w.read), loose: new Set(list.filter((w) => w.loose).map((w) => w.read)), sayings: new Set(), places: [], general: true, personal: false, lead: null, more: false, vars: varsOf(ja), ...more });
    };
    for (const id of ids) {
      yield;
      const line = town.speech.says[id];
      if (!line) continue;
      const gloss = { ja: '', en: SAYINGS[id].en, ar: SAYINGS[id].ar };
      if (typeof line === 'string') own(`say:${id}`, line, waysOf(id), { gloss, sayings: new Set([id]) });
      else {
        own(`say:${id}`, line[0], waysOf(id), { gloss, sayings: new Set([id]), to: 'friend' });
        own(`say:${id}`, line[1], waysOf(id), { gloss, sayings: new Set([id]), to: 'stranger' });
      }
    }
    const names = { en: 'my name is {name}|i am called {name}|i am {name}|this is {name}|it is {name}|my name {name}|name is {name}|call me {name}|people call me {name}|{name}', ar: 'اسمي {name}|أنا اسمي {name}|أنا {name}|ناديني {name}|اسمي هو {name}|الاسم {name}|معك {name}|{name}' };
    own('say:name', town.speech.name, names[l1].split('|').map((w) => ({ read: read(w, l1), loose: false })), { gloss: { ja: '', en: 'My name is {name}.', ar: 'اسمي {name}.' } });

    // every reply option of every conversation
    for (const sc of town.scenarios)
      for (const [node, n] of Object.entries(sc.nodes)) {
        yield;
        for (const s of chipsOf(n)) {
          const place: Place = { scenario: sc.id, node, flag: s.when?.flag, polite: n.register ? n.register === 'polite' : town.polite(sc.id) };
          const r = read(s[l1], l1);
          const known = this.byLine.get(s.ja);
          if (known) {
            known.places.push(place);
            if (!known.ways.some((w) => w.full === r.full)) this.index(known, [r]);
            continue;
          }
          this.add({ id: `${sc.id}/${node}`, line: s, ways: [r], loose: new Set(), sayings: new Set(this.meaningsOf(r).keys()), places: [place], general: false, personal: PERSONAL.test(s.en), lead: r.lead, more: GOES_ON.test(s.en), vars: varsOf(s.ja) });
        }
      }

    // the things people ask for and talk about
    for (const [slot, options] of Object.entries(lang.slots)) {
      if (slot === 'country') continue;
      yield;
      for (const o of options)
        for (const key of new Set([...o.keys[l1], o.gloss[l1].replace(/[(;؛].*$/, '')])) {
          const tokens = words(tidy(key, l1));
          tokens.forEach((w) => this.vocabulary.add(w));
          if (tokens.length) this.keys.push({ slot, option: o.id, stems: tokens.map(this.stem) });
        }
    }
    const every = (of: SayingId[]): string[] => of.flatMap((id) => waysOf(id).map((w) => w.read.full)).filter((t) => words(t).length <= 5);
    // (「I am」 is a yes too, but not in 「I am from Egypt」)
    this.starts = new Set([...LEADS[l1].yes, ...LEADS[l1].no, ...every(['hello', 'day', 'morning', 'evening', 'yes_please', 'no_thanks', 'thanks', 'thanks_much', 'ok', 'of_course', 'great', 'beautiful', 'delicious', 'good_idea', 'sorry', 'excuse', 'maybe', 'no_problem', 'fine', 'right', 'no_more', 'nice_meet', 'me_too'])]);
    this.ends = new Set(every(['and_you', 'nice_meet', 'thanks', 'thanks_much', 'goodbye', 'tomorrow', 'nice_day', 'how_are_you', 'hello', 'sorry', 'me_too', 'bill']));
    this.countries = COUNTRIES.map((country) => {
      const called = [country[l1], ...(country.also ?? [])].map((n) => tidy(n, l1)).filter(Boolean);
      return { country, names: new Set(l1 === 'ar' ? called.flatMap((n) => [n, `ل${n}`, n.replace(/^ال/, 'لل')]) : called), people: new Set((country.people?.[l1] ?? '').split('|').filter(Boolean).map((n) => tidy(n, l1))) };
    });
    for (const { names: n } of this.countries) n.forEach((x) => words(x).forEach((w) => this.vocabulary.add(w)));
    this.people = new Set([...TITLES[l1], ...town.people.flatMap((c) => words(tidy(c.name[l1], l1)))]);
    for (const [i, e] of town.words.entries()) {
      if (i % 40 === 0) yield;
      words(tidy(e[l1], l1)).forEach((w) => this.english.add(w));
    }
    this.vocabulary.forEach((w) => this.english.add(w));
    this.english.forEach((w) => this.stemmed.add(this.stem(w)));
  }

  private readonly stem = (w: string): string => (this.l1 === 'ar' ? stemAr(w) : stemEn(w));

  private add(s: Said): void {
    this.said.push(s);
    if (!s.general) this.byLine.set(s.line.ja, s);
    const list = s.ways;
    s.ways = [];
    this.index(s, list);
    for (const id of s.sayings) this.saying.set(id, [...(this.saying.get(id) ?? []), s]);
    for (const stem of new Set(list.flatMap((r) => [...r.stems.keys()]))) this.count.set(stem, (this.count.get(stem) ?? 0) + 1);
  }

  private index(s: Said, ways: Read[]): void {
    const put = (map: Map<string, Said[]>, key: string): void => {
      const list = map.get(key);
      if (!list) map.set(key, [s]);
      else if (!list.includes(s)) list.push(s);
    };
    for (const r of ways) {
      s.ways.push(r);
      put(this.full, r.full);
      put(this.core, r.core);
      put(this.body, r.body);
      if (r.bag) put(this.bag, r.bag);
      words(r.full).forEach((w) => this.vocabulary.add(w));
    }
  }

  /** what a sentence says; true where it says it only about */
  private meaningsOf(r: Read): ReadonlyMap<SayingId, boolean> {
    return this.meant.get(r.full) ?? this.meant.get(r.core) ?? new Map();
  }

  /** whether a line can be said now, and how near it is: on the table, in this conversation, anywhere, or from another conversation */
  private near(s: Said, at: Moment): number | null {
    if (s.vars.some((v) => !at.vars?.[v]) || (at.after && s.lead && s.lead !== at.after)) return null;
    const stranger = at.polite !== false;
    if (s.general) return s.to && (s.to === 'stranger') !== stranger ? null : GENERAL;
    let near: number | null = null;
    for (const p of s.places) {
      if (p.scenario === at.scenario?.id) {
        if (p.flag && !at.flags?.[p.flag]) continue;
        if (p.node === at.nodeId) return NODE;
        near = TALK;
      } else if (near === null && (p.flag !== 'adult' || at.flags?.adult) && (p.polite === stranger || !s.personal)) near = ELSEWHERE;
    }
    return near;
  }

  private hit(s: Said, at: Moment, like: number, near: number, sure: boolean, exact: boolean): Hit {
    return { ids: [s.id], lines: [s.line], vars: Object.fromEntries(s.vars.map((v) => [v, at.vars![v]])), score: like + near, near, sure, exact, lead: s.lead };
  }

  /** a line that says just this */
  private same(r: Read, at: Moment): Hit | null {
    let best: Hit | null = null;
    // (「one」 is something where a number is asked, and nothing that a line of another conversation says)
    const much = r.tokens.some((w) => !LITTLE[this.l1].has(w));
    const consider = (list: Said[] | undefined, score: number, exact: (s: Said) => boolean, only: (s: Said) => boolean = () => true): void => {
      for (const s of list ?? []) {
        const near = this.near(s, at);
        if (near === null || (near === ELSEWHERE && !much) || !only(s) || (at.then && s.lead && s.lead !== (r.lead ?? at.after))) continue;
        const like = s.more && near !== NODE ? score - 0.1 : score;
        if (!best || like + near > best.score) best = this.hit(s, at, like, near, true, exact(s));
      }
    };
    consider(this.full.get(r.full), 1, (s) => s.ways.some((w) => w.full === r.full && !s.loose.has(w)));
    consider(this.core.get(r.core), 0.98, (s) => s.ways.some((w) => w.core === r.core && !s.loose.has(w)));
    for (const [id, loose] of this.meaningsOf(r)) consider(this.saying.get(id), 0.95, () => !loose);
    // 「I like winter」 is in 「Yes, I like winter」 (and a bare 「one」 in 「Yes, one please」 says nothing of a yes)
    if (much) consider(this.body.get(r.body), 0.93, () => false, (s) => s.ways.some((w) => w.body === r.body && w.ask === r.ask && !(w.lead && r.lead)));
    if (r.bag) consider(this.bag.get(r.bag), 0.92, (s) => s.ways.some((w) => w.bag === r.bag && w.lead === r.lead && w.stems.size === r.stems.size), (s) => s.ways.some((w) => w.bag === r.bag && (!w.lead || !r.lead || w.lead === r.lead)));
    return best;
  }

  // ---- countries ----

  private countryOf(name: string): Country | null {
    return this.countries.find((c) => c.names.has(name))?.country ?? null;
  }

  /** where somebody is from, or where something goes */
  private place(r: Read, at: Moment, asked: { from: boolean; to: boolean }, raw: string): Hit | null {
    const near = asked.from || asked.to ? NODE : GENERAL;
    const say = (ja: string, en: string, ar: string, exact = true): Hit => ({ ids: ['say:country'], lines: [{ ja, en, ar }], vars: {}, score: 0.96 + near, near, sure: true, exact });
    const from = (c: Country, exact?: boolean): Hit => say(this.town.speech.from(c), `I’m from ${c.en}.`, `أنا من ${c.ar}.`, exact);
    const to = (c: Country): Hit => say(this.town.speech.to(c), `To ${c.en}.`, `إلى ${c.ar}.`);
    const ar = this.l1 === 'ar';
    const source = (ar ? /^(?:(?:انا|احنا|نحن) )?(?:(?:اصلا|جاي|جايه|جيت|اتيت|قادم|قادمه|اصلي) )?من (.+)$/ : /^(?:(?:i|we) (?:am|are|come|came) )?(?:originally )?from (.+?)(?: originally)?$/).exec(r.body)?.[1];
    const home = (ar ? /^(?:بلدي|بلدنا) (?:هو |هي )?(.+)$/ : /^(?:my|our) (?:home )?country is (.+)$/).exec(r.body)?.[1];
    const goal = (ar ? /^(?:الي|علي|ل) ?(.+)$/ : /^(?:(?:it|this|that|they|parcel|letter|postcard|package) (?:is|are|goes|go|is going|are going|has to go|should go|must go) |(?:send|going) (?:it |this )?)?to (.+)$/).exec(r.body)?.[1];
    for (const text of [source, home]) {
      const c = text && this.countryOf(text);
      if (c) return asked.to && !asked.from ? to(c) : from(c);
    }
    const c = goal ? this.countryOf(goal) : null;
    if (c) return asked.from && !asked.to ? from(c) : to(c);
    const bare = this.countryOf(r.body);
    if (bare && (asked.from || asked.to)) return asked.to ? to(bare) : from(bare);
    // 「I am Egyptian」
    const people = (ar ? /^(?:انا|نحن|احنا) (.+)$/ : /^(?:i am|we are) (.+)$/).exec(r.body)?.[1] ?? (asked.from ? r.body : undefined);
    const nation = people && this.countries.find((x) => x.people.has(people))?.country;
    if (nation) return from(nation, false);
    // a country this list does not have is taken as it was written: 「I'm from Fiji」
    const other = asked.from && !ar ? /\bfrom\s+(\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’-]+)?)\s*[.!]?\s*$/u.exec(raw)?.[1] : undefined;
    if (!other) return null;
    const unknown: Country = { id: '', en: other, ar: other, es: other, nl: other, de: other, ru: [other, other] };
    return from(unknown, false);
  }

  // ---- things ----

  /** the hour and the number of people in a text: 「at eight」, 「8:30 pm」, 「for four」 */
  private counts(t: string[], wants: ReadonlySet<string>): Found[] {
    const out: Found[] = [];
    const ar = this.l1 === 'ar';
    const option = (slot: string, id: string): boolean => (this.lang.slots[slot] ?? []).some((o) => o.id === id);
    for (let i = 0; i < t.length; i++) {
      const m = /^(h?)(\d{1,2})$/.exec(t[i]);
      if (!m || out.some((f) => i < f.to)) continue;
      const n = Number(m[2]);
      let from = i;
      let to = i + 1;
      let half = false;
      let hour = m[1] === 'h';
      let people = false;
      if (ar) {
        if (/^و?(?:النصف|نصف|نص)$/.test(t[to] ?? '')) [half, hour, to] = [true, true, to + 1];
        else if (t[to] === '30') [half, hour, to] = [true, true, to + 1];
        if (/^(?:مسا|ليلا|صباحا|بالليل|المسا)$/.test(t[to] ?? '')) [hour, to] = [true, to + 1];
        if (/^(?:الساعه|ساعه|عالساعه)$/.test(t[from - 1] ?? '')) [hour, from] = [true, from - 1];
        if (/^(?:في|علي|ع)$/.test(t[from - 1] ?? '')) [hour, from] = [true, from - 1];
        if (/^(?:اشخاص|شخص|افراد|فرد|ناس|انفار|ضيوف)$/.test(t[to] ?? '')) [people, to] = [true, to + 1];
        if (/^(?:ل|نحن|احنا|نكون|سنكون)$/.test(t[from - 1] ?? '')) [people, from] = [true, from - 1];
      } else {
        if (t[i - 1] === 'past' && t[i - 2] === 'half') [half, hour, from] = [true, true, i - 2];
        else if (t[i - 1] === 'half') [half, hour, from] = [true, true, i - 1];
        else if (t[to] === '30') [half, hour, to] = [true, true, to + 1];
        else if (t[to] === '00') [hour, to] = [true, to + 1];
        if (/^(?:oclock|pm)$/.test(t[to] ?? '')) [hour, to] = [true, to + 1];
        if (t[to] === 'pm') to++;
        if (/^(?:at|around|about|by)$/.test(t[from - 1] ?? '')) [hour, from] = [true, from - 1];
        if (/^(?:people|person|persons|guests|adults|friends)$/.test(t[to] ?? '')) [people, to] = [true, to + 1];
        else if (t[to] === 'of' && t[to + 1] === 'us') [people, to] = [true, to + 2];
        if (/^(?:are|be)$/.test(t[from - 1] ?? '') && /^(?:we|there|will)$/.test(t[from - 2] ?? '')) [people, from] = [true, from - 2];
        if (t[from - 1] === 'for') [people, from] = [people || !hour, from - 1];
      }
      const clock = n > 12 ? n : n + 12;
      // 「for eight」 is an answer to 「at what time?」 too
      const isHour = hour || (wants.has('hour') && !wants.has('guests'));
      const isPeople = !isHour && (people || (wants.has('guests') && !wants.has('hour')));
      if (isHour && option('hour', `h${clock}${half ? '30' : ''}`)) out.push({ slot: 'hour', option: `h${clock}${half ? '30' : ''}`, from, to });
      else if (isPeople && option('guests', `p${n}`)) out.push({ slot: 'guests', option: `p${n}`, from, to });
    }
    // 「for two people」 in Arabic is one word
    const two = ar ? t.findIndex((w) => /^(?:ل)?شخصين$/.test(w)) : t.findIndex((w, i) => w === 'couple' || (w === 'both' && t[i + 1] === 'of'));
    if (two >= 0 && option('guests', 'p2')) out.push({ slot: 'guests', option: 'p2', from: two, to: two + 1 });
    return out;
  }

  private namingsOf(sc: Scenario): Map<string, Naming[]> {
    let map = this.namings.get(sc.id);
    if (map) return map;
    map = new Map();
    this.namings.set(sc.id, map);
    for (const [node, n] of Object.entries(sc.nodes))
      for (const s of chipsOf(n)) {
        if (s.ja.includes('{')) continue;
        const hit = matchNodeIntent(n, s.ja, this.lang);
        const has = read(s[this.l1], this.l1).stems;
        const names = [...(hit?.option && hit.intent.slot ? [`${hit.intent.slot}/${hit.option.id}`] : []), ...(hit?.also ?? []).map((a) => `${a.slot}/${a.option.id}`)].filter((n) => n !== 'qty/one');
        // (「Green, please」 answers 「which tea?」; it is no way to ask for a tea)
        if (!names.every((n) => this.keys.some((k) => `${k.slot}/${k.option}` === n && k.stems.every((w) => has.has(w))))) continue;
        for (const name of names) map.set(name, [...(map.get(name) ?? []), { said: this.byLine.get(s.ja)!, node, flag: s.when?.flag, names }]);
      }
    return map;
  }

  /** the shortest reply option that names these things and no other */
  private naming(wanted: string[], at: Moment, where: 'node' | 'talk' | 'elsewhere'): Said | null {
    const size = (n: Naming): number => n.said.ways[0].tokens.length + (n.said.ways[0].lead ? 2 : 0);
    let best: Naming | null = null;
    for (const sc of where === 'elsewhere' ? this.town.scenarios : at.scenario ? [at.scenario] : []) {
      if (where === 'elsewhere' && sc.id === at.scenario?.id) continue;
      for (const n of this.namingsOf(sc).get(wanted[0]) ?? []) {
        if (n.names.length !== wanted.length || !wanted.every((w) => n.names.includes(w))) continue;
        if (where === 'node' && n.node !== at.nodeId) continue;
        if (where !== 'elsewhere' && n.flag && !at.flags?.[n.flag]) continue;
        if (this.near(n.said, at) === null) continue;
        if (!best || size(n) < size(best)) best = n;
      }
    }
    return best?.said ?? null;
  }

  /** what is asked for, when a text names things the town has: 「a coffee and a croissant」, 「a table for four on Friday at eight」 */
  private things(r: Read, at: Moment): Hit | null {
    if (r.not || r.asks || !r.tokens.length) return null;
    const node = at.nodeId ? at.scenario?.nodes[at.nodeId] : undefined;
    const slotsOf = (n: SceneNode): string[] => n.intents.flatMap((i) => [...(i.slot ? [i.slot] : []), ...(i.alsoSlots ?? [])]);
    const here = new Set(node ? slotsOf(node) : []);
    // what the question is about: a bare 「four」 at the restaurant's 「how can I help you?」 is the people, and their hour only comes with them
    const first = new Set(node?.intents.flatMap((i) => i.slot ?? []));
    const talk = new Set(at.scenario ? Object.values(at.scenario.nodes).flatMap(slotsOf) : []);
    const stems = r.tokens.map(this.stem);
    const title = this.title(at.scenario);
    // first what somebody asks for now, then what the conversation is about, then anything the town has: 「book a table」 is no 「I like books」
    const matches: Array<{ key: Key; from: number; rank: number; vague: boolean }> = [];
    for (const key of this.keys) {
      const rank = here.has(key.slot) ? 0 : talk.has(key.slot) ? 1 : 2;
      if ((rank === 2 && ONLY_ASKED.has(key.slot)) || (rank > 0 && (/^(?:guests|hour|qty)$/.test(key.slot) || (key.slot === 'chatfood' && !LIKES[this.l1].test(r.body)))) || (key.slot === 'qty' && key.option === 'one' && !(first.has('qty') && r.tokens.length === 1))) continue;
      const vague = key.stems.every((s) => title.has(s));
      for (let i = 0; i + key.stems.length <= stems.length; i++) if (key.stems.every((s, j) => s === stems[i + j])) matches.push({ key, from: i, rank, vague });
    }
    // (「big」 in the fitting room is how it fits before it is a size: the node's own order)
    const order = [...here];
    matches.sort((a, b) => b.key.stems.length - a.key.stems.length || a.rank - b.rank || order.indexOf(a.key.slot) - order.indexOf(b.key.slot) || a.from - b.from);
    const counts = this.counts(r.tokens, first);
    let best: Hit | null = null;
    for (const level of [0, 1, 2]) {
      const all = [...counts];
      const vague: Found[] = [];
      for (const m of matches) {
        const to = m.from + m.key.stems.length;
        if (m.rank > level || all.some((f) => m.from < f.to && to > f.from)) continue;
        all.push({ slot: m.key.slot, option: m.key.option, from: m.from, to });
        if (m.vague) vague.push(all[all.length - 1]);
      }
      // at the ice cream cart 「chocolate ice cream」 is chocolate, and not the one that is called ice cream as well
      const found = all.filter((f) => !vague.includes(f) || !all.some((g) => g.slot === f.slot && !vague.includes(g)));
      const hit = this.order(r, stems, found, at, here, talk, first);
      if (hit && (!best || hit.score > best.score)) best = hit;
      if (hit?.sure) break;
    }
    return best;
  }

  /** 「How much is the toast with tomato?」: the town's own question, when the thing is for sale where it is asked and nothing else is said of it */
  private cost(r: Read, at: Moment): Hit | null {
    const amounts = AMOUNT[this.l1];
    const thing = COSTS[this.l1].map((re) => re.exec(r.body)?.[1]).find(Boolean);
    if (!thing) return null;
    const talk = at.scenario && new Set(Object.values(at.scenario.nodes).flatMap((n) => n.intents.flatMap((i) => i.slot ?? [])));
    const priced = (text: string): Key[] => {
      const stems = words(text).map(this.stem);
      return this.keys.filter((k) => this.town.speech.costs[k.slot]?.[k.option] && (!talk || talk.has(k.slot)) && k.stems.every((s) => stems.includes(s)));
    };
    // (「the coffee and the apple pie」 are two questions)
    const both = thing.split(this.l1 === 'ar' ? / و(?=\S{3})/ : / and /);
    if (both.length > 1 && both.every((part) => priced(part).length)) return null;
    const stems = words(thing).map(this.stem);
    const named = priced(thing).sort((a, b) => b.stems.length - a.stems.length)[0];
    const line = named && this.town.speech.costs[named.slot][named.option];
    if (!line) return null;
    const said = new Set([...named.stems, ...read(line[this.l1], this.l1).stems.keys(), ...this.title(at.scenario)]);
    // (「a kilo of oranges」, 「five roses」, 「the blue T-shirt」: the shop says what the oranges cost, and how much of them that is)
    const more = words(thing).filter((w, i) => !LITTLE[this.l1].has(w) && !said.has(stems[i]));
    const kind = new Set(this.keys.filter((k) => talk?.has(k.slot) && !this.town.speech.costs[k.slot] && k.stems.length === 1).map((k) => k.stems[0]));
    if (!more.every((w) => /^\d+$/.test(w) || amounts.has(w) || kind.has(this.stem(w)))) return null;
    const near = talk ? NODE : GENERAL;
    return { ids: [`cost:${named.slot}/${named.option}`], lines: [line], vars: {}, score: (more.length ? 0.85 : 0.97) + near, near, sure: true, exact: !more.length };
  }

  /** 「And the omelette?」, when the price of the toast was told */
  private nextCost(raw: string, at: Moment): Hit | null {
    const text = raw.trim();
    if (tidy(text, this.l1).match(POLITE[this.l1])) return null;
    const thing = NEXT[this.l1].map((re) => re.exec(text)?.[1]).find(Boolean);
    return thing ? this.cost(read(`${this.l1 === 'ar' ? 'كم سعر' : 'how much is'} ${thing}`, this.l1), at) : null;
  }

  /** whether what a price is asked of is sold here. The cheesecake is not: no line comes close, for the answer would be the price of what is in hand */
  private sold(r: Read, at: Moment): boolean {
    const thing = COSTS[this.l1].map((re) => re.exec(r.body)?.[1]).find(Boolean) ?? '';
    const talk = at.scenario && new Set(Object.values(at.scenario.nodes).flatMap((n) => n.intents.flatMap((i) => [...(i.slot ? [i.slot] : []), ...(i.alsoSlots ?? [])])));
    const here = new Set(this.keys.filter((k) => !talk || talk.has(k.slot)).flatMap((k) => k.stems));
    const known = (w: string): boolean => LITTLE[this.l1].has(w) || AMOUNT[this.l1].has(w) || IN_ALL[this.l1].has(w) || /^\d+$/.test(w) || here.has(this.stem(w)) || this.countries.some((c) => c.names.has(w));
    return words(thing).every(known);
  }

  /** 「How much is it?」, when it is something the town has no question for: two scoops, by express */
  private howMuch(at: Moment): Hit | null {
    const line = this.saying.get('how_much')?.find((s) => s.general && this.near(s, at) !== null);
    return line ? this.hit(line, at, 0.6, GENERAL, false, false) : null;
  }

  private stemsOf(text: string): string[] {
    return [...read(text, this.l1).stems].filter(([, much]) => much).map(([s]) => s);
  }

  /** the words a place is called by */
  private title(sc: Scenario | undefined): ReadonlySet<string> {
    return new Set(sc ? this.stemsOf(sc.title[this.l1]) : []);
  }

  /** the words that go without saying: what the place is called, and what was just asked */
  private given(at: Moment): ReadonlySet<string> {
    const asked = (at.nodeId ? at.scenario?.nodes[at.nodeId]?.say : undefined) ?? [];
    return new Set([...this.title(at.scenario), ...asked.flatMap((v) => this.stemsOf(v.line[this.l1]))]);
  }

  /** the line or lines for the things found in a text */
  private order(r: Read, stems: string[], found: Found[], at: Moment, here: ReadonlySet<string>, talk: ReadonlySet<string>, first: ReadonlySet<string>): Hit | null {
    if (!found.length || found.length > 4) return null;
    // the thing first, then its colour, its size, and how much of it
    const late = (slot: string): number => (/colour|kleur|size|^(?:qty|peso|gewicht|bolas|kugeln|shariki)$/i.test(slot) ? 1 : 0);
    found.sort((a, b) => late(a.slot) - late(b.slot) || a.from - b.from);
    const wordsOf = (list: Found[]): Set<number> => new Set(list.flatMap((f) => Array.from({ length: f.to - f.from }, (_, i) => f.from + i)));
    // what is left of the text may be a sentence of its own: 「I would like to book a table」
    const taken = wordsOf(found);
    const rest = this.same(read(r.tokens.filter((_, i) => !taken.has(i)).join(' '), this.l1), { ...at, after: at.after ?? r.lead ?? undefined, then: true });
    const around = rest && rest.near !== ELSEWHERE ? rest : null;

    const wanted = [...new Set(found.map((f) => `${f.slot}/${f.option}`))];
    // (a bare number is an answer to 「how many?」, and no part of 「two tickets」)
    const own = (name: string): Line | undefined => (name.startsWith('qty/') && !first.has('qty') ? undefined : this.town.speech.options[name.split('/')[0]]?.[name.split('/')[1]]);
    const chip = (names: string[], where: 'node' | 'talk' | 'elsewhere'): Line | undefined => this.naming(names, at, where)?.line;
    const whole = around ? undefined : (chip(wanted, 'node') ?? (wanted.length > 1 ? chip(wanted, 'talk') : undefined));
    const lines: Line[] = [];
    const ids: string[] = [];
    const said = new Set<string>();
    let near = NODE;
    for (const name of wanted) {
      // one of several things is said shortly: 「Para cuatro personas. El viernes.」
      const line = whole ?? (wanted.length > 1 || around ? undefined : chip([name], 'node')) ?? own(name) ?? chip([name], 'node') ?? chip([name], 'talk') ?? chip([name], 'elsewhere');
      if (!line) continue;
      if (!lines.includes(line)) lines.push(line);
      ids.push(name);
      said.add(name);
      const slot = name.split('/')[0];
      near = Math.min(near, here.has(slot) ? NODE : talk.has(slot) ? TALK : ELSEWHERE);
    }
    // (「two」 is no answer for who said 「two apple pies」)
    const thing = (names: string[]): boolean => names.some((n) => !late(n.split('/')[0]));
    if (!lines.length || (thing(wanted) && !thing(ids))) return null;

    // a word is covered when it names one of the things said, or when the line has it too (「I like」 video games); some go without saying
    const gloss = new Map(lines.flatMap((l) => [...read(l[this.l1], this.l1).stems]));
    const named = wordsOf(found.filter((f) => said.has(`${f.slot}/${f.option}`)));
    const given = near === ELSEWHERE ? new Set<string>() : this.given(at);
    const abroad = !!at.scenario && Object.values(at.scenario.nodes).some((n) => n.intents.some((i) => i.capture === 'destination'));
    const weights = new Map<string, { w: number; covered: boolean }>();
    r.tokens.forEach((token, i) => {
      if (LITTLE[this.l1].has(token) && !named.has(i)) return;
      // (how many, or where the letter goes, is asked in its turn)
      const aside = /^\d+$/.test(token) || (abroad && this.countries.some((c) => c.names.has(token)));
      weights.set(stems[i], { w: aside ? 0.3 : this.weight(stems[i], true), covered: named.has(i) || gloss.has(stems[i]) || !!weights.get(stems[i])?.covered });
    });
    const share = (list: Array<[string, { w: number; covered: boolean }]>): number => {
      const sum = (l: typeof list): number => l.reduce((n, [, { w }]) => n + w, 0);
      return list.length ? sum(list.filter(([, { covered }]) => covered)) / sum(list) : 1;
    };
    const all = share([...weights]) > 0.999;
    const both = !all && !!around && said.size === wanted.length;
    const told = share([...weights].filter(([s, { covered }]) => covered || !given.has(s)));
    // 「the trousers are too long」 asks for no trousers, and 「it is cold today」 for no day
    const enough = near === NODE ? 0.45 : near === TALK ? 0.6 : wanted.some((w) => w.startsWith('day/')) ? 1 : 0.7;
    if (!all && !both && told < (this.l1 === 'en' && /(?:^| )(?:is|are|was|were|has|had|did|does) /.test(r.body) ? Math.max(0.7, enough) : enough)) return null;
    if (both) {
      // (「I would like to book a table for four」, and 「a coffee, that's all」)
      const from = r.tokens.findIndex((token, i) => !taken.has(i) && !LITTLE[this.l1].has(token));
      const at = from > Math.min(...found.map((f) => f.from)) ? lines.length : 0;
      lines.splice(at, 0, ...around!.lines);
      ids.splice(at ? ids.length : 0, 0, ...around!.ids);
    }
    const sure = (all || both || told > 0.999) && !r.seeks;
    const much = (list: Iterable<readonly [string, boolean]>): string[] => [...list].filter(([, m]) => m).map(([s]) => s);
    const mine = all ? much(r.stems) : much([...r.stems].filter(([s]) => stems.some((x, i) => x === s && named.has(i))));
    const theirs = much(gloss);
    const exact = (all || (both && around!.exact)) && sure && mine.length === theirs.length && mine.every((s) => gloss.has(s) || gloss.has(`h${s}`));
    const score = (sure ? 0.94 : r.seeks ? Math.min(0.7, told) : 0.5 + 0.4 * told) + near;
    const answer = r.lead && !whole ? this.saying.get(r.lead)?.[0] : undefined;
    return { ids: [...(answer ? [answer.id] : []), ...ids], lines: [...(answer ? [answer.line] : []), ...lines], vars: (both && around?.vars) || {}, score, near, sure, exact };
  }

  // ---- alike ----

  private weight(stem: string, much: boolean): number {
    return much ? 1 / (1 + 0.25 * Math.log2(1 + (this.count.get(stem) ?? 0))) : 0.15;
  }

  private alike(a: Read, b: Read, here = false): number {
    let both = 0;
    let shared = 0;
    let mine = 0;
    let theirs = 0;
    for (const [s, much] of a.stems) {
      const w = this.weight(s, much);
      if (!b.stems.has(s)) mine += w;
      else {
        both += w;
        // (「Hi Lucía」 and 「So tasty, Lucía!」 have nothing in common)
        if (much && !this.people.has(s)) shared++;
      }
    }
    if (!shared) return 0;
    for (const [s, much] of b.stems) if (!a.stems.has(s)) theirs += this.weight(s, much);
    const told = both / (both + mine);
    const kept = both / (both + theirs);
    let out = Math.max(both / (both + mine + theirs), 0.75 * told * Math.min(1, kept * 2), 0.8 * kept * (told >= 0.5 ? 1 : here ? told * 2 : told));
    if (a.not !== b.not || (a.lead && b.lead && a.lead !== b.lead)) out *= 0.4;
    else if (a.lead !== b.lead) out *= 0.95;
    if (a.ask !== b.ask) out *= 0.75;
    if (a.numbers !== b.numbers) out *= 0.5;
    return out;
  }

  /** the line that comes closest */
  private closest(r: Read, at: Moment, priced = false): Hit | null {
    const means = new Map<SayingId, number>();
    for (const [id, ways] of this.ways) means.set(id, Math.max(...ways.map((w) => this.alike(r, w.read))));
    let best: Hit | null = null;
    for (const s of this.said) {
      const near = this.near(s, at);
      // (「How much is a kilo of oranges?」 is never 「A kilo of oranges, please」)
      if (near === null || (priced && !s.ways.some((w) => PRICED[this.l1].test(w.body)))) continue;
      let like = 0;
      for (const w of s.general ? [] : s.ways) like = Math.max(like, this.alike(r, w, near === NODE));
      for (const id of s.sayings) like = Math.max(like, means.get(id)!);
      if (like >= ALIKE.get(near)! && (!best || like + near > best.score)) best = this.hit(s, at, like, near, false, false);
    }
    return best;
  }

  // ---- a name ----

  /** 「my name is Sam」 → 「my name is {name}」, Sam; after 「I am …」, and by itself, only where somebody asks who is there */
  private named(raw: string, asked: boolean): { text: string; name: string } | null {
    const ar = this.l1 === 'ar';
    const sure = ar
      ? /(?:^|\s)(?:و?[إا]?سم[يى](?:\s+هو)?|نادني|ناديني|نادوني|ب[إا]سم|على\s+[إا]سم|ال[إا]سم)\s+/
      : /\b(?:my name(?:['’]?s| is)?|call me|i(?:['’]?m| am) called|(?:people|they|friends|everyone) calls? me|(?:in|under|on|for) the name(?: of)?|the name(?:['’]s| is)|name is)\s+/i;
    const maybe = ar ? /(?:^|\s)(?:[أا]نا|هذا|هذه|معك|معاك)\s+/g : /\b(?:i(?:['’]?m| am)|this is|it(?:['’]?s| is)|for)\s+/gi;
    const cut = (at: number): { before: string; after: string } => ({ before: raw.slice(0, at), after: raw.slice(at) });
    const strong = sure.exec(raw);
    if (strong) return this.nameIn(cut(strong.index + strong[0].length), true);
    if (!asked) return null;
    const bare = (text: string): string => text.trim().replace(/[.!،,\s]+$/, '');
    for (const m of raw.matchAll(maybe)) {
      const { before, after } = cut(m.index + m[0].length);
      // (「أنا جميلة」 says who is there, when that was the question)
      const found = this.nameIn({ before, after }, false) ?? (ar && words(bare(after)).length === 1 ? this.nameIn({ before, after: bare(after) }, false, true) : null);
      if (found) return found;
    }
    return words(bare(raw)).length <= 2 ? this.nameIn({ before: '', after: bare(raw) }, false, true) : null;
  }

  /** a word that is no name although an Arabic name can be a word (「جميلة」, 「نور」): 「مرحبا」, 「نعم」, 「مصري」 */
  private noName(word: string): boolean {
    const r = read(word, this.l1);
    return !!r.lead || [...this.meaningsOf(r).keys()].some((id) => id !== 'great' && id !== 'beautiful') || this.countries.some((c) => c.people.has(r.body) || c.names.has(r.body));
  }

  /** the name a text begins with: a word with a capital letter, or one this reader has never seen. Its second part needs the capital */
  private nameIn({ before, after }: { before: string; after: string }, sure: boolean, whole = false): { text: string; name: string } | null {
    const ar = this.l1 === 'ar';
    const taken: string[] = [];
    let end = 0;
    for (const m of after.matchAll(/\s*([\p{L}\p{M}][\p{L}\p{M}'’-]*)/gu)) {
      if (m.index !== end || taken.length === 3) break;
      const word = m[1];
      const plain = tidy(word, this.l1);
      const never = (ar ? NO_NAME_AR : NO_NAME).has(plain) || (ar && !sure && this.noName(word));
      const known = never || this.english.has(plain);
      const big = /^\p{Lu}/u.test(word) && !/^I\b/.test(word);
      if (!taken.length) {
        if (never && !(sure && big)) break;
        if (known && !sure && (!big || whole) && !(ar && whole)) break;
      } else if (ar ? known || /^و/.test(word) || /\S/.test(after.slice(m.index + m[0].length).replace(/[.!،,؟?].*$/s, '')) : !big || known) break;
      taken.push(word);
      end = m.index + m[0].length;
    }
    if (!taken.length || (whole && end < after.length)) return null;
    const name = taken.join(' ').replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    return { text: `${before}{name}${after.slice(end)}`, name };
  }

  // ---- a text ----

  /** the word that was meant: 「a cofee」. One letter more, less or other, in a word of five letters or more, and only one word that it can be */
  private spelled(raw: string): string {
    if (this.l1 === 'ar') return raw.replace(/[\u0621-\u065f\u0670]{5,}/g, (word) => this.pair(normAr(word)) ?? word);
    return raw.replace(/[\p{L}'’-]+/gu, (word) => {
      const w = word.toLowerCase();
      if (!/^[a-z]{5,}$/.test(w) || this.english.has(w) || this.stemmed.has(stemEn(w)) || tidyEn(w) !== w) return word;
      const near = [...this.vocabulary].filter((v) => v[0] === w[0] && v.length > 3 && oneApart(v, w));
      return near.length === 1 ? near[0] : word;
    });
  }

  /** two of a thing are one word in Arabic (قهوتين): 「two coffee」, when the town knows the one and not the two */
  private pair(word: string): string | null {
    const known = (w: string): boolean => this.stemmed.has(stemAr(tidyAr(w)));
    if (/\d/.test(tidyAr(word)) || known(word)) return null;
    for (const [, before, one] of [/^()(?:ال)?(.{3,})(?:ين|ان)$/.exec(word), /^([وبلف])(?:ال)?(.{3,})(?:ين|ان)$/.exec(word)].filter((m) => !!m)) {
      const single = [one.replace(/ت$/, 'ه'), one].find(known);
      if (single) return `${before}${before && ' '}اثنين ${single}`;
    }
    return null;
  }

  /** a thing the conversation has a name for: 「I have a scarf for you」 is 「I have {gift} for you」 */
  private called(raw: string, vars: Vars = {}): string {
    for (const [name, v] of Object.entries(vars)) {
      const thing = v?.gloss && words(tidy(v.gloss[this.l1], this.l1));
      if (!thing?.length) continue;
      const t = raw.split(/\s+/);
      for (let i = 0; i < t.length; i++)
        for (let k = Math.min(t.length - i, thing.length + 1); k > 0; k--)
          if (tidy(t.slice(i, i + k).join(' '), this.l1) === thing.join(' ')) return [...t.slice(0, i), `{${name}}${/[.,!?،؟]*$/.exec(t[i + k - 1])![0]}`, ...t.slice(i + k)].join(' ');
    }
    return raw;
  }

  /** without the name of who is spoken to: 「Hi Lucía, I'm Sam」 is 「Hi, I'm Sam」. Who is only spoken of stays: 「Is Javi coming?」 */
  private addressed(raw: string): string {
    const t = raw.trim().split(/\s+/);
    const stops = (w: string): boolean => /[,،.!?؟;:–—-]$/.test(w);
    for (let i = 0; i < t.length; i++) {
      let to = i;
      while (to < t.length && this.people.has(tidy(t[to], this.l1)) && (to === i || !stops(t[to - 1]))) to++;
      if (to === i || to - i === t.length || (to < t.length && !stops(t[to - 1]))) continue;
      const call = this.l1 === 'ar' && t[i - 1] === 'يا';
      const from = call ? i - 1 : i;
      const before = t.slice(0, from);
      const last = before.length - 1 - [...before].reverse().findIndex(stops);
      // after a pause, or right behind something that is said to somebody: 「thank you Lucía」
      if (from && !call && !stops(before[from - 1]) && !this.meant.has(tidy(before.slice(before.some(stops) ? last + 1 : 0).join(' '), this.l1))) continue;
      const end = /[,،.!?؟;:–—-]*$/.exec(t[to - 1])![0];
      const head = before.join(' ').replace(/[,،]$/, '');
      return [`${head}${head ? end : ''}`, ...t.slice(to)].filter(Boolean).join(' ');
    }
    return raw;
  }

  private one(raw: string, at: Moment): Hit | null {
    const node = at.nodeId ? at.scenario?.nodes[at.nodeId] : undefined;
    const name = this.named(raw, !!node?.intents.some((i) => i.capture === 'name'));
    const now: Moment = { ...at, vars: { ...at.vars, name: name ? { ja: name.name, raw: true } : (undefined as never) } };
    const text = name?.text ?? this.called(this.spelled(raw), at.vars);
    const r = read(text, this.l1);
    if (!r.full) return null;
    const next = at.priced ? this.nextCost(raw, now) : null;
    if (next) return next;
    const priced = PRICED[this.l1].test(r.body);
    const asked = { from: !!node?.intents.some((i) => i.capture === 'country' || i.slot === 'country') && !node.intents.some((i) => i.capture === 'destination'), to: !!node?.intents.some((i) => i.capture === 'destination') };
    const hits = [this.same(r, now), ...(name ? [] : [this.cost(r, now), ...(priced ? [] : [this.place(r, now, asked, raw), this.things(r, now)])])].filter((h): h is Hit => !!h);
    const sure = hits.filter((h) => h.sure);
    if (!sure.length) {
      const like = priced && !this.sold(r, now) ? null : (this.closest(r, now, priced) ?? (priced ? this.howMuch(now) : null));
      if (like) hits.push(like);
    }
    return (sure.length ? sure : hits).reduce<Hit | null>((best, h) => (best && best.score >= h.score ? best : h), null);
  }

  /** one sentence: as it stands, or as the two it was said as (「yes a coffee please」, 「I am from Egypt and you」) */
  private sentence(raw: string, at: Moment): Hit[] | null {
    const whole = this.one(raw, at);
    if (whole?.sure) return [whole];
    const t = raw.trim().split(/\s+/);
    const join = (from: number, to: number): string => t.slice(from, to).join(' ');
    const sure = (hits: Hit[] | null): hits is Hit[] => !!hits?.length && hits.every((h) => h.sure);
    let partly: Hit[] | null = null;
    // what can be said of it when the rest cannot: 「thank you for the invitation」, 「a cappuccino and a piece of apple pie」
    let some: Hit[] | null = null;
    for (let k = Math.min(5, t.length - 1); k > 0; k--) {
      const start = tidy(join(0, k), this.l1);
      if (!this.starts.has(start)) continue;
      // 「no sugar」 is no 「no」
      const answer = this.answer(start);
      if (answer === 'no' && !/[,،.!;:–—-]$/.test(t[k - 1]) && !LEADS[this.l1].after.test(tidy(join(k, t.length), this.l1))) continue;
      const a = this.one(join(0, k), at);
      if (!a?.sure) continue;
      const b = this.sentence(join(k, t.length), { ...at, after: answer ?? at.after, then: true });
      if (!b) {
        if (!answer) some ??= [a];
        continue;
      }
      const both = joined([a], b);
      if (sure(b)) return both;
      partly ??= both;
    }
    for (let k = Math.max(1, t.length - 5); k < t.length; k++) {
      if (!this.ends.has(tidy(join(k, t.length), this.l1))) continue;
      const b = this.one(join(k, t.length), { ...at, then: true });
      const a = b?.sure ? this.sentence(join(0, k), at) : null;
      if (!a || !b) continue;
      if (sure(a)) return joined(a, [b]);
      partly ??= joined(a, [b]);
    }
    for (let k = 1; k < t.length; k++) {
      // (「I'm Sam from Egypt」 says two things without an 「and」)
      const from = (this.l1 === 'ar' ? /^من$/ : /^from$/i).test(t[k]) ? t[k] : undefined;
      const and = from ?? (this.l1 === 'ar' ? /^و(.{2,})$/.exec(t[k])?.[1] : /^(?:and|but|because)$/i.test(t[k]) && k < t.length - 1 ? '' : undefined);
      if (and === undefined) continue;
      const a = this.sentence(join(0, k), at);
      if (from && !a?.some((h) => h.vars.name)) continue;
      const b = this.further([and, join(k + 1, t.length)].filter(Boolean).join(' '), a, { ...at, then: true });
      if (sure(a) && sure(b)) return joined(a, b);
      if (sure(a) || sure(b)) some ??= sure(a) ? a : b;
    }
    if (partly && (!whole || Math.min(...partly.map((h) => h.score)) >= whole.score)) return partly;
    return whole ? [whole] : some && closest(some);
  }

  /** What follows in the same breath. After a price question it asks for a price as well: 「How much is the coat and the scarf?」 orders no scarf */
  private further(rest: string, before: Hit[] | null, at: Moment): Hit[] | null {
    if (!before?.length || !before.every((h) => h.ids.every((id) => id.startsWith('cost:')))) return this.sentence(rest, at);
    const price = this.sentence(`${this.l1 === 'ar' ? 'كم سعر' : 'how much is'} ${rest}`, at);
    if (price?.every((h) => h.sure && h.ids.every((id) => id.startsWith('cost:')))) return price;
    const other = this.sentence(rest, at);
    return other?.some((h) => h.ids.some((id) => id.includes('/'))) ? null : other;
  }

  private answer(text: string): 'yes' | 'no' | undefined {
    const { yes, no } = LEADS[this.l1];
    return yes.has(text) ? 'yes' : no.has(text) ? 'no' : undefined;
  }

  say(raw: string, at: SayAt): Hit[] | null {
    const whole = this.one(raw, at);
    if (whole?.sure) return [whole];
    const talk = this.addressed(raw);
    if (talk !== raw) return this.say(talk, at);
    // (a comma between two digits and the colon of 「8:30」 end no sentence)
    const sentences = raw
      .replace(/(\d)[.,](\d)/g, '$1:$2')
      .split(/[.!?;,،؛؟\n]+/)
      .map((s) => s.trim())
      .filter((s) => s && tidy(s, this.l1).replace(POLITE[this.l1], '').trim());
    if (sentences.length < 2) return this.sentence(raw, at);
    const node = at.nodeId ? at.scenario?.nodes[at.nodeId] : undefined;
    let after: 'yes' | 'no' | undefined;
    let before: Hit[] | null = null;
    const parts = sentences.map((s, i) => {
      const hits = this.further(s, before, { ...at, after, ...(i ? { then: true } : {}) });
      before = hits;
      after = this.answer(tidy(s, this.l1));
      // a bare yes or no without the rest is an answer only where one is expected
      const alone = !after || (!!hits && !!node && !!matchNodeIntent(node, hits[0].lines[0].ja, this.lang));
      return { hits, alone };
    });
    const said = parts.flatMap((p) => (p.hits ? [p.hits] : []));
    if (said.length === parts.length) return said.reduce(joined);
    if (whole) return [whole];
    const some = parts.flatMap((p) => (p.hits?.every((h) => h.sure) && p.alone ? [p.hits] : []));
    return some.length ? closest(some.reduce(joined)) : null;
  }

  /** whether a text is English: a word that the town's language does not have, and none that only the town's language has */
  isEnglish(raw: string): boolean {
    const name = this.named(raw, false);
    let known = 0;
    let other = 0;
    let only = false;
    for (const token of (name?.text.replace('{name}', '') ?? raw).split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))) {
      if (!token || /^\d/.test(token)) continue;
      const english = words(tidyEn(token)).every((w) => /^\d+$/.test(w) || this.english.has(w) || LITTLE.en.has(w) || this.stemmed.has(stemEn(w)));
      const town = this.lang.isTarget(token);
      if (english) {
        known++;
        if (!town || /^(?:i|it|that|what|let|you|we|they|there|don|can|isn|doesn|didn|won|couldn)['’](?:m|s|d|t|ll|ve|re)$/i.test(token)) only = true;
      } else if (/^\p{Lu}/u.test(token) && known + other > 0) continue;
      else if (town) return false;
      else other++;
    }
    return only && known >= other;
  }
}

/** the parts of a text one after the other: 「yes」 and 「Yes, I like winter」 is one yes, 「That’s all, thanks」 and 「thanks」 is one thanks */
function joined(a: Hit[], b: Hit[]): Hit[] {
  const last = a[a.length - 1];
  if (last && b[0]?.lead && /^say:(?:yes|no)$/.test(last.ids.join())) return [...a.slice(0, -1), ...b];
  return b[0]?.ids.join() === 'say:thanks' && last && /\bthank/i.test(last.lines[last.lines.length - 1].en) ? [...a, ...b.slice(1)] : [...a, ...b];
}

/** only a part of what was said */
function closest(hits: Hit[]): Hit[] {
  return hits.map((h) => ({ ...h, sure: false, exact: false, score: Math.min(h.score, 0.6) }));
}

function varsOf(ja: string): string[] {
  return [...new Set([...ja.matchAll(VAR)].map((m) => m[1]))];
}

/** every reply option of a moment, whoever it is for */
function chipsOf(n: SceneNode): Suggestion[] {
  return [...(n.suggestions ?? []), ...Object.values(n.suggestionsByL1 ?? {}).flatMap((l) => l ?? [])];
}

/** one letter more, one less, one other, or two that changed places */
function oneApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

const readers = new Map<string, TownReader>();

function readerOf(lang: TargetLanguage, l1: L1, enough?: () => boolean): TownReader | null {
  if (!lang.say) return null;
  const id = `${lang.id}:${l1}`;
  let r = readers.get(id);
  if (!r) readers.set(id, (r = new TownReader(lang, lang.say, l1)));
  return r.prepare(enough) ? r : null;
}

/**
 * Makes `sayIt` ready ahead of the first sentence, a piece at a time until `enough`: all at once, a slow phone stands still for most of a second. True when
 * it is ready. (Beside Arabic, English is looked at as well: isEnglish.)
 */
export function prepareSayIt(lang: TargetLanguage, l1: L1, enough?: () => boolean): boolean {
  return !lang.say || (!!readerOf(lang, l1, enough) && !!readerOf(lang, 'en', enough));
}

/** English typed where the town's language is expected: 「I want water」 has two words that are Dutch as well, and it is English. */
export function isEnglish(text: string, lang: TargetLanguage): boolean {
  return readerOf(lang, 'en')?.isEnglish(text) ?? false;
}

/** The town's line for what a learner said in English or Arabic, or null when the town has none. */
export function sayIt(text: string, l1: L1, lang: TargetLanguage, at: SayAt = {}): TranslationResult | null {
  const hits = readerOf(lang, l1)?.say(text, at);
  if (!hits?.length) return null;
  const lines = hits.flatMap((h) => h.lines).filter((l, i, all) => all.findIndex((x) => x.ja === l.ja) === i);
  const vars = Object.assign({}, ...hits.map((h) => h.vars).reverse()) as Vars;
  const fill = (gloss: 'en' | 'ar'): string => lines.map((l) => l[gloss]).join(' ').replace(VAR, (_, v: string) => vars[v]?.gloss?.[gloss] ?? vars[v]?.ja ?? '');
  const meaning = { en: fill('en'), ar: fill('ar') };
  const exact = hits.every((h) => h.exact);
  return {
    phraseIds: hits.flatMap((h) => h.ids),
    ja: lines.map((l) => l.ja).join(' '),
    vars,
    confidence: Math.min(1, ...hits.map((h) => h.score)),
    exact,
    lang: l1,
    // (not when it would only repeat what was said)
    ...(exact && read(meaning[l1], l1).full === read(text, l1).full ? {} : { meaning }),
  };
}
