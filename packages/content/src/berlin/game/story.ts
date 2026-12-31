// Berlin's story, Chapters 1-8: arriving in the Kiez, getting around it, a Sunday at the Mauerpark flea market (German step 2); then
// good friends and a cold (the Apotheke), going out (hang-outs, the Kneipe) and arriving for real (the Anmeldung at the Bürgeramt) (German
// step 5); then the Kiezfest in Mauerpark, a newcomer who asks the way and the dinner that ends the story (German step 8). The beats (German lines, every word in the German dictionary), two dreams, the titles, the culture cards, the daily goals and
// the word tags.
// The pace is free (`storyPace`): a chapter can follow the last one on the same day, the whole street is open from the first day, and the
// story's own goals are people and places anybody reaches by tapping suggestions. What needs a word saved, a line of one's own, stars or
// hearts is a bonus goal: it pays by itself and the story never waits for it (content/test/story-day.test.ts plays all eight chapters so).
import type { Beat, BeatLine, ChapterDef, ChapterOpen, CultureCard, DailyTemplate, DreamDef, DreamStep, PartyDef, TitleDef } from '@lw/game';

const o = (kind: ChapterOpen['kind'], id: string): ChapterOpen => ({ kind, id });

/** the closing of the last chapter (8): the end of the story, then Free Walk */
export const DE_EPILOGUE = 'b_bc8_close';

