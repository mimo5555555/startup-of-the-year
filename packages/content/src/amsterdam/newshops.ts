// Amsterdam's three new places (Dutch step 6), open from the first day: De Kast, a second-hand clothes shop with a fitting room (Lotte,
// je), the PostNL counter at the end of the market (Marloes, u), and Willem's flower stall on the Albert Cuyp (je). The shape of each
// conversation is every town's (townshops.ts); the lines, the prices and the people are Amsterdam's. How a piece fits is said without
// naming it (「Het zit goed」), so no line has to know whether it is de trui or het T-shirt.
import type { Character, Scenario } from '../types';
import { L, S, say } from '../tokyo/dsl';
import { buildClothesShop, buildPostOffice, buildStand, townClothes, type TownTill } from '../townshops';
import { PAY_CHIPS_NL, askToPayNl, payIntentsNl } from './common';
import { NL_SLOTS } from './slots';

const person = (c: Omit<Character, 'speaking'> & { voice: 'f' | 'm'; pitch: number }): Character => {
  const { voice, pitch, ...rest } = c;
  return { ...rest, speaking: { rate: 1, pitch, voice } };
};
const TILL: TownTill = { ask: askToPayNl(), chips: PAY_CHIPS_NL, intents: (next) => payIntentsNl(next) };
/** every Dutch word of a slot's options */
const wordsOf = (slot: string): string[] => NL_SLOTS[slot]!.flatMap((o) => o.keys.ja);

/** cents: the clothes by the piece, the post by what is sent (and the extra for speed), the flowers by the bunch, the bulbs by the bag */
export const NEWSHOP_PRICES_NL: Record<string, number> = {
  tee: 1400, jumper: 2700, trainers: 4200, jeans: 3200, coat: 5200, cap: 1100, scarf: 950,
  parcel: 1500, postcard: 165, letter: 330, urgent: 600,
  tulpen: 750, rozen: 1200, bollen: 800,
};

// ---------------------------------------------------------------------------------------------------------------
// De Kast
// ---------------------------------------------------------------------------------------------------------------

export const LOTTE: Character = person({
  id: 'lotte',
  name: { ja: 'Lotte Visser', reading: 'Lotte Visser', en: 'Lotte Visser', ar: 'لوته فيسر' },
  age: 29,
  job: { en: 'Runs De Kast, a shop for second-hand clothes', ar: 'صاحبة «دي كاست»، متجر الملابس المستعملة' },
  bio: {
    en: 'Cycles half the country for one good coat. Knows who wore every jumper in the shop before you, or makes up a better story.',
    ar: 'تقطع نصف البلاد بدرّاجتها من أجل معطف جيد. تعرف من لبس كل كنزة في المتجر من قبل، أو تخترع قصة أجمل.',
  },
  personality: { en: 'Funny, quick, honest about colours', ar: 'مرحة، سريعة، صريحة في الألوان' },
  interests: ['drawing', 'travel'],
  voice: 'f',
  pitch: 1.07,
  avatar: { skin: '#f3d3bd', hair: { style: 'ponytail', color: '#d9b26a' }, top: '#3f7f83', bottom: '#5a3e2b', shoes: '#f5f5f5', accent: '#f07f23', accessories: ['scarf'] },
  locationId: 'ams_kleding',
  scenarioId: 'ams_kleding',
});

const NADENKEN = S('Ik denk er nog even over na.', 'I’ll think about it.', 'سأفكّر في الأمر.');
const ANDERE_KEER = S('Nee, liever een andere keer.', 'No, another time perhaps.', 'لا، ربما في مرة أخرى.');
const TAKE_IT = ['ik neem', 'neem het', 'neem hem', 'neem ze', 'neem die', 'ik koop', 'wil ik hebben', 'deze wordt het'];

