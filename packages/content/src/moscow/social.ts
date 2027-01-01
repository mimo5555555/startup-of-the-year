// Moscow's friends, after the first meeting: the hand-over of a present (`give_gift`, Russian step 2) and a chat on any day
// (`smalltalk_<friend>`, Russian step 3), in ты. The shape is shared with Berlin, Amsterdam and Madrid (../friendtalk.ts); these are the
// Russian lines. Nothing in them guesses the player's gender (「Ты золото」, never 「ты такой / такая милый」; no 「рад / рада」 and no past
// tense from the player: 「Что ты сейчас смотришь?」, never 「Ты видел…?」).
import type { Line } from '../types';
import { L, S } from '../tokyo/dsl';
import { buildGiveGift, buildSmalltalk, type FriendTopic } from '../friendtalk';
import { RU_FRIENDS } from './game/people';

type Friend = 'anya' | 'misha' | 'leila';
export const RU_SMALLTALK_FRIENDS: readonly Friend[] = ['anya', 'misha', 'leila'];

const BYE = ['пока$', 'до встречи', 'до свидания', 'до завтра', 'увидимся', 'спасибо', 'хорошо', 'давай', 'да'];
const END = L('Пока, {name}!', 'Bye, {name}!', 'إلى اللقاء يا {name}!');

export const RU_GIVE_GIFT = buildGiveGift({
  locationId: 'mos_kvartira',
  characterId: 'anya',
  setup: { en: 'Hand your friend a present. Say what it is: У меня для тебя …', ar: 'هدية لصديقك، ومعها اسمها: «У меня для тебя …».' },
  start: L('Привет, {name}! Как дела?', 'Hi, {name}! How are you?', 'أهلًا يا {name}! كيف حالك؟'),
  chips: [
    S('У меня для тебя {gift}!', 'I have {gift} for you!', 'لديّ {gift} لك!'),
    S('Вот, {gift}. Это тебе!', 'Here, {gift}. It’s for you!', 'تفضّل، {gift}. هذا لك!'),
    S('Это тебе, маленький подарок!', 'This is for you, a little present!', 'هذا لك، هدية صغيرة!'),
  ],
  giveWords: ['для тебя', 'это тебе', 'подарок', 'держи', 'тебе'],
  ideal: L('У меня для тебя {giftItem}.', 'I have {giftItem} for you.', 'لديّ {giftItem} لك.'),
  react: {
    loved: L('Правда? Как здорово! Огромное спасибо!', 'Really? How wonderful! Thank you so much!', 'حقًا؟ رائع! شكرًا جزيلًا!'),
    liked: L('Ой, спасибо! Как мило!', 'Oh, thank you! How sweet!', 'أوه، شكرًا! ما ألطفك!'),
    neutral: L('Спасибо.', 'Thank you.', 'شكرًا.'),
    disliked: L('Ой. Ну, спасибо.', 'Oh. Well, thanks.', 'أوه. حسنًا، شكرًا.'),
  },
  replyChips: [S('Не за что!', 'You’re welcome!', 'عفوًا!'), S('Пожалуйста! Это от души.', 'You’re welcome! It’s from the heart.', 'عفوًا! إنها من القلب.')],
  replyKeys: ['не за что', 'пожалуйста', 'от души', 'на здоровье', 'конечно', 'да', 'нет', 'рад', 'рада'],
  thanks: L('Спасибо, {name}! Ты золото.', 'Thanks, {name}! You’re a treasure.', 'شكرًا يا {name}! أنت كنز.'),
  thanksChips: [S('Пока!', 'Bye!', 'باي!'), S('До встречи!', 'See you!', 'إلى اللقاء!')],
  bye: BYE,
  end: END,
  endChips: [S('Пока!', 'Bye!', 'باي!')],
});

