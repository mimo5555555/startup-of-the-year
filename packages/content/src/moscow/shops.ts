// Moscow's street in Russian (Russian step 1): five places, the staff saying вы. The coffee shop 「Зерно」 (Dasha: a cappuccino, what
// syrniki are), the bulochnaya (Galina Petrovna: a baton or a Borodinsky loaf, a pirozhok with cabbage or cherries), the stolovaya (Nina
// Ivanovna: the first course, the second, a kompot), the Metro ticket office (Olga: a Troika card, one journey, a top-up; then the yellow
// circle on the turnstile) and the flower kiosk (Rustam: flowers by the stem, and never an even number, which is for funerals).
import type { AvatarSpec, Character, IntentDef, Scenario } from '../types';
import { L, S, asRecord, node, say } from '../tokyo/dsl';
import { saidEarly } from '../townshops';
import { BILL_RU, ENOUGH_RU, PAY_CHIPS_RU, QUESTIONS_RU, askToPayRu, payIntentsRu, saleDoneRu, shortOfMoneyRu } from './common';

/** kopecks, by slot option (the flowers by the stem) */
export const MOSCOW_PRICES: Record<string, number> = {
  kapuchino: 25000, latte: 28000, amerikano: 20000, chai: 15000, syrniki: 32000, kruassan: 18000,
  baton: 6000, borodinsky: 7500, kapusta: 5500, vishnya: 6000, pryanik: 35000,
  borshch: 18000, sup: 15000, pelmeni: 25000, grechka: 22000, kompot: 6000,
  poezdka: 9000, karta: 8000, popolnenie: 50000,
  rozy: 15000, tyulpany: 9000, khrizantemy: 12000,
};

const person = (id: string, name: string, en: string, ar: string, age: number, job: [string, string], bio: [string, string], personality: [string, string], interests: string[], voice: 'f' | 'm', avatar: AvatarSpec, scenarioId: string): Character => ({
  id,
  name: { ja: name, reading: name, en, ar },
  age,
  job: { en: job[0], ar: job[1] },
  bio: { en: bio[0], ar: bio[1] },
  personality: { en: personality[0], ar: personality[1] },
  interests,
  speaking: { rate: 1, pitch: voice === 'f' ? 1.06 : 0.96, voice },
  avatar,
  locationId: scenarioId,
  scenarioId,
});

export const DASHA = person('dasha', 'Даша Лебедева', 'Dasha Lebedeva', 'داشا ليبيديفا', 23, ['Barista at the coffee shop «Zerno»', 'نادلة في مقهى «زيرنو»'],
  ['Studies design and makes the best cappuccino on the street. Draws a little heart in the foam for her regulars.', 'تدرس التصميم وتعدّ أفضل كابتشينو في الشارع. ترسم قلبًا صغيرًا في الرغوة لزبائنها الدائمين.'],
  ['Cheerful, quick, a little shy', 'مرحة، سريعة، خجولة قليلًا'], ['art', 'music'], 'f',
  { skin: '#f2d4bf', hair: { style: 'ponytail', color: '#c8a26b' }, top: '#2f2f2f', bottom: '#3b4a5a', shoes: '#f0f0f0', accent: '#d4a24c', accessories: ['apron'] }, 'mos_kofeinya');
export const GALINA = person('galina', 'Галина Петровна', 'Galina Petrovna', 'غالينا بتروفنا', 63, ['Baker at the bulochnaya', 'خبّازة في المخبز'],
  ['Has sold bread on this street since Soviet times. Calls every customer 「дорогой」 or 「дорогая」 in her head, and 「вы」 out loud.', 'تبيع الخبز في هذا الشارع منذ العهد السوفيتي. تنادي كل زبون «يا عزيزي» في سرّها، و«حضرتك» بصوت عالٍ.'],
  ['Warm, strict about bread, proud of her pirozhki', 'دافئة، صارمة في أمور الخبز، فخورة بفطائرها'], ['food', 'books'], 'f',
  { skin: '#f0d0b8', hair: { style: 'bob', color: '#d8d2c8' }, top: '#f5f0e6', bottom: '#5a4a3a', shoes: '#3a2c22', accent: '#b23a48', accessories: ['apron', 'glasses'] }, 'mos_bulochnaya');
