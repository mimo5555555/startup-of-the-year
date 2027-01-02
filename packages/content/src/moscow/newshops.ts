// Moscow's three new places (Russian step 6), open from the first day: «Вешалка», a clothes shop with a fitting room (Vika), Почта, the
// post office (Timofey Ilyich), and Uncle Gosha's ice-cream cart by the pond. All three say вы, as every Moscow shop does. The shape of each
// conversation is every town's (townshops.ts); the lines, the prices and the people are Moscow's. What fits or does not is said of the size
// (「Этот размер мне велик」), so no line has to know whether the piece is a свитер or a футболка, and no line shows who is speaking.
import type { Character, Scenario } from '../types';
import { L, S } from '../tokyo/dsl';
import { buildClothesShop, buildPostOffice, buildStand, townClothes, type TownTill } from '../townshops';
import { PAY_CHIPS_RU, askToPayRu, payIntentsRu } from './common';
import { RU_SLOTS } from './slots';

const person = (c: Omit<Character, 'speaking'> & { voice: 'f' | 'm'; pitch: number }): Character => {
  const { voice, pitch, ...rest } = c;
  return { ...rest, speaking: { rate: 1, pitch, voice } };
};
const TILL: TownTill = { ask: askToPayRu(), chips: PAY_CHIPS_RU, intents: payIntentsRu };
/** every Russian word of a slot's options */
const wordsOf = (slot: string): string[] => RU_SLOTS[slot]!.flatMap((o) => o.keys.ja);

/** kopecks: the clothes by the piece, the post by what is sent (and the express extra), the ice cream by cone or cup (and a second scoop) */
export const NEWSHOP_PRICES_RU: Record<string, number> = {
  tee: 119000, jumper: 249000, trainers: 389000, jeans: 289000, coat: 489000, cap: 99000, scarf: 89000,
  parcel: 145000, postcard: 9000, letter: 15000, urgent: 60000,
  rozhok: 18000, stakanchik: 16000, two: 9000,
};

// ---------------------------------------------------------------------------------------------------------------
// «Вешалка»
// ---------------------------------------------------------------------------------------------------------------

export const VIKA: Character = person({
  id: 'vika',
  name: { ja: 'Вика Орлова', reading: 'Вика Орлова', en: 'Vika Orlova', ar: 'فيكا أورلوفا' },
  age: 30,
  job: { en: 'Runs the clothes shop «Veshalka»', ar: 'صاحبة متجر الملابس «فيشالكا»' },
  bio: {
    en: 'Used to sew costumes for a theatre. Named her shop «Veshalka», the coat rack, after the saying that a theatre begins with one.',
    ar: 'كانت تخيط أزياء لأحد المسارح. سمّت متجرها «فيشالكا»، أي علّاقة المعاطف، على اسم المقولة: المسرح يبدأ من علّاقة المعاطف.',
  },
  personality: { en: 'Theatrical, honest, quick with a needle', ar: 'مسرحية الطبع، صريحة، سريعة بالإبرة' },
  interests: ['art', 'music'],
  voice: 'f',
  pitch: 1.05,
  avatar: { skin: '#f3d6c2', hair: { style: 'long', color: '#5a2d1e' }, top: '#2f5d73', bottom: '#2b2b36', shoes: '#f0e6d8', accent: '#f2c14e', accessories: ['scarf'] },
  locationId: 'mos_odezhda',
  scenarioId: 'mos_odezhda',
});

const PODUMAYU = S('Я подумаю.', 'I’ll think about it.', 'سأفكّر في الأمر.');
const DRUGOY_RAZ = S('Нет, в другой раз.', 'No, another time.', 'لا، في مرة أخرى.');
const TAKE_IT = ['беру', 'возьму', 'покупаю', 'куплю', 'хочу купить', 'забираю', 'заверните'];

