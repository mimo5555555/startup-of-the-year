// Berlin's three new places (German step 7), open from the first day: Lieblingsstück, a second-hand clothes shop with a fitting room
// (Pauline, du), the post office at the end of the street (Thomas Lehmann, Sie), and Enzo's ice-cream cart in Mauerpark (du). The shape
// of each conversation is every town's (townshops.ts); the lines, the prices and the people are Berlin's. How a piece fits is said with
// 「das」 (「Das passt gut」, 「Das nehme ich」), so no line has to know whether it is der Pullover, die Jeans or das T-Shirt.
import type { Character, Scenario } from '../types';
import { L, S } from '../tokyo/dsl';
import { buildClothesShop, buildPostOffice, buildStand, townClothes, type TownTill } from '../townshops';
import { PAY_CHIPS, askToPay, payIntents } from './common';
import { DE_SLOTS } from './slots';

const person = (c: Omit<Character, 'speaking'> & { voice: 'f' | 'm'; pitch: number }): Character => {
  const { voice, pitch, ...rest } = c;
  return { ...rest, speaking: { rate: 1, pitch, voice } };
};
const TILL: TownTill = { ask: askToPay(), chips: PAY_CHIPS, intents: (next) => payIntents(next) };
/** every German word of a slot's options */
const wordsOf = (slot: string): string[] => DE_SLOTS[slot]!.flatMap((o) => o.keys.ja);

/** cents: the clothes by the piece, the post by what is sent (and the extra for speed), the ice cream by the scoop (`two`: the second) */
export const NEWSHOP_PRICES_DE: Record<string, number> = {
  tee: 1200, jumper: 2400, trainers: 3900, jeans: 2900, coat: 5500, cap: 900, scarf: 850,
  parcel: 1600, postcard: 125, letter: 125, urgent: 600,
  waffel: 200, becher: 200, two: 180,
};

// ---------------------------------------------------------------------------------------------------------------
// Lieblingsstück
// ---------------------------------------------------------------------------------------------------------------

export const PAULINE: Character = person({
  id: 'pauline',
  name: { ja: 'Pauline Vogt', reading: 'Pauline Vogt', en: 'Pauline Vogt', ar: 'باولينه فوغت' },
  age: 31,
  job: { en: 'Runs Lieblingsstück, a shop for second-hand clothes', ar: 'صاحبة «ليبلينغسشتوك»، متجر الملابس المستعملة' },
  bio: {
    en: 'Washes, mends and names every piece in the shop. The leather jacket by the door is called Horst and has seen more concerts than anyone in the Kiez.',
    ar: 'تغسل كل قطعة في المتجر وتصلحها وتعطيها اسمًا. السترة الجلدية عند الباب اسمها هورست، وحضرت حفلات أكثر من أي شخص في الحيّ.',
  },
  personality: { en: 'Dry, warm, honest in front of the mirror', ar: 'ساخرة بلطف، ودودة، صريحة أمام المرآة' },
  interests: ['music', 'drawing'],
  voice: 'f',
  pitch: 1.05,
  avatar: { skin: '#f1cdb6', hair: { style: 'bob', color: '#b5482f' }, top: '#2f3b4c', bottom: '#5b4a6e', shoes: '#1f1f1f', accent: '#f2c14e', accessories: ['glasses', 'scarf'] },
  locationId: 'berlin_kleidung',
  scenarioId: 'berlin_kleidung',
});

const UEBERLEGEN = S('Ich überlege es mir noch.', 'I’ll think about it.', 'سأفكّر في الأمر.');
const ANDERES_MAL = S('Nein, lieber ein anderes Mal.', 'No, another time perhaps.', 'لا، ربما في مرة أخرى.');
const TAKE_IT = ['nehme ich', 'ich nehme', 'nehm ich', 'ich nehm', 'kaufe ich', 'ich kaufe', 'will ich haben', 'mochte ich haben', 'hatte ich gern'];