export const DE_CHAPTERS: ChapterDef[] = [
  {
    n: 1,
    title: { ja: 'Willkommen in Berlin', en: 'Welcome to Berlin', ar: 'أهلًا بك في برلين' },
    minDays: 1,
    reward: 3000,
    rewardTitle: 't_neu_in_berlin',
    rewardCulture: ['cc_sie_du'],
    // the whole Kiez is open from the first day: only the Bürgeramt asks for an appointment (Chapter 6)
    opens: [
      ...['berlin_wg', 'berlin_bakery', 'berlin_spaeti', 'berlin_doener', 'berlin_ubahn', 'berlin_hof', 'berlin_flohmarkt', 'berlin_cafe', 'berlin_apotheke', 'berlin_kneipe', 'berlin_kleidung', 'berlin_post', 'berlin_eis'].map((id) => o('place', id)),
      ...['bakery', 'spaeti', 'doener', 'ubahn', 'flohmarkt', 'apotheke', 'kneipe', 'kleidung', 'post', 'eis'].map((id) => o('shop', id)),
      o('feature', 'prepare'),
      o('feature', 'culture'),
    ],
    beats: { open: 'b_bc1_open', close: 'b_bc1_close' },
    objectives: [
      {
        id: 'bc1_1',
        pred: { k: 'scenario', id: 'berlin_lena', complete: true },
        text: { en: 'Meet Lena, your flatmate', ar: 'التعرّف على لينا، شريكتك في السكن' },
        hint: { en: 'Lena is in the WG kitchen. Tell her your name.', ar: 'لينا في مطبخ السكن: التعريف باسمك.' },
        pin: { friend: 'lena' },
      },
      {
        id: 'bc1_2',
        pred: { k: 'scenario', id: 'berlin_bakery', complete: true },
        text: { en: 'Buy breakfast at the bakery', ar: 'شراء الفطور من المخبز' },
        hint: { en: 'Jana’s bakery is on the corner. Brötchen, bitte!', ar: 'مخبز يانا على الناصية. Brötchen, bitte!' },
        pin: { place: 'berlin_bakery' },
      },
      {
        id: 'bc1_5',
        pred: { k: 'scenario', id: 'berlin_spaeti', complete: true },
        text: { en: 'Buy something to drink at Murat’s Späti', ar: 'شراء مشروب من «شبيتي» مراد' },
        hint: { en: 'Murat is at the till: Eine Club-Mate, bitte.', ar: 'مراد عند الصندوق: Eine Club-Mate, bitte.' },
        pin: { place: 'berlin_spaeti' },
      },
      {
        id: 'bc1_3',
        pred: { k: 'words_saved', n: 5 },
        text: { en: 'Save 5 words to your notebook', ar: 'حفظ 5 كلمات في دفترك' },
        hint: { en: 'Tap a word in any German line, then save it.', ar: 'ضغطة على كلمة في أي جملة ألمانية، ثم حفظها.' },
        bonus: 500,
      },
      {
        id: 'bc1_4',
        pred: { k: 'say_new', n: 3 },
        text: { en: 'Say 3 different new words yourself in conversations', ar: 'نطق 3 كلمات جديدة مختلفة بنفسك في المحادثات' },
        hint: { en: 'Type or say a word yourself instead of tapping a suggestion.', ar: 'كتابة كلمة أو نطقها بنفسك، بدل الضغط على اقتراح.' },
        bonus: 500,
      },
    ],
  },
  {
    n: 2,
    title: { ja: 'Mein Kiez', en: 'My neighbourhood', ar: 'حيّي' },
    minDays: 1,
    reward: 3000,
    rewardTitle: 't_kiez',
    rewardCulture: ['cc_mit_allem'],
    opens: [
      o('feature', 'friends'),
      o('job', 'job_spaeti'),
      o('interaction', 'murat_shift'),
    ],
    beats: { open: 'b_bc2_open', close: 'b_bc2_close' },
    objectives: [
      {
        id: 'bc2_1',
        pred: { k: 'scenario', id: 'berlin_kofi', complete: true },
        text: { en: 'Meet Kofi, your neighbour', ar: 'التعرّف على كوفي، جارك' },
        hint: { en: 'Kofi is fixing a bike in the courtyard.', ar: 'كوفي يصلح درّاجة في الفناء.' },
        pin: { friend: 'kofi' },
      },
      {
        id: 'bc2_2',
        pred: { k: 'scenario', id: 'berlin_doener', complete: true },
        text: { en: 'Order a Döner just the way you like it', ar: 'طلب دونر على ذوقك' },
        hint: { en: 'Mit allem? Und scharf? Emre will ask.', ar: 'Mit allem? Und scharf? سيسألك أمره.' },
        pin: { place: 'berlin_doener' },
      },
      {
        id: 'bc2_3',
        pred: { k: 'scenario', id: 'berlin_ubahn', complete: true },
        text: { en: 'Buy a ticket for the U-Bahn', ar: 'شراء تذكرة للمترو' },
        hint: { en: 'Sabine is at the BVG counter in the station.', ar: 'زابينه عند شبّاك هيئة النقل في المحطة.' },
        pin: { place: 'berlin_ubahn' },
      },
      {
        id: 'bc2_4',
        pred: { k: 'purchases', n: 4 },
        text: { en: 'Buy 4 things by talking in German', ar: 'شراء 4 أشياء بالحديث بالألمانية' },
      },
      {
        id: 'bc2_5',
        pred: { k: 'shift', job: 'job_spaeti', n: 1, minAcc: 0.6 },
        text: { en: 'Work your first shift at the Späti (all 5 customers)', ar: 'أول وردية في «الشبيتي» (الزبائن الخمسة جميعهم)' },
        hint: { en: 'Murat needs help at the till in the evenings. Talk to him at the Späti.', ar: 'يحتاج مراد إلى مساعدة عند الصندوق في المساء، والحديث معه في «الشبيتي».' },
        pin: { place: 'berlin_spaeti' },
      },
    ],
  },
  {
    n: 3,
    title: { ja: 'Sonntag im Mauerpark', en: 'Sunday in Mauerpark', ar: 'الأحد في «ماورپارك»' },
    minDays: 1,
    reward: 4000,
    rewardTitle: 't_flohmarkt',
    rewardCulture: ['cc_bargeld'],
    opens: [o('feature', 'gift'), o('interaction', 'lena_gift'), o('interaction', 'kofi_gift'), o('interaction', 'jonas_gift')],
    beats: { open: 'b_bc3_open', close: 'b_bc3_close' },
    objectives: [
      {
        id: 'bc3_1',
        pred: { k: 'scenario', id: 'berlin_jonas', complete: true },
        text: { en: 'Meet Jonas at the language exchange', ar: 'لقاء يوناس في جلسة تبادل اللغة' },
        hint: { en: 'Jonas is waiting at the café in Neukölln.', ar: 'يوناس ينتظرك في المقهى في نويكولن.' },
        pin: { friend: 'jonas' },
      },
      {
        id: 'bc3_2',
        pred: { k: 'scenario', id: 'berlin_flohmarkt', steps: ['haggle'] },
        text: { en: 'Haggle at the flea market', ar: 'مساومة في سوق البرغوث' },
        hint: { en: 'Ask Greta: Geht es ein bisschen billiger?', ar: 'سؤال لغريتا: Geht es ein bisschen billiger?' },
        pin: { place: 'berlin_flohmarkt' },
      },
      {
        id: 'bc3_5',
        pred: { k: 'scenario', id: 'smalltalk_lena', complete: true },
        text: { en: 'Have a chat with Lena', ar: 'دردشة مع لينا' },
        hint: { en: 'Say hello, answer her question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤالها، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'lena' },
      },
      {
        id: 'bc3_3',
        pred: { k: 'culture', n: 5 },
        text: { en: 'Collect 5 Berlin culture cards', ar: 'جمع 5 بطاقات ثقافية عن برلين' },
      },
      {
        id: 'bc3_4',
        pred: { k: 'stars', atLeast: 2, n: 4 },
        text: { en: 'Get 2 stars in 4 different shop conversations', ar: 'نجمتان في 4 محادثات متاجر مختلفة' },
        bonus: 500,
      },
    ],
  },
  {
    n: 4,
    title: { ja: 'Gute Freunde', en: 'Good friends', ar: 'أصدقاء طيّبون' },
    minDays: 1,
    reward: 4000,
    rewardTitle: 't_gute_freunde',
    opens: [
      o('interaction', 'lena_hang'),
      o('interaction', 'kofi_hang'),
      o('interaction', 'jonas_hang'),
    ],
    beats: { open: 'b_bc4_open', close: 'b_bc4_close' },
    objectives: [
      {
        id: 'bc4_3',
        pred: { k: 'scenario', id: 'berlin_apotheke', complete: true },
        text: { en: 'Get something for your cold at the Apotheke', ar: 'شراء دواء لنزلة البرد من الصيدلية' },
        hint: { en: 'Say what hurts: Ich habe Halsschmerzen.', ar: 'ما يؤلمك: Ich habe Halsschmerzen.' },
        pin: { place: 'berlin_apotheke' },
      },
      {
        id: 'bc4_1',
        pred: { k: 'scenario', id: 'smalltalk_kofi', complete: true },
        text: { en: 'Have a chat with Kofi', ar: 'دردشة مع كوفي' },
        hint: { en: 'Say hello, answer his question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤاله، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'kofi' },
      },
      {
        id: 'bc4_5',
        pred: { k: 'scenario', id: 'smalltalk_jonas', complete: true },
        text: { en: 'Have a chat with Jonas', ar: 'دردشة مع يوناس' },
        hint: { en: 'Say hello, answer his question, react. A chat a day with a friend counts.', ar: 'تحية، ثم إجابة عن سؤاله، ثم تعليق. تُحتسب دردشة واحدة يوميًا مع كل صديق.' },
        pin: { friend: 'jonas' },
      },
      {
        id: 'bc4_2',
        pred: { k: 'gift', n: 1 },
        text: { en: 'Give a friend a present', ar: 'تقديم هدية لصديق' },
        hint: { en: 'Buy something they like (a Pfannkuchen for Lena?), then: Ich habe … für dich!', ar: 'شراء شيء يحبه الصديق (دونات للينا؟)، ثم: Ich habe … für dich!' },
        pin: { friend: 'lena' },
      },
      {
        id: 'bc4_4',
        pred: { k: 'hearts_count', atLeast: 3, n: 1 },
        text: { en: 'Become close friends with someone (3 hearts)', ar: 'صداقة قريبة مع أحدهم (3 قلوب)' },
        bonus: 1000,
        hint: { en: 'Chat with the same friend on different days, and give a present they like.', ar: 'دردشة مع الصديق نفسه في أيام مختلفة، وهدية يحبها.' },
      },
    ],
  },
  {
    n: 5,
    title: { ja: 'Ausgehen', en: 'Going out', ar: 'الخروج' },
    minDays: 1,
    reward: 5000,
    rewardTitle: 't_nachteule',
    opens: [],
    beats: { open: 'b_bc5_open', close: 'b_bc5_close' },
    objectives: [
      {
        id: 'bc5_5',
        pred: { k: 'gift', friend: 'jonas', n: 1 },
        text: { en: 'Bring Jonas a little present for tonight', ar: 'هدية صغيرة ليوناس قبل سهرة الليلة' },
        hint: { en: 'A record from Greta’s stall is his favourite: Ich habe eine Schallplatte für dich!', ar: 'أسطوانة من كشك غريتا هي المفضّلة عنده: Ich habe eine Schallplatte für dich!' },
        pin: { friend: 'jonas' },
      },
      {
        id: 'bc5_6',
        pred: { k: 'shift', job: 'job_spaeti', n: 2, minAcc: 0.6 },
        text: { en: 'Work another shift at the Späti', ar: 'وردية أخرى في «الشبيتي»' },
        hint: { en: 'It pays for the evening. Murat is at the Späti.', ar: 'أجرها يكفي لسهرة الليلة، ومراد في «الشبيتي».' },
        pin: { place: 'berlin_spaeti' },
      },
      {
        id: 'bc5_2',
        pred: { k: 'scenario', id: 'berlin_kneipe', complete: true },
        text: { en: 'An evening at the Kneipe: order, say Prost, pay', ar: 'أمسية في الحانة: طلب، ثم «Prost»، ثم الدفع' },
        hint: { en: 'Zum Eck takes cash only. Zahlen, bitte!', ar: 'حانة «تسوم إك» تقبل النقد فقط. Zahlen, bitte!' },
        pin: { place: 'berlin_kneipe' },
      },
      {
        id: 'bc5_1',
        pred: { k: 'hangout', n: 1 },
        text: { en: 'Hang out with a friend', ar: 'وقت مع صديق' },
        bonus: 1000,
        hint: { en: 'A friend at 3 hearts has time: cake with Lena, a bike with Kofi, a game with Jonas.', ar: 'الصديق ذو القلوب الثلاثة لديه وقت: كعكة مع لينا، أو درّاجة مع كوفي، أو لعبة مع يوناس.' },
      },
      {
        id: 'bc5_3',
        pred: { k: 'culture_said', n: 3 },
        text: { en: 'Say 3 Berlin phrases from your culture cards', ar: '3 عبارات برلينية من بطاقاتك الثقافية' },
        bonus: 500,
      },
      {
        id: 'bc5_4',
        pred: { k: 'stars', atLeast: 2, n: 6 },
        text: { en: 'Get 2 stars in 6 different conversations', ar: 'نجمتان في 6 محادثات مختلفة' },
        bonus: 1000,
      },
    ],
  },
  {
    n: 6,
    title: { ja: 'Angekommen', en: 'Arrived', ar: 'وصلت' },
    minDays: 1,
    reward: 6000,
    rewardTitle: 't_angekommen',
    opens: [o('place', 'berlin_buergeramt'), o('interaction', 'krause_desk')],
    beats: { open: 'b_bc6_open', close: 'b_bc6_close' },
    objectives: [
      {
        id: 'bc6_1',
        pred: { k: 'scenario', id: 'berlin_buergeramt', complete: true },
        text: { en: 'Register your address at the Bürgeramt (the Anmeldung)', ar: 'تسجيل عنوانك في مكتب شؤون المواطنين («الأنميلدونغ»)' },
        hint: { en: 'Herr Krause wants your passport and your new address: Ich möchte mich anmelden.', ar: 'السيد كراوزه يريد جواز سفرك وعنوانك الجديد: Ich möchte mich anmelden.' },
        pin: { place: 'berlin_buergeramt' },
      },
      {
        id: 'bc6_5',
        pred: { k: 'gift', friend: 'kofi', n: 1 },
        text: { en: 'Thank Kofi with a present', ar: 'هدية شكر لكوفي' },
        hint: { en: 'A Döner from Emre, or an old camera from the flea market? Then: Ich habe … für dich!', ar: 'دونر من عند أمره، أو كاميرا قديمة من سوق البرغوث؟ ثم: Ich habe … für dich!' },
        pin: { friend: 'kofi' },
      },
      {
        id: 'bc6_6',
        pred: { k: 'purchases', n: 12 },
        text: { en: 'Shop for your housewarming party: 12 purchases in German in all', ar: 'التسوّق لحفلة البيت: 12 عملية شراء بالألمانية في المجموع' },
        hint: { en: 'Everything you have bought by talking counts, from your first breakfast on.', ar: 'يُحتسب كل ما اشتريته بالحديث منذ فطورك الأول.' },
      },
      {
        id: 'bc6_2',
        pred: { k: 'hearts_count', atLeast: 4, n: 1 },
        text: { en: 'Become best friends with someone (4 hearts)', ar: 'صداقة متينة مع أحدهم (4 قلوب)' },
        bonus: 1500,
      },
      {
        id: 'bc6_3',
        pred: { k: 'hangout', n: 3 },
        text: { en: 'Hang out 3 times with your friends', ar: 'وقت مع الأصدقاء 3 مرات' },
        bonus: 1500,
      },
      {
        id: 'bc6_4',
        pred: { k: 'words_known', n: 40 },
        text: { en: 'Know 40 words (reviewed at least once)', ar: 'معرفة 40 كلمة (مراجعة مرة على الأقل)' },
        hint: { en: 'Review the words in your notebook.', ar: 'مراجعة الكلمات في دفترك.' },
        bonus: 1500,
      },
    ],
  },
  // German step 8: the party in Mauerpark, then the dinner that ends the story
  {
    n: 7,
    title: { ja: 'Das Kiezfest', en: 'The neighbourhood party', ar: 'حفلة الحيّ' },
    minDays: 1,
    reward: 7000,
    rewardTitle: 't_tanzbein',
    opens: [o('interaction', 'kofi_fest'), o('interaction', 'jonas_fest')],
    beats: { open: 'b_bc7_open', close: 'b_bc7_close' },
    objectives: [
      {
        id: 'bc7_1',
        pred: { k: 'scenario', id: 'berlin_einladen', complete: true },
        text: { en: 'Invite Kofi to the Kiezfest', ar: 'دعوة كوفي إلى حفلة الحيّ' },
        hint: { en: 'The poster says: Saturday, seven o’clock, Mauerpark. Then: Kommst du zum Kiezfest?', ar: 'على الملصق: السبت، السابعة، «ماورپارك». ثم: Kommst du zum Kiezfest?' },
        pin: { friend: 'kofi' },
      },
      {
        id: 'bc7_2',
        pred: { k: 'own', category: 'clothing' },
        text: { en: 'Find something to wear at Lieblingsstück', ar: 'شراء شيء للّبس من «ليبلينغسشتوك»' },
        hint: { en: 'Pauline’s shop, at the east end of the street: Ich suche einen Pullover. A cap or a scarf will do too.', ar: 'متجر باولينه، في آخر الشارع شرقًا: Ich suche einen Pullover. وتكفي أيضًا قبعة أو وشاح.' },
        pin: { place: 'berlin_kleidung' },
      },
      {
        id: 'bc7_3',
        pred: { k: 'purchases', n: 16 },
        text: { en: 'Shop for the party: 16 purchases in German in all', ar: 'التسوّق للحفلة: 16 عملية شراء بالألمانية في المجموع' },
        hint: { en: 'Everything you have bought by talking counts, from your first breakfast on.', ar: 'يُحتسب كل ما اشتريته بالحديث منذ فطورك الأول.' },
      },
      {
        id: 'bc7_4',
        pred: { k: 'scenario', id: 'berlin_kiezfest', complete: true },
        text: { en: 'Enjoy the Kiezfest with Jonas', ar: 'الاستمتاع بحفلة الحيّ مع يوناس' },
        hint: { en: 'He is in Mauerpark, under the lights. At the end: Auf die Freundschaft!', ar: 'يوناس في «ماورپارك» تحت الأضواء. وفي النهاية: Auf die Freundschaft!' },
        pin: { friend: 'jonas' },
      },
      { id: 'bc7_5', pred: { k: 'culture_said', n: 5 }, text: { en: 'Say 5 Berlin phrases from your culture cards', ar: '5 عبارات برلينية من بطاقاتك الثقافية' }, bonus: 1000 },
      { id: 'bc7_6', pred: { k: 'hearts_count', atLeast: 3, n: 2 }, text: { en: 'Become close friends with two people (3 hearts each)', ar: 'صداقة قريبة مع شخصين (3 قلوب لكل منهما)' }, bonus: 1500 },
      { id: 'bc7_7', pred: { k: 'hangout', n: 4 }, text: { en: 'Hang out 4 times with your friends', ar: 'وقت مع الأصدقاء 4 مرات' }, bonus: 1500 },
    ],
  },
  {
    n: 8,
    title: { ja: 'Teil vom Kiez', en: 'Part of the Kiez', ar: 'جزء من الحيّ' },
    minDays: 1,
    reward: 8000,
    rewardTitle: 't_urgestein',
    opens: [o('place', 'berlin_ecke'), o('interaction', 'camila_weg'), o('interaction', 'uwe_tisch')],
    beats: { open: 'b_bc8_open', close: DE_EPILOGUE },
    objectives: [
      {
        id: 'bc8_1',
        pred: { k: 'scenario', id: 'berlin_post', complete: true },
        text: { en: 'Send your family something from the post office', ar: 'إرسال شيء إلى عائلتك من مكتب البريد' },
        hint: { en: 'A postcard is enough: Ich möchte eine Postkarte verschicken. The post office is next to Lieblingsstück.', ar: 'تكفي بطاقة بريدية: Ich möchte eine Postkarte verschicken. مكتب البريد بجانب «ليبلينغسشتوك».' },
        pin: { place: 'berlin_post' },
      },
      {
        id: 'bc8_2',
        pred: { k: 'scenario', id: 'berlin_weg', complete: true },
        text: { en: 'Show the newcomer on the street the way', ar: 'وصف الطريق للوافدة الجديدة في الشارع' },
        hint: { en: 'The post office: Geradeaus und dann links.', ar: 'مكتب البريد: Geradeaus und dann links.' },
        pin: { place: 'berlin_ecke' },
      },
      {
        id: 'bc8_3',
        pred: { k: 'scenario', id: 'berlin_reservieren', complete: true },
        text: { en: 'Book a table for five at Zum Eck', ar: 'حجز طاولة لخمسة أشخاص في «تسوم إك»' },
        hint: { en: 'Ich möchte einen Tisch reservieren. Uwe will ask how many, which day and what time.', ar: 'Ich möchte einen Tisch reservieren. سيسأل أوفه عن العدد واليوم والساعة.' },
        pin: { place: 'berlin_kneipe' },
      },
      {
        id: 'bc8_4',
        pred: { k: 'words_known', n: 80 },
        text: { en: 'Know 80 words (reviewed at least once)', ar: 'معرفة 80 كلمة (مراجعة مرة على الأقل)' },
        hint: { en: 'Review the words in your notebook.', ar: 'مراجعة الكلمات في دفترك.' },
        bonus: 2000,
      },
      { id: 'bc8_5', pred: { k: 'stars', atLeast: 2, n: 10 }, text: { en: 'Get 2 stars in 10 different conversations', ar: 'نجمتان في 10 محادثات مختلفة' }, bonus: 2000 },
      { id: 'bc8_6', pred: { k: 'hearts_count', atLeast: 4, n: 2 }, text: { en: 'Become best friends with two people (4 hearts each)', ar: 'صداقة متينة مع شخصين (4 قلوب لكل منهما)' }, bonus: 2000 },
    ],
  },
];

/** The street party of Chapter 7, in Mauerpark: Jonas is the host, Kofi plays the drums, Lena has baked an apple cake; it is back every Saturday. */
export const DE_PARTY: PartyDef = {
  chapter: 7,
  scenario: 'berlin_kiezfest',
  host: 'jonas',
  guests: ['kofi', 'lena'],
  beat: 'b_bc7_close',
  fireworks: true,
  returns: 'saturdays',
  starts: { en: 'It’s Saturday evening: the party in Mauerpark has begun!', ar: 'مساء السبت: بدأت الحفلة في «ماورپارك»!' },
  back: { en: 'It’s Saturday: there’s a party in Mauerpark!', ar: 'اليوم السبت: حفلة في «ماورپارك»!' },
};

const B = (who: string, ja: string, en: string, ar: string): BeatLine => ({ who, line: { ja, en, ar } });
const beat = (id: string, place: string, lines: BeatLine[], more: Partial<Beat> = {}): Beat => ({ id, place, lines, ...more });

const BEATS: Beat[] = [
  beat('b_bc1_open', 'berlin_spaeti', [
    B('murat', 'Hallo! Sind Sie neu hier? Willkommen im Kiez!', 'Hello! Are you new here? Welcome to the neighbourhood!', 'أهلًا! هل أنت جديد هنا؟ أهلًا بك في الحيّ!'),
    B('murat', 'Die WG ist da drüben, im dritten Stock.', 'The flat share is over there, on the third floor.', 'السكن المشترك هناك، في الطابق الثالث.'),
    B('murat', 'Und morgen früh: Brötchen bei Jana, an der Ecke!', 'And tomorrow morning: rolls at Jana’s, on the corner!', 'وصباح الغد: خبز من عند يانا، على الناصية!'),
  ]),
  beat(
    'b_bc1_close',
    'berlin_wg',
    [
      B('lena', 'Gut gemacht, {name}! Du sprichst schon ein bisschen Deutsch.', 'Well done, {name}! You already speak a little German.', 'أحسنت يا {name}! أنت تتكلّم قليلًا من الألمانية بالفعل.'),
      B('lena', 'Was ist dein Traum hier in Berlin?', 'What is your dream here in Berlin?', 'ما هو حلمك هنا في برلين؟'),
    ],
    { ask: 'dream' },
  ),
  beat('b_bc2_open', 'berlin_hof', [
    B('lena', 'Unten im Hof wohnt Kofi. Er repariert Fahrräder.', 'Kofi lives downstairs by the courtyard. He fixes bikes.', 'كوفي يسكن في الأسفل عند الفناء. يصلح الدرّاجات.'),
    B('lena', 'Und Emre macht den besten Döner im Kiez!', 'And Emre makes the best Döner in the neighbourhood!', 'وأمره يصنع أفضل دونر في الحيّ!'),
  ]),
  beat('b_bc2_close', 'berlin_wg', [B('lena', 'Super, {name}! Jetzt kennst du den Kiez.', 'Great, {name}! Now you know the neighbourhood.', 'رائع يا {name}! الآن تعرف الحيّ.')], { ask: 'diary' }),
  beat('b_bc3_open', 'berlin_flohmarkt', [
    B('lena', 'Am Sonntag ist fast alles zu. Aber der Flohmarkt im Mauerpark ist offen!', 'On Sundays almost everything is closed. But the flea market in Mauerpark is open!', 'يوم الأحد يكون كل شيء تقريبًا مغلقًا. لكن سوق البرغوث في «ماورپارك» مفتوح!'),
    B('lena', 'Komm, wir gehen zusammen!', 'Come on, let’s go together!', 'تعال، لنذهب معًا!'),
  ]),
  beat('b_bc3_close', 'berlin_wg', [
    B('lena', 'Was für ein Monat, {name}! Bäckerei, Späti, Döner, U-Bahn und Flohmarkt.', 'What a month, {name}! Bakery, Späti, Döner, U-Bahn and flea market.', 'يا له من شهر يا {name}! المخبز و«الشبيتي» والدونر والمترو وسوق البرغوث.'),
    B('lena', 'Und jetzt hast du drei Freunde in Berlin.', 'And now you have three friends in Berlin.', 'والآن لديك ثلاثة أصدقاء في برلين.'),
  ]),
  beat('b_bc4_open', 'berlin_wg', [
    B('lena', 'Du klingst erkältet, {name}! Die Apotheke ist gleich um die Ecke.', 'You sound like you have a cold, {name}! The pharmacy is just round the corner.', 'يبدو أنك مصاب بالزكام يا {name}! الصيدلية قريبة، عند الناصية.'),
    B('lena', 'Und danach: Kaffee in der Küche? Ich möchte dich besser kennenlernen.', 'And afterwards: coffee in the kitchen? I’d like to get to know you better.', 'وبعدها: قهوة في المطبخ؟ أودّ أن أتعرّف عليك أكثر.'),
  ]),
  beat('b_bc4_close', 'berlin_hof', [
    B('kofi', 'Hey {name}! Du gehörst jetzt zum Hof.', 'Hey {name}! You belong to the courtyard now.', 'أهلًا يا {name}! أنت الآن من أهل الفناء.'),
    B('kofi', 'Am Wochenende machen wir was zusammen, okay?', 'At the weekend we’ll do something together, okay?', 'في عطلة نهاية الأسبوع سنفعل شيئًا معًا، اتفقنا؟'),
  ]),
  beat('b_bc5_open', 'berlin_cafe', [
    B('jonas', 'Heute Abend gehen wir aus! Kennst du schon das Zum Eck?', 'Tonight we’re going out! Do you know Zum Eck yet?', 'الليلة نخرج! هل تعرف حانة «تسوم إك»؟'),
    B('jonas', 'Uwe nimmt nur Bargeld. Und vergiss nicht: Prost mit Augenkontakt!', 'Uwe only takes cash. And don’t forget: Prost with eye contact!', 'أوفه يقبل النقد فقط. ولا تنسَ: «Prost» مع النظر في العينين!'),
  ]),
  beat('b_bc5_close', 'berlin_wg', [
    B('lena', 'Jetzt kennst du Berlin am Tag und in der Nacht, {name}!', 'Now you know Berlin by day and by night, {name}!', 'الآن تعرف برلين في النهار والليل يا {name}!'),
    B('lena', 'Aber hast du dich schon angemeldet? Ohne Meldebescheinigung geht in Deutschland nichts.', 'But have you registered yet? Nothing works in Germany without the certificate.', 'لكن هل سجّلت عنوانك بعد؟ لا شيء يسير في ألمانيا بلا شهادة التسجيل.'),
  ], { ask: 'diary' }),
  beat('b_bc6_open', 'berlin_buergeramt', [
    B('krause', 'Guten Tag. Bürgeramt Kreuzberg.', 'Good afternoon. Bürgeramt Kreuzberg.', 'مساء الخير. مكتب شؤون المواطنين في كرويتسبرغ.'),
    B('krause', 'Mit Termin, Pass und Formular geht alles ganz schnell.', 'With an appointment, a passport and the form, it all goes very quickly.', 'مع موعد وجواز سفر واستمارة يسير كل شيء بسرعة.'),
  ]),
  beat('b_bc6_close', 'berlin_wg', [
    B('lena', 'Du bist angemeldet, du hast Freunde, du sprichst Deutsch. Jetzt bist du wirklich angekommen, {name}!', 'You’re registered, you have friends, you speak German. Now you’ve really arrived, {name}!', 'سجّلت عنوانك، ولديك أصدقاء، وتتكلّم الألمانية. الآن وصلت حقًا يا {name}!'),
    B('kofi', 'Willkommen zu Hause!', 'Welcome home!', 'أهلًا بك في بيتك!'),
    B('jonas', 'Und das ist erst der Anfang. Bis bald!', 'And this is only the beginning. See you soon!', 'وهذه مجرد البداية. إلى اللقاء قريبًا!'),
  ]),
  // the beats the game plays by name
  beat('b_bc7_open', 'berlin_wg', [
    B('lena', '{name}, am Samstag ist Kiezfest! Um sieben im Mauerpark, mit Lichtern und Musik.', '{name}, on Saturday there’s a neighbourhood party! At seven in Mauerpark, with lights and music.', '{name}، يوم السبت حفلة الحيّ! في السابعة في «ماورپارك»، مع أضواء وموسيقى.'),
    B('lena', 'Kofi weiß es noch nicht. Lädst du ihn ein?', 'Kofi doesn’t know yet. Will you invite him?', 'كوفي لا يعرف بعد. هل تدعوه أنت؟'),
    B('lena', 'Und zieh etwas Neues an! Pauline hat bestimmt was für dich.', 'And put on something new! Pauline is sure to have something for you.', 'والبس شيئًا جديدًا! لدى باولينه بالتأكيد شيء لك.'),
  ]),
  beat('b_bc7_close', 'berlin_mauerpark', [
    B('kofi', 'Noch ein Lied! Das ist für {name}!', 'One more song! This one is for {name}!', 'أغنية أخرى! هذه من أجل {name}!'),
    B('jonas', 'Schaut mal, Feuerwerk!', 'Look, everybody: fireworks!', 'انظروا، ألعاب نارية!'),
    B('lena', 'Was für ein Abend! Und nächstes Jahr wieder alle zusammen.', 'What an evening! And next year all together again.', 'يا لها من أمسية! وفي العام القادم كلنا معًا من جديد.'),
  ], { ask: 'diary' }),
  beat('b_bc8_open', 'berlin_wg', [
    B('lena', 'Die Fotos vom Kiezfest sind so schön! Schick deiner Familie eins: Die Post ist am Ende der Straße.', 'The photos of the Kiezfest are so lovely! Send one to your family: the post office is at the end of the street.', 'صور حفلة الحيّ جميلة جدًا! أرسل واحدة إلى عائلتك: مكتب البريد في آخر الشارع.'),
    B('lena', 'Und auf der Straße steht eine neue Nachbarin mit einem Stadtplan. Ich glaube, sie sucht etwas!', 'And there’s a new neighbour on the street with a map. I think she’s looking for something!', 'وفي الشارع جارة جديدة معها خريطة. أظن أنها تبحث عن شيء!'),
  ]),
  beat(DE_EPILOGUE, 'berlin_kneipe', [
    B('uwe', 'Der Tisch ist fertig, und die Buletten gehen auf mich!', 'The table is ready, and the Buletten are on me!', 'الطاولة جاهزة، و«البوليتن» على حسابي!'),
    B('camila', 'Dank {name} kenne ich jetzt auch den Kiez!', 'Thanks to {name}, I know the neighbourhood now too!', 'بفضل {name} صرت أعرف الحيّ أنا أيضًا!'),
    B('jonas', 'Zuerst hast du den Weg gesucht. Und jetzt hilfst du anderen!', 'First you were the one looking for the way. And now you help others!', 'في البداية كنت أنت من يبحث عن الطريق. والآن تساعد الآخرين!'),
    B('kofi', 'Auf {name}! Prost!', 'To {name}! Cheers!', 'نخب {name}! في صحتكم!'),
    B('lena', 'Du gehörst zum Kiez, {name}. Und morgen gibt es wieder Brötchen bei Jana!', 'You’re part of the Kiez, {name}. And tomorrow it’s rolls at Jana’s again!', 'أنت الآن من أهل الحيّ يا {name}. وغدًا خبز من عند يانا كالعادة!'),
  ]),
  beat('b_dream_step', 'berlin_wg', [B('lena', 'Gut so! Du bist fast da.', 'That’s it! You’re almost there.', 'هكذا! اقتربت.')]),
  beat('b_phone_fund', 'berlin_wg', [B('lena', 'Hier, ein bisschen Geld von mir. Du schaffst das!', 'Here, a little money from me. You can do it!', 'خذ، قليل من المال مني. ستنجح!')]),
  beat('b_welcome_back', 'berlin_wg', [
    B('lena', 'Da bist du ja wieder! Schön, dich zu sehen.', 'There you are again! Nice to see you.', 'ها أنت ذا من جديد! سعيدة برؤيتك.'),
    B('lena', 'Wir machen ganz langsam weiter.', 'We’ll carry on very slowly.', 'سنكمل ببطء شديد.'),
  ]),
  beat('b_rankup', 'berlin_spaeti', [B('murat', 'Super gemacht!', 'Great job!', 'عمل رائع!')]),
  // dream finales
  beat('b_dream_bike', 'berlin_hof', [
    B('kofi', 'Dein eigenes Fahrrad! Jetzt ist ganz Berlin dein Kiez.', 'Your own bike! Now all of Berlin is your neighbourhood.', 'درّاجتك الخاصة! الآن كل برلين حيّك.'),
    B('kofi', 'Gute Fahrt, {name}!', 'Have a good ride, {name}!', 'رحلة سعيدة يا {name}!'),
  ]),
  beat('b_dream_friends', 'berlin_wg', [
    B('lena', 'Wir sind jetzt richtige Freunde, {name}!', 'We’re real friends now, {name}!', 'نحن الآن أصدقاء حقيقيون يا {name}!'),
    B('jonas', 'Und nächste Woche: Tandem wie immer!', 'And next week: the language exchange, as always!', 'والأسبوع القادم: تبادل اللغة كالعادة!'),
  ]),
];
export const DE_BEATS: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));