export const AMS_KLEDING: Scenario = buildClothesShop({
  id: 'ams_kleding',
  locationId: 'ams_kleding',
  characterId: 'lotte',
  setup: {
    en: 'De Kast, second-hand clothes on your street. Say what you are looking for (Ik zoek een trui), choose a size, try it on, and pay.',
    ar: '«دي كاست»، ملابس مستعملة في شارعك: القطعة المطلوبة (Ik zoek een trui)، ثم المقاس، ثم القياس، ثم الدفع.',
  },
  till: TILL,
  hello: L('Hoi! Zoek je iets speciaals?', 'Hi! Are you looking for anything special?', 'أهلًا! هل تبحث عن شيء معيّن؟'),
  helloChips: [
    S('Ik zoek een T-shirt.', 'I’m looking for a T-shirt.', 'أبحث عن قميص تي شيرت.'),
    S('Ik zoek een jas.', 'I’m looking for a coat.', 'أبحث عن معطف.'),
    S('Wat voor kleren heb je?', 'What clothes do you have?', 'ما الملابس الموجودة عندك؟'),
    S('Ik kijk even rond.', 'I’m just looking around.', 'أتفرّج فقط.'),
  ],
  lookingKeys: ['kijk', 'rondkijken', 'even rond', 'nee'],
  looking: L('Natuurlijk, kijk rustig rond. Ik ben hier als je iets nodig hebt.', 'Of course, have a look around. I’m here if you need anything.', 'بالطبع، تفرّج على مهل. أنا هنا إن احتجت إلى شيء.'),
  haveKeys: ['wat voor', 'wat heb je', 'wat is er', 'welke kleren', 'wat verkoop', 'kleren', 'ja', 'zeker'],
  shelves: L(
    'We hebben T-shirts, truien, spijkerbroeken, sneakers, petten, sjaals en jassen. Wat vind je leuk?',
    'We have T-shirts, jumpers, jeans, trainers, caps, scarves and coats. What do you like?',
    'لدينا قمصان وكنزات وبناطيل جينز وأحذية رياضية وقبعات وأوشحة ومعاطف. ماذا يعجبك؟',
  ),
  shelfChips: [
    S('Een spijkerbroek, graag.', 'A pair of jeans, please.', 'بنطال جينز من فضلك.'),
    S('Een pet.', 'A cap.', 'قبعة.'),
    S('Een trui, graag.', 'A jumper, please.', 'كنزة من فضلك.'),
    S('Sneakers, graag.', 'Trainers, please.', 'حذاءً رياضيًا من فضلك.'),
  ],
  pick: L('Ik zoek een trui.', 'I’m looking for a jumper.', 'أبحث عن كنزة.'),
  size: L('Leuk! Welke maat heb je, S, M of L?', 'Nice! What size are you, S, M or L?', 'جميل! ما مقاسك، S أم M أم L؟'),
  sizeChips: [S('Maat M, graag.', 'Size M, please.', 'مقاس M من فضلك.'), S('Maat L.', 'Size L.', 'مقاس L.'), S('Maat S.', 'Size S.', 'مقاس S.'), S('Ik weet mijn maat niet.', 'I don’t know my size.', 'لا أعرف مقاسي.')],
  sizeIdeal: L('Maat M, graag.', 'Size M, please.', 'مقاس M من فضلك.'),
  noIdeaKeys: ['weet ik niet', 'ik weet het niet', 'weet mijn maat niet', 'weet niet', 'geen idee'],
  noIdea: L('Geen probleem. S is klein, M is medium en L is groot. Welke wil je?', 'No problem. S is small, M is medium and L is large. Which one would you like?', 'لا مشكلة. S صغير، وM وسط، وL كبير. أيّها تريد؟'),
  oneSize: L('Dit is één maat voor iedereen, dus het past zeker. Vind je het mooi?', 'This is one size for everybody, so it’ll fit for sure. Do you like it?', 'هذا مقاس واحد للجميع، فسيناسبك بالتأكيد. هل يعجبك؟'),
  oneSizeChips: [S('Ja, heel mooi.', 'Yes, very nice.', 'نعم، جميل جدًا.'), S('Wat kost het?', 'How much is it?', 'كم سعره؟'), NADENKEN],
  likeKeys: ['ja', 'mooi', 'leuk', 'kost', 'hoeveel', 'prima', 'zeker', 'heel'],
  colour: L(
    'En welke kleur? Er is zwart, wit, rood, blauw, groen, geel en oranje.',
    'And which colour? There’s black, white, red, blue, green, yellow and orange.',
    'وأي لون؟ هناك الأسود والأبيض والأحمر والأزرق والأخضر والأصفر والبرتقالي.',
  ),
  colourChips: [S('In het blauw, graag.', 'In blue, please.', 'بالأزرق من فضلك.'), S('In het oranje.', 'In orange.', 'بالبرتقالي.'), S('In het zwart.', 'In black.', 'بالأسود.'), S('In het rood.', 'In red.', 'بالأحمر.')],
  colourIdeal: L('In het blauw, graag.', 'In blue, please.', 'بالأزرق من فضلك.'),
  noColour: L('Blauw past bij alles. Blauw of zwart?', 'Blue goes with everything. Blue or black?', 'الأزرق يناسب كل شيء. أزرق أم أسود؟'),
  coloursKeys: ['welke kleur', 'welke kleuren', 'andere kleur', 'andere kleuren', 'meer kleuren'],
  manyColours: L('Er zijn veel kleuren. En welke maat heb je?', 'There are lots of colours. And what size are you?', 'هناك ألوان كثيرة. وما مقاسك؟'),
  oneColour: L('Er is alleen deze kleur, maar die past bij alles.', 'There’s only this colour, but it goes with everything.', 'هناك هذا اللون فقط، لكنه يناسب كل شيء.'),
  offer: L('Goede keuze. Dat is {price}. Wil je even passen?', 'Good choice. That’s {price}. Would you like to try it on?', 'اختيار جيد. السعر {price}. هل تريد القياس؟'),
  offerPlain: L('Goede keuze. Wil je even passen?', 'Good choice. Would you like to try it on?', 'اختيار جيد. هل تريد القياس؟'),
  offerChips: [S('Mag ik dit passen?', 'May I try this on?', 'هل يمكنني قياس هذا؟'), S('Het is een beetje duur.', 'It’s a bit expensive.', 'إنه غالٍ قليلًا.'), NADENKEN],
  tryKeys: ['passen', 'paskamer', 'ja', 'graag', 'waar', 'prima'],
  tryIdeal: L('Mag ik dit passen?', 'May I try this on?', 'هل يمكنني قياس هذا؟'),
  dearKeys: ['duur', 'veel geld', 'korting', 'goedkoper', 'minder'],
  dear: L('Klopt, maar het is echt goede kwaliteit. Pas het maar even.', 'True, but it’s really good quality. Just try it on.', 'صحيح، لكن جودته عالية حقًا. جرّبه فقط.'),
  fitting: L('Natuurlijk, de paskamer is achterin, rechts. En, hoe zit het?', 'Of course, the fitting room is at the back, on the right. So, how does it fit?', 'بالطبع، غرفة القياس في الخلف على اليمين. والآن، كيف المقاس؟'),
  fitChips: [S('Het zit goed.', 'It fits well.', 'المقاس مناسب.'), S('Het is te groot.', 'It’s too big.', 'إنه كبير جدًا.'), S('Het is te klein.', 'It’s too small.', 'إنه صغير جدًا.')],
  fitIdeal: L('Het zit goed.', 'It fits well.', 'المقاس مناسب.'),
  notFitKeys: ['past niet', 'past me niet', 'zit niet', 'niet goed', 'niet mijn maat', 'niet lekker'],
  notFit: L('O jee. Is het te groot of te klein?', 'Oh dear. Is it too big or too small?', 'أوه. هل هو كبير أم صغير؟'),
  smaller: L('Hier, één maat kleiner. Zit dit beter?', 'Here, one size down. Is this better?', 'خذ، مقاس أصغر. هل هذا أفضل؟'),
  bigger: L('Hier, één maat groter. Zit dit beter?', 'Here, one size up. Is this better?', 'خذ، مقاس أكبر. هل هذا أفضل؟'),
  betterChips: [S('Ja, nu zit het goed.', 'Yes, now it fits.', 'نعم، الآن المقاس مناسب.'), ANDERE_KEER],
  betterKeys: ['ja', 'beter', 'veel beter', 'prima', 'zeker'],
  suits: L('Wauw! Dit is echt jouw stijl.', 'Wow! This is really your style.', 'واو! هذا ذوقك تمامًا.'),
  suitsChips: [S('Ik neem het!', 'I’ll take it!', 'سآخذه!'), NADENKEN],
  takeKeys: TAKE_IT,
  buyKeys: [...TAKE_IT, 'ja', 'graag', 'prima', 'perfect', 'doe maar'],
  buyIdeal: L('Ik neem het!', 'I’ll take it!', 'سآخذه!'),
  done: L('Dank je wel! Nu heb je iets nieuws in de kast. Tot de volgende keer!', 'Thank you! Now you have something new in the wardrobe. See you next time!', 'شكرًا لك! الآن لديك شيء جديد في الخزانة. إلى المرة القادمة!'),
  owned: L('Maar dit heb je al thuis! Zullen we iets anders zoeken?', 'But you already have this at home! Shall we look for something else?', 'لكن لديك هذا في البيت! هل نبحث عن شيء آخر؟'),
  short: L('O jee, dat is niet genoeg. Zullen we iets goedkopers zoeken?', 'Oh dear, that’s not enough. Shall we look for something cheaper?', 'أوه، هذا لا يكفي. هل نبحث عن شيء أرخص؟'),
  shortChips: [S('Ja, iets anders graag.', 'Yes, something else please.', 'نعم، شيئًا آخر من فضلك.'), ANDERE_KEER],
  cheaperKeys: ['ja', 'iets anders', 'goedkoper', 'prima', 'graag'],
  noKeys: ['nee', 'nee dank', 'nee bedankt'],
  doneKeys: ['dat was het'],
  laterKeys: ['nee', 'nee dank', 'nee bedankt', 'dat is alles', 'andere keer', 'denk er', 'nadenken', 'later', 'niet leuk', 'niet mooi', 'tot ziens', 'doei', 'niets'],
  leave: L('Natuurlijk, geen probleem! Tot de volgende keer!', 'Of course, no problem! See you next time!', 'بالطبع، لا مشكلة! إلى المرة القادمة!'),
});