export const BERLIN_KLEIDUNG: Scenario = buildClothesShop({
  id: 'berlin_kleidung',
  locationId: 'berlin_kleidung',
  characterId: 'pauline',
  setup: {
    en: 'Lieblingsstück, second-hand clothes in your Kiez. Say what you are looking for (Ich suche einen Pullover), choose a size, try it on, and pay.',
    ar: '«ليبلينغسشتوك»، ملابس مستعملة في الحيّ: القطعة المطلوبة (Ich suche einen Pullover)، ثم المقاس، ثم القياس، ثم الدفع.',
  },
  till: TILL,
  hello: L('Hallo! Suchst du etwas Bestimmtes?', 'Hi! Are you looking for anything in particular?', 'أهلًا! هل تبحث عن شيء معيّن؟'),
  helloChips: [
    S('Ich suche ein T-Shirt.', 'I’m looking for a T-shirt.', 'أبحث عن قميص تي شيرت.'),
    S('Ich suche einen Mantel.', 'I’m looking for a coat.', 'أبحث عن معطف.'),
    S('Was hast du denn alles?', 'What do you have?', 'ما الموجود عندك؟'),
    S('Ich schaue mich nur um.', 'I’m just looking around.', 'أتفرّج فقط.'),
  ],
  lookingKeys: ['schaue', 'schau mich', 'nur schauen', 'umsehen', 'umschauen', 'gucke', 'nur gucken', 'nein'],
  looking: L('Klar, schau dich ruhig um. Ich bin hier, wenn du etwas brauchst.', 'Sure, have a look around. I’m here if you need anything.', 'بالطبع، تفرّج على مهل. أنا هنا إن احتجت إلى شيء.'),
  haveKeys: ['was hast', 'was habt', 'was gibt', 'was fur', 'welche', 'klamotten', 'kleidung', 'ja$'],
  shelves: L(
    'Wir haben T-Shirts, Pullover, Jeans, Turnschuhe, Mützen, Schals und Mäntel. Was gefällt dir?',
    'We have T-shirts, jumpers, jeans, trainers, caps, scarves and coats. What do you like?',
    'لدينا قمصان وكنزات وبناطيل جينز وأحذية رياضية وقبعات وأوشحة ومعاطف. ماذا يعجبك؟',
  ),
  shelfChips: [
    S('Eine Jeans, bitte.', 'A pair of jeans, please.', 'بنطال جينز من فضلك.'),
    S('Eine Mütze.', 'A cap.', 'قبعة.'),
    S('Einen Pullover, bitte.', 'A jumper, please.', 'كنزة من فضلك.'),
    S('Turnschuhe, bitte.', 'Trainers, please.', 'حذاءً رياضيًا من فضلك.'),
  ],
  pick: L('Ich suche einen Pullover.', 'I’m looking for a jumper.', 'أبحث عن كنزة.'),
  size: L('Schön! Welche Größe hast du, S, M oder L?', 'Nice! What size are you, S, M or L?', 'جميل! ما مقاسك، S أم M أم L؟'),
  sizeChips: [S('Größe M, bitte.', 'Size M, please.', 'مقاس M من فضلك.'), S('Größe L.', 'Size L.', 'مقاس L.'), S('Größe S.', 'Size S.', 'مقاس S.'), S('Ich kenne meine Größe nicht.', 'I don’t know my size.', 'لا أعرف مقاسي.')],
  sizeIdeal: L('Größe M, bitte.', 'Size M, please.', 'مقاس M من فضلك.'),
  noIdeaKeys: ['weiss nicht', 'weiss es nicht', 'weiss ich nicht', 'weiss ich leider nicht', 'weiss meine grosse nicht', 'kenne meine grosse nicht', 'kenne ich nicht', 'kenn ich nicht', 'keine ahnung', 'nicht sicher', 'egal'],
  noIdea: L('Kein Problem. S ist klein, M ist mittel und L ist groß. Welche möchtest du?', 'No problem. S is small, M is medium and L is large. Which one would you like?', 'لا مشكلة. S صغير، وM وسط، وL كبير. أيّها تريد؟'),
  oneSize: L('Das ist eine Größe für alle, das passt bestimmt. Gefällt es dir?', 'This is one size for everybody, it’ll fit for sure. Do you like it?', 'هذا مقاس واحد للجميع، سيناسبك بالتأكيد. هل يعجبك؟'),
  oneSizeChips: [S('Ja, sehr schön.', 'Yes, very nice.', 'نعم، جميل جدًا.'), S('Was kostet das?', 'How much is it?', 'كم سعره؟'), UEBERLEGEN],
  likeKeys: ['ja$', 'schon', 'gefallt', 'kostet', 'wie viel', 'gut', 'gern', 'toll', 'super', 'klar', 'cool'],
  colour: L(
    'Und welche Farbe? Es gibt Schwarz, Weiß, Rot, Blau, Grün, Gelb und Orange.',
    'And which colour? There’s black, white, red, blue, green, yellow and orange.',
    'وأي لون؟ هناك الأسود والأبيض والأحمر والأزرق والأخضر والأصفر والبرتقالي.',
  ),
  colourChips: [S('In Blau, bitte.', 'In blue, please.', 'بالأزرق من فضلك.'), S('In Orange.', 'In orange.', 'بالبرتقالي.'), S('In Schwarz.', 'In black.', 'بالأسود.'), S('In Rot.', 'In red.', 'بالأحمر.')],
  colourIdeal: L('In Blau, bitte.', 'In blue, please.', 'بالأزرق من فضلك.'),
  noColour: L('Blau passt zu allem. Lieber Blau oder Schwarz?', 'Blue goes with everything. Blue or black?', 'الأزرق يناسب كل شيء. أزرق أم أسود؟'),
  coloursKeys: ['welche farbe', 'welche farben', 'welchen farben', 'andere farbe', 'anderen farbe', 'andere farben', 'anderen farben', 'mehr farben'],
  manyColours: L('Es gibt viele Farben. Und welche Größe hast du?', 'There are lots of colours. And what size are you?', 'هناك ألوان كثيرة. وما مقاسك؟'),
  oneColour: L('Es gibt nur diese Farbe, aber sie passt zu allem.', 'There’s only this colour, but it goes with everything.', 'هناك هذا اللون فقط، لكنه يناسب كل شيء.'),
  offer: L('Gute Wahl. Das kostet {price}. Möchtest du es anprobieren?', 'Good choice. That’s {price}. Would you like to try it on?', 'اختيار جيد. السعر {price}. هل تريد القياس؟'),
  offerPlain: L('Gute Wahl. Möchtest du es anprobieren?', 'Good choice. Would you like to try it on?', 'اختيار جيد. هل تريد القياس؟'),
  offerChips: [S('Kann ich das anprobieren?', 'Can I try this on?', 'هل يمكنني قياس هذا؟'), S('Das ist ein bisschen teuer.', 'It’s a bit expensive.', 'إنه غالٍ قليلًا.'), UEBERLEGEN],
  tryKeys: ['anprobieren', 'probiere', 'kabine', 'umkleide', 'ja$', 'gern', 'klar', 'wo ist'],
  tryIdeal: L('Kann ich das anprobieren?', 'Can I try this on?', 'هل يمكنني قياس هذا؟'),
  dearKeys: ['teuer', 'viel geld', 'rabatt', 'billiger', 'gunstiger', 'weniger'],
  dear: L('Stimmt, aber die Qualität ist wirklich gut. Probier es einfach mal an.', 'True, but the quality is really good. Just try it on.', 'صحيح، لكن الجودة عالية حقًا. جرّبه فقط.'),
  fitting: L('Klar, die Umkleidekabine ist hinten rechts. Und, wie passt es?', 'Sure, the fitting room is at the back, on the right. So, how does it fit?', 'بالطبع، غرفة القياس في الخلف على اليمين. والآن، كيف المقاس؟'),
  fitChips: [S('Das passt gut.', 'It fits well.', 'المقاس مناسب.'), S('Das ist zu groß.', 'It’s too big.', 'إنه كبير جدًا.'), S('Das ist zu klein.', 'It’s too small.', 'إنه صغير جدًا.')],
  fitIdeal: L('Das passt gut.', 'It fits well.', 'المقاس مناسب.'),
  notFitKeys: ['passt nicht', 'passt mir nicht', 'passt es nicht', 'passt leider nicht', 'passt gar nicht', 'passen nicht', 'passen mir nicht', 'sitzt nicht', 'nicht gut', 'nicht so gut', 'nicht meine grosse', 'nicht richtig'],
  notFit: L('Oh. Ist es zu groß oder zu klein?', 'Oh. Is it too big or too small?', 'أوه. هل هو كبير أم صغير؟'),
  smaller: L('Hier, eine Nummer kleiner. Ist das besser?', 'Here, one size down. Is this better?', 'خذ، مقاس أصغر. هل هذا أفضل؟'),
  bigger: L('Hier, eine Nummer größer. Ist das besser?', 'Here, one size up. Is this better?', 'خذ، مقاس أكبر. هل هذا أفضل؟'),
  betterChips: [S('Ja, jetzt passt es.', 'Yes, now it fits.', 'نعم، الآن المقاس مناسب.'), ANDERES_MAL],
  betterKeys: ['ja$', 'besser', 'viel besser', 'perfekt', 'super', 'gut', 'klar'],
  suits: L('Wow! Das steht dir richtig gut.', 'Wow! That really suits you.', 'واو! هذا يليق بك تمامًا.'),
  suitsChips: [S('Das nehme ich!', 'I’ll take it!', 'سآخذه!'), UEBERLEGEN],
  takeKeys: TAKE_IT,
  buyKeys: [...TAKE_IT, 'ja$', 'gern', 'perfekt', 'super', 'klar'],
  buyIdeal: L('Das nehme ich!', 'I’ll take it!', 'سآخذه!'),
  done: L('Danke schön! Viel Spaß damit, und bis zum nächsten Mal!', 'Thank you! Enjoy it, and see you next time!', 'شكرًا لك! بالهناء، وإلى المرة القادمة!'),
  owned: L('Aber das hast du schon zu Hause! Suchen wir etwas anderes?', 'But you already have this at home! Shall we look for something else?', 'لكن لديك هذا في البيت! هل نبحث عن شيء آخر؟'),
  short: L('Oh, das reicht leider nicht. Suchen wir etwas Günstigeres?', 'Oh, that’s not enough, I’m afraid. Shall we look for something cheaper?', 'أوه، هذا لا يكفي للأسف. هل نبحث عن شيء أرخص؟'),
  shortChips: [S('Ja, etwas anderes, bitte.', 'Yes, something else, please.', 'نعم، شيئًا آخر من فضلك.'), ANDERES_MAL],
  cheaperKeys: ['ja$', 'etwas anderes', 'was anderes', 'gunstiger', 'billiger', 'gern', 'klar', 'okay'],
  noKeys: ['nein', 'nein danke'],
  doneKeys: ['das wars'],
  laterKeys: ['nein', 'nein danke', 'das ist alles', 'das wars', 'anderes mal', 'andermal', 'uberlege', 'uberlegen', 'spater', 'gefallt mir nicht', 'nicht schon', 'doch nicht', 'tschuss', 'auf wiedersehen', 'nichts'],
  leave: L('Klar, kein Problem! Bis zum nächsten Mal!', 'Of course, no problem! See you next time!', 'بالطبع، لا مشكلة! إلى المرة القادمة!'),
});

