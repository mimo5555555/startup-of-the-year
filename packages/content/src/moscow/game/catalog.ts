// What Moscow's street sells (Russian step 2): the menus of the shops (by their conversations' slots), the owned things (a Tula gingerbread
// from Galina's bulochnaya, the present to take home; from Russian step 6 the clothes of «Вешалка»), the apteka and the café-bar «Огонёк»
// (Russian step 4), and the shops themselves, all open from the first day. Prices in kopecks, НДС included.
import type { ItemDef, MenuItem, ShopDef } from '@lw/game';
import { NEWSHOP_PRICES_RU, RU_CLOTHES } from '../newshops';
import { RU_PLACES_PRICES } from '../places';
import { MOSCOW_PRICES } from '../shops';

const P: Record<string, number> = { ...MOSCOW_PRICES, ...RU_PLACES_PRICES, ...NEWSHOP_PRICES_RU };

const menu = (shop: string, slot: string, option: string, ru: string, en: string, ar: string, taxClass: string, tags: string[], giftable?: boolean): MenuItem => ({
  id: `${shop}:${option}`,
  shop,
  slot,
  option,
  name: { ja: ru, en, ar },
  price: P[option]!,
  taxClass,
  tags,
  ...(giftable !== undefined ? { giftable } : {}),
});

export const RU_MENU: MenuItem[] = [
  menu('kofeinya', 'coffee', 'kapuchino', 'капучино', 'Cappuccino', 'كابتشينو', 'standard', ['drink', 'coffee']),
  menu('kofeinya', 'coffee', 'latte', 'латте', 'Latte', 'لاتيه', 'standard', ['drink', 'coffee']),
  menu('kofeinya', 'coffee', 'amerikano', 'американо', 'Americano', 'أمريكانو', 'standard', ['drink', 'coffee']),
  menu('kofeinya', 'coffee', 'chai', 'чай', 'Tea', 'شاي', 'standard', ['drink']),
  menu('kofeinya', 'coffeeFood', 'syrniki', 'сырники', 'Syrniki (curd-cheese pancakes)', '«سيرنيكي» (فطائر جبن القريش)', 'standard', ['food', 'sweet', 'meal']),
  menu('kofeinya', 'coffeeFood', 'kruassan', 'круассан', 'Croissant', 'كرواسون', 'standard', ['food', 'sweet'], true),
  menu('bulochnaya', 'bread', 'baton', 'батон', 'White loaf', 'رغيف أبيض', 'food', ['food', 'bread']),
  menu('bulochnaya', 'bread', 'borodinsky', 'бородинский', 'Borodinsky (dark rye bread)', '«بوروديني» (خبز جاودار أسود)', 'food', ['food', 'bread']),
  menu('bulochnaya', 'pirozhok', 'kapusta', 'пирожок с капустой', 'Pirozhok with cabbage', 'فطيرة بالملفوف', 'food', ['food'], true),
  menu('bulochnaya', 'pirozhok', 'vishnya', 'пирожок с вишней', 'Pirozhok with cherries', 'فطيرة بالكرز', 'food', ['food', 'sweet'], true),
  menu('stolovaya', 'soup', 'borshch', 'борщ', 'Borscht', '«بورش» (حساء الشمندر)', 'standard', ['food', 'meal'], false),
  menu('stolovaya', 'soup', 'sup', 'куриный суп', 'Chicken soup', 'حساء الدجاج', 'standard', ['food', 'meal'], false),
  menu('stolovaya', 'main', 'pelmeni', 'пельмени', 'Pelmeni (dumplings)', '«بيلميني» (فطائر مسلوقة)', 'standard', ['food', 'meal'], false),
  menu('stolovaya', 'main', 'grechka', 'гречка с котлетой', 'Buckwheat with a cutlet', 'حنطة سوداء مع شريحة لحم', 'standard', ['food', 'meal'], false),
  menu('stolovaya', 'stolDrink', 'kompot', 'компот', 'Kompot (fruit drink)', '«كومبوت» (مشروب الفواكه)', 'standard', ['drink', 'sweet'], false),
  menu('metro', 'troika', 'poezdka', 'одна поездка', 'One journey', 'رحلة واحدة', 'transport', ['transport'], false),
  menu('metro', 'troika', 'karta', 'карта «Тройка»', 'Troika card', 'بطاقة «ترويكا»', 'transport', ['transport'], false),
  menu('metro', 'troika', 'popolnenie', 'пополнение', 'Top-up (500 ₽)', 'شحن (500 روبل)', 'transport', ['transport'], false),
  menu('tsvety', 'flower', 'rozy', 'роза', 'Rose (one stem)', 'وردة (واحدة)', 'standard', ['flower'], true),
  menu('tsvety', 'flower', 'tyulpany', 'тюльпан', 'Tulip (one stem)', 'تيوليب (زهرة واحدة)', 'standard', ['flower'], true),
  menu('tsvety', 'flower', 'khrizantemy', 'хризантема', 'Chrysanthemum (one stem)', 'أقحوان (زهرة واحدة)', 'standard', ['flower'], true),
  // Chapter 4: the apteka (a remedy is not a present; medicines pay the reduced НДС)
  menu('apteka', 'simptom', 'gorlo', 'леденцы от горла', 'Throat lozenges', 'أقراص للحلق', 'medicine', ['health'], false),
  menu('apteka', 'simptom', 'golova', 'парацетамол', 'Paracetamol', 'باراسيتامول', 'medicine', ['health'], false),
  menu('apteka', 'simptom', 'kashel', 'сироп от кашля', 'Cough syrup', 'شراب للسعال', 'medicine', ['health'], false),
  menu('apteka', 'simptom', 'nasmork', 'спрей для носа', 'Nasal spray', 'بخاخ للأنف', 'medicine', ['health'], false),
  // Chapter 5: the café-bar (the beer only for an adult; drunk and eaten there)
  menu('kafebar', 'barDrink', 'pivo', 'пиво', 'Beer', 'بيرة', 'standard', ['drink', 'alcohol'], false),
  menu('kafebar', 'barDrink', 'mors', 'морс', 'Mors (berry drink)', '«مورس» (مشروب التوت)', 'standard', ['drink', 'sweet'], false),
  menu('kafebar', 'barDrink', 'tarkhun', 'тархун', 'Tarkhun (tarragon lemonade)', '«ترخون» (عصير ليمون بالطرخون)', 'standard', ['drink', 'sweet'], false),
  menu('kafebar', 'zakuska', 'grenki', 'гренки', 'Garlic croutons', 'خبز محمّص بالثوم', 'standard', ['food'], false),
  menu('kafebar', 'zakuska', 'draniki', 'драники', 'Draniki (potato pancakes)', '«درانيكي» (فطائر البطاطا)', 'standard', ['food', 'meal'], false),
  // Russian step 6: the post office (by what is sent, and the express extra) and Uncle Gosha's ice cream (eaten on the spot)
  menu('pochta', 'post', 'parcel', 'посылка', 'Parcel', 'طرد', 'standard', ['post'], false),
  menu('pochta', 'post', 'postcard', 'открытка', 'Postcard', 'بطاقة بريدية', 'standard', ['post'], false),
  menu('pochta', 'post', 'letter', 'письмо', 'Letter', 'رسالة', 'standard', ['post'], false),
  menu('pochta', 'postSpeed', 'urgent', 'срочно', 'Express', 'مستعجل', 'standard', ['post'], false),
  menu('morozhenoe', 'morozhenoe', 'rozhok', 'рожок', 'Ice cream in a cone', 'مثلجات في مخروط', 'standard', ['food', 'sweet'], false),
  menu('morozhenoe', 'morozhenoe', 'stakanchik', 'стаканчик', 'Ice cream in a waffle cup', 'مثلجات في كوب من البسكويت', 'standard', ['food', 'sweet'], false),
  menu('morozhenoe', 'shariki', 'two', 'второй шарик', 'Second scoop', 'كرة ثانية', 'standard', ['food', 'sweet'], false),
];