const OWN_WEEKEND: Record<Friend, Line> = {
  anya: L('Здорово! А я в субботу буду рисовать на Чистых прудах.', 'Great! On Saturday I’ll be drawing at Chistye Prudy.', 'رائع! أما أنا فسأرسم يوم السبت عند «تشيستيي برودي».'),
  misha: L('Здорово! А я в субботу иду на хоккей.', 'Great! On Saturday I’m going to the hockey.', 'رائع! أما أنا فسأذهب يوم السبت إلى مباراة الهوكي.'),
  leila: L('Здорово! А я в воскресенье позвоню маме в Казань.', 'Great! On Sunday I’ll call my mum in Kazan.', 'رائع! أما أنا فسأتصل يوم الأحد بأمي في قازان.'),
};
const OWN_FOOD: Record<Friend, Line> = {
  anya: L('Вкусно! А я обожаю бабушкины блины.', 'Yummy! I adore my grandma’s pancakes.', 'لذيذ! أما أنا فأعشق فطائر جدتي.'),
  misha: L('Вкусно! А я больше всего люблю шашлык.', 'Yummy! I like shashlik best of all.', 'لذيذ! أما أنا فأحب «الشاشليك» أكثر من أي شيء.'),
  leila: L('Вкусно! А я обожаю татарский чак-чак.', 'Yummy! I adore Tatar chak-chak.', 'لذيذ! أما أنا فأعشق «تشاك تشاك» التتري.'),
};

