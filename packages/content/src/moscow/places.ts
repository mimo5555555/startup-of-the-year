// Moscow's places of Chapters 4-6 (Russian step 4): the apteka (say what is wrong, 「У меня болит горло」, take what Boris Arkadyevich
// recommends, 「Выздоравливайте!」), an evening at the café-bar «Огонёк» (a beer only for an adult, or a mors, a tarkhun; гренки or драники
// to go with it; a toast, which starts with 「За …!」, never 「На здоровье!」; 「Счёт, пожалуйста」) and the MFC «Мои документы» (the
// registration at your address: the queue ticket, your passport and migration card, the street, the house and the flat, a signature).
// The staff say вы, and so does the learner: ты to a pharmacist or a clerk is a slip.
import type { Character, Scenario } from '../types';
import { L, S, asRecord, butNo, node, say } from '../tokyo/dsl';
import { INSTEAD, anotherRound, noBeer, saidEarly, type PubLines } from '../townshops';
import { BILL_RU, ENOUGH_RU, PAY_CHIPS_RU, QUESTIONS_RU, askToPayRu, payIntentsRu, saleDoneRu, shortOfMoneyRu } from './common';

const person = (c: Omit<Character, 'speaking'> & { voice: 'f' | 'm'; pitch: number }): Character => {
  const { voice, pitch, ...rest } = c;
  return { ...rest, speaking: { rate: 1, pitch, voice } };
};

/** kopecks: the apteka by the complaint (each has its remedy), the café-bar's drinks and snacks */
export const RU_PLACES_PRICES: Record<string, number> = {
  gorlo: 35000, golova: 6000, kashel: 42000, nasmork: 25000,
  pivo: 35000, mors: 20000, tarkhun: 18000,
  grenki: 29000, draniki: 35000,
};

// ---------------------------------------------------------------------------------------------------------------
// the apteka
// ---------------------------------------------------------------------------------------------------------------

export const BORIS: Character = person({
  id: 'boris',
  name: { ja: 'Борис Аркадьевич', reading: 'Борис Аркадьевич', en: 'Boris Arkadyevich', ar: 'بوريس أركاديفيتش' },
  age: 64,
  job: { en: 'Pharmacist at the apteka with the green cross', ar: 'صيدلاني في الصيدلية ذات الصليب الأخضر' },
  bio: {
    en: 'Has worked at the apteka on Myasnitskaya for thirty-five years. Knows a remedy for everything, and says the best one is tea with honey.',
    ar: 'يعمل في الصيدلية في شارع مياسنيتسكايا منذ خمسة وثلاثين عامًا. يعرف دواءً لكل شيء، ويقول إن أفضلها الشاي بالعسل.',
  },
  personality: { en: 'Calm, precise, a little old-fashioned', ar: 'هادئ، دقيق، تقليدي قليلًا' },
  interests: ['books', 'nature'],
  voice: 'm',
  pitch: 0.94,
  avatar: { skin: '#efcfb4', hair: { style: 'short', color: '#b8b8b8' }, top: '#ffffff', bottom: '#3b4a5a', shoes: '#2a2a2a', accent: '#2e9e5b', accessories: ['glasses'] },
  locationId: 'mos_apteka',
  scenarioId: 'mos_apteka',
});