export const NINA = person('nina', 'Нина Ивановна', 'Nina Ivanovna', 'نينا إيفانوفنا', 58, ['Cook at the stolovaya (canteen)', 'طاهية في المطعم الشعبي («ستولوفايا»)'],
  ['Serves the first course, the second and kompot to half the street every lunchtime. Nobody leaves her stolovaya hungry.', 'تقدّم الطبق الأول والثاني و«الكومبوت» لنصف الشارع كل يوم عند الغداء. لا أحد يخرج من مطعمها جائعًا.'],
  ['Motherly, busy, generous with portions', 'حنونة، مشغولة، كريمة في الحصص'], ['food'], 'f',
  { skin: '#efcfb4', hair: { style: 'bun', color: '#7a5a3a' }, top: '#ffffff', bottom: '#2f3b4f', shoes: '#2a2a2a', accent: '#c0392b', accessories: ['apron'] }, 'mos_stolovaya');
export const OLGA = person('olga', 'Ольга Фёдорова', 'Olga Fyodorova', 'أولغا فيودوروفا', 47, ['Ticket office at the Metro', 'شبّاك التذاكر في المترو'],
  ['Sells Troika cards at the station and knows every line of the Moscow Metro by heart, including the new ones.', 'تبيع بطاقات «ترويكا» في المحطة وتحفظ كل خطوط مترو موسكو عن ظهر قلب، حتى الجديدة منها.'],
  ['Calm, precise, kind under the uniform', 'هادئة، دقيقة، لطيفة تحت الزيّ الرسمي'], ['travel', 'books'], 'f',
  { skin: '#f2d6c2', hair: { style: 'short', color: '#4a3526' }, top: '#1f4e9a', bottom: '#2c2c34', shoes: '#1c1c1c', accent: '#d7263d', accessories: ['glasses'] }, 'mos_metro');
export const RUSTAM = person('rustam', 'Рустам Алиев', 'Rustam Aliyev', 'رستم علييف', 45, ['Florist at the flower kiosk', 'بائع زهور في كشك الزهور'],
  ['Keeps the flower kiosk open day and night: roses for a birthday, tulips in spring, and a lesson on Russian flower etiquette for free.', 'يُبقي كشك الزهور مفتوحًا ليلًا ونهارًا: ورد لأعياد الميلاد، وتيوليب في الربيع، ودرس مجاني في آداب الزهور الروسية.'],
  ['Charming, talkative, a romantic', 'لطيف، كثير الكلام، رومانسي'], ['nature', 'music'], 'm',
  { skin: '#d9a77f', hair: { style: 'short', color: '#1d1a18' }, top: '#2e7d32', bottom: '#33302c', shoes: '#2f2f2f', accent: '#e63946', accessories: ['apron'] }, 'mos_tsvety');

const steps = (...s: Array<[string, string, string]>) => s.map(([id, en, ar]) => ({ id, text: { en, ar } }));
const shop = (id: string, characterId: string, level: 'A1' | 'A2', title: [string, string], setup: [string, string], st: Array<[string, string, string]>, nodes: Scenario['nodes']): Scenario => ({
  id,
  locationId: id,
  characterId,
  level,
  title: { en: title[0], ar: title[1] },
  setup: { en: setup[0], ar: setup[1] },
  minutes: 3,
  steps: steps(...st),
  start: 'start',
  nodes,
});
const NO_MORE = [...ENOUGH_RU, ...BILL_RU];

