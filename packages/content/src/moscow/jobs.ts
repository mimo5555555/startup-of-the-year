// Dasha hires you (Russian step 5, docs/GAME_DESIGN.md §9.1): the job intro, "a normal conversation with the boss" and the first step of
// the Shift screen. Dasha says вы, as she does to every guest of «Зерно», until you say yes; then she offers ты (「Давай на «ты»: мы тут
// все на «ты»」), as the young staff of a Moscow café do among themselves, and asks you to say вы to the guests. Then she has you say the
// two things you say to a guest: 「Здравствуйте!」 and 「Спасибо! Приходите ещё!」. Those two nodes are said to a guest (register
// 'polite'): a 「Привет!」 or a 「Пока!」 to a guest is whispered back with its вы form. No money moves here, and nothing guesses the
// player's gender (no 「готов / готова」).
import type { IntentDef, Scenario } from '../types';
import { L, S, asRecord, node, say } from '../tokyo/dsl';

const YES = ['да', 'конечно', 'хорошо', 'давайте', 'давай', 'с удовольствием', 'хочу', 'попробую', 'ладно', 'отлично', 'можно'];
const NOT_NOW = ['потом', 'может быть', 'в другой раз', 'не сейчас', 'не могу', 'не хочу', 'нет'];
/** the polite way out of the offer (any time) */
const later = (): IntentDef => ({ id: 'later', any: NOT_NOW, next: 'leave' });
const ACCEPT = L('Да, конечно!', 'Yes, of course!', 'نعم، طبعًا!');