export const MOS_ODEZHDA: Scenario = buildClothesShop({
  id: 'mos_odezhda',
  locationId: 'mos_odezhda',
  characterId: 'vika',
  setup: {
    en: '«Veshalka», the clothes shop on your street. Say what you are looking for (Я ищу футболку), choose a size, try it on, and pay.',
    ar: '«فيشالكا»، متجر الملابس في شارعك: القطعة المطلوبة (Я ищу футболку)، ثم المقاس، ثم القياس، ثم الدفع.',
  },
  till: TILL,
  hello: L('Здравствуйте! Вам что-нибудь подсказать?', 'Hello! Can I help you find something?', 'مرحبًا! هل أساعدك في شيء؟'),
  helloChips: [
    S('Я ищу футболку.', 'I’m looking for a T-shirt.', 'أبحث عن قميص تي شيرت.'),
    S('Я ищу пальто.', 'I’m looking for a coat.', 'أبحث عن معطف.'),
    S('Какая одежда у вас есть?', 'What clothes do you have?', 'ما الملابس الموجودة لديكم؟'),
    S('Я просто смотрю.', 'I’m just looking.', 'أتفرّج فقط.'),
  ],
  lookingKeys: ['смотрю', 'посмотрю', 'посмотреть', 'нет'],
  looking: L('Конечно, смотрите спокойно. Если что, я здесь.', 'Of course, take your time. I’m here if you need anything.', 'بالطبع، خذ وقتك. أنا هنا عند الحاجة.'),
  haveKeys: ['какая одежда', 'какую одежду', 'одежд', 'что у вас', 'что есть', 'покажите', 'подскажите', 'да'],
  shelves: L(
    'У нас есть футболки, свитеры, джинсы, кроссовки, кепки, шарфы и пальто. Что вам нравится?',
    'We have T-shirts, jumpers, jeans, trainers, caps, scarves and coats. What do you like?',
    'لدينا قمصان وكنزات وبناطيل جينز وأحذية رياضية وقبعات وأوشحة ومعاطف. ماذا يعجبك؟',
  ),
  shelfChips: [
    S('Джинсы, пожалуйста.', 'Jeans, please.', 'بنطال جينز من فضلك.'),
    S('Кепку, пожалуйста.', 'A cap, please.', 'قبعة من فضلك.'),
    S('Свитер, пожалуйста.', 'A jumper, please.', 'كنزة من فضلك.'),
    S('Кроссовки, пожалуйста.', 'Trainers, please.', 'حذاءً رياضيًا من فضلك.'),
  ],
  pick: L('Я ищу футболку.', 'I’m looking for a T-shirt.', 'أبحث عن قميص تي شيرت.'),
  size: L('Отлично! Какой у вас размер, S, M или L?', 'Great! What size are you, S, M or L?', 'ممتاز! ما مقاسك، S أم M أم L؟'),
  sizeChips: [
    S('Размер M, пожалуйста.', 'Size M, please.', 'مقاس M من فضلك.'),
    S('Размер L.', 'Size L.', 'مقاس L.'),
    S('Размер S.', 'Size S.', 'مقاس S.'),
    S('Я не знаю свой размер.', 'I don’t know my size.', 'لا أعرف مقاسي.'),
  ],
  sizeIdeal: L('Размер M, пожалуйста.', 'Size M, please.', 'مقاس M من فضلك.'),
  noIdeaKeys: ['не знаю', 'понятия не имею', 'без понятия', 'не уверен'],
  noIdea: L(
    'Ничего страшного. S маленький, M средний, L большой. Какой вам?',
    'No problem. S is small, M is medium, L is large. Which one would you like?',
    'لا بأس. S صغير، وM وسط، وL كبير. أيّها تريد؟',
  ),
  oneSize: L('Это один размер для всех, точно подойдёт. Вам нравится?', 'This is one size for everyone, it’ll fit for sure. Do you like it?', 'هذا مقاس واحد للجميع، سيكون مناسبًا بالتأكيد. هل يعجبك؟'),
  oneSizeChips: [S('Да, очень нравится!', 'Yes, I like it a lot!', 'نعم، يعجبني كثيرًا!'), S('Сколько это стоит?', 'How much is it?', 'كم سعره؟'), PODUMAYU],
  likeKeys: ['да', 'нравится', 'сколько', 'хорошо', 'конечно', 'красив', 'классн', 'отлично', 'супер'],
  colour: L(
    'А какой цвет? Есть чёрный, белый, красный, синий, зелёный, жёлтый и оранжевый.',
    'And which colour? There’s black, white, red, blue, green, yellow and orange.',
    'وأي لون؟ هناك الأسود والأبيض والأحمر والأزرق والأخضر والأصفر والبرتقالي.',
  ),
  colourChips: [S('Синий, пожалуйста.', 'Blue, please.', 'الأزرق من فضلك.'), S('Красный.', 'Red.', 'الأحمر.'), S('Чёрный.', 'Black.', 'الأسود.'), S('Зелёный.', 'Green.', 'الأخضر.')],
  colourIdeal: L('Синий, пожалуйста.', 'Blue, please.', 'الأزرق من فضلك.'),
  noColour: L('Синий подходит ко всему. Синий или чёрный?', 'Blue goes with everything. Blue or black?', 'الأزرق يناسب كل شيء. أزرق أم أسود؟'),
  coloursKeys: ['какие цвета', 'каких цветах', 'какого цвета', 'какой цвет', 'другие цвета', 'других цветах', 'другого цвета', 'другой цвет', 'другом цвете'],
  manyColours: L('Есть разные цвета. А какой у вас размер?', 'There are different colours. And what size are you?', 'هناك ألوان مختلفة. وما مقاسك؟'),
  oneColour: L('Есть только этот цвет, но он подходит ко всему.', 'There’s only this colour, but it goes with everything.', 'هناك هذا اللون فقط، لكنه يناسب كل شيء.'),
  offer: L('Хороший выбор! Это стоит {price}. Хотите примерить?', 'Good choice! That’s {price}. Would you like to try it on?', 'اختيار جيد! السعر {price}. هل تريد القياس؟'),
  offerPlain: L('Хороший выбор! Хотите примерить?', 'Good choice! Would you like to try it on?', 'اختيار جيد! هل تريد القياس؟'),
  offerChips: [S('Можно примерить?', 'Can I try it on?', 'هل يمكنني القياس؟'), S('Это немного дорого.', 'It’s a bit expensive.', 'إنه غالٍ قليلًا.'), PODUMAYU],
  tryKeys: ['примерить', 'примерочн', 'примеря', 'померить', 'да', 'хочу', 'конечно', 'давайте', 'хорошо', 'где'],
  tryIdeal: L('Можно примерить?', 'Can I try it on?', 'هل يمكنني القياس؟'),
  dearKeys: ['дорог', 'много денег', 'скидк', 'дешевле', 'подешевле'],
  dear: L('Зато качество отличное. Просто примерьте, это бесплатно.', 'But the quality is excellent. Just try it on, that’s free.', 'لكن الجودة ممتازة. جرّبه فقط، فهذا مجاني.'),
  fitting: L('Конечно, примерочная в конце зала, справа. Как вам размер?', 'Of course, the fitting room is at the end of the shop, on the right. How’s the size?', 'بالطبع، غرفة القياس في آخر المحل على اليمين. كيف المقاس؟'),
  fitChips: [
    S('Этот размер мне подходит.', 'This size fits me.', 'هذا المقاس يناسبني.'),
    S('Этот размер мне велик.', 'This size is too big for me.', 'هذا المقاس كبير عليّ.'),
    S('Этот размер мне мал.', 'This size is too small for me.', 'هذا المقاس صغير عليّ.'),
  ],
  fitIdeal: L('Этот размер мне подходит.', 'This size fits me.', 'هذا المقاس يناسبني.'),
  notFitKeys: ['не подходит', 'не подошел', 'не подошла', 'не подошло', 'не подошли', 'не мой размер', 'не сидит', 'не очень', 'плохо', 'неудобно'],
  notFit: L('Понятно. Размер велик или мал?', 'I see. Is the size too big or too small?', 'فهمت. هل المقاس كبير أم صغير؟'),
  smaller: L('Вот, на размер меньше. Так лучше?', 'Here, one size down. Is this better?', 'خذ، مقاس أصغر. هل هذا أفضل؟'),
  bigger: L('Вот, на размер больше. Так лучше?', 'Here, one size up. Is this better?', 'خذ، مقاس أكبر. هل هذا أفضل؟'),
  betterChips: [S('Да, теперь подходит.', 'Yes, now it fits.', 'نعم، الآن المقاس مناسب.'), DRUGOY_RAZ],
  betterKeys: ['да', 'лучше', 'намного лучше', 'теперь', 'отлично', 'хорошо', 'конечно', 'супер'],
  suits: L('Вам очень идёт! Это прямо ваш стиль.', 'It really suits you! It’s exactly your style.', 'يليق بك كثيرًا! هذا ذوقك تمامًا.'),
  suitsChips: [S('Я беру!', 'I’ll take it!', 'سآخذه!'), PODUMAYU],
  takeKeys: TAKE_IT,
  buyKeys: [...TAKE_IT, 'да', 'хорошо', 'отлично', 'давайте', 'конечно', 'ладно'],
  buyIdeal: L('Я беру!', 'I’ll take it!', 'سآخذه!'),
  done: L('Спасибо за покупку! Носите с удовольствием!', 'Thank you for shopping here! Wear it with pleasure!', 'شكرًا على الشراء! بالهناء والعافية!'),
  owned: L('Но это у вас дома уже есть! Посмотрим что-нибудь другое?', 'But you already have this at home! Shall we look at something else?', 'لكن لديك هذا في البيت! هل ننظر إلى شيء آخر؟'),
  short: L('Ой, не хватает. Посмотрим что-нибудь дешевле?', 'Oh, that’s not enough. Shall we look at something cheaper?', 'أوه، هذا لا يكفي. هل ننظر إلى شيء أرخص؟'),
  shortChips: [S('Да, что-нибудь другое, пожалуйста.', 'Yes, something else, please.', 'نعم، شيئًا آخر من فضلك.'), DRUGOY_RAZ],
  cheaperKeys: ['да', 'другое', 'дешевле', 'подешевле', 'хорошо', 'давайте', 'конечно'],
  noKeys: ['нет', 'нет спасибо'],
  doneKeys: ['это все'],
  laterKeys: ['нет', 'нет спасибо', 'это все', 'другой раз', 'подумаю', 'подумать', 'позже', 'не нравится', 'не надо', 'до свидания', 'ничего'],
  leave: L('Конечно, ничего страшного! До встречи!', 'Of course, no problem! See you!', 'بالطبع، لا بأس! إلى اللقاء!'),
});