export const MOS_APTEKA: Scenario = {
  id: 'mos_apteka',
  locationId: 'mos_apteka',
  characterId: 'boris',
  level: 'A1',
  title: { en: 'Something for a cold', ar: 'شيء لنزلة البرد' },
  setup: {
    en: 'You are not feeling well. At the apteka, say what is wrong (У меня болит…), take what Boris Arkadyevich recommends, and pay.',
    ar: 'لست على ما يرام. في الصيدلية: ما بك (У меня болит…)، ثم ما ينصح به بوريس أركاديفيتش، ثم الدفع.',
  },
  minutes: 3,
  steps: [
    { id: 'symptom', text: { en: 'Say what is wrong', ar: 'ما بك' } },
    { id: 'remedy', text: { en: 'Take the remedy', ar: 'أخذ الدواء' } },
    { id: 'pay', text: { en: 'Pay', ar: 'الدفع' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'neutral',
      say: [say(L('Здравствуйте. Что вас беспокоит?', 'Hello. What seems to be the trouble?', 'مرحبًا. ما الذي يزعجك؟'))],
      suggestions: [S('У меня болит горло.', 'I have a sore throat.', 'حلقي يؤلمني.'), S('У меня болит голова.', 'I have a headache.', 'رأسي يؤلمني.'), S('У меня кашель.', 'I have a cough.', 'عندي سعال.')],
      intents: [{ id: 'symptom', slot: 'simptom', slotRequired: true, next: 'advice', step: 'symptom', ideal: L('У меня болит горло.', 'I have a sore throat.', 'حلقي يؤلمني.') }],
    }),
    node({
      id: 'advice',
      say: [
        say(L('Понятно. Советую вот эти леденцы от горла. Будете брать?', 'I see. I recommend these throat lozenges. Will you take them?', 'فهمت. أنصحك بأقراص الحلق هذه. هل تأخذها؟'), { slot: 'simptom', in: ['gorlo'] }),
        say(L('Понятно. Советую парацетамол. Будете брать?', 'I see. I recommend paracetamol. Will you take it?', 'فهمت. أنصحك بالباراسيتامول. هل تأخذه؟'), { slot: 'simptom', in: ['golova'] }),
        say(L('Понятно. Советую спрей для носа. Будете брать?', 'I see. I recommend a nasal spray. Will you take it?', 'فهمت. أنصحك ببخاخ للأنف. هل تأخذه؟'), { slot: 'simptom', in: ['nasmork'] }),
        say(L('Понятно. Советую сироп от кашля. Будете брать?', 'I see. I recommend a cough syrup. Will you take it?', 'فهمت. أنصحك بشراب للسعال. هل تأخذه؟')),
      ],
      suggestions: [S('Да, пожалуйста.', 'Yes, please.', 'نعم، من فضلك.'), S('А как принимать?', 'And how do I take it?', 'وكيف أتناوله؟'), S('Нет, спасибо.', 'No, thank you.', 'لا، شكرًا.')],
      intents: [
        { id: 'dose', any: ['как принимать', 'как пить', 'сколько раз', 'как часто'], stay: true, boost: 5, reply: L('Три раза в день. Всё написано на коробке.', 'Three times a day. It’s all written on the box.', 'ثلاث مرات في اليوم. كل شيء مكتوب على العلبة.') },
        { id: 'no_thanks', any: ['нет', 'не надо', 'не буду'], next: 'no_buy' },
        { id: 'take', any: ['да', 'пожалуйста', 'беру', 'возьму', 'давайте', 'хорошо', 'конечно'], none: ['нет', 'не надо', 'не буду'], next: 'pay', step: 'remedy', request: true, ideal: L('Да, пожалуйста.', 'Yes, please.', 'نعم، من فضلك.') },
      ],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(L('Вот, пожалуйста. Выздоравливайте!', 'Here you are. Get well soon!', 'تفضّل. أتمنى لك الشفاء العاجل!')),
    node({
      id: 'no_buy',
      end: true,
      emotion: 'happy',
      say: [say(L('Хорошо. Пейте тёплый чай с мёдом и отдыхайте. Выздоравливайте!', 'Very well. Drink warm tea with honey and rest. Get well soon!', 'حسنًا. اشرب شايًا دافئًا بالعسل وارتح. أتمنى لك الشفاء العاجل!'))],
      intents: [],
    }),
    shortOfMoneyRu(L('Ой, не хватает. Ничего страшного, приходите позже.', 'Oh, that’s not quite enough. Never mind, come back later.', 'أوه، هذا لا يكفي. لا بأس، عد لاحقًا.')),
  ]),
};

// ---------------------------------------------------------------------------------------------------------------
// the café-bar «Огонёк»
// ---------------------------------------------------------------------------------------------------------------

export const KOSTYA: Character = person({
  id: 'kostya',
  name: { ja: 'Костя Белов', reading: 'Костя Белов', en: 'Kostya Belov', ar: 'كوستيا بيلوف' },
  age: 29,
  job: { en: 'Barman at the café-bar «Ogonyok»', ar: 'نادل في المقهى «أوغونيوك»' },
  bio: {
    en: 'Makes the best cranberry mors on Chistye Prudy and remembers every regular’s drink. Plays the guitar on Fridays.',
    ar: 'يعدّ أفضل «مورس» بالتوت البري في «تشيستي برودي» ويتذكّر مشروب كل زبون دائم. يعزف على الغيتار أيام الجمعة.',
  },
  personality: { en: 'Easy-going, funny, attentive', ar: 'هادئ الطبع، مرح، منتبه' },
  interests: ['music', 'sports'],
  voice: 'm',
  pitch: 1.0,
  avatar: { skin: '#f0d0b8', hair: { style: 'short', color: '#5a3a28' }, top: '#2f2f2f', bottom: '#1f2a44', shoes: '#1a1a1a', accent: '#e07a2f', accessories: ['apron'] },
  locationId: 'mos_kafebar',
  scenarioId: 'mos_kafebar',
});

const SNACK = { slot: 'zakuska', in: ['grenki', 'draniki'] };
const WHAT_TO_DRINK = L('Хорошо! А что будете пить?', 'Good! And what will you have to drink?', 'حسنًا! وماذا تشرب؟');
const PUB: PubLines = {
  drinks: 'barDrink',
  snacks: 'zakuska',
  beer: 'pivo',
  instead: 'mors',
  noBeer: L('Извините, пиво только с восемнадцати лет. Может, морс?', 'Sorry, beer is only from eighteen. A mors, maybe?', 'آسف، البيرة من سن الثامنة عشرة فقط. ربما «مورس»؟'),
  no: ['нет', 'не хочу', 'не надо'],
  thenWhat: WHAT_TO_DRINK,
  again: ['еще один', 'еще одну', 'еще одно', 'еще по', 'то же самое'],
  notHere: ['вин', 'водк', 'коньяк', 'виски', 'коктейл', 'шампанск'],
  onTheHouse: L('Сейчас! Это за счёт заведения. Что-нибудь ещё?', 'Right away! This one is on the house. Anything else?', 'حالًا! هذه على حساب المحل. شيء آخر؟'),
};

export const MOS_KAFEBAR: Scenario = {
  id: 'mos_kafebar',
  locationId: 'mos_kafebar',
  characterId: 'kostya',
  level: 'A1',
  title: { en: 'An evening at «Ogonyok»', ar: 'أمسية في «أوغونيوك»' },
  setup: {
    en: 'The café-bar «Ogonyok», in the evening. Order a drink (beer is for adults only; mors and tarkhun are for everyone), something to go with it, raise a toast, ask for the bill and pay.',
    ar: 'المقهى «أوغونيوك» في المساء: طلب مشروب (البيرة للبالغين فقط؛ «المورس» و«الترخون» للجميع) وشيء يرافقه، ثم نخب، ثم طلب الحساب والدفع.',
  },
  minutes: 4,
  steps: [
    { id: 'order', text: { en: 'Order a drink', ar: 'طلب مشروب' } },
    { id: 'toast', text: { en: 'Raise a toast', ar: 'رفع نخب' } },
    { id: 'bill', text: { en: 'Ask for the bill', ar: 'طلب الحساب' } },
    { id: 'pay', text: { en: 'Pay', ar: 'الدفع' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Добрый вечер! Что будете пить?', 'Good evening! What will you have to drink?', 'مساء الخير! ماذا ستشرب؟'))],
      suggestions: [
        { ...S('Да, пожалуйста.', 'Yes, please.', 'نعم، من فضلك.'), when: { flag: INSTEAD } },
        { ...S('Пиво, пожалуйста.', 'A beer, please.', 'بيرة من فضلك.'), when: { flag: 'adult' } },
        S('Морс, пожалуйста.', 'A mors, please.', '«مورس» من فضلك.'),
        S('Тархун, пожалуйста.', 'A tarkhun, please.', '«ترخون» من فضلك.'),
        S('А что такое морс?', 'And what is mors?', 'وما هو «المورس»؟'),
      ],
      intents: [
        { id: 'order', slot: 'barDrink', slotOptions: ['mors', 'tarkhun'], none: ['что такое', 'что это'], slotRequired: true, alsoSlots: ['qty', 'zakuska'], next: 'snack', step: 'order', unflag: INSTEAD, request: true, ideal: L('Морс, пожалуйста.', 'A mors, please.', '«مورس» من فضلك.') },
        { id: 'order_beer', when: { flag: 'adult' }, slot: 'barDrink', slotOptions: ['pivo'], none: ['что такое', 'что это'], slotRequired: true, alsoSlots: ['qty', 'zakuska'], next: 'snack', step: 'order', request: true },
        ...saidEarly(SNACK, { reply: WHAT_TO_DRINK, questions: QUESTIONS_RU, enough: ENOUGH_RU, next: 'toast' }),
        ...noBeer(PUB, { next: 'snack', step: 'order' }),
        { id: 'what_tarkhun', any: ['что такое тархун', 'тархун это', 'что это за тархун'], stay: true, boost: 12, reply: L('Тархун — это зелёный лимонад с эстрагоном. Его все любят с детства!', 'Tarkhun is a green lemonade with tarragon. Everyone has loved it since childhood!', '«الترخون» عصير ليمون أخضر بالطرخون. يحبه الجميع منذ الطفولة!') },
        { id: 'what_mors', any: ['что такое', 'что это'], stay: true, boost: 10, reply: L('Морс — это холодный напиток из ягод. Очень освежает!', 'Mors is a cold drink made from berries. Very refreshing!', '«المورس» مشروب بارد من التوت. منعش جدًا!') },
      ],
    }),
    node({
      id: 'snack',
      say: [say(L('Пожалуйста! Что-нибудь ещё?', 'Here you are! Anything else?', 'تفضّل! شيء آخر؟'), SNACK), say(L('Пожалуйста! Что-нибудь к напитку? Есть гренки с чесноком и драники.', 'Here you are! Anything to go with it? There are garlic croutons and draniki.', 'تفضّل! شيء مع المشروب؟ لدينا خبز محمّص بالثوم و«درانيكي».'))],
      suggestions: [S('Гренки, пожалуйста.', 'The croutons, please.', 'الخبز المحمّص من فضلك.'), S('А что такое драники?', 'And what are draniki?', 'وما هي «الدرانيكي»؟'), S('Нет, спасибо.', 'No, thank you.', 'لا، شكرًا.')],
      intents: [
        { id: 'what_draniki', any: ['что такое', 'что это'], stay: true, reply: L('Это картофельные оладьи со сметаной. Очень вкусно!', 'They’re potato pancakes with smetana. Very tasty!', 'إنها فطائر بطاطا مع القشدة الحامضة. لذيذة جدًا!') },
        { id: 'snack', slot: 'zakuska', none: ['что такое', 'что это'], slotRequired: true, next: 'toast', request: true, ideal: L('Гренки, пожалуйста.', 'The croutons, please.', 'الخبز المحمّص من فضلك.') },
        { id: 'no_snack', any: [...ENOUGH_RU, 'не буду'], next: 'toast' },
        { id: 'bill', any: BILL_RU, next: 'pay', step: 'bill' },
      ],
    }),
    node({
      id: 'toast',
      emotion: 'happy',
      say: [say(L('Приятного вечера! Ну, за что пьём?', 'Enjoy your evening! So, what are we drinking to?', 'أمسية سعيدة! إذن، نخب ماذا نشرب؟'))],
      suggestions: [S('За дружбу!', 'To friendship!', 'نخب الصداقة!'), S('За Москву!', 'To Moscow!', 'نخب موسكو!')],
      intents: [
        // the foreigner's toast: 「На здоровье」 answers 「спасибо」, it is not a toast
        { id: 'na_zdorovye', any: ['на здоровье'], stay: true, boost: 10, reply: L('Ха! «На здоровье» отвечают на «спасибо». А тост — это «За …!»: «За дружбу!»', 'Ha! 「На здоровье」 is what you answer to 「спасибо」. A toast is 「За …!」: 「За дружбу!」', 'ها! «На здоровье» تُقال ردًّا على «спасибо». أما النخب فهو «За …!»: «За дружбу!»') },
        { id: 'toast', any: ['за дружбу', 'за москву', 'за нас', 'за вас', 'за встречу', 'за здоровье', 'за'], none: ['на здоровье'], next: 'later', step: 'toast', ideal: L('За дружбу!', 'To friendship!', 'نخب الصداقة!') },
      ],
    }),
    node({
      id: 'later',
      say: [say(L('Что-нибудь ещё?', 'Anything else?', 'شيء آخر؟'))],
      suggestions: [S('Нет, спасибо. Счёт, пожалуйста.', 'No, thanks. The bill, please.', 'لا، شكرًا. الحساب من فضلك.'), S('Можно счёт?', 'Could I have the bill?', 'هل يمكنني الحصول على الحساب؟')],
      intents: [{ id: 'bill', any: [...BILL_RU, ...ENOUGH_RU], next: 'pay', step: 'bill', ideal: L('Счёт, пожалуйста.', 'The bill, please.', 'الحساب من فضلك.') }, ...anotherRound(PUB)],
    }),
    node({ id: 'pay', say: askToPayRu(), suggestions: PAY_CHIPS_RU, intents: payIntentsRu('bye') }),
    saleDoneRu(L('Спасибо! Хорошего вечера!', 'Thank you! Have a nice evening!', 'شكرًا! أمسية سعيدة!')),
    shortOfMoneyRu(),
  ]),
};