// ---------------------------------------------------------------------------------------------------------------
// PostNL
// ---------------------------------------------------------------------------------------------------------------

export const MARLOES: Character = person({
  id: 'marloes',
  name: { ja: 'Marloes Smit', reading: 'Marloes Smit', en: 'Marloes Smit', ar: 'مارلوس سميت' },
  age: 46,
  job: { en: 'Works at the PostNL counter', ar: 'موظفة في مكتب بريد «بوست إن إل»' },
  bio: {
    en: 'Knows half the postcodes of the city by heart. Has weighed a wedding dress, a tuba and, once, a wheel of cheese for Japan.',
    ar: 'تحفظ نصف الرموز البريدية في المدينة. وزنت فستان زفاف وآلة توبا، ومرةً قرص جبن إلى اليابان.',
  },
  personality: { en: 'Exact, calm, dry humour', ar: 'دقيقة، هادئة، دعابتها جافة' },
  interests: ['travel', 'games'],
  voice: 'f',
  pitch: 0.97,
  avatar: { skin: '#efcdb4', hair: { style: 'short', color: '#8a5a3a' }, top: '#f07f23', bottom: '#2b2f4a', shoes: '#2a2a2a', accent: '#2b2f7a', accessories: ['glasses'] },
  locationId: 'ams_post',
  scenarioId: 'ams_post',
});