const step = (id: string, gate: number, pred: DreamStep['pred'], en: string, ar: string): DreamStep => ({ id, gate, pred, text: { en, ar } });

export const DE_DREAMS: DreamDef[] = [
  {
    id: 'bike',
    name: { ja: 'Mit dem Rad durch Berlin', reading: 'Mit dem Rad durch Berlin', en: 'By bike through Berlin', ar: 'بالدرّاجة عبر برلين' },
    horizon: 'short',
    items: ['bike_used'],
    title: 't_dream_bike',
    beat: 'b_dream_bike',
    sticker: 'st_bike',
    defaultFor: ['travel', 'relocation'],
    steps: [
      step('bike_1', 1, { k: 'words_known', tag: 'transport', n: 5 }, 'Learn 5 words for getting around', '5 كلمات عن التنقّل'),
      step('bike_2', 1, { k: 'scenario', id: 'berlin_kofi', complete: true }, 'Meet Kofi, the bike mechanic', 'التعرّف على كوفي، ميكانيكي الدرّاجات'),
      step('bike_3', 1, { k: 'own', item: 'bike_used' }, 'Buy a second-hand bike at the flea market', 'شراء درّاجة مستعملة من سوق البرغوث'),
    ],
  },
  {
    id: 'friends',
    name: { ja: 'Freunde in Berlin', reading: 'Freunde in Berlin', en: 'Friends in Berlin', ar: 'أصدقاء في برلين' },
    horizon: 'short',
    items: [],
    title: 't_dream_friends',
    beat: 'b_dream_friends',
    sticker: 'st_friends',
    defaultFor: ['casual', 'work'],
    steps: [
      step('friends_1', 1, { k: 'scenario', id: 'berlin_lena', complete: true }, 'Meet your flatmate', 'التعرّف على شريكتك في السكن'),
      step('friends_2', 1, { k: 'hearts_count', atLeast: 2, n: 3 }, 'Become good friends with Lena, Kofi and Jonas (2 hearts each)', 'صداقة جيدة مع لينا وكوفي ويوناس (قلبان لكل منهم)'),
      step('friends_3', 1, { k: 'culture_said', n: 2 }, 'Say 2 Berlin phrases from your culture cards', 'عبارتان برلينيتان من بطاقاتك الثقافية'),
    ],
  },
];