// ---------- the coffee shop 「Зерно」 ----------
const orderCoffee: IntentDef = {
  id: 'order',
  slot: 'coffee',
  slotRequired: true,
  alsoSlots: ['qty', 'coffeeFood'],
  none: ['какой чай', 'какие', 'что за'],
  next: 'food',
  step: 'order',
  request: true,
  ideal: L('Капучино, пожалуйста.', 'A cappuccino, please.', 'كابتشينو من فضلك.'),
};
const COFFEE_FOOD = { slot: 'coffeeFood', in: ['syrniki', 'kruassan'] };
const foodFirst = saidEarly(COFFEE_FOOD, { reply: L('Хорошо! А что будете пить?', 'Good! And what will you have to drink?', 'حسنًا! وماذا تشرب؟'), step: 'food', questions: QUESTIONS_RU, enough: ENOUGH_RU, next: 'pay' });
export const MOS_KOFEINYA = shop('mos_kofeinya', 'dasha', 'A1', ['A coffee at «Zerno»', 'قهوة في مقهى «زيرنو»'],
  ['The coffee shop 「Зерно」 (“coffee bean”) on the corner. Order a drink, maybe something to eat, and pay.', 'مقهى «زيرنو» («حبة البن») على الناصية: طلب مشروب، وربما شيء للأكل، ثم الدفع.'],
  [['order', 'Order a drink', 'طلب مشروب'], ['food', 'Something to eat?', 'شيء للأكل؟'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Здравствуйте! Что будете заказывать?', 'Hello! What would you like to order?', 'مرحبًا! ماذا ستطلب؟'))],
      suggestions: [S('Капучино, пожалуйста.', 'A cappuccino, please.', 'كابتشينو من فضلك.'), S('Мне латте, пожалуйста.', 'A latte for me, please.', 'لي لاتيه من فضلك.'), S('А какой чай у вас есть?', 'And what tea do you have?', 'وما الشاي الذي لديكم؟')],
      intents: [orderCoffee, ...foodFirst, { id: 'ask_tea', any: ['какой чай', 'какие чаи', 'что за чай'], next: 'tea', boost: 10 }],
    }),
    node({
      id: 'tea',
      say: [say(L('Чёрный и зелёный. Какой вам?', 'Black and green. Which would you like?', 'أسود وأخضر. أيّهما تريد؟'))],
      suggestions: [S('Чёрный чай, пожалуйста.', 'Black tea, please.', 'شاي أسود من فضلك.'), S('Зелёный, пожалуйста.', 'Green, please.', 'الأخضر من فضلك.')],
      intents: [{ ...orderCoffee, none: [] }, ...foodFirst],
    }),
    node({
      id: 'food',
      say: [
        say(L('Отлично! Что-нибудь ещё?', 'Great! Anything else?', 'ممتاز! شيء آخر؟'), COFFEE_FOOD),
        say(L('Что-нибудь ещё? У нас свежие сырники.', 'Anything else? We have fresh syrniki.', 'شيء آخر؟ لدينا «سيرنيكي» طازجة.')),
      ],
      suggestions: [S('Да, сырники, пожалуйста.', 'Yes, syrniki, please.', 'نعم، «سيرنيكي» من فضلك.'), S('А что такое сырники?', 'And what are syrniki?', 'وما هي «السيرنيكي»؟'), S('Нет, спасибо.', 'No, thank you.', 'لا، شكرًا.')],
      intents: [
        { id: 'what_syrniki', any: ['что такое', 'что это'], stay: true, boost: 10, reply: L('Это жареные оладьи из творога. Со сметаной — очень вкусно!', 'They’re fried pancakes made of curd cheese. With smetana (sour cream) they’re delicious!', 'إنها فطائر مقلية من جبن القريش. مع القشدة الحامضة لذيذة جدًا!') },
        { id: 'food', slot: 'coffeeFood', slotRequired: true, none: ['что такое'], next: 'pay', step: 'food', request: true, ideal: L('Да, сырники, пожалуйста.', 'Yes, syrniki, please.', 'نعم، «سيرنيكي» من فضلك.') },
        { id: 'no_more', any: NO_MORE, next: 'pay', step: 'food' },
      ],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(L('Спасибо! Хорошего дня!', 'Thank you! Have a good day!', 'شكرًا! يومًا سعيدًا!')),
    shortOfMoneyRu(),
  ]),
);