export const RU_TOPICS: FriendTopic[] = [
  {
    id: 'weather',
    ask: L('Какая хорошая погода сегодня! Пойдёшь гулять?', 'What nice weather today! Are you going for a walk?', 'ما أجمل الطقس اليوم! هل ستتمشى؟'),
    chips: [S('Да, пойду гулять.', 'Yes, I’m going for a walk.', 'نعم، سأتمشى.'), S('Нет, я сегодня дома.', 'No, I’m at home today.', 'لا، سأبقى في البيت اليوم.')],
    keys: ['гулять', 'пойду', 'погуляю', 'парк', 'бульвар', 'дома', 'холодно', 'тепло', 'дождь', 'снег', 'солнце'],
    react: L('Хорошо! Хорошего дня!', 'Okay! Have a nice day!', 'حسنًا! يومًا سعيدًا!'),
  },
  {
    id: 'weekend',
    ask: L('Что будешь делать в выходные?', 'What are you doing at the weekend?', 'ماذا ستفعل في عطلة نهاية الأسبوع؟'),
    chips: [S('Встречусь с друзьями.', 'I’ll meet some friends.', 'سألتقي ببعض الأصدقاء.'), S('Буду отдыхать.', 'I’ll rest.', 'سأرتاح.')],
    keys: ['встречусь', 'друзья', 'друзьями', 'отдыхать', 'отдохну', 'спать', 'кино', 'парк', 'работать', 'ничего', 'готовить', 'гулять', 'магазин', 'дача', 'дачу'],
    react: (f) => OWN_WEEKEND[f as Friend],
  },
  {
    id: 'food',
    ask: L('Какая твоя любимая еда?', 'What’s your favourite food?', 'ما طعامك المفضل؟'),
    chips: [S('Я люблю пельмени.', 'I love pelmeni.', 'أحب «البيلميني».'), S('Мне очень нравится борщ.', 'I really like borscht.', 'يعجبني «البورش» كثيرًا.')],
    keys: ['люблю', 'нравится', 'еда', 'любимая', 'обожаю'],
    react: (f) => OWN_FOOD[f as Friend],
    remember: { id: 'food_named', slot: 'chatfood', slotRequired: true, next: 'f_food', step: 'answer', remember: { fact: 'favFood', from: 'slot' } },
  },
  {
    id: 'music',
    ask: L('Какую музыку ты слушаешь?', 'What music do you listen to?', 'ما الموسيقى التي تستمع إليها؟'),
    chips: [S('Я слушаю поп-музыку.', 'I listen to pop music.', 'أستمع إلى موسيقى البوب.'), S('Я слушаю всё.', 'I listen to everything.', 'أستمع إلى كل شيء.')],
    keys: ['поп', 'рок', 'джаз', 'рэп', 'классик', 'слушаю', 'всё', 'разную', 'музык'],
    react: L('Класс! Давай как-нибудь послушаем вместе.', 'Cool! Let’s listen together some time.', 'رائع! لنستمع معًا في وقت ما.'),
  },
  {
    id: 'travel',
    ask: L('Куда ты хочешь поехать?', 'Where would you like to go?', 'إلى أين تريد أن تسافر؟'),
    chips: [S('Я хочу поехать в Петербург.', 'I want to go to St Petersburg.', 'أريد أن أسافر إلى سانت بطرسبرغ.'), S('Я хочу на море.', 'I want to go to the sea.', 'أريد الذهاب إلى البحر.')],
    keys: ['хочу', 'поехать', 'петербург', 'питер', 'казань', 'сочи', 'байкал', 'море', 'горы', 'путешеств'],
    react: L('Как здорово! Я тоже хочу туда когда-нибудь.', 'How great! I want to go there some day too.', 'رائع! أريد أن أذهب إلى هناك يومًا ما أيضًا.'),
  },
  {
    id: 'study',
    ask: L('Как твой русский?', 'How’s your Russian going?', 'كيف حال لغتك الروسية؟'),
    chips: [S('Хорошо, я занимаюсь каждый день.', 'Good, I practise every day.', 'جيدة، أتدرّب كل يوم.'), S('Трудно, но мне нравится.', 'It’s hard, but I like it.', 'إنها صعبة، لكنها تعجبني.')],
    keys: ['занимаюсь', 'трудно', 'сложно', 'легко', 'каждый день', 'потихоньку', 'лучше', 'хорошо', 'нравится'],
    react: L('Здорово! Ты уже хорошо говоришь!', 'Great! You already speak well!', 'رائع! أنت تتكلم جيدًا بالفعل!'),
  },
  {
    id: 'sports',
    ask: L('Ты занимаешься спортом?', 'Do you do any sport?', 'هل تمارس الرياضة؟'),
    chips: [S('Да, я бегаю в парке.', 'Yes, I run in the park.', 'نعم، أركض في الحديقة.'), S('Нет, не очень.', 'No, not really.', 'لا، ليس كثيرًا.')],
    keys: ['спорт', 'бегаю', 'бегать', 'футбол', 'хоккей', 'плаваю', 'плавать', 'зал', 'йога', 'велосипед', 'нет'],
    react: L('Понятно! А я по утрам бегаю на бульваре.', 'I see! I run on the boulevard in the mornings.', 'فهمت! أما أنا فأركض صباحًا في الجادّة.'),
    remember: { id: 'hobby_named', slot: 'hobby', slotOptions: ['sports'], slotRequired: true, next: 'f_sports', step: 'answer', remember: { fact: 'hobby', from: 'slot' } },
  },
  {
    id: 'movies',
    ask: L('Что ты сейчас смотришь?', 'What are you watching at the moment?', 'ماذا تشاهد هذه الأيام؟'),
    chips: [S('Один хороший сериал.', 'A good series.', 'مسلسلًا جيدًا.'), S('Ничего, нет времени.', 'Nothing, I have no time.', 'لا شيء، ليس لديّ وقت.')],
    keys: ['фильм', 'кино', 'сериал', 'смотрю', 'ничего', 'времени', 'мультфильм', 'один'],
    react: L('Давай как-нибудь сходим в кино вместе!', 'Let’s go to the cinema together some time!', 'لنذهب إلى السينما معًا في وقت ما!'),
  },
  // friend-specific (the picker weighs a friend's own topics higher)
  {
    id: 'anya_dvory',
    only: 'anya',
    ask: L('Тебе нравятся московские дворы?', 'Do you like Moscow’s courtyards?', 'هل تعجبك أفنية موسكو؟'),
    chips: [S('Да, они очень красивые.', 'Yes, they’re very beautiful.', 'نعم، إنها جميلة جدًا.'), S('Я их ещё не знаю.', 'I don’t know them yet.', 'لا أعرفها بعد.')],
    keys: ['красив', 'нравятся', 'знаю', 'двор', 'интересн'],
    react: L('Давай погуляем по дворам! Я покажу самые красивые.', 'Let’s walk around the courtyards! I’ll show you the most beautiful ones.', 'لنتمشَّ بين الأفنية! سأريك أجملها.'),
  },
  {
    id: 'misha_hockey',
    only: 'misha',
    ask: L('А какой спорт у вас в стране самый популярный?', 'And what’s the most popular sport in your country?', 'وما الرياضة الأكثر شعبية في بلدك؟'),
    chips: [S('Футбол, конечно.', 'Football, of course.', 'كرة القدم طبعًا.'), S('Наверное, футбол.', 'Probably football.', 'ربما كرة القدم.')],
    keys: ['футбол', 'баскетбол', 'теннис', 'хоккей', 'конечно', 'наверное', 'бег'],
    react: L('А у нас — хоккей! Пойдём на матч, научу болеть.', 'Here it’s hockey! Come to a match, I’ll teach you to cheer.', 'أما عندنا فالهوكي! تعال إلى مباراة، وسأعلّمك كيف تشجّع.'),
  },
  {
    id: 'leila_arabic',
    only: 'leila',
    ask: L('Научишь меня одному слову по-арабски?', 'Will you teach me a word in Arabic?', 'هل تعلّمني كلمة بالعربية؟'),
    chips: [S('«Мархаба» значит «привет».', 'Marhaba means hello.', '«مرحبا» تعني «привет».'), S('«Шукран» значит «спасибо».', 'Shukran means thank you.', '«شكرًا» تعني «спасибо».')],
    keys: ['мархаба', 'шукран', 'значит', 'салам', 'хабиби', 'ялла', 'ахлан'],
    react: L('Здорово! Сейчас запишу.', 'Great! I’ll write it down right now.', 'رائع! سأكتبها الآن.'),
  },
];

