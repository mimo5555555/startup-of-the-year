// Moscow's people in the game (Russian step 2): the three friends (ты from the first word), what you can do with each character, and the
// game's view of every conversation (kind, register, what it sells and for which menu ids). Every shop says вы. Russian step 3: a friend's
// chat of the day once the first meeting is done. Russian step 4: the hang-outs at three hearts and the places of Chapters 4-6.
import type { FriendDef, Interaction, ScenarioMeta } from '@lw/game';
import { L } from '../../tokyo/dsl';
import { townClothesMap } from '../../townshops';
import { RU_FAVOURS } from '../favours';

export const RU_FRIENDS: FriendDef[] = [
  {
    id: 'anya',
    tier: 'A',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['bulochnaya:vishnya', 'tsvety:tyulpany'],
    likes: ['sweet', 'flower'],
    dislikes: ['bulochnaya:kapusta'],
    facts: ['architecture', 'courtyards', 'dacha'],
    factLines: {
      architecture: L('Я учусь на архитектора.', 'I’m studying to be an architect.', 'أدرس لأصبح مهندسة معمارية.'),
      courtyards: L('Я рисую московские дворы.', 'I draw Moscow’s courtyards.', 'أرسم أفنية موسكو.'),
      dacha: L('Летом мы ездим на дачу.', 'In summer we go to the dacha.', 'في الصيف نذهب إلى البيت الريفي («الداتشا»).'),
    },
    perks: [{ id: 'anya_vishnya', heart: 3, text: { en: 'Anya brings you a cherry pirozhok', ar: 'آنيا تُحضر لك فطيرة بالكرز' }, fx: { t: 'once_item', itemId: 'bulochnaya:vishnya' } }],
  },
  {
    id: 'misha',
    tier: 'B',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['bulochnaya:kapusta', 'mos_pryanik'],
    likes: ['meal'],
    dislikes: ['tsvety:khrizantemy'],
    facts: ['programmer', 'hockey', 'fifth_floor'],
    factLines: {
      programmer: L('Я программист в банке.', 'I’m a programmer at a bank.', 'أنا مبرمج في مصرف.'),
      hockey: L('Я очень люблю хоккей.', 'I really love ice hockey.', 'أحب هوكي الجليد كثيرًا.'),
      fifth_floor: L('Я живу на пятом этаже.', 'I live on the fifth floor.', 'أسكن في الطابق الخامس.'),
    },
    perks: [{ id: 'misha_pelmeni', heart: 3, text: { en: 'Misha treats you to pelmeni', ar: 'ميشا يدعوك إلى «بيلميني»' }, fx: { t: 'once_item', itemId: 'stolovaya:pelmeni' } }],
  },
  {
    id: 'leila',
    tier: 'A',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['tsvety:rozy', 'kofeinya:kruassan'],
    likes: ['sweet', 'coffee'],
    dislikes: [],
    facts: ['translator', 'kazan', 'thursday'],
    factLines: {
      translator: L('Я переводчица.', 'I’m a translator.', 'أنا مترجمة.'),
      kazan: L('Моя семья живёт в Казани.', 'My family lives in Kazan.', 'عائلتي تعيش في قازان.'),
      thursday: L('Каждый четверг у нас разговорный клуб.', 'Every Thursday we have the conversation club.', 'كل خميس لدينا نادي المحادثة.'),
    },
    perks: [{ id: 'leila_syrniki', heart: 3, text: { en: 'Leila buys you syrniki', ar: 'ليلى تدعوك إلى «سيرنيكي»' }, fx: { t: 'once_item', itemId: 'kofeinya:syrniki' } }],
  },
];