// ---------------------------------------------------------------------------------------------------------------
// Почта
// ---------------------------------------------------------------------------------------------------------------

export const TIMOFEY: Character = person({
  id: 'timofey',
  name: { ja: 'Тимофей Ильич', reading: 'Тимофей Ильич', en: 'Timofey Ilyich', ar: 'تيموفي إيليتش' },
  age: 59,
  job: { en: 'Works at the post office counter', ar: 'موظف في مكتب البريد' },
  bio: {
    en: 'Forty years of letters and parcels. Still writes one letter by hand every week, to a friend in Vladivostok, nine thousand kilometres away.',
    ar: 'أربعون عامًا من الرسائل والطرود. ما زال يكتب رسالة بخط يده كل أسبوع، إلى صديق في فلاديفوستوك على بُعد تسعة آلاف كيلومتر.',
  },
  personality: { en: 'Unhurried, careful, warm behind the glass', ar: 'متأنٍّ، حريص، دافئ خلف الزجاج' },
  interests: ['books', 'travel'],
  voice: 'm',
  pitch: 0.95,
  avatar: { skin: '#eccbb0', hair: { style: 'short', color: '#9a948a' }, top: '#1f4e9a', bottom: '#2a2f3a', shoes: '#1f1f1f', accent: '#ffffff', accessories: ['glasses', 'tie'] },
  locationId: 'mos_pochta',
  scenarioId: 'mos_pochta',
});