// ---------------------------------------------------------------------------------------------------------------
// the MFC «Мои документы»: the registration
// ---------------------------------------------------------------------------------------------------------------

export const SVETLANA: Character = person({
  id: 'svetlana',
  name: { ja: 'Светлана Орлова', reading: 'Светлана Орлова', en: 'Svetlana Orlova', ar: 'سفيتلانا أورلوفا' },
  age: 41,
  job: { en: 'Clerk at the MFC «My Documents»', ar: 'موظفة في مركز الخدمات «وثائقي»' },
  bio: {
    en: 'Registers new residents at the «My Documents» centre all day. Strict about papers, patient with questions, and she always says welcome.',
    ar: 'تسجّل السكان الجدد في مركز «وثائقي» طوال اليوم. صارمة في الأوراق، صبورة مع الأسئلة، وتقول دائمًا أهلًا بك.',
  },
  personality: { en: 'Efficient, patient, kind', ar: 'فعّالة، صبورة، لطيفة' },
  interests: ['books', 'travel'],
  voice: 'f',
  pitch: 1.04,
  avatar: { skin: '#f2d6c2', hair: { style: 'bob', color: '#3a2a20' }, top: '#2b4c7e', bottom: '#2f3640', shoes: '#2a2a2a', accent: '#2e9e5b', accessories: [] },
  locationId: 'mos_mfc',
  scenarioId: 'mos_mfc',
});

