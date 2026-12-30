// Moscow's shopkeepers know you (Russian step 3), as Berlin's, Amsterdam's and Madrid's do: from the second visit they greet you as a
// regular (flag `regular`), and on some visits they make small talk about the season or the weekend (flag `talk_<topic>`, the flags the
// app sets for every city). You answer yes or no (a chip, or your own words), they reply and go back to the shop's own question. Every
// Moscow shop says вы (「Вам нравится лето?」). The shopkeepers' own words may show their gender (Dasha is 「рада」, Rustam 「рад」); the
// shared replies never do, and nothing asks the learner for a word that shows theirs.
import type { Scenario } from '../types';
import { L, S } from '../tokyo/dsl';
import { withShopTalk, type ShopTalk, type TalkTopic } from '../shoptalk';

export const MOSCOW_SHOP_TALK: Record<string, ShopTalk> = {
  mos_kofeinya: {
    regular: L('Здравствуйте! Рада вас снова видеть! Что будете заказывать?', 'Hello! Nice to see you again! What would you like to order?', 'مرحبًا! يسعدني أن أراك مجددًا! ماذا ستطلب؟'),
    hello: L('Здравствуйте!', 'Hello!', 'مرحبًا!'),
    ask: L('Итак, что будете заказывать?', 'So, what would you like to order?', 'إذن، ماذا ستطلب؟'),
  },
  mos_bulochnaya: {
    regular: L('Здравствуйте! Снова к нам? Что вам сегодня?', 'Hello! Back again? What can I get you today?', 'مرحبًا! عدت إلينا مجددًا؟ ماذا أعطيك اليوم؟'),
    hello: L('Здравствуйте.', 'Hello.', 'مرحبًا.'),
    ask: L('Итак, что вам?', 'So, what can I get you?', 'إذن، ماذا أعطيك؟'),
  },
  mos_stolovaya: {
    regular: L('Здравствуйте! Вы снова к нам! Что будете на первое?', 'Hello! Back again! What will you have for the first course?', 'مرحبًا! عدت إلينا مجددًا! ماذا ستأكل للطبق الأول؟'),
    hello: L('Здравствуйте!', 'Hello!', 'مرحبًا!'),
    ask: L('Итак, что будете на первое?', 'So, what will you have for the first course?', 'إذن، ماذا ستأكل للطبق الأول؟'),
  },
  mos_metro: {
    regular: L('Здравствуйте. Рада вас снова видеть. Слушаю вас.', 'Hello. Nice to see you again. How can I help?', 'مرحبًا. يسعدني أن أراك مجددًا. تفضّل، أنا أسمعك.'),
    hello: L('Здравствуйте.', 'Hello.', 'مرحبًا.'),
    ask: L('Итак, слушаю вас.', 'So, how can I help?', 'إذن، تفضّل، أنا أسمعك.'),
  },
  mos_tsvety: {
    regular: L('Здравствуйте! Рад вас снова видеть! Какие цветы вам сегодня?', 'Hello! Nice to see you again! Which flowers would you like today?', 'مرحبًا! يسعدني أن أراك مجددًا! أيّ الزهور تريد اليوم؟'),
    hello: L('Здравствуйте!', 'Hello!', 'مرحبًا!'),
    ask: L('Итак, какие цветы вам?', 'So, which flowers would you like?', 'إذن، أيّ الزهور تريد؟'),
  },
  mos_apteka: {
    regular: L('Здравствуйте. Снова к нам? Что вас беспокоит сегодня?', 'Hello. Back again? What seems to be the trouble today?', 'مرحبًا. عدت إلينا مجددًا؟ ما الذي يزعجك اليوم؟'),
    hello: L('Здравствуйте.', 'Hello.', 'مرحبًا.'),
    ask: L('Итак, что вас беспокоит?', 'So, what seems to be the trouble?', 'إذن، ما الذي يزعجك؟'),
  },
  mos_kafebar: {
    regular: L('Добрый вечер! Рад вас снова видеть! Что будете пить?', 'Good evening! Nice to see you again! What will you have to drink?', 'مساء الخير! يسعدني أن أراك مجددًا! ماذا ستشرب؟'),
    hello: L('Добрый вечер!', 'Good evening!', 'مساء الخير!'),
    ask: L('Итак, что будете пить?', 'So, what will you have to drink?', 'إذن، ماذا ستشرب؟'),
  },
  // Russian step 6 (newshops.ts)
  mos_odezhda: {
    regular: L('Здравствуйте! Рада вас снова видеть! Что вы ищете сегодня?', 'Hello! Nice to see you again! What are you looking for today?', 'مرحبًا! يسعدني أن أراك مجددًا! عمّ تبحث اليوم؟'),
    hello: L('Здравствуйте!', 'Hello!', 'مرحبًا!'),
    ask: L('Итак, вам что-нибудь подсказать?', 'So, can I help you find something?', 'إذن، هل أساعدك في شيء؟'),
  },
  mos_pochta: {
    regular: L('Здравствуйте. Снова к нам? Что вы хотите отправить сегодня?', 'Hello. Back again? What would you like to send today?', 'مرحبًا. عدت إلينا مجددًا؟ ماذا تريد أن ترسل اليوم؟'),
    hello: L('Здравствуйте.', 'Hello.', 'مرحبًا.'),
    ask: L('Итак, что вы хотите отправить?', 'So, what would you like to send?', 'إذن، ماذا تريد أن ترسل؟'),
  },
  mos_morozhenoe: {
    regular: L('Здравствуйте! Рад вас снова видеть! Рожок или стаканчик?', 'Hello! Nice to see you again! A cone or a waffle cup?', 'مرحبًا! يسعدني أن أراك مجددًا! مخروط أم كوب من البسكويت؟'),
    hello: L('Здравствуйте!', 'Hello!', 'مرحبًا!'),
    ask: L('Итак, рожок или стаканчик?', 'So, a cone or a waffle cup?', 'إذن، مخروط أم كوب من البسكويت؟'),
  },
};