// ---------------------------------------------------------------------------------------------------------------
// the post office
// ---------------------------------------------------------------------------------------------------------------

export const THOMAS: Character = person({
  id: 'thomas',
  name: { ja: 'Thomas Lehmann', reading: 'Thomas Lehmann', en: 'Thomas Lehmann', ar: 'توماس ليمان' },
  age: 52,
  job: { en: 'Works at the post office counter', ar: 'موظف في مكتب البريد' },
  bio: {
    en: 'Thirty years at the counter. Can read any handwriting, even a doctor’s, and knows which neighbour takes in everybody’s parcels.',
    ar: 'ثلاثون عامًا خلف الشبّاك. يقرأ أي خط، حتى خط الأطباء، ويعرف أي جار يستلم طرود الجميع.',
  },
  personality: { en: 'Correct, patient, quietly funny', ar: 'دقيق، صبور، ظريف بهدوء' },
  interests: ['travel', 'games'],
  voice: 'm',
  pitch: 0.95,
  avatar: { skin: '#eec9ae', hair: { style: 'short', color: '#7a6a5a' }, top: '#ffcc00', bottom: '#33373d', shoes: '#2a2a2a', accent: '#d40511', accessories: ['glasses', 'tie'] },
  locationId: 'berlin_post',
  scenarioId: 'berlin_post',
});

