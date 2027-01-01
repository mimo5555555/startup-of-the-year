// Hang-outs with Moscow's friends at three hearts (Russian step 4): a walk through the old courtyards with Anya and her sketchbook (the
// colour of a wall to choose, and an old lady on a bench to offer a look, with вы: she is a stranger), the hockey match with Misha (a hot
// drink against the cold of the rink, the stands' 「Шайбу! Шайбу!」, the goal), and tea with Leila and the chak-chak her mum sent from
// Kazan (with sugar or without, and thank you in Tatar and in Arabic). Each is a little thing done together in ты. They pay hearts (kind
// `hangout`, one every few days), never roubles. No line asks the player for a word that shows their gender.
import type { Scenario } from '../types';
import { L, S, asRecord, butNo, node, say } from '../tokyo/dsl';

const YES = ['да', 'конечно', 'давай', 'с удовольствием', 'пойдем', 'идем', 'хорошо', 'отлично', 'классно', 'супер', 'круто', 'ладно', 'здорово', 'почему нет', 'почему бы и нет', 'нет проблем', 'без проблем'];
const NO = ['нет', 'не хочу', 'не могу', 'не буду'];

// ---------- the courtyards with Anya ----------
const colourNode = (id: string, line: ReturnType<typeof L>) =>
  node({
    id,
    emotion: 'happy',
    say: [say(line)],
    suggestions: [S('Здравствуйте! Хотите посмотреть?', 'Hello! Would you like to have a look?', 'مرحبًا! هل تودّين أن تنظري؟'), S('Добрый день! Посмотрите, пожалуйста.', 'Good afternoon! Have a look, please.', 'نهارك سعيد! تفضّلي انظري.')],
    intents: [
      // ты to an old lady you do not know: Anya whispers the вы form (the feedback notes it too: this node is said to a stranger)
      { id: 'ty_slip', any: ['привет', 'хочешь', 'тебе', 'ты'], none: ['хотите', 'здравствуйте'], stay: true, reply: L('Ой, с бабушкой лучше на «вы»: «Здравствуйте! Хотите посмотреть?»', 'Oops, with an old lady you’d better say вы: 「Здравствуйте! Хотите посмотреть?」', 'أوه، مع السيدة المسنّة الأفضل أن تقول «вы»: «Здравствуйте! Хотите посмотреть?»') },
      { id: 'how', any: ['да', 'нет', 'хорошо', 'ладно', 'конечно', 'давай'], none: ['хотите', 'посмотрите'], stay: true, reply: L('Скажи ей: «Хотите посмотреть?»', 'Say to her: 「Хотите посмотреть?」', 'قل لها: «Хотите посмотреть?»') },
      { id: 'offer', any: ['здравствуйте', 'добрый день', 'хотите', 'посмотрите', 'пожалуйста', 'смотрите'], next: 'bench', step: 'ask', ideal: L('Здравствуйте! Хотите посмотреть?', 'Hello! Would you like to have a look?', 'مرحبًا! هل تودّين أن تنظري؟') },
    ],
    register: 'polite',
  });