export const MOS_POCHTA: Scenario = buildPostOffice({
  id: 'mos_pochta',
  locationId: 'mos_pochta',
  characterId: 'timofey',
  setup: {
    en: 'The post office. Say what you want to send (Я хочу отправить посылку), to which country, and how fast; then pay.',
    ar: 'مكتب البريد: الشيء المطلوب إرساله (Я хочу отправить посылку)، ثم البلد، ثم السرعة، ثم الدفع.',
  },
  till: TILL,
  hello: L('Здравствуйте. Что вы хотите отправить?', 'Hello. What would you like to send?', 'مرحبًا. ماذا تريد أن ترسل؟'),
  helloChips: [
    S('Я хочу отправить посылку.', 'I’d like to send a parcel.', 'أريد إرسال طرد.'),
    S('Я хочу отправить открытку.', 'I’d like to send a postcard.', 'أريد إرسال بطاقة بريدية.'),
    S('Письмо, пожалуйста.', 'A letter, please.', 'رسالة من فضلك.'),
  ],
  sendIdeal: L('Я хочу отправить посылку, пожалуйста.', 'I’d like to send a parcel, please.', 'أريد إرسال طرد من فضلك.'),
  where: L('Хорошо. В какую страну?', 'Fine. To which country?', 'حسنًا. إلى أي بلد؟'),
  whereChips: [S('В Египет.', 'To Egypt.', 'إلى مصر.'), S('В Марокко.', 'To Morocco.', 'إلى المغرب.'), S('В Англию.', 'To England.', 'إلى إنجلترا.')],
  whereIdeal: L('В Египет.', 'To Egypt.', 'إلى مصر.'),
  countryKeys: wordsOf('country'),
  inside: L('Поставьте сюда, пожалуйста. Полтора килограмма. Что внутри?', 'Put it here, please. A kilo and a half. What’s inside?', 'ضعه هنا من فضلك. كيلو ونصف. ماذا بداخله؟'),
  insideChips: [
    S('Подарок для моей семьи.', 'A present for my family.', 'هدية لعائلتي.'),
    S('Одежда и книги.', 'Clothes and books.', 'ملابس وكتب.'),
    S('Русские сладости.', 'Russian sweets.', 'حلويات روسية.'),
  ],
  insideIdeal: L('Подарок для моей семьи.', 'A present for my family.', 'هدية لعائلتي.'),
  how: L('Понятно. Обычной почтой или срочно?', 'I see. By standard post or express?', 'فهمت. بالبريد العادي أم المستعجل؟'),
  howChips: [
    S('Обычной, пожалуйста.', 'Standard, please.', 'العادي من فضلك.'),
    S('Срочно, пожалуйста.', 'Express, please.', 'المستعجل من فضلك.'),
    S('Сколько времени это займёт?', 'How long will it take?', 'كم من الوقت سيستغرق؟'),
  ],
  normalKeys: ['обычн', 'простой', 'не срочно', 'не очень срочно', 'не так срочно', 'не нужно срочно', 'не спеш', 'не тороплюсь', 'дешевле', 'подешевле'],
  normalIdeal: L('Обычной, пожалуйста.', 'Standard, please.', 'العادي من فضلك.'),
  howLongKeys: ['сколько времени', 'сколько дней', 'как долго', 'долго', 'когда', 'займет', 'сколько идет'],
  howLong: L('Обычной почтой примерно десять дней, срочно три дня.', 'By standard post about ten days, express three days.', 'بالبريد العادي حوالي عشرة أيام، والمستعجل ثلاثة أيام.'),
  doneUrgent: L('Вот ваш чек. Дойдёт за три дня. Хорошего дня!', 'Here is your receipt. It’ll arrive in three days. Have a good day!', 'تفضّل الإيصال. يصل خلال ثلاثة أيام. يومًا سعيدًا!'),
  done: L('Вот ваш чек. Дойдёт примерно за десять дней. Хорошего дня!', 'Here is your receipt. It’ll arrive in about ten days. Have a good day!', 'تفضّل الإيصال. يصل خلال عشرة أيام تقريبًا. يومًا سعيدًا!'),
  short: L('Ой, не хватает. Ничего страшного, приходите позже.', 'Oh, that’s not enough. No problem, come back later.', 'أوه، المبلغ لا يكفي. لا بأس، عد لاحقًا.'),
});