const purposeChips = [S('Мне нужна регистрация.', 'I need to register my address.', 'أحتاج إلى تسجيل عنواني.'), S('Я живу в Москве недавно. Мне нужна регистрация.', 'I’ve only lived in Moscow a short time. I need to register.', 'أسكن في موسكو منذ وقت قصير. أحتاج إلى التسجيل.')];
const PURPOSE_KEYS = ['регистрац', 'зарегистрир', 'учет', 'прописк', 'адрес'];

export const MOS_MFC: Scenario = {
  id: 'mos_mfc',
  locationId: 'mos_mfc',
  characterId: 'svetlana',
  level: 'A2',
  title: { en: 'The registration at the MFC', ar: 'التسجيل في مركز الخدمات' },
  setup: {
    en: 'A foreigner who lives in Russia is registered at their address; you need it for the clinic, the bank and many forms. Your landlady has signed her part. Take a queue ticket at the MFC «My Documents», bring your passport and migration card, and say your address.',
    ar: 'الأجنبي الذي يسكن في روسيا يُسجَّل على عنوانه، وهذا لازم للعيادة والبنك وكثير من المعاملات. وقّعت صاحبة الشقة الجزء الخاص بها. في مركز «وثائقي»: رقم من الآلة، ثم جواز السفر وبطاقة الهجرة، ثم ذكر عنوانك.',
  },
  minutes: 4,
  steps: [
    { id: 'talon', text: { en: 'Show your queue ticket', ar: 'إظهار رقم الدور' } },
    { id: 'purpose', text: { en: 'Say why you are here', ar: 'سبب الزيارة' } },
    { id: 'papers', text: { en: 'Hand over your papers', ar: 'تقديم أوراقك' } },
    { id: 'address', text: { en: 'Say your address', ar: 'ذكر عنوانك' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'neutral',
      say: [say(L('Здравствуйте. У вас есть талон?', 'Hello. Do you have a queue ticket?', 'مرحبًا. هل معك رقم الدور؟'))],
      suggestions: [S('Да, вот мой талон.', 'Yes, here’s my ticket.', 'نعم، هذا رقمي.'), S('Да, номер сорок два.', 'Yes, number forty-two.', 'نعم، الرقم اثنان وأربعون.'), S('Нет, извините.', 'No, sorry.', 'لا، عذرًا.')],
      intents: [
        { id: 'no_talon', any: ['нет', 'без талона'], next: 'lucky', step: 'talon' },
        { id: 'talon', any: ['да', 'вот', 'талон', 'номер', 'сорок', 'есть'], none: ['нет'], next: 'purpose', step: 'talon', ideal: L('Да, вот мой талон.', 'Yes, here’s my ticket.', 'نعم، هذا رقمي.') },
      ],
    }),
    node({
      id: 'lucky',
      say: [say(L('Без талона нельзя, но сейчас очереди нет. Проходите! Чем могу помочь?', 'You need a ticket, but there’s no queue right now. Come in! How can I help?', 'لا يجوز بلا رقم، لكن لا يوجد طابور الآن. تفضّل! كيف أستطيع مساعدتك؟'))],
      suggestions: purposeChips,
      intents: [{ id: 'purpose', any: PURPOSE_KEYS, next: 'papers', step: 'purpose' }],
    }),
    node({
      id: 'purpose',
      say: [say(L('Хорошо. Чем могу помочь?', 'Very good. How can I help?', 'حسنًا. كيف أستطيع مساعدتك؟'))],
      suggestions: purposeChips,
      intents: [{ id: 'purpose', any: PURPOSE_KEYS, next: 'papers', step: 'purpose', ideal: L('Мне нужна регистрация.', 'I need to register my address.', 'أحتاج إلى تسجيل عنواني.') }],
    }),
    node({
      id: 'papers',
      say: [say(L('Ваш паспорт и миграционную карту, пожалуйста.', 'Your passport and migration card, please.', 'جواز سفرك وبطاقة الهجرة من فضلك.'))],
      suggestions: [S('Вот, пожалуйста.', 'Here you are.', 'تفضّلي.'), S('А зачем миграционная карта?', 'And why the migration card?', 'ولماذا بطاقة الهجرة؟')],
      intents: [
        { id: 'why', any: ['зачем', 'почему', 'для чего'], stay: true, reply: L('Там дата въезда в Россию. Без неё нельзя.', 'It has the date you entered Russia. It can’t be done without it.', 'فيها تاريخ دخولك إلى روسيا. لا يمكن بدونها.') },
        { id: 'papers', any: ['вот', 'пожалуйста', 'держите', 'паспорт', 'карт', 'да', 'конечно', 'хорошо'], none: ['зачем', 'почему', 'для чего'], next: 'address', step: 'papers', ideal: L('Вот, пожалуйста.', 'Here you are.', 'تفضّلي.') },
      ],
    }),
    node({
      id: 'address',
      say: [say(L('Спасибо. По какому адресу вы живёте?', 'Thank you. At what address do you live?', 'شكرًا. على أي عنوان تسكن؟'))],
      suggestions: [S('Мясницкая улица, дом десять.', 'Myasnitskaya Street, house ten.', 'شارع مياسنيتسكايا، البناية رقم عشرة.'), S('Мой адрес: Мясницкая улица, дом десять.', 'My address is Myasnitskaya Street, house ten.', 'عنواني: شارع مياسنيتسكايا، البناية رقم عشرة.')],
      intents: [{ id: 'address', any: ['мясницк', 'улиц', 'дом', 'десять', '10', 'адрес'], next: 'flat', step: 'address', ideal: L('Мой адрес: Мясницкая улица, дом десять.', 'My address is Myasnitskaya Street, house ten.', 'عنواني: شارع مياسنيتسكايا، البناية رقم عشرة.') }],
    }),
    node({
      id: 'flat',
      say: [say(L('А какая квартира?', 'And which flat?', 'وأي شقة؟'))],
      suggestions: [S('Квартира двенадцать.', 'Flat twelve.', 'الشقة رقم اثني عشر.'), S('Двенадцать.', 'Twelve.', 'اثنا عشر.')],
      intents: [{ id: 'flat', any: ['квартир', 'двенадцать', '12', 'номер', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять'], next: 'sign' }],
    }),
    node({
      id: 'sign',
      say: [say(L('Проверьте, всё правильно? И распишитесь вот здесь.', 'Please check: is everything right? And sign right here.', 'تحقّق: هل كل شيء صحيح؟ ووقّع هنا.'))],
      suggestions: [S('Да, всё правильно.', 'Yes, everything is right.', 'نعم، كل شيء صحيح.'), S('А где расписаться?', 'And where do I sign?', 'وأين أوقّع؟')],
      intents: [
        { id: 'where', any: ['где'], stay: true, reply: L('Вот здесь, внизу.', 'Right here, at the bottom.', 'هنا، في الأسفل.') },
        { id: 'sign', any: ['да', 'правильно', 'верно', 'хорошо', 'готово', 'вот', 'расписал'], none: ['где', 'нет', 'не'], next: 'stamp', ideal: L('Да, всё правильно.', 'Yes, everything is right.', 'نعم، كل شيء صحيح.') },
        butNo(['нет', 'не', 'ошибк'], L('Давайте проверим ещё раз. Теперь всё правильно?', 'Let’s check it again. Is everything right now?', 'لنتحقق مرة أخرى. هل كل شيء صحيح الآن؟')),
      ],
    }),
    node({
      id: 'stamp',
      emotion: 'happy',
      say: [say(L('Готово! Вот ваша регистрация. Добро пожаловать в Москву, {name}!', 'All done! Here is your registration. Welcome to Moscow, {name}!', 'انتهينا! تفضّل تسجيلك. أهلًا بك في موسكو يا {name}!'))],
      suggestions: [S('Большое спасибо!', 'Thank you very much!', 'شكرًا جزيلًا!'), S('Спасибо! Всего доброго!', 'Thank you! All the best!', 'شكرًا! كل التوفيق!')],
      intents: [{ id: 'thanks', any: ['спасибо', 'всего доброго', 'до свидания', 'благодарю'], next: 'end' }, { id: 'okay', plainYes: true, next: 'end' }],
    }),
    node({ id: 'end', end: true, emotion: 'happy', say: [say(L('Всего доброго! До свидания.', 'All the best! Goodbye.', 'كل التوفيق! إلى اللقاء.'))], intents: [] }),
  ]),
};

export const RU_PLACES: Scenario[] = [MOS_APTEKA, MOS_KAFEBAR, MOS_MFC];
export const RU_PLACE_PEOPLE: Character[] = [BORIS, KOSTYA, SVETLANA];