export const BERLIN_POST: Scenario = buildPostOffice({
  id: 'berlin_post',
  locationId: 'berlin_post',
  characterId: 'thomas',
  setup: {
    en: 'The post office. Say what you want to send (Ich möchte ein Paket verschicken), to which country, and how fast; then pay.',
    ar: 'مكتب البريد: الشيء المطلوب إرساله (Ich möchte ein Paket verschicken)، ثم البلد، ثم السرعة، ثم الدفع.',
  },
  till: TILL,
  hello: L('Guten Tag. Was möchten Sie verschicken?', 'Good afternoon. What would you like to send?', 'مساء الخير. ماذا تريد أن ترسل؟'),
  helloChips: [
    S('Ich möchte ein Paket verschicken.', 'I’d like to send a parcel.', 'أودّ إرسال طرد.'),
    S('Ich möchte eine Postkarte verschicken.', 'I’d like to send a postcard.', 'أودّ إرسال بطاقة بريدية.'),
    S('Einen Brief, bitte.', 'A letter, please.', 'رسالة من فضلك.'),
  ],
  sendIdeal: L('Ich möchte ein Paket verschicken, bitte.', 'I’d like to send a parcel, please.', 'أودّ إرسال طرد من فضلك.'),
  where: L('Gut. In welches Land?', 'Fine. To which country?', 'حسنًا. إلى أي بلد؟'),
  whereChips: [S('Nach Ägypten.', 'To Egypt.', 'إلى مصر.'), S('Nach Marokko.', 'To Morocco.', 'إلى المغرب.'), S('Nach England.', 'To England.', 'إلى إنجلترا.')],
  whereIdeal: L('Nach Ägypten.', 'To Egypt.', 'إلى مصر.'),
  countryKeys: wordsOf('country'),
  inside: L('Legen Sie es bitte hier hin. Es wiegt anderthalb Kilo. Was ist drin?', 'Please put it down here. It weighs a kilo and a half. What’s inside?', 'ضعه هنا من فضلك. وزنه كيلو ونصف. ماذا بداخله؟'),
  insideChips: [
    S('Ein Geschenk für meine Familie.', 'A present for my family.', 'هدية لعائلتي.'),
    S('Kleidung und Bücher.', 'Clothes and books.', 'ملابس وكتب.'),
    S('Süßigkeiten aus Berlin.', 'Sweets from Berlin.', 'حلويات من برلين.'),
  ],
  insideIdeal: L('Ein Geschenk für meine Familie.', 'A present for my family.', 'هدية لعائلتي.'),
  how: L('In Ordnung. Normal oder per Express?', 'All right. Standard or express?', 'حسنًا. عادي أم مستعجل؟'),
  howChips: [S('Normal, bitte.', 'Standard, please.', 'عادي من فضلك.'), S('Per Express, bitte.', 'Express, please.', 'مستعجل من فضلك.'), S('Wie lange dauert das?', 'How long does it take?', 'كم يستغرق ذلك؟')],
  normalKeys: ['normal', 'standard', 'gunstigste', 'billigste', 'keine eile', 'nicht eilig', 'nicht so eilig', 'nicht dringend', 'nicht per express', 'kein express', 'ohne express'],
  normalIdeal: L('Normal, bitte.', 'Standard, please.', 'عادي من فضلك.'),
  howLongKeys: ['wie lange', 'wie viele tage', 'wann', 'dauert'],
  howLong: L('Normal ungefähr zehn Tage, per Express drei Tage.', 'Standard, about ten days; express, three days.', 'العادي حوالي عشرة أيام، والمستعجل ثلاثة أيام.'),
  doneUrgent: L('Hier ist Ihre Quittung. Das ist in drei Tagen da. Schönen Tag noch!', 'Here is your receipt. It’ll be there in three days. Have a nice day!', 'تفضّل الإيصال. يصل خلال ثلاثة أيام. نهارك سعيد!'),
  done: L('Hier ist Ihre Quittung. Das ist in ungefähr zehn Tagen da. Schönen Tag noch!', 'Here is your receipt. It’ll be there in about ten days. Have a nice day!', 'تفضّل الإيصال. يصل خلال عشرة أيام تقريبًا. نهارك سعيد!'),
  short: L('Oh, das reicht leider nicht. Kein Problem, kommen Sie einfach später wieder.', 'Oh, that’s not enough, I’m afraid. No problem, just come back later.', 'أوه، هذا لا يكفي للأسف. لا مشكلة، عد لاحقًا.'),
});

