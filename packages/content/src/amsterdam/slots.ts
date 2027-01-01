// The slots of Amsterdam's Dutch conversations. Keys are compared the Dutch way (@lw/core nlMatchForms): any letter case, accents or not
// (één = een, café = cafe), from the start of a word (「een」 is in 「eentje」, never in 「geen」).
import type { SlotOption } from '../types';
import { daySlot, guestSlot, hourSlot } from '../townstory';
import { NL_LEXICON } from './lexicon';

/** A slot option whose Dutch is dictionary words (a noun, or an adjective and a noun); the gloss is the last word's unless given; its own words are a key. */
const opt = (id: string, nl: string, keys: string[], en: string[], ar: string[], gloss?: { en: string; ar: string }): SlotOption => {
  const noun = nl.split(' ').at(-1)!;
  const e = NL_LEXICON.get(noun);
  if (!e) throw new Error(`Slot option ${id}: ${noun} is not in the Dutch dictionary`);
  // the option's own words are a key, not its last word alone: 「jonge kaas」 and 「oude kaas」 must not both answer to 「kaas」
  return { id, ja: nl, gloss: gloss ?? { en: e.en.replace(/ \(.*\)$/, ''), ar: e.ar.replace(/ \(.*\)$/, '') }, keys: { ja: [nl, ...keys], en, ar } };
};

const NUMBERS = { 2: 'twee', 3: 'drie', 4: 'vier', 5: 'vijf', 6: 'zes', 7: 'zeven', 8: 'acht', 9: 'negen', 10: 'tien' };
/** the same hours by the 24-hour clock */
const EVENING: Record<number, string> = { 5: 'zeventien', 6: 'achttien', 7: 'negentien', 8: 'twintig', 9: 'eenentwintig', 10: 'tweeëntwintig' };
/** 「met z’n vieren」: the four of us */
const TOGETHER: Record<number, string> = { 2: 'tweeën', 3: 'drieën', 4: 'vieren', 5: 'vijven', 6: 'zessen', 7: 'zevenen', 8: 'achten' };