// ---------------------------------------------------------------------------------------------------------------
// Uncle Gosha's ice-cream cart
// ---------------------------------------------------------------------------------------------------------------

export const GOSHA: Character = person({
  id: 'gosha',
  name: { ja: 'Дядя Гоша', reading: 'Дядя Гоша', en: 'Uncle Gosha', ar: 'العم غوشا' },
  age: 56,
  job: { en: 'Sells ice cream by the pond', ar: 'يبيع المثلجات عند البركة' },
  bio: {
    en: 'Has stood by the pond with his cart for thirty summers, and for the winters too: a real Muscovite eats plombir in the frost.',
    ar: 'يقف بعربته عند البركة منذ ثلاثين صيفًا، وفي الشتاء أيضًا: ابن موسكو الحقيقي يأكل «البلومبير» في الصقيع.',
  },
  personality: { en: 'Jolly, loud, everybody’s uncle', ar: 'مرح، عالي الصوت، عمّ الجميع' },
  interests: ['food', 'nature'],
  voice: 'm',
  pitch: 1.0,
  avatar: { skin: '#e8bfa0', hair: { style: 'short', color: '#6b5a4a' }, top: '#fdf3e3', bottom: '#35507a', shoes: '#f5f5f5', accent: '#4f9bd9', accessories: ['cap', 'apron'] },
  locationId: 'mos_morozhenoe',
  scenarioId: 'mos_morozhenoe',
});

