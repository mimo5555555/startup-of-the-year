// The slots of Moscow's Russian conversations. Keys are compared the Russian way (@lw/core ruMatchForms): any letter case, stress marks
// and ё or not, Latin typing read as Cyrillic (kapuchino = капучино), й/ы/и and ь folded, from the start of a word (「роз」 is in 「розы」 and
// 「роз」, so a key is often the stem that every case form begins with). On a tie the longer key wins.
// An option's Russian is written as it reads in the line that uses it: a country after 「из」 is in the genitive (из Египта), a hobby after
// 「люблю」 in the accusative (люблю музыку).
import type { SlotOption } from '../types';
import { daySlot, guestSlot, hourSlot } from '../townstory';

const opt = (id: string, ru: string, keys: string[], en: string[], ar: string[], gloss: { en: string; ar: string }): SlotOption => ({
  id,
  ja: ru,
  gloss,
  keys: { ja: [ru, ...keys], en, ar },
});

/** the same with the gloss a choice, as the shared slots of townstory.ts give it */
const said = (id: string, ru: string, keys: string[], en: string[], ar: string[], gloss?: SlotOption['gloss']): SlotOption => opt(id, ru, keys, en, ar, gloss ?? { en: en[0]!, ar: ar[0]! });
const NUMBERS = { 2: 'два', 3: 'три', 4: 'четыре', 5: 'пять', 6: 'шесть', 7: 'семь', 8: 'восемь', 9: 'девять', 10: 'десять' };
/** the same hours by the 24-hour clock, and the hour to come in 「половина девятого」 (half past eight) */
const EVENING: Record<number, string> = { 5: 'семнадцать', 6: 'восемнадцать', 7: 'девятнадцать', 8: 'двадцать', 9: 'двадцать один', 10: 'двадцать два' };
const TO_THE: Record<number, string> = { 5: 'шестого', 6: 'седьмого', 7: 'восьмого', 8: 'девятого', 9: 'десятого' };
/** people are counted in words of their own: a table 「на двух человек」, 「на двоих」, 「нас двое」 */
const PEOPLE: Record<number, [table: string, plain: string, forUs: string, weAre: string, genitive: string]> = {
  2: ['двух человек', 'два человека', 'двоих', 'двое', 'двух'],
  3: ['трёх человек', 'три человека', 'троих', 'трое', 'трёх'],
  4: ['четырёх человек', 'четыре человека', 'четверых', 'четверо', 'четырёх'],
  5: ['пять человек', 'пяти человек', 'пятерых', 'пятеро', 'пяти'],
  6: ['шесть человек', 'шести человек', 'шестерых', 'шестеро', 'шести'],
  7: ['семь человек', 'семи человек', 'семерых', 'семеро', 'семи'],
  8: ['восемь человек', 'восьми человек', 'восьмерых', 'восьмеро', 'восьми'],
};