const scenario = (id: string, scenarioId: string, en: string, ar: string, ch = 1): Interaction => ({ id, kind: 'scenario', scenarioId, label: { en, ar }, ch });
/** a conversation of the story (storytalks.ts): the app lists it first until it has been played (`Interaction.story`) */
const story = (id: string, scenarioId: string, en: string, ar: string, ch: number): Interaction => ({ ...scenario(id, scenarioId, en, ar, ch), story: true });
/** a shift behind the counter (game/jobs.ts), from the chapter that opens the job */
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
export const RU_INTERACTIONS: Record<string, Interaction[]> = {
  dasha: [scenario('dasha_shop', 'mos_kofeinya', 'Order a coffee', 'طلب قهوة'), shift('dasha', 'job_mos_kofeinya', 2)],
  galina: [scenario('galina_shop', 'mos_bulochnaya', 'Buy bread', 'شراء خبز')],
  nina: [scenario('nina_shop', 'mos_stolovaya', 'Have lunch', 'الغداء')],
  olga: [scenario('olga_shop', 'mos_metro', 'Buy a ticket', 'شراء تذكرة')],
  rustam: [scenario('rustam_shop', 'mos_tsvety', 'Buy flowers', 'شراء زهور')],
  anya: [talk('anya', 'mos_anya'), scenario('anya_meet', 'mos_anya', 'Our first chat', 'حديثنا الأول'), gift('anya'), hang('anya', 'hang_anya_dvory')],
  misha: [
    talk('misha', 'mos_misha'),
    scenario('misha_meet', 'mos_misha', 'Our first chat', 'حديثنا الأول'),
    gift('misha'),
    hang('misha', 'hang_misha_khokkey'),
    story('misha_prazdnik', 'mos_priglashenie', 'Invite to the party', 'دعوة إلى الحفلة', 7),
  ],
  leila: [
    talk('leila', 'mos_leila'),
    scenario('leila_meet', 'mos_leila', 'Our first chat', 'حديثنا الأول'),
    gift('leila'),
    hang('leila', 'hang_leila_chakchak'),
    { ...story('leila_prazdnik', 'mos_prazdnik', 'Enjoy the party', 'الاستمتاع بالحفلة', 7), gate: { k: 'party' }, lockNote: { en: 'After the invitation and the shopping', ar: 'بعد الدعوة والتسوّق' } },
  ],
  // Chapters 4-6 (places.ts)
  boris: [scenario('boris_shop', 'mos_apteka', 'Get something for a cold', 'شيء لنزلة البرد')],
  kostya: [scenario('kostya_bar', 'mos_kafebar', 'An evening at «Ogonyok»', 'أمسية في «أوغونيوك»'), story('kostya_stolik', 'mos_stolik', 'Book a table', 'حجز طاولة', 8)],
  // Russian step 6 (newshops.ts)
  vika: [scenario('vika_shop', 'mos_odezhda', 'Buy something to wear', 'شراء ملابس')],
  timofey: [scenario('timofey_desk', 'mos_pochta', 'Send something home', 'إرسال شيء إلى البيت')],
  gosha: [scenario('gosha_cart', 'mos_morozhenoe', 'Buy an ice cream', 'شراء مثلجات')],
  // Russian step 7 (storytalks.ts): the newcomer of Chapter 8
  arman: [scenario('arman_doroga', 'mos_doroga', 'Show the way', 'وصف الطريق', 8)],
  svetlana: [scenario('svetlana_desk', 'mos_mfc', 'Get your registration', 'الحصول على تسجيلك', 6)],
};

const map = (shop: string, options: string[]): Record<string, string> => Object.fromEntries(options.map((o) => [o, `${shop}:${o}`]));
const shopMeta = (id: string, culture: string[], shop: NonNullable<ScenarioMeta['shop']>): ScenarioMeta => ({ id, kind: 'shop', band: 'A1', register: 'polite', pay: 'full', real: true, place: id, culture, shop });

