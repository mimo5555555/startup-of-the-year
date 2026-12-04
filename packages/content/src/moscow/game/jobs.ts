// Pack data: Moscow's part-time job (Russian step 5, docs/GAME_DESIGN.md §9): the counter of Dasha's coffee shop «Зерно», opened by
// Chapter 2. Carts are the coffee shop's menu ids (cappuccino, latte, americano, tea, syrniki, croissant), so the shift screen shows its
// very goods and prices. Tiers: 1 one kind, 2 two kinds, 3 the guests name their table, 4 (rank 2 and up) separate bills (「Посчитайте
// отдельно」: two totals) or a note and the change. Totals are said as 「С вас 430 ₽.」, the change as 「Ваша сдача — 640 ₽.」
// (`RU_SHIFT_TALK`), вы with the guests as Dasha asks; the numbers agree as Russian has them (два чая, два круассана, три латте).
// `thanks` are accepted staff phrases (the first is what the tiles teach); `tiles` are two wrong words. No guest's line guesses the
// player's gender (no 「девушка」 or 「молодой человек」 to call the staff).
import type { CustomerTemplate, JobDef } from '@lw/game';
import { L } from '../../tokyo/dsl';

const order = (items: Array<[string, number]>, toggles?: string[]): CustomerTemplate['task'] => ({
  kind: 'order',
  items: items.map(([menu, qty]) => ({ menu: `kofeinya:${menu}`, qty })),
  ...(toggles ? { toggles } : {}),
});

/** a guest who pays and goes, and one who is served something to eat (both accept any thanks; 「Приятного аппетита!」 goes with food) */
const THANKS_BYE = ['Спасибо! Приходите ещё!', 'Спасибо!', 'Приходите ещё!', 'Всего доброго!', 'Хорошего дня!', 'Спасибо за покупку!', 'До свидания!'];
const THANKS_SERVED = ['Приятного аппетита!', 'Спасибо! Приятного аппетита!', 'Спасибо!', 'Приходите ещё!', 'Всего доброго!'];
const TILES_A = ['Пока', 'Извините'];
const TILES_B = ['Привет', 'ночи'];