// ---------- the bulochnaya ----------
const buyBread: IntentDef = {
  id: 'bread',
  slot: 'bread',
  slotRequired: true,
  alsoSlots: ['qty', 'pirozhok', 'pryanik'],
  none: ['что такое', 'что это за'],
  next: 'more',
  step: 'bread',
  request: true,
  ideal: L('Батон, пожалуйста.', 'A white loaf, please.', 'رغيفًا أبيض من فضلك.'),
};
const PIROZHOK = { slot: 'pirozhok', in: ['kapusta', 'vishnya'] };
const PRYANIK = { slot: 'pryanik', in: ['pryanik'] };
const WHICH_BREAD = { reply: L('Хорошо. А какой хлеб?', 'Good. And which bread?', 'حسنًا. وأي خبز؟'), step: 'more', questions: QUESTIONS_RU, enough: ENOUGH_RU, next: 'pay' };
const whichPie: IntentDef = { id: 'which_pie', any: ['пирожок', 'пирожки', 'пирожка'], stay: true, reply: L('С капустой или с вишней?', 'With cabbage or with cherries?', 'بالملفوف أم بالكرز؟') };
// (below the pies themselves: `saidEarly` has a boost of -30)
const sweetsFirst = [...saidEarly(PIROZHOK, WHICH_BREAD), ...saidEarly(PRYANIK, WHICH_BREAD), { ...whichPie, boost: -40 }];
export const MOS_BULOCHNAYA = shop('mos_bulochnaya', 'galina', 'A1', ['Bread at the bulochnaya', 'خبز من المخبز'],
  ['The bulochnaya (bakery) next door. Buy a loaf, maybe a pirozhok, and pay.', 'المخبز المجاور: رغيف، وربما فطيرة، ثم الدفع.'],
  [['bread', 'Buy bread', 'شراء خبز'], ['more', 'Anything else?', 'شيء آخر؟'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'neutral',
      say: [say(L('Здравствуйте. Что вам?', 'Hello. What can I get you?', 'مرحبًا. ماذا تريد؟'))],
      suggestions: [S('Батон, пожалуйста.', 'A white loaf, please.', 'رغيفًا أبيض من فضلك.'), S('Бородинский, пожалуйста.', 'A Borodinsky loaf, please.', 'رغيف «بوروديني» من فضلك.'), S('А что такое бородинский?', 'What is Borodinsky?', 'ما هو «البوروديني»؟')],
      intents: [buyBread, ...sweetsFirst, { id: 'ask_borodinsky', any: ['что такое', 'что это за'], next: 'explain', boost: 10 }],
    }),
    node({
      id: 'explain',
      emotion: 'happy',
      say: [say(L('Это чёрный ржаной хлеб с кориандром. Очень вкусный и полезный!', 'It’s a dark rye bread with coriander. Very tasty and healthy!', 'إنه خبز جاودار أسود بالكزبرة. لذيذ جدًا ومفيد!'))],
      suggestions: [S('Тогда бородинский, пожалуйста.', 'Then a Borodinsky, please.', 'إذن «بوروديني» من فضلك.'), S('Батон, пожалуйста.', 'A white loaf, please.', 'رغيفًا أبيض من فضلك.')],
      intents: [buyBread, ...sweetsFirst],
    }),
    node({
      id: 'more',
      say: [
        say(L('Ещё что-нибудь?', 'Anything else?', 'شيء آخر؟'), PIROZHOK),
        say(L('Ещё что-нибудь?', 'Anything else?', 'شيء آخر؟'), PRYANIK),
        say(
          L(
            'Ещё что-нибудь? Пирожки только из печи, а тульский пряник — хороший подарок.',
            'Anything else? The pirozhki are fresh from the oven, and a Tula gingerbread makes a good present.',
            'شيء آخر؟ الفطائر خرجت للتو من الفرن، وكعكة «تولا» بالعسل هدية جيدة.',
          ),
        ),
      ],
      suggestions: [
        S('Да, пирожок с капустой, пожалуйста.', 'Yes, a pirozhok with cabbage, please.', 'نعم، فطيرة بالملفوف من فضلك.'),
        S('Пирожок с вишней, пожалуйста.', 'A pirozhok with cherries, please.', 'فطيرة بالكرز من فضلك.'),
        S('И тульский пряник, пожалуйста.', 'And a Tula gingerbread, please.', 'وكعكة «تولا» بالعسل من فضلك.'),
        S('Нет, спасибо, всё.', 'No, thanks, that’s all.', 'لا، شكرًا، هذا كل شيء.'),
      ],
      intents: [
        { id: 'pie', slot: 'pirozhok', slotRequired: true, next: 'pay', step: 'more', request: true, ideal: L('Пирожок с капустой, пожалуйста.', 'A pirozhok with cabbage, please.', 'فطيرة بالملفوف من فضلك.') },
        // the present to take home (the dream 「Подарок из Москвы」)
        { id: 'gingerbread', slot: 'pryanik', slotRequired: true, next: 'pay', step: 'more', request: true, ideal: L('Тульский пряник, пожалуйста.', 'A Tula gingerbread, please.', 'كعكة «تولا» بالعسل من فضلك.') },
        whichPie,
        { id: 'no_more', any: NO_MORE, next: 'pay', step: 'more' },
      ],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(L('Спасибо. Приходите ещё!', 'Thank you. Come again!', 'شكرًا. تعال مرة أخرى!')),
    shortOfMoneyRu(),
  ]),
);

