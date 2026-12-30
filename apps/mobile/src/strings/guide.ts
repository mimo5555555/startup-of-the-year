// UI strings for Koko, the guide (a city pigeon with a translator chip in its ear): the tour of the HUD, the sheet a tap on Koko opens
// (the next goal, the questions), the nudge when the player seems stuck, the first-visit notes of the screens and the settings. Keys are
// prefixed 'guide.'. Koko is funny but never mean, and nothing in the Arabic guesses the player's gender: no imperative and no present
// tense addressed to the player (the past tense, 「يمكن」 and verbal nouns are written the same for everyone; docs/GAME_DESIGN.md §8.5).

export const en = {
  'guide.name': 'Koko',
  'guide.role': 'City pigeon · translator chip included',
  'guide.open': 'Ask Koko for help',

  // the tour (one card per part of the HUD)
  'guide.tour.hello':
    "Coo! I'm Koko, a city pigeon with a translator chip in my ear. I've lived in every city in this game and never once managed to order a coffee. Let's make sure you do better. Quick tour?",
  'guide.tour.start': 'Show me around',
  'guide.tour.skip': 'Skip the tour',
  'guide.tour.next': 'Next',
  'guide.tour.back': 'Back',
  'guide.tour.done': "Let's go!",
  'guide.tour.step': '{n} of {total}',
  'guide.tour.stick': 'This is your stick: drag it to walk. The arrow button on the right makes you jump. I walk by bobbing my head, you get a stick. Life is not fair.',
  'guide.tour.keys': 'Walk with W A S D or the arrow keys, and jump with the space bar. I walk by bobbing my head, you get a whole keyboard. Life is not fair.',
  'guide.tour.look': 'Drag anywhere else on the screen to look around. Spin as much as you like. Pigeons see almost all the way round, so I win this one.',
  'guide.tour.goal': "This card is your next goal. Lost? Look here. Tap it and your feet walk you there on their own. I'm impressed, and I can fly.",
  'guide.tour.talk':
    "See a speech bubble over someone's head? Walk up close and a big pink Talk button pops up. Every lesson and every chat starts there. Don't be shy: I once chatted with a statue for an hour.",
  'guide.tour.signs':
    "Sparkles hide words all over the city. Tap one to learn what that thing is called. This counter shows how many you've found. I once found a whole sandwich. Best day of my life.",
  'guide.tour.wallet': "Your money. Real prices, real change, and a real 'oh no, I can't afford that'. Spend it wisely. On snacks for me, for example.",
  'guide.tour.level': 'Your level grows as you learn. The flame counts the days in a row you practise. Keep it burning! My own streak: 1,000 days of looking for crumbs.',
  'guide.tour.menu': 'Everything else lives in here: quests, video calls, your words, your progress and the settings. A red number means words waiting for a review. They miss you.',
  'guide.tour.map': "Your little map. The arrow is you. I don't need a map: I just follow the smell of fresh bread.",
  'guide.tour.koko': "And this fabulous bird is me. Tap me whenever you're stuck: I'll tell you what to do next, walk you there, or answer a question.",
  'guide.tour.bye': "That's the tour! Your first goal: {goal}. Off you go. I believe in you. Mostly.",
  'guide.tour.byeFree': "That's the tour! Walk around, tap the sparkles and talk to anyone with a speech bubble. Off you go!",

  // the sheet: the next goal and the way there
  'guide.hint.0': 'Psst. Here is the plan:',
  'guide.hint.1': 'Coo! Your next mission:',
  'guide.hint.2': "Don't panic, I've got you. Next up:",
  'guide.hint.3': "If I were you (and I'm a pigeon), I'd do this next:",
  'guide.hint.go': 'Tap “Take me there” and your feet do the rest.',
  'guide.hint.none': "No goal right now: you've done everything for today! Explore, tap sparkles, or try a video call.",
  'guide.go': 'Take me there',
  'guide.ask': 'I have a question',
  'guide.replay': 'Replay the tour',

  // the questions
  'guide.askTitle': 'A question for Koko',
  'guide.askHolder': 'Ask about the game…',
  'guide.askSend': 'Ask',
  'guide.thinking': 'Thinking… (pecking at the keyboard)',
  'guide.you': 'You',
  'guide.q.money': 'How do I get money?',
  'guide.q.talk': 'How do I talk to someone?',
  'guide.q.friends': 'How do I play with a friend?',
  'guide.q.level': 'How do I level up?',
  'guide.q.words': 'How do I review my words?',
  'guide.q.calls': 'What are video calls?',
  'guide.q.goen': 'What are Goen?',
  'guide.q.stuck': "I'm stuck!",
  'guide.a.money':
    'Your wallet starts with a little money. Earn more at your part-time job (it opens as the story goes on), and spend it in shops, on trains and on food. Menu › Wallet shows where it all went. Mostly snacks, I bet.',
  'guide.a.talk':
    "Walk up to anyone with a speech bubble and press the pink Talk button. Answer out loud with the microphone, or type. The suggestions under the chat help when the words won't come. Mistakes are fine: I mispronounce “coo” every day.",
  'guide.a.move':
    'On a phone: drag the stick to walk, and press the arrow button on the right to jump. On a computer: W A S D or the arrow keys, and the space bar. Me? I just fly.',
  'guide.a.friends':
    'The button with a little person under the map makes an invitation (so does Menu › Play with a friend). Send the link, and you walk the same street. The chat and the microphone are at the top; a voice fades as you walk apart.',
  'guide.a.level': 'Lessons, chats and word reviews all give XP, and XP fills the level bar at the top. A little practice every day keeps your flame (your streak) burning.',
  'guide.a.words':
    "New words go to Menu › Words. When some are due for a review, the menu shows a red number: review them there. A few minutes a day and they stick. Like gum on a pigeon's foot.",
  'guide.a.calls': 'Menu › Video calls: a face-to-face chat with someone from the city, about all sorts of topics. They react to every word you say, so bring your best accent.',
  'guide.a.goen':
    "Goen are the shrine's coins. Earn them by playing, or buy a pack. They're for extras like outfits, a room makeover or the Kyoto trip, never for skipping lessons. Fluency can't be bought. I know: I tried.",
  'guide.a.stuck': "The goal card at the top says what's next. Tap it and you'll walk there by yourself. Still stuck? Menu › Quests lists everything open right now.",
  'guide.a.quests': "Menu › Quests lists your goals: the story, today's goals and your friends. The card at the top always shows the best next one.",
  'guide.a.settings': "Menu › Settings: the app's language, the reading aids, sound, translations, graphics, and my tips.",
  'guide.a.mic': "When it's your turn in a chat, press the microphone and speak, or type instead. If the microphone stays silent, the browser needs your permission to use it.",
  'guide.a.unknown': 'Coo… that one is beyond my pigeon brain. I know all about money, talking, levels, words, video calls and quests.',

  // the nudge when nothing has happened for a while
  'guide.nudge.0': "Psst! Not sure what to do? Next goal: {goal}. Tap me and I'll take you there.",
  'guide.nudge.1': "Still there? I've been staring at you for a while (pigeon thing). Next up: {goal}.",
  'guide.nudge.2': 'Coo coo! Your goal is waiting: {goal}. Tap me for a lift. Well, a walk.',
  'guide.nudge.free': 'Psst! Nothing urgent. Tap a sparkle, chat with someone, or try a video call.',

  // a word about each screen, the first time it opens
  'guide.note.quests': "Quests: your to-do list. The story, today's goals and your friends live here. Tick them off one by one. I'd help, but no thumbs.",
  'guide.note.calls': "Video calls! Pick someone and a topic, then chat face to face. They answer what you actually say, so say something interesting. Or say “coo”. Your choice.",
  'guide.note.wallet': "Your wallet: every coin in and out. If it's mostly snacks, no judgement. I'm a pigeon.",
  'guide.note.vocab': 'Your word collection. When words are due, review them here. A few minutes a day and they stay for good. Unlike breadcrumbs.',
  'guide.note.stats': "Your progress: XP, your streak and how much you say on your own. Look how far you've come!",
  'guide.note.settings': "Settings: the app's language, reading aids, sound, graphics, and me. Please keep my tips on. (Okay, you may switch them off.)",
  'guide.note.theatre': 'The Mini-theatre: short scenes and songs to listen to. Grab some popcorn. Share the crumbs.',
  'guide.note.shrine': 'The shrine: spend Goen on extras here. None of it buys fluency. That part is all you.',
  'guide.note.phone': 'Your phone: messages from your friends. Write back. Friends like that.',
  'guide.note.friends': 'Your friends: hearts grow as you spend time together. More hearts, more invitations.',
  'guide.note.ok': 'Got it',

  // Settings
  'guide.set.title': 'Koko, your guide',
  'guide.set.tips': "Koko's tips",
  'guide.set.tipsSub': 'A hint when you seem stuck, and a word about each screen the first time you open it.',
  'guide.set.replay': "Replay Koko's tour",
} as const;

