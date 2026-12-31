// Amsterdam's story, Chapters 1-3 (Dutch step 2): arriving on the canal, getting to know the neighbourhood, and a Saturday at the market
// and the cheese shop; Chapters 4-6 (Dutch step 4): good friends, going out, registered at the city desk; Chapters 7-8 (Dutch step 7):
// King's Day on the bridge, then a newcomer who asks the way and the dinner that ends the story. The beats (Dutch lines, every word in the
// Dutch dictionary), two dreams, titles, culture cards, daily goals, tags.
// The pace is free (`storyPace`): a chapter can follow the last one on the same day, the whole street is open from the first day, and the
// story's own goals are people and places anybody reaches by tapping suggestions. What needs a word saved, a line of one's own, stars or
// hearts is a bonus goal: it pays by itself and the story never waits for it (content/test/story-day.test.ts plays all eight chapters so).
import type { Beat, BeatLine, ChapterDef, ChapterOpen, CultureCard, DailyTemplate, DreamDef, DreamStep, PartyDef, TitleDef } from '@lw/game';

const o = (kind: ChapterOpen['kind'], id: string): ChapterOpen => ({ kind, id });
/** the closing of the last chapter (8): the end of the story, then Free Walk */
export const NL_EPILOGUE = 'b_nc8_close';

const obj = (id: string, pred: ChapterDef['objectives'][number]['pred'], en: string, ar: string, more: Partial<ChapterDef['objectives'][number]> = {}) => ({ id, pred, text: { en, ar }, ...more });

