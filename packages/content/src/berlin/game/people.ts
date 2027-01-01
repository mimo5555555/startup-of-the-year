// Berlin's people in the game (German step 2): the three friends (du from the first word, hearts, tastes, a perk each), what you can do
// with each character, and the game's view of every conversation (kind, register, what it sells and for which menu ids).
import type { FriendDef, Interaction, ScenarioMeta } from '@lw/game';
import { L } from '../../tokyo/dsl';
import { townClothesMap } from '../../townshops';
import { DE_FAVOURS } from '../favours';

export const DE_FRIENDS: FriendDef[] = [
  {
    id: 'lena',
    tier: 'A',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['pfannkuchen', 'flohmarkt:platte'],
    likes: ['music', 'vintage', 'sweet'],
    dislikes: ['clubmate'],
    facts: ['architecture', 'bakes_sundays', 'from_hamburg'],
    factLines: {
      architecture: L('Ich studiere Architektur.', 'I study architecture.', 'أدرس العمارة.'),
      bakes_sundays: L('Am Sonntag backe ich gern.', 'On Sundays I like to bake.', 'أحب الخَبز أيام الأحد.'),
      from_hamburg: L('Ich komme aus Hamburg.', 'I’m from Hamburg.', 'أنا من هامبورغ.'),
    },
    perks: [{ id: 'lena_pfannkuchen', heart: 3, text: { en: 'Lena brings you a Pfannkuchen', ar: 'تُحضر لك لينا دونات' }, fx: { t: 'once_item', itemId: 'bakery:pfannkuchen' } }],
  },
  {
    id: 'kofi',
    tier: 'B',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['doener', 'flohmarkt:kamera'],
    likes: ['tech', 'music', 'meal'],
    dislikes: ['flohmarkt:lampe'],
    facts: ['from_accra', 'fixes_bikes', 'drums'],
    factLines: {
      from_accra: L('Ich komme aus Accra.', 'I’m from Accra.', 'أنا من أكرا.'),
      fixes_bikes: L('Ich repariere Fahrräder.', 'I fix bikes.', 'أصلح الدرّاجات.'),
      drums: L('Ich spiele Schlagzeug.', 'I play the drums.', 'أعزف الطبول.'),
    },
    perks: [{ id: 'kofi_bike', heart: 2, text: { en: 'Kofi gets you €10 off a bike', ar: 'كوفي يخصم لك 10 يورو من سعر درّاجة' }, fx: { t: 'once_discount', itemIds: ['bike_used'], amount: 1000 } }],
  },
  {
    id: 'jonas',
    tier: 'A',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['kaffee', 'flohmarkt:platte'],
    likes: ['tech', 'coffee'],
    dislikes: [],
    facts: ['learns_arabic', 'software', 'board_games'],
    factLines: {
      learns_arabic: L('Ich lerne Arabisch.', 'I’m learning Arabic.', 'أتعلّم العربية.'),
      software: L('Ich schreibe Software.', 'I write software.', 'أكتب البرمجيات.'),
      board_games: L('Ich spiele gern Brettspiele.', 'I like playing board games.', 'أحب لعب ألعاب الطاولة.'),
    },
    perks: [{ id: 'jonas_kaffee', heart: 3, text: { en: 'Jonas buys you a coffee', ar: 'يوناس يدعوك إلى قهوة' }, fx: { t: 'once_item', itemId: 'bakery:kaffee' } }],
  },
];