export const RU_SCENARIO_META: ScenarioMeta[] = [
  shopMeta('mos_kofeinya', ['cc_kofe', 'cc_kartoy'], { shopId: 'kofeinya', several: true, itemSlot: 'coffee', extraSlots: ['coffeeFood'], qtySlot: 'qty', payStep: 'pay', itemMap: map('kofeinya', ['kapuchino', 'latte', 'amerikano', 'chai', 'syrniki', 'kruassan']) }),
  shopMeta('mos_bulochnaya', ['cc_khleb', 'cc_otchestvo'], { shopId: 'bulochnaya', several: true, itemSlot: 'bread', extraSlots: ['pirozhok', 'pryanik'], qtySlot: 'qty', payStep: 'pay', itemMap: { ...map('bulochnaya', ['baton', 'borodinsky', 'kapusta', 'vishnya']), pryanik: 'mos_pryanik' } }),
  shopMeta('mos_stolovaya', ['cc_stolovaya'], { shopId: 'stolovaya', several: true, itemSlot: 'soup', extraSlots: ['main', 'stolDrink'], payStep: 'pay', itemMap: map('stolovaya', ['borshch', 'sup', 'pelmeni', 'grechka', 'kompot']) }),
  shopMeta('mos_metro', ['cc_metro'], { shopId: 'metro', itemSlot: 'troika', qtySlot: 'qty', payStep: 'pay', itemMap: map('metro', ['poezdka', 'karta', 'popolnenie']) }),
  shopMeta('mos_tsvety', ['cc_tsvety'], { shopId: 'tsvety', itemSlot: 'flower', qtySlot: 'qty', payStep: 'pay', itemMap: map('tsvety', ['rozy', 'tyulpany', 'khrizantemy']) }),
  { id: 'mos_anya', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mos_kvartira', friendId: 'anya', culture: ['cc_tapochki'] },
  { id: 'mos_misha', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mos_dvor', friendId: 'misha', culture: ['cc_khokkey'] },
  { id: 'mos_leila', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mos_klub', friendId: 'leila', culture: ['cc_ty_vy'] },
  // a friend's chat on any day and the hand-over of a present (social.ts): hearts, not rubles
  ...(
    [
      ['anya', 'mos_kvartira'],
      ['misha', 'mos_dvor'],
      ['leila', 'mos_klub'],
    ] as const
  ).map(([id, place]): ScenarioMeta => ({ id: `smalltalk_${id}`, kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place, friendId: id })),
  { id: 'give_gift', kind: 'friend', band: 'A1', register: 'casual', pay: 'none' },
  // Russian step 7 (storytalks.ts): the party, the newcomer, the table. Like the first meetings they earn no money of their own: the
  // chapter's reward is theirs
  { id: 'mos_priglashenie', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mos_dvor', friendId: 'misha', culture: ['cc_vstrecha'] },
  { id: 'mos_prazdnik', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mos_bulvar', friendId: 'leila', culture: ['cc_prazdnik_dvora'] },
  { id: 'mos_doroga', kind: 'story', band: 'A2', register: 'polite', pay: 'none', real: true, place: 'mos_prud', culture: ['cc_doroga'] },
  { id: 'mos_stolik', kind: 'story', band: 'A2', register: 'polite', pay: 'none', real: true, place: 'mos_kafebar', culture: ['cc_stolik'] },
  // the hang-outs at three hearts (hangouts.ts): hearts, one every few days
  ...(
    [
      ['hang_anya_dvory', 'anya', 'mos_dvor'],
      ['hang_misha_khokkey', 'misha', 'mos_arena'],
      ['hang_leila_chakchak', 'leila', 'mos_klub'],
    ] as const
  ).map(([id, friendId, place]): ScenarioMeta => ({ id, kind: 'hangout', band: 'A1', register: 'casual', pay: 'none', real: true, heart: 3, place, friendId })),
  // Chapters 4-6 (places.ts): the apteka and the café-bar sell; the registration at the MFC costs nothing
  shopMeta('mos_apteka', ['cc_apteka'], { shopId: 'apteka', itemSlot: 'simptom', payStep: 'pay', itemMap: map('apteka', ['gorlo', 'golova', 'kashel', 'nasmork']) }),
  shopMeta('mos_kafebar', ['cc_tost'], { shopId: 'kafebar', several: true, itemSlot: 'barDrink', extraSlots: ['zakuska'], qtySlot: 'qty', payStep: 'pay', itemMap: map('kafebar', ['pivo', 'mors', 'tarkhun', 'grenki', 'draniki']) }),
  // Russian step 6 (newshops.ts): clothes to wear, something to send, an ice cream by the pond
  shopMeta('mos_odezhda', ['cc_veshalka'], { shopId: 'odezhda', itemSlot: 'clothes', payStep: 'pay', itemMap: townClothesMap('mos') }),
  shopMeta('mos_pochta', ['cc_pochta'], { shopId: 'pochta', itemSlot: 'post', extraSlots: ['postSpeed'], payStep: 'pay', itemMap: map('pochta', ['parcel', 'postcard', 'letter', 'urgent']) }),
  shopMeta('mos_morozhenoe', ['cc_plombir'], { shopId: 'morozhenoe', itemSlot: 'morozhenoe', extraSlots: ['shariki'], payStep: 'pay', itemMap: map('morozhenoe', ['rozhok', 'stakanchik', 'two']) }),
  { id: 'mos_mfc', kind: 'story', band: 'A2', register: 'polite', pay: 'none', real: true, place: 'mos_mfc', culture: ['cc_registratsiya'] },
  // the favours (favours.ts): hearts, and the friend pays the shopping back
  ...RU_FAVOURS.meta,
  // Dasha hires you (jobs.ts): a normal conversation with the boss that opens the coffee-shop shift and pays once. Polite: she says вы until
  // you say yes, and then every line you say goes to a guest
  { id: 'jobintro_mos_kofeinya', kind: 'jobintro', band: 'A1', register: 'polite', pay: 'full', real: true, place: 'mos_kofeinya', culture: ['cc_rabota'] },
];