// ---------------------------------------------------------------------------------------------------------------
// Enzo's ice-cream cart
// ---------------------------------------------------------------------------------------------------------------

export const ENZO: Character = person({
  id: 'enzo',
  name: { ja: 'Enzo Russo', reading: 'Enzo Russo', en: 'Enzo Russo', ar: 'إنتسو روسو' },
  age: 44,
  job: { en: 'Sells ice cream in Mauerpark', ar: 'يبيع المثلجات في «ماورپارك»' },
  bio: {
    en: 'Came from Naples for one summer, twenty years ago. His grandfather’s hazelnut recipe came with him, and it is still a secret.',
    ar: 'جاء من نابولي لصيف واحد، قبل عشرين عامًا. وجاءت معه وصفة جدّه للبندق، وما زالت سرًا.',
  },
  personality: { en: 'Generous, singing, never in a hurry', ar: 'كريم، يغنّي، لا يستعجل أبدًا' },
  interests: ['cooking', 'music'],
  voice: 'm',
  pitch: 1.03,
  avatar: { skin: '#d9a67f', hair: { style: 'short', color: '#2a211c' }, top: '#f7f3ea', bottom: '#3b5b7a', shoes: '#4a3a2a', accent: '#2f8f5b', accessories: ['apron', 'cap'] },
  locationId: 'berlin_eis',
  scenarioId: 'berlin_eis',
});