const title = (id: string, de: string, en: string, ar: string, source: TitleDef['source']): TitleDef => ({ id, name: { ja: de, en, ar }, source });
export const DE_TITLES: TitleDef[] = [
  title('t_neu_in_berlin', 'Neu in Berlin', 'New in Berlin', 'جديد في برلين', { kind: 'chapter', n: 1 }),
  title('t_kiez', 'Kiezkenner', 'Knows the Kiez', 'يعرف الحيّ', { kind: 'chapter', n: 2 }),
  title('t_flohmarkt', 'Flohmarkt-Profi', 'Flea-market pro', 'محترف سوق البرغوث', { kind: 'chapter', n: 3 }),
  title('t_gute_freunde', 'Guter Freund', 'Good friend', 'صديق طيّب', { kind: 'chapter', n: 4 }),
  title('t_nachteule', 'Nachteule', 'Night owl', 'بومة الليل', { kind: 'chapter', n: 5 }),
  title('t_angekommen', 'Angekommen', 'Arrived', 'وصلت', { kind: 'chapter', n: 6 }),
  title('t_tanzbein', 'Tanzbein', 'Dancing feet', 'قدمان راقصتان', { kind: 'chapter', n: 7 }),
  title('t_urgestein', 'Kiez-Urgestein', 'Local legend', 'أسطورة الحيّ', { kind: 'chapter', n: 8 }),
  title('t_dream_bike', 'Radfahrer', 'Cyclist', 'راكب درّاجة', { kind: 'dream', id: 'bike' }),
  title('t_dream_friends', 'Freund fürs Leben', 'Friend for life', 'صديق العمر', { kind: 'dream', id: 'friends' }),
];

