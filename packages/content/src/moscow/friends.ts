// Moscow's three friends, first meetings (Russian step 1). Friends say ты from the first word, as young Muscovites do: Anya, your
// flatmate, Misha from the fifth floor (and hockey: 「Ты любишь хоккей?」), Leila from Kazan at the conversation club, who practises Arabic.
// Each asks your name and says 「Очень приятно!」; Anya asks where you are from (「Я из Египта」: the country after 「из」 in the genitive)
// and what you like doing. No line asks the player for a word that shows their gender: no рад / рада, no приехал / приехала.
import type { AvatarSpec, Character, IntentDef, Line, Scenario } from '../types';
import { L, S, asRecord, butNo, nameAlone, node, say } from '../tokyo/dsl';

/** what Moscow's characters say to the global intents (thanks, slow, a greeting, …) and when they did not understand */
export const RU_REACTIONS = {
  greet: L('Здравствуйте!', 'Hello!', 'مرحبًا!'),
  thanks: L('Не за что.', 'You’re welcome.', 'عفوًا.'),
  excuse: L('Да?', 'Yes?', 'نعم؟'),
  how_are_you: L('Хорошо, спасибо.', 'Fine, thank you.', 'بخير، شكرًا.'),
  slow: L('Конечно. Говорю медленнее.', 'Of course. I’ll speak more slowly.', 'بالطبع. سأتكلّم أبطأ.'),
  goodbye: L('До свидания!', 'Goodbye!', 'إلى اللقاء!'),
  go_ahead: L('Слушаю вас.', 'I’m listening.', 'تفضّل.'),
  price: L('Это стоит {price}.', 'That’s {price}.', 'السعر {price}.'),
  which: L('Что именно?', 'What exactly?', 'ماذا بالضبط؟'),
  dear: L('Ничего страшного!', 'No problem!', 'لا بأس!'),
  fallback: L('Извините? Повторите, пожалуйста.', 'Sorry? Say it again, please.', 'عفوًا؟ كرّر من فضلك.'),
  give_up: L('Поговорим в другой раз. До свидания!', 'Let’s talk another time. Goodbye!', 'لنتحدث في وقت آخر. إلى اللقاء!'),
} satisfies Record<string, Line>;
/** what somebody who says ты has other words for */
export const RU_FRIENDLY = {
  greet: L('Привет!', 'Hi!', 'مرحبًا!'),
  goodbye: L('Пока!', 'Bye!', 'إلى اللقاء!'),
  go_ahead: L('Слушаю тебя.', 'I’m listening.', 'تفضّل.'),
  fallback: L('Что? Повтори, пожалуйста.', 'What? Say it again, please.', 'ماذا؟ كرّر من فضلك.'),
  give_up: L('Поговорим в другой раз. Пока!', 'Let’s talk another time. Bye!', 'لنتحدث في وقت آخر. إلى اللقاء!'),
} satisfies Record<string, Line>;

const tellName = (next: string): IntentDef => ({
  id: 'name',
  any: ['меня зовут', 'зовут', 'я', 'мое имя'],
  capture: 'name',
  next,
  step: 'name',
  ideal: L('Меня зовут {name}.', 'My name is {name}.', 'اسمي {name}.'),
});
const NAME_CHIPS = [S('Меня зовут {name}.', 'My name is {name}.', 'اسمي {name}.'), S('Я {name}. Очень приятно!', 'I’m {name}. Nice to meet you!', 'أنا {name}. تشرّفت!')];

const friend = (id: string, name: string, en: string, ar: string, age: number, job: [string, string], bio: [string, string], personality: [string, string], interests: string[], voice: 'f' | 'm', avatar: AvatarSpec, scenarioId: string, locationId: string): Character => ({
  id,
  name: { ja: name, reading: name, en, ar },
  age,
  job: { en: job[0], ar: job[1] },
  bio: { en: bio[0], ar: bio[1] },
  personality: { en: personality[0], ar: personality[1] },
  interests,
  speaking: { rate: 1.02, pitch: voice === 'f' ? 1.1 : 0.98, voice },
  avatar,
  locationId,
  scenarioId,
});