export const HANG_ANYA: Scenario = {
  id: 'hang_anya_dvory',
  locationId: 'mos_dvor',
  characterId: 'anya',
  level: 'A1',
  title: { en: 'The old courtyards with Anya', ar: 'الأفنية القديمة مع آنيا' },
  setup: {
    en: 'Anya draws Moscow’s old courtyards. Walk through the arches with her, choose the colour of a wall, and offer an old lady on a bench a look at the drawing (with вы: you do not know her).',
    ar: 'آنيا ترسم أفنية موسكو القديمة: مشي معها عبر الأقواس، ثم اختيار لون جدار، ثم دعوة سيدة مسنّة على مقعد لتنظر إلى الرسم (بصيغة вы، فهي غريبة عنكما).',
  },
  minutes: 4,
  steps: [
    { id: 'join', text: { en: 'Say yes to the walk', ar: 'الموافقة على النزهة' } },
    { id: 'colour', text: { en: 'Choose the colour of the wall', ar: 'اختيار لون الجدار' } },
    { id: 'ask', text: { en: 'Offer the old lady a look, with вы', ar: 'دعوة السيدة المسنّة لتنظر، بصيغة вы' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Привет, {name}! Сегодня я рисую старые московские дворы. Пойдёшь со мной?', 'Hi, {name}! Today I’m drawing old Moscow courtyards. Will you come with me?', 'مرحبًا يا {name}! اليوم أرسم أفنية موسكو القديمة. هل تأتي معي؟'))],
      suggestions: [S('Да, с удовольствием!', 'Yes, with pleasure!', 'نعم، بكل سرور!'), S('Конечно! Пойдём.', 'Of course! Let’s go.', 'طبعًا! هيا بنا.')],
      intents: [{ id: 'join', any: [...YES, 'рисуешь', 'дворы', 'пошли'], next: 'arch', step: 'join', ideal: L('Да, с удовольствием!', 'Yes, with pleasure!', 'نعم، بكل سرور!') }, butNo(NO, L('Нет? Пойдём, это недалеко!', 'No? Come on, it’s not far!', 'لا؟ هيا، المكان ليس بعيدًا!'))],
    }),
    node({
      id: 'arch',
      say: [say(L('Смотри, вот арка. За аркой — самый красивый двор в районе!', 'Look, here’s an arch. Behind the arch is the most beautiful courtyard in the area!', 'انظر، هذا قوس. خلف القوس أجمل فناء في الحي!'))],
      suggestions: [S('Как красиво!', 'How beautiful!', 'ما أجمله!'), S('Какой тихий двор!', 'What a quiet courtyard!', 'يا له من فناء هادئ!')],
      intents: [{ id: 'admire', any: ['красив', 'тихий', 'тихо', 'здорово', 'класс', 'нравится', 'да', 'хорошо', 'вау', 'ух'], next: 'colour' }],
    }),
    node({
      id: 'colour',
      emotion: 'neutral',
      say: [say(L('Я рисую этот дом. Какой цвет для стены: жёлтый или розовый?', 'I’m drawing this house. Which colour for the wall: yellow or pink?', 'أرسم هذا البيت. أي لون للجدار: الأصفر أم الوردي؟'))],
      suggestions: [S('Жёлтый, как солнце!', 'Yellow, like the sun!', 'الأصفر، مثل الشمس!'), S('Розовый, конечно.', 'Pink, of course.', 'الوردي طبعًا.')],
      intents: [
        // 「не жёлтый, а розовый」 names both: the one after 「не」 is not the choice
        { id: 'pink', any: ['розов'], none: ['не розов'], next: 'pink', step: 'colour', boost: 2 },
        { id: 'yellow', any: ['желт'], none: ['не желт'], next: 'yellow', step: 'colour', ideal: L('Жёлтый, как солнце!', 'Yellow, like the sun!', 'الأصفر، مثل الشمس!') },
      ],
    }),
    colourNode('yellow', L('Жёлтый? Отлично, как старые дома в центре! Ой, смотри: бабушка на скамейке хочет посмотреть рисунок. Предложи ей — на «вы».', 'Yellow? Great, like the old houses in the centre! Oh, look: the old lady on the bench wants to see the drawing. Offer her a look, with вы.', 'الأصفر؟ ممتاز، مثل البيوت القديمة في الوسط! أوه، انظر: السيدة المسنّة على المقعد تريد أن ترى الرسم. اعرض عليها ذلك، بصيغة вы.')),
    colourNode('pink', L('Розовый? Красиво, пусть будет розовый дом! Ой, смотри: бабушка на скамейке хочет посмотреть рисунок. Предложи ей — на «вы».', 'Pink? Lovely, let it be a pink house! Oh, look: the old lady on the bench wants to see the drawing. Offer her a look, with вы.', 'الوردي؟ جميل، ليكن بيتًا ورديًا! أوه، انظر: السيدة المسنّة على المقعد تريد أن ترى الرسم. اعرض عليها ذلك، بصيغة вы.')),
    node({
      id: 'bench',
      emotion: 'happy',
      say: [say(L('Молодец, {name}! Бабушке очень понравился рисунок. А тебе нравятся московские дворы?', 'Well done, {name}! The old lady loved the drawing. And do you like Moscow’s courtyards?', 'أحسنت يا {name}! أعجب الرسم السيدة المسنّة كثيرًا. وأنت، هل تعجبك أفنية موسكو؟'))],
      suggestions: [S('Да, очень нравятся!', 'Yes, I like them a lot!', 'نعم، تعجبني كثيرًا!'), S('Да! Здесь тихо и красиво.', 'Yes! It’s quiet and beautiful here.', 'نعم! المكان هنا هادئ وجميل.')],
      intents: [{ id: 'opinion', any: ['нравятся', 'нравится', 'да', 'очень', 'красив', 'тихо', 'люблю', 'класс', 'здорово'], next: 'end', ideal: L('Да, очень нравятся!', 'Yes, I like them a lot!', 'نعم، تعجبني كثيرًا!') }, butNo(['нет', 'не очень', 'не нрав'], L('Нет? А мне очень! Здесь так тихо.', 'No? I like them a lot! It’s so quiet here.', 'لا؟ أما أنا فتعجبني كثيرًا! المكان هنا هادئ جدًا.'))],
    }),
    node({
      id: 'end',
      end: true,
      emotion: 'happy',
      say: [say(L('Я тоже их люблю. Спасибо за прогулку, {name}! Этот рисунок — тебе.', 'I love them too. Thanks for the walk, {name}! This drawing is for you.', 'وأنا أيضًا أحبها. شكرًا على النزهة يا {name}! هذا الرسم لك.'))],
      intents: [],
    }),
  ]),
};