/** a Tula gingerbread from Galina's bulochnaya: the present to take home (the dream 「Подарок из Москвы」) */
export const RU_ITEMS: ItemDef[] = [
  {
    id: 'mos_pryanik',
    name: { ja: 'тульский пряник', en: 'Tula gingerbread', ar: 'كعكة «تولا» بالعسل' },
    price: P.pryanik!,
    cat: 'gift',
    shop: 'bulochnaya',
    gate: { ch: 1 },
    fx: [{ t: 'gift', tags: ['food', 'gift', 'sweet'] }],
    tags: ['gift', 'food', 'sweet'],
  },
  ...RU_CLOTHES,
];

const shop = (id: string, placeId: string, ru: string, en: string, ar: string, openChapter: number, pay: ShopDef['pay'], extra: string[] = [], more: Partial<ShopDef> = {}): ShopDef => ({
  id,
  placeId,
  name: { en: `${ru} (${en})`, ar },
  openChapter,
  surface: 'world',
  register: 'polite',
  pay,
  sells: [...RU_MENU.filter((m) => m.shop === id).map((m) => m.id), ...extra],
  ...more,
});

/** every shop says вы to the customer, as Moscow's do */
export const RU_SHOPS: ShopDef[] = [
  shop('kofeinya', 'mos_kofeinya', 'Кофейня «Зерно»', 'coffee shop', 'مقهى «زيرنو»', 1, ['cash', 'card']),
  shop('bulochnaya', 'mos_bulochnaya', 'Булочная', 'bakery', 'المخبز', 1, ['cash', 'card'], ['mos_pryanik']),
  shop('stolovaya', 'mos_stolovaya', 'Столовая', 'canteen', 'المطعم الشعبي', 1, ['cash', 'card']),
  shop('metro', 'mos_metro', 'Метро', 'tickets', 'تذاكر المترو', 1, ['cash', 'card']),
  // flowers by the stem: a bunch of up to seven (odd numbers only, which the conversation sees to)
  shop('tsvety', 'mos_tsvety', 'Цветы', 'flowers', 'كشك الزهور', 1, ['cash', 'card'], [], { maxQty: 7 }),
  shop('apteka', 'mos_apteka', 'Аптека', 'pharmacy', 'الصيدلية', 1, ['cash', 'card']),
  shop('kafebar', 'mos_kafebar', 'Кафе-бар «Огонёк»', 'café-bar', 'المقهى «أوغونيوك»', 1, ['cash', 'card']),
  // Russian step 6
  shop('odezhda', 'mos_odezhda', '«Вешалка»', 'clothes', 'متجر الملابس «فيشالكا»', 1, ['cash', 'card'], RU_CLOTHES.map((i) => i.id)),
  shop('pochta', 'mos_pochta', 'Почта', 'post office', 'مكتب البريد', 1, ['cash', 'card']),
  shop('morozhenoe', 'mos_morozhenoe', 'Мороженое у дяди Гоши', 'ice cream', 'مثلجات العم غوشا', 1, ['cash', 'card']),
];
