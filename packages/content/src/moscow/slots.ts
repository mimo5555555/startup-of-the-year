// The slots of Moscow's Russian conversations. Keys are compared the Russian way (@lw/core ruMatchForms): any letter case, stress marks
// and ё or not, Latin typing read as Cyrillic (kapuchino = капучино), й/ы/и and ь folded, from the start of a word (「роз」 is in 「розы」 and
// 「роз」, so a key is often the stem that every case form begins with). On a tie the longer key wins.
// An option's Russian is written as it reads in the line that uses it: a country after 「из」 is in the genitive (из Египта), a hobby after
// 「люблю」 in the accusative (люблю музыку).
import type { SlotOption } from '../types';

const opt = (id: string, ru: string, keys: string[], en: string[], ar: string[], gloss: { en: string; ar: string }): SlotOption => ({
  id,
  ja: ru,
  gloss,
  keys: { ja: [ru, ...keys], en, ar },
});

export const RU_SLOTS: Record<string, SlotOption[]> = {
  // the coffee shop
  coffee: [
    opt('kapuchino', 'капучино', ['капуч'], ['cappuccino'], ['كابتشينو'], { en: 'cappuccino', ar: 'كابتشينو' }),
    opt('latte', 'латте', ['лате'], ['latte'], ['لاتيه'], { en: 'latte', ar: 'لاتيه' }),
    opt('amerikano', 'американо', ['американ'], ['americano', 'black coffee'], ['أمريكانو', 'قهوة سوداء'], { en: 'americano', ar: 'أمريكانو' }),
    opt('chai', 'чай', ['чая', 'чаю', 'черный', 'зеленый', 'зеленого'], ['tea', 'black tea', 'green tea'], ['شاي'], { en: 'tea', ar: 'شاي' }),
  ],
  coffeeFood: [
    opt('syrniki', 'сырники', ['сырник'], ['syrniki', 'cheese pancakes'], ['سيرنيكي', 'فطائر الجبن'], { en: 'syrniki (curd-cheese pancakes)', ar: '«سيرنيكي» (فطائر جبن القريش)' }),
    opt('kruassan', 'круассан', ['круасан', 'круассаны'], ['croissant'], ['كرواسون'], { en: 'croissant', ar: 'كرواسون' }),
  ],
  // the bakery
  bread: [
    opt('baton', 'батон', ['батона', 'белый хлеб', 'белый'], ['white loaf', 'baton', 'white bread'], ['رغيف أبيض', 'خبز أبيض'], { en: 'white loaf (baton)', ar: 'رغيف أبيض' }),
    opt('borodinsky', 'бородинский', ['бородин', 'черный хлеб', 'ржаной'], ['borodinsky', 'rye bread', 'black bread'], ['خبز بوروديني', 'خبز الجاودار'], { en: 'Borodinsky (dark rye bread)', ar: '«بوروديني» (خبز جاودار أسود)' }),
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
    opt('sup', 'куриный суп', ['куриный', 'суп', 'супа'], ['chicken soup', 'soup'], ['حساء الدجاج', 'حساء'], { en: 'chicken soup', ar: 'حساء الدجاج' }),
  ],
  main: [
    opt('pelmeni', 'пельмени', ['пельмен'], ['pelmeni', 'dumplings'], ['بيلميني', 'فطائر مسلوقة'], { en: 'pelmeni (dumplings)', ar: '«بيلميني» (فطائر صغيرة مسلوقة)' }),
    opt('grechka', 'гречку с котлетой', ['гречк', 'котлет'], ['buckwheat', 'buckwheat with a cutlet', 'cutlet'], ['حنطة سوداء', 'شريحة لحم'], { en: 'buckwheat with a cutlet', ar: 'حنطة سوداء مع شريحة لحم' }),
  ],
  stolDrink: [opt('kompot', 'компот', ['компота', 'да', 'давайте', 'конечно'], ['kompot', 'fruit drink'], ['كومبوت', 'مشروب الفواكه'], { en: 'kompot (fruit drink)', ar: '«كومبوت» (مشروب الفواكه)' })],
  // the Metro ticket office
  troika: [
    opt('poezdka', 'одна поездка', ['поездк', 'билет', 'разовый'], ['single ticket', 'one journey', 'a ticket'], ['تذكرة واحدة', 'رحلة واحدة'], { en: 'one journey', ar: 'رحلة واحدة' }),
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
    opt('syria', 'Сирии', ['сирия'], ['syria'], ['سوريا', 'سورية'], { en: 'Syria', ar: 'سوريا' }),
    opt('saudi', 'Саудовской Аравии', ['саудовская аравия', 'аравии', 'аравия'], ['saudi arabia', 'saudi'], ['السعودية'], { en: 'Saudi Arabia', ar: 'السعودية' }),
    opt('turkey', 'Турции', ['турция'], ['turkey', 'türkiye'], ['تركيا'], { en: 'Turkey', ar: 'تركيا' }),
    opt('england', 'Англии', ['англия', 'великобритании', 'британии'], ['england', 'uk', 'britain'], ['إنجلترا', 'بريطانيا'], { en: 'England', ar: 'إنجلترا' }),
    opt('usa', 'США', ['америки', 'америка', 'сша'], ['usa', 'america', 'the us'], ['أمريكا', 'الولايات المتحدة'], { en: 'the United States', ar: 'الولايات المتحدة' }),
    opt('japan', 'Японии', ['япония'], ['japan'], ['اليابان'], { en: 'Japan', ar: 'اليابان' }),
    opt('germany', 'Германии', ['германия'], ['germany'], ['ألمانيا'], { en: 'Germany', ar: 'ألمانيا' }),
  ],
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
  payMethod: [
    opt('card', 'картой', ['карта', 'карту', 'по карте', 'карточкой', 'телефоном', 'телефон'], ['card', 'by card', 'credit card'], ['بطاقة', 'بالبطاقة'], { en: 'by card', ar: 'بالبطاقة' }),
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