export const ANYA = friend('anya', 'Аня Смирнова', 'Anya Smirnova', 'آنيا سميرنوفا', 24, ['Architecture student, your flatmate', 'طالبة هندسة معمارية، شريكتك في السكن'],
  ['Shares the flat with you and studies architecture. Knows every courtyard in the old centre and draws them in her sketchbook.', 'تشاركك الشقة وتدرس الهندسة المعمارية. تعرف كل فناء في وسط المدينة القديم وترسمه في دفترها.'],
  ['Open, funny, always drawing', 'منفتحة، مرحة، ترسم دائمًا'], ['art', 'food', 'travel'], 'f',
  { skin: '#f2d4bf', hair: { style: 'long', color: '#8a5a3c' }, top: '#7a9cc6', bottom: '#2f3b4f', shoes: '#f0f0f0', accent: '#f2cc8f', accessories: ['scarf'] }, 'mos_anya', 'mos_kvartira');
export const MISHA = friend('misha', 'Миша Волков', 'Misha Volkov', 'ميشا فولكوف', 28, ['Programmer, your neighbour on the fifth floor', 'مبرمج، جارك في الطابق الخامس'],
  ['Writes code for a bank by day and watches hockey by night. Has never missed a home match of his team.', 'يكتب البرامج لمصرف نهارًا ويشاهد الهوكي ليلًا. لم يفوّت أي مباراة لفريقه على أرضه.'],
  ['Friendly, talkative, a hockey fan', 'ودود، كثير الكلام، مشجّع للهوكي'], ['sports', 'games'], 'm',
  { skin: '#efcfb4', hair: { style: 'short', color: '#4a3526' }, top: '#c8102e', bottom: '#222222', shoes: '#ffffff', accent: '#1f4e9a', accessories: ['backpack'] }, 'mos_misha', 'mos_dvor');
export const LEILA = friend('leila', 'Лейла Хасанова', 'Leila Khasanova', 'ليلى حسانوفا', 26, ['Translator from Kazan, your conversation-club partner', 'مترجمة من قازان، شريكتك في نادي المحادثة'],
  ['Grew up in Kazan in a Tatar family, translates from English and runs a conversation club every Thursday. Is learning Arabic.', 'نشأت في قازان في عائلة تترية، تترجم من الإنجليزية وتدير نادي محادثة كل خميس. تتعلّم العربية.'],
  ['Warm, curious, very organised', 'دافئة، فضولية، منظّمة جدًا'], ['books', 'travel', 'food'], 'f',
  { skin: '#e8c3a0', hair: { style: 'ponytail', color: '#1a1412' }, top: '#2e5e4e', bottom: '#2c2c34', shoes: '#4a3526', accent: '#e7b75f', accessories: ['glasses'] }, 'mos_leila', 'mos_klub');