export const JOBINTRO_MOS_KOFEINYA: Scenario = {
  id: 'jobintro_mos_kofeinya',
  locationId: 'mos_kofeinya',
  characterId: 'dasha',
  level: 'A1',
  title: { en: 'Help out at the coffee shop', ar: 'مساعدة في المقهى' },
  setup: {
    en: 'Dasha needs a hand at «Зерно». Say yes, then say the two things you say to a guest: hello, and thanks with a “come again”.',
    ar: 'داشا بحاجة إلى مساعدة في مقهى «زيرنو»: «نعم»، ثم عبارتان للضيف: مرحبًا، وشكرًا مع «زورونا مرة أخرى».',
  },
  minutes: 2,
  steps: [
    { id: 'accept', text: { en: 'Say you will help out', ar: 'الموافقة على المساعدة' } },
    { id: 'greet', text: { en: 'Greet a guest: Здравствуйте!', ar: 'الترحيب بضيف: Здравствуйте!' } },
    { id: 'thanks', text: { en: 'Thank a guest: Спасибо! Приходите ещё!', ar: 'شكر ضيف: Спасибо! Приходите ещё!' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Здравствуйте! Сегодня у нас очень много гостей. Хотите у нас поработать?', 'Hello! We have lots of guests today. Would you like to work with us?', 'مرحبًا! لدينا اليوم ضيوف كثيرون جدًا. هل تودّ أن تعمل معنا؟'))],
      suggestions: [S('Да, конечно!', 'Yes, of course!', 'نعم، طبعًا!'), S('А что надо делать?', 'And what would I have to do?', 'وماذا عليّ أن أفعل؟'), S('Может быть, потом.', 'Maybe later.', 'ربما لاحقًا.')],
      intents: [
        { id: 'accept', any: YES, none: [...NOT_NOW, 'что надо', 'что нужно', 'что делать'], next: 'accept', step: 'accept', ideal: ACCEPT },
        { id: 'ask_what', any: ['что надо', 'что нужно', 'что делать', 'делать', 'какая работа', 'что за работа'], next: 'explain' },
        later(),
      ],
    }),
    node({
      id: 'explain',
      say: [
        say(
          L(
            'Гости заказывают кофе, чай и сырники. Вы говорите, сколько это стоит, и берёте деньги. Хотите попробовать?',
            'The guests order coffee, tea and syrniki. You say how much it costs and take the money. Would you like to try?',
            'يطلب الضيوف القهوة والشاي و«السيرنيكي». تقول كم الثمن وتأخذ المال. هل تودّ أن تجرّب؟',
          ),
        ),
      ],
      suggestions: [S('Да, конечно!', 'Yes, of course!', 'نعم، طبعًا!'), S('Может быть, потом.', 'Maybe later.', 'ربما لاحقًا.')],
      intents: [{ id: 'accept', any: YES, none: NOT_NOW, next: 'accept', step: 'accept', ideal: ACCEPT }, later()],
    }),
    node({
      id: 'accept',
      emotion: 'happy',
      step: 'accept',
      say: [
        say(
          L(
            'Отлично! Давай на «ты»: мы тут все на «ты». А гостям говорим «вы». Вот гость. Скажи: «Здравствуйте!»',
            'Great! Let’s say ты: we all say ты here. But to the guests we say вы. Here’s a guest. Say: “Здравствуйте!”',
            'رائع! لنتخاطب بـ «ты»: كلنا هنا نقول «ты». أما الضيوف فنقول لهم «вы». ها هو ضيف. قل: «Здравствуйте!»',
          ),
        ),
      ],
      suggestions: [S('Здравствуйте!', 'Hello!', 'مرحبًا!'), S('Добрый день!', 'Good afternoon!', 'نهارك سعيد!')],
      intents: [
        // 「Привет!」 is for friends: Dasha whispers the вы form (the feedback notes it too: this node is said to a guest)
        { id: 'ty_slip', any: ['привет'], none: ['здравствуйте', 'добрый'], stay: true, reply: L('Ой, гостю лучше «Здравствуйте!»: с гостями мы на «вы».', 'Oops, to a guest, better “Здравствуйте!”: with guests we say вы.', 'أوه، للضيف الأفضل «Здравствуйте!»: مع الضيوف نقول «вы».') },
        { id: 'greet', any: ['здравствуйте', 'добрый день', 'добрый вечер', 'доброе утро'], next: 'thanks', step: 'greet', ideal: L('Здравствуйте!', 'Hello!', 'مرحبًا!') },
        { id: 'ready', plainYes: true, stay: true, reply: L('Давай: «Здравствуйте!»', 'Go on: “Здравствуйте!”', 'هيا: «Здравствуйте!»') },
        later(),
      ],
      register: 'polite',
    }),
    node({
      id: 'thanks',
      emotion: 'happy',
      step: 'greet',
      say: [
        say(
          L(
            'Молодец! Гость платит и уходит. Скажи: «Спасибо! Приходите ещё!»',
            'Well done! The guest pays and leaves. Say: “Спасибо! Приходите ещё!”',
            'أحسنت! الضيف يدفع ويغادر. قل: «Спасибо! Приходите ещё!»',
          ),
        ),
      ],
      suggestions: [S('Спасибо! Приходите ещё!', 'Thank you! Come again!', 'شكرًا! زورونا مرة أخرى!'), S('Спасибо! Всего доброго!', 'Thank you! All the best!', 'شكرًا! مع السلامة!')],
      intents: [
        // 「Пока!」 is for friends too
        {
          id: 'ty_slip',
          any: ['пока$'],
          none: ['приходите', 'до свидания', 'всего доброго', 'хорошего'],
          stay: true,
          reply: L('Ой, гостю лучше «До свидания!» или «Приходите ещё!»: с гостями мы на «вы».', 'Oops, to a guest, better “До свидания!” or “Приходите ещё!”: with guests we say вы.', 'أوه، للضيف الأفضل «До свидания!» أو «Приходите ещё!»: مع الضيوف نقول «вы».'),
        },
        // a 「Пока!」 beside the thanks is still the slip (the longer 「спасибо」 would win the match otherwise)
        { id: 'thanks', any: ['спасибо', 'приходите', 'до свидания', 'всего доброго', 'хорошего дня'], none: ['пока$'], next: 'done', step: 'thanks', ideal: L('Спасибо! Приходите ещё!', 'Thank you! Come again!', 'شكرًا! زورونا مرة أخرى!') },
        { id: 'ready', plainYes: true, stay: true, reply: L('Давай: «Спасибо! Приходите ещё!»', 'Go on: “Спасибо! Приходите ещё!”', 'هيا: «Спасибо! Приходите ещё!»') },
        later(),
      ],
      register: 'polite',
    }),
    node({
      id: 'done',
      end: true,
      emotion: 'happy',
      step: 'thanks',
      say: [say(L('Отлично! Можешь начать прямо сейчас.', 'Great! You can start right now.', 'ممتاز! يمكنك أن تبدأ الآن.'))],
      intents: [],
    }),
    node({ id: 'leave', end: true, say: [say(L('Ладно, ничего страшного! Тогда в другой раз.', 'Okay, never mind! Another time, then.', 'حسنًا، لا بأس! في مرة أخرى إذن.'))], intents: [] }),
  ]),
};
