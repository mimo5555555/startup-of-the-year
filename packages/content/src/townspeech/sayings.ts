// 「Say it your way」 in the European towns, the learner's side: what people say anywhere in a conversation, and the many ways in which they say it in
// English and in Arabic. A town has its own line for most of them (`TownSpeech.says`); the others only tell that two sentences are the same wish
// (「by card」, 「do you take cards?」), so that the reply option that says it is found. Articles, 「please」 and 「I would like」 need not be listed: the
// reader (packages/engine/src/sayit.ts) leaves them out of both sides. A ~ stands before a way that only comes close to the line: 「where is the fitting
// room?」 finds 「Can I try it on?」, and the card says that this is the closest line it knows.
export interface Saying {
  /** what the line says, as the card shows it */
  en: string;
  ar: string;
  /** ways to say it, separated by | */
  is: { en: string; ar: string };
}

const s = (en: string, ar: string, isEn: string, isAr: string): Saying => ({ en, ar, is: { en: isEn, ar: isAr } });

export const SAYINGS = {
  // ---- hello and goodbye ----
  hello: s('Hello!', 'مرحبًا!', 'hello|hi|hey|hi there|hello there|hey there|greetings', 'مرحبا|أهلا|أهلا وسهلا|السلام عليكم|سلام عليكم|هلا|هاي|هالو|مرحبا بك|مرحبا بكم|يا هلا|أهلين|أهلا بك|أهلا بيك|أهلا بيكي|أهلا بيكم|هلو|يا أهلا|السلام عليكم ورحمة الله'),
  day: s('Good afternoon!', 'طاب يومك!', 'good afternoon|good day', 'طاب يومك|نهارك سعيد|نهاركم سعيد'),
  morning: s('Good morning!', 'صباح الخير!', 'good morning|morning', 'صباح الخير|صباح النور|صباح الورد'),
  evening: s('Good evening!', 'مساء الخير!', 'good evening', 'مساء الخير|مساء النور'),
  night: s('Good night!', 'ليلة سعيدة!', 'good night|night night|sleep well', 'تصبح على خير|تصبحين على خير|تصبحون على خير|ليلة سعيدة|ليلتك سعيدة'),
  goodbye: s(
    'Goodbye!',
    'مع السلامة!',
    'goodbye|bye|bye bye|see you|see you later|see you around|take care|i have to go|i have to go now|i must go|i am leaving|i need to go|so long|farewell|see you next time',
    'مع السلامة|إلى اللقاء|وداعا|باي|باي باي|أراك لاحقا|أشوفك|أشوفك بعدين|نشوفك|في أمان الله|علي أن أذهب|لازم أمشي|لازم أروح|يجب أن أذهب|سلام|يلا سلام|يلا باي|مع ألف سلامة|الله معك|لازم أمشي دلوقتي|أنا ماشي|أنا ماشية',
  ),
  tomorrow: s('See you tomorrow!', 'إلى الغد!', 'see you tomorrow|until tomorrow|bye see you tomorrow', 'أراك غدا|إلى الغد|أشوفك بكرة|نلتقي غدا|إلى اللقاء غدا|بشوفك بكرا|نتقابل بكرة|يلا أشوفك بكرة'),
  nice_day: s('Have a nice day!', 'يومًا سعيدًا!', 'have a nice day|have a good day|have a great day|enjoy your day|have a lovely day|have a good one', 'يوما سعيدا|أتمنى لك يوما سعيدا|يوم سعيد|نهارا سعيدا|أتمنى لك نهارا سعيدا'),
  nice_meet: s(
    'Nice to meet you!',
    'تشرّفنا!',
    'nice to meet you|pleased to meet you|how do you do|nice meeting you|good to meet you|glad to meet you|it is nice to meet you|pleasure to meet you|nice to meet you too',
    'تشرفنا|تشرفت|تشرفت بمعرفتك|سعيد بلقائك|سعيدة بلقائك|سعدت بلقائك|سررت بلقائك|فرصة سعيدة|سررت بمعرفتك|اتشرفت|اتشرفنا|اتشرفت بيك|اتشرفت بيكي|سعيد بمعرفتك|سعيدة بمعرفتك|أنا سعيد بمعرفتك|أنا سعيدة بمعرفتك|مبسوط إني شفتك',
  ),
  how_are_you: s(
    'How are you?',
    'كيف الحال؟',
    'how are you|how are you doing|how is it going|what is up|how are things|how have you been|are you okay|are you ok|how are you today|how is everything',
    'كيف حالك|كيف الحال|كيفك|شلونك|إزيك|عامل إيه|عاملة إيه|شخبارك|كيف حالكم|أخبارك|كيف أنت|كيف الأمور|أخبارك إيه|إيه الأخبار|إيه أخبارك|عامل إيه النهارده|عاملة إيه النهارده|كيف حالك اليوم|عاملين إيه|إزيكم|كيف الصحة|أنت عامل إيه|أنت عاملة إيه',
  ),
  fine: s(
    'Fine, thanks.',
    'بخير، شكرًا.',
    'i am fine|i am good|i am well|i am doing well|i am ok|i am okay|good thanks|fine|fine thanks|very well|i am fine thank you|all good|i am great|hi fine thanks|hi good thanks',
    'أنا بخير|بخير|الحمد لله|أنا بخير شكرا|كويس|كويسة|أنا تمام|كله تمام|كل شيء بخير|منيح|منيحة|كويس الحمد لله|كويسة الحمد لله|أنا كويس|أنا كويسة|أنا كويس الحمد لله|أنا كويسة الحمد لله|تمام الحمد لله|الحمد لله تمام|الحمد لله بخير|بخير الحمد لله|أنا بخير الحمد لله|أنا تمام الحمد لله|زي الفل|بخير والحمد لله|الحمد لله كويس',
  ),
  fine_and_you: s(
    'Fine, thanks. And you?',
    'بخير، شكرًا. وأنت؟',
    'i am fine and you|good and you|fine and you|i am good and you|i am fine how about you|i am good how about you|great and you|fine thanks and you|good thanks and you|hi great and you|all good and you|i am fine thank you and you|i am well and you',
    'بخير وأنت|أنا بخير وأنت|الحمد لله وأنت|كويس وأنت|بخير شكرا وأنت|كل شيء بخير وأنت|تمام وأنت|كويس الحمد لله وأنت|تمام الحمد لله وأنت|الحمد لله وأنت عامل إيه|كويس وأنت عامل إيه|تمام وأنت عامل إيه|بخير الحمد لله وأنت',
  ),
  and_you: s('And you?', 'وأنت؟', 'and you|how about you|what about you|and yourself', 'وأنت|وأنتي|ماذا عنك|وماذا عنك|وحضرتك|وأنت عامل إيه|وأنت عاملة إيه|وأنت كيف حالك|وأنت كيفك'),

  // ---- yes, no and what lies between ----
  yes: s(
    'Yes.',
    'نعم.',
    'yes|yeah|yep|yup|yes i do|yes it is|yes i am|yes they are|yes you can|yes i can|i do|it is|i am|yes yes|yes it does|yes i have|yes there is|yes we are|yes i did|yes i will|i will|i have',
    'نعم|أيوه|أيوا|آه|أجل|إي نعم|نعم نعم|بلى|أها|يس|إي|أيوه أيوه|آه آه',
  ),
  no: s('No.', 'لا.', 'no|nope|nah|no i do not|no it is not|no i am not|no no|i do not|no they are not|no i have not|no there is not|no i did not|no i will not', 'لا|كلا|لا لا'),
  yes_please: s(
    'Yes, please.',
    'نعم، من فضلك.',
    'yes please|please|please do|yes i would like that|yes that would be nice|yes that would be great|i would love that|yes i would love some|yes i want it|yes i want|yes i would like some|yes i would like one|yes one please|yes i would',
    'نعم من فضلك|أيوه من فضلك|من فضلك|أيوه لو سمحت|نعم لو سمحت|نعم أريد|أيوه عايز|أيوه عايزة|نعم رجاء|يا ريت|آه لو سمحت|آه من فضلك|آه يا ريت|أيوه يا ريت|آه عايز|آه عايزة|نعم يا ريت|ماشي يا ريت',
  ),
  no_thanks: s(
    'No, thank you.',
    'لا، شكرًا.',
    'no thanks|no thank you|no i am good|no i am fine|not for me|no thank you very much|no i do not want|no i do not want it|no i do not want any|i do not want it|i do not want any|no need thanks|not now thanks|no i do not need it',
    'لا شكرا|لا شكرا لك|لا أريد شكرا|لا أريد|مش عايز|مش عايزة|ما بدي|لا داعي شكرا|لا متشكر|لا متشكرة|لا أريده|لا مش عايز|لا مش عايزة|مش عاوز|مش عاوزة|لا شكرا مش عايز|لا شكرا مش عايزة|لا ما بدي|ما أبغى|ما أبي|لا ما أبغى|لا متشكر أوي',
  ),
  no_more: s(
    'That’s all, thanks.',
    'هذا كل شيء، شكرًا.',
    'that is all|nothing else|that will be all|that is it|nothing more|no that is all|no that is it|no nothing else|just that|only that|no more|that is everything|i am done|no that will be all|that is all for now|that is enough|no thanks that is all|no thank you that is all|nothing|no nothing',
    'هذا كل شيء|لا شيء آخر|لا شي تاني|لا حاجة تانية|خلاص|بس|بس كده|بس هيك|هذا فقط|فقط|فقط هذا|يكفي|كفاية|لا شيء غير ذلك|لا هذا كل شيء|مفيش حاجة تانية|هذا يكفي|لا شيء|لا شكرا هذا كل شيء|لا خلاص|كفاية كده|لا كفاية كده|لا كده كفاية|كده كفاية|كده تمام|لا كده تمام|خلاص كده|خلاص شكرا|بس شكرا|لا بس كده|لا بس|بس كده شكرا|ده كل حاجة|هو ده|مش عايز حاجة تانية|مش عايزة حاجة تانية|لا مش عايز حاجة تانية|ولا حاجة|لا ولا حاجة|ولا حاجة تانية|هذا كل ما أريد|لا هذا يكفي|لا يكفي|لا هذا فقط|لا مفيش حاجة تانية|هيك تمام|خلص هيك|لا يكفي هذا',
  ),
  of_course: s(
    'Of course!',
    'بالطبع!',
    'of course|sure|certainly|definitely|absolutely|sure thing|of course yes|yes of course|yes sure|for sure|naturally|yes definitely|yes absolutely',
    'طبعا|بالطبع|بالتأكيد|أكيد|نعم بالطبع|نعم طبعا|مؤكد|أيوه طبعا|حتما|نعم أكيد|أكيد طبعا|طبعا أكيد|آه طبعا|آه أكيد|أيوه أكيد|بكل تأكيد|ولو',
  ),
  ok: s('OK.', 'حسنًا.', 'ok|okay|alright|all right|deal|ok then|okay then|ok good|very well then|agreed', 'حسنا|تمام|ماشي|طيب|أوكي|أوك|موافق|موافقة|اتفقنا|حاضر|أوكيه|ماشي تمام|تمام ماشي|طيب ماشي|خلاص ماشي|طيب تمام|ماشي موافق|ماشي موافقة'),
  ok_thanks: s('OK, thanks.', 'حسنًا، شكرًا.', 'ok thanks|okay thanks|ok thank you|okay thank you|alright thanks|all right thank you', 'حسنا شكرا|تمام شكرا|ماشي شكرا|طيب شكرا|أوكي شكرا'),
  maybe: s('Maybe.', 'ربما.', 'maybe|perhaps|possibly|probably|i guess|it depends|we will see|i think so|i hope so', 'ربما|يمكن|احتمال|ممكن|جايز|على الأغلب|سنرى|نشوف|أظن ذلك|أعتقد ذلك|أتمنى ذلك'),
  not_really: s('Not really.', 'ليس كثيرًا.', 'not really|not much|not so much|not very much|no not really|no not much|not particularly|no not so much|no not so|no i do not like it|i do not like it', 'ليس كثيرا|ليس حقا|لا ليس كثيرا|مش أوي|مش كتير|مو كثير|مش قوي|لا مش أوي|لا أحبه|لا لا أحبه|لا يعجبني|لا لا يعجبني'),
  a_bit: s('A little.', 'قليلًا.', 'a little|a little bit|yes a little|yes a bit|just a little|a bit|yes a little bit|so so|only a little', 'قليلا|شوية|شوي|نعم قليلا|قليل|القليل|نعم شوية|يعني|نص نص|آه شوية|أيوه شوية|شوية صغيرين'),
  a_lot: s(
    'Yes, very much!',
    'نعم، كثيرًا!',
    'a lot|very much|yes a lot|yes very much|yes i like it a lot|yes i love it|i love it|i like it a lot|i like it very much|yes i like it|i like it|i really like it|yes i really like it|yes i like it very much|yes i like them a lot|i like them|i love them|yes i love them|yes i love to|i enjoy it',
    'كثيرا|كتير|جدا|نعم كثيرا|أحبه كثيرا|أحبه|يعجبني|نعم يعجبني كثيرا|يعجبني كثيرا|نعم أحبه|أحبها|نعم أحبها|بحبه|بحبها|نعم يعجبني|أحبه جدا|نعم أحبه كثيرا|آه أوي|أوي|قوي|آه قوي|أيوه أوي|بحبه أوي|بحبها أوي|عاجبني|عاجبني أوي|آه عاجبني|أيوه بحبه|آه بحبه|آه بحبها',
  ),
  me_too: s('Me too!', 'وأنا أيضًا!', 'me too|so do i|same here|i do too|likewise|me as well|so am i|i also do', 'أنا أيضا|وأنا أيضا|أنا كمان|وأنا كمان|وأنا كذلك|أنا كذلك|حتى أنا|أنا برضه|وأنا برضه'),
  not_yet: s('Not yet.', 'ليس بعد.', 'not yet|no not yet|still not|i have not yet|not so far', 'ليس بعد|لا ليس بعد|لسه|لا لسه|مش بعد|لسا'),
  later: s(
    'Maybe later.',
    'ربما لاحقًا.',
    'maybe later|later maybe|later|not now|another time|no another time|maybe another time|some other time|not today|no not today|perhaps later|another day|no maybe another time|not right now|no another time perhaps',
    'لاحقا|ربما لاحقا|بعدين|ليس الآن|مش دلوقتي|في وقت آخر|ربما في مرة أخرى|ليس اليوم|مش النهارده|في مرة أخرى|لا في مرة أخرى|لا ربما في مرة أخرى|لا ليس الآن|لا ليس اليوم|ممكن بعدين|يمكن بعدين|مش الآن|مش هلق|لا بعدين|لا مش دلوقتي|لا مش النهارده',
  ),
  right: s(
    'That’s right.',
    'هذا صحيح.',
    'that is right|that is correct|correct|right|exactly|yes that is right|yes that is correct|yes exactly|true|that is true|yes correct|yes right|yes it is right|everything is right|it is correct|all correct|yes everything is right|yes it is correct|you are right',
    'صحيح|هذا صحيح|نعم صحيح|بالضبط|تماما|صح|نعم هذا صحيح|مظبوط|كل شيء صحيح|نعم بالضبط|نعم كل شيء صحيح|معك حق|أيوه صح|آه صح|صح كده|مظبوط كده|تمام كده|كله صح|كده صح|كله تمام|أيوه مظبوط|آه مظبوط|أيوه كده صح',
  ),
  wrong: s(
    'That’s not right.',
    'هذا غير صحيح.',
    'that is wrong|that is not right|no that is not right|wrong|not quite|no not quite|that is not correct|no that is wrong|incorrect|there is a mistake|no that is not correct',
    'خطأ|غير صحيح|هذا غير صحيح|هذا خطأ|ليس صحيحا|لا هذا خطأ|لا ليس تماما|غلط|فيه غلط|هناك خطأ|لا هذا غير صحيح|لا غلط|ده غلط|لا ده غلط|مش صح|لا مش صح|مش مظبوط|لا مش مظبوط',
  ),
  dont_know: s('I don’t know.', 'لا أعرف.', 'i do not know|i have no idea|no idea|i am not sure|not sure|dunno|i dunno|who knows|no i do not know|i do not know yet', 'لا أعرف|لا أدري|مش عارف|مش عارفة|ما أعرف|ما بعرف|ما أدري|لست متأكدا|لست متأكدة|لا علم لي|لا لا أعرف|معرفش|ما اعرفش|مش متأكد|مش متأكدة'),
  cannot: s(
    'Sorry, I can’t.',
    'عفوًا، لا أستطيع.',
    'i cannot|sorry i cannot|i cannot right now|i cannot right now sorry|sorry i cannot right now|i am afraid not|no i am afraid not|no i cannot|no sorry|sorry no|unfortunately not|no unfortunately not|i am not able to|i cannot do it',
    'لا أستطيع|لا أقدر|ما أقدر|مش هقدر|مقدرش|آسف لا أستطيع|لا أستطيع الآن|للأسف لا|لا للأسف|ما بقدر|لا آسف|المعذرة لا أستطيع الآن|عفوا لا أستطيع|مش قادر|مش قادرة|مينفعش|ما ينفعش|مش هينفع|للأسف مش هقدر|آسف مش هقدر|آسفة مش هقدر|لا مش هقدر',
  ),
  happy_to: s('With pleasure!', 'بكل سرور!', 'with pleasure|gladly|i would love to|i would be happy to|yes with pleasure|i would be glad to|yes i would love to|i am happy to|happy to|yes gladly', 'بكل سرور|بسرور|يسعدني ذلك|يسرني ذلك|نعم بكل سرور|يشرفني|بكل سعادة|من عيوني|من عنيا|على عيني'),
  no_problem: s('No problem!', 'لا مشكلة!', 'no problem|no worries|not a problem|that is no problem|no problem at all', 'لا مشكلة|مفيش مشكلة|ما في مشكلة|مو مشكلة|ولا يهمك|بدون مشكلة|مش مشكلة'),

  // ---- thanks, sorry, please ----
  thanks: s('Thank you.', 'شكرًا.', 'thank you|thanks|thank you for that|cheers mate|ta', 'شكرا|شكرا لك|شكرا لكم|متشكر|متشكرة|مشكور|مشكورة|تسلم|تسلمي|يسلمو|أشكرك|ميرسي|شكرا ليك|شكرا ليكي|شكرا ليكم|متشكرين'),
  thanks_much: s(
    'Thank you very much!',
    'شكرًا جزيلًا!',
    'thank you very much|thank you so much|thanks a lot|many thanks|thanks so much|thanks very much|much appreciated|i appreciate it|thank you for everything|thank you for your help|thanks for your help|thanks for everything',
    'شكرا جزيلا|شكرا كثيرا|شكرا كتير|ألف شكر|شكرا جدا|مشكور جدا|جزاك الله خيرا|شكرا على المساعدة|شكرا على كل شيء|شكرا لك كثيرا|متشكر جدا|متشكرة جدا|متشكر أوي|متشكرة أوي|شكرا أوي|ربنا يخليك|ربنا يخليكي',
  ),
  welcome: s(
    'You’re welcome!',
    'عفوًا!',
    'you are welcome|not at all|my pleasure|do not mention it|anytime|you are very welcome|it is nothing|glad to help|do not worry about it',
    'عفوا|العفو|على الرحب والسعة|لا شكر على واجب|أهلا وسهلا بك|بكل ترحيب',
  ),
  excuse: s('Excuse me.', 'المعذرة.', 'excuse me|pardon me|sorry to bother you|hey excuse me|hello excuse me', 'المعذرة|عذرا|لو سمحت|لو سمحتي|لو سمحتم|عن إذنك|بعد إذنك|اعذرني'),
  sorry: s('I’m sorry.', 'أعتذر.', 'sorry|i am sorry|i am so sorry|my apologies|my bad|i apologize|i apologise|i am very sorry|sorry about that', 'آسف|آسفة|أنا آسف|أنا آسفة|أعتذر|سامحني|سامحيني|معلش|أنا آسف جدا|متأسف|متأسفة'),

  // ---- not understood ----
  dont_understand: s(
    'I don’t understand.',
    'لا أفهم.',
    'i do not understand|i did not understand|i do not get it|i do not understand you|what does that mean|what do you mean|i am confused|i am lost|i am sorry i do not understand|what does it mean|sorry i do not understand|i did not get that',
    'لا أفهم|لم أفهم|ما فهمت|مش فاهم|مش فاهمة|ماني فاهم|ما أفهم|ماذا يعني ذلك|ماذا يعني هذا|ماذا تعني|ماذا تقصد|يعني إيه|إيش يعني|شو يعني|أنا لا أفهم|لا أفهمك|عفوا لا أفهم|مفهمتش|ما فهمتش|مش فاهم حاجة|مش فاهمة حاجة|أنا مش فاهم|أنا مش فاهمة|مش واضح|ما فهمت شي|قصدك إيه|تقصد إيه|لا مش فاهم|آسف مش فاهم|آسفة مش فاهمة',
  ),
  understood: s('I understand.', 'فهمت.', 'i understand|i see|got it|understood|makes sense|i got it|now i understand|ah i see|oh i see|that is clear|okay i understand|ok i understand', 'فهمت|مفهوم|واضح|أنا أفهم|أفهم|الآن فهمت|آه فهمت|حسنا فهمت|فاهم|فاهمة|أنا فاهم|أنا فاهمة|آه فاهم|آه فاهمة|ماشي فهمت|أيوه فهمت|حاضر فهمت|تمام فهمت'),
  repeat: s(
    'Once more, please.',
    'مرة أخرى من فضلك.',
    'again|say that again|can you repeat that|repeat|one more time|come again|what did you say|pardon|once more|i did not hear you|what|sorry what|can you say that again|could you repeat that|i did not catch that|can you repeat|could you say that again|say it again|i did not hear|can you say it again|repeat that|could you repeat|excuse me what|one more time please|can you repeat please|again please',
    'أعد من فضلك|هل يمكنك أن تعيد|هل يمكن أن تعيد|مرة أخرى|كرر|ماذا قلت|ما سمعت|لم أسمع|ممكن تعيد|ممكن تكرر|مرة ثانية|مرة تانية|كمان مرة|ماذا|أعد|هل يمكنك التكرار|هل يمكن التكرار|عيد من فضلك|ممكن تاني|قول تاني|قولي تاني|قولها تاني|ممكن تقول تاني|ممكن تعيد تاني|عيد تاني|تاني من فضلك|تاني لو سمحت|بتقول إيه|قلت إيه|ماذا تقول|مسمعتش|ما سمعتش|مش سامع|مش سامعة',
  ),
  slower: s(
    'More slowly, please.',
    'ببطء أكثر من فضلك.',
    'slower|speak slowly|speak more slowly|more slowly|can you speak more slowly|slowly|speak slower|talk slower|slow down|can you slow down|could you speak more slowly|can you speak slower|could you speak slower|please speak slowly|you speak too fast|too fast|not so fast|you are talking too fast|can you talk slower',
    'ببطء|تكلم ببطء|هل يمكنك التحدث ببطء|أبطأ|أبطأ قليلا|ببطء أكثر|شوية شوية|على مهلك|بشويش|شوي شوي|الكلام سريع|بسرعة كبيرة|هل يمكن التحدث ببطء|ممكن تتكلم ببطء|ممكن بالراحة|بالراحة|بالراحة شوية|ممكن تتكلم بالراحة|اتكلم بالراحة|اتكلمي بالراحة|على مهلك شوية|واحدة واحدة|ببطء شديد|بتتكلم بسرعة|أنت تتكلم بسرعة|الكلام سريع أوي|ممكن بالراحة شوية|تكلم ببطء أكثر',
  ),
  what_is_it: s('What is this?', 'ما هذا؟', 'what is this|what is that|what is it|what are these|what are those|what is that thing|and what is that|and what is this', 'ما هذا|ما هذه|ما هو|ما هي|شو هذا|شو هاد|إيش هذا|إيه ده|إيه دي|ما ذلك|ماذا هذا|وما هذا'),

  // ---- how nice ----
  great: s(
    'Great!',
    'رائع!',
    'great|nice|cool|awesome|wonderful|amazing|perfect|fantastic|that is great|that is nice|sounds good|very good|excellent|that is awesome|super|brilliant|that is cool|that sounds great|sounds great|that is wonderful|really great|how nice|wow|that is good|good|very nice|how great|really how great|that sounds good',
    'رائع|ممتاز|حلو|عظيم|جيد|جيد جدا|هذا رائع|مدهش|جميل|هايل|يا سلام|زين|حلو جدا|هذا جيد|تحفة|روعة|برافو|ما أروع هذا|حلو أوي|جميل أوي|هايل جدا|تحفة أوي|ممتاز جدا|حلو خالص|جامد|جامد جدا|عظيم جدا',
  ),
  beautiful: s(
    'How beautiful!',
    'ما أجمل هذا!',
    'how beautiful|beautiful|so beautiful|it is beautiful|very beautiful|how pretty|lovely|very pretty|it is lovely|so pretty|it is very beautiful|it looks beautiful|what a beautiful view|how lovely|it is very nice|it is so beautiful',
    'ما أجمل هذا|ما أجمله|جميل جدا|إنه جميل|إنه جميل جدا|كم هو جميل|حلو كتير|حلو قوي|كتير حلو|ما أحلاه|ما أجملها|جميلة|جميلة جدا|حلوة أوي|حلوة|شكله حلو|شكله جميل|شكلها حلو|شكلها جميل|ده جميل|دي جميلة',
  ),
  delicious: s(
    'Very tasty!',
    'لذيذ جدًا!',
    'delicious|tasty|yummy|yum|it is delicious|very tasty|so good|very delicious|this is delicious|it tastes good|it tastes great|it is very tasty|it is tasty|this is good|so tasty|simply delicious|how tasty|it is very good|this is very good|it is really good',
    'لذيذ|لذيذ جدا|هذا لذيذ|إنه لذيذ|طعمه رائع|طعمه لذيذ|طيب جدا|زاكي|كتير زاكي|لذيذة|طعمه حلو|إنه لذيذ جدا|لذيذة جدا|ما ألذ هذا|لذيذ أوي|طعمه حلو أوي|طعمه جميل|طعمها حلو|طعمها لذيذ|تسلم إيدك|تسلم إيديك|يمي',
  ),
  good_idea: s('Good idea!', 'فكرة جيدة!', 'good idea|great idea|that is a good idea|that is a great idea|what a good idea|nice idea|sounds like a plan|yes good idea|what a great idea', 'فكرة جيدة|فكرة رائعة|فكرة حلوة|إنها فكرة جيدة|نعم فكرة جيدة|فكرة ممتازة|فكرة جميلة|فكرة حلوة أوي|دي فكرة حلوة'),
  let_go: s('Let’s go!', 'هيا بنا!', 'let us go|let us do it|go|go go|go go go|come on|yes let us go|ok let us go|let us|come on let us go|i am ready|ready|yes let us|okay let us go|yes come on|let us start|let us begin|yes let us start|i am ready to start', 'هيا|هيا بنا|يلا|يلا بينا|يلا نروح|لنذهب|نعم هيا|أنا جاهز|أنا جاهزة|جاهز|دعنا نذهب|نعم هيا بنا'),

  // ---- in a shop ----
  how_much: s(
    'How much is it?',
    'كم السعر؟',
    'how much is it|how much is this|how much|how much does it cost|what is the price|what does it cost|how much does this cost|what is the cost|how much is that|how much are they|how much do they cost|how much do i owe you|how much is it in total|how much altogether|what do i owe you|how much is everything|how much in total|how much money|price|what is the total|how much is it all together|how much will it be|how much is that in total|how much is that altogether|how much is that all together|what does everything cost|what is the total price|how much is all that|how much is all this',
    'بكم|بكم هذا|كم السعر|كم الثمن|كم سعره|كم ثمنه|بكام|بكام ده|كم يكلف|قديش|قديش هاد|كم سعرها|كم ثمنها|كم المجموع|كم الحساب|بكم هذه|كم يكلف هذا|كم|كم سعر هذا|ما السعر|ما هو السعر|كم سعر ذلك|بكم المجموع|كم المبلغ|كم الإجمالي|بكم الكل|كم سعر الكل|بكم كل هذا|كم سعر هذه|بكم ذلك|كام الحساب|الحساب كام|بكام دول|بكام دي|عامل كام|سعره كام|سعرها كام|تمنه كام|كام سعره|المجموع كام|كله بكام|الكل بكام|كله كام',
  ),
  take_it: s(
    'I’ll take it.',
    'سآخذه.',
    'i will take it|i will take this|i will take them|i will buy it|i want it|i would like it|i will have it|i will take that|i would like to buy it|i want to buy it|ok i will take it|i would like this one|i will take this one|i want this one|this one please|this one|i am buying it|i will have this one|yes i will take it|~i will have one|~i will take one|~ok i will have one|~ok i will take one|~i will buy one|~i would like one|~i want one|~give me one|then i will take it|then i will have it|good i will take it|great i will take it|i will have that|i will have that one|i will take that one',
    'سآخذه|سآخذها|سآخذ هذا|سأشتريه|سأشتريها|أريد هذا|أريده|آخذه|هاخده|باخذه|أشتريه|أريد شراءه|عايزه|سأشتري هذا|هذا من فضلك|نعم سآخذه|~سآخذ واحدة|~سآخذ واحدا|~آخذ واحدة|~آخذ واحدا|~أريد واحدة|~أريد واحدا|إذن سآخذه|إذن سآخذها|سآخذ هذه|آخذها|أريدها|هاخدها|هاخد ده|هاخد دي|هشتريه|هشتريها|عايز ده|عايزة ده|عايز دي|عايزة دي|عايزها|خلاص هاخده|ماشي هاخده|تمام هاخده|أيوه هاخده|آه هاخده|آه هاخدها|أيوه هاخدها|تمام هاخدها|ماشي هاخدها|هاخد ده لو سمحت|باخدها|رح آخده|رح آخدها',
  ),
  bill: s(
    'The bill, please.',
    'الحساب من فضلك.',
    'bill|check|bill please|check please|can i have the bill|can i have the check|may i have the bill|could i have the bill|can i pay|i would like to pay|i want to pay|can we have the bill|we would like to pay|can we pay|i am ready to pay|could i pay|pay please|can i pay please|may i pay|the cheque please|no thanks the bill|no thanks can i pay',
    'الحساب|الفاتورة|أريد الحساب|ممكن الحساب|الحساب من فضلك|الحساب لو سمحت|أريد أن أدفع|ممكن أدفع|هل يمكنني الدفع|حسابي|أريد الدفع|ممكن الفاتورة|لا شكرا الحساب من فضلك|هل تحاسبني',
  ),
  card: s(
    'By card, please.',
    'بالبطاقة من فضلك.',
    'by card|card|with card|i will pay by card|i will pay with card|can i pay by card|credit card|debit card|card please|by credit card|can i pay with card|~do you take card|~do you take cards|~do you accept cards|~do you accept card|i would like to pay by card|with my card|~contactless|~with my phone|~can i pay with my phone|~can i pay by phone|~apple pay|~i will pay with my phone|card is fine|i pay by card|is card ok|with a card',
    'بالبطاقة|بطاقة|ببطاقة|سأدفع بالبطاقة|بالكارت|بالفيزا|فيزا|كارت|بطاقة ائتمان|ببطاقة الائتمان|هل يمكنني الدفع بالبطاقة|~هل تقبلون البطاقة|ممكن أدفع بالبطاقة|الدفع بالبطاقة|أدفع بالبطاقة|أريد الدفع بالبطاقة|هدفع بالكارت|هدفع بالفيزا|هدفع فيزا|هدفع كارت|معايا فيزا|معايا كارت|ينفع فيزا|~ينفع أدفع بالكارت|بالكريدت كارت|عايز أدفع بالفيزا|ممكن أدفع بالفيزا|ممكن أدفع بالكارت|فيزا لو سمحت',
  ),
  cash: s(
    'In cash, please.',
    'نقدًا من فضلك.',
    'cash|in cash|by cash|with cash|i will pay cash|i will pay in cash|i will pay with cash|cash please|can i pay cash|can i pay in cash|i have cash|i would like to pay cash|i would like to pay in cash|cash is fine|i pay cash',
    'نقدا|كاش|سأدفع نقدا|بالنقد|أدفع كاش|أدفع نقدا|الدفع نقدا|عندي كاش|هل يمكنني الدفع نقدا|سأدفع كاش|أريد الدفع نقدا|هدفع كاش|هدفع نقدي|نقدي|معايا كاش|بالكاش|عايز أدفع كاش|ممكن أدفع كاش|ينفع كاش|ينفع أدفع كاش|فلوس كاش',
  ),
  here_you_are: s(
    'Here you are.',
    'تفضّل.',
    'here you are|here you go|here|here it is|here they are|there you go|there you are|take it|here is the money|here is my card|please take it|yes here you are|yes here it is|here is my passport|here are my papers',
    'تفضل|تفضلي|تفضلوا|خذ|خذي|خد|خدي|اتفضل|اتفضلي|هاك|هذا هو|ها هو|ها هي|نعم تفضل|نعم تفضلي|أهو|أهي|أهو اتفضل|اتفضل أهو|خد يا سيدي|أهو ده|أهي دي',
  ),
  just_looking: s(
    'I’m just looking.',
    'أتفرّج فقط.',
    'i am just looking|just looking|i am only looking|just browsing|i am browsing|i am just looking around|just looking around|i am just browsing|only looking|no i am just looking|i am looking around',
    'أتفرج فقط|أنا أتفرج فقط|بتفرج بس|فقط أشاهد|أنا فقط أنظر|بس بتفرج|أتفرج بس|أنظر فقط|لا أتفرج فقط|أنا بتفرج بس|أنا بتفرج|بتفرج|بس بتفرج شكرا|لا بتفرج بس|لا شكرا بتفرج بس|عم بتفرج|بتفرج بس شكرا|أتفرج فقط شكرا|لا شكرا أتفرج فقط',
  ),
  my_size: s('I don’t know my size.', 'لا أعرف مقاسي.', 'i do not know my size|i am not sure about my size|what size am i|i have no idea what size|what is my size|what size do i need', 'لا أعرف مقاسي|مش عارف مقاسي|مش عارفة مقاسي|ما بعرف مقاسي|ما هو مقاسي|ما مقاسي'),
  try_on: s(
    'Can I try it on?',
    'هل يمكنني قياسه؟',
    'can i try it on|may i try it on|could i try it on|can i try this on|can i try them on|i would like to try it on|~where is the fitting room|~where are the fitting rooms|~is there a fitting room|try it on|can i try it|~fitting room|can i try this|~where can i try it on|~where can i try this on|can i try that on|can i try this on|i would like to try this on|i want to try it on|i want to try this on',
    'هل يمكنني قياسه|هل يمكنني أن أقيسه|ممكن أقيسه|ممكن أجربه|هل يمكنني تجربته|~أين غرفة القياس|~غرفة القياس|هل يمكنني قياس هذا|ممكن أقيس|أريد قياسه|ممكن أجرب|أين يمكنني قياسه|عايز أقيسه|عايزة أقيسه|عايز أجربه|عايزة أجربه|أقدر أقيسه|أقدر أجربه|ينفع أقيسه|ينفع أجربه|أقيسه فين|أجربه فين|~فين البروفة|~البروفة فين|~فين غرفة القياس|~فين أوضة القياس|ممكن أجرب ده|هجربه|أريد تجربته|أريد أن أجربه|أريد أن أقيسه|ممكن أقيس ده',
  ),
  expensive: s(
    'It’s a bit expensive.',
    'إنه غالٍ قليلًا.',
    'it is a bit expensive|it is expensive|too expensive|that is expensive|it is too expensive|that is too expensive|expensive|very expensive|it is a bit too expensive|that is a bit expensive|so expensive|that is a lot|that is a lot of money|it is very expensive|that is too much|it is too much|it costs too much|that costs too much|oh that is expensive|wow that is expensive|that is a bit much|too much money|quite expensive|that is quite expensive|a bit expensive',
    'غالي|غالي جدا|هذا غالي|إنه غالي|غالي شوية|غالي شوي|إنه غال قليلا|غال جدا|غالية|كتير غالي|غالي أوي|إنه غال|إنه غال جدا|غال|هذا غال|هذا غال جدا|هذا غالي جدا|هذا كثير|إنه كثير|السعر غالي|السعر مرتفع|هذه غالية|إنها غالية|غالية جدا|غالي قوي|ده غالي|ده غالي أوي|غالي عليا|كتير أوي|ده كتير|ده كتير أوي|غالية أوي|دي غالية|دي غالية أوي|غال بعض الشيء',
  ),
  think_about: s('I’ll think about it.', 'سأفكّر في الأمر.', 'i will think about it|let me think|i need to think about it|i will think it over|let me think about it|i have to think about it|i need to think', 'سأفكر في الأمر|سأفكر|دعني أفكر|خليني أفكر|هفكر|رح فكر|أحتاج إلى التفكير'),
  something_else: s(
    'Something else, please.',
    'شيئًا آخر من فضلك.',
    'something else|something else please|yes something else|do you have something else|do you have anything else|anything else|another one|different one|another one please|can i see something else|show me something else|something different|a different one|another',
    'شيئا آخر|شيء آخر|حاجة تانية|شي تاني|غيره|نعم شيئا آخر|هل لديك شيء آخر|عندك غيره|واحد آخر|شيئا مختلفا|عايز حاجة تانية|عايزة حاجة تانية|عندكم حاجة تانية|حاجة غيره|عندك غير ده|عندكم غير ده',
  ),
  fits: s('It fits well.', 'المقاس مناسب.', 'it fits|it fits well|it fits me|yes it fits|it is my size|fits well|it fits perfectly|it is just right|yes now it fits|now it fits|this size fits me|the size is right|it is perfect', 'مناسب|المقاس مناسب|يناسبني|نعم الآن مناسب|إنه مناسب|على قدي|مضبوط|هذا المقاس مناسب|نعم الآن المقاس مناسب|مظبوط|مظبوط عليا|المقاس مظبوط|مقاسي مظبوط|على قدي بالظبط|كويس عليا|حلو عليا|تمام عليا|ده مقاسي|هذا مقاسي|مناسب جدا|المقاس مناسب جدا|المقاس تمام|مناسبة|مناسب لي|مناسبة لي|أيوه مظبوط|آه مظبوط|كده مظبوط|دلوقتي مظبوط'),
  too_big: s(
    'It’s too big.',
    'إنه كبير جدًا.',
    'it is too big|too big|it is a bit big|~i need a smaller size|~do you have a smaller size|~smaller|~smaller size|~smaller please|it is big|~a size down|~one size down|~one size smaller|it is too loose|this size is too big for me|~do you have it in a smaller size|~a smaller one please|it is too big for me|~i need a smaller one',
    'كبير جدا|إنه كبير|إنه كبير جدا|كبير علي|~أريد مقاسا أصغر|~مقاس أصغر|~أصغر|كبير شوية|هذا المقاس كبير علي|~هل لديكم مقاس أصغر|~عندكم مقاس أصغر|واسع|واسعة|واسع عليا|واسع شوية|واسع أوي|واسع جدا|كبير أوي|كبير عليا|كبيرة عليا|واسعة عليا|كبير قليلا|واسع قليلا|أكبر من اللازم|~عايز مقاس أصغر|~عايزة مقاس أصغر|~في مقاس أصغر|~فيه مقاس أصغر|~فيه أصغر|~عندكم أصغر',
  ),
  too_small: s(
    'It’s too small.',
    'إنه صغير جدًا.',
    'it is too small|too small|it is a bit small|~i need a bigger size|~do you have a bigger size|~bigger|~bigger size|~bigger please|~a size up|~one size up|~one size bigger|it is small|it is too tight|this size is too small for me|~do you have it in a bigger size|~a bigger one please|~larger|~larger size|~i need a larger size|it is too small for me|~i need a bigger one|too tight|it is tight',
    'صغير جدا|إنه صغير|إنه صغير جدا|صغير علي|~أريد مقاسا أكبر|~مقاس أكبر|~أكبر|صغير شوية|هذا المقاس صغير علي|~هل لديكم مقاس أكبر|~عندكم مقاس أكبر|ضيق|ضيق جدا|ضيق عليا|ضيق شوية|ضيق أوي|ضيقة|ضيقة عليا|صغير أوي|صغير عليا|صغيرة عليا|ضيق قليلا|صغير قليلا|أصغر من اللازم|~عايز مقاس أكبر|~عايزة مقاس أكبر|~في مقاس أكبر|~فيه مقاس أكبر|~فيه أكبر|~عندكم أكبر',
  ),
  express: s('Express, please.', 'مستعجل من فضلك.', 'express|urgent|it is urgent|fast|quickly|as fast as possible|as soon as possible|fastest|by express|i am in a hurry|asap|quick|the fast one|it has to be fast', 'مستعجل|سريع|عاجل|بسرعة|بأسرع وقت|إنه مستعجل|أسرع وقت ممكن|البريد السريع|مستعجلة|الأسرع|مستعجل أوي|آه مستعجل|أيوه مستعجل|نعم مستعجل|ضروري|سريع لو سمحت|بالبريد السريع'),
  standard: s(
    'Standard, please.',
    'عادي من فضلك.',
    'standard|normal|regular|normal please|not urgent|it is not urgent|no hurry|there is no hurry|no rush|slow|the cheaper one|the cheap one|ordinary|normal is fine|cheapest|standard is fine|it is not in a hurry',
    'عادي|غير مستعجل|ليس مستعجلا|مش مستعجل|مش مستعجلة|مو مستعجل|العادي|بدون استعجال|الأرخص|البريد العادي|لا داعي للعجلة|مش مستعجل خالص|لا مش مستعجل|لا مش مستعجلة|عادي مش مستعجل|على مهله|براحته|عادية|لا عادي|لا ليس مستعجلا',
  ),
  how_long: s(
    'How long does it take?',
    'كم يستغرق؟',
    'how long does it take|how long will it take|how long|how many days|how many days does it take|when will it arrive|when does it arrive|how long is it|how much time does it take|how much time|when will it get there|when does it get there',
    'كم يستغرق|كم من الوقت|كم يستغرق ذلك|كم يوما|كم يوم|متى يصل|متى ستصل|متى سيصل|كم من الوقت يستغرق|كم الوقت|بياخد قد إيه|كم يستغرق الأمر|هياخد قد إيه|هتاخد قد إيه|هيوصل امتى|هتوصل امتى|كام يوم|بياخد كام يوم|بيوصل امتى|قد إيه|هياخد وقت قد إيه|كم يحتاج من الوقت',
  ),
  recommend: s(
    'What do you recommend?',
    'ما الأفضل هنا؟',
    'what do you recommend|what would you recommend|what is good here|what is good|any recommendations|what do you suggest|what is your favourite|what is your favorite|what is popular|what is the best|do you have any recommendations|what should i get|what should i take|which is the best|can you recommend something|what is special here|recommend me something|what is best|~what do you have|~what have you got|~what do you sell|~what is there|~what is there to eat|~what is there to drink|~what do you have to eat|~what do you have to drink|~what is on the menu|~can i see the menu|~do you have a menu|~the menu please|~what kinds do you have',
    'بماذا تنصح|بماذا تنصحني|بماذا تنصحين|بماذا تنصحينني|ماذا تنصح|ماذا تنصحني|ما هو الأفضل|ما الأفضل|ما الأكثر طلبا|ماذا تقترح|ماذا تقترحين|تنصحني بإيه|شو بتنصحني|إيش تنصحني|ما الأفضل هنا|إيه الأحسن|إيه أحسن حاجة|إيه أحسن حاجة عندكم|أحسن حاجة هنا إيه|ترشحلي إيه|ترشح لي إيه|بتنصحني بإيه|تنصح بإيه|~عندكم إيه|~عندك إيه|~إيه عندكم|~إيه اللي عندكم|~عندك إيه ناكله|~عندكم إيه ناكله|~عندكم إيه نشربه|~ماذا لديكم|~ماذا عندكم|~ماذا لديك|~ماذا عندك|~ماذا يوجد|~ماذا يوجد لديكم|~شو عندكم|~إيش عندكم|~فيه إيه|~فيه إيه ناكله|~فيه إيه نشربه|~ممكن المنيو|~المنيو لو سمحت|~القائمة من فضلك|~هل لديكم قائمة|~ما الموجود',
  ),
  medicine: s('How do I take it?', 'كيف آخذه؟', 'how do i take it|how often should i take it|how many times a day|when should i take it|how many should i take|and how do i take it|how should i take it|how often do i take it', 'كم مرة يجب أن آخذه|كيف آخذه|كم مرة في اليوم|متى آخذه|كيف أستخدمه|كم مرة آخذه|وكيف آخذه|آخده إزاي|كام مرة في اليوم|آخده كام مرة|أستعمله إزاي|وآخده إزاي'),
  book_table: s(
    'I’d like to book a table.',
    'أودّ حجز طاولة.',
    'i would like to book a table|i would like to reserve a table|can i book a table|a table please|can i reserve a table|i want to make a reservation|i would like to make a reservation|do you have a table|reservation please|do you have a free table|i would like a table|book a table|i want to book a table|i need a table|a table|table|is there a free table|a table for us|can we have a table',
    'أريد حجز طاولة|أحجز طاولة|أريد أن أحجز طاولة|ممكن أحجز طاولة|طاولة من فضلك|هل لديكم طاولة|حجز طاولة|عايز أحجز ترابيزة|بدي أحجز طاولة|أبغى أحجز طاولة|أود حجز طاولة|عايز أحجز طاولة|عايزة أحجز طاولة|عايزة أحجز ترابيزة|عاوز أحجز ترابيزة|أحجز ترابيزة|عايز ترابيزة|محتاج ترابيزة|ترابيزة لو سمحت|ممكن أحجز ترابيزة|عايز أعمل حجز|عايز أحجز|أريد أن أحجز|أريد حجزا|أريد الحجز|عندكم ترابيزة',
  ),
  send_parcel: s('I’d like to send a parcel.', 'أريد إرسال طرد.', 'i would like to send a parcel|i want to send a package|i have a parcel|send a parcel|post a parcel|i want to post a parcel|i would like to mail a package|i have a package|i want to send a box', 'أريد إرسال طرد|أريد أن أرسل طردا|عندي طرد|إرسال طرد|عايز أبعت طرد|بدي أبعت طرد|أبغى أرسل طرد|عايزة أبعت طرد|أبعت طرد|معايا طرد|معي طرد|عايز أشحن طرد|أريد أن أبعث طردا'),
  send_postcard: s('I’d like to send a postcard.', 'أريد إرسال بطاقة بريدية.', 'i would like to send a postcard|i want to send a card|send a postcard|post a postcard|i have a postcard|i want to send a postcard|i would like to send a card', 'أريد إرسال بطاقة بريدية|أريد أن أرسل بطاقة بريدية|عندي بطاقة بريدية|إرسال بطاقة بريدية|أريد إرسال بطاقة|عايز أبعت كارت|عايزة أبعت كارت|عايز أبعت بطاقة|أبعت كارت|معايا كارت بوستال|عايز أبعت كارت بوستال|معي بطاقة بريدية'),

  under_name: s(
    'In the name of {name}.',
    'باسم {name}.',
    'in the name of {name}|under the name {name}|under the name of {name}|on the name of {name}|it is for {name}|for {name}|the reservation is for {name}',
    'باسم {name}|على اسم {name}|الحجز باسم {name}|بإسم {name}',
  ),

  // ---- about oneself, on the way ----
  live_here: s('I live here.', 'أسكن هنا.', 'i live here|yes i live here|i live here now|i live in this street|i am from here|i live in this neighbourhood|i am local', 'أسكن هنا|أنا أسكن هنا|أعيش هنا|أنا ساكن هنا|أنا ساكنة هنا|نعم أسكن هنا|أسكن هنا الآن|ساكن هنا|ساكنة هنا|أنا عايش هنا|أنا عايشة هنا|أنا من هنا|أيوه ساكن هنا|أيوه ساكنة هنا|آه ساكن هنا|أنا ساكن هنا دلوقتي'),
  no_time: s('I don’t have time.', 'ليس لديّ وقت.', 'i have no time|i do not have time|sorry i have no time|i am busy|no i do not have time|i am very busy|no i am busy|sorry i am busy|i do not have any time|no i have no time', 'ليس لدي وقت|ما عندي وقت|معنديش وقت|أنا مشغول|أنا مشغولة|مشغول|عفوا ليس لدي وقت|لا وقت لدي|لا ليس لدي وقت|مش فاضي|مش فاضية|أنا مش فاضي|أنا مش فاضية|للأسف مش فاضي|للأسف مش فاضية|ما عنديش وقت|للأسف ليس لدي وقت|للأسف أنا مشغول|للأسف أنا مشغولة'),
  must_work: s('I have to work.', 'عليّ أن أعمل.', 'i have to work|no i have to work|i must work|i need to work|i am working|i work|no i am working|i have work', 'علي أن أعمل|لا علي أن أعمل|عندي شغل|لدي عمل|أنا أعمل|لازم أشتغل|يجب أن أعمل|عندي شغل النهارده|لازم أشتغل النهارده|رايح الشغل|رايحة الشغل|للأسف عندي شغل|لا عندي شغل'),
  day_off: s('I’m off today.', 'أنا في إجازة اليوم.', 'i am off today|i have a day off|yes i am off today|today i am free|i am free today|yes i am free|i am free|i do not work today|yes i do not have to work', 'أنا في إجازة اليوم|عندي إجازة|أنا في إجازة|اليوم إجازة|نعم أنا في إجازة اليوم|أنا فاضي اليوم|أنا فاضية اليوم|أنا فاضي|أنا فاضية|فاضي النهارده|فاضية النهارده|عندي إجازة النهارده|أيوه فاضي|أيوه فاضية|أنا فاضي النهارده|أنا فاضية النهارده'),
  near: s('It’s near.', 'إنه قريب.', 'it is near|it is close|it is not far|no it is near|no it is not far|very close|close|near|nearby|just around the corner|it is nearby|no it is close|not far|no it is nearby', 'قريب|إنه قريب|ليس بعيدا|لا إنه قريب|قريب جدا|مش بعيد|لا ليس بعيدا|قريبة|قريبة جدا|قريب من هنا|مش بعيدة|قريب أوي|لا مش بعيد|لا قريب'),
  five_minutes: s('Five minutes on foot.', 'خمس دقائق مشيًا.', 'five minutes on foot|five minutes walk|five minutes|it is five minutes on foot|it is a five minute walk|about five minutes|five minutes walking', 'خمس دقائق|خمس دقائق مشيا|خمس دقايق|حوالي خمس دقائق'),
  where_is_it: s('Where is it?', 'أين هو؟', 'where is it|where is that|where|where exactly|no where is it|no where is that|where can i find it', 'أين هو|أين|وين|فين|أين هي|لا أين هو|أين ذلك|لا أين|أين يقع|فين ده|فين دي|ده فين|دي فين|هو فين|هي فين|فين المكان|فين بالظبط|فين المكان ده|أين المكان|أين بالضبط|وين المكان|أين هذا'),
  what_to_do: s('What do I have to do?', 'ماذا عليّ أن أفعل؟', 'what do i have to do|what would i have to do|what should i do|what do i need to do|what is the job|what is the work|and what would i have to do', 'ماذا علي أن أفعل|ماذا أفعل|ما هو العمل|إيش لازم أعمل|شو لازم أعمل|أعمل إيه|ما المطلوب|وماذا علي أن أفعل|هعمل إيه|المفروض أعمل إيه|إيه الشغل|إيه المطلوب|إيه المطلوب مني|ما المطلوب مني|ما العمل|ما هي الوظيفة'),
  appointment: s('I have an appointment.', 'لديّ موعد.', 'i have an appointment|yes i have an appointment|i made an appointment', 'لدي موعد|عندي موعد|نعم لدي موعد|معي موعد|أيوه عندي موعد|عندي ميعاد|أيوه عندي ميعاد|آه عندي ميعاد|معايا ميعاد'),
  colours: s(
    'What colours are there?',
    'ما الألوان الموجودة؟',
    'what colours are there|what colors are there|what colours|what colors|which colours|which colors|do you have other colours|do you have other colors|do you have another colour|do you have it in another colour|do you have it in another color|are there other colours|are there other colors|in what colours|any other colours|any other colors',
    'ما الألوان|ما الألوان الموجودة|ما الألوان المتوفرة|ما هي الألوان|شو الألوان|إيه الألوان|أي ألوان عندكم|هل هناك ألوان أخرى|هل يوجد لون آخر|في ألوان تانية|فيه ألوان تانية|عندكم لون تاني|هل يوجد بلون آخر|إيه الألوان اللي عندكم|إيه الألوان الموجودة|عندكم ألوان إيه|فيه ألوان إيه|في ألوان إيه|ألوان إيه|فيه لون تاني|في لون تاني|عندكم ألوان تانية|ما هي الألوان المتوفرة|ما هي الألوان الموجودة',
  ),
  to_go: s('To go, please.', 'للأخذ من فضلك.', 'to go|take away|takeaway|to take away|take out|i will take it with me|it is to go|i will take it away|i would like it to go', 'للأخذ|سفري|تيك أواي|تيك اواي|لآخذه معي|سآخذه معي|هاخده معايا|هاخدها معايا|آخده معايا|تيك اوي|تيك أواي لو سمحت|للبيت|أريده سفري|سآخذها معي'),
  for_here: s('For here, please.', 'هنا من فضلك.', 'for here|to eat here|eat here|eat in|i will eat it here|i will eat here|here|i am eating here|to stay|i will stay here', 'هنا|للأكل هنا|سآكل هنا|هاكل هنا|محلي|أكل هنا|هاكل هنا لو سمحت|هشرب هنا|سأشرب هنا|سأجلس هنا|هقعد هنا|هناكل هنا'),
  flowers: s('Flowers, please.', 'زهور من فضلك.', 'flowers|some flowers|a bunch of flowers|a bouquet|a bouquet of flowers|i am looking for flowers|i need flowers', 'زهور|باقة زهور|بوكيه زهور|أبحث عن زهور'),
  cheers: s('Cheers!', 'في صحتك!', 'cheers|to your health|to health|bottoms up', 'في صحتك|في صحتكم|نخبك|نخبكم|بالهناء|بالصحة|بالهنا|بالهنا والشفا|صحة'),
  for_you: s('This is for you!', 'هذا لك!', 'this is for you|here is a present for you|i brought you something|i have a present for you|here a little present|it is for you|i have something for you|i have a gift for you|i brought you a gift|i brought you a present|i got you a present|i got you something', 'هذا لك|هذه لك|أحضرت لك شيئا|عندي لك هدية|لدي هدية لك|جبتلك حاجة|لدي شيء لك|تفضل هدية صغيرة|ده ليك|ده ليكي|دي ليك|دي ليكي|ده علشانك|ده عشانك|جبتلك هدية|جبت لك هدية|جبت لك حاجة|دي هدية ليك|دي هدية ليكي'),
  its_a_gift: s('Nothing, it’s a present.', 'لا شيء، إنها هدية.', 'it is a present|it is a gift|nothing it is a present|you do not have to pay|it is free|no need to pay|it is on me|nothing it is a gift|you do not have to pay me', 'إنها هدية|هدية|هذه هدية|لا شيء إنها هدية|مجانا|على حسابي|ده هدية|دي هدية|ولا حاجة ده هدية|ولا حاجة دي هدية|ببلاش|هدية مني|إنها هدية مني'),
  can_help: s(
    'Can I help you?',
    'هل أستطيع المساعدة؟',
    'can i help you|can i help|how can i help|how can i help you|do you need help|do you need any help|may i help you|what can i do for you|are you lost|shall i help you|i can help you|let me help you',
    'هل أستطيع المساعدة|هل يمكنني المساعدة|هل يمكنني مساعدتك|هل أستطيع مساعدتك|كيف يمكنني المساعدة|كيف أساعدك|هل تحتاج إلى مساعدة|هل تحتاجين إلى مساعدة|أقدر أساعدك|ممكن أساعدك|محتاج مساعدة|محتاجة مساعدة|عايز مساعدة|عايزة مساعدة',
  ),
  looking_for: s(
    'What are you looking for?',
    'عن ماذا تبحث؟',
    'what are you looking for|are you looking for something|where do you want to go|where do you need to go|where are you going|what do you need|what are you trying to find',
    'عن ماذا تبحث|عن ماذا تبحثين|عم تبحث|عم تبحثين|إلى أين تريد الذهاب|إلى أين تذهب|بتدور على إيه|بتدوري على إيه|رايح فين|رايحة فين|عايز تروح فين|عايزة تروحي فين|شو بدك|وين رايح',
  ),
  coming: s(
    'Are you coming to the party?',
    'هل ستأتي إلى الحفلة؟',
    'are you coming to the party|will you come to the party|do you want to come to the party|would you like to come to the party|come to the party|i am having a party|there is a party|i would like to invite you|i want to invite you to a party|you are invited|there is a party on saturday|are you coming to our party|i would like to invite you to a party|i want to invite you|are you coming to the neighbourhood party|there is going to be a party on saturday|i am having a party on saturday|i am having a party will you come|i am having a party on saturday will you come|do you want to come to my party|will you come to my party|will you come|i am throwing a party|come to my party|there is a party on saturday will you come',
    'هل ستأتي إلى الحفلة|هل ستأتي إلى حفلة الحي|هل ستأتين إلى الحفلة|هل تأتي إلى الحفلة|تعال إلى الحفلة|أريد أن أدعوك إلى الحفلة|هناك حفلة|في حفلة يوم السبت|عندنا حفلة|هل تريد أن تأتي إلى الحفلة|أريد أن أدعوك|هناك حفلة يوم السبت|ستكون هناك حفلة يوم السبت|هتيجي الحفلة|هتيجي حفلة|تيجي الحفلة|عندنا حفلة يوم السبت|فيه حفلة يوم السبت|فيه حفلة|تعالى الحفلة|تعالي الحفلة|عايز أعزمك على الحفلة|عايزة أعزمك على الحفلة|أنا عامل حفلة|هعمل حفلة|لدينا حفلة يوم السبت|أريد أن أعزمك على حفلة|عندي حفلة|عندي حفلة يوم السبت|عندي حفلة هتيجي|عندي حفلة يوم السبت هتيجي|هعمل حفلة يوم السبت|عامل حفلة يوم السبت|هتيجي|هتيجي معايا|عايز أعزمك على حفلة|عايزة أعزمك على حفلة|عايز أعزمك|عايزة أعزمك|لدي حفلة يوم السبت|أقيم حفلة يوم السبت|هل ستأتي|هل تأتي',
  ),
  registering: s(
    'I need to register my address.',
    'أحتاج إلى تسجيل عنواني.',
    'i would like to register my address|i want to register my address|i need to register|i am here to register|i have just moved|i just moved here|registration|i moved|i would like to register|i want to register|i have moved|i need to register my address|i just moved|i have moved to a new flat|i have a new address',
    'أريد التسجيل|أريد تسجيل عنواني|أود التسجيل|جئت للتسجيل|انتقلت حديثا|تسجيل العنوان|انتقلت للتو|أود تسجيل عنواني|أحتاج إلى التسجيل|انتقلت إلى شقة جديدة|عندي عنوان جديد',
  ),
} as const satisfies Record<string, Saying>;

export type SayingId = keyof typeof SAYINGS;