const KOFEINYA_CUSTOMERS: CustomerTemplate[] = [
  // ---- tier 1: one kind ----
  { id: 'kz_kapuchino', tier: 1, minRank: 0, line: L('Капучино, пожалуйста.', 'A cappuccino, please.', 'كابتشينو من فضلك.'), task: order([['kapuchino', 1]]), thanks: THANKS_BYE, tiles: TILES_A },
  { id: 'kz_chai', tier: 1, minRank: 0, line: L('Два чая, пожалуйста.', 'Two teas, please.', 'كوبا شاي من فضلك.'), task: order([['chai', 2]]), thanks: THANKS_BYE, tiles: TILES_B },
  { id: 'kz_syrniki', tier: 1, minRank: 0, line: L('Сырники, пожалуйста.', 'Syrniki, please.', '«سيرنيكي» من فضلك.'), task: order([['syrniki', 1]]), thanks: THANKS_SERVED, tiles: TILES_A },
  { id: 'kz_latte', tier: 1, minRank: 0, line: L('Можно латте?', 'Can I have a latte?', 'هل يمكنني أن آخذ لاتيه؟'), task: order([['latte', 1]]), thanks: THANKS_BYE, tiles: TILES_B },
  // ---- tier 2: two kinds ----
  {
    id: 'kz_two',
    tier: 2,
    minRank: 0,
    line: L('Капучино и круассан, пожалуйста.', 'A cappuccino and a croissant, please.', 'كابتشينو وكرواسون من فضلك.'),
    task: order([['kapuchino', 1], ['kruassan', 1]]),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
  },
  {
    id: 'kz_two_b',
    tier: 2,
    minRank: 0,
    line: L('Два американо и сырники, пожалуйста.', 'Two americanos and syrniki, please.', 'كوبا أمريكانو و«سيرنيكي» من فضلك.'),
    task: order([['amerikano', 2], ['syrniki', 1]]),
    thanks: THANKS_SERVED,
    tiles: TILES_B,
  },
  {
    id: 'kz_two_c',
    tier: 2,
    minRank: 0,
    line: L('Латте и два круассана, пожалуйста.', 'A latte and two croissants, please.', 'لاتيه وكرواسونان من فضلك.'),
    task: order([['latte', 1], ['kruassan', 2]]),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
  },
  // ---- tier 3: the table ----
  {
    id: 'kz_table',
    tier: 3,
    minRank: 0,
    line: L('Мы за столиком номер три. Два капучино, пожалуйста.', 'We’re at table three. Two cappuccinos, please.', 'نحن على الطاولة رقم ثلاثة. كوبا كابتشينو من فضلك.'),
    task: order([['kapuchino', 2]], ['table:3']),
    thanks: THANKS_BYE,
    tiles: TILES_B,
  },
  {
    id: 'kz_table_b',
    tier: 3,
    minRank: 0,
    line: L('Столик номер два: чай и сырники, пожалуйста.', 'Table two: a tea and syrniki, please.', 'الطاولة رقم اثنين: شاي و«سيرنيكي» من فضلك.'),
    task: order([['chai', 1], ['syrniki', 1]], ['table:2']),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
  },
  {
    id: 'kz_table_c',
    tier: 3,
    minRank: 0,
    line: L('Столик номер пять: три латте и круассан.', 'Table five: three lattes and a croissant.', 'الطاولة رقم خمسة: ثلاثة لاتيه وكرواسون.'),
    task: order([['latte', 3], ['kruassan', 1]], ['table:5']),
    thanks: THANKS_SERVED,
    tiles: TILES_B,
  },
  // ---- tier 4 (rank 2 and up): separate bills, or a note and the change ----
  {
    id: 'kz_split',
    tier: 4,
    minRank: 2,
    line: L('Капучино и латте. Посчитайте отдельно, пожалуйста.', 'A cappuccino and a latte. Separate bills, please.', 'كابتشينو ولاتيه. احسبهما كلٌّ على حدة من فضلك.'),
    task: order([['kapuchino', 1], ['latte', 1]], ['split']),
    thanks: THANKS_BYE,
    tiles: TILES_A,
  },
  {
    id: 'kz_split_b',
    tier: 4,
    minRank: 2,
    line: L('Сырники и чай. Мы платим отдельно.', 'Syrniki and a tea. We’re paying separately.', '«سيرنيكي» وشاي. سندفع كلٌّ على حدة.'),
    task: order([['syrniki', 1], ['chai', 1]], ['split']),
    thanks: THANKS_SERVED,
    tiles: TILES_B,
  },
  {
    id: 'kz_note',
    tier: 4,
    minRank: 2,
    line: L('Два круассана, пожалуйста. У меня только тысяча.', 'Two croissants, please. I only have a thousand-ruble note.', 'كرواسونان من فضلك. ليس معي إلا ورقة الألف روبل.'),
    task: order([['kruassan', 2]]),
    thanks: THANKS_BYE,
    tiles: TILES_B,
    change: { paid: 100000 },
  },
  {
    id: 'kz_note_b',
    tier: 4,
    minRank: 2,
    line: L('Латте и сырники. Вот две тысячи.', 'A latte and syrniki. Here’s two thousand.', 'لاتيه و«سيرنيكي». تفضّل، ألفا روبل.'),
    task: order([['latte', 1], ['syrniki', 1]]),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
    change: { paid: 200000 },
  },
];

/** Moscow's job: hours as Tokyo's (§9.2), at what a café pays in Moscow (the pack's reference wage, 400 ₽ an hour) */
export const RU_JOBS: JobDef[] = [
  {
    id: 'job_mos_kofeinya',
    place: 'mos_kofeinya',
    boss: 'dasha',
    name: { en: 'Coffee shop shift', ar: 'وردية المقهى' },
    wage: 40000,
    hours: 0.75,
    // opened by Chapter 2 (`story.ts`); the intro conversation is the screen's own first step
    unlock: { k: 'all', of: [] },
    intro: 'jobintro_mos_kofeinya',
    archetypes: KOFEINYA_CUSTOMERS,
    vocabTags: ['numbers', 'cafe'],
    // a cappuccino with a little heart in the foam, as Dasha draws for her regulars
    bonus: { itemId: 'kofeinya:kapuchino', needsPerfect: true },
  },
];