export const AMS_POST: Scenario = buildPostOffice({
  id: 'ams_post',
  locationId: 'ams_post',
  characterId: 'marloes',
  setup: {
    en: 'The PostNL counter. Say what you want to send (Ik wil een pakket versturen), to which country, and how fast; then pay.',
    ar: 'مكتب البريد «بوست إن إل»: الشيء المطلوب إرساله (Ik wil een pakket versturen)، ثم البلد، ثم السرعة، ثم الدفع.',
  },
  till: TILL,
  hello: L('Goedemiddag. Wat wilt u versturen?', 'Good afternoon. What would you like to send?', 'مساء الخير. ماذا تريد أن ترسل؟'),
  helloChips: [
    S('Ik wil graag een pakket versturen.', 'I’d like to send a parcel, please.', 'أودّ إرسال طرد من فضلك.'),
    S('Ik wil graag een kaart versturen.', 'I’d like to send a postcard, please.', 'أودّ إرسال بطاقة بريدية من فضلك.'),
    S('Een brief, graag.', 'A letter, please.', 'رسالة من فضلك.'),
  ],
  sendIdeal: L('Ik wil graag een pakket versturen.', 'I’d like to send a parcel, please.', 'أودّ إرسال طرد من فضلك.'),
  where: L('Prima. Naar welk land?', 'Fine. To which country?', 'حسنًا. إلى أي بلد؟'),
  whereChips: [S('Naar Egypte.', 'To Egypt.', 'إلى مصر.'), S('Naar Marokko.', 'To Morocco.', 'إلى المغرب.'), S('Naar Engeland.', 'To England.', 'إلى إنجلترا.')],
  whereIdeal: L('Naar Egypte.', 'To Egypt.', 'إلى مصر.'),
  countryKeys: wordsOf('country'),
  inside: L('Legt u het maar hier neer. Het weegt anderhalve kilo. Wat zit erin?', 'Just put it down here. It weighs a kilo and a half. What’s inside?', 'ضعه هنا من فضلك. وزنه كيلو ونصف. ماذا بداخله؟'),
  insideChips: [
    S('Een cadeau voor mijn familie.', 'A present for my family.', 'هدية لعائلتي.'),
    S('Kleren en boeken.', 'Clothes and books.', 'ملابس وكتب.'),
    S('Eten uit Nederland.', 'Food from the Netherlands.', 'طعام من هولندا.'),
  ],
  insideIdeal: L('Een cadeau voor mijn familie.', 'A present for my family.', 'هدية لعائلتي.'),
  how: L('Oké. Gewoon of met spoed?', 'All right. Standard or express?', 'حسنًا. عادي أم مستعجل؟'),
  howChips: [S('Gewoon, graag.', 'Standard, please.', 'عادي من فضلك.'), S('Met spoed, graag.', 'Express, please.', 'مستعجل من فضلك.'), S('Hoe lang duurt het?', 'How long does it take?', 'كم يستغرق ذلك؟')],
  normalKeys: ['gewoon', 'normaal', 'standaard', 'goedkoopste', 'geen haast', 'geen spoed', 'zonder spoed', 'niet met spoed', 'niet zo snel', 'niet dringend', 'geen express'],
  normalIdeal: L('Gewoon, graag.', 'Standard, please.', 'عادي من فضلك.'),
  howLongKeys: ['hoe lang', 'hoelang', 'hoeveel dagen', 'wanneer', 'duurt'],
  howLong: L('Gewoon ongeveer tien dagen. Met spoed drie dagen.', 'Standard, about ten days. Express, three days.', 'العادي حوالي عشرة أيام. والمستعجل ثلاثة أيام.'),
  doneUrgent: L('Hier is uw bon. Het komt over drie dagen aan. Fijne dag nog!', 'Here is your receipt. It arrives in three days. Have a nice day!', 'تفضّل الإيصال. يصل خلال ثلاثة أيام. نهارك سعيد!'),
  done: L('Hier is uw bon. Het komt over ongeveer tien dagen aan. Fijne dag nog!', 'Here is your receipt. It arrives in about ten days. Have a nice day!', 'تفضّل الإيصال. يصل خلال عشرة أيام تقريبًا. نهارك سعيد!'),
  short: L('Oei, dat is niet genoeg. Geen probleem, komt u later maar terug.', 'Oops, that’s not enough. No problem, just come back later.', 'أوه، هذا لا يكفي. لا مشكلة، عد لاحقًا.'),
});