export const MOS_MOROZHENOE: Scenario = buildStand({
  id: 'mos_morozhenoe',
  locationId: 'mos_morozhenoe',
  characterId: 'gosha',
  title: { en: 'An ice cream by the pond', ar: 'مثلجات عند البركة' },
  setup: {
    en: 'Uncle Gosha’s ice-cream cart by the pond. Order a cone or a waffle cup, choose a flavour (Пломбир, пожалуйста), one scoop or two, and pay.',
    ar: 'عربة المثلجات عند العم غوشا قرب البركة: مخروط أو كوب من البسكويت، ثم النكهة (Пломбир, пожалуйста)، ثم كرة أو كرتان، ثم الدفع.',
  },
  kindStep: { en: 'Choose a flavour', ar: 'اختيار النكهة' },
  till: TILL,
  itemSlot: 'morozhenoe',
  kindSlot: 'vkus',
  hello: L('Здравствуйте! Мороженое! Рожок или стаканчик?', 'Hello! Ice cream! A cone or a waffle cup?', 'مرحبًا! مثلجات! مخروط أم كوب من البسكويت؟'),
  helloChips: [
    S('Рожок, пожалуйста.', 'A cone, please.', 'مخروطًا من فضلك.'),
    S('Стаканчик, пожалуйста.', 'A waffle cup, please.', 'كوبًا من البسكويت من فضلك.'),
    S('Какое мороженое у вас есть?', 'What ice cream do you have?', 'ما أنواع المثلجات لديكم؟'),
  ],
  orderIdeal: L('Рожок, пожалуйста.', 'A cone, please.', 'مخروطًا من فضلك.'),
  kindsKeys: ['какое', 'какие', 'что есть', 'что у вас', 'вкус'],
  vagueKeys: ['морожен', 'шарик', 'да', 'хочу', 'давайте', 'конечно'],
  vague: L('Сейчас будет! Рожок или стаканчик?', 'Coming right up! A cone or a waffle cup?', 'حالًا! مخروط أم كوب من البسكويت؟'),
  kinds: L(
    'Пломбир, шоколадное, клубничное, фисташковое и лимонное. Рожок или стаканчик?',
    'Plombir, chocolate, strawberry, pistachio and lemon. A cone or a waffle cup?',
    '«بلومبير» (بالكريمة) وشوكولاتة وفراولة وفستق وليمون. مخروط أم كوب من البسكويت؟',
  ),
  kindsHere: L('Пломбир, шоколадное, клубничное, фисташковое и лимонное. Какое вам?', 'Plombir, chocolate, strawberry, pistachio and lemon. Which one would you like?', '«بلومبير» (بالكريمة) وشوكولاتة وفراولة وفستق وليمون. أيها تريد؟'),
  kindKeys: wordsOf('vkus'),
  kind: L('Какое вам? Пломбир у меня как в детстве!', 'Which one would you like? My plombir is like in your childhood!', 'أيّها تريد؟ «البلومبير» عندي كما في أيام الطفولة!'),
  kindChips: [
    S('Пломбир, пожалуйста.', 'Plombir (rich cream ice cream), please.', '«بلومبير» (بالكريمة) من فضلك.'),
    S('Шоколадное, пожалуйста.', 'Chocolate, please.', 'الشوكولاتة من فضلك.'),
    S('Фисташковое, пожалуйста.', 'Pistachio, please.', 'الفستق من فضلك.'),
    S('Клубничное, пожалуйста.', 'Strawberry, please.', 'الفراولة من فضلك.'),
  ],
  kindIdeal: L('Пломбир, пожалуйста.', 'Plombir, please.', '«بلومبير» من فضلك.'),
  more: L('Хороший выбор! Один шарик или два?', 'Good choice! One scoop or two?', 'اختيار جيد! كرة واحدة أم اثنتان؟'),
  moreChips: [S('Один, спасибо.', 'One, thanks.', 'واحدة، شكرًا.'), S('Два, пожалуйста.', 'Two, please.', 'اثنتان من فضلك.')],
  moreIntents: [
    { id: 'two', slot: 'shariki', slotRequired: true, next: 'pay', request: true, ideal: L('Два, пожалуйста.', 'Two, please.', 'اثنتان من فضلك.') },
    { id: 'one', any: ['один', 'одного', 'одно', '1'], next: 'pay', request: true, ideal: L('Один, спасибо.', 'One, thanks.', 'واحدة، شكرًا.') },
  ],
  done: L('Вот, держите! Ешьте скорее, а то растает!', 'Here you go! Eat it quickly, or it’ll melt!', 'تفضّل! بسرعة قبل أن يذوب!'),
  short: L('Ой, не хватает. Ничего страшного, в другой раз!', 'Oh, that’s not enough. Never mind, another time!', 'أوه، هذا لا يكفي. لا بأس، في مرة أخرى!'),
});