export const RU_SLOTS: Record<string, SlotOption[]> = {
  // the coffee shop
  coffee: [
    opt('kapuchino', 'капучино', ['капуч'], ['cappuccino'], ['كابتشينو'], { en: 'cappuccino', ar: 'كابتشينو' }),
    opt('latte', 'латте', ['лате'], ['latte'], ['لاتيه'], { en: 'latte', ar: 'لاتيه' }),
    opt('amerikano', 'американо', ['американ'], ['americano', 'black coffee', 'coffee'], ['أمريكانو', 'قهوة سوداء', 'قهوة'], { en: 'americano', ar: 'أمريكانو' }),
    opt('chai', 'чай', ['чая', 'чаю', 'черный', 'зеленый', 'зеленого'], ['tea', 'black tea', 'green tea'], ['شاي'], { en: 'tea', ar: 'شاي' }),
  ],
  coffeeFood: [
    opt('syrniki', 'сырники', ['сырник'], ['syrniki', 'cheese pancakes'], ['سيرنيكي', 'فطائر الجبن'], { en: 'syrniki (curd-cheese pancakes)', ar: '«سيرنيكي» (فطائر جبن القريش)' }),
    opt('kruassan', 'круассан', ['круасан', 'круассаны'], ['croissant'], ['كرواسون'], { en: 'croissant', ar: 'كرواسون' }),
  ],
  // the bakery
  bread: [
    opt('baton', 'батон', ['батона', 'белый хлеб', 'белый'], ['white loaf', 'baton', 'white bread', 'bread', 'loaf of bread'], ['رغيف أبيض', 'خبز أبيض', 'خبز'], { en: 'white loaf (baton)', ar: 'رغيف أبيض' }),
    opt('borodinsky', 'бородинский', ['бородин', 'черный хлеб', 'ржаной'], ['borodinsky', 'rye bread', 'black bread', 'brown bread'], ['خبز بوروديني', 'خبز الجاودار', 'خبز أسود', 'خبز أسمر', 'خبز بني'], { en: 'Borodinsky (dark rye bread)', ar: '«بوروديني» (خبز جاودار أسود)' }),
  ],
  pirozhok: [
    opt('kapusta', 'пирожок с капустой', ['капуст'], ['cabbage pirozhok', 'with cabbage', 'cabbage'], ['فطيرة بالملفوف', 'ملفوف'], { en: 'pirozhok with cabbage', ar: 'فطيرة بالملفوف' }),
    opt('vishnya', 'пирожок с вишней', ['вишн', 'вишней'], ['cherry pirozhok', 'with cherries', 'cherry'], ['فطيرة بالكرز', 'كرز'], { en: 'pirozhok with cherries', ar: 'فطيرة بالكرز' }),
  ],
  // the present to take home, at the bulochnaya
  pryanik: [opt('pryanik', 'тульский пряник', ['пряник', 'тульск'], ['tula gingerbread', 'gingerbread', 'pryanik'], ['كعكة تولا', 'كعكة العسل', 'بريانيك'], { en: 'a Tula gingerbread', ar: 'كعكة «تولا» بالعسل' })],
  // the stolovaya: the first course, the second, the drink
  soup: [
    opt('borshch', 'борщ', ['борща'], ['borscht', 'beetroot soup'], ['بورش', 'حساء الشمندر'], { en: 'borscht (beetroot soup)', ar: '«بورش» (حساء الشمندر)' }),
    opt('sup', 'куриный суп', ['куриный', 'куриного', 'суп$', 'супа$', 'супчик'], ['chicken soup', 'soup'], ['حساء الدجاج', 'حساء'], { en: 'chicken soup', ar: 'حساء الدجاج' }),
  ],
  main: [
    opt('pelmeni', 'пельмени', ['пельмен'], ['pelmeni', 'dumplings'], ['بيلميني', 'فطائر مسلوقة'], { en: 'pelmeni (dumplings)', ar: '«بيلميني» (فطائر صغيرة مسلوقة)' }),
    opt('grechka', 'гречку с котлетой', ['гречк', 'котлет'], ['buckwheat', 'buckwheat with a cutlet', 'cutlet'], ['حنطة سوداء', 'شريحة لحم'], { en: 'buckwheat with a cutlet', ar: 'حنطة سوداء مع شريحة لحم' }),
  ],
  stolDrink: [opt('kompot', 'компот', ['компота', 'да', 'давайте', 'конечно'], ['kompot', 'fruit drink'], ['كومبوت', 'مشروب الفواكه'], { en: 'kompot (fruit drink)', ar: '«كومبوت» (مشروب الفواكه)' })],
  // the Metro ticket office
  troika: [
    opt('poezdka', 'одна поездка', ['поездк', 'билет', 'разовый'], ['single ticket', 'one journey', 'a ticket'], ['تذكرة واحدة', 'رحلة واحدة', 'تذكرة'], { en: 'one journey', ar: 'رحلة واحدة' }),
    opt('karta', 'карта «Тройка»', ['тройк', 'карту тройка', 'карта тройка'], ['troika card', 'travel card', 'troika'], ['بطاقة ترويكا', 'بطاقة نقل'], { en: 'Troika card', ar: 'بطاقة «ترويكا»' }),
    opt('popolnenie', 'пополнение на пятьсот рублей', ['пополн', 'положите', 'пятьсот', '500'], ['top up', 'top-up', '500 rubles'], ['شحن', 'خمسمئة روبل'], { en: 'a top-up of 500 rubles', ar: 'شحن بخمسمئة روبل' }),
  ],
  // the flower kiosk: by the stem
  flower: [
    opt('rozy', 'розы', ['роз', 'розу', 'розочки'], ['roses', 'rose'], ['ورد', 'وردة'], { en: 'roses', ar: 'ورد' }),
    opt('tyulpany', 'тюльпаны', ['тюльпан'], ['tulips', 'tulip'], ['تيوليب', 'زنبق'], { en: 'tulips', ar: 'تيوليب' }),
    opt('khrizantemy', 'хризантемы', ['хризантем'], ['chrysanthemums', 'chrysanthemum'], ['أقحوان', 'كريزانتيم'], { en: 'chrysanthemums', ar: 'أقحوان' }),
  ],
  // the friends
  country: [
    opt('egypt', 'Египта', ['египет'], ['egypt'], ['مصر'], { en: 'Egypt', ar: 'مصر' }),
    opt('morocco', 'Марокко', [], ['morocco'], ['المغرب'], { en: 'Morocco', ar: 'المغرب' }),
    opt('syria', 'Сирии', ['сирия', 'сирию'], ['syria'], ['سوريا', 'سورية'], { en: 'Syria', ar: 'سوريا' }),
    opt('saudi', 'Саудовской Аравии', ['саудовская аравия', 'саудовскую аравию', 'аравии', 'аравия', 'аравию'], ['saudi arabia', 'saudi'], ['السعودية'], { en: 'Saudi Arabia', ar: 'السعودية' }),
    opt('turkey', 'Турции', ['турция', 'турцию'], ['turkey', 'türkiye'], ['تركيا'], { en: 'Turkey', ar: 'تركيا' }),
    opt('england', 'Англии', ['англия', 'англию', 'великобритании', 'великобританию', 'британии'], ['england', 'uk', 'britain'], ['إنجلترا', 'بريطانيا'], { en: 'England', ar: 'إنجلترا' }),
    opt('usa', 'США', ['америки', 'америка', 'америку', 'сша'], ['usa', 'america', 'the us'], ['أمريكا', 'الولايات المتحدة'], { en: 'the United States', ar: 'الولايات المتحدة' }),
    opt('japan', 'Японии', ['япония', 'японию'], ['japan'], ['اليابان'], { en: 'Japan', ar: 'اليابان' }),
    opt('germany', 'Германии', ['германия', 'германию'], ['germany'], ['ألمانيا'], { en: 'Germany', ar: 'ألمانيا' }),
  ],
  // Russian step 6 (newshops.ts). The clothes shop: the piece as it is asked for (「Я ищу футболку」), the size by letter, word or number,
  // the colour as it agrees with 「цвет」, and how it fits: who asks for a bigger one (「побольше」) finds it too small
  clothes: [
    opt('tee', 'футболку', ['футболк', 'майк'], ['t-shirt', 'tee', 'tshirt'], ['تي شيرت', 'قميص'], { en: 'a T-shirt', ar: 'قميص تي شيرت' }),
    opt('jumper', 'свитер', ['джемпер', 'кофт', 'толстовк', 'худи'], ['jumper', 'sweater', 'hoodie'], ['كنزة', 'سترة'], { en: 'a jumper', ar: 'كنزة' }),
    opt('trainers', 'кроссовки', ['кроссовк', 'обувь', 'ботинк', 'кеды', 'туфли'], ['trainers', 'sneakers', 'shoes'], ['حذاء رياضي', 'حذاء'], { en: 'trainers', ar: 'حذاء رياضي' }),
    opt('jeans', 'джинсы', ['джинс', 'брюк', 'штан'], ['jeans', 'trousers', 'pants'], ['جينز', 'بنطال'], { en: 'jeans', ar: 'بنطال جينز' }),
    opt('coat', 'пальто', ['куртк', 'пуховик', 'плащ'], ['coat', 'jacket'], ['معطف', 'جاكيت'], { en: 'a coat', ar: 'معطف' }),
    opt('cap', 'кепку', ['кепк', 'шапк', 'бейсболк'], ['cap', 'hat'], ['قبعة', 'كاب'], { en: 'a cap', ar: 'قبعة' }),
    opt('scarf', 'шарф', ['шарфик'], ['scarf'], ['وشاح', 'شال'], { en: 'a scarf', ar: 'وشاح' }),
  ],
  size: [
    opt('small', 'S', ['эска', 'эс', 'маленьк', 'маленький размер', '36', '37', '38'], ['small', 'size s'], ['صغير', 'مقاس S'], { en: 'S (small)', ar: 'S (صغير)' }),
    opt('medium', 'M', ['эмка', 'эм', 'средн', '39', '40', '41', '42'], ['medium', 'size m'], ['وسط', 'مقاس M'], { en: 'M (medium)', ar: 'M (وسط)' }),
    opt('large', 'L', ['элька', 'эль', 'больш', 'большой размер', 'xl', '43', '44', '45', '46'], ['large', 'size l', 'big'], ['كبير', 'مقاس L'], { en: 'L (large)', ar: 'L (كبير)' }),
  ],
  clothesColour: [
    opt('black', 'чёрный', ['черн'], ['black'], ['أسود'], { en: 'black', ar: 'أسود' }),
    opt('white', 'белый', ['бел'], ['white'], ['أبيض'], { en: 'white', ar: 'أبيض' }),
    opt('red', 'красный', ['красн'], ['red'], ['أحمر'], { en: 'red', ar: 'أحمر' }),
    opt('blue', 'синий', ['син', 'голуб'], ['blue'], ['أزرق'], { en: 'blue', ar: 'أزرق' }),
    opt('green', 'зелёный', ['зелен'], ['green'], ['أخضر'], { en: 'green', ar: 'أخضر' }),
    opt('yellow', 'жёлтый', ['желт'], ['yellow'], ['أصفر'], { en: 'yellow', ar: 'أصفر' }),
    opt('orange', 'оранжевый', ['оранж'], ['orange'], ['برتقالي'], { en: 'orange', ar: 'برتقالي' }),
  ],
  fit: [
    opt('just', 'подходит', ['подошел', 'подошла', 'подошло', 'подошли', 'как раз', 'впору', 'хорошо', 'отлично', 'идеальн', 'великолепн', 'сидит', 'удобно', 'нормально'], ['fits', 'it fits'], ['مناسب', 'يناسبني'], { en: 'fits', ar: 'مناسب' }),
    opt('big', 'велик', ['великоват', 'большой', 'большая', 'большое', 'большие', 'большеват', 'широк', 'свободно', 'меньше', 'поменьше', 'на размер меньше'], ['too big', 'big'], ['كبير', 'واسع'], { en: 'too big', ar: 'كبير' }),
    opt('small', 'мал', ['маловат', 'маленьк', 'жмет', 'тесно', 'тесн', 'узк', 'больше', 'побольше', 'на размер больше'], ['too small', 'small'], ['صغير', 'ضيق'], { en: 'too small', ar: 'صغير' }),
  ],
  // the post office: what is sent, what is inside, and whether it is urgent
  post: [
    opt('parcel', 'посылку', ['посылк', 'пакет', 'коробк', 'бандероль'], ['parcel', 'package'], ['طرد', 'علبة'], { en: 'a parcel', ar: 'طرد' }),
    opt('postcard', 'открытку', ['открытк', 'карточк'], ['postcard', 'card'], ['بطاقة بريدية', 'بطاقة'], { en: 'a postcard', ar: 'بطاقة بريدية' }),
    opt('letter', 'письмо', ['письм', 'конверт'], ['letter'], ['رسالة'], { en: 'a letter', ar: 'رسالة' }),
  ],
  contents: [
    opt('gift', 'подарок', ['подар', 'сувенир'], ['present', 'gift'], ['هدية'], { en: 'a present', ar: 'هدية' }),
    opt('clothes', 'одежда', ['одежд', 'вещи', 'футболк', 'свитер', 'шарф'], ['clothes'], ['ملابس'], { en: 'clothes', ar: 'ملابس' }),
    opt('books', 'книги', ['книг', 'документ', 'бумаг'], ['books'], ['كتب'], { en: 'books', ar: 'كتب' }),
    opt('food', 'сладости', ['сладост', 'сладк', 'конфет', 'шоколад', 'еда', 'еду', 'продукт', 'пряник', 'чай'], ['sweets', 'food'], ['حلويات', 'طعام'], { en: 'sweets', ar: 'حلويات' }),
    opt('photos', 'фотографии', ['фото'], ['photos', 'pictures'], ['صور'], { en: 'photos', ar: 'صور' }),
  ],
  postSpeed: [opt('urgent', 'срочно', ['срочн', 'экспресс', 'быстр', 'скорее'], ['express', 'urgent', 'fast'], ['مستعجل', 'سريع'], { en: 'express', ar: 'مستعجل' })],
  // Uncle Gosha's ice cream: the cone or the waffle cup, the flavour (it agrees with 「мороженое」), a second scoop
  morozhenoe: [
    opt('rozhok', 'рожок', ['рожк'], ['cone', 'ice cream'], ['مخروط', 'بسكويت', 'مثلجات'], { en: 'a cone', ar: 'مخروط' }),
    opt('stakanchik', 'стаканчик', ['стакан'], ['cup', 'waffle cup'], ['كوب'], { en: 'a waffle cup', ar: 'كوب من البسكويت' }),
  ],
  vkus: [
    opt('plombir', 'пломбир', ['пломбир', 'ванил', 'сливочн'], ['plombir', 'vanilla', 'cream'], ['بلومبير', 'فانيليا'], { en: 'plombir (rich cream ice cream)', ar: '«بلومبير» (مثلجات بالكريمة)' }),
    opt('shokolad', 'шоколадное', ['шоколад'], ['chocolate'], ['شوكولاتة'], { en: 'chocolate', ar: 'شوكولاتة' }),
    opt('klubnika', 'клубничное', ['клубни'], ['strawberry'], ['فراولة'], { en: 'strawberry', ar: 'فراولة' }),
    opt('fistashka', 'фисташковое', ['фисташ'], ['pistachio'], ['فستق'], { en: 'pistachio', ar: 'فستق' }),
    opt('limon', 'лимонное', ['лимон'], ['lemon'], ['ليمون'], { en: 'lemon', ar: 'ليمون' }),
  ],
  shariki: [opt('two', 'два', ['двойн', 'две', 'два шарика', '2'], ['two', 'two scoops'], ['اثنتان', 'كرتان'], { en: 'two', ar: 'اثنتان' })],
  hobby: [
    opt('cooking', 'готовить', ['готовлю', 'кухн'], ['cooking', 'cook'], ['الطبخ', 'أطبخ'], { en: 'cooking', ar: 'الطبخ' }),
    opt('music', 'музыку', ['музык', 'слушать музыку', 'пою', 'петь', 'гитар'], ['music'], ['الموسيقى', 'موسيقى'], { en: 'music', ar: 'الموسيقى' }),
    opt('sports', 'спорт', ['спорта', 'футбол', 'хоккей', 'бегать', 'бегаю', 'плавать', 'плаваю'], ['sport', 'sports', 'football', 'running'], ['الرياضة', 'كرة القدم'], { en: 'sport', ar: 'الرياضة' }),
    opt('games', 'играть в игры', ['игры', 'видеоигры', 'компьютерные игры', 'играть'], ['games', 'gaming', 'video games'], ['الألعاب', 'ألعاب الفيديو'], { en: 'playing games', ar: 'الألعاب' }),
    opt('travel', 'путешествовать', ['путешеств'], ['travel', 'travelling'], ['السفر', 'أسافر'], { en: 'travelling', ar: 'السفر' }),
    opt('movies', 'кино', ['фильм', 'сериал'], ['movies', 'films', 'cinema'], ['الأفلام', 'السينما'], { en: 'films', ar: 'الأفلام' }),
    opt('books', 'читать', ['читаю', 'книг', 'чтение'], ['reading', 'books'], ['القراءة', 'الكتب'], { en: 'reading', ar: 'القراءة' }),
    opt('drawing', 'рисовать', ['рисую', 'рисов', 'живопис'], ['drawing', 'painting', 'art'], ['الرسم', 'أرسم'], { en: 'drawing', ar: 'الرسم' }),
  ],
  // the hand-over of a present (social.ts), as said after 「У меня для тебя …」: the option ids are the menu's and the catalog's
  giftItem: [opt('pryanik', 'тульский пряник', ['пряник', 'тульск'], ['a tula gingerbread', 'gingerbread'], ['كعكة تولا', 'كعكة العسل'], { en: 'a Tula gingerbread', ar: 'كعكة «تولا» بالعسل' })],
  giftFood: [
    opt('kapuchino', 'капучино', ['капуч'], ['a cappuccino', 'cappuccino'], ['كابتشينو'], { en: 'a cappuccino', ar: 'كابتشينو' }),
    opt('latte', 'латте', ['лате'], ['a latte', 'latte'], ['لاتيه'], { en: 'a latte', ar: 'لاتيه' }),
    opt('amerikano', 'американо', ['американ'], ['an americano', 'americano'], ['أمريكانو'], { en: 'an americano', ar: 'أمريكانو' }),
    opt('chai', 'чай', ['чая', 'чаю'], ['a tea', 'tea'], ['شاي'], { en: 'a tea', ar: 'شاي' }),
    opt('syrniki', 'сырники', ['сырник'], ['syrniki', 'cheese pancakes'], ['سيرنيكي'], { en: 'syrniki', ar: '«سيرنيكي»' }),
    opt('baton', 'батон', ['батона'], ['a white loaf', 'loaf'], ['رغيف أبيض'], { en: 'a white loaf', ar: 'رغيف أبيض' }),
    opt('borodinsky', 'бородинский', ['бородин'], ['a borodinsky loaf', 'rye bread'], ['خبز بوروديني'], { en: 'a Borodinsky loaf', ar: 'رغيف «بوروديني»' }),
    opt('kruassan', 'круассан', ['круасан'], ['a croissant', 'croissant'], ['كرواسون'], { en: 'a croissant', ar: 'كرواسون' }),
    opt('kapusta', 'пирожок с капустой', ['с капустой', 'капуст'], ['a cabbage pirozhok', 'cabbage pirozhok'], ['فطيرة بالملفوف'], { en: 'a pirozhok with cabbage', ar: 'فطيرة بالملفوف' }),
    opt('vishnya', 'пирожок с вишней', ['с вишней', 'вишн'], ['a cherry pirozhok', 'cherry pirozhok'], ['فطيرة بالكرز'], { en: 'a pirozhok with cherries', ar: 'فطيرة بالكرز' }),
    opt('rozy', 'роза', ['роз', 'розочк'], ['a rose', 'rose'], ['وردة'], { en: 'a rose', ar: 'وردة' }),
    opt('tyulpany', 'тюльпан', ['тюльпан'], ['a tulip', 'tulip'], ['تيوليب', 'زهرة تيوليب'], { en: 'a tulip', ar: 'زهرة تيوليب' }),
    opt('khrizantemy', 'хризантема', ['хризантем'], ['a chrysanthemum', 'chrysanthemum'], ['أقحوان'], { en: 'a chrysanthemum', ar: 'زهرة أقحوان' }),
  ],
  // a friend's chat of the day: a favourite food, as said after 「Хочешь сегодня …?」 (the accusative: пиццу, шаурму); the keys are stems,
  // so 「Я люблю пиццу」 and 「Мне нравится пицца」 are both heard
  chatfood: [
    opt('borshch', 'борщ', ['борща', 'борщом'], ['borscht'], ['بورش'], { en: 'borscht', ar: '«بورش»' }),
    opt('pelmeni', 'пельмени', ['пельмен'], ['pelmeni', 'dumplings'], ['بيلميني'], { en: 'pelmeni', ar: '«بيلميني»' }),
    opt('bliny', 'блины', ['блин', 'блинчик'], ['blini', 'pancakes'], ['بليني', 'فطائر'], { en: 'pancakes (blini)', ar: 'فطائر («بليني»)' }),
    opt('syrniki', 'сырники', ['сырник'], ['syrniki'], ['سيرنيكي'], { en: 'syrniki', ar: '«سيرنيكي»' }),
    opt('plov', 'плов', ['плова'], ['plov', 'pilaf'], ['بلوف'], { en: 'plov (pilaf)', ar: '«بلوف»' }),
    opt('shashlyk', 'шашлык', ['шашлык'], ['shashlik', 'kebab'], ['شاشليك', 'مشاوي'], { en: 'shashlik', ar: '«شاشليك»' }),
    opt('pizza', 'пиццу', ['пицц'], ['pizza'], ['بيتزا'], { en: 'pizza', ar: 'بيتزا' }),
    opt('sushi', 'суши', ['роллы'], ['sushi'], ['سوشي'], { en: 'sushi', ar: 'سوشي' }),
    opt('shawarma', 'шаурму', ['шаурм', 'шаверм'], ['shawarma'], ['شاورما'], { en: 'shawarma', ar: 'شاورما' }),
    opt('fish', 'рыбу', ['рыб'], ['fish'], ['سمك'], { en: 'fish', ar: 'سمك' }),
    opt('salad', 'салат', ['салат'], ['salad'], ['سلطة'], { en: 'salad', ar: 'سلطة' }),
    opt('falafel', 'фалафель', ['фалафел'], ['falafel'], ['فلافل'], { en: 'falafel', ar: 'فلافل' }),
    opt('koshari', 'кошари', ['кошар'], ['koshari'], ['كشري'], { en: 'koshari', ar: 'كشري' }),
    opt('couscous', 'кускус', ['кускус'], ['couscous'], ['كسكس'], { en: 'couscous', ar: 'كسكس' }),
    opt('chocolate', 'шоколад', ['шоколад'], ['chocolate'], ['شوكولاتة'], { en: 'chocolate', ar: 'شوكولاتة' }),
  ],
  // the apteka: what is wrong, said after 「У меня болит …」 or 「У меня …」 (each complaint has its remedy, the item sold)
  simptom: [
    opt('gorlo', 'горло', ['горл', 'болит горло'], ['sore throat', 'throat'], ['الحلق', 'التهاب الحلق'], { en: 'a sore throat', ar: 'التهاب الحلق' }),
    opt('golova', 'голова', ['голов', 'болит голова'], ['headache', 'head'], ['صداع', 'الرأس'], { en: 'a headache', ar: 'صداع' }),
    opt('kashel', 'кашель', ['кашл', 'кашел'], ['cough'], ['سعال', 'كحة'], { en: 'a cough', ar: 'سعال' }),
    opt('nasmork', 'насморк', ['простуд', 'нос'], ['runny nose', 'a cold', 'cold'], ['زكام', 'سيلان الأنف', 'نزلة برد'], { en: 'a runny nose', ar: 'سيلان الأنف' }),
  ],
  // the café-bar «Огонёк»: the drink (the beer only for an adult) and something to go with it
  barDrink: [
    opt('pivo', 'пиво', ['пив', 'бокал пива'], ['beer', 'a beer'], ['بيرة'], { en: 'beer', ar: 'بيرة' }),
    opt('mors', 'морс', ['клюкв'], ['mors', 'berry drink', 'cranberry juice'], ['مورس', 'عصير التوت'], { en: 'mors (a cold berry drink)', ar: '«مورس» (مشروب توت بارد)' }),
    opt('tarkhun', 'тархун', ['лимонад'], ['tarkhun', 'tarragon lemonade', 'lemonade'], ['ترخون', 'عصير ليمون'], { en: 'tarkhun (a green tarragon lemonade)', ar: '«ترخون» (عصير ليمون أخضر بالطرخون)' }),
  ],
  zakuska: [
    opt('grenki', 'гренки', ['гренк', 'гренок', 'чеснок'], ['croutons', 'garlic croutons', 'toast'], ['خبز محمص', 'خبز بالثوم'], { en: 'garlic croutons (grenki)', ar: 'خبز محمّص بالثوم' }),
    opt('draniki', 'драники', ['драник', 'оладь'], ['draniki', 'potato pancakes'], ['درانيكي', 'فطائر البطاطا'], { en: 'draniki (potato pancakes)', ar: '«درانيكي» (فطائر البطاطا)' }),
  ],
  // Chapters 7 and 8 (storytalks.ts). An hour is written as it reads after 「в」 (「в восемь часов」, 「в половине девятого」), people as after
  // 「на」 (「столик на пять человек」). 「На восемь」 alone may be either, so only 「на восемь человек」, 「на восьмерых」 count as people
  day: daySlot(said, {
    monday: ['в понедельник', 'понедельник'],
    tuesday: ['во вторник', 'вторник'],
    wednesday: ['в среду', 'среду', 'среда', 'среды'],
    thursday: ['в четверг', 'четверг'],
    friday: ['в пятницу', 'пятниц'],
    saturday: ['в субботу', 'суббот'],
    sunday: ['в воскресенье', 'воскресень'],
    today: ['сегодня', 'сегодня вечером'],
    tomorrow: ['завтра', 'завтра вечером'],
  }),
  hour: hourSlot(
    said,
    NUMBERS,
    (w, n) => [`${w} часов`, `в ${w}$`, `к ${w}$`, `${w} вечера`, `${w}$`, `в ${n}$`, `${n} часов`, `${n} вечера`, `${EVENING[n]} час`, `в ${EVENING[n]}$`, `${n + 12} час`, `${n + 12} 00`, `${n + 12}$`, `${n}$`],
    (w, n) => [`половине ${TO_THE[n]}`, `половина ${TO_THE[n]}`, `половину ${TO_THE[n]}`, `пол${TO_THE[n]}`, `${w} тридцать`, `${EVENING[n]} тридцать`, `${n} 30`, `${n + 12} 30`],
  ),
  guests: guestSlot(
    said,
    NUMBERS,
    (w, n) => {
      const [table, plain, forUs, weAre, genitive] = PEOPLE[n]!;
      return [table, plain, `на ${forUs}`, `нас ${weAre}`, `нас будет ${weAre}`, forUs, weAre, `${w}$`, `${genitive}$`, `${n} человек`, `нас ${n}$`, `${n}$`];
    },
    (w, n) => [`в ${w}`, `к ${w}`, `${w} часов`, `${w} вечера`, `${w} тридцать`, `в ${n}`, `${n} часов`],
  ),
  // what Misha can bring to the party, what there is to drink, what the glasses are raised to
  bring: [
    said('music', 'колонку', ['колонка', 'колонк', 'музык', 'гитар'], ['music', 'your speaker', 'speaker'], ['موسيقى', 'مكبّر الصوت'], { en: 'my speaker', ar: 'مكبّر الصوت' }),
    said('drink', 'что-нибудь попить', ['попить', 'пить', 'напитк', 'лимонад', 'сок', 'вод', 'морс'], ['something to drink', 'drinks'], ['شيئًا للشرب', 'مشروبات'], { en: 'something to drink', ar: 'شيء للشرب' }),
    said('food', 'что-нибудь поесть', ['поесть', 'есть$', 'еду', 'еда', 'пирож', 'торт', 'закуск', 'пицц', 'сладк'], ['something to eat', 'food'], ['شيئًا للأكل', 'طعامًا'], { en: 'something to eat', ar: 'شيء للأكل' }),
  ],
  partyDrink: [
    said('lemonade', 'лимонад', [], ['a lemonade', 'lemonade'], ['ليموناضة'], { en: 'a lemonade', ar: 'ليموناضة' }),
    said('juice', 'сок', ['сока', 'сочек', 'сок$'], ['a juice', 'juice'], ['عصيرًا', 'عصير'], { en: 'a juice', ar: 'عصير' }),
    said('water', 'воду', ['вода', 'воды', 'водичк'], ['water'], ['ماء'], { en: 'water', ar: 'ماء' }),
  ],
  toast: [
    said('friends', 'дружбу', ['дружб', 'друзей', 'за нас', 'за тебя', 'за всех'], ['friendship', 'friends'], ['الصداقة'], { en: 'friendship', ar: 'الصداقة' }),
    said('street', 'наш район', ['район', 'наш двор', 'двор', 'бульвар', 'сосед'], ['the neighbourhood'], ['الحيّ'], { en: 'our neighbourhood', ar: 'حيّنا' }),
    said('town', 'Москву', ['москв'], ['moscow'], ['موسكو'], { en: 'Moscow', ar: 'موسكو' }),
  ],
  // the way to the post office, and where to eat
  way: [
    said('straight', 'прямо', ['до конца'], ['straight on', 'straight ahead'], ['إلى الأمام'], { en: 'straight on', ar: 'إلى الأمام' }),
    said('left', 'слева', ['налево', 'левой', 'левую'], ['on the left', 'left'], ['على اليسار', 'اليسار'], { en: 'on the left', ar: 'على اليسار' }),
    said('right', 'справа', ['направо', 'правой', 'правую'], ['on the right', 'right'], ['على اليمين', 'اليمين'], { en: 'on the right', ar: 'على اليمين' }),
  ],
  eatery: [
    said('kafebar', '«Огонёк»', ['огонек', 'огоньк', 'кост', 'бар'], ['ogonyok', 'kostya’s'], ['«أوغونيوك»'], { en: 'Ogonyok', ar: '«أوغونيوك»' }),
    said('stolovaya', 'столовая', ['столов', 'нин', 'борщ', 'пельмен'], ['the stolovaya', 'the canteen', 'nina’s'], ['«الستولوفايا»', 'المطعم الشعبي'], { en: 'the stolovaya', ar: '«الستولوفايا»' }),
    said('kofeinya', 'кофейня', ['кофейн', 'зерн', 'даш', 'сырник'], ['the coffee shop', 'dasha’s'], ['المقهى'], { en: 'the coffee shop', ar: 'المقهى' }),
    said('bulochnaya', 'булочная', ['булочн', 'галин', 'пирож'], ['the bakery', 'galina’s'], ['المخبز'], { en: 'the bakery', ar: 'المخبز' }),
    said('morozhenoe', 'мороженое', ['морожен', 'гош'], ['ice cream', 'gosha’s'], ['مثلجات'], { en: 'ice cream', ar: 'مثلجات' }),
  ],
  payMethod: [
    // (「карта «Тройка»」 at the Metro's till is no bank card)
    { ...opt('card', 'картой', ['карта', 'карту', 'по карте', 'карточкой', 'телефоном', 'телефон'], ['card', 'by card', 'credit card'], ['بطاقة', 'بالبطاقة'], { en: 'by card', ar: 'بالبطاقة' }), not: ['карта тройка', 'карту тройка', 'карту тройку'] },
    opt('cash', 'наличными', ['наличные', 'наличка', 'наличкой', 'кэш'], ['cash', 'in cash'], ['نقدًا', 'كاش'], { en: 'in cash', ar: 'نقدًا' }),
  ],
  // `one` comes last: on a tie of key length the first option wins
  qty: [
    opt('two', 'два', ['две', 'пару', '2'], ['two', '2'], ['اثنان', 'اثنين', '2'], { en: 'two', ar: 'اثنان' }),
    opt('three', 'три', ['3'], ['three', '3'], ['ثلاثة', '3'], { en: 'three', ar: 'ثلاثة' }),
    opt('four', 'четыре', ['4'], ['four', '4'], ['أربعة', '4'], { en: 'four', ar: 'أربعة' }),
    opt('five', 'пять', ['5'], ['five', '5'], ['خمسة', '5'], { en: 'five', ar: 'خمسة' }),
    opt('six', 'шесть', ['6'], ['six', '6'], ['ستة', '6'], { en: 'six', ar: 'ستة' }),
    opt('seven', 'семь', ['7'], ['seven', '7'], ['سبعة', '7'], { en: 'seven', ar: 'سبعة' }),
    opt('one', 'один', ['одна', 'одну', 'одно', 'одной', '1'], ['one', 'a', '1'], ['واحد', 'واحدة', '1'], { en: 'one', ar: 'واحد' }),
  ],
};
