// Moscow's friends, after the first meeting (Russian step 2): the hand-over of a present (`give_gift`), in ты. The shape is shared with
// Berlin, Amsterdam and Madrid (../friendtalk.ts); these are the Russian lines. Nothing in them guesses the player's gender (「Ты золото」,
// never 「ты такой / такая милый」; no 「рад / рада」 from the player).
import { L, S } from '../tokyo/dsl';
import { buildGiveGift } from '../friendtalk';

export const RU_GIVE_GIFT = buildGiveGift({
  locationId: 'mos_kvartira',
  characterId: 'anya',
  setup: { en: 'Hand your friend a present. Say what it is: У меня для тебя …', ar: 'قدّم لصديقك هدية. قل ما هي: «У меня для тебя …».' },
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
  replyKeys: ['не за что', 'пожалуйста', 'от души', 'на здоровье', 'конечно', 'да', 'рад', 'рада'],
  thanks: L('Спасибо, {name}! Ты золото.', 'Thanks, {name}! You’re a treasure.', 'شكرًا يا {name}! أنت كنز.'),
  thanksChips: [S('Пока!', 'Bye!', 'باي!'), S('До встречи!', 'See you!', 'إلى اللقاء!')],
  bye: ['пока', 'до встречи', 'до свидания', 'до завтра', 'увидимся', 'спасибо', 'хорошо', 'давай', 'да'],
  end: L('Пока, {name}!', 'Bye, {name}!', 'إلى اللقاء يا {name}!'),
  endChips: [S('Пока!', 'Bye!', 'باي!')],
});