// ---------- the stolovaya: первое, второе и компот ----------
const MAIN = { slot: 'main', in: ['pelmeni', 'grechka'] };
const FIRST_COURSE = L('Хорошо! А на первое? Борщ или куриный суп?', 'Good! And for the first course? Borscht or chicken soup?', 'حسنًا! والطبق الأول؟ بورش أم حساء الدجاج؟');
export const MOS_STOLOVAYA = shop('mos_stolovaya', 'nina', 'A1', ['Lunch at the stolovaya', 'غداء في «الستولوفايا»'],
  ['A stolovaya, a canteen with home cooking. Choose the first course (a soup), the second, a drink, and pay at the till.', 'مطعم شعبي بطبخ منزلي: اختيار الطبق الأول (حساء)، ثم الثاني، ومشروب، ثم الدفع عند الصندوق.'],
  [['first', 'Choose the first course', 'اختيار الطبق الأول'], ['second', 'Choose the second course', 'اختيار الطبق الثاني'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Здравствуйте! Что будете? На первое у нас борщ и куриный суп.', 'Hello! What will you have? For the first course we have borscht and chicken soup.', 'مرحبًا! ماذا ستأكل؟ لدينا للطبق الأول بورش وحساء الدجاج.'))],
      suggestions: [S('Борщ, пожалуйста.', 'Borscht, please.', 'بورش من فضلك.'), S('Куриный суп, пожалуйста.', 'Chicken soup, please.', 'حساء الدجاج من فضلك.'), S('Без первого, спасибо.', 'No first course, thanks.', 'بدون الطبق الأول، شكرًا.')],
      intents: [
        { id: 'soup', slot: 'soup', slotRequired: true, alsoSlots: ['main'], none: ['без первого', 'без супа'], next: 'smetana', step: 'first', request: true, ideal: L('Борщ, пожалуйста.', 'Borscht, please.', 'بورش من فضلك.') },
        { id: 'no_soup', any: ['без первого', 'без супа', 'не надо', 'не буду', 'нет'], next: 'second', step: 'first' },
        // the second course said first is kept, and not asked for again; a kompot is asked about in its turn
        saidEarly(MAIN, { reply: FIRST_COURSE, step: 'second', questions: QUESTIONS_RU, enough: [], next: 'drink' })[0]!,
        { id: 'no_soup_main', when: MAIN, any: ['без первого', 'без супа', 'не буду', ...ENOUGH_RU], next: 'drink', step: 'first', boost: 5 },
        { id: 'kompot_early', any: ['компот'], none: QUESTIONS_RU, stay: true, reply: FIRST_COURSE, boost: -30 },
      ],
    }),
    node({
      id: 'smetana',
      say: [
        say(L('Со сметаной?', 'With smetana (sour cream)?', 'مع القشدة الحامضة؟'), { slot: 'soup', in: ['borshch'] }),
        say(L('Хлеб к супу будете?', 'Will you have bread with the soup?', 'هل تريد خبزًا مع الحساء؟')),
      ],
      suggestions: [S('Да, пожалуйста.', 'Yes, please.', 'نعم، من فضلك.'), S('Нет, спасибо.', 'No, thank you.', 'لا، شكرًا.')],
      intents: [
        { id: 'without', any: ['нет', 'не надо', 'без'], next: 'second' },
        { id: 'with', any: ['да', 'конечно', 'давайте', 'со сметаной', 'пожалуйста', 'буду'], none: ['нет', 'без'], next: 'second' },
        { id: 'without_main', when: MAIN, any: ['нет', 'не надо', 'без'], next: 'drink', step: 'second', boost: 5 },
        { id: 'with_main', when: MAIN, any: ['да', 'конечно', 'давайте', 'со сметаной', 'пожалуйста', 'буду'], none: ['нет', 'без'], next: 'drink', step: 'second', boost: 5 },
      ],
    }),
    node({
      id: 'second',
      say: [say(L('А на второе? Пельмени или гречка с котлетой.', 'And for the second course? Pelmeni or buckwheat with a cutlet.', 'والطبق الثاني؟ «بيلميني» أم حنطة سوداء مع شريحة لحم؟'))],
      suggestions: [S('Пельмени, пожалуйста.', 'Pelmeni, please.', '«بيلميني» من فضلك.'), S('Гречку с котлетой, пожалуйста.', 'Buckwheat with a cutlet, please.', 'حنطة سوداء مع شريحة لحم من فضلك.'), S('А что такое пельмени?', 'And what are pelmeni?', 'وما هي «البيلميني»؟')],
      intents: [
        { id: 'what_pelmeni', any: ['что такое', 'что это'], stay: true, boost: 10, reply: L('Это маленькие варёные пирожки с курицей. Наше любимое блюдо!', 'They’re little boiled dumplings with chicken. Our favourite dish!', 'إنها فطائر صغيرة مسلوقة بالدجاج. طبقنا المفضل!') },
        { id: 'main', slot: 'main', slotRequired: true, none: ['что такое'], next: 'drink', step: 'second', request: true, ideal: L('Пельмени, пожалуйста.', 'Pelmeni, please.', '«بيلميني» من فضلك.') },
        { id: 'no_main', any: ['без второго', 'не надо', 'не буду', 'нет', 'ничего'], next: 'drink', step: 'second' },
      ],
    }),
    node({
      id: 'drink',
      say: [say(L('Компот будете?', 'Will you have a kompot?', 'هل تريد «كومبوت»؟'))],
      suggestions: [S('Да, компот, пожалуйста.', 'Yes, a kompot, please.', 'نعم، «كومبوت» من فضلك.'), S('А что такое компот?', 'And what is kompot?', 'وما هو «الكومبوت»؟'), S('Нет, спасибо.', 'No, thank you.', 'لا، شكرًا.')],
      intents: [
        { id: 'what_kompot', any: ['что такое', 'что это'], stay: true, boost: 10, reply: L('Это сладкий напиток из ягод и фруктов. Очень вкусно!', 'It’s a sweet drink made from berries and fruit. Very tasty!', 'إنه مشروب حلو من التوت والفواكه. لذيذ جدًا!') },
        { id: 'no_drink', any: [...NO_MORE, 'не буду'], next: 'pay' },
        { id: 'kompot', slot: 'stolDrink', slotRequired: true, none: ['что такое', 'нет'], next: 'pay', request: true, ideal: L('Да, компот, пожалуйста.', 'Yes, a kompot, please.', 'نعم، «كومبوت» من فضلك.') },
      ],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(L('Приятного аппетита!', 'Enjoy your meal!', 'بالهناء والشفاء!')),
    shortOfMoneyRu(),
  ]),
);