// ---------- the hockey match with Misha ----------
export const HANG_MISHA: Scenario = {
  id: 'hang_misha_khokkey',
  locationId: 'mos_arena',
  characterId: 'misha',
  level: 'A1',
  title: { en: 'Hockey with Misha', ar: 'الهوكي مع ميشا' },
  setup: {
    en: 'Saturday: Misha’s team plays at home. Say yes, choose something hot to drink (the rink is cold), shout 「Шайбу! Шайбу!」 with the stands, cheer the goal and say how you liked it.',
    ar: 'السبت: فريق ميشا يلعب على أرضه: الموافقة، ثم اختيار مشروب ساخن (الملعب بارد)، ثم الهتاف «Шайбу! Шайбу!» مع المدرّجات، والتشجيع عند الهدف، ثم رأيك في المباراة.',
  },
  minutes: 4,
  steps: [
    { id: 'join', text: { en: 'Say yes to the match', ar: 'الموافقة على المباراة' } },
    { id: 'cheer', text: { en: 'Cheer the goal', ar: 'التشجيع عند الهدف' } },
    { id: 'chat', text: { en: 'Say how you liked the match', ar: 'رأيك في المباراة' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'excited',
      say: [say(L('Привет, {name}! Сегодня суббота, сегодня хоккей! Пойдём на матч?', 'Hi, {name}! It’s Saturday, it’s hockey day! Shall we go to the match?', 'مرحبًا يا {name}! اليوم السبت، اليوم هوكي! هل نذهب إلى المباراة؟'))],
      suggestions: [S('Да, пойдём!', 'Yes, let’s go!', 'نعم، هيا بنا!'), S('Конечно! Во сколько матч?', 'Of course! What time is the match?', 'طبعًا! في أي ساعة المباراة؟')],
      intents: [{ id: 'join', any: [...YES, 'во сколько', 'когда', 'матч'], next: 'drink', step: 'join', ideal: L('Да, пойдём!', 'Yes, let’s go!', 'نعم، هيا بنا!') }, butNo(NO, L('Нет? Давай, будет весело!', 'No? Come on, it’ll be fun!', 'لا؟ هيا، سيكون الأمر ممتعًا!'))],
    }),
    node({
      id: 'drink',
      say: [say(L('В семь. На арене холодно! Тебе чай или горячий шоколад?', 'At seven. It’s cold at the arena! Tea or hot chocolate for you?', 'في السابعة. الجو بارد في الملعب! شاي أم شوكولاتة ساخنة؟'))],
      suggestions: [S('Чай, пожалуйста.', 'Tea, please.', 'شايًا من فضلك.'), S('Горячий шоколад!', 'Hot chocolate!', 'شوكولاتة ساخنة!')],
      intents: [{ id: 'drink', any: ['чай', 'шоколад', 'горяч', 'кофе', 'мне', 'пожалуйста', 'давай'], next: 'chant' }],
    }),
    node({
      id: 'chant',
      emotion: 'excited',
      say: [say(L('Слышишь? Все кричат: «Шайбу! Шайбу!» Давай с ними!', 'Hear that? Everyone’s shouting 「Шайбу! Шайбу!」 (the puck: score!). Come on, join in!', 'أتسمع؟ الجميع يصرخون: «Шайбу! Шайбу!» (القرص: سجّلوا!). هيا، اهتف معهم!'))],
      suggestions: [S('Шайбу! Шайбу!', 'The puck! The puck!', 'القرص! القرص!'), S('Давай, давай!', 'Come on, come on!', 'هيا، هيا!')],
      intents: [{ id: 'chant', any: ['шайбу', 'давай', 'вперед', 'ура', 'шайба'], next: 'goal' }, { id: 'heard', any: ['да', 'нет', 'слышу', 'хорошо', 'конечно'], stay: true, reply: L('Давай вместе: «Шайбу!»', 'Let’s do it together: 「Шайбу!」', 'هيا معًا: «Шайбу!»') }],
    }),
    node({
      id: 'goal',
      emotion: 'excited',
      say: [say(L('Гол! Гол! Мы забили!', 'Goal! Goal! We scored!', 'هدف! هدف! سجّلنا!'))],
      suggestions: [S('Ура! Вот это гол!', 'Hooray! What a goal!', 'مرحى! يا له من هدف!'), S('Молодцы! Отличный гол!', 'Well done, guys! A great goal!', 'أحسنتم! هدف رائع!')],
      intents: [{ id: 'cheer', any: ['ура', 'гол', 'молодцы', 'отличн', 'класс', 'супер', 'вот это', 'здорово', 'круто', 'да', 'есть'], next: 'win', step: 'cheer', ideal: L('Ура! Вот это гол!', 'Hooray! What a goal!', 'مرحى! يا له من هدف!') }],
    }),
    node({
      id: 'win',
      emotion: 'happy',
      say: [say(L('Мы выиграли! Три — два! Тебе понравилось?', 'We won! Three–two! Did you like it?', 'فزنا! ثلاثة مقابل اثنين! هل أعجبتك؟'))],
      suggestions: [S('Да, очень понравилось!', 'Yes, I liked it a lot!', 'نعم، أعجبتني كثيرًا!'), S('Очень! Хочу ещё.', 'Very much! I want more.', 'كثيرًا! أريد المزيد.')],
      intents: [{ id: 'opinion', any: ['понравилось', 'нравится', 'да', 'очень', 'хочу еще', 'еще', 'супер', 'класс', 'здорово', 'круто', 'отлично'], next: 'end', step: 'chat', ideal: L('Да, очень понравилось!', 'Yes, I liked it a lot!', 'نعم، أعجبتني كثيرًا!') }, butNo(['нет', 'не очень', 'не понрав'], L('Нет? Но мы же выиграли!', 'No? But we won!', 'لا؟ لكننا فزنا!'))],
    }),
    node({
      id: 'end',
      end: true,
      emotion: 'happy',
      say: [say(L('Теперь ты умеешь болеть! В следующую субботу — опять на хоккей, {name}!', 'Now you know how to cheer! Next Saturday, hockey again, {name}!', 'الآن تعرف كيف تشجّع! السبت القادم، إلى الهوكي مرة أخرى يا {name}!'))],
      intents: [],
    }),
  ]),
};