export const BERLIN_EIS: Scenario = buildStand({
  id: 'berlin_eis',
  locationId: 'berlin_eis',
  characterId: 'enzo',
  title: { en: 'An ice cream in the park', ar: 'مثلجات في الحديقة' },
  setup: {
    en: 'Enzo’s ice-cream cart in Mauerpark. Order a cone or a cup, choose a flavour (Schokolade, bitte), one scoop or two, and pay.',
    ar: 'عربة المثلجات عند إنتسو في «ماورپارك»: بسكويت أو كوب، ثم النكهة (Schokolade, bitte)، ثم كرة أو كرتان، ثم الدفع.',
  },
  kindStep: { en: 'Choose a flavour', ar: 'اختيار النكهة' },
  till: TILL,
  itemSlot: 'eis',
  kindSlot: 'eissorte',
  hello: L('Ciao! Ein Eis? In der Waffel oder im Becher?', 'Ciao! An ice cream? In a cone or in a cup?', 'تشاو! مثلجات؟ في بسكويت أم في كوب؟'),
  helloChips: [
    S('Ein Eis in der Waffel, bitte.', 'An ice cream in a cone, please.', 'مثلجات في بسكويت من فضلك.'),
    S('Ein Eis im Becher, bitte.', 'An ice cream in a cup, please.', 'مثلجات في كوب من فضلك.'),
    S('Welche Sorten gibt es?', 'What flavours are there?', 'ما النكهات الموجودة؟'),
  ],
  orderIdeal: L('Ein Eis in der Waffel, bitte.', 'An ice cream in a cone, please.', 'مثلجات في بسكويت من فضلك.'),
  kindsKeys: ['welche sorte', 'sorten', 'was gibt', 'was hast'],
  vagueKeys: ['eis', 'kugel', 'ja$', 'gern', 'klar'],
  vague: L('Gern! In der Waffel oder im Becher?', 'With pleasure! In a cone or in a cup?', 'بكل سرور! في بسكويت أم في كوب؟'),
  kinds: L('Schokolade, Vanille, Erdbeere, Zitrone und Haselnuss. In der Waffel oder im Becher?', 'Chocolate, vanilla, strawberry, lemon and hazelnut. In a cone or in a cup?', 'شوكولاتة وفانيليا وفراولة وليمون وبندق. في بسكويت أم في كوب؟'),
  kindsHere: L('Schokolade, Vanille, Erdbeere, Zitrone und Haselnuss. Welche möchtest du?', 'Chocolate, vanilla, strawberry, lemon and hazelnut. Which one would you like?', 'شوكولاتة وفانيليا وفراولة وليمون وبندق. أيّها تريد؟'),
  kindKeys: wordsOf('eissorte'),
  kind: L('Und welche Sorte? Haselnuss ist das Rezept von meinem Opa!', 'And which flavour? Hazelnut is my grandpa’s recipe!', 'وأي نكهة؟ البندق من وصفة جدّي!'),
  kindChips: [
    S('Schokolade, bitte.', 'Chocolate, please.', 'الشوكولاتة من فضلك.'),
    S('Haselnuss, bitte.', 'Hazelnut, please.', 'البندق من فضلك.'),
    S('Zitrone, bitte.', 'Lemon, please.', 'الليمون من فضلك.'),
    S('Erdbeere, bitte.', 'Strawberry, please.', 'الفراولة من فضلك.'),
  ],
  kindIdeal: L('Schokolade, bitte.', 'Chocolate, please.', 'الشوكولاتة من فضلك.'),
  more: L('Gute Wahl! Eine Kugel oder zwei?', 'Good choice! One scoop or two?', 'اختيار جيد! كرة واحدة أم اثنتان؟'),
  moreChips: [S('Zwei, bitte.', 'Two, please.', 'اثنتان من فضلك.'), S('Nur eine, bitte.', 'Just one, please.', 'واحدة فقط من فضلك.')],
  moreIntents: [
    { id: 'two', slot: 'kugeln', slotRequired: true, next: 'pay', request: true, ideal: L('Zwei, bitte.', 'Two, please.', 'اثنتان من فضلك.') },
    { id: 'one', any: ['eine', 'nur eine', 'eins', '1'], next: 'pay', request: true, ideal: L('Nur eine, bitte.', 'Just one, please.', 'واحدة فقط من فضلك.') },
  ],
  done: L('Bitte schön! Aber schnell, es schmilzt schon!', 'Here you go! But quick, it’s melting already!', 'تفضّل! لكن بسرعة، إنه يذوب!'),
  short: L('Oh, das reicht leider nicht. Macht nichts, ein anderes Mal!', 'Oh, that’s not enough, I’m afraid. Never mind, another time!', 'أوه، هذا لا يكفي للأسف. لا بأس، في مرة أخرى!'),
});

