// What Moscow's street sells (Russian step 2): the menus of the five shops (by their conversations' slots), one owned thing (a Tula
// gingerbread from Galina's bulochnaya, the present to take home) and the shops themselves. Prices in kopecks, НДС included.
import type { ItemDef, MenuItem, ShopDef } from '@lw/game';
import { MOSCOW_PRICES as P } from '../shops';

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
  shop('stolovaya', 'mos_stolovaya', 'Столовая', 'canteen', 'المطعم الشعبي', 2, ['cash', 'card']),
  shop('metro', 'mos_metro', 'Метро', 'tickets', 'تذاكر المترو', 2, ['cash', 'card']),
  // flowers by the stem: a bunch of up to seven (odd numbers only, which the conversation sees to)
  shop('tsvety', 'mos_tsvety', 'Цветы', 'flowers', 'كشك الزهور', 3, ['cash', 'card'], [], { maxQty: 7 }),
];