// ---------------------------------------------------------------------------------------------------------------
// Willem's flower stall
// ---------------------------------------------------------------------------------------------------------------

export const WILLEM: Character = person({
  id: 'willem',
  name: { ja: 'Willem de Boer', reading: 'Willem de Boer', en: 'Willem de Boer', ar: 'فيليم دي بور' },
  age: 58,
  job: { en: 'Sells flowers on the Albert Cuyp market', ar: 'يبيع الزهور في سوق ألبرت كاوب' },
  bio: {
    en: 'Gets up at four for the flower auction. His father had this spot on the market, and his grandmother before that.',
    ar: 'يستيقظ في الرابعة من أجل مزاد الزهور. كان هذا المكان في السوق لأبيه، وقبله لجدته.',
  },
  personality: { en: 'Loud, warm, always a joke', ar: 'عالي الصوت، دافئ، لا تفارقه الطرفة' },
  interests: ['nature', 'music'],
  voice: 'm',
  pitch: 0.9,
  avatar: { skin: '#e8bd9c', hair: { style: 'short', color: '#a9a39a' }, top: '#4a7a4f', bottom: '#3a3f4a', shoes: '#4a3a2a', accent: '#e63946', accessories: ['cap', 'apron'] },
  locationId: 'ams_bloemen',
  scenarioId: 'ams_bloemen',
});