// ---------- the Metro ticket office: the Troika card ----------
const buyTicket: IntentDef = {
  id: 'buy',
  slot: 'troika',
  slotRequired: true,
  alsoSlots: ['qty'],
  none: ['сколько стоит', 'сколько стоят'],
  next: 'pay',
  step: 'ticket',
  request: true,
  ideal: L('Карту «Тройка», пожалуйста.', 'A Troika card, please.', 'بطاقة «ترويكا» من فضلك.'),
};
export const MOS_METRO = shop('mos_metro', 'olga', 'A1', ['A ticket for the Metro', 'تذكرة للمترو'],
  ['The ticket office of the Metro station. Ask for a Troika card (the travel card), one journey or a top-up, and pay.', 'شبّاك التذاكر في محطة المترو: طلب بطاقة «ترويكا» (بطاقة النقل) أو رحلة واحدة أو شحن، ثم الدفع.'],
  [['ticket', 'Ask for a ticket', 'طلب تذكرة'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      say: [say(L('Здравствуйте. Слушаю вас.', 'Hello. How can I help?', 'مرحبًا. تفضّل، أنا أسمعك.'))],
      suggestions: [S('Карту «Тройка», пожалуйста.', 'A Troika card, please.', 'بطاقة «ترويكا» من فضلك.'), S('Одну поездку, пожалуйста.', 'One journey, please.', 'رحلة واحدة من فضلك.'), S('Сколько стоит одна поездка?', 'How much is one journey?', 'كم ثمن الرحلة الواحدة؟')],
      intents: [buyTicket, { id: 'ask_price', any: ['сколько стоит', 'сколько стоят', 'какая цена', 'почем'], next: 'prices', boost: 10 }],
    }),
    node({
      id: 'prices',
      say: [
        say(
          L(
            'Одна поездка — девяносто рублей. «Тройка» стоит восемьдесят, и с ней ездить дешевле.',
            'One journey is ninety rubles. A Troika card costs eighty, and travelling with it is cheaper.',
            'الرحلة الواحدة بتسعين روبلًا. بطاقة «ترويكا» بثمانين، والتنقل بها أرخص.',
          ),
        ),
      ],
      suggestions: [S('Тогда карту «Тройка», пожалуйста.', 'Then a Troika card, please.', 'إذن بطاقة «ترويكا» من فضلك.'), S('Пополните на пятьсот рублей, пожалуйста.', 'Top it up with five hundred rubles, please.', 'اشحنها بخمسمئة روبل من فضلك.'), S('Одну поездку, пожалуйста.', 'One journey, please.', 'رحلة واحدة من فضلك.')],
      intents: [buyTicket],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(
      L(
        'Вот, пожалуйста. Приложите карту к жёлтому кругу на турникете. Счастливого пути!',
        'Here you are. Touch the card to the yellow circle on the turnstile. Have a good trip!',
        'تفضّل. ضع البطاقة على الدائرة الصفراء عند البوابة. رحلة سعيدة!',
      ),
    ),
    shortOfMoneyRu(L('К сожалению, не хватает. Приходите ещё.', 'Unfortunately, it’s not enough. Come back again.', 'للأسف، المبلغ لا يكفي. عد مرة أخرى.')),
  ]),
);