export const ar: Record<keyof typeof en, string> = {
  'guide.name': 'كوكو',
  'guide.role': 'حمامة المدينة · مع شريحة ترجمة',
  'guide.open': 'مساعدة من كوكو',

  'guide.tour.hello':
    'كو كو! أنا كوكو، حمامة من حمام المدينة، وفي أذني شريحة ترجمة ذكية. عشت في كل مدن هذه اللعبة، ولم أنجح مرة واحدة في طلب فنجان قهوة. لنتأكد أن حظك سيكون أفضل. جولة سريعة؟',
  'guide.tour.start': 'هيا نتجوّل',
  'guide.tour.skip': 'إنهاء الجولة',
  'guide.tour.next': 'التالي',
  'guide.tour.back': 'السابق',
  'guide.tour.done': 'هيا بنا!',
  'guide.tour.step': '{n} من {total}',
  'guide.tour.stick': 'هذه عصا المشي: يكفي سحبها للمشي. وزر السهم على اليمين للقفز. أنا أمشي بهزّ رأسي، أما أنت فلك عصا. الحياة ليست عادلة.',
  'guide.tour.keys': 'المشي بالأزرار W A S D أو بالأسهم، والقفز بزر المسافة. أنا أمشي بهزّ رأسي، أما أنت فلك لوحة مفاتيح كاملة. الحياة ليست عادلة.',
  'guide.tour.look': 'وللنظر حولك: السحب في أي مكان آخر من الشاشة. والدوران مسموح بلا حدود. نحن الحمام نرى من حولنا كل شيء تقريبًا، لذلك الفوز لي هنا.',
  'guide.tour.goal': 'هذه البطاقة هي هدفك التالي. عند الحيرة، الجواب هنا. ولمسة واحدة عليها تكفي لتأخذك قدماك إليه وحدهما. شيء مبهر، حتى لمن يطير مثلي.',
  'guide.tour.talk': 'فقاعة كلام فوق رأس أحدهم؟ يكفي الاقتراب منه ليظهر زر «حديث مع…» الوردي الكبير. من هنا يبدأ كل درس وكل حديث. لا داعي للخجل: أنا تحدثت مرة مع تمثال ساعة كاملة.',
  'guide.tour.signs': 'اللمعات تخبئ كلمات في كل أنحاء المدينة. لمسة على أي لمعة، وها هو اسم الشيء أمامك. وهذا العدّاد يحصي ما وجدته منها. أنا وجدت مرة شطيرة كاملة. أجمل يوم في حياتي.',
  'guide.tour.wallet': 'هذه نقودك. أسعار حقيقية، وباقٍ حقيقي، و«أوه، لا يكفي!» حقيقية أيضًا. الإنفاق بحكمة مطلوب… على وجبات خفيفة لي مثلًا.',
  'guide.tour.level': 'مستواك يرتفع كلما تعلمت. والشعلة تعدّ أيام التدريب المتتالية. المهم ألا تنطفئ! سلسلتي أنا: 1000 يوم من البحث عن الفتات.',
  'guide.tour.menu': 'كل شيء آخر هنا: المهام، ومكالمات الفيديو، وكلماتك، وتقدمك، والإعدادات. والرقم الأحمر يعني كلمات تنتظر المراجعة. إنها تشتاق إليك.',
  'guide.tour.map': 'خريطتك الصغيرة. السهم هو أنت. أما أنا فلا أحتاج خريطة: يكفيني أن أتبع رائحة الخبز الطازج.',
  'guide.tour.koko': 'وهذا الطائر الرائع هو أنا. عند الحيرة، لمسة واحدة عليّ، وأخبرك بالخطوة التالية، أو آخذك إليها، أو أجيب عن سؤالك.',
  'guide.tour.bye': 'انتهت الجولة! هدفك الأول: {goal}. هيا! أنا أؤمن بك. في الغالب.',
  'guide.tour.byeFree': 'انتهت الجولة! والآن: تجوال، ولمس اللمعات، وحديث مع كل من فوق رأسه فقاعة كلام. هيا!',

  'guide.hint.0': 'بسس! إليك الخطة:',
  'guide.hint.1': 'كو كو! مهمتك التالية:',
  'guide.hint.2': 'لا داعي للقلق، أنا هنا. التالي:',
  'guide.hint.3': 'لو كنت مكانك (وأنا حمامة)، لفعلت هذا الآن:',
  'guide.hint.go': 'لمسة على «خذني إلى هناك»، وقدماك تتكفلان بالباقي.',
  'guide.hint.none': 'لا هدف الآن، فقد أنجزت كل شيء لليوم! وقت للتجوال، أو لمس اللمعات، أو مكالمة فيديو.',
  'guide.go': 'خذني إلى هناك',
  'guide.ask': 'عندي سؤال',
  'guide.replay': 'إعادة الجولة',

  'guide.askTitle': 'سؤال لكوكو',
  'guide.askHolder': 'سؤال عن اللعبة…',
  'guide.askSend': 'إرسال',
  'guide.thinking': 'لحظة تفكير… (أنقر لوحة المفاتيح بمنقاري)',
  'guide.you': 'أنت',
  'guide.q.money': 'كيف أحصل على المال؟',
  'guide.q.talk': 'كيف أتحدث مع الناس؟',
  'guide.q.friends': 'كيف ألعب مع صديق؟',
  'guide.q.level': 'كيف يرتفع مستواي؟',
  'guide.q.words': 'كيف أراجع كلماتي؟',
  'guide.q.calls': 'ما مكالمات الفيديو؟',
  'guide.q.goen': 'ما هي عملات غوإن؟',
  'guide.q.stuck': 'لا أعرف ماذا أفعل!',
  'guide.a.money':
    'محفظتك تبدأ بقليل من المال. والمزيد يأتي من عملك بدوام جزئي (يُفتح مع تقدم القصة)، ويُنفق في المتاجر والقطارات والطعام. والقائمة › المحفظة تكشف أين ذهب كل شيء. على الوجبات الخفيفة غالبًا، أراهن.',
  'guide.a.talk':
    'الاقتراب من أي شخص فوقه فقاعة كلام، ثم الضغط على زر «حديث مع…» الوردي. الإجابة تكون بصوتك عبر الميكروفون، أو بالكتابة. والاقتراحات تحت المحادثة تساعد عندما تهرب الكلمات. والأخطاء مسموحة: أنا أخطئ في نطق «كو» كل يوم.',
  'guide.a.move': 'على الهاتف: سحب العصا للمشي، وزر السهم على اليمين للقفز. وعلى الكمبيوتر: الأزرار W A S D أو الأسهم، وزر المسافة للقفز. أما أنا فأطير.',
  'guide.a.friends':
    'الزر الذي عليه شخص صغير تحت الخريطة يصنع دعوة (وكذلك القائمة › اللعب مع صديق). ومع وصول الرابط إلى الصديق، يجمعكما الشارع نفسه. وزر الدردشة والميكروفون في الأعلى، والصوت يخفت كلما زادت المسافة.',
  'guide.a.level': 'الدروس والمحادثات ومراجعة الكلمات كلها تمنح نقاط خبرة (XP)، والنقاط تملأ شريط المستوى في الأعلى. وقليل من التدريب كل يوم يبقي شعلتك (سلسلة أيامك) مشتعلة.',
  'guide.a.words':
    'الكلمات الجديدة تُحفظ في القائمة › الكلمات. وعندما يحين وقت مراجعة بعضها، يظهر رقم أحمر على القائمة: المراجعة من هناك. دقائق قليلة كل يوم، وتلتصق الكلمات بالذاكرة. مثل العلكة في قدم حمامة.',
  'guide.a.calls': 'القائمة › مكالمات الفيديو: حديث وجهًا لوجه مع شخص من المدينة، في كل أنواع المواضيع. يتفاعل مع كل كلمة منك، فهذا وقت أفضل لكنة عندك.',
  'guide.a.goen':
    'غوإن هي عملات المعبد. مصدرها اللعب، أو حزمة تُشترى. وهي للإضافات فقط، مثل الملابس وتجديد الغرفة ورحلة كيوتو، ولا تُستخدم أبدًا لتخطي الدروس. الطلاقة لا تُشترى. والدليل: أنا جربت.',
  'guide.a.stuck': 'بطاقة الهدف في الأعلى تقول ما التالي. ولمسة عليها تأخذك إليه مشيًا. وإن بقيت الحيرة، فالقائمة › المهام فيها كل ما هو مفتوح الآن.',
  'guide.a.quests': 'القائمة › المهام فيها أهدافك: القصة، وأهداف اليوم، وأصدقاؤك. والبطاقة في الأعلى تعرض دائمًا أفضل خطوة تالية.',
  'guide.a.settings': 'القائمة › الإعدادات: لغة التطبيق، ومساعدات القراءة، والصوت، والترجمة، والرسوميات، ونصائحي أنا.',
  'guide.a.mic': 'عندما يأتي دورك في المحادثة: الضغط على الميكروفون ثم الكلام، أو الكتابة بدلًا منه. وإن بقي الميكروفون صامتًا، فالمتصفح يحتاج إذنًا لاستخدامه.',
  'guide.a.unknown': 'كو… هذا السؤال أكبر من عقل حمامة. عندي أجوبة عن المال، والحديث، والمستويات، والكلمات، ومكالمات الفيديو، والمهام.',

  'guide.nudge.0': 'بسس! حيرة؟ الهدف التالي: {goal}. لمسة عليّ وآخذك إليه.',
  'guide.nudge.1': 'ما زلت هنا؟ أحدّق فيك منذ مدة (عادة حمام). التالي: {goal}.',
  'guide.nudge.2': 'كو كو! هدفك ينتظر: {goal}. لمسة عليّ، وأوصلك. مشيًا طبعًا.',
  'guide.nudge.free': 'بسس! لا شيء عاجل. لمعة تنتظر اللمس، أو حديث مع أحدهم، أو مكالمة فيديو.',

  'guide.note.quests': 'المهام: قائمة أعمالك. القصة، وأهداف اليوم، وأصدقاؤك هنا. واحدة تلو الأخرى. كنت سأساعد، لكن بلا إبهام.',
  'guide.note.calls': 'مكالمات الفيديو! شخص وموضوع، ثم حديث وجهًا لوجه. الرد يكون على كلامك فعلًا، فليكن كلامًا ممتعًا. أو «كو». القرار لك.',
  'guide.note.wallet': 'محفظتك: كل قرش يدخل ويخرج. وإن كان معظمه وجبات خفيفة، فلا لوم. أنا حمامة.',
  'guide.note.vocab': 'مجموعة كلماتك. عندما يحين موعد المراجعة، فهذا مكانها. دقائق قليلة كل يوم، وتبقى الكلمات معك للأبد. على عكس الفتات.',
  'guide.note.stats': 'تقدمك: نقاط الخبرة، وسلسلة الأيام، ومقدار كلامك وحدك. يا لها من مسافة قطعتها!',
  'guide.note.settings': 'الإعدادات: لغة التطبيق، ومساعدات القراءة، والصوت، والرسوميات، وأنا. أرجو أن تبقى نصائحي مشغّلة. (حسنًا، إطفاؤها مسموح.)',
  'guide.note.theatre': 'المسرح الصغير: مشاهد قصيرة وأغانٍ للاستماع. وقت الفشار! والفتات لي.',
  'guide.note.shrine': 'المعبد: هنا تُنفق عملات غوإن على الإضافات. ولا شيء منها يشتري الطلاقة. هذا الجزء عليك وحدك.',
  'guide.note.phone': 'هاتفك: رسائل من أصدقائك. الرد عليها يسعدهم.',
  'guide.note.friends': 'أصدقاؤك: القلوب تكبر مع الوقت معًا. قلوب أكثر، دعوات أكثر.',
  'guide.note.ok': 'فهمت',

  'guide.set.title': 'كوكو، مرشدك',
  'guide.set.tips': 'نصائح كوكو',
  'guide.set.tipsSub': 'تلميح عند الحيرة، وكلمة عن كل شاشة عند فتحها أول مرة.',
  'guide.set.replay': 'إعادة جولة كوكو',
};