export const AMS_BLOEMEN: Scenario = buildStand({
  id: 'ams_bloemen',
  locationId: 'ams_bloemen',
  characterId: 'willem',
  title: { en: 'Flowers from the market', ar: 'زهور من السوق' },
  setup: {
    en: 'Willem’s flower stall on the market. Order tulips, roses or bulbs, choose a colour (Rood, graag), say if it is a present, and pay.',
    ar: 'كشك الزهور عند فيليم في السوق: توليب أو ورد أو أبصال، ثم اللون (Rood, graag)، ثم هدية أم لا، ثم الدفع.',
  },
  kindStep: { en: 'Choose a colour', ar: 'اختيار اللون' },
  till: TILL,
  itemSlot: 'bloem',
  kindSlot: 'bloemKleur',
  hello: L('Goedemiddag! Verse tulpen! Tulpen, rozen of bollen?', 'Good afternoon! Fresh tulips! Tulips, roses or bulbs?', 'مساء الخير! توليب طازج! توليب أم ورد أم أبصال؟'),
  helloChips: [
    S('Een bos tulpen, graag.', 'A bunch of tulips, please.', 'باقة توليب من فضلك.'),
    S('Een bos rozen, graag.', 'A bunch of roses, please.', 'باقة ورد من فضلك.'),
    S('Welke kleuren zijn er?', 'What colours are there?', 'ما الألوان الموجودة؟'),
  ],
  orderIdeal: L('Een bos tulpen, graag.', 'A bunch of tulips, please.', 'باقة توليب من فضلك.'),
  kindsKeys: ['welke kleur', 'kleuren', 'wat heb je', 'wat is er'],
  vagueKeys: ['bloemen', 'bloemetje', 'boeket', 'bos'],
  vague: L('Natuurlijk! Tulpen, rozen of bollen?', 'Of course! Tulips, roses or bulbs?', 'بالطبع! توليب أم ورد أم أبصال؟'),
  kinds: L('Rood, geel, wit, oranje en paars. Tulpen, rozen of bollen?', 'Red, yellow, white, orange and purple. Tulips, roses or bulbs?', 'أحمر وأصفر وأبيض وبرتقالي وبنفسجي. توليب أم ورد أم أبصال؟'),
  kindsHere: L('Rood, geel, wit, oranje en paars. Welke wil je?', 'Red, yellow, white, orange and purple. Which one would you like?', 'أحمر وأصفر وأبيض وبرتقالي وبنفسجي. أيّها تريد؟'),
  kindKeys: wordsOf('bloemKleur'),
  kind: L('En welke kleur? Geel is vandaag het mooist!', 'And which colour? Yellow is the prettiest today!', 'وأي لون؟ الأصفر هو الأجمل اليوم!'),
  kindChips: [
    S('Rood, graag.', 'Red, please.', 'الأحمر من فضلك.'),
    S('Geel, graag.', 'Yellow, please.', 'الأصفر من فضلك.'),
    S('Oranje.', 'Orange.', 'البرتقالي.'),
    S('Paars, graag.', 'Purple, please.', 'البنفسجي من فضلك.'),
  ],
  kindIdeal: L('Rood, graag.', 'Red, please.', 'الأحمر من فضلك.'),
  more: L('Mooie keuze! Is het een cadeautje?', 'Lovely choice! Is it a present?', 'اختيار جميل! هل هي هدية؟'),
  moreChips: [S('Ja, het is een cadeautje.', 'Yes, it’s a present.', 'نعم، إنها هدية.'), S('Nee, voor thuis.', 'No, for home.', 'لا، للبيت.')],
  moreIntents: [
    { id: 'for_home', any: ['nee', 'voor thuis', 'voor mezelf', 'voor mij', 'voor mijn huis', 'hoeft niet', 'niet nodig'], next: 'pay' },
    { id: 'present', any: ['ja', 'cadeau', 'kado', 'voor een', 'voor mijn', 'voor de', 'vriend', 'graag'], none: ['nee', 'geen'], next: 'wrap' },
  ],
  wrap: [
    say(L('Dan maak ik er iets moois van. Dat is dan {total}. Pinnen of contant?', 'Then I’ll make it look nice. That will be {total}, then. Card or cash?', 'إذن سأغلّفها تغليفًا جميلًا. المجموع {total}. بالبطاقة أم نقدًا؟'), { flag: 'priced' }),
    say(L('Dan maak ik er iets moois van. Pinnen of contant?', 'Then I’ll make it look nice. Card or cash?', 'إذن سأغلّفها تغليفًا جميلًا. بالبطاقة أم نقدًا؟')),
  ],
  done: L('Alsjeblieft! Veel plezier ermee, en tot de volgende keer!', 'Here you go! Enjoy, and see you next time!', 'تفضّل! بالهناء، وإلى المرة القادمة!'),
  short: L('Oei, dat is niet genoeg. Geen probleem, een andere keer!', 'Oops, that’s not enough. No problem, another time!', 'أوه، هذا لا يكفي. لا مشكلة، مرة أخرى!'),
});

