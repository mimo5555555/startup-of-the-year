// Moscow's story, Chapters 1-3 (Russian step 2): arriving in the flat off the boulevard, getting to know the district (and, Russian step
// 5, a first shift at Dasha's coffee shop «Зерно»), and Thursday's conversation club; Chapters 4-6 (Russian step 4): good friends (their
// chats, a present, the apteka, the hang-outs), an evening out at the café-bar «Огонёк», and the registration at the MFC; Chapters 7-8
// (Russian step 7): the party on the boulevard, then a newcomer who asks the way and the dinner that ends the story. The beats (Russian lines, every word in the Russian dictionary), two dreams, titles, culture cards,
// daily goals, tags. Russian marks gender on adjectives and the past tense, so nothing said to or by the player guesses it: 「Молодец」,
// never 「рад / рада」 from the player, and no past tense about the player (the titles are Золотое сердце, Тамада, Как дома: no москвич /
// москвичка).
// The pace is free (`storyPace`): a chapter can follow the last one on the same day, the whole street is open from the first day, and the
// story's own goals are people and places anybody reaches by tapping suggestions. What needs a word saved, a line of one's own, stars or
// hearts is a bonus goal: it pays by itself and the story never waits for it (content/test/story-day.test.ts plays all eight chapters so).
import type { Beat, BeatLine, ChapterDef, ChapterOpen, CultureCard, DailyTemplate, DreamDef, DreamStep, PartyDef, TitleDef } from '@lw/game';

const o = (kind: ChapterOpen['kind'], id: string): ChapterOpen => ({ kind, id });
/** the closing of the last chapter (8): the end of the story, then Free Walk */
export const RU_EPILOGUE = 'b_rc8_close';

const obj = (id: string, pred: ChapterDef['objectives'][number]['pred'], en: string, ar: string, more: Partial<ChapterDef['objectives'][number]> = {}) => ({ id, pred, text: { en, ar }, ...more });

