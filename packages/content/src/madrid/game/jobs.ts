// Pack data: Madrid's part-time job (Spanish step 5, docs/GAME_DESIGN.md §9): the counter of Rafa's churrería, opened by Chapter 2. Carts
// are the churrería's menu ids (churros, porras, hot chocolate, café con leche), so the shift screen shows its very goods and prices.
// Tiers: 1 one kind, 2 two kinds, 3 the customers name their table, 4 (rank 2 and up) separate bills (「Pagamos por separado」: two
// totals) or a note and the change. Totals are said as 「Son 4,70 €.」, the change as 「Le devuelvo 5,30 €.」 (`ES_SHIFT_TALK`), usted
// with the customers as Rafa asks. `thanks` are accepted staff phrases (the first is what the tiles teach); `tiles` are two wrong words.
import type { CustomerTemplate, JobDef } from '@lw/game';
import { L } from '../../tokyo/dsl';

const order = (items: Array<[string, number]>, toggles?: string[]): CustomerTemplate['task'] => ({
  kind: 'order',
  items: items.map(([menu, qty]) => ({ menu: `churreria:${menu}`, qty })),
  ...(toggles ? { toggles } : {}),
});

/** a customer who pays and goes, and one who is served (both accept any thanks; 「¡Que aproveche!」 wishes a served one a good meal) */
const THANKS_BYE = ['¡Muchas gracias! ¡Hasta luego!', '¡Muchas gracias!', '¡Gracias!', '¡Hasta luego!', '¡Que vaya bien!'];
const THANKS_SERVED = ['¡Aquí tiene! ¡Que aproveche!', '¡Aquí tiene!', '¡Que aproveche!', '¡Muchas gracias!', '¡Gracias!'];
const TILES_A = ['Hola', 'Perdón'];
const TILES_B = ['Buenas', 'nada'];

