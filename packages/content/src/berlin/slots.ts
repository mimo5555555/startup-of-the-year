// The slots of Berlin's German conversations: `bakery` (what you eat), `bakeryDrink` (what you drink with it), `qty` (how many).
// Keys are compared the German way (@lw/core deMatchForms): any letter case, umlauts or not (Brötchen = Broetchen = Brotchen), from
// the start of a word (「ein」 is in 「eine」, never in 「kein」).
import type { SlotOption } from '../types';
import { daySlot, guestSlot, hourSlot } from '../townstory';
import { DE_LEXICON } from './lexicon';

/**
 * A slot option whose German is dictionary words (a noun, or a noun with its article: 「die Lampe」); the gloss is the noun's (its last
 * word); its own spelling is always a key, and the noun alone too.
 */
const opt = (id: string, de: string, keys: string[], en: string[], ar: string[], gloss?: SlotOption['gloss']): SlotOption => {
  const noun = de.split(' ').at(-1)!;
  const e = DE_LEXICON.get(noun);
  if (!e) throw new Error(`Slot option ${id}: ${noun} is not in the German dictionary`);
  const own = noun === de ? [de] : [de, noun];
  return { id, ja: de, gloss: gloss ?? { en: e.en.replace(/ \(.*\)$/, ''), ar: e.ar.replace(/ \(.*\)$/, '') }, keys: { ja: [...own, ...keys], en, ar } };
};
/** the same for words that only count together: 「zu groß」 without 「groß」, which would also be found in 「Größe」; 「acht Uhr」 without 「Uhr」 */
const phrase = (...a: Parameters<typeof opt>): SlotOption => {
  const o = opt(...a);
  return { ...o, keys: { ...o.keys, ja: o.keys.ja.filter((k) => k !== o.ja.split(' ').at(-1)) } };
};

const NUMBERS = { 2: 'zwei', 3: 'drei', 4: 'vier', 5: 'fünf', 6: 'sechs', 7: 'sieben', 8: 'acht', 9: 'neun', 10: 'zehn' };
/** the same hours by the 24-hour clock */
const EVENING: Record<number, string> = { 5: 'siebzehn', 6: 'achtzehn', 7: 'neunzehn', 8: 'zwanzig', 9: 'einundzwanzig', 10: 'zweiundzwanzig' };
/** 「wir sind zu viert」: there are four of us */
const TOGETHER: Record<number, string> = { 2: 'zu zweit', 3: 'zu dritt', 4: 'zu viert', 5: 'zu fünft', 6: 'zu sechst', 7: 'zu siebt', 8: 'zu acht$' };