// ---------- tea and chak-chak with Leila ----------
const tasteNode = (id: string, line: ReturnType<typeof L>) =>
  node({
    id,
    emotion: 'happy',
    say: [say(line)],
    suggestions: [S('Очень вкусно!', 'Very tasty!', 'لذيذ جدًا!'), S('Как вкусно! Это мёд?', 'How tasty! Is that honey?', 'ما ألذّه! هل هذا عسل؟')],
    intents: [{ id: 'taste', any: ['вкусн', 'сладк', 'нравится', 'мед$', 'медом', 'класс', 'обожаю', 'супер', 'объедение'], next: 'thanks', step: 'taste', ideal: L('Очень вкусно!', 'Very tasty!', 'لذيذ جدًا!') }, { id: 'well', any: ['да', 'нет', 'хорошо', 'конечно', 'спасибо', 'давай'], stay: true, reply: L('Попробуй! Он с мёдом.', 'Try it! It’s made with honey.', 'تذوّقه! إنه بالعسل.') }],
  });

export const HANG_LEILA: Scenario = {
  id: 'hang_leila_chakchak',
  locationId: 'mos_klub',
  characterId: 'leila',
  level: 'A1',
  title: { en: 'Chak-chak with Leila', ar: '«تشاك تشاك» مع ليلى' },
  setup: {
    en: 'Leila’s mum has sent chak-chak from Kazan. Come for tea: ask what it is, say how you take your tea, try it, and swap thank-yous: Tatar for Arabic.',
    ar: 'أرسلت أم ليلى «تشاك تشاك» من قازان، وهذه دعوة لشرب الشاي: سؤال عن «تشاك تشاك»، ثم طريقتك في شرب الشاي، ثم التذوّق، ثم تبادل كلمة الشكر: التترية مقابل العربية.',
  },
  minutes: 4,
  steps: [
    { id: 'join', text: { en: 'Say yes to tea', ar: 'الموافقة على الشاي' } },
    { id: 'taste', text: { en: 'Try the chak-chak and say how it is', ar: 'تجربة «تشاك تشاك» ورأيك في طعمه' } },
    { id: 'thanks', text: { en: 'Say thank you in Arabic', ar: 'الشكر بالعربية' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Привет, {name}! Мама прислала из Казани чак-чак. Приходи на чай!', 'Hi, {name}! My mum sent chak-chak from Kazan. Come over for tea!', 'مرحبًا يا {name}! أرسلت أمي «تشاك تشاك» من قازان. تعال لشرب الشاي!'))],
      suggestions: [S('Спасибо, с удовольствием!', 'Thanks, I’d love to!', 'شكرًا، بكل سرور!'), S('Чак-чак? А что это?', 'Chak-chak? What’s that?', '«تشاك تشاك»؟ وما هذا؟')],
      intents: [{ id: 'join', any: [...YES, 'спасибо', 'приду', 'что это', 'что такое', 'чак'], next: 'what', step: 'join', ideal: L('Спасибо, с удовольствием!', 'Thanks, I’d love to!', 'شكرًا، بكل سرور!') }, { ...butNo(NO, L('Нет? Ну хотя бы одну чашку!', 'No? At least one cup!', 'لا؟ كوبًا واحدًا على الأقل!')), boost: 5 }],
    }),
    node({
      id: 'what',
      say: [say(L('Чак-чак — это татарская сладость: тесто и мёд. А тебе чай с сахаром или без?', 'Chak-chak is a Tatar sweet: dough and honey. And your tea, with sugar or without?', '«تشاك تشاك» حلوى تترية: عجين وعسل. وشايك، بالسكر أم بدونه؟'))],
      suggestions: [S('Без сахара, пожалуйста.', 'Without sugar, please.', 'بدون سكر من فضلك.'), S('С сахаром, пожалуйста.', 'With sugar, please.', 'بالسكر من فضلك.')],
      intents: [
        // 「без」 first: 「без сахара」 has 「сахар」 in it
        { id: 'plain', any: ['без сахара', 'без'], next: 'tea_plain', boost: 5 },
        { id: 'sweet', any: ['с сахаром', 'сахар'], none: ['без'], next: 'tea_sweet', ideal: L('С сахаром, пожалуйста.', 'With sugar, please.', 'بالسكر من فضلك.') },
      ],
    }),
    tasteNode('tea_plain', L('Правильно! Чак-чак и так очень сладкий. Попробуй!', 'Quite right! Chak-chak is very sweet as it is. Try it!', 'صحيح! «تشاك تشاك» حلو جدًا أصلًا. تذوّقه!')),
    tasteNode('tea_sweet', L('С сахаром? Ну ты сладкоежка! Попробуй чак-чак.', 'With sugar? You do have a sweet tooth! Try the chak-chak.', 'بالسكر؟ أنت تحب الحلويات حقًا! تذوّق «تشاك تشاك».')),
    node({
      id: 'thanks',
      emotion: 'happy',
      say: [say(L('Я рада! По-татарски «спасибо» — «рахмат». А как по-арабски?', 'I’m glad! In Tatar, thank you is 「рахмат」. And in Arabic?', 'يسعدني ذلك! بالتترية «شكرًا» هي «рахмат». وبالعربية؟'))],
      suggestions: [S('По-арабски — «шукран».', 'In Arabic it’s 「shukran」.', 'بالعربية: «شكرًا».'), S('Рахмат, Лейла! А по-арабски — «шукран».', 'Rakhmat, Leila! And in Arabic it’s 「shukran」.', 'رحمات يا ليلى! وبالعربية: «شكرًا».')],
      intents: [{ id: 'thanks', any: ['шукран', 'арабски'], next: 'end', step: 'thanks', ideal: L('По-арабски — «шукран».', 'In Arabic it’s 「shukran」.', 'بالعربية: «شكرًا».') }],
    }),
    node({
      id: 'end',
      end: true,
      emotion: 'happy',
      say: [say(L('Шукран и рахмат, {name}! Приходи ещё на чай.', 'Shukran and rakhmat, {name}! Come for tea again.', 'شكرًا و«рахмат» يا {name}! تعال لشرب الشاي مرة أخرى.'))],
      intents: [],
    }),
  ]),
};

export const RU_HANGOUTS: Scenario[] = [HANG_ANYA, HANG_MISHA, HANG_LEILA];