export const NL_SLOTS: Record<string, SlotOption[]> = {
  cafe: [
    opt('verkeerd', 'koffie verkeerd', ['verkeerd', 'latte', 'koffie met melk', 'cappuccino'], ['latte', 'milky coffee', 'coffee with milk', 'cappuccino', 'white coffee', 'flat white'], ['قهوة بالحليب', 'لاتيه', 'كابتشينو'], { en: 'milky coffee', ar: 'قهوة بالحليب' }),
    opt('koffie', 'koffie', ['koffietje', 'zwarte koffie'], ['coffee', 'a coffee'], ['قهوة']),
    opt('thee', 'thee', ['theetje', 'muntthee'], ['tea', 'a tea'], ['شاي']),
    opt('chocomel', 'chocolademelk', ['chocomel', 'warme chocolademelk', 'chocola'], ['hot chocolate', 'cocoa'], ['شوكولاتة ساخنة', 'كاكاو']),
  ],
  taart: [opt('appeltaart', 'appeltaart', ['taart', 'appel', 'stuk taart', 'stukje taart'], ['apple pie', 'pie', 'cake'], ['فطيرة التفاح', 'فطيرة'])],
  kaas: [
    opt('jong', 'jonge kaas', ['jong', 'jonge'], ['young cheese', 'young', 'mild'], ['جبن طري', 'طرية'], { en: 'young cheese', ar: 'الجبن الطري' }),
    opt('belegen', 'belegen kaas', ['belegen'], ['mature cheese', 'mature', 'medium'], ['جبن متوسط', 'متوسطة'], { en: 'mature cheese', ar: 'الجبن المتوسط' }),
    opt('oud', 'oude kaas', ['oud', 'oude', 'pittig', 'pittige'], ['old cheese', 'old', 'strong', 'aged'], ['جبن معتّق', 'معتّقة', 'جبن قديم', 'قديم'], { en: 'old cheese', ar: 'الجبن المعتّق' }),
    opt('geit', 'geitenkaas', ['geit'], ['goat cheese', 'goat'], ['جبن الماعز']),
  ],
  // the cheese is sold by the half pond (250 g): a half pond is one, a pond (500 g) two; the longer key wins (「een half pond」 is not 「een pond」)
  gewicht: [
    opt('one', 'half pond', ['halve pond', '250 gram', 'tweehonderdvijftig', 'klein stuk', 'klein stukje'], ['half a pound', '250 grams', 'a small piece'], ['نصف رطل', '250 غرامًا'], { en: 'half a pound (250 g)', ar: 'نصف رطل (250 غ)' }),
    opt('two', 'pond', ['een pond', '500 gram', 'vijfhonderd', 'groot stuk'], ['a pound', '500 grams', 'a big piece', 'half a kilo'], ['رطل', '500 غرام', 'نصف كيلو'], { en: 'a pound (500 g)', ar: 'رطل (500 غ)' }),
  ],
  wafel: [
    opt('blik', 'blik stroopwafels', ['blik', 'blikje', 'trommel', 'cadeau'], ['tin', 'a tin of stroopwafels', 'gift'], ['علبة', 'علبة «ستروبفافل»'], { en: 'a tin of stroopwafels', ar: 'علبة «ستروبفافل»' }),
    opt('choco', 'stroopwafel met chocolade', ['chocolade', 'choco', 'met chocola'], ['with chocolate', 'chocolate'], ['بالشوكولاتة'], { en: 'stroopwafel with chocolate', ar: '«ستروبفافل» بالشوكولاتة' }),
    opt('gewoon', 'stroopwafel', ['stroopwafels', 'wafel', 'wafels', 'gewoon', 'gewone', 'naturel'], ['stroopwafel', 'waffle', 'plain'], ['«ستروبفافل»', 'فافل']),
  ],
  snack: [
    opt('patat', 'patatje met', ['patat', 'patatje', 'friet', 'frietje', 'patat met', 'frites'], ['fries', 'chips', 'fries with mayo'], ['بطاطا مقلية', 'بطاطا'], { en: 'fries with mayonnaise', ar: 'بطاطا مقلية بالمايونيز' }),
    opt('kroket', 'kroket', ['kroketten', 'kroketje'], ['kroket', 'croquette'], ['«كروكيت»']),
    opt('frikandel', 'frikandel', ['frikandellen', 'frikadel'], ['frikandel', 'sausage'], ['«فريكاندل»', 'نقانق']),
    opt('kaassouffle', 'kaassoufflé', ['kaassouffle', 'souffle', 'kaas souffle'], ['cheese souffle', 'cheese snack'], ['«كاسوفليه»', 'وجبة بالجبن']),
  ],
  kaartje: [
    opt('uur', 'uurkaart', ['een uur', 'uur kaart', 'kaartje voor een uur', 'enkele reis', 'kaartje'], ['one-hour ticket', 'ticket', 'an hour'], ['تذكرة لساعة', 'تذكرة']),
    opt('dag', 'dagkaart', ['dag kaart', '24 uur', 'hele dag', 'dagkaartje'], ['day ticket', 'day pass', '24 hours'], ['تذكرة يومية', 'تذكرة يوم']),
  ],
  // where you are from (a country not listed is taken as said: 「Ik kom uit IJsland」)
  country: [
    opt('egypt', 'Egypte', [], ['egypt'], ['مصر']),
    opt('morocco', 'Marokko', [], ['morocco'], ['المغرب']),
    opt('syria', 'Syrië', ['syrie'], ['syria'], ['سوريا', 'سورية']),
    opt('saudi', 'Saoedi-Arabië', ['saoedi arabie', 'saoedi'], ['saudi arabia', 'saudi'], ['السعودية']),
    opt('turkey', 'Turkije', [], ['turkey', 'türkiye'], ['تركيا']),
    opt('england', 'Engeland', ['groot-brittannie', 'uk$'], ['england', 'uk', 'britain'], ['إنجلترا', 'بريطانيا']),
    opt('usa', 'Amerika', ['vs$', 'de vs$', 'verenigde staten'], ['usa', 'america', 'the us'], ['أمريكا', 'الولايات المتحدة']),
    opt('japan', 'Japan', [], ['japan'], ['اليابان']),
    opt('germany', 'Duitsland', [], ['germany'], ['ألمانيا']),
  ],
  hobby: [
    opt('cooking', 'koken', ['kook', 'kok'], ['cooking', 'cook'], ['الطبخ', 'أطبخ'], { en: 'cooking', ar: 'الطبخ' }),
    opt('music', 'muziek', ['luister', 'zing', 'gitaar', 'piano'], ['music'], ['الموسيقى', 'موسيقى']),
    opt('sports', 'sport', ['voetbal', 'voetballen', 'hardlopen', 'loop hard', 'zwem', 'fiets', 'fietsen'], ['sport', 'sports', 'football', 'running'], ['الرياضة', 'كرة القدم']),
    opt('games', 'spelletjes', ['gamen', 'game', 'spelletje', 'spel'], ['games', 'gaming', 'video games'], ['الألعاب', 'ألعاب الفيديو']),
    opt('travel', 'reizen', ['reis'], ['travel', 'travelling'], ['السفر', 'أسافر']),
    opt('movies', 'films', ['film', 'bioscoop', 'series', 'kijk'], ['movies', 'films', 'cinema'], ['الأفلام', 'السينما']),
    opt('books', 'lezen', ['lees', 'boeken', 'boek'], ['reading', 'books'], ['القراءة', 'الكتب']),
    opt('drawing', 'tekenen', ['teken', 'schilder', 'schilderen', 'kunst'], ['drawing', 'painting', 'art'], ['الرسم', 'أرسم']),
  ],
  // a present handed to a friend (give_gift): the street's things as you hand them over (「Ik heb een stroopwafel voor je」); the ids are the
  // shops' slot options, so the gift sheet finds the name of what was bought
  giftItem: [opt('blik', 'een blik stroopwafels', ['blik', 'blikje', 'stroopwafels'], ['a tin of stroopwafels', 'tin'], ['علبة «ستروبفافل»'], { en: 'a tin of stroopwafels', ar: 'علبة «ستروبفافل»' })],
  giftFood: [
    opt('koffie', 'een koffie', ['koffie', 'koffietje'], ['a coffee', 'coffee'], ['قهوة'], { en: 'a coffee', ar: 'قهوة' }),
    opt('verkeerd', 'een koffie verkeerd', ['koffie verkeerd', 'verkeerd'], ['a milky coffee', 'latte'], ['قهوة بالحليب'], { en: 'a milky coffee', ar: 'قهوة بالحليب' }),
    opt('thee', 'een thee', ['thee', 'theetje'], ['a tea', 'tea'], ['شاي'], { en: 'a tea', ar: 'شاي' }),
    opt('chocomel', 'een chocolademelk', ['chocolademelk', 'chocomel'], ['a hot chocolate', 'hot chocolate'], ['شوكولاتة ساخنة'], { en: 'a hot chocolate', ar: 'شوكولاتة ساخنة' }),
    opt('appeltaart', 'een stuk appeltaart', ['appeltaart', 'taart'], ['a slice of apple pie', 'apple pie'], ['قطعة فطيرة تفاح'], { en: 'a slice of apple pie', ar: 'قطعة فطيرة تفاح' }),
    opt('jong', 'een stuk jonge kaas', ['jonge kaas'], ['a piece of young cheese', 'young cheese'], ['قطعة جبن طري'], { en: 'a piece of young cheese', ar: 'قطعة جبن طري' }),
    opt('belegen', 'een stuk belegen kaas', ['belegen kaas', 'belegen'], ['a piece of mature cheese', 'mature cheese'], ['قطعة جبن متوسط'], { en: 'a piece of mature cheese', ar: 'قطعة جبن متوسط' }),
    opt('oud', 'een stuk oude kaas', ['oude kaas'], ['a piece of old cheese', 'old cheese'], ['قطعة جبن معتّق'], { en: 'a piece of old cheese', ar: 'قطعة جبن معتّق' }),
    opt('geit', 'een stuk geitenkaas', ['geitenkaas'], ['a piece of goat cheese', 'goat cheese'], ['قطعة جبن الماعز'], { en: 'a piece of goat cheese', ar: 'قطعة جبن الماعز' }),
    opt('gewoon', 'een stroopwafel', ['stroopwafel'], ['a stroopwafel', 'stroopwafel'], ['«ستروبفافل»'], { en: 'a stroopwafel', ar: '«ستروبفافل»' }),
    opt('choco', 'een stroopwafel met chocolade', ['met chocolade'], ['a chocolate stroopwafel'], ['«ستروبفافل» بالشوكولاتة'], { en: 'a stroopwafel with chocolate', ar: '«ستروبفافل» بالشوكولاتة' }),
    opt('patat', 'een patatje met', ['patatje', 'patat', 'friet'], ['fries', 'fries with mayo'], ['بطاطا مقلية'], { en: 'fries with mayonnaise', ar: 'بطاطا مقلية بالمايونيز' }),
    opt('kroket', 'een kroket', ['kroket'], ['a kroket', 'croquette'], ['«كروكيت»'], { en: 'a kroket', ar: '«كروكيت»' }),
    opt('frikandel', 'een frikandel', ['frikandel'], ['a frikandel'], ['«فريكاندل»'], { en: 'a frikandel', ar: '«فريكاندل»' }),
    opt('kaassouffle', 'een kaassoufflé', ['kaassoufflé', 'kaassouffle', 'souffle'], ['a kaassoufflé'], ['«كاسوفليه»'], { en: 'a kaassoufflé', ar: '«كاسوفليه»' }),
    opt('tulpen', 'een bos tulpen', ['tulpen'], ['a bunch of tulips', 'tulips'], ['باقة توليب'], { en: 'a bunch of tulips', ar: 'باقة توليب' }),
    opt('rozen', 'een bos rozen', ['rozen'], ['a bunch of roses', 'roses'], ['باقة ورد'], { en: 'a bunch of roses', ar: 'باقة ورد' }),
    opt('bollen', 'een zakje bollen', ['zakje bollen', 'bollen', 'tulpenbollen'], ['a bag of bulbs', 'bulbs'], ['كيس أبصال'], { en: 'a bag of tulip bulbs', ar: 'كيس أبصال توليب' }),
  ],
  // a friend's 「Wat eet je het liefst?」: the favourite food is remembered (fact favFood) and quoted later (「Heb je deze week pizza gegeten?」)
  chatfood: [
    opt('pizza', 'pizza', [], ['pizza'], ['بيتزا']),
    opt('patat', 'patat', ['friet', 'patatje'], ['fries', 'chips'], ['بطاطا مقلية']),
    opt('stamppot', 'stamppot', [], ['stamppot', 'mash'], ['«ستامبوت» (هريس الخضار)']),
    opt('pannenkoeken', 'pannenkoeken', ['pannenkoek', 'pannenkoekjes'], ['pancakes', 'pancake'], ['فطائر', 'بانكيك']),
    opt('haring', 'haring', ['haringen', 'vis'], ['herring', 'fish'], ['رنجة', 'سمك']),
    opt('kaas', 'kaas', ['kaasje'], ['cheese'], ['جبن']),
    opt('rijst', 'rijst', [], ['rice'], ['أرز']),
    opt('salade', 'salade', ['sla$'], ['salad'], ['سلطة']),
    opt('chocolade', 'chocolade', ['chocola'], ['chocolate'], ['شوكولاتة']),
    opt('falafel', 'falafel', [], ['falafel'], ['فلافل']),
  ],
  // the drogist (places.ts): what hurts; each complaint has its remedy, which is what is sold
  klacht: [
    opt('keel', 'keelpijn', ['keel', 'zere keel', 'pijn in mijn keel'], ['sore throat', 'throat'], ['التهاب الحلق', 'الحلق', 'ألم في الحلق']),
    opt('hoofd', 'hoofdpijn', ['hoofd', 'koppijn'], ['headache', 'head'], ['صداع', 'الرأس']),
    opt('verkouden', 'verkouden', ['verkoudheid', 'snotneus', 'neus', 'verstopt'], ['a cold', 'runny nose', 'nose'], ['زكام', 'الأنف'], { en: 'having a cold', ar: 'مصاب بالزكام' }),
    opt('hoest', 'hoest', ['hoesten', 'hoestje'], ['cough'], ['سعال', 'كحة']),
  ],
  // the brown café (places.ts): a drink at the bar (beer for an adult) and bitterballen
  kroeg: [
    opt('bier', 'biertje', ['bier', 'pils', 'pilsje'], ['beer', 'a beer'], ['بيرة']),
    opt('spa', 'spa rood', ['spa', 'bruiswater', 'water met bubbels', 'water'], ['sparkling water', 'water'], ['ماء فوّار', 'ماء'], { en: 'sparkling water', ar: 'ماء فوّار' }),
    opt('cola', 'cola', ['colaatje'], ['cola', 'coke'], ['كولا']),
  ],
  kroegSnack: [opt('bitterballen', 'bitterballen', ['bitterbal', 'bitterballetjes', 'balletjes'], ['bitterballen', 'meatballs'], ['«بِترْبالن»', 'كرات لحم'])],
  // the clothes shop (newshops.ts): the piece, its size (a letter of its own is a size), its colour, how it fits. A key is the start of a
  // word, so every form with another vowel is a key of its own (「rood」 / 「rode」, 「groot」 / 「grote」)
  clothes: [
    opt('tee', 'T-shirt', ['t shirt', 'tshirt', 'shirt'], ['t-shirt', 'tee', 'shirt'], ['قميص تي شيرت', 'تي شيرت', 'قميص']),
    opt('jumper', 'trui', ['vest', 'hoodie'], ['jumper', 'sweater', 'pullover'], ['كنزة', 'سترة صوف']),
    opt('trainers', 'sneakers', ['sneaker', 'gymschoen', 'schoen'], ['trainers', 'sneakers', 'shoes'], ['حذاء رياضي', 'حذاء']),
    opt('jeans', 'spijkerbroek', ['jeans', 'broek'], ['jeans', 'trousers'], ['بنطال جينز', 'جينز', 'بنطال']),
    opt('coat', 'jas', ['jack', 'winterjas', 'regenjas'], ['coat', 'jacket'], ['معطف', 'جاكيت']),
    opt('cap', 'pet', ['cap', 'muts', 'hoed'], ['cap', 'hat'], ['قبعة']),
    opt('scarf', 'sjaal', ['das'], ['scarf'], ['وشاح']),
  ],
  // the numbers are shoe sizes, for the trainers
  size: [
    opt('small', 'S', ['small', 'klein', 'de kleine', 'kleine maat', '36', '37', '38'], ['small', 'size s'], ['صغير', 'مقاس S'], { en: 'S (small)', ar: 'S (صغير)' }),
    opt('medium', 'M', ['medium', 'middel', 'gemiddeld', '39', '40', '41', '42'], ['medium', 'size m'], ['وسط', 'مقاس M'], { en: 'M (medium)', ar: 'M (وسط)' }),
    opt('large', 'L', ['large', 'groot', 'grote', 'de grote', 'grote maat', 'xl', '43', '44', '45', '46'], ['large', 'size l', 'big'], ['كبير', 'مقاس L'], { en: 'L (large)', ar: 'L (كبير)' }),
  ],
  clothesColour: [
    opt('black', 'zwart', [], ['black'], ['أسود']),
    opt('white', 'wit', [], ['white'], ['أبيض']),
    opt('red', 'rood', ['rode'], ['red'], ['أحمر']),
    opt('blue', 'blauw', [], ['blue'], ['أزرق']),
    opt('green', 'groen', [], ['green'], ['أخضر']),
    opt('yellow', 'geel', ['gele'], ['yellow'], ['أصفر']),
    opt('orange', 'oranje', [], ['orange'], ['برتقالي']),
  ],
  // asking for a bigger one means that this one is too small, and the other way round
  fit: [
    opt('just', 'goed', ['zit goed', 'zit perfect', 'zit lekker', 'past goed', 'perfect', 'precies goed', 'mijn maat'], ['fits', 'fits well', 'perfect'], ['يناسبني', 'مناسب']),
    opt('big', 'groot', ['te groot', 'grote', 'wijd', 'lang', 'kleiner', 'maat minder'], ['too big', 'big', 'loose'], ['كبير', 'واسع']),
    opt('small', 'klein', ['te klein', 'strak', 'krap', 'kort', 'groter', 'grotere'], ['too small', 'small', 'tight'], ['صغير', 'ضيق']),
  ],
  // the post counter: what is sent, what is in a parcel, and the express extra (standard is no option: nothing is added to the bill)
  post: [
    opt('parcel', 'pakket', ['pakje', 'pak', 'doos'], ['parcel', 'package', 'box'], ['طرد', 'صندوق']),
    opt('postcard', 'kaart', ['briefkaart', 'ansichtkaart', 'kaartje'], ['postcard', 'card'], ['بطاقة بريدية', 'بطاقة']),
    opt('letter', 'brief', ['brieven'], ['letter'], ['رسالة']),
  ],
  contents: [
    opt('gift', 'cadeau', ['cadeautje', 'kado'], ['a present', 'present', 'gift'], ['هدية']),
    opt('clothes', 'kleren', ['kleding', 't-shirt', 'trui', 'sjaal', 'jas'], ['clothes'], ['ملابس']),
    opt('books', 'boeken', ['boek', 'schrift'], ['books', 'book'], ['كتب', 'كتاب']),
    opt('food', 'eten', ['stroopwafel', 'kaas', 'chocola', 'hagelslag', 'drop'], ['food'], ['طعام']),
    opt('photos', "foto's", ['foto'], ['photos'], ['صور']),
  ],
  postSpeed: [opt('urgent', 'met spoed', ['spoed', 'snel', 'express', 'haast', 'zo snel mogelijk'], ['express', 'urgent', 'fast'], ['مستعجل', 'سريع'])],
  // the flower stall: a bunch of tulips or roses, or a bag of bulbs; the colour. No 「roze」 (pink): it is the start of 「rozen」
  bloem: [
    opt('bollen', 'bollen', ['bol', 'bolletjes', 'tulpenbol', 'bloembol', 'zakje'], ['bulbs', 'tulip bulbs'], ['أبصال', 'أبصال التوليب']),
    opt('tulpen', 'tulpen', ['tulp'], ['tulips', 'tulip'], ['توليب']),
    opt('rozen', 'rozen', ['roos', 'roosjes'], ['roses', 'rose'], ['ورد', 'وردة']),
  ],
  bloemKleur: [
    opt('red', 'rood', ['rode'], ['red'], ['أحمر']),
    opt('yellow', 'geel', ['gele'], ['yellow'], ['أصفر']),
    opt('white', 'wit', [], ['white'], ['أبيض']),
    opt('orange', 'oranje', [], ['orange'], ['برتقالي']),
    opt('purple', 'paars', ['paarse', 'lila'], ['purple'], ['بنفسجي']),
  ],
  // Chapters 7 and 8 (storytalks.ts). 「half negen」 is half past eight; a bare number is an hour only where the hour is asked for, and people
  // where people are (「voor vijf」 is people, 「om vijf」 and 「voor vijf uur」 an hour)
  day: daySlot(opt, {
    monday: ['op maandag', 'maandag'],
    tuesday: ['op dinsdag', 'dinsdag'],
    wednesday: ['op woensdag', 'woensdag'],
    thursday: ['op donderdag', 'donderdag'],
    friday: ['op vrijdag', 'vrijdag'],
    saturday: ['op zaterdag', 'zaterdag'],
    sunday: ['op zondag', 'zondag'],
    today: ['vandaag', 'vanavond', 'vanmiddag'],
    tomorrow: ['morgen'],
  }),
  hour: hourSlot(
    opt,
    NUMBERS,
    (w, n) => [`${w} uur`, `om ${w}$`, `${w}$`, `om ${n}$`, `om ${n + 12}$`, `${n} uur`, `${n + 12} uur`, `${EVENING[n]} uur`, `${n + 12} 00`, `${n + 12}$`, `${n}$`],
    (w, n, next) => [`half ${next}`, `om half ${next}`, `${EVENING[n]} uur dertig`, `${n} 30`, `${n + 12} 30`],
  ),
  guests: guestSlot(
    opt,
    NUMBERS,
    (w, n) => [`${w} personen`, `voor ${w}$`, `met ${w}$`, `${TOGETHER[n]}$`, `${w} mensen`, `${w}$`, `${n} personen`, `voor ${n}$`, `met ${n}$`, `${n}$`],
    (w, n) => [`om ${w}`, `half ${w}`, `${w} uur`, `om ${n}`, `half ${n}`, `${n} uur`],
  ),
  // what Daan can bring to the bridge, what there is to drink, what the glasses are raised to
  bring: [
    opt('music', 'muziek', ['speaker', 'liedjes', 'platen'], ['music', 'your speaker'], ['موسيقى']),
    opt('drink', 'iets te drinken', ['drinken', 'drankjes', 'limonade', 'sap', 'water', 'bier'], ['something to drink', 'drinks'], ['شيئًا للشرب', 'مشروبات'], { en: 'something to drink', ar: 'شيء للشرب' }),
    opt('food', 'iets te eten', ['eten', 'bitterballen', 'taart', 'kaas', 'hapjes', 'stroopwafel', 'patat', 'kroket'], ['something to eat', 'food'], ['شيئًا للأكل', 'طعامًا'], { en: 'something to eat', ar: 'شيء للأكل' }),
  ],
  partyDrink: [
    opt('lemonade', 'een limonade', ['limonade'], ['a lemonade', 'lemonade'], ['ليموناضة'], { en: 'a lemonade', ar: 'ليموناضة' }),
    opt('juice', 'een sapje', ['sap', 'jus'], ['a juice', 'juice'], ['عصيرًا', 'عصير'], { en: 'a juice', ar: 'عصير' }),
    opt('water', 'water', ['watertje'], ['water'], ['ماء']),
  ],
  toast: [
    opt('friends', 'de vriendschap', ['vriendschap', 'vrienden', 'ons$', 'jou$', 'jullie'], ['friendship', 'friends'], ['الصداقة'], { en: 'friendship', ar: 'الصداقة' }),
    opt('street', 'de buurt', ['buurt', 'gracht', 'straat', 'brug'], ['the neighbourhood'], ['الحيّ'], { en: 'the neighbourhood', ar: 'الحيّ' }),
    opt('town', 'Amsterdam', [], ['amsterdam'], ['أمستردام']),
  ],
  // the way to the post counter, and where to eat
  way: [
    opt('straight', 'rechtdoor', ['alsmaar door', 'aan het eind'], ['straight on', 'straight ahead'], ['إلى الأمام']),
    opt('left', 'links', ['linkerkant', 'linksaf'], ['on the left', 'left'], ['على اليسار', 'اليسار']),
    opt('right', 'rechts', ['rechterkant', 'rechtsaf'], ['on the right', 'right'], ['على اليمين', 'اليمين']),
  ],
  eatery: [
    opt('kroeg', "’t Hoekje", ['hoekje', 'joop', 'kroeg', 'bitterballen'], ['’t hoekje', 'joop’s'], ['«تهوكيه»'], { en: '’t Hoekje', ar: '«تهوكيه»' }),
    opt('cafe', 'het café', ['café', 'femke', 'de gracht', 'appeltaart'], ['the café', 'femke’s'], ['المقهى'], { en: 'the café', ar: 'المقهى' }),
    opt('snackbar', 'de snackbar', ['snackbar', 'mo$', 'friet', 'patat', 'kroket'], ['the snack bar', 'mo’s'], ['محل الوجبات الخفيفة'], { en: 'the snack bar', ar: 'محل الوجبات الخفيفة' }),
    opt('kaas', 'de kaaswinkel', ['kaas', 'kees'], ['the cheese shop', 'kees’s'], ['متجر الجبن'], { en: 'the cheese shop', ar: 'متجر الجبن' }),
    opt('markt', 'de markt', ['markt', 'jesse', 'stroopwafel'], ['the market', 'jesse’s'], ['السوق'], { en: 'the market', ar: 'السوق' }),
  ],
  payMethod: [
    opt('card', 'pinnen', ['pin', 'pinpas', 'met de kaart', 'kaart', 'pas', 'ik pin'], ['card', 'by card', 'debit card'], ['بطاقة', 'بالبطاقة']),
    opt('cash', 'contant', ['cash', 'met geld', 'contanten'], ['cash', 'in cash'], ['نقدًا', 'كاش']),
  ],
  // `one` comes last: on a tie of key length the first option wins, and 「twee stroopwafels en een koffie」 is two
  qty: [
    opt('two', 'twee', ['2', 'tweemaal'], ['two', '2'], ['اثنان', 'اثنين', '2']),
    opt('three', 'drie', ['3'], ['three', '3'], ['ثلاثة', '3']),
    opt('four', 'vier', ['4'], ['four', '4'], ['أربعة', '4']),
    opt('one', 'één', ['een', 'eentje', '1'], ['one', 'a', '1'], ['واحد', 'واحدة', '1']),
  ],
};