export const DE_NEWSHOPS: Scenario[] = [BERLIN_KLEIDUNG, BERLIN_POST, BERLIN_EIS];
export const DE_NEWSHOP_PEOPLE: Character[] = [PAULINE, THOMAS, ENZO];

/** what hangs in Lieblingsstück, as owned things: worn at once, kept in the Wardrobe */
export const DE_CLOTHES = townClothes('berlin', 'kleidung', {
  tee: { name: ['T-Shirt', 'T-shirt', 'قميص تي شيرت'], price: NEWSHOP_PRICES_DE.tee! },
  jumper: { name: ['Pullover', 'Jumper', 'كنزة'], price: NEWSHOP_PRICES_DE.jumper! },
  trainers: { name: ['Turnschuhe', 'Trainers', 'حذاء رياضي'], price: NEWSHOP_PRICES_DE.trainers! },
  jeans: { name: ['Jeans', 'Jeans', 'بنطال جينز'], price: NEWSHOP_PRICES_DE.jeans! },
  coat: { name: ['Mantel', 'Coat', 'معطف'], price: NEWSHOP_PRICES_DE.coat! },
  cap: { name: ['Mütze', 'Cap', 'قبعة'], price: NEWSHOP_PRICES_DE.cap! },
  scarf: { name: ['Schal', 'Scarf', 'وشاح'], price: NEWSHOP_PRICES_DE.scarf! },
});