/** the greeting's callbacks (the app's CALLBACK_KEYS): a remembered hobby, a favourite food, the player's dream */
const CALLBACKS: Record<string, Line> = {
  hobby: L('Привет, {name}! Ты всё ещё любишь {hobby}?', 'Hi, {name}! Do you still like {hobby}?', 'أهلًا يا {name}! هل ما زلت تحب {hobby}؟'),
  food: L('Привет, {name}! Хочешь сегодня {food}?', 'Hi, {name}! Fancy {food} today?', 'أهلًا يا {name}! هل تشتهي {food} اليوم؟'),
  dream: L('Привет, {name}! Как твоя мечта?', 'Hi, {name}! How’s your dream going?', 'أهلًا يا {name}! كيف يسير حلمك؟'),
};
export const RU_SMALLTALK_CALLBACKS = Object.keys(CALLBACKS);

export const RU_SMALLTALK = RU_SMALLTALK_FRIENDS.map((f) =>
  buildSmalltalk(
    {
      home: { anya: 'mos_kvartira', misha: 'mos_dvor', leila: 'mos_klub' },
      hello: L('Привет, {name}! Как дела?', 'Hi, {name}! How are you?', 'أهلًا يا {name}! كيف حالك؟'),
      callbacks: CALLBACKS,
      greetChips: [S('Привет! Хорошо, спасибо.', 'Hi! Fine, thanks.', 'أهلًا! بخير، شكرًا.'), S('Привет! Отлично, а у тебя?', 'Hi! Great, and you?', 'أهلًا! ممتاز، وأنت؟')],
      helloKeys: ['привет', 'хорошо', 'отлично', 'спасибо', 'нормально', 'здорово', 'прекрасно', 'всё хорошо'],
      // an answer to the callback (「Да, конечно!」, 「Хочу!」)
      cbKeys: ['да', 'нет', 'конечно', 'всё ещё', 'очень', 'хочу', 'не хочу', 'потихоньку', 'хорошо', 'ещё нет', 'пока нет', 'вчера', 'сегодня'],
      common: ['да', 'нет', 'конечно', 'хорошо', 'иногда', 'всегда', 'никогда', 'очень', 'не знаю'],
      unsure: ['не знаю', 'может быть', 'наверное', 'посмотрим', 'зависит'],
      reactChips: [S('Правда? Как здорово!', 'Really? How great!', 'حقًا؟ رائع!'), S('Я тоже!', 'Me too!', 'وأنا أيضًا!')],
      reactKeys: ['правда', 'здорово', 'я тоже', 'класс', 'круто', 'интересно', 'да', 'конечно', 'отлично', 'супер', 'вкусно', 'красиво', 'ого', 'ничего себе'],
      close: L('Было очень приятно поболтать! До завтра!', 'It was really nice to chat! See you tomorrow!', 'سعدت كثيرًا بالدردشة! أراك غدًا!'),
      closeChips: [S('До завтра!', 'See you tomorrow!', 'أراك غدًا!'), S('Пока!', 'Bye!', 'باي!')],
      bye: BYE,
      end: END,
      endChips: [S('Пока!', 'Bye!', 'باي!')],
      topics: RU_TOPICS,
      factLines: Object.fromEntries(RU_FRIENDS.map((x) => [x.id, x.factLines ?? {}])),
      setup: { en: 'A chat with a friend. Say hello, answer the question of the day and react to what they say.', ar: 'دردشة مع صديق: تحية، وإجابة عن سؤال اليوم، وتعليق على الرد.' },
    },
    f,
  ),
);
