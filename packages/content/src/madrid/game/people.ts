// Madrid's people in the game (Spanish step 2): the three friends (tú from the first word), what you can do with each character, and
// the game's view of every conversation (kind, register, what it sells and for which menu ids). The bar, the churrería and the taberna
// say tú. Spanish step 4: the hang-outs at three hearts and the places of Chapters 4-6. Spanish step 7: the party, the newcomer, the table.
import type { FriendDef, Interaction, ScenarioMeta } from '@lw/game';
import { L } from '../../tokyo/dsl';
import { townClothesMap } from '../../townshops';
import { ES_FAVOURS } from '../favours';

export const ES_FRIENDS: FriendDef[] = [
  {
    id: 'lucia',
    tier: 'A',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['napolitana', 'mercado:fresas'],
    likes: ['sweet', 'coffee'],
    dislikes: ['bar:solo'],
    facts: ['nursing', 'sunday_cook', 'from_sevilla'],
    factLines: {
      nursing: L('Estudio enfermería.', 'I study nursing.', 'أدرس التمريض.'),
      sunday_cook: L('Los domingos cocino para todo el piso.', 'On Sundays I cook for the whole flat.', 'أطبخ لكل سكان الشقة أيام الأحد.'),
      from_sevilla: L('Soy de Sevilla.', 'I’m from Seville.', 'أنا من إشبيلية.'),
    },
    perks: [{ id: 'lucia_napolitana', heart: 3, text: { en: 'Lucía brings you a napolitana', ar: 'لوسيا تُحضر لك «نابوليتانا»' }, fx: { t: 'once_item', itemId: 'panaderia:napolitana' } }],
  },
  {
    id: 'javi',
    tier: 'B',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['porras', 'bar:tortilla'],
    likes: ['meal'],
    dislikes: ['bar:zumo'],
    facts: ['studio', 'guitar', 'atleti'],
    factLines: {
      studio: L('Grabo discos en un estudio.', 'I record albums in a studio.', 'أسجّل الألبومات في استوديو.'),
      guitar: L('Toco la guitarra en el balcón.', 'I play the guitar on the balcony.', 'أعزف الغيتار على الشرفة.'),
      atleti: L('Soy del Atleti desde niño.', 'I’ve supported Atleti since I was a boy.', 'أشجّع أتلتيكو منذ صغري.'),
    },
    perks: [{ id: 'javi_porras', heart: 3, text: { en: 'Javi treats you to porras', ar: 'خافي يدعوك إلى «بوراس»' }, fx: { t: 'once_item', itemId: 'churreria:porras' } }],
  },
  {
    id: 'nadia',
    tier: 'A',
    register: 'casual',
    casualAt: 0,
    unlockChapter: 1,
    loves: ['chocolate', 'mercado:fresas'],
    likes: ['sweet', 'fruit'],
    dislikes: [],
    facts: ['translator', 'tangier', 'thursday'],
    factLines: {
      translator: L('Soy traductora.', 'I’m a translator.', 'أنا مترجمة.'),
      tangier: L('Mi familia es de Tánger.', 'My family is from Tangier.', 'عائلتي من طنجة.'),
      thursday: L('Cada jueves hay intercambio.', 'Every Thursday there is a language exchange.', 'كل خميس هناك لقاء لتبادل اللغة.'),
    },
    perks: [{ id: 'nadia_chocolate', heart: 3, text: { en: 'Nadia buys you a hot chocolate', ar: 'نادية تدعوك إلى شوكولاتة ساخنة' }, fx: { t: 'once_item', itemId: 'churreria:chocolate' } }],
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
export const ES_INTERACTIONS: Record<string, Interaction[]> = {
  lola: [scenario('lola_shop', 'mad_bar', 'Order breakfast', 'طلب الفطور')],
  carmen: [scenario('carmen_shop', 'mad_panaderia', 'Buy bread', 'شراء خبز')],
  rafa: [scenario('rafa_shop', 'mad_churreria', 'Order churros', 'طلب «تشوروس»'), shift('rafa', 'job_mad_churreria', 2)],
  marisa: [scenario('marisa_shop', 'mad_metro', 'Buy a ticket', 'شراء تذكرة')],
  andres: [scenario('andres_shop', 'mad_mercado', 'Buy fruit', 'شراء فاكهة')],
  lucia: [talk('lucia', 'mad_lucia'), scenario('lucia_meet', 'mad_lucia', 'Our first chat', 'حديثنا الأول'), gift('lucia'), hang('lucia', 'hang_lucia_tortilla')],
  javi: [
    talk('javi', 'mad_javi'),
    scenario('javi_meet', 'mad_javi', 'Our first chat', 'حديثنا الأول'),
    gift('javi'),
    hang('javi', 'hang_javi_partido'),
    story('javi_fiesta', 'mad_invitar', 'Invite to the party', 'دعوة إلى الحفلة', 7),
  ],
  nadia: [
    talk('nadia', 'mad_nadia'),
    scenario('nadia_meet', 'mad_nadia', 'Our first chat', 'حديثنا الأول'),
    gift('nadia'),
    hang('nadia', 'hang_nadia_retiro'),
    { ...story('nadia_fiesta', 'mad_fiesta', 'Enjoy the party', 'الاستمتاع بالحفلة', 7), gate: { k: 'party' }, lockNote: { en: 'After the invitation and the shopping', ar: 'بعد الدعوة والتسوّق' } },
  ],
  // Chapters 4-6 (places.ts)
  pilar: [scenario('pilar_shop', 'mad_farmacia', 'Get something for a cold', 'شيء لنزلة البرد')],
  manolo: [scenario('manolo_bar', 'mad_taberna', 'An evening at the taberna', 'أمسية في الحانة'), story('manolo_mesa', 'mad_reserva', 'Book a table', 'حجز طاولة', 8)],
  concha: [scenario('concha_desk', 'mad_padron', 'Get on the padrón', 'التسجيل في سجل السكان', 6)],
  // Spanish step 6 (newshops.ts)
  sofia: [scenario('sofia_shop', 'mad_ropa', 'Buy something to wear', 'شراء ملابس')],
  begona: [scenario('begona_desk', 'mad_correos', 'Send something home', 'إرسال شيء إلى البيت')],
  toni: [scenario('toni_cart', 'mad_helados', 'Get an ice cream', 'شراء مثلجات')],
  // Spanish step 7 (storytalks.ts): the newcomer of Chapter 8
  giulia: [scenario('giulia_way', 'mad_direccion', 'Show the way', 'وصف الطريق', 8)],
};

const map = (shop: string, options: string[]): Record<string, string> => Object.fromEntries(options.map((o) => [o, `${shop}:${o}`]));
const shopMeta = (id: string, register: ScenarioMeta['register'], culture: string[], shop: NonNullable<ScenarioMeta['shop']>): ScenarioMeta => ({ id, kind: 'shop', band: 'A1', register, pay: 'full', real: true, place: id, culture, shop });

export const ES_SCENARIO_META: ScenarioMeta[] = [
  shopMeta('mad_bar', 'casual', ['cc_que_te_pongo', 'cc_propina'], { shopId: 'bar', several: true, itemSlot: 'bar', extraSlots: ['barComida'], qtySlot: 'qty', payStep: 'pay', itemMap: map('bar', ['cafe', 'cortado', 'solo', 'zumo', 'tostada', 'tortilla']) }),
  shopMeta('mad_panaderia', 'polite', ['cc_barra'], { shopId: 'panaderia', several: true, itemSlot: 'pan', extraSlots: ['dulce'], qtySlot: 'qty', payStep: 'pay', itemMap: map('panaderia', ['barra', 'napolitana', 'cruasan', 'magdalenas']) }),
  shopMeta('mad_mercado', 'polite', ['cc_ultimo'], { shopId: 'mercado', several: true, itemSlot: 'fruta', extraSlots: ['aceite'], qtySlot: 'peso', payStep: 'pay', itemMap: { ...map('mercado', ['naranjas', 'tomates', 'fresas', 'platanos']), aceite: 'mad_aceite' } }),
  shopMeta('mad_churreria', 'casual', ['cc_churros'], { shopId: 'churreria', several: true, itemSlot: 'churros', extraSlots: ['churroBebida'], qtySlot: 'qty', payStep: 'pay', itemMap: map('churreria', ['churros', 'porras', 'chocolate', 'cafe']) }),
  shopMeta('mad_metro', 'polite', ['cc_metro'], { shopId: 'metro', itemSlot: 'billete', qtySlot: 'qty', payStep: 'pay', itemMap: map('metro', ['sencillo', 'diez']) }),
  { id: 'mad_lucia', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mad_piso', friendId: 'lucia', culture: ['cc_dos_besos'] },
  { id: 'mad_javi', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mad_plaza', friendId: 'javi', culture: ['cc_futbol'] },
  { id: 'mad_nadia', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mad_intercambio', friendId: 'nadia', culture: ['cc_tu_usted'] },
  // a friend's chat on any day and the hand-over of a present (social.ts): hearts, not euros
  ...(
    [
      ['lucia', 'mad_piso'],
      ['javi', 'mad_plaza'],
      ['nadia', 'mad_intercambio'],
    ] as const
  ).map(([id, place]): ScenarioMeta => ({ id: `smalltalk_${id}`, kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place, friendId: id })),
  { id: 'give_gift', kind: 'friend', band: 'A1', register: 'casual', pay: 'none' },
  // the hang-outs at three hearts (hangouts.ts): hearts, one every few days
  ...(
    [
      ['hang_lucia_tortilla', 'lucia', 'mad_piso'],
      ['hang_javi_partido', 'javi', 'mad_bar'],
      ['hang_nadia_retiro', 'nadia', 'mad_plaza'],
    ] as const
  ).map(([id, friendId, place]): ScenarioMeta => ({ id, kind: 'hangout', band: 'A1', register: 'casual', pay: 'none', real: true, heart: 3, place, friendId })),
  // Chapters 4-6 (places.ts): the farmacia and the taberna sell; the padrón costs nothing
  shopMeta('mad_farmacia', 'polite', ['cc_farmacia'], { shopId: 'farmacia', itemSlot: 'sintoma', payStep: 'pay', itemMap: map('farmacia', ['garganta', 'cabeza', 'tos', 'resfriado']) }),
  shopMeta('mad_taberna', 'casual', ['cc_tapas'], { shopId: 'taberna', several: true, itemSlot: 'taberna', extraSlots: ['racion'], qtySlot: 'qty', payStep: 'pay', itemMap: map('taberna', ['cana', 'mosto', 'refresco', 'bravas', 'croquetas']) }),
  // Spanish step 6 (newshops.ts): clothes to wear, something to send, an ice cream
  shopMeta('mad_ropa', 'casual', ['cc_ropa'], { shopId: 'ropa', itemSlot: 'clothes', payStep: 'pay', itemMap: townClothesMap('mad') }),
  shopMeta('mad_correos', 'polite', ['cc_correos'], { shopId: 'correos', itemSlot: 'post', extraSlots: ['postSpeed'], payStep: 'pay', itemMap: map('correos', ['parcel', 'postcard', 'letter', 'urgent']) }),
  shopMeta('mad_helados', 'casual', ['cc_helado'], { shopId: 'helados', itemSlot: 'helado', extraSlots: ['bolas'], payStep: 'pay', itemMap: map('helados', ['cone', 'tub', 'two']) }),
  { id: 'mad_padron', kind: 'story', band: 'A2', register: 'polite', pay: 'none', real: true, place: 'mad_padron', culture: ['cc_padron'] },
  // Spanish step 7 (storytalks.ts): the party, the newcomer, the table. Like the first meetings they earn no money of
  // their own: the chapter's reward is theirs
  { id: 'mad_invitar', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mad_plaza', friendId: 'javi', culture: ['cc_quedar'] },
  { id: 'mad_fiesta', kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: 'mad_plaza', friendId: 'nadia', culture: ['cc_verbena'] },
  { id: 'mad_direccion', kind: 'story', band: 'A2', register: 'casual', pay: 'none', real: true, place: 'mad_plaza_nueva', culture: ['cc_direcciones'] },
  { id: 'mad_reserva', kind: 'story', band: 'A2', register: 'casual', pay: 'none', real: true, place: 'mad_taberna', culture: ['cc_reserva'] },
  // the favours (favours.ts): hearts, and the friend pays the shopping back
  ...ES_FAVOURS.meta,
  // Rafa hires you (jobs.ts): a normal conversation with the boss that opens the churrería shift and pays once
  { id: 'jobintro_mad_churreria', kind: 'jobintro', band: 'A1', register: 'casual', pay: 'full', real: true, place: 'mad_churreria', culture: ['cc_tu_usted'] },
];