export const NL_NEWSHOPS: Scenario[] = [AMS_KLEDING, AMS_POST, AMS_BLOEMEN];
export const NL_NEWSHOP_PEOPLE: Character[] = [LOTTE, MARLOES, WILLEM];

/** what hangs in De Kast, as owned things: worn at once, kept in the Wardrobe */
export const NL_CLOTHES = townClothes('ams', 'kleding', {
  tee: { name: ['T-shirt', 'T-shirt', 'قميص تي شيرت'], price: NEWSHOP_PRICES_NL.tee! },
  jumper: { name: ['trui', 'Jumper', 'كنزة'], price: NEWSHOP_PRICES_NL.jumper! },
  trainers: { name: ['sneakers', 'Trainers', 'حذاء رياضي'], price: NEWSHOP_PRICES_NL.trainers! },
  jeans: { name: ['spijkerbroek', 'Jeans', 'بنطال جينز'], price: NEWSHOP_PRICES_NL.jeans! },
  coat: { name: ['jas', 'Coat', 'معطف'], price: NEWSHOP_PRICES_NL.coat! },
  cap: { name: ['pet', 'Cap', 'قبعة'], price: NEWSHOP_PRICES_NL.cap! },
  scarf: { name: ['sjaal', 'Scarf', 'وشاح'], price: NEWSHOP_PRICES_NL.scarf! },
});
