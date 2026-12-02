// Moscow's people in the game (Russian step 2): the three friends (ты from the first word), what you can do with each character, and the
// game's view of every conversation (kind, register, what it sells and for which menu ids). Every shop says вы. Russian step 3: a friend's
// chat of the day once the first meeting is done.
import type { FriendDef, Interaction, ScenarioMeta } from '@lw/game';
import { L } from '../../tokyo/dsl';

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
    unlockChapter: 2,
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
    unlockChapter: 3,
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
const gift = (who: string): Interaction => ({ id: `${who}_gift`, kind: 'gift', label: { en: 'Give a gift', ar: 'قدّم هدية' }, ch: 3 });
/** a chat on any day (`smalltalk_<who>`, social.ts), once the first meeting is done; listed first, so it is what Talk does from then on */
const talk = (who: string, met: string, ch = 1): Interaction => ({
  id: `${who}_talk`,
  kind: 'scenario',
  scenarioId: `smalltalk_${who}`,
  label: { en: 'Small talk', ar: 'دردشة' },
  ch,
  gate: { k: 'scenario', id: met, complete: true },
});

/** characterId -> what you can do with them (the first open one is what Talk does) */
export const RU_INTERACTIONS: Record<string, Interaction[]> = {
  dasha: [scenario('dasha_shop', 'mos_kofeinya', 'Order a coffee', 'اطلب قهوة')],
  galina: [scenario('galina_shop', 'mos_bulochnaya', 'Buy bread', 'اشترِ خبزًا')],
  nina: [scenario('nina_shop', 'mos_stolovaya', 'Have lunch', 'تناول الغداء', 2)],
  olga: [scenario('olga_shop', 'mos_metro', 'Buy a ticket', 'اشترِ تذكرة', 2)],
  rustam: [scenario('rustam_shop', 'mos_tsvety', 'Buy flowers', 'اشترِ زهورًا', 3)],
  anya: [talk('anya', 'mos_anya'), scenario('anya_meet', 'mos_anya', 'Our first chat', 'حديثنا الأول'), gift('anya')],
  misha: [talk('misha', 'mos_misha', 2), scenario('misha_meet', 'mos_misha', 'Our first chat', 'حديثنا الأول', 2), gift('misha')],
  leila: [talk('leila', 'mos_leila', 3), scenario('leila_meet', 'mos_leila', 'Our first chat', 'حديثنا الأول', 3), gift('leila')],
};

const map = (shop: string, options: string[]): Record<string, string> => Object.fromEntries(options.map((o) => [o, `${shop}:${o}`]));
const shopMeta = (id: string, culture: string[], shop: NonNullable<ScenarioMeta['shop']>): ScenarioMeta => ({ id, kind: 'shop', band: 'A1', register: 'polite', pay: 'full', real: true, place: id, culture, shop });

export const RU_SCENARIO_META: ScenarioMeta[] = [
  shopMeta('mos_kofeinya', ['cc_kofe', 'cc_kartoy'], { shopId: 'kofeinya', itemSlot: 'coffee', extraSlots: ['coffeeFood'], qtySlot: 'qty', payStep: 'pay', itemMap: map('kofeinya', ['kapuchino', 'latte', 'amerikano', 'chai', 'syrniki', 'kruassan']) }),
  shopMeta('mos_bulochnaya', ['cc_khleb', 'cc_otchestvo'], { shopId: 'bulochnaya', itemSlot: 'bread', extraSlots: ['pirozhok', 'pryanik'], qtySlot: 'qty', payStep: 'pay', itemMap: { ...map('bulochnaya', ['baton', 'borodinsky', 'kapusta', 'vishnya']), pryanik: 'mos_pryanik' } }),
  shopMeta('mos_stolovaya', ['cc_stolovaya'], { shopId: 'stolovaya', itemSlot: 'soup', extraSlots: ['main', 'stolDrink'], payStep: 'pay', itemMap: map('stolovaya', ['borshch', 'sup', 'pelmeni', 'grechka', 'kompot']) }),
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
];