const scenario = (id: string, scenarioId: string, en: string, ar: string, ch = 1): Interaction => ({ id, kind: 'scenario', scenarioId, label: { en, ar }, ch });
/** a conversation of the story (storytalks.ts): the app lists it first until it has been played (`Interaction.story`) */
const story = (id: string, scenarioId: string, en: string, ar: string, ch: number): Interaction => ({ ...scenario(id, scenarioId, en, ar, ch), story: true });
/** a shift behind the counter (jobs.ts), from the chapter that opens the job */
const shift = (who: string, jobId: string, ch: number): Interaction => ({ id: `${who}_shift`, kind: 'shift', jobId, label: { en: 'Work a shift', ar: 'العمل في وردية' }, ch });
const gift = (who: string): Interaction => ({ id: `${who}_gift`, kind: 'gift', label: { en: 'Give a gift', ar: 'تقديم هدية' }, ch: 3 });
/** a chat on any day (`smalltalk_<who>`, social.ts), once the first meeting is done; listed first, so it is what Talk does from then on */
const talk = (who: string, met: string, ch = 1): Interaction => ({
  id: `${who}_talk`,
  kind: 'scenario',
  scenarioId: `smalltalk_${who}`,
  label: { en: 'Small talk', ar: 'دردشة' },
  ch,
  gate: { k: 'scenario', id: met, complete: true },
});
/** a hang-out (hangouts.ts) once the friend is at three hearts, from Chapter 4 */
const hang = (who: string, scenarioId: string): Interaction => ({
  id: `${who}_hang`,
  kind: 'scenario',
  scenarioId,
  label: { en: 'Hang out', ar: 'اقضيا وقتًا معًا' },
  ch: 4,
  gate: { k: 'hearts', friend: who, atLeast: 3 },
});

/** characterId -> what you can do with them (the first open one is what Talk does) */
export const DE_INTERACTIONS: Record<string, Interaction[]> = {
  jana: [scenario('jana_shop', 'berlin_bakery', 'Buy breakfast', 'شراء الفطور')],
  murat: [scenario('murat_shop', 'berlin_spaeti', 'Buy a drink', 'شراء مشروب'), shift('murat', 'job_spaeti', 2)],
  emre: [scenario('emre_shop', 'berlin_doener', 'Order lunch', 'طلب الغداء')],
  sabine: [scenario('sabine_shop', 'berlin_ubahn', 'Buy a ticket', 'شراء تذكرة')],
  greta: [scenario('greta_shop', 'berlin_flohmarkt', 'Look at her stall', 'نظرة على كشكها')],
  // Chapters 4-6 (places.ts)
  anke: [scenario('anke_shop', 'berlin_apotheke', 'Get something for a cold', 'شيء لنزلة البرد')],
  uwe: [scenario('uwe_bar', 'berlin_kneipe', 'An evening at the bar', 'أمسية في الحانة'), story('uwe_tisch', 'berlin_reservieren', 'Book a table', 'حجز طاولة', 8)],
  // German step 7 (newshops.ts)
  pauline: [scenario('pauline_shop', 'berlin_kleidung', 'Buy something to wear', 'شراء ملابس')],
  thomas: [scenario('thomas_desk', 'berlin_post', 'Send something home', 'إرسال شيء إلى البيت')],
  enzo: [scenario('enzo_cart', 'berlin_eis', 'Buy an ice cream', 'شراء مثلجات')],
  krause: [scenario('krause_desk', 'berlin_buergeramt', 'Register your address', 'تسجيل عنوانك', 6)],
  lena: [talk('lena', 'berlin_lena'), scenario('lena_meet', 'berlin_lena', 'Our first chat', 'حديثنا الأول'), gift('lena'), hang('lena', 'hang_lena_backen')],
  kofi: [
    talk('kofi', 'berlin_kofi'),
    scenario('kofi_meet', 'berlin_kofi', 'Our first chat', 'حديثنا الأول'),
    gift('kofi'),
    hang('kofi', 'hang_kofi_rad'),
    story('kofi_fest', 'berlin_einladen', 'Invite to the party', 'دعوة إلى الحفلة', 7),
  ],
  jonas: [
    talk('jonas', 'berlin_jonas'),
    scenario('jonas_meet', 'berlin_jonas', 'Our first chat', 'حديثنا الأول'),
    gift('jonas'),
    hang('jonas', 'hang_jonas_spiel'),
    { ...story('jonas_fest', 'berlin_kiezfest', 'Enjoy the party', 'الاستمتاع بالحفلة', 7), gate: { k: 'party' }, lockNote: { en: 'After the invitation and the shopping', ar: 'بعد الدعوة والتسوّق' } },
  ],
  // German step 8 (storytalks.ts): the newcomer of Chapter 8
  camila: [scenario('camila_weg', 'berlin_weg', 'Show the way', 'وصف الطريق', 8)],
};