export const ANYA_MEET: Scenario = {
  id: 'mos_anya',
  locationId: 'mos_kvartira',
  characterId: 'anya',
  level: 'A1',
  title: { en: 'Meet your flatmate', ar: 'التعرّف على شريكتك في السكن' },
  setup: { en: 'Anya opens the door of your new flat. Tell her your name, where you are from and what you like doing.', ar: 'آنيا تفتح باب شقتك الجديدة: اسمك، وبلدك، وهواياتك.' },
  minutes: 4,
  steps: [
    { id: 'name', text: { en: 'Say your name', ar: 'ذكر اسمك' } },
    { id: 'country', text: { en: 'Say where you are from', ar: 'ذكر بلدك' } },
    { id: 'hobby', text: { en: 'Say what you like doing', ar: 'ذكر هواياتك' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Привет! Это ты будешь жить в нашей квартире? Я Аня. Как тебя зовут?', 'Hi! Is it you who’s going to live in our flat? I’m Anya. What’s your name?', 'مرحبًا! هل أنت من سيسكن في شقتنا؟ أنا آنيا. ما اسمك؟'))],
      suggestions: NAME_CHIPS,
      intents: [tellName('from'), nameAlone('from', 'name')],
    }),
    node({
      id: 'from',
      say: [say(L('Очень приятно, {name}! А откуда ты?', 'Nice to meet you, {name}! And where are you from?', 'تشرّفت يا {name}! ومن أين أنت؟'))],
      suggestions: [S('Я из Египта.', 'I’m from Egypt.', 'أنا من مصر.'), S('Я из Марокко.', 'I’m from Morocco.', 'أنا من المغرب.'), S('Я из Англии.', 'I’m from England.', 'أنا من إنجلترا.')],
      intents: [{ id: 'from_country', slot: 'country', capture: 'country', slotRequired: true, next: 'hobby', step: 'country', ideal: L('Я из Египта.', 'I’m from Egypt.', 'أنا من مصر.') }],
    }),
    node({
      id: 'hobby',
      emotion: 'excited',
      say: [say(L('Из {country}? Как здорово! А что ты любишь делать в свободное время?', 'From {country}? How great! And what do you like doing in your free time?', 'من {country}؟ رائع! وماذا تحب أن تفعل في وقت فراغك؟'))],
      suggestions: [S('Я люблю готовить.', 'I like cooking.', 'أحب الطبخ.'), S('Я люблю музыку.', 'I like music.', 'أحب الموسيقى.'), S('Я люблю спорт.', 'I like sport.', 'أحب الرياضة.')],
      intents: [{ id: 'hobby', slot: 'hobby', slotRequired: true, next: 'welcome', step: 'hobby', remember: { fact: 'hobby', from: 'slot' }, ideal: L('Я люблю готовить.', 'I like cooking.', 'أحب الطبخ.') }],
    }),
    node({
      id: 'welcome',
      end: true,
      emotion: 'happy',
      say: [
        say(L('Супер! Тогда будем готовить вместе. Добро пожаловать домой, {name}!', 'Great! Then we’ll cook together. Welcome home, {name}!', 'رائع! إذن سنطبخ معًا. أهلًا بك في بيتك يا {name}!'), { slot: 'hobby', in: ['cooking'] }),
        say(L('Здорово! Как-нибудь попробуем вместе. Добро пожаловать домой, {name}!', 'Great! Let’s try that together sometime. Welcome home, {name}!', 'رائع! لنجرّب ذلك معًا يومًا ما. أهلًا بك في بيتك يا {name}!')),
      ],
      intents: [],
    }),
  ]),
};