const CHURRERIA_CUSTOMERS: CustomerTemplate[] = [
  // ---- tier 1: one kind ----
  { id: 'cu_churros', tier: 1, minRank: 0, line: L('Una ración de churros, por favor.', 'A portion of churros, please.', 'حصة «تشوروس» من فضلك.'), task: order([['churros', 1]]), thanks: THANKS_SERVED, tiles: TILES_A },
  { id: 'cu_porras', tier: 1, minRank: 0, line: L('Dos de porras, por favor.', 'Two portions of porras, please.', 'حصتان من «البوراس» من فضلك.'), task: order([['porras', 2]]), thanks: THANKS_SERVED, tiles: TILES_B },
  { id: 'cu_chocolate', tier: 1, minRank: 0, line: L('Un chocolate, por favor.', 'A hot chocolate, please.', 'شوكولاتة ساخنة من فضلك.'), task: order([['chocolate', 1]]), thanks: THANKS_SERVED, tiles: TILES_A },
  { id: 'cu_cafe', tier: 1, minRank: 0, line: L('¿Me pone un café con leche?', 'Could I have a milky coffee?', 'هل تعطيني قهوة بالحليب؟'), task: order([['cafe', 1]]), thanks: THANKS_BYE, tiles: TILES_B },
  // ---- tier 2: two kinds ----
  {
    id: 'cu_two',
    tier: 2,
    minRank: 0,
    line: L('Chocolate con churros, por favor.', 'Hot chocolate with churros, please.', 'شوكولاتة مع «تشوروس» من فضلك.'),
    task: order([['chocolate', 1], ['churros', 1]]),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
  },
  {
    id: 'cu_two_b',
    tier: 2,
    minRank: 0,
    line: L('Dos chocolates y una de porras, por favor.', 'Two hot chocolates and a portion of porras, please.', 'كوبا شوكولاتة ساخنة وحصة «بوراس» من فضلك.'),
    task: order([['chocolate', 2], ['porras', 1]]),
    thanks: THANKS_SERVED,
    tiles: TILES_B,
  },
  {
    id: 'cu_two_c',
    tier: 2,
    minRank: 0,
    line: L('Una de churros y dos cafés con leche.', 'A portion of churros and two milky coffees.', 'حصة «تشوروس» وقهوتان بالحليب.'),
    task: order([['churros', 1], ['cafe', 2]]),
    thanks: THANKS_BYE,
    tiles: TILES_B,
  },
  // ---- tier 3: the table ----
  {
    id: 'cu_table',
    tier: 3,
    minRank: 0,
    line: L('Estamos en la mesa tres. Dos chocolates, por favor.', 'We’re at table three. Two hot chocolates, please.', 'نحن على الطاولة ثلاثة. كوبا شوكولاتة ساخنة من فضلك.'),
    task: order([['chocolate', 2]], ['table:3']),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
  },
  {
    id: 'cu_table_b',
    tier: 3,
    minRank: 0,
    line: L('Un café con leche para la mesa dos, por favor.', 'A milky coffee for table two, please.', 'قهوة بالحليب للطاولة اثنين من فضلك.'),
    task: order([['cafe', 1]], ['table:2']),
    thanks: THANKS_SERVED,
    tiles: TILES_B,
  },
  {
    id: 'cu_table_c',
    tier: 3,
    minRank: 0,
    line: L('Mesa cinco: tres chocolates y una de churros.', 'Table five: three hot chocolates and a portion of churros.', 'الطاولة خمسة: ثلاثة أكواب شوكولاتة ساخنة وحصة «تشوروس».'),
    task: order([['chocolate', 3], ['churros', 1]], ['table:5']),
    thanks: THANKS_SERVED,
    tiles: TILES_A,
  },
  // ---- tier 4 (rank 2 and up): separate bills, or a note and the change ----
  {
    id: 'cu_split',
    tier: 4,
    minRank: 2,
    line: L('Un chocolate y un café con leche. Pagamos por separado.', 'A hot chocolate and a milky coffee. We’ll pay separately.', 'شوكولاتة ساخنة وقهوة بالحليب. سندفع كلٌّ على حدة.'),
    task: order([['chocolate', 1], ['cafe', 1]], ['split']),
    thanks: THANKS_BYE,
    tiles: TILES_B,
  },
  {
    id: 'cu_split_b',
    tier: 4,
    minRank: 2,
    line: L('Una de porras y un chocolate. Por separado, por favor.', 'A portion of porras and a hot chocolate. Separately, please.', 'حصة «بوراس» وشوكولاتة ساخنة. كلٌّ على حدة من فضلك.'),
    task: order([['porras', 1], ['chocolate', 1]], ['split']),
    thanks: THANKS_BYE,
    tiles: TILES_A,
  },
  {
    id: 'cu_note',
    tier: 4,
    minRank: 2,
    line: L('Dos de churros, por favor. Solo tengo un billete de veinte.', 'Two portions of churros, please. I only have a twenty-euro note.', 'حصتان من «التشوروس» من فضلك. ليس معي إلا ورقة العشرين يورو.'),
    task: order([['churros', 2]]),
    thanks: THANKS_SERVED,
    tiles: TILES_B,
    change: { paid: 2000 },
  },
  {
    id: 'cu_note_b',
    tier: 4,
    minRank: 2,
    line: L('Un chocolate y una de porras. Aquí tiene diez euros.', 'A hot chocolate and a portion of porras. Here’s ten euros.', 'شوكولاتة ساخنة وحصة «بوراس». تفضّل عشرة يورو.'),
    task: order([['chocolate', 1], ['porras', 1]]),
    thanks: THANKS_BYE,
    tiles: TILES_A,
    change: { paid: 1000 },
  },
];

/** Madrid's job: wage and hours as Tokyo's (§9.2), at the Spanish minimum wage (the pack's reference wage) */
export const ES_JOBS: JobDef[] = [
  {
    id: 'job_mad_churreria',
    place: 'mad_churreria',
    boss: 'rafa',
    name: { en: 'Churrería shift', ar: 'وردية محل «التشوروس»' },
    wage: 925,
    hours: 0.75,
    // opened by Chapter 2 (`story.ts`); the intro conversation is the screen's own first step
    unlock: { k: 'all', of: [] },
    intro: 'jobintro_mad_churreria',
    archetypes: CHURRERIA_CUSTOMERS,
    vocabTags: ['numbers'],
    // a portion of Rafa's porras, fresh from the fryer
    bonus: { itemId: 'churreria:porras', needsPerfect: true },
  },
];