// ---------- the flower kiosk: an odd number of stems ----------
const FLOWER_KEYS = ['роз', 'тюльпан', 'хризантем'];
const EVEN = ['two', 'four', 'six'];
const ODD = ['one', 'three', 'five', 'seven'];
const EVEN_REPLY = L(
  'Ой, нет! Чётное число цветов дарят только на похоронах. Давайте три или пять?',
  'Oh, no! An even number of flowers is only for funerals. How about three or five?',
  'أوه، لا! العدد الزوجي من الزهور يُهدى في الجنازات فقط. ما رأيك بثلاث أو خمس؟',
);
/** an odd number of stems: on to the wrapping (and the till counts them) */
const oddCount: IntentDef = { id: 'count', slot: 'qty', slotOptions: ODD, slotRequired: true, next: 'wrap', request: true, ideal: L('Пять, пожалуйста.', 'Five, please.', 'خمس من فضلك.') };
/** an even number: Rustam explains, kindly (the lesson), and waits for an odd one */
const evenToLesson: IntentDef = { id: 'even', slot: 'qty', slotOptions: EVEN, slotRequired: true, next: 'count_even', boost: 10 };
const evenAgain: IntentDef = { id: 'even', slot: 'qty', slotOptions: EVEN, slotRequired: true, stay: true, boost: 10, reply: EVEN_REPLY };
export const MOS_TSVETY = shop('mos_tsvety', 'rustam', 'A1', ['Flowers from the kiosk', 'زهور من الكشك'],
  ['The flower kiosk, open day and night. Choose the flowers, say how many (in Russia flowers are given in odd numbers), and pay.', 'كشك الزهور، مفتوح ليلًا ونهارًا: اختيار الزهور، ثم العدد (في روسيا تُهدى الزهور بأعداد فردية)، ثم الدفع.'],
  [['flowers', 'Choose the flowers', 'اختيار الزهور'], ['count', 'Say how many (an odd number)', 'العدد (فردي)'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Здравствуйте! Какие цветы вам?', 'Hello! Which flowers would you like?', 'مرحبًا! أيّ الزهور تريد؟'))],
      suggestions: [S('Розы, пожалуйста.', 'Roses, please.', 'وردًا من فضلك.'), S('Тюльпаны, пожалуйста.', 'Tulips, please.', 'تيوليب من فضلك.'), S('Пять роз, пожалуйста.', 'Five roses, please.', 'خمس وردات من فضلك.')],
      intents: [
        // the flowers and their number in one breath: odd on to the wrapping, even to Rustam's lesson
        { id: 'pick_odd', slot: 'qty', slotOptions: ODD, slotRequired: true, alsoSlots: ['flower'], all: [FLOWER_KEYS], next: 'wrap', step: 'flowers', request: true, boost: 6, ideal: L('Пять роз, пожалуйста.', 'Five roses, please.', 'خمس وردات من فضلك.') },
        { id: 'pick_even', slot: 'qty', slotOptions: EVEN, slotRequired: true, alsoSlots: ['flower'], all: [FLOWER_KEYS], next: 'count_even', step: 'flowers', boost: 6 },
        { id: 'pick', slot: 'flower', slotRequired: true, next: 'count', step: 'flowers', ideal: L('Розы, пожалуйста.', 'Roses, please.', 'وردًا من فضلك.') },
      ],
    }),
    node({
      id: 'count',
      say: [say(L('Сколько штук?', 'How many?', 'كم واحدة؟'))],
      suggestions: [S('Пять, пожалуйста.', 'Five, please.', 'خمس من فضلك.'), S('Три, пожалуйста.', 'Three, please.', 'ثلاث من فضلك.'), S('Четыре, пожалуйста.', 'Four, please.', 'أربع من فضلك.')],
      intents: [oddCount, evenToLesson],
    }),
    node({
      id: 'count_even',
      emotion: 'surprised',
      say: [say(EVEN_REPLY)],
      suggestions: [S('Тогда пять, пожалуйста.', 'Then five, please.', 'إذن خمس من فضلك.'), S('Хорошо, три.', 'Okay, three.', 'حسنًا، ثلاث.')],
      intents: [oddCount, evenAgain],
    }),
    node({
      id: 'wrap',
      step: 'count',
      emotion: 'happy',
      say: [say(L('Красивые! Упаковать?', 'Lovely! Shall I wrap them?', 'جميلة! هل أغلّفها؟'))],
      suggestions: [S('Да, пожалуйста.', 'Yes, please.', 'نعم، من فضلك.'), S('Нет, спасибо.', 'No, thank you.', 'لا، شكرًا.')],
      intents: [{ id: 'wrap', any: ['да', 'нет', 'пожалуйста', 'спасибо', 'не надо', 'конечно', 'давайте'], next: 'pay' }],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(L('Пожалуйста! Хорошего праздника!', 'Here you are! Have a lovely celebration!', 'تفضّل! احتفالًا سعيدًا!')),
    shortOfMoneyRu(),
  ]),
);