const LIKE_YES = ['да', 'нравится', 'люблю', 'обожаю', 'конечно', 'очень', 'красив', 'прекрасн', 'здорово', 'отлично'];
const LIKE_NO = ['нет', 'не очень', 'не нравится', 'не люблю', 'слишком', 'холодно', 'жарко', 'ненавижу', 'терпеть не могу'];
/** the words that make a yes key a no (「не очень」 is never 「очень」); 「не」 is a whole word, so 「нравится」 is not one */
const NEGATIONS = ['не', 'нет', 'ничего', 'никогда', 'ненавижу'];

const ME_TOO = L('Мне тоже!', 'Me too!', 'وأنا أيضًا!');
const LIKE_IT = S('Да, очень нравится!', 'Yes, I like it a lot!', 'نعم، يعجبني كثيرًا!');
const NOT_MUCH = S('Не очень.', 'Not really.', 'ليس كثيرًا.');

/** the topics, by the flags' names (Tokyo's seasons and weekend; June, Tokyo's rainy season, is the start of Moscow's summer) */
export const MOSCOW_TALK_TOPICS: Record<string, TalkTopic> = {
  spring: {
    remark: L('Наконец-то весна! Вам нравится весна?', 'Spring at last! Do you like spring?', 'أخيرًا الربيع! هل تحب الربيع؟'),
    yes: LIKE_IT,
    no: NOT_MUCH,
    yesReply: ME_TOO,
    noReply: L('Ничего, скоро лето.', 'Never mind, summer is coming soon.', 'لا بأس، الصيف قادم قريبًا.'),
    yesKeys: LIKE_YES,
    noKeys: LIKE_NO,
  },
  rainy: {
    remark: L('Вот и лето начинается. Вам нравится лето?', 'Summer is starting. Do you like summer?', 'ها هو الصيف يبدأ. هل تحب الصيف؟'),
    yes: LIKE_IT,
    no: NOT_MUCH,
    yesReply: ME_TOO,
    noReply: L('Ну, у каждого свой вкус.', 'Well, everyone has their own taste.', 'حسنًا، لكلٍّ ذوقه.'),
    yesKeys: LIKE_YES,
    noKeys: LIKE_NO,
  },
  summer: {
    remark: L('Какая сегодня жара! Вам нравится лето?', 'It’s so hot today! Do you like summer?', 'ما أشدّ الحرّ اليوم! هل تحب الصيف؟'),
    yes: S('Да, я люблю лето.', 'Yes, I love summer.', 'نعم، أحب الصيف.'),
    no: S('Нет, слишком жарко.', 'No, it’s too hot.', 'لا، الجو حارّ جدًا.'),
    yesReply: ME_TOO,
    noReply: L('Да, летом в Москве бывает очень жарко.', 'Yes, Moscow can be very hot in summer.', 'نعم، قد يكون الجو حارًا جدًا في موسكو صيفًا.'),
    yesKeys: LIKE_YES,
    noKeys: LIKE_NO,
  },
  autumn: {
    remark: L('Уже холодает. Вам нравится осень?', 'It’s getting colder. Do you like autumn?', 'بدأ الجو يبرد. هل تحب الخريف؟'),
    yes: S('Да, осень очень красивая.', 'Yes, autumn is very beautiful.', 'نعم، الخريف جميل جدًا.'),
    no: NOT_MUCH,
    yesReply: L('Я тоже так думаю!', 'I think so too!', 'وأنا أرى ذلك أيضًا!'),
    noReply: L('Ну, с горячим чаем осень лучше.', 'Well, autumn is better with a hot tea.', 'حسنًا، الخريف أجمل مع شاي ساخن.'),
    yesKeys: LIKE_YES,
    noKeys: LIKE_NO,
  },
  winter: {
    remark: L('Какой сегодня мороз! Вам нравится зима?', 'What a frost today! Do you like winter?', 'ما أشدّ الصقيع اليوم! هل تحب الشتاء؟'),
    yes: S('Да, я люблю зиму.', 'Yes, I love winter.', 'نعم، أحب الشتاء.'),
    no: S('Нет, мне холодно.', 'No, I’m cold.', 'لا، أشعر بالبرد.'),
    yesReply: L('Как здорово! Мне тоже.', 'Great! Me too.', 'رائع! وأنا أيضًا.'),
    noReply: L('Да, сегодня очень холодно.', 'Yes, it’s very cold today.', 'نعم، الجو بارد جدًا اليوم.'),
    yesKeys: LIKE_YES,
    noKeys: LIKE_NO,
  },
  weekend_before: {
    remark: L('Скоро выходные! У вас есть планы?', 'The weekend is soon! Do you have plans?', 'اقتربت عطلة نهاية الأسبوع! هل لديك خطط؟'),
    yes: S('Да, я встречусь с друзьями.', 'Yes, I’m meeting some friends.', 'نعم، سألتقي ببعض الأصدقاء.'),
    no: S('Нет, ещё нет.', 'No, not yet.', 'لا، ليس بعد.'),
    yesReply: L('Отлично! Хорошо вам отдохнуть!', 'Great! Have a good rest!', 'ممتاز! أتمنى لك راحة طيبة!'),
    noReply: L('Тогда отдыхайте!', 'Then get some rest!', 'إذن ارتح!'),
    yesKeys: ['да', 'встречусь', 'встречаюсь', 'друзья', 'друзьями', 'семья', 'семьёй', 'поеду', 'еду', 'дача', 'дачу', 'гулять', 'кино', 'театр', 'планы', 'план'],
    noKeys: ['нет', 'ещё нет', 'пока нет', 'ничего', 'никаких'],
  },
  weekend_now: {
    remark: L('Наконец-то выходные! Вы сегодня отдыхаете?', 'The weekend at last! Are you off today?', 'أخيرًا عطلة نهاية الأسبوع! هل أنت في إجازة اليوم؟'),
    yes: S('Да, сегодня я отдыхаю.', 'Yes, I’m off today.', 'نعم، أنا في إجازة اليوم.'),
    no: S('Нет, мне нужно работать.', 'No, I have to work.', 'لا، عليّ أن أعمل.'),
    yesReply: L('Как хорошо! Отдыхайте!', 'How nice! Enjoy your rest!', 'ما أجمل ذلك! استمتع براحتك!'),
    noReply: L('Ой, как жаль!', 'Oh, what a pity!', 'أوه، يا للأسف!'),
    yesKeys: ['да', 'отдыхаю', 'выходной', 'свободен', 'свободна', 'отдых'],
    noKeys: ['нет', 'работать', 'работаю', 'нужно', 'надо', 'работа'],
  },
  weekend_after: {
    remark: L('Как прошли выходные?', 'How was the weekend?', 'كيف كانت عطلة نهاية الأسبوع؟'),
    yes: S('Очень хорошо, спасибо!', 'Very good, thanks!', 'جيدة جدًا، شكرًا!'),
    no: S('Так себе.', 'So-so.', 'عادية.'),
    yesReply: L('Вот и хорошо!', 'That’s good!', 'هذا جيد!'),
    noReply: L('Ничего, следующие будут лучше.', 'Never mind, the next one will be better.', 'لا بأس، القادمة ستكون أفضل.'),
    yesKeys: ['хорошо', 'отлично', 'прекрасно', 'здорово', 'супер', 'классно', 'весело', 'замечательно'],
    noKeys: ['так себе', 'плохо', 'нормально', 'скучно', 'не очень'],
  },
};

/** A Moscow shop conversation with its regular's greeting and the small talk of every topic, all gated on the app's flags. */
export const withMoscowTalk = (sc: Scenario): Scenario => withShopTalk(sc, MOSCOW_SHOP_TALK, MOSCOW_TALK_TOPICS, NEGATIONS);