const card = (id: string, trigger: CultureCard['trigger'], phrase: [string, string, string], en: string, ar: string, more: Partial<CultureCard> = {}): CultureCard => ({
  id,
  trigger,
  phrase: { ja: phrase[0], en: phrase[1], ar: phrase[2] },
  text: { en, ar },
  ...more,
});

export const DE_CULTURE: CultureCard[] = [
  card(
    'cc_schrippe',
    { on: 'scenario_done', ids: ['berlin_bakery'] },
    ['Eine Schrippe, bitte.', 'A bread roll, please.', 'خبزة صغيرة من فضلك.'],
    'In Berlin a bread roll is a Schrippe; elsewhere it is a Brötchen, in the south a Semmel. Bakeries open early, and Sunday-morning rolls are a ritual.',
    'في برلين يسمّى الخبز الصغير «شريبه»، وفي غيرها «بروتشن»، وفي الجنوب «زيمل». تفتح المخابز باكرًا، وخبز صباح الأحد طقس عائلي.',
    { say: true },
  ),
  card(
    'cc_pfand',
    { on: 'intent', ids: ['berlin_spaeti:pfand'] },
    ['Das ist Pfand.', 'That’s the deposit.', 'هذا تأمين العبوة.'],
    'Pfand is a deposit on bottles and cans (8 to 25 cents). Take them back to a machine in any supermarket and you get it back. Bottles left next to a bin are for people who collect them.',
    '«بفاند» تأمين على الزجاجات والعلب (من 8 إلى 25 سنتًا)، يُستردّ عند إعادتها إلى آلة في أي سوبرماركت. والزجاجات التي تُترك بجانب سلة المهملات هي لمن يجمعها.',
  ),
  card(
    'cc_sie_du',
    { on: 'talk_start', ids: ['lena'] },
    ['Wie heißt du?', 'What’s your name? (to a friend)', 'ما اسمك؟ (لصديق)'],
    'German has two yous: Sie with staff, officials and people you do not know; du with friends, flatmates, children and, in Berlin, in many cafés and bars. When unsure, say Sie and let the other person offer du.',
    'في الألمانية صيغتان للمخاطَب: Sie مع الموظفين والمسؤولين والغرباء، وdu مع الأصدقاء وشركاء السكن والأطفال، وفي برلين في كثير من المقاهي والحانات. وعند الشك: Sie، وللطرف الآخر أن يقترح du.',
    { say: true },
  ),
  card(
    'cc_mit_allem',
    { on: 'scenario_done', ids: ['berlin_doener'] },
    ['Mit allem und scharf, bitte.', 'With everything and spicy, please.', 'مع كل شيء وحار من فضلك.'],
    'The Döner in bread, as Berlin knows it, was made popular in Berlin in the 1970s by Turkish-Berliners. Mit allem means salad, onions and all three sauces.',
    'شطيرة الدونر في الخبز كما تعرفها برلين انتشرت في برلين في السبعينيات على أيدي البرلينيين الأتراك. «مع كل شيء» تعني السلطة والبصل والصلصات الثلاث.',
    { say: true },
  ),
  card(
    'cc_entwerten',
    { on: 'scenario_done', ids: ['berlin_ubahn'] },
    ['Den Fahrschein entwerten!', 'Validate the ticket!', 'اختم التذكرة!'],
    'Berlin’s U-Bahn has no gates. A paper ticket counts only once you stamp it in the small machine on the platform; inspectors in plain clothes check, and riding without a valid ticket costs €60.',
    'لا بوّابات في مترو برلين. التذكرة الورقية لا تُحتسب إلا بعد ختمها في الآلة الصغيرة على الرصيف؛ ومفتّشون بملابس عادية يتحقّقون، والركوب بلا تذكرة صالحة غرامته 60 يورو.',
  ),
  card(
    'cc_bargeld',
    { on: 'payment', ids: ['flohmarkt'] },
    ['Nur bar, bitte.', 'Cash only, please.', 'نقدًا فقط من فضلك.'],
    'Germany still loves cash: flea markets, many Spätis, small bakeries and some bars take nothing else. Carry a few coins and notes.',
    'ما زالت ألمانيا تحب النقد: أسواق البرغوث وكثير من محلات «الشبيتي» والمخابز الصغيرة وبعض الحانات لا تقبل غيره. لذا يفيد حمل بعض العملات والأوراق النقدية.',
  ),
  card(
    'cc_sonntag',
    { on: 'visit', ids: ['berlin_flohmarkt'] },
    ['Am Sonntag ist alles zu.', 'On Sunday everything is closed.', 'يوم الأحد كل شيء مغلق.'],
    'Sunday is a quiet day (Sonntagsruhe): supermarkets and most shops are closed, and loud work is frowned upon. Bakeries open in the morning, Spätis all day, and flea markets fill the parks.',
    'الأحد يوم هادئ: المتاجر الكبرى ومعظم المحلات مغلقة، والأعمال الصاخبة غير مستحبّة. المخابز تفتح صباحًا، و«الشبيتي» طوال اليوم، وأسواق البرغوث تملأ الحدائق.',
  ),
  card(
    'cc_tandem',
    { on: 'talk_start', ids: ['jonas'] },
    ['Sollen wir üben?', 'Shall we practise?', 'هل نتدرّب؟'],
    'A Sprach-Tandem is two people who teach each other their languages, half the time in each. Berlin has hundreds of them every week, in cafés, libraries and online.',
    'تبادل اللغة لقاء بين شخصين يعلّم كل منهما الآخر لغته، نصف الوقت لكل لغة. في برلين مئات اللقاءات كل أسبوع في المقاهي والمكتبات وعلى الإنترنت.',
    { say: true },
  ),
  // Chapters 4-6
  card(
    'cc_apotheke',
    { on: 'scenario_done', ids: ['berlin_apotheke'] },
    ['Gute Besserung!', 'Get well soon!', 'أتمنى لك الشفاء العاجل!'],
    'In Germany even a headache tablet is sold only at the Apotheke, the shop with the red A. At night and on Sundays one pharmacy in each area stays open (the Notdienst); every pharmacy’s door says which.',
    'في ألمانيا حتى أقراص الصداع لا تُباع إلا في الصيدلية، المحل ذي حرف A الأحمر. وفي الليل وأيام الأحد تبقى صيدلية واحدة مفتوحة في كل حيّ (صيدلية المناوبة)؛ وعلى باب كل صيدلية عنوانها.',
    { say: true },
  ),
  card(
    'cc_kaffee_kuchen',
    { on: 'scenario_done', ids: ['hang_lena_backen'] },
    ['Kaffee und Kuchen?', 'Coffee and cake?', 'قهوة وكعك؟'],
    'Kaffee und Kuchen is a German afternoon ritual, above all on Sundays around three o’clock: a pot of coffee, a homemade cake, family or friends at the table.',
    'القهوة والكعك طقس ألماني بعد الظهر، خاصة أيام الأحد نحو الساعة الثالثة: إبريق قهوة، وكعكة من صنع البيت، والعائلة أو الأصدقاء حول الطاولة.',
    { say: true },
  ),
  card(
    'cc_brettspiel',
    { on: 'scenario_done', ids: ['hang_jonas_spiel'] },
    ['Du bist dran!', 'It’s your turn!', 'دورك!'],
    'Germany loves board games: there is a prize for the game of the year (Spiel des Jahres), and Mensch ärgere dich nicht (Do not get annoyed!) has been played in families for over a hundred years.',
    'ألمانيا تحب ألعاب الطاولة: هناك جائزة للعبة العام (Spiel des Jahres)، ولعبة «Mensch ärgere dich nicht» (لا تنزعج!) حاضرة في العائلات منذ أكثر من مئة عام.',
    { say: true },
  ),
  card(
    'cc_prost',
    { on: 'intent', ids: ['berlin_kneipe:prost'] },
    ['Prost!', 'Cheers!', 'في صحتك!'],
    'When glasses clink, look the other person in the eye and say Prost (or Zum Wohl). Not looking, the joke goes, means seven years of bad luck. A Kneipe is a simple corner pub: beer, a Bulette, often cash only.',
    'عند قرع الكؤوس تُقال «Prost» (أو «Zum Wohl») مع النظر في عيني الآخر. وتقول النكتة إن عدم النظر يجلب سبع سنوات من سوء الحظ. و«الكنايبه» حانة بسيطة على الناصية: بيرة و«بوليته»، وغالبًا نقدًا فقط.',
    { say: true, adultOnly: true },
  ),
  card(
    'cc_trinkgeld',
    { on: 'payment', ids: ['kneipe'] },
    ['Stimmt so!', 'Keep the change!', 'احتفظ بالباقي!'],
    'Tips (Trinkgeld) in Germany are said, not left on the table: round the bill up when you pay and say Stimmt so (keep the change). About five to ten per cent in bars and restaurants.',
    'الإكرامية في ألمانيا تُقال ولا تُترك على الطاولة: تقريب المبلغ إلى الأعلى عند الدفع مع عبارة «Stimmt so» (الباقي لك). نحو خمسة إلى عشرة بالمئة في الحانات والمطاعم.',
    { say: true },
  ),
  card(
    'cc_anmeldung',
    { on: 'scenario_done', ids: ['berlin_buergeramt'] },
    ['Ich möchte mich anmelden.', 'I’d like to register my address.', 'أودّ تسجيل عنواني.'],
    'Everyone who moves into a flat in Germany registers the address at the Bürgeramt within two weeks (the Anmeldung). In Berlin appointments are booked online, often weeks ahead; bring your passport and the form from your landlord. The certificate you get is needed for a bank account, a phone contract and much more.',
    'كل من يسكن في شقة في ألمانيا يسجّل عنوانه في مكتب شؤون المواطنين خلال أسبوعين («الأنميلدونغ»). في برلين تُحجز المواعيد على الإنترنت، وغالبًا قبل أسابيع، والمطلوب جواز السفر والاستمارة من المؤجّر. والشهادة الناتجة ضرورية لفتح حساب مصرفي وعقد هاتف وأمور كثيرة.',
    { say: true },
  ),
  // German step 7: the second-hand shop, the post office, the ice-cream cart
  card(
    'cc_kleidung',
    { on: 'scenario_done', ids: ['berlin_kleidung'] },
    ['Kann ich das anprobieren?', 'Can I try this on?', 'هل يمكنني قياس هذا؟'],
    'Some second-hand shops in Berlin sell by the kilo: the clothes are weighed, not priced. And what nobody needs any more often stands in a box by the front door with a note, zu verschenken: free to take.',
    'بعض محلات الملابس المستعملة في برلين تبيع بالكيلو: الملابس توزن ولا تُسعَّر قطعة قطعة. وما لا يحتاج إليه أحد يوضع كثيرًا في صندوق عند باب البيت مع ورقة «zu verschenken»: مجانًا لمن يريد.',
    { say: true },
  ),
  card(
    'cc_paket',
    { on: 'scenario_done', ids: ['berlin_post'] },
    ['Ich möchte eine Postkarte verschicken.', 'I’d like to send a postcard.', 'أودّ إرسال بطاقة بريدية.'],
    'When nobody is at home, a parcel often goes to a neighbour, and a card in the letter box says to whom. Neighbours take in each other’s parcels, even when they hardly know each other. The post’s own letter boxes are yellow, with a post horn.',
    'حين لا يكون أحد في البيت يذهب الطرد كثيرًا إلى أحد الجيران، وفي صندوق الرسائل بطاقة تقول إلى مَن. الجيران يستلمون طرود بعضهم، حتى لو كانت المعرفة بينهم قليلة. وصناديق البريد العامة صفراء وعليها بوق البريد.',
    { say: true },
  ),
  card(
    'cc_eis',
    { on: 'scenario_done', ids: ['berlin_eis'] },
    ['Ein Eis in der Waffel, bitte.', 'An ice cream in a cone, please.', 'مثلجات في بسكويت من فضلك.'],
    'Ice cream is counted in Kugeln, scoops. Many ice-cream parlours in Germany are run by Italian families, and one of them, in Mannheim, invented Spaghettieis in 1969: vanilla ice cream pressed into noodles, with strawberry sauce for the tomato.',
    'تُعدّ المثلجات في ألمانيا بالكرات، «Kugeln». وكثير من محلاتها تديره عائلات إيطالية، ومن إحداها في مانهايم جاءت «سباغيتي آيس» عام 1969: مثلجات فانيليا على شكل معكرونة، وصلصة فراولة بدل الطماطم.',
    { say: true },
  ),
  // German step 8: Chapters 7 and 8
  card(
    'cc_verabreden',
    { on: 'scenario_done', ids: ['berlin_einladen'] },
    ['Wollen wir uns am Samstag treffen?', 'Shall we meet on Saturday?', 'هل نلتقي يوم السبت؟'],
    'A date is made with a day, a time and a place, and it counts: being late without a message is rude. Mind the clock: halb neun is half past eight, not half past nine, and Viertel nach is a quarter past.',
    'يُحدَّد الموعد بيوم وساعة ومكان، وهو التزام: التأخّر بلا رسالة قلة أدب. وانتباه إلى الساعة: halb neun تعني الثامنة والنصف، لا التاسعة والنصف، وViertel nach تعني «والربع».',
    { say: true },
  ),
  card(
    'cc_kiezfest',
    { on: 'scenario_done', ids: ['berlin_kiezfest'] },
    ['Auf die Freundschaft!', 'To friendship!', 'نخب الصداقة!'],
    'In summer every Kiez has its street party: a stage, benches, cake from the neighbours, children with painted faces. Guests bring something: a salad or a cake is always right. And at ten in the evening the music stops, because the neighbours want to sleep.',
    'في الصيف لكل حيّ حفلته: منصة ومقاعد وكعك من الجيران وأطفال بوجوه ملوّنة. ويُحضر الضيوف شيئًا معهم: السلطة أو الكعك مناسبان دائمًا. وفي العاشرة مساءً تتوقف الموسيقى، فالجيران يريدون النوم.',
    { say: true },
  ),
  card(
    'cc_nach_dem_weg',
    { on: 'scenario_done', ids: ['berlin_weg'] },
    ['Entschuldigung, wo ist die Post?', 'Excuse me, where is the post office?', 'عفوًا، أين مكتب البريد؟'],
    'Start with Entschuldigung and ask straight away: people help quickly and precisely (geradeaus, die zweite links). And look at the numbers: in many old Berlin streets the house numbers go up one side and come back down the other.',
    'تكون البداية بـEntschuldigung ثم السؤال مباشرة: يساعد الناس بسرعة ودقة (geradeaus, die zweite links). وفي كثير من شوارع برلين القديمة تتزايد أرقام البيوت على جانب من الشارع حتى آخره، ثم يستمر الترقيم على الجانب الآخر رجوعًا.',
    { say: true },
  ),
  card(
    'cc_tisch',
    { on: 'scenario_done', ids: ['berlin_reservieren'] },
    ['Ist hier noch frei?', 'Is this seat free?', 'هل هذا المكان شاغر؟'],
    'In a Kneipe it is normal to share a big table with strangers: ask 「Ist hier noch frei?」 first. A sign that says Stammtisch means the table of the regulars: better not. At the end comes the question Zusammen oder getrennt?: one bill, or one each.',
    'في الحانة من الطبيعي مشاركة طاولة كبيرة مع غرباء، بعد السؤال أولًا: «Ist hier noch frei?». أما لافتة Stammtisch فتعني طاولة الزبائن الدائمين، ومن الأفضل تركها. وفي النهاية يأتي السؤال: Zusammen oder getrennt?، أي حساب واحد أم لكل شخص حسابه.',
    { say: true },
  ),
];