export const MISHA_MEET: Scenario = {
  id: 'mos_misha',
  locationId: 'mos_dvor',
  characterId: 'misha',
  level: 'A1',
  title: { en: 'Meet your neighbour in the courtyard', ar: 'التعرّف على جارك في الفناء' },
  setup: { en: 'Misha from the fifth floor stops you in the courtyard. Answer his question, tell him your name, and talk about hockey.', ar: 'ميشا من الطابق الخامس يوقفك في الفناء: إجابة عن سؤاله، ثم اسمك، ثم حديث عن الهوكي.' },
  minutes: 3,
  steps: [
    { id: 'hello', text: { en: 'Answer his question', ar: 'الإجابة عن سؤاله' } },
    { id: 'name', text: { en: 'Say your name', ar: 'ذكر اسمك' } },
    { id: 'hockey', text: { en: 'Talk about hockey', ar: 'حديث عن الهوكي' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Привет! Ты живёшь с Аней, да? Я тебя видел вчера во дворе.', 'Hi! You live with Anya, right? I saw you in the courtyard yesterday.', 'مرحبًا! أنت تسكن مع آنيا، صحيح؟ رأيتك أمس في الفناء.'))],
      suggestions: [S('Да, я живу с Аней.', 'Yes, I live with Anya.', 'نعم، أسكن مع آنيا.'), S('Да, я здесь недавно.', 'Yes, I’ve only been here a little while.', 'نعم، أنا هنا منذ وقت قصير.')],
      intents: [{ id: 'hello', any: ['да', 'живу', 'недавно', 'здесь', 'нет'], next: 'name', step: 'hello', ideal: L('Да, я живу с Аней.', 'Yes, I live with Anya.', 'نعم، أسكن مع آنيا.') }],
    }),
    node({
      id: 'name',
      say: [say(L('Очень приятно! Я Миша, живу на пятом этаже. А тебя как зовут?', 'Nice to meet you! I’m Misha, I live on the fifth floor. And what’s your name?', 'تشرّفت! أنا ميشا، أسكن في الطابق الخامس. وأنت، ما اسمك؟'))],
      suggestions: NAME_CHIPS,
      intents: [tellName('hockey'), nameAlone('hockey', 'name')],
    }),
    node({
      id: 'hockey',
      emotion: 'excited',
      say: [say(L('Слушай, {name}, а ты любишь хоккей?', 'Listen, {name}, do you like ice hockey?', 'اسمع يا {name}، هل تحب هوكي الجليد؟'))],
      suggestions: [S('Да, очень!', 'Yes, very much!', 'نعم، كثيرًا!'), S('Не очень. Я больше люблю футбол.', 'Not really. I prefer football.', 'ليس كثيرًا. أفضّل كرة القدم.'), S('Не знаю. Это интересно?', 'I don’t know. Is it interesting?', 'لا أعرف. هل هو ممتع؟')],
      intents: [
        { id: 'not_much', any: ['не очень', 'не люблю', 'больше люблю', 'футбол', 'нет'], next: 'football', step: 'hockey', boost: 4 },
        { id: 'unsure', any: ['не знаю', 'интересно', 'что это'], next: 'invite', step: 'hockey', boost: 3 },
        { id: 'yes', any: ['да', 'очень', 'люблю', 'конечно', 'обожаю'], none: ['не очень', 'не люблю', 'не знаю'], next: 'invite', step: 'hockey', ideal: L('Да, очень!', 'Yes, very much!', 'نعم، كثيرًا!') },
      ],
    }),
    node({
      id: 'invite',
      emotion: 'happy',
      say: [say(L('Отлично! В субботу играет наша команда. Пойдём вместе на матч?', 'Great! Our team plays on Saturday. Shall we go to the match together?', 'ممتاز! فريقنا يلعب يوم السبت. هل نذهب معًا إلى المباراة؟'))],
      suggestions: [S('Давай! С удовольствием.', 'Let’s! With pleasure.', 'هيا! بكل سرور.'), S('Извини, в субботу не могу.', 'Sorry, I can’t on Saturday.', 'آسف، لا أستطيع يوم السبت.')],
      intents: [
        { id: 'no', any: ['не могу', 'нет', 'извини', 'в другой раз'], next: 'bye_no', boost: 4 },
        { id: 'go', any: ['давай', 'да', 'с удовольствием', 'конечно', 'пойдем', 'хорошо'], none: ['не могу'], next: 'bye_yes', ideal: L('Давай! С удовольствием.', 'Let’s! With pleasure.', 'هيا! بكل سرور.') },
      ],
    }),
    node({
      id: 'football',
      say: [say(L('Футбол тоже классно! Тогда посмотрим матч вместе в баре.', 'Football is great too! Then let’s watch a match together at a bar.', 'كرة القدم رائعة أيضًا! إذن نشاهد مباراة معًا في مقهى.'))],
      suggestions: [S('Давай!', 'Let’s!', 'هيا!'), S('Отличная идея!', 'Great idea!', 'فكرة رائعة!')],
      intents: [{ id: 'go', any: ['давай', 'да', 'отлично', 'идея', 'хорошо', 'конечно'], next: 'bye_yes' }],
    }),
    node({ id: 'bye_yes', end: true, emotion: 'happy', say: [say(L('Супер! Тогда до субботы, {name}!', 'Great! See you on Saturday, then, {name}!', 'رائع! إذن إلى اللقاء يوم السبت يا {name}!'))], intents: [] }),
    node({ id: 'bye_no', end: true, say: [say(L('Ничего страшного! Тогда в другой раз. Пока, {name}!', 'No problem! Another time, then. Bye, {name}!', 'لا بأس! إذن في مرة أخرى. إلى اللقاء يا {name}!'))], intents: [] }),
  ]),
};