export const NL_CHAPTERS: ChapterDef[] = [
  {
    n: 1,
    title: { ja: 'Welkom in Amsterdam', en: 'Welcome to Amsterdam', ar: 'أهلًا بك في أمستردام' },
    minDays: 1,
    reward: 3000,
    rewardTitle: 't_nieuw_in_amsterdam',
    rewardCulture: ['cc_gezellig'],
    // the whole street is open from the first day: only the city desk asks for an appointment (Chapter 6)
    opens: [
      ...['ams_boot', 'ams_cafe', 'ams_snackbar', 'ams_gvb', 'ams_straat', 'ams_kaas', 'ams_markt', 'ams_taalcafe', 'ams_drogist', 'ams_kroeg', 'ams_kleding', 'ams_post', 'ams_bloemen'].map((id) => o('place', id)),
      ...['cafe', 'snackbar', 'gvb', 'kaas', 'markt', 'drogist', 'bruincafe', 'kleding', 'post', 'tulpen'].map((id) => o('shop', id)),
      o('feature', 'prepare'),
      o('feature', 'culture'),
    ],
    beats: { open: 'b_nc1_open', close: 'b_nc1_close' },
    objectives: [
      obj('nc1_1', { k: 'scenario', id: 'ams_sanne', complete: true }, 'Meet Sanne, your neighbour on the houseboat', 'التعرّف على سانه، جارتك في البيت العائم', { pin: { friend: 'sanne' } }),
      obj('nc1_2', { k: 'scenario', id: 'ams_cafe', complete: true }, 'Order a coffee at Café De Gracht', 'طلب قهوة في مقهى «دي خراخت»', { pin: { place: 'ams_cafe' } }),
      obj('nc1_5', { k: 'scenario', id: 'ams_gvb', complete: true }, 'Buy a tram ticket at the GVB desk', 'شراء تذكرة ترام من مكتب «خي في بي»', { pin: { place: 'ams_gvb' }, hint: { en: 'Now you can get around. Ingrid takes cards only: Een dagkaart, graag.', ar: 'لتنقّل أسهل في المدينة. إنغريد تقبل البطاقة فقط: Een dagkaart, graag.' } }),
      obj('nc1_3', { k: 'words_saved', n: 5 }, 'Save 5 words to your notebook', 'حفظ 5 كلمات في دفترك', { bonus: 500, hint: { en: 'Tap a word in any Dutch line, then save it.', ar: 'ضغطة على كلمة في أي جملة هولندية، ثم حفظها.' } }),
      obj('nc1_4', { k: 'say_new', n: 3 }, 'Say 3 different new words yourself in conversations', 'نطق 3 كلمات جديدة مختلفة بنفسك في المحادثات', { bonus: 500, hint: { en: 'Type or say a word yourself instead of tapping a suggestion.', ar: 'كتابة كلمة أو نطقها بنفسك، بدل الضغط على اقتراح.' } }),
    ],
  },
  {
    n: 2,
    title: { ja: 'Mijn buurt', en: 'My neighbourhood', ar: 'حيّي' },
    minDays: 1,
    reward: 3000,
    rewardTitle: 't_buurtgenoot',
    rewardCulture: ['cc_patatje'],
    opens: [
      o('feature', 'friends'),
      o('job', 'job_ams_cafe'),
      o('interaction', 'femke_shift'),
    ],
    beats: { open: 'b_nc2_open', close: 'b_nc2_close' },
    objectives: [
      obj('nc2_1', { k: 'scenario', id: 'ams_daan', complete: true }, 'Meet Daan, your neighbour down the street', 'التعرّف على دان، جارك في الشارع', { pin: { friend: 'daan' }, hint: { en: 'Daan is out on the street with his bike.', ar: 'دان في الشارع مع درّاجته.' } }),
      obj('nc2_2', { k: 'scenario', id: 'ams_snackbar', complete: true }, 'Order a snack at the snack bar', 'طلب وجبة خفيفة في محل الوجبات السريعة', { pin: { place: 'ams_snackbar' } }),
      obj('nc2_4', { k: 'purchases', n: 4 }, 'Buy 4 things by talking in Dutch', 'شراء 4 أشياء بالحديث بالهولندية'),
      obj('nc2_5', { k: 'shift', job: 'job_ams_cafe', n: 1, minAcc: 0.6 }, 'Work your first shift at the café (all 5 guests)', 'أول وردية في المقهى (الضيوف الخمسة جميعهم)', {
        hint: { en: 'It’s busy at Café De Gracht. Talk to Femke there.', ar: 'مقهى «دي خراخت» مزدحم، وفيمكه هناك بانتظار حديث.' },
        pin: { place: 'ams_cafe' },
      }),
    ],
  },
  {
    n: 3,
    title: { ja: 'Markt en kaas', en: 'Market and cheese', ar: 'السوق والجبن' },
    minDays: 1,
    reward: 4000,
    rewardTitle: 't_kaaskenner',
    rewardCulture: ['cc_proeven'],
    opens: [o('feature', 'gift'), o('interaction', 'sanne_gift'), o('interaction', 'daan_gift'), o('interaction', 'noor_gift')],
    beats: { open: 'b_nc3_open', close: 'b_nc3_close' },
    objectives: [
      obj('nc3_1', { k: 'scenario', id: 'ams_noor', complete: true }, 'Meet Noor at the language café', 'لقاء نور في مقهى اللغات', { pin: { friend: 'noor' } }),
      obj('nc3_2', { k: 'scenario', id: 'ams_kaas', steps: ['taste'] }, 'Taste the cheese before you buy', 'التذوّق قبل شراء الجبن', { pin: { place: 'ams_kaas' } }),
      obj('nc3_3', { k: 'scenario', id: 'ams_markt', complete: true }, 'Buy stroopwafels at the market', 'شراء «ستروبفافل» من السوق', { pin: { place: 'ams_markt' } }),
      obj('nc3_5', { k: 'scenario', id: 'smalltalk_sanne', complete: true }, 'Have a chat with Sanne', 'دردشة مع سانه', {
        hint: { en: 'Say hello, answer her question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤالها، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'sanne' },
      }),
      obj('nc3_4', { k: 'culture', n: 5 }, 'Collect 5 Amsterdam culture cards', 'جمع 5 بطاقات ثقافية عن أمستردام'),
    ],
  },
  {
    n: 4,
    title: { ja: 'Goede vrienden', en: 'Good friends', ar: 'أصدقاء طيّبون' },
    minDays: 1,
    reward: 4000,
    rewardTitle: 't_goede_vriend',
    opens: [o('interaction', 'sanne_hang'), o('interaction', 'daan_hang'), o('interaction', 'noor_hang')],
    beats: { open: 'b_nc4_open', close: 'b_nc4_close' },
    objectives: [
      obj('nc4_3', { k: 'scenario', id: 'ams_drogist', complete: true }, 'Get something for your cold at the drogist', 'شيء لنزلة البرد من «الدروخيست»', {
        hint: { en: 'Say what hurts: Ik heb keelpijn.', ar: 'ما يؤلمك: Ik heb keelpijn.' },
        pin: { place: 'ams_drogist' },
      }),
      obj('nc4_1', { k: 'scenario', id: 'smalltalk_daan', complete: true }, 'Have a chat with Daan', 'دردشة مع دان', {
        hint: { en: 'Say hello, answer his question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤاله، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'daan' },
      }),
      obj('nc4_5', { k: 'scenario', id: 'smalltalk_noor', complete: true }, 'Have a chat with Noor', 'دردشة مع نور', {
        hint: { en: 'Say hello, answer her question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤالها، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'noor' },
      }),
      obj('nc4_2', { k: 'gift', n: 1 }, 'Give a friend a present', 'تقديم هدية لصديق', {
        hint: { en: 'Buy something they like (apple pie for Sanne?), then: Ik heb … voor je!', ar: 'شراء شيء يحبه الصديق (فطيرة تفاح لسانه؟)، ثم: Ik heb … voor je!' },
        pin: { friend: 'sanne' },
      }),
      obj('nc4_4', { k: 'hearts_count', atLeast: 3, n: 1 }, 'Become close friends with someone (3 hearts)', 'صداقة قريبة مع أحدهم (3 قلوب)', {
        bonus: 1000,
        hint: { en: 'Chat with the same friend on different days, and give a present they like.', ar: 'دردشة مع الصديق نفسه في أيام مختلفة، وهدية يحبها.' },
      }),
    ],
  },
  {
    n: 5,
    title: { ja: 'Uitgaan', en: 'Going out', ar: 'الخروج' },
    minDays: 1,
    reward: 5000,
    rewardTitle: 't_nachtuil',
    opens: [],
    beats: { open: 'b_nc5_open', close: 'b_nc5_close' },
    objectives: [
      obj('nc5_5', { k: 'gift', friend: 'noor', n: 1 }, 'Bring Noor a little present for tonight', 'هدية صغيرة لنور قبل سهرة الليلة', {
        hint: { en: 'Old cheese from Kees is her favourite: Ik heb oude kaas voor je!', ar: 'الجبن المعتّق من عند كيس هو المفضّل عندها: Ik heb oude kaas voor je!' },
        pin: { friend: 'noor' },
      }),
      obj('nc5_6', { k: 'shift', job: 'job_ams_cafe', n: 2, minAcc: 0.6 }, 'Work another shift at the café', 'وردية أخرى في المقهى', {
        hint: { en: 'It pays for the evening. Femke is at Café De Gracht.', ar: 'أجرها يكفي لسهرة الليلة، وفيمكه في مقهى «دي خراخت».' },
        pin: { place: 'ams_cafe' },
      }),
      obj('nc5_2', { k: 'scenario', id: 'ams_kroeg', complete: true }, 'An evening at the brown café: order, say Proost, pay', 'أمسية في المقهى البنّي: طلب، ثم «Proost»، ثم الدفع', {
        hint: { en: '’t Hoekje takes cards only. Mag ik afrekenen?', ar: '«تهوكيه» يقبل البطاقة فقط. Mag ik afrekenen?' },
        pin: { place: 'ams_kroeg' },
      }),
      obj('nc5_1', { k: 'hangout', n: 1 }, 'Hang out with a friend', 'وقت مع صديق', {
        bonus: 1000,
        hint: { en: 'A friend at 3 hearts has time: pancakes with Sanne, a bike ride with Daan, a birthday with Noor.', ar: 'الصديق ذو القلوب الثلاثة لديه وقت: فطائر مع سانه، أو جولة بالدرّاجة مع دان، أو عيد ميلاد مع نور.' },
      }),
      obj('nc5_3', { k: 'culture_said', n: 3 }, 'Say 3 Amsterdam phrases from your culture cards', '3 عبارات أمستردامية من بطاقاتك الثقافية', { bonus: 500 }),
      obj('nc5_4', { k: 'stars', atLeast: 2, n: 6 }, 'Get 2 stars in 6 different conversations', 'نجمتان في 6 محادثات مختلفة', { bonus: 1000 }),
    ],
  },
  {
    n: 6,
    title: { ja: 'Thuis in Amsterdam', en: 'At home in Amsterdam', ar: 'في بيتي في أمستردام' },
    minDays: 1,
    reward: 6000,
    rewardTitle: 't_amsterdammer',
    opens: [o('place', 'ams_gemeente'), o('interaction', 'ilse_desk')],
    beats: { open: 'b_nc6_open', close: 'b_nc6_close' },
    objectives: [
      obj('nc6_1', { k: 'scenario', id: 'ams_gemeente', complete: true }, 'Register at the gemeente for your BSN', 'التسجيل في البلدية للحصول على رقم الخدمة المدنية', {
        hint: { en: 'Ilse wants your passport and your new address: Ik wil me inschrijven.', ar: 'إلسه تطلب جواز سفرك وعنوانك الجديد: Ik wil me inschrijven.' },
        pin: { place: 'ams_gemeente' },
      }),
      obj('nc6_5', { k: 'gift', friend: 'daan', n: 1 }, 'Thank Daan with a present', 'هدية شكر لدان', {
        hint: { en: 'A kroket or fries from Mo’s snack bar? Then: Ik heb … voor je!', ar: '«كروكيت» أو بطاطا مقلية من محل «مو»؟ ثم: Ik heb … voor je!' },
        pin: { friend: 'daan' },
      }),
      obj('nc6_6', { k: 'purchases', n: 12 }, 'Shop for your housewarming party: 12 purchases in Dutch in all', 'التسوّق لحفلة البيت: 12 عملية شراء بالهولندية في المجموع', {
        hint: { en: 'Everything you have bought by talking counts, from your first coffee on.', ar: 'يُحتسب كل ما اشتريته بالحديث منذ قهوتك الأولى.' },
      }),
      obj('nc6_2', { k: 'hearts_count', atLeast: 4, n: 1 }, 'Become best friends with someone (4 hearts)', 'صداقة متينة مع أحدهم (4 قلوب)', { bonus: 1500 }),
      obj('nc6_3', { k: 'hangout', n: 3 }, 'Hang out 3 times with your friends', 'وقت مع الأصدقاء 3 مرات', { bonus: 1500 }),
      obj('nc6_4', { k: 'words_known', n: 40 }, 'Know 40 words (reviewed at least once)', 'معرفة 40 كلمة (مراجعة مرة على الأقل)', {
        bonus: 1500,
        hint: { en: 'Review the words in your notebook.', ar: 'مراجعة الكلمات في دفترك.' },
      }),
    ],
  },
  // Dutch step 7: the party on the bridge, then the dinner that ends the story
  {
    n: 7,
    title: { ja: 'Koningsdag', en: 'King’s Day', ar: 'يوم الملك' },
    minDays: 1,
    reward: 7000,
    rewardTitle: 't_dansschoenen',
    opens: [o('interaction', 'daan_feest'), o('interaction', 'noor_feest')],
    beats: { open: 'b_nc7_open', close: 'b_nc7_close' },
    objectives: [
      obj('nc7_1', { k: 'scenario', id: 'ams_uitnodigen', complete: true }, 'Invite Daan to the party', 'دعوة دان إلى الحفلة', {
        hint: { en: 'The poster says: Saturday, eight o’clock, the bridge. Then: Kom je ook naar het feest?', ar: 'على الملصق: السبت، الثامنة، الجسر. ثم: Kom je ook naar het feest?' },
        pin: { friend: 'daan' },
      }),
      obj('nc7_2', { k: 'own', category: 'clothing' }, 'Find something to wear at De Kast', 'شراء شيء للّبس من «دي كاست»', {
        hint: { en: 'Orange is the colour of the day: Ik zoek een oranje T-shirt. A cap or a scarf will do too.', ar: 'لون اليوم هو البرتقالي: Ik zoek een oranje T-shirt. وتكفي أيضًا قبعة أو وشاح.' },
        pin: { place: 'ams_kleding' },
      }),
      obj('nc7_3', { k: 'purchases', n: 16 }, 'Shop for the party: 16 purchases in Dutch in all', 'التسوّق للحفلة: 16 عملية شراء بالهولندية في المجموع', {
        hint: { en: 'Everything you have bought by talking counts, from your first coffee on.', ar: 'يُحتسب كل ما اشتريته بالحديث منذ قهوتك الأولى.' },
      }),
      obj('nc7_4', { k: 'scenario', id: 'ams_koningsdag', complete: true }, 'Enjoy King’s Day with Noor', 'الاستمتاع بيوم الملك مع نور', {
        hint: { en: 'She is on the bridge, under the lights. At the end: Op de vriendschap!', ar: 'نور على الجسر تحت الأضواء. وفي النهاية: Op de vriendschap!' },
        pin: { friend: 'noor' },
      }),
      obj('nc7_5', { k: 'culture_said', n: 5 }, 'Say 5 Amsterdam phrases from your culture cards', '5 عبارات أمستردامية من بطاقاتك الثقافية', { bonus: 1000 }),
      obj('nc7_6', { k: 'hearts_count', atLeast: 3, n: 2 }, 'Become close friends with two people (3 hearts each)', 'صداقة قريبة مع شخصين (3 قلوب لكل منهما)', { bonus: 1500 }),
      obj('nc7_7', { k: 'hangout', n: 4 }, 'Hang out 4 times with your friends', 'وقت مع الأصدقاء 4 مرات', { bonus: 1500 }),
    ],
  },
  {
    n: 8,
    title: { ja: 'Een van ons', en: 'One of us', ar: 'واحد منّا' },
    minDays: 1,
    reward: 8000,
    rewardTitle: 't_kind_aan_huis',
    opens: [o('place', 'ams_kade'), o('interaction', 'tiago_weg'), o('interaction', 'joop_tafel')],
    beats: { open: 'b_nc8_open', close: NL_EPILOGUE },
    objectives: [
      obj('nc8_1', { k: 'scenario', id: 'ams_post', complete: true }, 'Send your family something from the post counter', 'إرسال شيء إلى عائلتك من مكتب البريد', {
        hint: { en: 'A card is enough: Ik wil een kaart versturen. PostNL is at the east end of the street, past the market.', ar: 'تكفي بطاقة: Ik wil een kaart versturen. «بوست إن إل» في آخر الشارع شرقًا، بعد السوق.' },
        pin: { place: 'ams_post' },
      }),
      obj('nc8_2', { k: 'scenario', id: 'ams_weg', complete: true }, 'Show the newcomer on the quay the way', 'وصف الطريق للوافد الجديد على الرصيف', {
        hint: { en: 'The post office: Rechtdoor en dan links.', ar: 'مكتب البريد: Rechtdoor en dan links.' },
        pin: { place: 'ams_kade' },
      }),
      obj('nc8_3', { k: 'scenario', id: 'ams_reserveren', complete: true }, 'Book a table for five at ’t Hoekje', 'حجز طاولة لخمسة أشخاص في «تهوكيه»', {
        hint: { en: 'Ik wil graag een tafel reserveren. Joop will ask how many, which day and what time.', ar: 'Ik wil graag een tafel reserveren. سيسأل يوب عن العدد واليوم والساعة.' },
        pin: { place: 'ams_kroeg' },
      }),
      obj('nc8_4', { k: 'words_known', n: 80 }, 'Know 80 words (reviewed at least once)', 'معرفة 80 كلمة (مراجعة مرة على الأقل)', {
        bonus: 2000,
        hint: { en: 'Review the words in your notebook.', ar: 'مراجعة الكلمات في دفترك.' },
      }),
      obj('nc8_5', { k: 'stars', atLeast: 2, n: 10 }, 'Get 2 stars in 10 different conversations', 'نجمتان في 10 محادثات مختلفة', { bonus: 2000 }),
      obj('nc8_6', { k: 'hearts_count', atLeast: 4, n: 2 }, 'Become best friends with two people (4 hearts each)', 'صداقة متينة مع شخصين (4 قلوب لكل منهما)', { bonus: 2000 }),
    ],
  },
];

/** King’s Day, the street party of Chapter 7, on the bridge: Noor is the host, Daan and Sanne are there, orange boats lie in the canal; it is back every 27 April. */
export const NL_PARTY: PartyDef = {
  chapter: 7,
  scenario: 'ams_koningsdag',
  host: 'noor',
  guests: ['daan', 'sanne'],
  beat: 'b_nc7_close',
  returns: 'kings_day',
  starts: { en: 'It’s King’s Day: the party on the bridge has begun!', ar: 'يوم الملك: بدأت الحفلة على الجسر!' },
  back: { en: 'It’s King’s Day again: there’s a party on the bridge!', ar: 'يوم الملك من جديد: حفلة على الجسر!' },
};

const B = (who: string, ja: string, en: string, ar: string): BeatLine => ({ who, line: { ja, en, ar } });
const beat = (id: string, place: string, lines: BeatLine[], more: Partial<Beat> = {}): Beat => ({ id, place, lines, ...more });

const BEATS: Beat[] = [
  beat('b_nc1_open', 'ams_cafe', [
    B('femke', 'Hallo! Bent u nieuw hier? Welkom in Amsterdam!', 'Hello! Are you new here? Welcome to Amsterdam!', 'أهلًا! هل أنت جديد هنا؟ أهلًا بك في أمستردام!'),
    B('femke', 'De woonboot van Sanne ligt daar, aan de gracht.', 'Sanne’s houseboat is over there, on the canal.', 'بيت سانه العائم هناك، على القناة.'),
    B('femke', 'En morgen: koffie bij mij, in Café De Gracht!', 'And tomorrow: coffee at mine, in Café De Gracht!', 'وغدًا: قهوة عندي، في مقهى «دي خراخت»!'),
  ]),
  beat(
    'b_nc1_close',
    'ams_boot',
    [
      B('sanne', 'Goed gedaan, {name}! Je spreekt al een beetje Nederlands.', 'Well done, {name}! You already speak a little Dutch.', 'أحسنت يا {name}! أنت تتكلّم قليلًا من الهولندية بالفعل.'),
      B('sanne', 'Wat is jouw droom hier in Amsterdam?', 'What is your dream here in Amsterdam?', 'ما هو حلمك هنا في أمستردام؟'),
    ],
    { ask: 'dream' },
  ),
  beat('b_nc2_open', 'ams_straat', [
    B('sanne', 'Daan woont verderop. Hij fietst de hele dag.', 'Daan lives further down the street. He cycles all day.', 'دان يسكن في آخر الشارع. يركب الدرّاجة طوال اليوم.'),
    B('sanne', 'En bij de snackbar van Mo is het altijd gezellig!', 'And it’s always lovely at Mo’s snack bar!', 'والجوّ دائمًا لطيف في محل «مو»!'),
  ]),
  beat('b_nc2_close', 'ams_boot', [B('sanne', 'Super, {name}! Nu ken je de buurt.', 'Great, {name}! Now you know the neighbourhood.', 'رائع يا {name}! الآن تعرف الحيّ.')], { ask: 'diary' }),
  beat('b_nc3_open', 'ams_markt', [
    B('sanne', 'Zaterdag gaan we naar de markt. En daarna kaas proeven bij Kees!', 'On Saturday we go to the market. And after that, cheese tasting at Kees’s!', 'يوم السبت نذهب إلى السوق. وبعدها تذوّق الجبن عند كيس!'),
  ]),
  beat('b_nc3_close', 'ams_boot', [
    B('sanne', 'Wat een maand, {name}! Koffie, kaas, stroopwafels en de tram.', 'What a month, {name}! Coffee, cheese, stroopwafels and the tram.', 'يا له من شهر يا {name}! القهوة والجبن و«ستروبفافل» والترام.'),
    B('sanne', 'En nu heb je drie vrienden in Amsterdam.', 'And now you have three friends in Amsterdam.', 'والآن لديك ثلاثة أصدقاء في أمستردام.'),
  ]),
  beat('b_nc4_open', 'ams_boot', [
    B('sanne', 'Je klinkt verkouden, {name}! De drogist is hier om de hoek.', 'You sound like you have a cold, {name}! The chemist is just round the corner.', 'يبدو أنك مصاب بالزكام يا {name}! محلّ «الدروخيست» قريب، عند الناصية.'),
    B('sanne', 'En daarna: koffie op de boot? Ik wil je beter leren kennen.', 'And afterwards: coffee on the boat? I’d like to get to know you better.', 'وبعدها: قهوة على القارب؟ أودّ أن أتعرّف عليك أكثر.'),
  ]),
  beat('b_nc4_close', 'ams_straat', [
    B('daan', 'Hé {name}! Jij hoort nu bij de buurt.', 'Hey {name}! You belong to the neighbourhood now.', 'أهلًا يا {name}! أنت الآن من أهل الحيّ.'),
    B('daan', 'Dit weekend doen we iets samen, oké?', 'This weekend we’ll do something together, okay?', 'في عطلة نهاية الأسبوع هذه سنفعل شيئًا معًا، اتفقنا؟'),
  ]),
  beat('b_nc5_open', 'ams_taalcafe', [
    B('noor', 'Vanavond gaan we uit! Ken je café ’t Hoekje al?', 'Tonight we’re going out! Do you know the café ’t Hoekje yet?', 'الليلة نخرج! هل تعرف مقهى «تهوكيه»؟'),
    B('noor', 'Joop heeft alleen pin. En vergeet niet: bij proost kijk je elkaar aan!', 'Joop only takes cards. And don’t forget: at proost you look each other in the eye!', 'يوب يقبل البطاقة فقط. ولا تنسَ: عند «proost» تنظران في عيني بعضكما!'),
  ]),
  beat('b_nc5_close', 'ams_boot', [
    B('sanne', 'Nu ken je Amsterdam bij dag en bij nacht, {name}!', 'Now you know Amsterdam by day and by night, {name}!', 'الآن تعرف أمستردام في النهار والليل يا {name}!'),
    B('sanne', 'Maar heb je je al ingeschreven? Zonder BSN gaat er in Nederland niets.', 'But have you registered yet? Nothing works in the Netherlands without a BSN.', 'لكن هل سجّلت بعد؟ لا شيء يسير في هولندا بلا رقم الخدمة المدنية.'),
  ], { ask: 'diary' }),
  beat('b_nc6_open', 'ams_gemeente', [
    B('ilse', 'Goedemorgen. Stadsloket Zuid.', 'Good morning. City desk, South.', 'صباح الخير. مكتب خدمات البلدية، الجنوب.'),
    B('ilse', 'Met een afspraak, uw paspoort en uw huurcontract gaat het heel snel.', 'With an appointment, your passport and your rental contract it all goes very quickly.', 'مع موعد وجواز سفرك وعقد الإيجار يسير كل شيء بسرعة.'),
  ]),
  beat('b_nc6_close', 'ams_boot', [
    B('sanne', 'Je bent ingeschreven, je hebt vrienden, je spreekt Nederlands. Nu ben je echt thuis in Amsterdam, {name}!', 'You’re registered, you have friends, you speak Dutch. Now you’re really at home in Amsterdam, {name}!', 'سجّلت، ولديك أصدقاء، وتتكلّم الهولندية. الآن أنت حقًا في بيتك في أمستردام يا {name}!'),
    B('daan', 'Welkom thuis!', 'Welcome home!', 'أهلًا بك في بيتك!'),
    B('noor', 'En dit is pas het begin. Tot snel!', 'And this is only the beginning. See you soon!', 'وهذه مجرد البداية. إلى اللقاء قريبًا!'),
  ]),
  beat('b_nc7_open', 'ams_boot', [
    B('sanne', '{name}, zaterdag is het Koningsdag! Om acht uur is er feest op de brug, met lampjes en muziek.', '{name}, Saturday is King’s Day! At eight there’s a party on the bridge, with lights and music.', '{name}، السبت هو يوم الملك! في الثامنة هناك حفلة على الجسر، مع أضواء وموسيقى.'),
    B('sanne', 'Daan weet het nog niet. Vertel jij het hem?', 'Daan doesn’t know yet. Will you tell him?', 'دان لا يعرف بعد. هل تخبره أنت؟'),
    B('sanne', 'En trek iets oranjes aan! Lotte heeft van alles.', 'And put something orange on! Lotte has all sorts of things.', 'والبس شيئًا برتقاليًا! لدى لوته كل شيء.'),
  ]),
  beat('b_nc7_close', 'ams_brug', [
    B('daan', 'Nog één liedje! Dit is voor {name}!', 'One more song! This one is for {name}!', 'أغنية أخرى! هذه من أجل {name}!'),
    B('noor', 'Kijk, daar komen de oranje boten!', 'Look, here come the orange boats!', 'انظروا، ها هي القوارب البرتقالية!'),
    B('sanne', 'Wat een avond! Volgend jaar weer, allemaal samen.', 'What an evening! Next year again, all together.', 'يا لها من أمسية! في العام القادم من جديد، كلنا معًا.'),
  ], { ask: 'diary' }),
  beat('b_nc8_open', 'ams_boot', [
    B('sanne', "De foto's van Koningsdag zijn prachtig! Stuur er een naar je familie: PostNL is aan het eind van de straat.", 'The photos of King’s Day are gorgeous! Send one to your family: PostNL is at the end of the street.', 'صور يوم الملك رائعة! أرسل واحدة إلى عائلتك: «بوست إن إل» في آخر الشارع.'),
    B('sanne', 'En op de kade staat een nieuwe jongen met een kaart. Hij zoekt iets, denk ik!', 'And there’s a new guy on the quay with a map. He’s looking for something, I think!', 'وعلى الرصيف شاب جديد معه خريطة. إنه يبحث عن شيء، على ما أظن!'),
  ]),
  beat(NL_EPILOGUE, 'ams_kroeg', [
    B('joop', 'De tafel is klaar, en ik trakteer op bitterballen!', 'The table is ready, and the bitterballen are my treat!', 'الطاولة جاهزة، و«البِترْبالن» على حسابي!'),
    B('tiago', 'Dankzij {name} ken ik de buurt nu ook!', 'Thanks to {name}, I know the neighbourhood now too!', 'بفضل {name} صرت أعرف الحيّ أنا أيضًا!'),
    B('noor', 'Eerst zocht jij de weg. En nu help je anderen!', 'First you were the one looking for the way. And now you help others!', 'في البداية كنت أنت من يبحث عن الطريق. والآن تساعد الآخرين!'),
    B('daan', 'Op {name}! Proost!', 'To {name}! Cheers!', 'نخب {name}! في صحتكم!'),
    B('sanne', 'Je bent een van ons, {name}. En morgen weer gewoon koffie bij Femke!', 'You’re one of us, {name}. And tomorrow just coffee at Femke’s again!', 'أنت واحد منّا يا {name}. وغدًا قهوة عند فيمكه كالعادة!'),
  ]),
  beat('b_dream_step', 'ams_boot', [B('sanne', 'Goed zo! Je bent er bijna.', 'That’s it! You’re almost there.', 'هكذا! اقتربت.')]),
  beat('b_phone_fund', 'ams_boot', [B('sanne', 'Hier, een beetje geld van mij. Je kunt het!', 'Here, a little money from me. You can do it!', 'خذ، قليل من المال مني. ستنجح!')]),
  beat('b_welcome_back', 'ams_boot', [
    B('sanne', 'Daar ben je weer! Leuk je te zien.', 'There you are again! Nice to see you.', 'ها أنت ذا من جديد! سعيدة برؤيتك.'),
    B('sanne', 'We gaan rustig verder.', 'We’ll carry on slowly.', 'سنكمل بهدوء.'),
  ]),
  beat('b_rankup', 'ams_cafe', [B('femke', 'Super gedaan!', 'Great job!', 'عمل رائع!')]),
  beat('b_dream_gift', 'ams_markt', [
    B('jesse', 'Een mooi cadeau! Thuis gaan ze het heerlijk vinden.', 'A lovely present! They’ll love it at home.', 'هدية جميلة! سيحبّونها في البيت.'),
    B('sanne', 'Goede reis naar huis, {name}, en kom snel terug!', 'Safe travels home, {name}, and come back soon!', 'رحلة سعيدة إلى البيت يا {name}، وعد قريبًا!'),
  ]),
  beat('b_dream_friends', 'ams_boot', [
    B('sanne', 'We zijn nu echte vrienden, {name}!', 'We’re real friends now, {name}!', 'نحن الآن أصدقاء حقيقيون يا {name}!'),
    B('noor', 'En volgende week: taalcafé, zoals altijd!', 'And next week: the language café, as always!', 'والأسبوع القادم: مقهى اللغات، كالعادة!'),
  ]),
];
export const NL_BEATS: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));

const step = (id: string, gate: number, pred: DreamStep['pred'], en: string, ar: string): DreamStep => ({ id, gate, pred, text: { en, ar } });

export const NL_DREAMS: DreamDef[] = [
  {
    id: 'gift',
    name: { ja: 'Een cadeau voor thuis', reading: 'Een cadeau voor thuis', en: 'A present for home', ar: 'هدية للبيت' },
    horizon: 'short',
    items: ['ams_wafel_blik'],
    title: 't_dream_gift',
    beat: 'b_dream_gift',
    sticker: 'st_gift',
    defaultFor: ['travel', 'relocation'],
    steps: [
      step('gift_1', 1, { k: 'scenario', id: 'ams_cafe', complete: true }, 'Have your first coffee in Amsterdam', 'قهوتك الأولى في أمستردام'),
      step('gift_2', 1, { k: 'scenario', id: 'ams_markt', complete: true }, 'Find Jesse’s stroopwafel stall at the market', 'العثور على كشك «ستروبفافل» عند يسه في السوق'),
      step('gift_3', 1, { k: 'own', item: 'ams_wafel_blik' }, 'Buy a tin of stroopwafels to take home', 'شراء علبة «ستروبفافل» للبيت'),
    ],
  },
  {
    id: 'friends',
    name: { ja: 'Vrienden in Amsterdam', reading: 'Vrienden in Amsterdam', en: 'Friends in Amsterdam', ar: 'أصدقاء في أمستردام' },
    horizon: 'short',
    items: [],
    title: 't_dream_friends',
    beat: 'b_dream_friends',
    sticker: 'st_friends',
    defaultFor: ['casual', 'work'],
    steps: [
      step('friends_1', 1, { k: 'scenario', id: 'ams_sanne', complete: true }, 'Meet your neighbour', 'التعرّف على جارتك'),
      step('friends_2', 1, { k: 'hearts_count', atLeast: 2, n: 3 }, 'Become good friends with Sanne, Daan and Noor (2 hearts each)', 'صداقة جيدة مع سانه ودان ونور (قلبان لكل منهم)'),
      step('friends_3', 1, { k: 'culture_said', n: 2 }, 'Say 2 Amsterdam phrases from your culture cards', 'عبارتان أمسترداميتان من بطاقاتك الثقافية'),
    ],
  },
];

const title = (id: string, nl: string, en: string, ar: string, source: TitleDef['source']): TitleDef => ({ id, name: { ja: nl, en, ar }, source });
export const NL_TITLES: TitleDef[] = [
  title('t_nieuw_in_amsterdam', 'Nieuw in Amsterdam', 'New in Amsterdam', 'جديد في أمستردام', { kind: 'chapter', n: 1 }),
  title('t_buurtgenoot', 'Buurtgenoot', 'Neighbour', 'ابن الحيّ', { kind: 'chapter', n: 2 }),
  title('t_kaaskenner', 'Kaaskenner', 'Cheese expert', 'خبير الأجبان', { kind: 'chapter', n: 3 }),
  title('t_goede_vriend', 'Goede vriend', 'Good friend', 'صديق طيّب', { kind: 'chapter', n: 4 }),
  title('t_nachtuil', 'Nachtuil', 'Night owl', 'بومة الليل', { kind: 'chapter', n: 5 }),
  title('t_amsterdammer', 'Amsterdammer', 'Amsterdammer', 'أمستردامي', { kind: 'chapter', n: 6 }),
  title('t_dansschoenen', 'Dansschoenen', 'Dancing shoes', 'حذاء الرقص', { kind: 'chapter', n: 7 }),
  title('t_kind_aan_huis', 'Kind aan huis', 'One of the family', 'من أهل البيت', { kind: 'chapter', n: 8 }),
  title('t_dream_gift', 'Gulle gever', 'Generous giver', 'كريم العطاء', { kind: 'dream', id: 'gift' }),
  title('t_dream_friends', 'Vriend voor het leven', 'Friend for life', 'صديق العمر', { kind: 'dream', id: 'friends' }),
];

const card = (id: string, trigger: CultureCard['trigger'], phrase: [string, string, string], en: string, ar: string, more: Partial<CultureCard> = {}): CultureCard => ({ id, trigger, phrase: { ja: phrase[0], en: phrase[1], ar: phrase[2] }, text: { en, ar }, ...more });

export const NL_CULTURE: CultureCard[] = [
  card('cc_gezellig', { on: 'talk_start', ids: ['sanne'] }, ['Gezellig!', 'Lovely and cosy!', 'لطيف ودافئ!'],
    'Gezellig has no one English word: cosy, friendly, nice to be together. A café, an evening with friends, even a busy street can be gezellig. You will hear it every day.',
    'كلمة «خيزيليخ» ليس لها مقابل واحد: دافئ، ودود، جميل أن نكون معًا. المقهى والسهرة مع الأصدقاء وحتى الشارع المزدحم قد يكون «خيزيليخ». كلمة تتردّد كل يوم.', { say: true }),
  card('cc_pinnen', { on: 'payment', ids: ['cafe'] }, ['Pinnen, graag.', 'By card, please.', 'بالبطاقة من فضلك.'],
    'The Dutch pay by card almost everywhere (pinnen, from the PIN). Many shops and every tram take no cash at all: look for the sign 「Wij accepteren alleen pin」.',
    'يدفع الهولنديون بالبطاقة في كل مكان تقريبًا («بينن»). كثير من المحلات وكل الترامات لا تقبل النقد أبدًا، وعلامة ذلك لافتة «نقبل البطاقة فقط».', { say: true }),
  card('cc_inchecken', { on: 'scenario_done', ids: ['ams_gvb'] }, ['Vergeet niet in te checken!', 'Don’t forget to check in!', 'لا تنسَ تسجيل الدخول!'],
    'On Amsterdam’s trams you hold your card to the reader when you get on (inchecken) and again when you get off (uitchecken). Forget to check out and the full fare is charged.',
    'في ترام أمستردام توضع البطاقة على القارئ عند الصعود («إنتشيكن») ومرة أخرى عند النزول («أوتتشيكن»). ونسيان تسجيل الخروج يعني خصم الأجرة كاملة.'),
  card('cc_verkeerd', { on: 'scenario_done', ids: ['ams_cafe'] }, ['Een koffie verkeerd, graag.', 'A milky coffee, please.', 'قهوة بالحليب من فضلك.'],
    'Koffie verkeerd means wrong coffee: more milk than coffee, the wrong way round. With it comes a biscuit, and often a slice of apple pie with whipped cream.',
    '«كوفي فركيرد» تعني القهوة الخاطئة: حليب أكثر من القهوة، بالعكس. ومعها بسكويتة، وغالبًا قطعة فطيرة تفاح بالكريمة.', { say: true }),
  card('cc_proeven', { on: 'scenario_done', ids: ['ams_kaas'] }, ['Mag ik proeven?', 'May I have a taste?', 'هل أستطيع التذوّق؟'],
    'In a Dutch cheese shop you may always taste first. Gouda is sold by age (jong, belegen, oud) and by weight: a pond is 500 grams, a half pond 250.',
    'في متجر الأجبان الهولندي يمكنك التذوّق أولًا دائمًا. تُباع الغاودا حسب عمرها (طرية، متوسطة، معتّقة) وبالوزن: الرطل 500 غرام ونصفه 250.', { say: true }),
  card('cc_stroopwafel', { on: 'scenario_done', ids: ['ams_markt'] }, ['Een verse stroopwafel, graag.', 'A fresh stroopwafel, please.', '«ستروبفافل» طازجة من فضلك.'],
    'A stroopwafel is two thin waffles with caramel syrup in between. Put it on top of your hot coffee for a minute and the syrup turns soft.',
    '«الستروبفافل» فافلتان رقيقتان بينهما شراب الكراميل. وإذا وُضعت فوق القهوة الساخنة دقيقة لان الشراب.'),
  card('cc_patatje', { on: 'scenario_done', ids: ['ams_snackbar'] }, ['Een patatje met, graag.', 'Fries with mayonnaise, please.', 'بطاطا مقلية بالمايونيز من فضلك.'],
    'Patatje met means fries with mayonnaise; patatje oorlog (war) comes with mayonnaise, peanut sauce and onions. The snack bar greets you with 「Zeg het maar!」: tell me.',
    '«باتاتيه مت» بطاطا مقلية بالمايونيز؛ و«باتاتيه أورلوخ» (الحرب) بالمايونيز وصلصة الفول السوداني والبصل. يستقبلك المحل بـ«زيخ هت مار!»، أي: ما طلبك؟', { say: true }),
  card('cc_fiets', { on: 'talk_start', ids: ['daan'] }, ['Heb je een fiets?', 'Do you have a bike?', 'هل عندك درّاجة؟'],
    'Amsterdam has more bikes than people. Bike lanes are red, cyclists have right of way in many places, and every bike needs two locks.',
    'في أمستردام درّاجات أكثر من السكان. ممرّات الدرّاجات حمراء، ولراكبي الدرّاجات الأولوية في أماكن كثيرة، وكل درّاجة بحاجة إلى قفلين.', { say: true }),
  card('cc_je_u', { on: 'talk_start', ids: ['noor'] }, ['Hoe heet jij?', 'What’s your name? (to a friend)', 'ما اسمك؟ (لصديق)'],
    'Dutch has two yous: u for staff, officials and older people, je for friends and people your age. Amsterdam says je quickly, but with u you are never wrong.',
    'في الهولندية صيغتان للمخاطَب: u للموظفين والمسؤولين وكبار السن، وje للأصدقاء ومن في سنّك. أهل أمستردام ينتقلون إلى je بسرعة، لكن صيغة u لا تُعدّ خطأً أبدًا.'),
  // Chapters 4-6
  card('cc_drogist', { on: 'scenario_done', ids: ['ams_drogist'] }, ['Beterschap!', 'Get well soon!', 'أتمنى لك الشفاء العاجل!'],
    'For a headache or a cold the Dutch go to the drogist: paracetamol, throat sweets, nasal spray, without a prescription. The apotheek is for medicine a doctor prescribes. And everyone wishes you Beterschap.',
    'للصداع أو الزكام يذهب الهولنديون إلى «الدروخيست»: باراسيتامول وحلوى للحلق وبخاخ للأنف بلا وصفة. أما الصيدلية فللأدوية التي يصفها الطبيب. والجميع يتمنى لك «Beterschap».', { say: true }),
  card('cc_pannenkoek', { on: 'scenario_done', ids: ['hang_sanne_pannenkoek'] }, ['Met stroop, graag!', 'With syrup, please!', 'مع الشراب الحلو من فضلك!'],
    'Dutch pancakes are big and thin and eaten for dinner as often as for dessert: with apple, bacon or cheese baked in, and stroop (thick syrup) or powdered sugar on top.',
    'الفطائر الهولندية كبيرة ورقيقة وتؤكل عشاءً بقدر ما تؤكل حلوى: يُخبز فيها التفاح أو اللحم المقدّد أو الجبن، ويوضع فوقها شراب «ستروب» الكثيف أو السكر الناعم.', { say: true }),
  card('cc_fietsregels', { on: 'scenario_done', ids: ['hang_daan_vondelpark'] }, ['Ik steek mijn hand uit.', 'I stick my hand out.', 'أمدّ يدي.'],
    'On a Dutch bike you stick your hand out before you turn, keep to the red bike path, never ride on the pavement, and turn your lights on after dark: riding without a light costs a fine.',
    'قواعد الدرّاجة في هولندا: مدّ اليد قبل الانعطاف، والالتزام بممر الدرّاجات الأحمر، وعدم الركوب على الرصيف أبدًا، وتشغيل الأضواء بعد حلول الظلام: الركوب بلا ضوء غرامته مالية.', { say: true }),
  card('cc_verjaardag', { on: 'scenario_done', ids: ['hang_noor_verjaardag'] }, ['Gefeliciteerd met je moeder!', 'Congratulations on your mother!', 'مبروك على والدتك!'],
    'A Dutch birthday is often a circle (kringverjaardag): the guests sit in a ring, and you congratulate not only the one whose birthday it is but everyone in the family: Gefeliciteerd met je moeder!',
    'عيد الميلاد الهولندي كثيرًا ما يكون دائرة: يجلس الضيوف في حلقة، والتهنئة لا تكون لصاحب العيد وحده بل لكل أفراد العائلة: «مبروك على والدتك!».', { say: true }),
  card('cc_bruin_cafe', { on: 'intent', ids: ['ams_kroeg:proost'] }, ['Proost!', 'Cheers!', 'في صحتك!'],
    'A bruin café (brown café) is an old Amsterdam pub with dark wood and walls browned by years of smoke: gezellig, bitterballen with mustard. When glasses clink, say Proost and look each other in the eye. Many cafés now take only cards.',
    'المقهى البنّي حانة قديمة في أمستردام، خشبها داكن وجدرانها بُنّية من دخان السنين: «خيزيليخ»، و«بِترْبالن» بالخردل. عند قرع الكؤوس تُقال «Proost» مع النظر في العينين. وكثير من المقاهي اليوم تقبل البطاقة فقط.', { say: true, adultOnly: true }),
  card('cc_inschrijven', { on: 'scenario_done', ids: ['ams_gemeente'] }, ['Ik wil me inschrijven.', 'I’d like to register.', 'أودّ التسجيل.'],
    'Everyone who comes to live in the Netherlands registers at the gemeente (the town hall) and gets a BSN, the citizen service number, needed for work, a bank account and the doctor. Book an appointment online and bring your passport and rental contract.',
    'كل من يأتي للعيش في هولندا يسجّل في البلدية ويحصل على رقم الخدمة المدنية (BSN)، وهو ضروري للعمل وفتح حساب مصرفي والطبيب. الموعد يُحجز على الإنترنت، ومعه جواز السفر وعقد الإيجار.', { say: true }),
  // Dutch step 6: the clothes shop, the post counter, the flower stall
  card('cc_kleding', { on: 'scenario_done', ids: ['ams_kleding'] }, ['Mag ik dit passen?', 'May I try this on?', 'هل يمكنني قياس هذا؟'],
    'Second-hand is normal in Amsterdam. Once a year, on King’s Day (27 April), the whole country sells its old things in the street: the vrijmarkt, where everybody wears something orange. And on Thursdays the shops stay open until nine: koopavond.',
    'شراء المستعمل أمر عادي في أمستردام. ومرةً في السنة، في يوم الملك (27 أبريل)، يبيع البلد كله أغراضه القديمة في الشارع: «فرايماركت»، والجميع يلبس شيئًا برتقاليًا. ويوم الخميس تبقى المحلات مفتوحة حتى التاسعة: «كوبآفوند».', { say: true }),
  card('cc_post', { on: 'scenario_done', ids: ['ams_post'] }, ['Ik wil graag een kaart versturen.', 'I’d like to send a postcard, please.', 'أودّ إرسال بطاقة بريدية من فضلك.'],
    'The letter boxes of PostNL are orange and have two slots: one for the postcodes nearby, one for everywhere else (overige bestemmingen), which includes home. Its counters are often inside another shop, such as a supermarket or a bookshop.',
    'صناديق «بوست إن إل» برتقالية ولها فتحتان: واحدة للرموز البريدية القريبة، وأخرى لكل ما عداها («overige bestemmingen»)، ومنها رسائل الخارج. وكثيرًا ما يكون مكتب البريد داخل محل آخر، مثل سوبرماركت أو مكتبة.', { say: true }),
  card('cc_tulpen', { on: 'scenario_done', ids: ['ams_bloemen'] }, ['Een bos tulpen, graag.', 'A bunch of tulips, please.', 'باقة توليب من فضلك.'],
    'The tulip came to Holland from the Ottoman Empire, and its name comes from a word for turban. A bunch on the table is as normal as bread, and flowers are always right when you visit somebody. In January, on National Tulip Day, everyone may pick a bunch for free in the middle of Amsterdam.',
    'جاء التوليب إلى هولندا من الدولة العثمانية، واسمه من كلمة تعني العمامة. باقة على الطاولة أمر عادي كالخبز، والزهور هدية مناسبة دائمًا عند زيارة أحد. وفي يناير، في يوم التوليب الوطني، يقطف الجميع باقة مجانًا في وسط أمستردام.', { say: true }),
  // Dutch step 7: Chapters 7 and 8
  card('cc_afspreken', { on: 'scenario_done', ids: ['ams_uitnodigen'] }, ['Zullen we zaterdag afspreken?', 'Shall we meet on Saturday?', 'هل نلتقي يوم السبت؟'],
    'The Dutch plan their evenings weeks ahead: 「Zullen we afspreken?」, and out comes the diary. Being on time is polite, and 「half negen」 is half past eight, not half past nine.',
    'يخطّط الهولنديون لأمسياتهم قبل أسابيع: «Zullen we afspreken?»، ثم تُفتح المفكّرة. والوصول في الموعد من الأدب، و«half negen» تعني الثامنة والنصف، لا التاسعة والنصف.', { say: true }),
  card('cc_koningsdag', { on: 'scenario_done', ids: ['ams_koningsdag'] }, ['Fijne Koningsdag!', 'Happy King’s Day!', 'يوم ملك سعيد!'],
    'On 27 April, the king’s birthday, the whole country dresses in orange: his family is the House of Orange. Everybody may sell old things in the street without a permit, boats full of people fill the canals, and there is an orange pastry with your coffee, the oranjetompouce.',
    'في 27 أبريل، عيد ميلاد الملك، يلبس البلد كله البرتقالي، فعائلته هي بيت «أورانيه» (البرتقالي). وللجميع أن يبيعوا أغراضهم القديمة في الشارع بلا تصريح، وتمتلئ القنوات بقوارب الناس، ومع القهوة حلوى برتقالية: «أورانيه تومبوس».', { say: true }),
  card('cc_de_weg', { on: 'scenario_done', ids: ['ams_weg'] }, ['Sorry, waar is de markt?', 'Excuse me, where is the market?', 'عفوًا، أين السوق؟'],
    'To ask the way, start with 「Sorry」 or 「Mag ik iets vragen?」. The answer is quick and practical: 「Rechtdoor en dan links」, often with a bridge in it. The canals run in half circles around the centre, so after two corners everybody is lost once.',
    'للسؤال عن الطريق، تكون البداية بـ«Sorry» أو «Mag ik iets vragen?». والجواب سريع وعملي: «Rechtdoor en dan links»، وكثيرًا ما يكون فيه جسر. تلتفّ القنوات حول المركز في أنصاف دوائر، فيتوه الجميع مرة بعد منعطفين.', { say: true }),
  card('cc_reserveren', { on: 'scenario_done', ids: ['ams_reserveren'] }, ['Heb je een tafel voor vier?', 'Do you have a table for four?', 'هل لديك طاولة لأربعة؟'],
    'The Dutch eat early: dinner at home is at six, and in a restaurant between six and eight. Many kitchens close at nine or ten. At the end it is quite normal that everybody pays for themselves.',
    'يأكل الهولنديون باكرًا: العشاء في البيت في السادسة، وفي المطعم بين السادسة والثامنة. وكثير من المطابخ يغلق في التاسعة أو العاشرة. وفي النهاية من الطبيعي تمامًا أن يدفع كل شخص عن نفسه.', { say: true }),
];

export const NL_DAILY: DailyTemplate[] = [
  { id: 'g_conv2', slot: 'speak', counter: 'conv_distinct', target: 2, text: { en: 'Finish 2 different conversations', ar: 'إنهاء محادثتين مختلفتين' } },
  { id: 'g_indep6', slot: 'speak', counter: 'indep_lines', target: 6, text: { en: 'Say 6 lines in your own words', ar: '6 جمل بكلماتك أنت' } },
  { id: 'g_newphrase2', slot: 'speak', counter: 'new_intents', target: 2, text: { en: 'Use 2 new ways of saying things', ar: 'طريقتان جديدتان للتعبير' } },
  { id: 'g_buy', slot: 'do', counter: 'purchase', target: 1, requires: { chapter: 1 }, text: { en: 'Buy something in Dutch', ar: 'شراء شيء باللغة الهولندية' } },
  { id: 'g_friend', slot: 'do', counter: 'friend_contact', target: 1, requires: { chapter: 2, friends: true }, text: { en: 'Spend time with a friend', ar: 'وقت مع صديق' } },
  { id: 'g_place', slot: 'do', counter: 'places_distinct', target: 2, text: { en: 'Talk to people in 2 different places', ar: 'أحاديث في مكانين مختلفين' } },
  { id: 'g_shift', slot: 'do', counter: 'shift_good', target: 1, requires: { job: true }, text: { en: 'Finish a shift', ar: 'إنهاء وردية' } },
  { id: 'g_review8', slot: 'review', counter: 'review_checked', target: 8, requires: { vocabCards: true }, text: { en: 'Review 8 words that are due', ar: 'مراجعة 8 كلمات مستحقة' } },
  { id: 'g_culture', slot: 'review', counter: 'culture_new', target: 1, requires: { unseenCulture: true }, text: { en: 'Learn one new thing about Amsterdam', ar: 'شيء جديد عن أمستردام' } },
];

export const NL_WORD_TAGS: Record<string, string[]> = {
  transport: ['tram', 'uurkaart', 'dagkaart', 'fiets', 'fietsen', 'reis'],
  numbers: ['één', 'twee', 'drie', 'vier', 'twaalf'],
  cafe: ['koffie', 'thee', 'appeltaart', 'slagroom', 'chocolademelk'],
};