export const DE_DAILY: DailyTemplate[] = [
  { id: 'g_conv2', slot: 'speak', counter: 'conv_distinct', target: 2, text: { en: 'Finish 2 different conversations', ar: 'إنهاء محادثتين مختلفتين' } },
  { id: 'g_indep6', slot: 'speak', counter: 'indep_lines', target: 6, text: { en: 'Say 6 lines in your own words', ar: '6 جمل بكلماتك أنت' } },
  { id: 'g_newphrase2', slot: 'speak', counter: 'new_intents', target: 2, text: { en: 'Use 2 new ways of saying things', ar: 'طريقتان جديدتان للتعبير' } },
  { id: 'g_buy', slot: 'do', counter: 'purchase', target: 1, requires: { chapter: 1 }, text: { en: 'Buy something in German', ar: 'شراء شيء باللغة الألمانية' } },
  { id: 'g_friend', slot: 'do', counter: 'friend_contact', target: 1, requires: { chapter: 2, friends: true }, text: { en: 'Spend time with a friend', ar: 'وقت مع صديق' } },
  { id: 'g_place', slot: 'do', counter: 'places_distinct', target: 2, text: { en: 'Talk to people in 2 different places', ar: 'أحاديث في مكانين مختلفين' } },
  { id: 'g_shift', slot: 'do', counter: 'shift_good', target: 1, requires: { job: true }, text: { en: 'Finish a shift', ar: 'إنهاء وردية' } },
  { id: 'g_review8', slot: 'review', counter: 'review_checked', target: 8, requires: { vocabCards: true }, text: { en: 'Review 8 words that are due', ar: 'مراجعة 8 كلمات مستحقة' } },
  { id: 'g_culture', slot: 'review', counter: 'culture_new', target: 1, requires: { unseenCulture: true }, text: { en: 'Learn one new thing about Berlin', ar: 'شيء جديد عن برلين' } },
];

/** tag -> dictionary words (the dream's 「5 words for getting around」 and the review weighting read them) */
export const DE_WORD_TAGS: Record<string, string[]> = {
  transport: ['U-Bahn', 'Fahrschein', 'Tageskarte', 'Kurzstrecke', 'Fahrt', 'Stationen', 'Fahrrad', 'fahren', 'entwerten', 'Automaten'],
  numbers: ['eins', 'zwei', 'drei', 'vier', 'fünf', 'fünfzehn'],
  cafe: ['Kaffee', 'Kakao', 'Brötchen', 'Brezel', 'Croissant', 'Pfannkuchen'],
};