export const LEILA_MEET: Scenario = {
  id: 'mos_leila',
  locationId: 'mos_klub',
  characterId: 'leila',
  level: 'A1',
  title: { en: 'Meet Leila at the conversation club', ar: 'التعرّف على ليلى في نادي المحادثة' },
  setup: { en: 'Leila runs a conversation club every Thursday. Tell her your name and what you speak, and agree to swap lessons: your Arabic for her Russian.', ar: 'تدير ليلى نادي محادثة كل خميس: اسمك، ولغتك، ثم الاتفاق على تبادل الدروس: عربيتك مقابل روسيتها.' },
  minutes: 3,
  steps: [
    { id: 'name', text: { en: 'Say your name', ar: 'ذكر اسمك' } },
    { id: 'language', text: { en: 'Say what you speak', ar: 'ذكر لغتك' } },
    { id: 'swap', text: { en: 'Agree to swap lessons', ar: 'الموافقة على تبادل الدروس' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Ассаляму алейкум! Добро пожаловать в разговорный клуб! Как тебя зовут?', 'Assalamu alaikum! Welcome to the conversation club! What’s your name?', 'السلام عليكم! أهلًا بك في نادي المحادثة! ما اسمك؟'))],
      suggestions: [S('Ва алейкум ассалам! Меня зовут {name}.', 'Wa alaikum assalam! My name is {name}.', 'وعليكم السلام! اسمي {name}.'), S('Привет! Я {name}.', 'Hi! I’m {name}.', 'مرحبًا! أنا {name}.')],
      intents: [tellName('arabic'), nameAlone('arabic', 'name')],
    }),
    node({
      id: 'arabic',
      say: [say(L('Очень приятно, {name}! Я Лейла, я из Казани. Ты говоришь по-арабски?', 'Nice to meet you, {name}! I’m Leila, I’m from Kazan. Do you speak Arabic?', 'تشرّفت يا {name}! أنا ليلى، من قازان. هل تتكلّم العربية؟'))],
      suggestions: [S('Да, арабский — мой родной язык.', 'Yes, Arabic is my native language.', 'نعم، العربية لغتي الأم.'), S('Да, немного.', 'Yes, a little.', 'نعم، قليلًا.'), S('Нет, я говорю по-английски.', 'No, I speak English.', 'لا، أتكلّم الإنجليزية.')],
      intents: [
        { id: 'no', any: ['нет', 'по английски', 'английский'], next: 'swap', step: 'language', boost: 4 },
        { id: 'yes', any: ['да', 'арабский', 'родной', 'немного', 'по арабски', 'говорю'], none: ['нет'], next: 'swap', step: 'language', ideal: L('Да, арабский — мой родной язык.', 'Yes, Arabic is my native language.', 'نعم، العربية لغتي الأم.') },
      ],
    }),
    node({
      id: 'swap',
      emotion: 'excited',
      say: [say(L('Здорово! Давай меняться: ты учишь меня арабскому, а я тебя — русскому. Каждый четверг здесь, хорошо?', 'Great! Let’s swap: you teach me Arabic, and I teach you Russian. Every Thursday here, okay?', 'رائع! لنتبادل: تعلّمني العربية، وأعلّمك الروسية. كل خميس هنا، اتفقنا؟'))],
      suggestions: [S('Давай! Отличная идея.', 'Let’s! Great idea.', 'هيا! فكرة رائعة.'), S('Хорошо, до четверга!', 'Okay, see you on Thursday!', 'حسنًا، إلى اللقاء يوم الخميس!')],
      intents: [{ id: 'agree', any: ['давай', 'хорошо', 'да', 'отлично', 'конечно', 'до четверга', 'договорились'], next: 'end', step: 'swap', ideal: L('Давай! Отличная идея.', 'Let’s! Great idea.', 'هيا! فكرة رائعة.') }, butNo(['нет', 'не могу', 'не хочу'], L('Нет? Ну давай, всего один час!', 'No? Come on, just one hour!', 'لا؟ هيا، ساعة واحدة فقط!'))],
    }),
    node({ id: 'end', end: true, emotion: 'happy', say: [say(L('Договорились! До четверга, {name}!', 'Deal! See you on Thursday, {name}!', 'اتفقنا! إلى اللقاء يوم الخميس يا {name}!'))], intents: [] }),
  ]),
};