const itemMap = (slot: string, options: string[], shop: string): Record<string, string> => Object.fromEntries(options.map((o) => [o, `${shop}:${o}`]));

export const DE_SCENARIO_META: ScenarioMeta[] = [
  {
    id: 'berlin_bakery',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_bakery',
    culture: ['cc_schrippe'],
    shop: {
      shopId: 'bakery',
      several: true,
      itemSlot: 'bakery',
      extraSlots: ['bakeryDrink'],
      qtySlot: 'qty',
      payStep: 'pay',
      itemMap: { ...itemMap('bakery', ['broetchen', 'brezel', 'croissant', 'pfannkuchen'], 'bakery'), ...itemMap('bakeryDrink', ['kaffee', 'kakao'], 'bakery') },
    },
  },
  {
    id: 'berlin_spaeti',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_spaeti',
    culture: ['cc_pfand'],
    shop: { shopId: 'spaeti', several: true, itemSlot: 'spaeti', qtySlot: 'qty', payStep: 'pay', itemMap: itemMap('spaeti', ['clubmate', 'wasser', 'schorle', 'cola'], 'spaeti') },
  },
  // the favours (favours.ts): hearts, and the friend pays the shopping back
  ...DE_FAVOURS.meta,
  // Murat hires you (jobs.ts): a normal conversation with the boss that opens the Späti shift and pays once
  { id: 'jobintro_spaeti', kind: 'jobintro', band: 'A1', register: 'polite', pay: 'full', real: true, place: 'berlin_spaeti', culture: ['cc_sie_du'] },
  {
    id: 'berlin_doener',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_doener',
    culture: ['cc_mit_allem'],
    shop: { shopId: 'doener', several: true, itemSlot: 'doener', qtySlot: 'qty', payStep: 'pay', itemMap: itemMap('doener', ['doener', 'duerum', 'falafel'], 'doener') },
  },
  {
    id: 'berlin_ubahn',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_ubahn',
    culture: ['cc_entwerten'],
    shop: { shopId: 'ubahn', itemSlot: 'ticket', qtySlot: 'qty', payStep: 'pay', itemMap: itemMap('ticket', ['einzel', 'tageskarte', 'kurzstrecke'], 'ubahn') },
  },
  {
    id: 'berlin_flohmarkt',
    kind: 'shop',
    band: 'A2',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_flohmarkt',
    culture: ['cc_bargeld', 'cc_sonntag'],
    shop: {
      shopId: 'flohmarkt',
      itemSlot: 'floh',
      payStep: 'pay',
      itemMap: { ...itemMap('floh', ['lampe', 'platte', 'jacke', 'kamera'], 'flohmarkt'), fahrrad: 'bike_used' },
    },
  },
  { id: 'berlin_lena', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'berlin_wg', friendId: 'lena', culture: ['cc_sie_du'] },
  { id: 'berlin_kofi', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'berlin_hof', friendId: 'kofi' },
  { id: 'berlin_jonas', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'berlin_cafe', friendId: 'jonas', culture: ['cc_tandem'] },
  // a friend's chat on any day and the hand-over of a present (social.ts): hearts, not euros
  ...(['lena', 'kofi', 'jonas'] as const).map(
    (id, i): ScenarioMeta => ({ id: `smalltalk_${id}`, kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: ['berlin_wg', 'berlin_hof', 'berlin_cafe'][i], friendId: id }),
  ),
  { id: 'give_gift', kind: 'friend', band: 'A1', register: 'casual', pay: 'none' },
  // Chapters 4-6 (places.ts): the Apotheke and the Kneipe sell; the Anmeldung costs nothing
  {
    id: 'berlin_apotheke',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_apotheke',
    culture: ['cc_apotheke'],
    shop: { shopId: 'apotheke', itemSlot: 'beschwerde', payStep: 'pay', itemMap: itemMap('beschwerde', ['hals', 'kopf', 'schnupfen', 'husten'], 'apotheke') },
  },
  {
    id: 'berlin_kneipe',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_kneipe',
    culture: ['cc_prost', 'cc_trinkgeld'],
    shop: {
      shopId: 'kneipe',
      several: true,
      itemSlot: 'kneipe',
      extraSlots: ['kneipeSnack'],
      qtySlot: 'qty',
      payStep: 'pay',
      itemMap: { ...itemMap('kneipe', ['bier', 'spezi', 'schorle', 'cola'], 'kneipe'), ...itemMap('kneipeSnack', ['bulette'], 'kneipe') },
    },
  },
  // German step 7 (newshops.ts): clothes to wear, something to send, an ice cream in the park
  {
    id: 'berlin_kleidung',
    kind: 'shop',
    band: 'A1',
    register: 'casual',
    pay: 'full',
    real: true,
    place: 'berlin_kleidung',
    culture: ['cc_kleidung'],
    shop: { shopId: 'kleidung', itemSlot: 'clothes', payStep: 'pay', itemMap: townClothesMap('berlin') },
  },
  {
    id: 'berlin_post',
    kind: 'shop',
    band: 'A1',
    register: 'polite',
    pay: 'full',
    real: true,
    place: 'berlin_post',
    culture: ['cc_paket'],
    shop: { shopId: 'post', itemSlot: 'post', extraSlots: ['postSpeed'], payStep: 'pay', itemMap: itemMap('post', ['parcel', 'postcard', 'letter', 'urgent'], 'post') },
  },
  {
    id: 'berlin_eis',
    kind: 'shop',
    band: 'A1',
    register: 'casual',
    pay: 'full',
    real: true,
    place: 'berlin_eis',
    culture: ['cc_eis'],
    shop: { shopId: 'eis', itemSlot: 'eis', extraSlots: ['kugeln'], payStep: 'pay', itemMap: itemMap('eis', ['waffel', 'becher', 'two'], 'eis') },
  },
  { id: 'berlin_buergeramt', kind: 'story', band: 'A2', register: 'polite', pay: 'none', real: true, place: 'berlin_buergeramt', culture: ['cc_anmeldung'] },
  // German step 8 (storytalks.ts): the party, the newcomer, the table. Like the first meetings they earn no money of their own: the chapter's
  // reward is theirs
  { id: 'berlin_einladen', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'berlin_hof', friendId: 'kofi', culture: ['cc_verabreden'] },
  { id: 'berlin_kiezfest', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'berlin_mauerpark', friendId: 'jonas', culture: ['cc_kiezfest'] },
  { id: 'berlin_weg', kind: 'story', band: 'A2', register: 'casual', pay: 'none', real: true, place: 'berlin_ecke', culture: ['cc_nach_dem_weg'] },
  { id: 'berlin_reservieren', kind: 'story', band: 'A2', register: 'casual', pay: 'none', real: true, place: 'berlin_kneipe', culture: ['cc_tisch'] },
  // the hang-outs at three hearts (hangouts.ts): hearts, one every few days
  ...(
    [
      ['hang_lena_backen', 'lena', 'berlin_wg'],
      ['hang_kofi_rad', 'kofi', 'berlin_hof'],
      ['hang_jonas_spiel', 'jonas', 'berlin_cafe'],
    ] as const
  ).map(([id, friendId, place]): ScenarioMeta => ({ id, kind: 'hangout', band: 'A1', register: 'casual', pay: 'none', real: true, heart: 3, place, friendId })),
];