export const RU_CHAPTERS: ChapterDef[] = [
  {
    n: 1,
    title: { ja: 'Привет, Москва', en: 'Hello, Moscow', ar: 'مرحبًا يا موسكو' },
    minDays: 1,
    reward: 300000,
    rewardTitle: 't_privet_moskva',
    rewardCulture: ['cc_tapochki'],
    // the whole boulevard is open from the first day: only the MFC asks for papers first (Chapter 6)
    opens: [
      ...['mos_kvartira', 'mos_kofeinya', 'mos_bulochnaya', 'mos_stolovaya', 'mos_metro', 'mos_dvor', 'mos_tsvety', 'mos_klub', 'mos_apteka', 'mos_kafebar', 'mos_odezhda', 'mos_pochta', 'mos_morozhenoe'].map((id) => o('place', id)),
      ...['kofeinya', 'bulochnaya', 'stolovaya', 'metro', 'tsvety', 'apteka', 'kafebar', 'odezhda', 'pochta', 'morozhenoe'].map((id) => o('shop', id)),
      o('feature', 'prepare'),
      o('feature', 'culture'),
    ],
    beats: { open: 'b_rc1_open', close: 'b_rc1_close' },
    objectives: [
      obj('rc1_1', { k: 'scenario', id: 'mos_anya', complete: true }, 'Meet Anya, your flatmate', 'التعرّف على آنيا، شريكتك في السكن', { pin: { friend: 'anya' } }),
      obj('rc1_2', { k: 'scenario', id: 'mos_kofeinya', complete: true }, 'Have a coffee at «Zerno»', 'قهوة في مقهى «زيرنو»', { pin: { place: 'mos_kofeinya' }, hint: { en: 'Dasha will ask what you’d like. A cappuccino and syrniki?', ar: 'ستسألك داشا عن طلبك. كابتشينو و«سيرنيكي»؟' } }),
      obj('rc1_5', { k: 'scenario', id: 'mos_bulochnaya', complete: true }, 'Buy bread for the flat at Galina Petrovna’s bulochnaya', 'شراء خبز للشقة من مخبز غالينا بتروفنا', { pin: { place: 'mos_bulochnaya' }, hint: { en: 'Anya likes it fresh: Батон, пожалуйста.', ar: 'الخبز الطازج هو المفضّل عند آنيا: Батон, пожалуйста.' } }),
      obj('rc1_3', { k: 'words_saved', n: 5 }, 'Save 5 words to your notebook', 'حفظ 5 كلمات في دفترك', { bonus: 50000, hint: { en: 'Tap a word in any Russian line, then save it.', ar: 'ضغطة على كلمة في أي جملة روسية، ثم حفظها.' } }),
      obj('rc1_4', { k: 'say_new', n: 3 }, 'Say 3 different new words yourself in conversations', 'نطق 3 كلمات جديدة مختلفة بنفسك في المحادثات', { bonus: 50000, hint: { en: 'Type or say a word yourself instead of tapping a suggestion.', ar: 'كتابة كلمة أو نطقها بنفسك، بدل الضغط على اقتراح.' } }),
    ],
  },
  {
    n: 2,
    title: { ja: 'Мой район', en: 'My district', ar: 'حيّي' },
    minDays: 1,
    reward: 300000,
    rewardTitle: 't_moy_rayon',
    rewardCulture: ['cc_stolovaya'],
    opens: [
      o('feature', 'friends'),
      // Russian step 5: Dasha's coffee shop hires
      o('job', 'job_mos_kofeinya'),
      o('interaction', 'dasha_shift'),
    ],
    beats: { open: 'b_rc2_open', close: 'b_rc2_close' },
    objectives: [
      obj('rc2_1', { k: 'scenario', id: 'mos_misha', complete: true }, 'Meet Misha, your neighbour on the fifth floor', 'التعرّف على ميشا، جارك في الطابق الخامس', { pin: { friend: 'misha' }, hint: { en: 'Misha is out in the courtyard.', ar: 'ميشا في الفناء.' } }),
      obj('rc2_2', { k: 'scenario', id: 'mos_stolovaya', complete: true }, 'Have lunch at the stolovaya: the first course, the second and kompot', 'الغداء في «الستولوفايا»: الطبق الأول والثاني و«الكومبوت»', { pin: { place: 'mos_stolovaya' } }),
      obj('rc2_3', { k: 'scenario', id: 'mos_metro', complete: true }, 'Get a Troika card for the Metro', 'الحصول على بطاقة «ترويكا» للمترو', { pin: { place: 'mos_metro' } }),
      obj('rc2_4', { k: 'purchases', n: 4 }, 'Buy 4 things by talking in Russian', 'شراء 4 أشياء بالحديث بالروسية'),
      obj('rc2_5', { k: 'shift', job: 'job_mos_kofeinya', n: 1, minAcc: 0.6 }, 'Work your first shift at the coffee shop (all 5 guests)', 'أول وردية في المقهى (الضيوف الخمسة جميعهم)', {
        hint: { en: 'Dasha’s coffee shop «Зерно» is full of guests. Talk to Dasha there.', ar: 'مقهى داشا «زيرنو» مليء بالضيوف، وداشا هناك بانتظار حديث.' },
        pin: { place: 'mos_kofeinya' },
      }),
    ],
  },
  {
    n: 3,
    title: { ja: 'Разговорный клуб', en: 'The conversation club', ar: 'نادي المحادثة' },
    minDays: 1,
    reward: 400000,
    rewardTitle: 't_razgovorchivy',
    rewardCulture: ['cc_tsvety'],
    opens: [o('feature', 'gift'), o('interaction', 'anya_gift'), o('interaction', 'misha_gift'), o('interaction', 'leila_gift')],
    beats: { open: 'b_rc3_open', close: 'b_rc3_close' },
    objectives: [
      obj('rc3_1', { k: 'scenario', id: 'mos_leila', complete: true }, 'Meet Leila at the conversation club', 'لقاء ليلى في نادي المحادثة', { pin: { friend: 'leila' } }),
      obj('rc3_2', { k: 'scenario', id: 'mos_tsvety', complete: true }, 'Buy flowers at Rustam’s kiosk (an odd number!)', 'شراء زهور من كشك رستم (بعدد فردي!)', { pin: { place: 'mos_tsvety' } }),
      obj('rc3_5', { k: 'scenario', id: 'smalltalk_anya', complete: true }, 'Have a chat with Anya', 'دردشة مع آنيا', {
        hint: { en: 'Say hello, answer her question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤالها، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'anya' },
      }),
      obj('rc3_4', { k: 'culture', n: 5 }, 'Collect 5 Moscow culture cards', 'جمع 5 بطاقات ثقافية عن موسكو'),
    ],
  },
  {
    n: 4,
    title: { ja: 'Хорошие друзья', en: 'Good friends', ar: 'أصدقاء طيّبون' },
    minDays: 1,
    reward: 400000,
    rewardTitle: 't_zolotoe_serdtse',
    opens: [o('interaction', 'anya_hang'), o('interaction', 'misha_hang'), o('interaction', 'leila_hang')],
    beats: { open: 'b_rc4_open', close: 'b_rc4_close' },
    objectives: [
      obj('rc4_3', { k: 'scenario', id: 'mos_apteka', complete: true }, 'Get something for your cold at the apteka', 'شراء دواء لنزلة البرد من الصيدلية', {
        hint: { en: 'Say what is wrong: У меня болит горло.', ar: 'ما بك: У меня болит горло.' },
        pin: { place: 'mos_apteka' },
      }),
      obj('rc4_1', { k: 'scenario', id: 'smalltalk_misha', complete: true }, 'Have a chat with Misha', 'دردشة مع ميشا', {
        hint: { en: 'Say hello, answer his question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤاله، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'misha' },
      }),
      obj('rc4_5', { k: 'scenario', id: 'smalltalk_leila', complete: true }, 'Have a chat with Leila', 'دردشة مع ليلى', {
        hint: { en: 'Say hello, answer her question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤالها، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'leila' },
      }),
      obj('rc4_2', { k: 'gift', n: 1 }, 'Give a friend a present', 'تقديم هدية لصديق', {
        hint: { en: 'Buy something they like (a cherry pirozhok for Anya?), then: У меня для тебя …!', ar: 'شراء شيء يحبه الصديق (فطيرة بالكرز لآنيا؟)، ثم: У меня для тебя …!' },
        pin: { friend: 'anya' },
      }),
      obj('rc4_4', { k: 'hearts_count', atLeast: 3, n: 1 }, 'Become close friends with someone (3 hearts)', 'صداقة قريبة مع أحدهم (3 قلوب)', {
        bonus: 100000,
        hint: { en: 'Chat with the same friend on different days, and give a present they like.', ar: 'دردشة مع الصديق نفسه في أيام مختلفة، وهدية يحبها.' },
      }),
    ],
  },
  {
    n: 5,
    title: { ja: 'Вечер с друзьями', en: 'An evening with friends', ar: 'أمسية مع الأصدقاء' },
    minDays: 1,
    reward: 500000,
    rewardTitle: 't_tamada',
    opens: [],
    beats: { open: 'b_rc5_open', close: 'b_rc5_close' },
    objectives: [
      obj('rc5_5', { k: 'gift', friend: 'leila', n: 1 }, 'Bring Leila a little present for tonight', 'هدية صغيرة لليلى قبل سهرة الليلة', {
        hint: { en: 'Roses from Rustam’s kiosk are her favourite: У меня для тебя роза!', ar: 'الورود من كشك رستم هي المفضّلة عندها: У меня для тебя роза!' },
        pin: { friend: 'leila' },
      }),
      obj('rc5_6', { k: 'shift', job: 'job_mos_kofeinya', n: 2, minAcc: 0.6 }, 'Work another shift at the coffee shop', 'وردية أخرى في المقهى', {
        hint: { en: 'It pays for the evening. Dasha is at «Zerno».', ar: 'أجرها يكفي لسهرة الليلة، وداشا في «زيرنو».' },
        pin: { place: 'mos_kofeinya' },
      }),
      obj('rc5_2', { k: 'scenario', id: 'mos_kafebar', complete: true }, 'An evening at «Ogonyok»: order, raise a toast, pay', 'أمسية في «أوغونيوك»: طلب، ثم نخب، ثم الدفع', {
        hint: { en: 'A toast starts with За …!: За дружбу! At the end: Счёт, пожалуйста.', ar: 'النخب يبدأ بـ За …!: За дружбу! وفي النهاية: Счёт, пожалуйста.' },
        pin: { place: 'mos_kafebar' },
      }),
      obj('rc5_1', { k: 'hangout', n: 1 }, 'Hang out with a friend', 'وقت مع صديق', {
        bonus: 100000,
        hint: { en: 'A friend at 3 hearts has time: the courtyards with Anya, hockey with Misha, chak-chak with Leila.', ar: 'الصديق ذو القلوب الثلاثة لديه وقت: الأفنية مع آنيا، أو الهوكي مع ميشا، أو «تشاك تشاك» مع ليلى.' },
      }),
      obj('rc5_3', { k: 'culture_said', n: 3 }, 'Say 3 Moscow phrases from your culture cards', '3 عبارات موسكوفية من بطاقاتك الثقافية', { bonus: 50000 }),
      obj('rc5_4', { k: 'stars', atLeast: 2, n: 6 }, 'Get 2 stars in 6 different conversations', 'نجمتان في 6 محادثات مختلفة', { bonus: 100000 }),
    ],
  },
  {
    n: 6,
    title: { ja: 'Мой дом — Москва', en: 'Moscow is my home', ar: 'موسكو بيتي' },
    minDays: 1,
    reward: 600000,
    rewardTitle: 't_kak_doma',
    opens: [o('place', 'mos_mfc'), o('interaction', 'svetlana_desk')],
    beats: { open: 'b_rc6_open', close: 'b_rc6_close' },
    objectives: [
      obj('rc6_1', { k: 'scenario', id: 'mos_mfc', complete: true }, 'Get your registration at the MFC', 'الحصول على تسجيلك في مركز الخدمات', {
        hint: { en: 'Svetlana wants your passport, your migration card and your address: Мне нужна регистрация.', ar: 'سفيتلانا تطلب جواز سفرك وبطاقة الهجرة وعنوانك: Мне нужна регистрация.' },
        pin: { place: 'mos_mfc' },
      }),
      obj('rc6_5', { k: 'gift', friend: 'misha', n: 1 }, 'Thank Misha with a present', 'هدية شكر لميشا', {
        hint: { en: 'A cabbage pirozhok or a gingerbread from Galina Petrovna? Then: У меня для тебя …!', ar: 'فطيرة بالملفوف أو كعكة بالعسل من عند غالينا بتروفنا؟ ثم: У меня для тебя …!' },
        pin: { friend: 'misha' },
      }),
      obj('rc6_6', { k: 'purchases', n: 12 }, 'Shop for your housewarming party: 12 purchases in Russian in all', 'التسوّق لحفلة البيت: 12 عملية شراء بالروسية في المجموع', {
        hint: { en: 'Everything you have bought by talking counts, from your first coffee on.', ar: 'يُحتسب كل ما اشتريته بالحديث منذ قهوتك الأولى.' },
      }),
      obj('rc6_2', { k: 'hearts_count', atLeast: 4, n: 1 }, 'Become best friends with someone (4 hearts)', 'صداقة متينة مع أحدهم (4 قلوب)', { bonus: 150000 }),
      obj('rc6_3', { k: 'hangout', n: 3 }, 'Hang out 3 times with your friends', 'وقت مع الأصدقاء 3 مرات', { bonus: 150000 }),
      obj('rc6_4', { k: 'words_known', n: 40 }, 'Know 40 words (reviewed at least once)', 'معرفة 40 كلمة (مراجعة مرة على الأقل)', {
        bonus: 150000,
        hint: { en: 'Review the words in your notebook.', ar: 'مراجعة الكلمات في دفترك.' },
      }),
    ],
  },
  // Russian step 7: the party on the boulevard, then the dinner that ends the story
  {
    n: 7,
    title: { ja: 'Праздник на бульваре', en: 'A party on the boulevard', ar: 'حفلة في الجادّة' },
    minDays: 1,
    reward: 700000,
    rewardTitle: 't_tantsuyut_vse',
    opens: [o('interaction', 'misha_prazdnik'), o('interaction', 'leila_prazdnik')],
    beats: { open: 'b_rc7_open', close: 'b_rc7_close' },
    objectives: [
      obj('rc7_1', { k: 'scenario', id: 'mos_priglashenie', complete: true }, 'Invite Misha to the party', 'دعوة ميشا إلى الحفلة', {
        hint: { en: 'The poster says: Saturday, seven o’clock, the boulevard. Then: Придёшь на праздник?', ar: 'على الملصق: السبت، السابعة، الجادّة. ثم: Придёшь на праздник?' },
        pin: { friend: 'misha' },
      }),
      obj('rc7_2', { k: 'own', category: 'clothing' }, 'Find something to wear at «Вешалка»', 'شراء شيء للّبس من «Вешалка»', {
        hint: { en: 'Vika’s shop, at the east end of the boulevard: Я ищу футболку. A cap or a scarf will do too.', ar: 'متجر فيكا، في آخر الجادّة شرقًا: Я ищу футболку. وتكفي أيضًا قبعة أو وشاح.' },
        pin: { place: 'mos_odezhda' },
      }),
      obj('rc7_3', { k: 'purchases', n: 16 }, 'Shop for the party: 16 purchases in Russian in all', 'التسوّق للحفلة: 16 عملية شراء بالروسية في المجموع', {
        hint: { en: 'Everything you have bought by talking counts, from your first coffee on.', ar: 'يُحتسب كل ما اشتريته بالحديث منذ قهوتك الأولى.' },
      }),
      obj('rc7_4', { k: 'scenario', id: 'mos_prazdnik', complete: true }, 'Enjoy the party with Leila', 'الاستمتاع بالحفلة مع ليلى', {
        hint: { en: 'She is on the boulevard, under the lights. At the end: За дружбу!', ar: 'ليلى في الجادّة تحت الأضواء. وفي النهاية: За дружбу!' },
        pin: { friend: 'leila' },
      }),
      obj('rc7_5', { k: 'culture_said', n: 5 }, 'Say 5 Moscow phrases from your culture cards', '5 عبارات موسكوفية من بطاقاتك الثقافية', { bonus: 100000 }),
      obj('rc7_6', { k: 'hearts_count', atLeast: 3, n: 2 }, 'Become close friends with two people (3 hearts each)', 'صداقة قريبة مع شخصين (3 قلوب لكل منهما)', { bonus: 150000 }),
      obj('rc7_7', { k: 'hangout', n: 4 }, 'Hang out 4 times with your friends', 'وقت مع الأصدقاء 4 مرات', { bonus: 150000 }),
    ],
  },
  {
    n: 8,
    title: { ja: 'Наш район', en: 'Our neighbourhood', ar: 'حيّنا' },
    minDays: 1,
    reward: 800000,
    rewardTitle: 't_legenda_dvora',
    opens: [o('place', 'mos_prud'), o('interaction', 'arman_doroga'), o('interaction', 'kostya_stolik')],
    beats: { open: 'b_rc8_open', close: RU_EPILOGUE },
    objectives: [
      obj('rc8_1', { k: 'scenario', id: 'mos_pochta', complete: true }, 'Send your family something from the post office', 'إرسال شيء إلى عائلتك من مكتب البريد', {
        hint: { en: 'A postcard is enough: Я хочу отправить открытку. The post office is next to «Вешалка».', ar: 'تكفي بطاقة بريدية: Я хочу отправить открытку. مكتب البريد بجانب «Вешалка».' },
        pin: { place: 'mos_pochta' },
      }),
      obj('rc8_2', { k: 'scenario', id: 'mos_doroga', complete: true }, 'Show the newcomer by the pond the way', 'وصف الطريق للوافد الجديد عند البركة', {
        hint: { en: 'The post office: Прямо, потом слева.', ar: 'مكتب البريد: Прямо, потом слева.' },
        pin: { place: 'mos_prud' },
      }),
      obj('rc8_3', { k: 'scenario', id: 'mos_stolik', complete: true }, 'Book a table for five at «Огонёк»', 'حجز طاولة لخمسة أشخاص في «Огонёк»', {
        hint: { en: 'Я хочу забронировать столик. Kostya will ask how many, which day and what time.', ar: 'Я хочу забронировать столик. سيسأل كوستيا عن العدد واليوم والساعة.' },
        pin: { place: 'mos_kafebar' },
      }),
      obj('rc8_4', { k: 'words_known', n: 80 }, 'Know 80 words (reviewed at least once)', 'معرفة 80 كلمة (مراجعة مرة على الأقل)', {
        bonus: 200000,
        hint: { en: 'Review the words in your notebook.', ar: 'مراجعة الكلمات في دفترك.' },
      }),
      obj('rc8_5', { k: 'stars', atLeast: 2, n: 10 }, 'Get 2 stars in 10 different conversations', 'نجمتان في 10 محادثات مختلفة', { bonus: 200000 }),
      obj('rc8_6', { k: 'hearts_count', atLeast: 4, n: 2 }, 'Become best friends with two people (4 hearts each)', 'صداقة متينة مع شخصين (4 قلوب لكل منهما)', { bonus: 200000 }),
    ],
  },
];

/** The street party of Chapter 7, on the boulevard: Leila is the host, Misha plays the music, Anya has baked a sharlotka; it is back every Saturday. */
export const RU_PARTY: PartyDef = {
  chapter: 7,
  scenario: 'mos_prazdnik',
  host: 'leila',
  guests: ['misha', 'anya'],
  beat: 'b_rc7_close',
  fireworks: true,
  returns: 'saturdays',
  starts: { en: 'It’s Saturday evening: the party on the boulevard has begun!', ar: 'مساء السبت: بدأت الحفلة في الجادّة!' },
  back: { en: 'It’s Saturday: there’s a party on the boulevard!', ar: 'اليوم السبت: حفلة في الجادّة!' },
};

const B = (who: string, ru: string, en: string, ar: string): BeatLine => ({ who, line: { ja: ru, en, ar } });
const beat = (id: string, place: string, lines: BeatLine[], more: Partial<Beat> = {}): Beat => ({ id, place, lines, ...more });

const BEATS: Beat[] = [
  beat('b_rc1_open', 'mos_kofeinya', [
    B('dasha', 'Здравствуйте! Вы живёте с Аней, правда? Добро пожаловать!', 'Hello! You live with Anya, right? Welcome!', 'مرحبًا! أنت تسكن مع آنيا، صحيح؟ أهلًا وسهلًا!'),
    B('dasha', 'Аня сейчас дома, это рядом.', 'Anya is at home now, it’s close by.', 'آنيا في البيت الآن، إنه قريب.'),
    B('dasha', 'А завтра — кофе здесь, в «Зерне»!', 'And tomorrow, coffee here, at «Zerno»!', 'وغدًا، القهوة هنا، في «زيرنو»!'),
  ]),
  beat(
    'b_rc1_close',
    'mos_kvartira',
    [
      B('anya', 'Молодец, {name}! Ты уже немного говоришь по-русски.', 'Well done, {name}! You already speak a little Russian.', 'أحسنت يا {name}! أنت تتكلّم قليلًا من الروسية بالفعل.'),
      B('anya', 'Какая у тебя мечта здесь, в Москве?', 'What is your dream here in Moscow?', 'ما هو حلمك هنا في موسكو؟'),
    ],
    { ask: 'dream' },
  ),
  beat('b_rc2_open', 'mos_dvor', [
    B('anya', 'Миша живёт на пятом этаже. Он очень любит хоккей!', 'Misha lives on the fifth floor. He loves ice hockey!', 'ميشا يسكن في الطابق الخامس. يحب هوكي الجليد كثيرًا!'),
    B('anya', 'А самый вкусный борщ — в столовой у Нины Ивановны.', 'And the tastiest borscht is at Nina Ivanovna’s stolovaya.', 'وأشهى «بورش» في مطعم نينا إيفانوفنا.'),
  ]),
  beat('b_rc2_close', 'mos_kvartira', [B('anya', 'Здорово, {name}! Теперь ты знаешь наш район.', 'Great, {name}! Now you know our district.', 'رائع يا {name}! الآن تعرف حيّنا.')], { ask: 'diary' }),
  beat('b_rc3_open', 'mos_tsvety', [
    B('anya', 'В четверг — разговорный клуб. А по дороге купим цветы у Рустама!', 'On Thursday, the conversation club. And on the way we’ll buy flowers from Rustam!', 'يوم الخميس نادي المحادثة. وفي الطريق نشتري زهورًا من رستم!'),
  ]),
  beat('b_rc3_close', 'mos_kvartira', [
    B('anya', 'Какой месяц, {name}! Кофе, пирожки, борщ и метро.', 'What a month, {name}! Coffee, pirozhki, borscht and the Metro.', 'يا له من شهر يا {name}! القهوة والفطائر و«البورش» والمترو.'),
    B('anya', 'И теперь у тебя три друга в Москве.', 'And now you have three friends in Moscow.', 'والآن لديك ثلاثة أصدقاء في موسكو.'),
  ]),
  beat('b_rc4_open', 'mos_kvartira', [
    B('anya', 'Ой, {name}, ты кашляешь! Аптека совсем рядом.', 'Oh, {name}, you’re coughing! The pharmacy is very close.', 'أوه يا {name}، أنت تسعل! الصيدلية قريبة جدًا.'),
    B('anya', 'А потом — чай дома? Хочу узнать тебя получше.', 'And then, tea at home? I’d like to get to know you better.', 'وبعدها، شاي في البيت؟ أودّ أن أتعرّف عليك أكثر.'),
  ]),
  beat('b_rc4_close', 'mos_dvor', [
    B('misha', 'Привет, {name}! Теперь весь двор тебя знает.', 'Hi, {name}! Now the whole courtyard knows you.', 'مرحبًا يا {name}! الآن يعرفك الفناء كله.'),
    B('misha', 'В выходные давай что-нибудь сделаем вместе, хорошо?', 'This weekend let’s do something together, okay?', 'في عطلة نهاية الأسبوع لنفعل شيئًا معًا، اتفقنا؟'),
  ]),
  beat('b_rc5_open', 'mos_klub', [
    B('leila', 'Сегодня вечером идём в кафе-бар «Огонёк»!', 'Tonight we’re going to the café-bar «Ogonyok»!', 'الليلة نذهب إلى المقهى «أوغونيوك»!'),
    B('leila', 'У Кости самый вкусный морс. И не забудь: тост начинается с «За …!»', 'Kostya has the tastiest mors. And don’t forget: a toast starts with 「За …!」', 'لدى كوستيا أشهى «مورس». ولا تنسَ: النخب يبدأ بـ «За …!»'),
  ]),
  beat(
    'b_rc5_close',
    'mos_kvartira',
    [
      B('anya', 'Теперь ты знаешь Москву и днём, и вечером, {name}!', 'Now you know Moscow by day and by night, {name}!', 'الآن تعرف موسكو في النهار والمساء يا {name}!'),
      B('anya', 'А регистрация у тебя есть? Хозяйка квартиры уже всё подписала. Иди в МФЦ!', 'And do you have your registration? The landlady has already signed everything. Go to the MFC!', 'وهل لديك تسجيل؟ صاحبة الشقة وقّعت كل شيء بالفعل. اذهب إلى مركز الخدمات!'),
    ],
    { ask: 'diary' },
  ),
  beat('b_rc6_open', 'mos_mfc', [
    B('svetlana', 'Здравствуйте! МФЦ «Мои документы». Возьмите талон.', 'Hello! The MFC «My Documents». Take a queue ticket.', 'مرحبًا! مركز الخدمات «وثائقي». خذ رقمًا للدور.'),
    B('svetlana', 'С паспортом и миграционной картой это быстро.', 'With your passport and migration card it’s quick.', 'مع جواز سفرك وبطاقة الهجرة يتمّ الأمر بسرعة.'),
  ]),
  beat('b_rc6_close', 'mos_kvartira', [
    B('anya', 'Регистрация есть, друзья есть, и ты говоришь по-русски. Теперь Москва — твой дом, {name}!', 'You’re registered, you have friends and you speak Russian. Now Moscow is your home, {name}!', 'لديك تسجيل، ولديك أصدقاء، وتتكلّم الروسية. الآن موسكو بيتك يا {name}!'),
    B('misha', 'Будь как дома!', 'Make yourself at home!', 'اعتبر نفسك في بيتك!'),
    B('leila', 'И это только начало. До скорого!', 'And this is only the beginning. See you soon!', 'وهذه مجرد البداية. إلى اللقاء قريبًا!'),
  ]),
  beat('b_rc7_open', 'mos_kvartira', [
    B('anya', '{name}, в субботу праздник на бульваре! В семь часов, с огоньками и музыкой.', '{name}, on Saturday there’s a party on the boulevard! At seven o’clock, with lights and music.', '{name}، يوم السبت هناك حفلة في الجادّة! في السابعة، مع أضواء وموسيقى.'),
    B('anya', 'Миша ещё не знает. Скажешь ему?', 'Misha doesn’t know yet. Will you tell him?', 'ميشا لا يعرف بعد. هل تخبره أنت؟'),
    B('anya', 'И надень что-нибудь новое! У Вики в «Вешалке» столько красивого.', 'And put on something new! Vika has so many beautiful things at «Veshalka».', 'والبس شيئًا جديدًا! لدى فيكا في «فيشالكا» أشياء جميلة كثيرة.'),
  ]),
  beat('b_rc7_close', 'mos_bulvar', [
    B('misha', 'Следующая песня — для тебя, {name}!', 'The next song is for you, {name}!', 'الأغنية القادمة من أجلك يا {name}!'),
    B('leila', 'Смотрите, салют! Ура!', 'Look, fireworks! Hooray!', 'انظروا، ألعاب نارية! مرحى!'),
    B('anya', 'Какой вечер! И в следующем году — снова все вместе.', 'What an evening! And next year, all together again.', 'يا لها من أمسية! وفي العام القادم كلنا معًا من جديد.'),
  ], { ask: 'diary' }),
  beat('b_rc8_open', 'mos_kvartira', [
    B('anya', 'Какие красивые фотографии с праздника! Отправь одну семье: почта в конце улицы.', 'What beautiful photos of the party! Send one to your family: the post office is at the end of the street.', 'ما أجمل صور الحفلة! أرسل واحدة إلى عائلتك: مكتب البريد في آخر الشارع.'),
    B('anya', 'А у пруда стоит парень с картой. Кажется, он что-то ищет!', 'And there’s a guy with a map by the pond. I think he’s looking for something!', 'وعند البركة شاب معه خريطة. يبدو أنه يبحث عن شيء!'),
  ]),
  beat(RU_EPILOGUE, 'mos_kafebar', [
    B('kostya', 'Стол готов, а гренки — за мой счёт!', 'The table is ready, and the garlic croutons are on me!', 'الطاولة جاهزة، والخبز المحمّص بالثوم على حسابي!'),
    B('arman', 'Спасибо, {name}! Теперь и я знаю район.', 'Thank you, {name}! Now I know the district too.', 'شكرًا يا {name}! الآن أعرف الحيّ أنا أيضًا.'),
    B('leila', 'Помнишь первый день? А теперь ты помогаешь другим!', 'Do you remember the first day? And now you help others!', 'هل تذكر اليوم الأول؟ والآن تساعد الآخرين!'),
    B('misha', 'За тебя, {name}! Ура!', 'To you, {name}! Hooray!', 'نخبك يا {name}! مرحى!'),
    B('anya', 'Это теперь и твой район, {name}. А завтра — снова кофе у Даши!', 'This is your neighbourhood now too, {name}. And tomorrow, coffee at Dasha’s again!', 'هذا الآن حيّك أنت أيضًا يا {name}. وغدًا قهوة عند داشا كالعادة!'),
  ]),
  beat('b_dream_step', 'mos_kvartira', [B('anya', 'Отлично! Уже почти всё.', 'Excellent! You’re nearly there.', 'ممتاز! اقتربت.')]),
  beat('b_phone_fund', 'mos_kvartira', [B('anya', 'Вот, немного денег. У тебя всё получится!', 'Here, a little money. You’ll manage!', 'خذ، قليل من المال. ستنجح!')]),
  beat('b_welcome_back', 'mos_kvartira', [
    B('anya', 'Ты снова здесь! Как я рада!', 'You’re back! I’m so glad!', 'عدت من جديد! كم أنا سعيدة!'),
    B('anya', 'Продолжаем потихоньку.', 'We carry on, little by little.', 'نكمل شيئًا فشيئًا.'),
  ]),
  beat('b_rankup', 'mos_kofeinya', [B('dasha', 'Отлично! Молодец!', 'Excellent! Well done!', 'ممتاز! أحسنت!')]),
  beat('b_dream_gift', 'mos_bulochnaya', [
    B('galina', 'Хороший подарок! Дома всем понравится.', 'A good present! Everyone at home will like it.', 'هدية جيدة! سيعجب الجميع في البيت.'),
    B('anya', 'Счастливого пути домой, {name}, и возвращайся скорее!', 'Have a good trip home, {name}, and come back soon!', 'رحلة سعيدة إلى البيت يا {name}، وعد قريبًا!'),
  ]),
  beat('b_dream_friends', 'mos_kvartira', [
    B('anya', 'Теперь мы настоящие друзья, {name}!', 'We’re real friends now, {name}!', 'نحن الآن أصدقاء حقيقيون يا {name}!'),
    B('leila', 'А в четверг — разговорный клуб, как всегда!', 'And on Thursday, the conversation club, as always!', 'ويوم الخميس نادي المحادثة كالعادة!'),
  ]),
];
export const RU_BEATS: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));

const step = (id: string, gate: number, pred: DreamStep['pred'], en: string, ar: string): DreamStep => ({ id, gate, pred, text: { en, ar } });

export const RU_DREAMS: DreamDef[] = [
  {
    id: 'gift',
    name: { ja: 'Подарок из Москвы', reading: 'Podarok iz Moskvy', en: 'A present from Moscow', ar: 'هدية من موسكو' },
    horizon: 'short',
    items: ['mos_pryanik'],
    title: 't_dream_gift',
    beat: 'b_dream_gift',
    sticker: 'st_gift',
    defaultFor: ['travel', 'relocation'],
    steps: [
      step('gift_1', 1, { k: 'scenario', id: 'mos_kofeinya', complete: true }, 'Have your first coffee in Moscow', 'قهوتك الأولى في موسكو'),
      step('gift_2', 1, { k: 'scenario', id: 'mos_bulochnaya', complete: true }, 'Get to know Galina Petrovna’s bulochnaya', 'التعرّف على مخبز غالينا بتروفنا'),
      step('gift_3', 1, { k: 'own', item: 'mos_pryanik' }, 'Buy a Tula gingerbread to take home', 'شراء كعكة «تولا» بالعسل للبيت'),
    ],
  },
  {
    id: 'friends',
    name: { ja: 'Друзья в Москве', reading: 'Druzya v Moskve', en: 'Friends in Moscow', ar: 'أصدقاء في موسكو' },
    horizon: 'short',
    items: [],
    title: 't_dream_friends',
    beat: 'b_dream_friends',
    sticker: 'st_friends',
    defaultFor: ['casual', 'work'],
    steps: [
      step('friends_1', 1, { k: 'scenario', id: 'mos_anya', complete: true }, 'Meet your flatmate', 'التعرّف على شريكتك في السكن'),
      step('friends_2', 1, { k: 'hearts_count', atLeast: 2, n: 3 }, 'Become good friends with Anya, Misha and Leila (2 hearts each)', 'صداقة جيدة مع آنيا وميشا وليلى (قلبان لكل منهم)'),
      step('friends_3', 1, { k: 'culture_said', n: 2 }, 'Say 2 Moscow phrases from your culture cards', 'عبارتان موسكوفيتان من بطاقاتك الثقافية'),
    ],
  },
];

const title = (id: string, ru: string, en: string, ar: string, source: TitleDef['source']): TitleDef => ({ id, name: { ja: ru, en, ar }, source });
export const RU_TITLES: TitleDef[] = [
  title('t_privet_moskva', 'Привет, Москва', 'Hello, Moscow', 'مرحبًا يا موسكو', { kind: 'chapter', n: 1 }),
  title('t_moy_rayon', 'Свой человек', 'One of us', 'واحد منّا', { kind: 'chapter', n: 2 }),
  title('t_razgovorchivy', 'Душа компании', 'Life of the party', 'روح المجموعة', { kind: 'chapter', n: 3 }),
  title('t_zolotoe_serdtse', 'Золотое сердце', 'Heart of gold', 'قلب من ذهب', { kind: 'chapter', n: 4 }),
  title('t_tamada', 'Тамада', 'Toastmaster', 'عريف الحفل', { kind: 'chapter', n: 5 }),
  title('t_kak_doma', 'Как дома', 'Right at home', 'كأنك في بيتك', { kind: 'chapter', n: 6 }),
  title('t_tantsuyut_vse', 'Танцуют все!', 'Everybody dances!', 'الكل يرقص!', { kind: 'chapter', n: 7 }),
  title('t_legenda_dvora', 'Легенда двора', 'Courtyard legend', 'أسطورة الفناء', { kind: 'chapter', n: 8 }),
  title('t_dream_gift', 'Щедрая душа', 'Generous soul', 'روح كريمة', { kind: 'dream', id: 'gift' }),
  title('t_dream_friends', 'Друзья навсегда', 'Friends forever', 'أصدقاء إلى الأبد', { kind: 'dream', id: 'friends' }),
];

const card = (id: string, trigger: CultureCard['trigger'], phrase: [string, string, string], en: string, ar: string, more: Partial<CultureCard> = {}): CultureCard => ({ id, trigger, phrase: { ja: phrase[0], en: phrase[1], ar: phrase[2] }, text: { en, ar }, ...more });

export const RU_CULTURE: CultureCard[] = [
  card('cc_tapochki', { on: 'scenario_done', ids: ['mos_anya'] }, ['Вот тапочки.', 'Here are some slippers.', 'تفضّل، هذا خفّ للبيت.'],
    'In a Russian home, shoes come off at the door, and the hosts hand you тапочки, house slippers, even when you are only a guest for tea. Streets are muddy half the year, and the floor is where children play.',
    'في البيت الروسي تُخلع الأحذية عند الباب، ويقدّم لك أصحاب البيت «تابوتشكي»، أي خفًّا منزليًا، حتى في زيارة قصيرة لشرب الشاي فقط. فالشوارع موحلة نصف السنة، والأرض هي مكان لعب الأطفال.', { say: true }),
  card('cc_ty_vy', { on: 'talk_start', ids: ['leila'] }, ['Давай на «ты»!', 'Let’s say ty to each other!', 'لنتخاطب بـ «تي»!'],
    'Russian has two yous: ты for friends, family and children, вы for strangers, older people, staff and anyone you respect. Moving from вы to ты is a small event: one of you offers 「Давай на «ты»!」. With shop staff, always вы.',
    'في الروسية صيغتان للمخاطَب: «تي» للأصدقاء والعائلة والأطفال، و«في» للغرباء والكبار في السن والموظفين وكل من يستحق الاحترام. والانتقال من «في» إلى «تي» حدث صغير: يقترح أحدكما «Давай на «ты»!». ومع موظفي المحلات، «في» دائمًا.'),
  card('cc_kofe', { on: 'scenario_done', ids: ['mos_kofeinya'] }, ['Капучино и сырники, пожалуйста.', 'A cappuccino and syrniki, please.', 'كابتشينو و«سيرنيكي» من فضلك.'],
    'Moscow has fallen in love with coffee: there is a кофейня on every corner, and a breakfast of syrniki (little fried curd-cheese pancakes) with smetana or jam is a Russian classic.',
    'وقعت موسكو في حب القهوة: في كل زاوية مقهى، وفطور «السيرنيكي» (فطائر صغيرة مقلية من جبن القريش) مع القشدة الحامضة أو المربى من كلاسيكيات المطبخ الروسي.', { say: true }),
  card('cc_kartoy', { on: 'payment', ids: ['kofeinya'] }, ['Картой, пожалуйста.', 'By card, please.', 'بالبطاقة من فضلك.'],
    'Moscow pays by card or phone almost everywhere, even for a pirozhok or one Metro ride. The till asks 「Картой или наличными?」, card or cash. Some flower kiosks and markets still prefer cash.',
    'في موسكو يكون الدفع بالبطاقة أو بالهاتف في كل مكان تقريبًا، حتى ثمن فطيرة أو رحلة مترو واحدة. يسألك أمين الصندوق «Картой или наличными؟»، بالبطاقة أم نقدًا. وبعض أكشاك الزهور والأسواق ما زالت تفضّل النقد.', { say: true }),
  card('cc_khleb', { on: 'scenario_done', ids: ['mos_bulochnaya'] }, ['Хлеб — всему голова.', 'Bread is the head of everything.', 'الخبز رأس كل شيء.'],
    'A Russian proverb says bread is the head of everything, and a meal without it feels unfinished. Black rye bread, like Borodinsky with its coriander seeds, is the taste of home for many Russians abroad.',
    'يقول مثل روسي إن الخبز رأس كل شيء، والوجبة من دونه تبدو ناقصة. والخبز الأسود من الجاودار، مثل «البوروديني» ببذور الكزبرة، هو طعم البيت لكثير من الروس في الغربة.', { say: true }),
  card('cc_otchestvo', { on: 'scenario_done', ids: ['mos_bulochnaya'] }, ['Спасибо, Галина Петровна!', 'Thank you, Galina Petrovna!', 'شكرًا يا غالينا بتروفنا!'],
    'Russians have a middle name from their father: Галина Петровна is Galina, daughter of Пётр. Older people and teachers are called by name and patronymic, with вы. It is the polite way, warmer than a surname.',
    'للروس اسم أوسط مأخوذ من اسم الأب: غالينا بتروفنا هي غالينا ابنة بيوتر. ويُنادى كبار السن والمعلمون بالاسم واسم الأب، مع «في». إنها الطريقة المهذبة، وهي أدفأ من اسم العائلة.', { say: true }),
  card('cc_stolovaya', { on: 'scenario_done', ids: ['mos_stolovaya'] }, ['Первое, второе и компот.', 'The first course, the second and kompot.', 'الطبق الأول والثاني و«الكومبوت».'],
    'A Russian lunch has a shape: первое, a soup (borscht, chicken soup), then второе, a main dish, and a drink, often kompot, a sweet drink of stewed fruit and berries. A столовая serves it fast and cheap, on a tray.',
    'للغداء الروسي شكل ثابت: «الأول» وهو حساء (بورش، حساء الدجاج)، ثم «الثاني» وهو الطبق الرئيسي، ومشروب غالبًا «كومبوت»، مشروب حلو من الفواكه والتوت المطبوخ. و«الستولوفايا» تقدّمه بسرعة ورخص، على صينية.', { say: true }),
  card('cc_metro', { on: 'scenario_done', ids: ['mos_metro'] }, ['Осторожно, двери закрываются!', 'Careful, the doors are closing!', 'انتبه، الأبواب تُغلق!'],
    'Moscow’s Metro is famous for stations like palaces, with chandeliers and mosaics. A Troika card pays every ride; touch it to the yellow circle at the turnstile. Every Muscovite knows the voice that says 「Осторожно, двери закрываются!」.',
    'مترو موسكو مشهور بمحطات كالقصور، فيها ثريات وفسيفساء. وبطاقة «ترويكا» تغطي أجرة كل رحلة، وتوضع على الدائرة الصفراء عند البوابة. وكل سكان موسكو يعرفون الصوت الذي يقول «Осторожно, двери закрываются!».', { say: true }),
  card('cc_khokkey', { on: 'talk_start', ids: ['misha'] }, ['Ты любишь хоккей?', 'Do you like ice hockey?', 'هل تحب هوكي الجليد؟'],
    'Ice hockey is a national passion in Russia: winters are long, every courtyard can become a rink, and Moscow has several big clubs. A match is loud, friendly and full of families.',
    'هوكي الجليد شغف وطني في روسيا: الشتاء طويل، وكل فناء يمكن أن يصبح حلبة تزلّج، وفي موسكو عدة أندية كبيرة. والمباراة صاخبة وودية ومليئة بالعائلات.', { say: true }),
  card('cc_tsvety', { on: 'scenario_done', ids: ['mos_tsvety'] }, ['Пять роз, пожалуйста.', 'Five roses, please.', 'خمس وردات من فضلك.'],
    'Russians give flowers often: for a birthday, a visit, the first day of school, and above all on 8 March. Always an odd number of stems; even numbers are for funerals. Flower kiosks stay open all night.',
    'يهدي الروس الزهور كثيرًا: في أعياد الميلاد والزيارات وأول يوم دراسي، وقبل كل شيء في الثامن من مارس. ودائمًا بعدد فردي؛ فالعدد الزوجي للجنازات. وأكشاك الزهور تبقى مفتوحة طوال الليل.', { say: true }),
  // Russian step 4: Chapters 4-6
  card('cc_apteka', { on: 'scenario_done', ids: ['mos_apteka'] }, ['Выздоравливайте!', 'Get well soon!', 'أتمنى لك الشفاء العاجل!'],
    'A Russian аптека, with its green cross, is where people go first with a sore throat or a cold: the pharmacist gives advice, and many medicines are sold without a prescription. Every district has one open all night. At home, the first remedy is always tea with lemon and honey.',
    'الصيدلية الروسية، بصليبها الأخضر، هي أول ما يقصده الناس عند التهاب الحلق أو الزكام: الصيدلي ينصح، وكثير من الأدوية تُباع بلا وصفة طبية. وفي كل حيّ صيدلية مفتوحة طوال الليل. أما في البيت فأول دواء دائمًا الشاي بالليمون والعسل.', { say: true }),
  card('cc_dvory', { on: 'scenario_done', ids: ['hang_anya_dvory'] }, ['Здравствуйте! Хотите посмотреть?', 'Hello! Would you like to have a look?', 'مرحبًا! هل تودّين أن تنظري؟'],
    'Behind Moscow’s streets hide its дворы, courtyards reached through arches: trees, benches, a playground, and the бабушки on the bench who know everyone. A stranger, even a friendly old lady, is always вы.',
    'خلف شوارع موسكو تختبئ أفنيتها، ويُوصل إليها عبر الأقواس: أشجار ومقاعد وملعب للأطفال، و«البابوشكي» (الجدّات) على المقعد يعرفن الجميع. والغريب، حتى لو كان سيدة مسنّة ودودة، يُخاطَب دائمًا بـ «في».', { say: true }),
  card('cc_shaybu', { on: 'scenario_done', ids: ['hang_misha_khokkey'] }, ['Шайбу! Шайбу!', 'The puck! The puck!', 'القرص! القرص!'],
    'At a Russian hockey match the stands chant 「Шайбу! Шайбу!」 (the puck!) when they want a goal, a chant as old as Soviet hockey. Families come with children, fans wear their club’s scarf, and a hot tea keeps you warm by the ice.',
    'في مباراة الهوكي الروسية تهتف المدرّجات «Шайбу! Шайбу!» (القرص!) حين تنتظر هدفًا، وهو هتاف قديم قِدم الهوكي السوفيتي. تأتي العائلات مع الأطفال، ويرتدي المشجعون وشاح ناديهم، وكوب شاي ساخن يدفئك قرب الجليد.', { say: true }),
  card('cc_chakchak', { on: 'scenario_done', ids: ['hang_leila_chakchak'] }, ['Рахмат!', 'Thank you! (in Tatar)', 'شكرًا! (بالتترية)'],
    'The Tatars are Russia’s second-largest people, and Kazan, on the Volga, is their capital. Chak-chak, little pieces of fried dough in honey, is the sweet of every Tatar celebration, served with tea. 「Рахмат」 is thank you in Tatar, from the Arabic رحمة.',
    'التتر ثاني أكبر شعب في روسيا، وقازان على نهر الفولغا عاصمتهم. و«تشاك تشاك»، قطع صغيرة من العجين المقلي بالعسل، حلوى كل احتفال تتري، وتُقدَّم مع الشاي. و«رخمات» تعني شكرًا بالتترية، وأصلها كلمة «رحمة» العربية.', { say: true }),
  card('cc_tost', { on: 'intent', ids: ['mos_kafebar:toast'] }, ['За дружбу!', 'To friendship!', 'نخب الصداقة!'],
    'Russians raise a glass with 「За …!」: за дружбу (to friendship), за встречу (to our meeting), за вас (to you). 「На здоровье!」 is not a toast in Russian: it is the answer to 「спасибо」 for food, like you’re welcome. Mors (a berry drink) and tarkhun (a green tarragon lemonade) are the classics without alcohol.',
    'يرفع الروس كؤوسهم بقول «За …!»: за дружбу (نخب الصداقة)، за встречу (نخب لقائنا)، за вас (نخبكم). أما «На здоровье!» فليست نخبًا بالروسية: إنها الرد على «спасибо» بعد الطعام، بمعنى «بالهناء». و«المورس» (مشروب التوت) و«الترخون» (عصير ليمون أخضر بالطرخون) هما المشروبان الكلاسيكيان بلا كحول.', { say: true }),
  card('cc_registratsiya', { on: 'scenario_done', ids: ['mos_mfc'] }, ['Мне нужна регистрация.', 'I need to register my address.', 'أحتاج إلى تسجيل عنواني.'],
    'A foreigner who lives in Russia must be registered at their address within a few working days of arriving. The host, usually the landlord, files the notice at an MFC «Мои документы» or a post office; you bring your passport and the migration card you were given at the border, and keep the stamped slip.',
    'يجب أن يُسجَّل الأجنبي الذي يسكن في روسيا على عنوانه خلال أيام عمل قليلة من وصوله. ويقدّم المضيف، وهو عادةً صاحب الشقة، الإشعار في مركز «وثائقي» أو في مكتب البريد؛ والمطلوب منك جواز السفر وبطاقة الهجرة التي أُعطيت لك على الحدود، ثم الاحتفاظ بالقسيمة المختومة.', { say: true }),
  // Russian step 5: the coffee-shop job
  card('cc_rabota', { on: 'scenario_done', ids: ['jobintro_mos_kofeinya'] }, ['Мы тут все на «ты».', 'We all say ты here.', 'كلنا هنا نقول «ты».'],
    'In many Moscow cafés the young staff say ты to each other from the first day, the manager included, but every guest is вы, whatever their age. A small tip, about ten percent, is welcome and never asked for; many guests leave it with the QR code printed on the bill.',
    'في كثير من مقاهي موسكو يتخاطب الموظفون الشباب بـ «ты» من اليوم الأول، حتى مع المدير، أما كل ضيف فيُخاطَب بـ «вы» مهما كان عمره. والبقشيش الصغير، نحو عشرة في المئة، مرحَّب به ولا يُطلب أبدًا؛ ويتركه كثير من الضيوف عبر رمز QR المطبوع على الفاتورة.', { say: true }),
  // Russian step 6: the clothes shop, the post office, the ice-cream cart
  card('cc_veshalka', { on: 'scenario_done', ids: ['mos_odezhda'] }, ['Можно примерить?', 'Can I try it on?', 'هل يمكنني القياس؟'],
    'In Moscow the coat stays at the door: theatres, museums and many restaurants have a гардероб that keeps it, and sitting in the stalls with a coat on your lap is bad manners. «Театр начинается с вешалки», a theatre begins with the coat rack, people say.',
    'في موسكو يبقى المعطف عند الباب: للمسارح والمتاحف وكثير من المطاعم غرفة معاطف اسمها «гардероб»، والجلوس في القاعة والمعطف على الركبتين من قلة الذوق. ومن الأقوال الشائعة: «Театр начинается с вешалки»، المسرح يبدأ من علّاقة المعاطف.', { say: true }),
  card('cc_pochta', { on: 'scenario_done', ids: ['mos_pochta'] }, ['Я хочу отправить открытку.', 'I’d like to send a postcard.', 'أريد إرسال بطاقة بريدية.'],
    'A Russian envelope has a row of dotted boxes at the lower left: the six digits of the postcode are drawn along the dots, in the angular shape that the sorting machines learned to read. Ordinary letter boxes are blue; the few red ones take only letters within the city.',
    'على المغلّف الروسي، في أسفله يسارًا، صف من المربعات المنقّطة: تُرسم أرقام الرمز البريدي الستة على النقاط، بالشكل المضلّع الذي تقرؤه آلات الفرز. وصناديق البريد العادية زرقاء، أما الحمراء القليلة فللرسائل داخل المدينة فقط.', { say: true }),
  card('cc_plombir', { on: 'scenario_done', ids: ['mos_morozhenoe'] }, ['Пломбир, пожалуйста.', 'Plombir, please.', '«بلومبير» من فضلك.'],
    'Пломбир is rich ice cream made with real cream, and its name came from French. GUM, the department store on Red Square, has sold ice cream in waffle cups since the 1950s, and Muscovites eat it out in the street in the middle of winter too.',
    '«البلومبير» مثلجات غنية بالكريمة، واسمها جاء من الفرنسية. ومتجر «غوم» في الساحة الحمراء يبيع المثلجات في أكواب من البسكويت منذ الخمسينيات، وأهل موسكو يأكلونها في الشارع في عز الشتاء أيضًا.', { say: true }),
  // Russian step 7: Chapters 7 and 8
  card('cc_vstrecha', { on: 'scenario_done', ids: ['mos_priglashenie'] }, ['Давай встретимся в субботу!', 'Let’s meet on Saturday!', 'لنلتقِ يوم السبت!'],
    'Half past eight is 「половина девятого」, half of the ninth hour: the clock looks ahead. And if somebody says it will happen 「после дождичка в четверг」, after the rain on Thursday, it will never happen.',
    'الثامنة والنصف هي «половина девятого»، أي نصف الساعة التاسعة: فالساعة تنظر إلى الأمام. وإذا قيل إن شيئًا سيحدث «после дождичка в четверг»، أي بعد مطر الخميس، فلن يحدث أبدًا.', { say: true }),
  card('cc_prazdnik_dvora', { on: 'scenario_done', ids: ['mos_prazdnik'] }, ['Ура! Салют!', 'Hooray! Fireworks!', 'مرحى! ألعاب نارية!'],
    'Many courtyards and boulevards have their own holiday: tables outside, games for the children, a pie from every kitchen. On big holidays there is a салют over the city, and with every burst the whole street shouts 「Ура!」.',
    'لكثير من الأفنية والجادّات عيدها الخاص: طاولات في الخارج، وألعاب للأطفال، وفطيرة من كل مطبخ. وفي الأعياد الكبيرة تُطلق الألعاب النارية فوق المدينة، ومع كل انفجار يهتف الشارع كله: «Ура!».', { say: true }),
  card('cc_doroga', { on: 'scenario_done', ids: ['mos_doroga'] }, ['Вы не подскажете, где почта?', 'Could you tell me where the post office is?', 'هل يمكنك أن تدلّني على مكتب البريد؟'],
    'The polite way to ask starts with 「не」: 「Вы не подскажете…?」, literally 「You won’t tell me…?」. People may not smile at a stranger, but they will often walk a few steps with you to show the way.',
    'السؤال المهذّب يبدأ بـ«не»: «Вы не подскажете…?»، وحرفيًا «ألن تخبرني…؟». قد لا يبتسم الناس لغريب، لكنهم كثيرًا ما يمشون معه بضع خطوات ليدلّوه على الطريق.', { say: true }),
  card('cc_stolik', { on: 'scenario_done', ids: ['mos_stolik'] }, ['Можно столик на двоих?', 'Can we have a table for two?', 'هل يمكن طاولة لشخصين؟'],
    'Russian counts people with words of their own: 「на двоих」, for two, 「нас пятеро」, there are five of us. On Friday evening it is better to book. A tip of about ten per cent is usual, left in cash or by phone.',
    'للروسية كلمات خاصة لعدّ الناس: «на двоих» أي لشخصين، و«нас пятеро» أي نحن خمسة. ومساء الجمعة من الأفضل الحجز. والإكرامية المعتادة نحو عشرة بالمئة، نقدًا أو بالهاتف.', { say: true }),
];

export const RU_DAILY: DailyTemplate[] = [
  { id: 'g_conv2', slot: 'speak', counter: 'conv_distinct', target: 2, text: { en: 'Finish 2 different conversations', ar: 'إنهاء محادثتين مختلفتين' } },
  { id: 'g_indep6', slot: 'speak', counter: 'indep_lines', target: 6, text: { en: 'Say 6 lines in your own words', ar: '6 جمل بكلماتك أنت' } },
  { id: 'g_newphrase2', slot: 'speak', counter: 'new_intents', target: 2, text: { en: 'Use 2 new ways of saying things', ar: 'طريقتان جديدتان للتعبير' } },
  { id: 'g_buy', slot: 'do', counter: 'purchase', target: 1, requires: { chapter: 1 }, text: { en: 'Buy something in Russian', ar: 'شراء شيء باللغة الروسية' } },
  { id: 'g_shift', slot: 'do', counter: 'shift_good', target: 1, requires: { job: true }, text: { en: 'Finish a shift', ar: 'إنهاء وردية' } },
  { id: 'g_friend', slot: 'do', counter: 'friend_contact', target: 1, requires: { chapter: 2, friends: true }, text: { en: 'Spend time with a friend', ar: 'وقت مع صديق' } },
  { id: 'g_place', slot: 'do', counter: 'places_distinct', target: 2, text: { en: 'Talk to people in 2 different places', ar: 'أحاديث في مكانين مختلفين' } },
  { id: 'g_review8', slot: 'review', counter: 'review_checked', target: 8, requires: { vocabCards: true }, text: { en: 'Review 8 words that are due', ar: 'مراجعة 8 كلمات مستحقة' } },
  { id: 'g_culture', slot: 'review', counter: 'culture_new', target: 1, requires: { unseenCulture: true }, text: { en: 'Learn one new thing about Moscow', ar: 'شيء جديد عن موسكو' } },
];

/** tag -> dictionary words (the dream's 「5 words for getting around」 and the review weighting read them) */
export const RU_WORD_TAGS: Record<string, string[]> = {
  transport: ['метро', 'поездку', 'карта', 'карту', 'двери'],
  numbers: ['один', 'два', 'три', 'пять', 'семь'],
  cafe: ['кофе', 'капучино', 'чай', 'сырники', 'круассан'],
};