export const RU_NEWSHOPS: Scenario[] = [MOS_ODEZHDA, MOS_POCHTA, MOS_MOROZHENOE];
export const RU_NEWSHOP_PEOPLE: Character[] = [VIKA, TIMOFEY, GOSHA];

/** what hangs in «Вешалка», as owned things: worn at once, kept in the Wardrobe */
export const RU_CLOTHES = townClothes('mos', 'odezhda', {
  tee: { name: ['футболка', 'T-shirt', 'قميص تي شيرت'], price: NEWSHOP_PRICES_RU.tee! },
  jumper: { name: ['свитер', 'Jumper', 'كنزة'], price: NEWSHOP_PRICES_RU.jumper! },
  trainers: { name: ['кроссовки', 'Trainers', 'حذاء رياضي'], price: NEWSHOP_PRICES_RU.trainers! },
  jeans: { name: ['джинсы', 'Jeans', 'بنطال جينز'], price: NEWSHOP_PRICES_RU.jeans! },
  coat: { name: ['пальто', 'Coat', 'معطف'], price: NEWSHOP_PRICES_RU.coat! },
  cap: { name: ['кепка', 'Cap', 'قبعة'], price: NEWSHOP_PRICES_RU.cap! },
  scarf: { name: ['шарф', 'Scarf', 'وشاح'], price: NEWSHOP_PRICES_RU.scarf! },
});