export const DE_SLOTS: Record<string, SlotOption[]> = {
  bakery: [
    // Berliners say Schrippe; the rest of Germany says Brötchen (or Semmel in the south)
    opt('broetchen', 'Brötchen', ['schrippe', 'schrippen', 'semmel', 'semmeln'], ['roll', 'rolls', 'bread roll', 'bread'], ['خبز صغير', 'خبز', 'خبزة', 'رغيف', 'رغيف خبز']),
    opt('brezel', 'Brezel', ['brezeln', 'breze'], ['pretzel', 'pretzels'], ['بريتزل', 'بريتزل مملح']),
    opt('croissant', 'Croissant', ['croissants'], ['croissant', 'croissants'], ['كرواسون', 'كرواسان']),
    // in Berlin a Pfannkuchen is the jam doughnut that the rest of Germany calls a Berliner
    opt('pfannkuchen', 'Pfannkuchen', ['berliner', 'krapfen'], ['doughnut', 'donut', 'jam doughnut'], ['دونات', 'دونات محشوة']),
  ],
  bakeryDrink: [
    opt('kaffee', 'Kaffee', ['kaffe', 'cafe', 'cappuccino', 'latte'], ['coffee', 'a coffee', 'cappuccino', 'latte'], ['قهوة', 'كابتشينو', 'لاتيه']),
    opt('kakao', 'Kakao', ['heisse schokolade', 'schokolade'], ['hot chocolate', 'cocoa'], ['كاكاو', 'شوكولاتة ساخنة']),
  ],
  spaeti: [
    opt('clubmate', 'Club-Mate', ['club mate', 'clubmate', 'mate'], ['club-mate', 'mate'], ['كلوب ماتيه', 'ماتيه']),
    opt('wasser', 'Wasser', ['mineralwasser', 'sprudel', 'sprudelwasser'], ['water', 'a water', 'sparkling water'], ['ماء', 'مياه']),
    opt('schorle', 'Apfelschorle', ['apfelschorlen', 'schorle', 'apfelsaft'], ['apple spritzer', 'apple juice', 'spritzer'], ['عصير تفاح بالصودا', 'عصير تفاح']),
    opt('cola', 'Cola', ['colas', 'coca cola', 'coca-cola', 'cola zero', 'coke'], ['cola', 'coke', 'a cola'], ['كولا']),
  ],
  doener: [
    opt('doener', 'Döner', ['doner', 'doener', 'kebab', 'döner kebab', 'dönerkebab'], ['doner', 'döner', 'kebab', 'doner kebab'], ['دونر', 'كباب']),
    opt('duerum', 'Dürüm', ['durum', 'dürum', 'yufka', 'wrap'], ['durum', 'dürüm', 'wrap'], ['دوروم', 'لفّة']),
    opt('falafel', 'Falafel', ['falafeln'], ['falafel'], ['فلافل']),
  ],
  ticket: [
    opt('einzel', 'Fahrschein', ['einzelfahrschein', 'einzelticket', 'fahrkarte', 'ticket', 'berlin ab', 'einzelfahrt'], ['ticket', 'single ticket', 'a ticket'], ['تذكرة', 'تذكرة ذهاب']),
    opt('tageskarte', 'Tageskarte', ['tagesticket', '24 stunden', '24-stunden-karte', 'ganzen tag'], ['day ticket', 'day pass', '24 hour ticket'], ['تذكرة يومية', 'تذكرة يوم']),
    opt('kurzstrecke', 'Kurzstrecke', ['kurzstrecken'], ['short trip', 'short-trip ticket', 'short ticket'], ['مسافة قصيرة', 'تذكرة قصيرة']),
  ],
  // with the article, so Greta can say it back: 「Ah, die Lampe!」, 「Ah, das Fahrrad!」
  floh: [
    opt('lampe', 'die Lampe', ['leuchte', 'stehlampe'], ['lamp', 'the lamp'], ['مصباح', 'المصباح']),
    opt('platte', 'die Schallplatte', ['platte', 'vinyl', 'lp', 'schallplatten'], ['record', 'vinyl', 'the record'], ['أسطوانة', 'الأسطوانة']),
    opt('jacke', 'die Jacke', ['lederjacke', 'jeansjacke'], ['jacket', 'the jacket'], ['سترة', 'جاكيت']),
    opt('kamera', 'die Kamera', ['fotoapparat', 'fotokamera'], ['camera', 'the camera'], ['كاميرا', 'الكاميرا']),
    opt('fahrrad', 'das Fahrrad', ['rad', 'velo', 'bike'], ['bike', 'bicycle', 'the bike'], ['درّاجة', 'الدراجة', 'دراجة']),
  ],
  // where you are from (a country not listed is taken as said: 「Ich komme aus Island」)
  country: [
    opt('egypt', 'Ägypten', [], ['egypt'], ['مصر']),
    opt('morocco', 'Marokko', [], ['morocco'], ['المغرب']),
    opt('syria', 'Syrien', [], ['syria'], ['سوريا', 'سورية']),
    opt('saudi', 'Saudi-Arabien', ['saudi arabien', 'saudi'], ['saudi arabia', 'saudi'], ['السعودية']),
    opt('jordan', 'Jordanien', [], ['jordan'], ['الأردن']),
    opt('lebanon', 'Libanon', ['dem libanon'], ['lebanon'], ['لبنان']),
    opt('iraq', 'Irak', ['dem irak'], ['iraq'], ['العراق']),
    opt('uae', 'Emiraten', ['vae$', 'den emiraten', 'vereinigten arabischen emiraten'], ['uae', 'emirates'], ['الإمارات']),
    opt('england', 'England', ['großbritannien', 'uk$'], ['england', 'uk', 'britain'], ['إنجلترا', 'بريطانيا']),
    opt('usa', 'USA', ['amerika', 'den usa', 'vereinigten staaten'], ['usa', 'america', 'the us'], ['أمريكا', 'الولايات المتحدة']),
    opt('turkey', 'Türkei', ['der turkei'], ['turkey', 'türkiye'], ['تركيا']),
    opt('japan', 'Japan', [], ['japan'], ['اليابان']),
  ],
  // what you like doing (the ids are the topics' hobbies, as in Tokyo)
  hobby: [
    opt('cooking', 'Kochen', ['koche', 'koch'], ['cooking', 'cook'], ['الطبخ', 'أطبخ']),
    opt('music', 'Musik', ['hore', 'singe', 'gitarre', 'klavier'], ['music'], ['الموسيقى', 'موسيقى']),
    opt('sports', 'Sport', ['fussball', 'laufe', 'jogge', 'joggen', 'schwimme', 'tanze', 'basketball'], ['sport', 'sports', 'football', 'running'], ['الرياضة', 'كرة القدم']),
    opt('games', 'Spiele', ['videospiele', 'zocke', 'zocken', 'gaming'], ['games', 'gaming', 'video games'], ['الألعاب', 'ألعاب الفيديو']),
    opt('travel', 'Reisen', ['reise'], ['travel', 'travelling'], ['السفر', 'أسافر']),
    opt('movies', 'Filme', ['film', 'kino', 'serien', 'schaue'], ['movies', 'films', 'cinema'], ['الأفلام', 'السينما']),
    opt('books', 'Lesen', ['lese', 'bucher', 'buch'], ['reading', 'books'], ['القراءة', 'الكتب']),
    opt('drawing', 'Zeichnen', ['zeichne', 'male', 'malen', 'kunst'], ['drawing', 'painting', 'art'], ['الرسم', 'أرسم']),
  ],
  // a present handed to a friend (give_gift): the street's things in the accusative, as you hand them over (「Ich habe eine Brezel für
  // dich」); the ids are the shops' slot options, so the gift sheet finds the name of what was bought
  giftItem: [
    opt('lampe', 'eine Lampe', ['leuchte'], ['lamp', 'a lamp'], ['مصباح']),
    opt('platte', 'eine Schallplatte', ['platte', 'vinyl'], ['record', 'a record', 'vinyl'], ['أسطوانة']),
    opt('jacke', 'eine Jacke', [], ['jacket', 'a jacket'], ['سترة']),
    opt('kamera', 'eine Kamera', ['fotoapparat'], ['camera', 'a camera'], ['كاميرا']),
  ],
  giftFood: [
    opt('broetchen', 'ein Brötchen', ['schrippe'], ['roll', 'a roll'], ['خبز صغير']),
    opt('brezel', 'eine Brezel', [], ['pretzel', 'a pretzel'], ['بريتزل']),
    opt('croissant', 'ein Croissant', [], ['croissant', 'a croissant'], ['كرواسون']),
    opt('pfannkuchen', 'einen Pfannkuchen', ['berliner'], ['doughnut', 'a doughnut'], ['دونات']),
    opt('kaffee', 'einen Kaffee', [], ['coffee', 'a coffee'], ['قهوة']),
    opt('kakao', 'einen Kakao', [], ['hot chocolate', 'cocoa'], ['كاكاو']),
    opt('clubmate', 'eine Club-Mate', ['mate', 'club mate'], ['club-mate', 'mate'], ['كلوب ماتيه']),
    opt('wasser', 'ein Wasser', [], ['water', 'a water'], ['ماء']),
    opt('schorle', 'eine Apfelschorle', ['schorle'], ['apple spritzer', 'spritzer'], ['عصير تفاح بالصودا']),
    opt('cola', 'eine Cola', [], ['cola', 'coke'], ['كولا']),
    opt('doener', 'einen Döner', ['doner', 'kebab'], ['doner', 'kebab'], ['دونر']),
    opt('duerum', 'einen Dürüm', ['durum', 'wrap'], ['durum', 'wrap'], ['دوروم']),
    opt('falafel', 'eine Falafel', [], ['falafel'], ['فلافل']),
  ],
  // a friend's 「Was isst du am liebsten?」: the favourite food is remembered (fact favFood) and quoted later (「Hast du diese Woche
  // Pizza gegessen?」)
  chatfood: [
    opt('pizza', 'Pizza', [], ['pizza'], ['بيتزا']),
    opt('doener', 'Döner', ['doner', 'kebab'], ['doner', 'kebab'], ['دونر']),
    opt('pasta', 'Pasta', ['nudeln', 'spaghetti'], ['pasta', 'noodles', 'spaghetti'], ['معكرونة']),
    opt('currywurst', 'Currywurst', ['wurst'], ['currywurst', 'sausage'], ['كاري فورست'], { en: 'currywurst', ar: '«كاري فورست»' }),
    opt('kuchen', 'Kuchen', ['torte'], ['cake'], ['كعك', 'كيك']),
    opt('sushi', 'Sushi', [], ['sushi'], ['سوشي']),
    opt('falafel', 'Falafel', [], ['falafel'], ['فلافل']),
    opt('reis', 'Reis', [], ['rice'], ['أرز', 'رز']),
    opt('salat', 'Salat', [], ['salad'], ['سلطة']),
    opt('schokolade', 'Schokolade', [], ['chocolate'], ['شوكولاتة']),
  ],
  // the Apotheke (places.ts): what hurts; each complaint has its remedy, which is what is sold
  beschwerde: [
    opt('hals', 'Halsschmerzen', ['hals', 'halsweh', 'halsschmerz'], ['sore throat', 'throat'], ['التهاب الحلق', 'الحلق']),
    opt('kopf', 'Kopfschmerzen', ['kopf', 'kopfweh'], ['headache', 'head'], ['صداع', 'الرأس']),
    opt('schnupfen', 'Schnupfen', ['nase', 'erkältet', 'erkaltet', 'erkältung', 'verschnupft'], ['runny nose', 'a cold', 'nose'], ['زكام', 'الأنف']),
    opt('husten', 'Husten', ['huste'], ['cough'], ['سعال', 'كحة']),
  ],
  // the Kneipe (places.ts): a drink at the bar (beer for an adult) and a Bulette, Berlin's meatball
  kneipe: [
    opt('bier', 'Bier', ['pils', 'helles', 'bierchen'], ['beer', 'a beer'], ['بيرة']),
    opt('spezi', 'Spezi', ['cola mix', 'colamix'], ['spezi', 'cola and orange'], ['سبيتسي']),
    opt('schorle', 'Apfelschorle', ['schorle', 'apfelsaft'], ['apple spritzer', 'apple juice'], ['عصير تفاح بالصودا']),
    opt('cola', 'Cola', ['coke'], ['cola', 'coke'], ['كولا']),
  ],
  kneipeSnack: [opt('bulette', 'Bulette', ['buletten', 'frikadelle', 'fleischpflanzerl'], ['bulette', 'meatball'], ['بوليته', 'كرة لحم'])],
  // Chapters 7 and 8 (storytalks.ts). 「halb neun」 is half past eight; a bare number is an hour only where the hour is asked for, and people
  // where people are (「für fünf」 is people, 「um fünf」 and 「für fünf Uhr」 an hour)
  day: daySlot(opt, {
    monday: ['am Montag'],
    tuesday: ['am Dienstag'],
    wednesday: ['am Mittwoch'],
    thursday: ['am Donnerstag'],
    friday: ['am Freitag'],
    saturday: ['am Samstag', 'sonnabend'],
    sunday: ['am Sonntag'],
    today: ['heute', 'heute abend'],
    tomorrow: ['morgen', 'morgen abend'],
  }),
  hour: hourSlot(
    phrase,
    NUMBERS,
    (w, n) => [`${w} Uhr`, `um ${w}$`, `${w}$`, `um ${n}$`, `um ${n + 12}$`, `${n} uhr`, `${n + 12} uhr`, `${EVENING[n]} uhr`, `${n + 12} 00`, `${n + 12}$`, `${n}$`],
    (w, n, next) => [`halb ${next}`, `um halb ${next}`, `${w} uhr dreißig`, `${EVENING[n]} uhr dreißig`, `${n} 30`, `${n + 12} 30`],
  ),
  guests: guestSlot(
    phrase,
    NUMBERS,
    (w, n) => [`${w} Personen`, `für ${w}$`, `sind ${w}$`, TOGETHER[n]!, `${w} leute`, `${w}$`, `${n} personen`, `für ${n}$`, `sind ${n}$`, `${n}$`],
    (w, n) => [`um ${w}`, `halb ${w}`, `${w} uhr`, `um ${n}`, `halb ${n}`, `${n} uhr`],
  ),
  // what Kofi can bring to the party, what there is to drink, what the glasses are raised to
  bring: [
    opt('music', 'meine Trommeln', ['trommel', 'musik', 'deine trommeln', 'lautsprecher'], ['music', 'your drums', 'drums'], ['موسيقى', 'طبولك'], { en: 'my drums', ar: 'طبولي' }),
    opt('drink', 'etwas zu trinken', ['getränke', 'limo', 'saft', 'wasser', 'bier'], ['something to drink', 'drinks'], ['شيئًا للشرب', 'مشروبات'], { en: 'something to drink', ar: 'شيء للشرب' }),
    opt('food', 'etwas zu essen', ['döner', 'kuchen', 'brezel', 'buletten', 'snacks', 'salat'], ['something to eat', 'food'], ['شيئًا للأكل', 'طعامًا'], { en: 'something to eat', ar: 'شيء للأكل' }),
  ],
  partyDrink: [
    opt('lemonade', 'eine Limo', ['limonade'], ['a lemonade', 'lemonade'], ['ليموناضة'], { en: 'a lemonade', ar: 'ليموناضة' }),
    opt('juice', 'einen Saft', ['apfelsaft', 'apfelschorle', 'schorle'], ['a juice', 'juice'], ['عصيرًا', 'عصير'], { en: 'a juice', ar: 'عصير' }),
    opt('water', 'ein Wasser', ['sprudel'], ['a water', 'water'], ['ماء'], { en: 'a water', ar: 'ماء' }),
  ],
  toast: [
    opt('friends', 'die Freundschaft', ['freunde', 'uns$', 'dich$', 'euch$'], ['friendship', 'friends'], ['الصداقة'], { en: 'friendship', ar: 'الصداقة' }),
    opt('street', 'den Kiez', ['die straße', 'die nachbarn', 'das viertel'], ['the neighbourhood'], ['الحيّ'], { en: 'the neighbourhood', ar: 'الحيّ' }),
    opt('town', 'Berlin', [], ['berlin'], ['برلين']),
  ],
  // the way to the post office, and where to eat
  way: [
    opt('straight', 'geradeaus', ['gerade aus', 'immer weiter', 'bis zum ende'], ['straight on', 'straight ahead'], ['إلى الأمام']),
    opt('left', 'links', ['linke seite', 'linken seite'], ['on the left', 'left'], ['على اليسار', 'اليسار']),
    opt('right', 'rechts', ['rechte seite', 'rechten seite'], ['on the right', 'right'], ['على اليمين', 'اليمين']),
  ],
  eatery: [
    opt('kneipe', 'Zum Eck', ['uwe', 'kneipe', 'bulette', 'im eck'], ['zum eck', 'uwe’s'], ['«تسوم إك»'], { en: 'Zum Eck', ar: '«تسوم إك»' }),
    opt('doener', 'der Dönerladen', ['döner', 'emre'], ['the döner shop', 'emre’s'], ['محل الدونر'], { en: 'the döner shop', ar: 'محل الدونر' }),
    opt('bakery', 'die Bäckerei', ['bäcker', 'jana', 'brötchen', 'schrippe'], ['the bakery', 'jana’s'], ['المخبز'], { en: 'the bakery', ar: 'المخبز' }),
    opt('eis', 'das Eis von Enzo', ['eis$', 'eiswagen'], ['enzo’s ice cream', 'ice cream'], ['مثلجات إنزو'], { en: 'Enzo’s ice cream', ar: 'مثلجات إنزو' }),
    opt('spaeti', 'der Späti', ['murat', 'kiosk'], ['the späti', 'murat’s'], ['«الشبيتي»'], { en: 'the Späti', ar: '«الشبيتي»' }),
  ],
  // how you pay (read by the game's charge, like Tokyo's payMethod): a card or cash
  payMethod: [
    opt('card', 'Karte', ['kreditkarte', 'ec karte', 'girokarte', 'mit karte'], ['card', 'by card', 'credit card'], ['بطاقة', 'بالبطاقة']),
    opt('cash', 'bar', ['bargeld', 'in bar'], ['cash', 'in cash'], ['نقدًا', 'كاش']),
  ],
  // `one` comes last: on a tie of key length the first option wins, and 「zwei Brötchen und einen Kaffee」 is two rolls
  qty: [
    opt('two', 'zwei', ['2', 'zweimal'], ['two', '2'], ['اثنان', 'اثنين', '2']),
    opt('three', 'drei', ['3', 'dreimal'], ['three', '3'], ['ثلاثة', '3']),
    opt('four', 'vier', ['4', 'viermal'], ['four', '4'], ['أربعة', '4']),
    opt('one', 'eins', ['ein', '1', 'einmal'], ['one', 'a', '1'], ['واحد', 'واحدة', '1']),
  ],
  // German step 7 (newshops.ts). Lieblingsstück: what you look for, your size (the numbers are shoe sizes, for the trainers), the colour.
  // A key with a `$` is a whole word: 「groß$」 is not in 「Größe」
  clothes: [
    opt('tee', 'T-Shirt', ['t shirt', 'tshirt', 'shirt'], ['t-shirt', 'tee', 'shirt'], ['قميص تي شيرت', 'تي شيرت', 'قميص']),
    opt('jumper', 'Pullover', ['pulli', 'sweatshirt', 'strickjacke'], ['jumper', 'sweater', 'pullover'], ['كنزة', 'سترة صوف']),
    opt('trainers', 'Turnschuhe', ['turnschuh', 'sneaker', 'schuhe', 'sportschuhe'], ['trainers', 'sneakers', 'shoes'], ['حذاء رياضي', 'حذاء']),
    opt('jeans', 'Jeans', ['hose', 'jeanshose'], ['jeans', 'trousers'], ['بنطال جينز', 'جينز', 'بنطال']),
    opt('coat', 'Mantel', ['jacke', 'wintermantel', 'winterjacke', 'regenjacke', 'lederjacke', 'jeansjacke'], ['coat', 'jacket'], ['معطف', 'جاكيت']),
    opt('cap', 'Mütze', ['kappe', 'cap', 'basecap', 'hut'], ['cap', 'hat'], ['قبعة']),
    opt('scarf', 'Schal', ['halstuch', 'tuch'], ['scarf'], ['وشاح']),
  ],
  size: [
    opt('small', 'S', ['small', 'klein', '36', '37', '38'], ['small', 'size s'], ['صغير', 'مقاس S'], { en: 'S (small)', ar: 'S (صغير)' }),
    opt('medium', 'M', ['medium', 'mittel', '39', '40', '41', '42'], ['medium', 'size m'], ['وسط', 'مقاس M'], { en: 'M (medium)', ar: 'M (وسط)' }),
    opt('large', 'L', ['large', 'gross$', 'xl', '43', '44', '45', '46'], ['large', 'size l', 'big'], ['كبير', 'مقاس L'], { en: 'L (large)', ar: 'L (كبير)' }),
  ],
  clothesColour: [
    opt('black', 'schwarz', [], ['black'], ['أسود']),
    opt('white', 'weiß', [], ['white'], ['أبيض']),
    opt('red', 'rot', [], ['red'], ['أحمر']),
    opt('blue', 'blau', [], ['blue'], ['أزرق']),
    opt('green', 'grün', [], ['green'], ['أخضر']),
    opt('yellow', 'gelb', [], ['yellow'], ['أصفر']),
    opt('orange', 'orange', [], ['orange'], ['برتقالي']),
  ],
  // asking for a bigger one means that this one is too small, and the other way round
  fit: [
    opt('just', 'passt', ['passt gut', 'passt perfekt', 'passt genau', 'passt super', 'passen', 'passen gut', 'sitzt', 'sitzt gut', 'sitzt perfekt', 'perfekt', 'genau richtig', 'meine grosse', 'grosse ist gut', 'gut'], ['fits', 'fits well', 'perfect'], ['يناسبني', 'مناسب']),
    phrase('big', 'zu groß', ['gross$', 'zu weit', 'weit$', 'zu lang', 'kleiner', 'nummer kleiner'], ['too big', 'big', 'loose'], ['كبير', 'واسع']),
    phrase('small', 'zu klein', ['klein$', 'zu eng', 'eng$', 'zu kurz', 'grosser', 'nummer grosser'], ['too small', 'small', 'tight'], ['صغير', 'ضيق']),
  ],
  // the post office: what is sent, what is in a parcel, and the express extra (standard is no option: nothing is added to the bill)
  post: [
    opt('parcel', 'Paket', ['pakete', 'packchen', 'karton'], ['parcel', 'package', 'box'], ['طرد', 'صندوق']),
    opt('postcard', 'Postkarte', ['karte', 'ansichtskarte'], ['postcard', 'card'], ['بطاقة بريدية', 'بطاقة']),
    opt('letter', 'Brief', ['briefe'], ['letter'], ['رسالة']),
  ],
  contents: [
    opt('gift', 'Geschenk', ['geschenke', 'mitbringsel'], ['a present', 'present', 'gift'], ['هدية']),
    opt('clothes', 'Kleidung', ['klamotten', 'kleider', 'pullover', 'schal', 't-shirt', 'jacke'], ['clothes'], ['ملابس']),
    opt('books', 'Bücher', ['buch'], ['books', 'book'], ['كتب', 'كتاب']),
    opt('food', 'Süßigkeiten', ['essen', 'schokolade', 'lebkuchen', 'gummibarchen', 'kekse'], ['sweets', 'food'], ['حلويات', 'طعام']),
    opt('photos', 'Fotos', ['foto', 'bilder'], ['photos'], ['صور']),
  ],
  postSpeed: [opt('urgent', 'Express', ['per express', 'schnell', 'eilig', 'so schnell wie moglich'], ['express', 'urgent', 'fast'], ['مستعجل', 'سريع'])],
  // Enzo's cart: a cone or a cup, the flavour, and the second scoop
  eis: [
    opt('waffel', 'Waffel', ['waffeln', 'eiswaffel', 'hornchen', 'tute'], ['cone', 'ice cream cone', 'ice cream'], ['بسكويت', 'قمع', 'مثلجات']),
    opt('becher', 'Becher', ['eisbecher', 'schale'], ['cup', 'tub'], ['كوب']),
  ],
  eissorte: [
    opt('schokolade', 'Schokolade', ['schoko'], ['chocolate'], ['شوكولاتة']),
    opt('vanille', 'Vanille', [], ['vanilla'], ['فانيليا']),
    opt('erdbeere', 'Erdbeere', ['erdbeer'], ['strawberry'], ['فراولة']),
    opt('zitrone', 'Zitrone', [], ['lemon'], ['ليمون']),
    opt('haselnuss', 'Haselnuss', ['nuss'], ['hazelnut'], ['بندق']),
  ],
  kugeln: [opt('two', 'zwei', ['2', 'zwei kugeln', 'beides'], ['two', 'two scoops', 'double'], ['اثنتان', 'كرتان'])],
};
