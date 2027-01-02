// Three kinds of shops every European town of the game has (Madrid, Amsterdam, Berlin, Moscow): a clothes shop with a fitting room, a post
// office, and a stand in the street (ice cream; tulips in Amsterdam). The shape of each conversation is shared, as the friends' talk is
// (friendtalk.ts); each town brings its own lines, prices and shopkeepers (madrid/newshops.ts and its three sisters).
//   clothes  slots `clothes`, `size`, `clothesColour`, `fit`; a piece with several colours asks the size and the colour, a plain one the
//            size, a one-size one neither. From `fitting` to `suits` the app shows the piece on the avatar (TOWN_FITTING, convoHooks.ts)
//   post     slots `post`, `country`, `contents` (a parcel only), `postSpeed` (urgent, an extra on the bill)
//   stand    the town's own slots: what you take, which kind, and one more question
// A sentence that says two things at once (「un paquete a Egipto」, 「un cucurucho de chocolate」) skips the question it has answered.
// No line guesses the player's gender, and a piece of clothing is never named where its gender would change the words around it.
import type { ItemDef } from '@lw/game';
import type { Gloss, IntentDef, Known, Line, SayVariant, Scenario, SceneNode, Suggestion } from './types';
import { asRecord, node, say } from './tokyo/dsl';
import { CLOTHES_COLOURS, DENIM_COLOURS } from './tokyo/game/items';

/** how a town pays: the line that asks for the money, its chips, its intents (each town's common.ts) */
export interface TownTill {
  ask: SayVariant[];
  chips: Suggestion[];
  intents: (next: string) => IntentDef[];
}

/** the sale: the game charges on entering; short of money (or a piece you already have), `short` instead */
const sold = (says: SayVariant[]): SceneNode => node({ id: 'bye', end: true, emotion: 'happy', step: 'pay', econ: 'charge', onShort: 'short', say: says, intents: [] });

// ---------------------------------------------------------------------------------------------------------------
// every shop: what it asks about later, said before it asks
// ---------------------------------------------------------------------------------------------------------------

/** the options of a slot that can be said early */
export type Early = Extract<Known, { slot: string }>;

/**
 * 「Una tostada, por favor」 at a bar whose first question is the drink. It is kept (the later question has a line of its own for that) and counts for
 * its goal, and the shop goes on with its question: `reply`, 「¡Marchando! ¿Y para beber?」. After that 「nothing else」 (`enough`) leads on to `next`.
 * Together with the answer itself (「un café y una tostada」) it is that intent's `alsoSlots`. A question about the thing (`questions`) is no order.
 */
export const saidEarly = (what: Early, c: { reply: Line; step?: string; questions: string[]; enough: string[]; next: string }): IntentDef[] => [
  { id: `${what.slot}_early`, slot: what.slot, slotOptions: what.in, slotRequired: true, none: c.questions, stay: true, reply: c.reply, ...(c.step ? { step: c.step } : {}), request: true, boost: -30 },
  { id: `${what.slot}_only`, when: what, any: c.enough, next: c.next },
];

// ---------------------------------------------------------------------------------------------------------------
// the pub
// ---------------------------------------------------------------------------------------------------------------

export interface PubLines {
  /** the slots of the drinks and of what goes with them */
  drinks: string;
  snacks: string;
  /** the option for grown-ups only, and what a younger player is offered in its place */
  beer: string;
  instead: string;
  /** 「Beer is for adults only. Would you like a sparkling water?」; a no to that; 「All right. What would you like, then?」 */
  noBeer: Line;
  no: string[];
  thenWhat: Line;
  /** 「another one」, 「the same again」; and what this pub does not have: that is no other one */
  again: string[];
  notHere: string[];
  /** another round comes, and the line asks again */
  onTheHouse: Line;
}

/** on while something has been offered in place of the beer */
export const INSTEAD = 'instead_offered';

const turnedDown = (p: PubLines): IntentDef => ({ id: 'beer_minor', when: { flag: 'minor' }, slot: p.drinks, slotOptions: [p.beer], slotRequired: true, forget: true, flag: INSTEAD, stay: true, boost: 20, reply: p.noBeer });

/** a beer for a minor, at the bar: turned down kindly, with something else offered. A yes to that is the order */
export const noBeer = (p: PubLines, order: { next: string; step: string }): IntentDef[] => [
  turnedDown(p),
  { id: 'instead', when: { flag: INSTEAD }, plainYes: true, gives: { [p.drinks]: p.instead }, unflag: INSTEAD, ...order, request: true, boost: 10 },
  { id: 'not_instead', when: { flag: INSTEAD }, any: p.no, unflag: INSTEAD, stay: true, reply: p.thenWhat },
];

/** the last 「anything else?」, when the glasses are empty: another round is on the house, so the bill stays what was agreed on */
export const anotherRound = (p: PubLines): IntentDef[] => {
  const comes = { stay: true, reply: p.onTheHouse, request: true } as const;
  return [
    { id: 'another_drink', slot: p.drinks, slotRequired: true, forget: true, ...comes },
    { id: 'another_snack', slot: p.snacks, slotRequired: true, forget: true, ...comes },
    { id: 'another', any: p.again, none: p.notHere, ...comes },
    turnedDown(p),
    { id: 'another_instead', when: { flag: INSTEAD }, plainYes: true, unflag: INSTEAD, boost: 10, ...comes },
  ];
};

// ---------------------------------------------------------------------------------------------------------------
// the clothes shop
// ---------------------------------------------------------------------------------------------------------------

/** Tokyo's six colours and orange (King's Day needs it): the options of every town's `clothesColour` slot and what the avatar wears */
export const TOWN_COLOURS: Readonly<Record<string, string>> = { ...CLOTHES_COLOURS, orange: '#f07f23' };

/** the nodes at which the piece is on the avatar, and the slot of the colour named for it (the app's fitting room) */
export const TOWN_FITTING = { nodes: ['fitting', 'smaller', 'bigger', 'suits'], colourSlot: 'clothesColour' } as const;

/** the options of a town's `clothes` slot: with a choice of colour, in one colour, in one size */
export const PIECES_IN_COLOURS = ['tee', 'jumper', 'trainers'];
export const PIECES_PLAIN = ['jeans', 'coat'];
export const PIECES_ONE_SIZE = ['cap', 'scarf'];
export const TOWN_PIECES = [...PIECES_IN_COLOURS, ...PIECES_PLAIN, ...PIECES_ONE_SIZE];

type Patch = Extract<ItemDef['fx'][number], { t: 'avatar' }>['patch'];
const PALETTE = Object.values(TOWN_COLOURS);
const LOOK: Record<string, { patch: Patch; tags: string[] }> = {
  tee: { patch: { top: TOWN_COLOURS.white!, pick: 'top', colours: PALETTE }, tags: ['top'] },
  jumper: { patch: { top: TOWN_COLOURS.blue!, pick: 'top', colours: PALETTE, lightenAccent: true }, tags: ['top'] },
  trainers: { patch: { shoes: TOWN_COLOURS.white!, pick: 'shoes', colours: PALETTE }, tags: ['shoes'] },
  jeans: { patch: { bottom: DENIM_COLOURS.denim!, pick: 'bottom', colours: Object.values(DENIM_COLOURS) }, tags: ['bottom'] },
  coat: { patch: { top: '#8a5f3f', accessories: ['coat'] }, tags: ['top', 'winter'] },
  cap: { patch: { accessory: 'cap' }, tags: ['head'] },
  scarf: { patch: { accessory: 'scarf' }, tags: ['winter'] },
};

/** a town's clothes as owned things: `<prefix>_<option>`, worn at once and kept in the Wardrobe */
export const townClothes = (prefix: string, shop: string, pieces: Record<string, { name: [string, string, string]; price: number }>): ItemDef[] =>
  TOWN_PIECES.map((id) => {
    const p = pieces[id];
    if (!p) throw new Error(`${prefix}: the clothes shop has no ${id}`);
    return {
      id: `${prefix}_${id}`,
      name: { ja: p.name[0], en: p.name[1], ar: p.name[2] },
      price: p.price,
      cat: 'clothing' as const,
      shop,
      gate: { ch: 1 },
      fx: [{ t: 'avatar' as const, patch: LOOK[id]!.patch }],
      tags: ['clothing', ...LOOK[id]!.tags],
      once: true as const,
    };
  });

/** slot option -> item id, for the scenario's meta */
export const townClothesMap = (prefix: string): Record<string, string> => Object.fromEntries(TOWN_PIECES.map((id) => [id, `${prefix}_${id}`]));

export interface ClothesLines {
  id: string;
  locationId: string;
  characterId: string;
  setup: Gloss;
  till: TownTill;
  hello: Line;
  helloChips: Suggestion[];
  lookingKeys: string[];
  looking: Line;
  /** 「What clothes are there?」, and the plain yes to 「Anything special?」 */
  haveKeys: string[];
  shelves: Line;
  shelfChips: Suggestion[];
  /** the model line that names a piece */
  pick: Line;
  size: Line;
  sizeChips: Suggestion[];
  sizeIdeal: Line;
  noIdeaKeys: string[];
  noIdea: Line;
  oneSize: Line;
  oneSizeChips: Suggestion[];
  likeKeys: string[];
  colour: Line;
  colourChips: Suggestion[];
  colourIdeal: Line;
  /** 「I don't know」 (`noIdeaKeys`) at the colours: a suggestion, and which of two it shall be */
  noColour: Line;
  /** 「What colours are there?」: before the size is known, and of a piece there is in one colour only */
  coloursKeys: string[];
  manyColours: Line;
  oneColour: Line;
  /** with {price} */
  offer: Line;
  offerPlain: Line;
  offerChips: Suggestion[];
  tryKeys: string[];
  tryIdeal: Line;
  dearKeys: string[];
  dear: Line;
  fitting: Line;
  fitChips: Suggestion[];
  fitIdeal: Line;
  /** 「It doesn't fit」 without saying how */
  notFitKeys: string[];
  notFit: Line;
  smaller: Line;
  bigger: Line;
  betterChips: Suggestion[];
  /** the plain yes to 「Better like this?」 */
  betterKeys: string[];
  suits: Line;
  suitsChips: Suggestion[];
  /** 「I'll take it」, said at any time; `buyKeys` adds the plain yes that answers the compliment */
  takeKeys: string[];
  buyKeys: string[];
  buyIdeal: Line;
  done: Line;
  owned: Line;
  short: Line;
  shortChips: Suggestion[];
  cheaperKeys: string[];
  laterKeys: string[];
  /** a plain no, and 「That's all」 */
  noKeys: string[];
  doneKeys: string[];
  leave: Line;
}

export function buildClothesShop(c: ClothesLines): Scenario {
  const later: IntentDef = { id: 'later', any: c.laterKeys, next: 'leave' };
  const looking: IntentDef = { id: 'just_looking', any: c.lookingKeys, stay: true, reply: c.looking };
  /** naming a piece: what is asked next depends on it (a size and a colour, a size, nothing) */
  const pick = (): IntentDef[] =>
    (
      [
        ['pick_colourful', PIECES_IN_COLOURS, 'size'],
        ['pick_plain', PIECES_PLAIN, 'size_plain'],
        ['pick_one_size', PIECES_ONE_SIZE, 'one_size'],
      ] as const
    ).map(([id, options, next]) => ({ id, slot: 'clothes', slotOptions: [...options], slotRequired: true, next, step: 'look', request: true, ideal: c.pick }));
  const sizeNode = (id: string, next: string): SceneNode =>
    node({
      id,
      say: [say(c.size)],
      suggestions: c.sizeChips,
      intents: [
        { id: 'size', slot: 'size', slotRequired: true, next, step: 'size', request: true, ideal: c.sizeIdeal },
        { id: 'no_idea', any: c.noIdeaKeys, stay: true, reply: c.noIdea },
        { id: 'which_colours', when: colourful, any: c.coloursKeys, stay: true, reply: c.manyColours },
        ...oneColour,
        later,
      ],
    });
  const fits = (next: string): IntentDef => ({ id: 'fits', slot: 'fit', slotOptions: ['just'], slotRequired: true, none: c.notFitKeys, next, step: 'fit', ideal: c.fitIdeal });
  // (boosted over `other_size` below: 「it is too big on me」 has the big size's word in it, and 「the big one, please」 says more of it)
  const sizes: IntentDef[] = [
    { id: 'too_big', slot: 'fit', slotOptions: ['big'], slotRequired: true, next: 'smaller', step: 'fit', boost: 6 },
    { id: 'too_small', slot: 'fit', slotOptions: ['small'], slotRequired: true, next: 'bigger', step: 'fit', boost: 6 },
  ];
  /** another size: a yes is enough, and 「still too big」 brings the next one */
  const better = (id: string, line: Line): SceneNode =>
    node({
      id,
      say: [say(line)],
      suggestions: c.betterChips,
      intents: [fits('suits'), ...sizes, { id: 'better', any: c.betterKeys, none: c.notFitKeys, next: 'suits', step: 'fit' }, ...others, later],
    });
  const buy = (): IntentDef => ({ id: 'buy', any: c.buyKeys, next: 'pay', request: true, ideal: c.buyIdeal });
  const colourful: Known = { slot: 'clothes', in: [...PIECES_IN_COLOURS] };
  const inOneColour: Known = { slot: 'clothes', in: [...PIECES_PLAIN, ...PIECES_ONE_SIZE] };
  /** a coat there is in one colour only, whichever is asked for */
  const oneColour: IntentDef[] = [
    { id: 'this_colour', when: inOneColour, slot: 'clothesColour', slotRequired: true, none: c.noIdeaKeys, forget: true, boost: -20, stay: true, reply: c.oneColour },
    { id: 'this_colour_only', when: inOneColour, any: c.coloursKeys, stay: true, reply: c.oneColour },
  ];
  /** 「Do you have it in red? In L?」, with one in hand */
  const others: IntentDef[] = [
    // (boosted: 「Maat L, graag.」 has a word of yes in it)
    { id: 'other_colour', when: colourful, slot: 'clothesColour', slotRequired: true, none: c.noIdeaKeys, next: 'offer', boost: 5 },
    { id: 'which_colours', when: colourful, any: c.coloursKeys, next: 'colour' },
    ...oneColour,
    { id: 'other_size', when: { slot: 'clothes', in: [...PIECES_IN_COLOURS, ...PIECES_PLAIN] }, slot: 'size', slotRequired: true, next: 'offer', boost: 5 },
  ];
  return {
    id: c.id,
    locationId: c.locationId,
    characterId: c.characterId,
    level: 'A1',
    title: { en: 'Something to wear', ar: 'شيء للّبس' },
    setup: c.setup,
    minutes: 4,
    steps: [
      { id: 'look', text: { en: 'Say what you are looking for', ar: 'القطعة المطلوبة' } },
      { id: 'size', text: { en: 'Choose a size', ar: 'اختيار المقاس' } },
      { id: 'try', text: { en: 'Ask to try it on', ar: 'طلب القياس' } },
      { id: 'fit', text: { en: 'Say how it fits', ar: 'وصف المقاس بعد القياس' } },
      { id: 'pay', text: { en: 'Pay', ar: 'الدفع' } },
    ],
    start: 'start',
    nodes: asRecord([
      node({ id: 'start', emotion: 'happy', say: [say(c.hello)], suggestions: c.helloChips, intents: [...pick(), { id: 'ask_have', any: c.haveKeys, next: 'shelves' }, looking, later] }),
      node({ id: 'shelves', say: [say(c.shelves)], suggestions: c.shelfChips, intents: [...pick(), looking, later] }),
      sizeNode('size', 'colour'),
      sizeNode('size_plain', 'offer'),
      // one size fits all: the step is done by looking at it
      node({
        id: 'one_size',
        step: 'size',
        say: [say(c.oneSize)],
        suggestions: c.oneSizeChips,
        intents: [{ id: 'like', any: c.likeKeys, next: 'offer' }, ...oneColour, later],
      }),
      node({
        id: 'colour',
        say: [say(c.colour)],
        suggestions: c.colourChips,
        intents: [
          { id: 'colour', slot: 'clothesColour', slotRequired: true, next: 'offer', request: true, ideal: c.colourIdeal },
          // boosted: German's 「ich weiß nicht」 has a colour in it
          { id: 'no_colour', any: c.noIdeaKeys, stay: true, boost: 10, reply: c.noColour },
          { id: 'which_colours', any: c.coloursKeys, stay: true, reply: c.colour },
          later,
        ],
      }),
      node({
        id: 'offer',
        emotion: 'happy',
        say: [say(c.offer, { flag: 'priced' }), say(c.offerPlain)],
        suggestions: c.offerChips,
        intents: [
          { id: 'ask_try', any: c.tryKeys, next: 'fitting', step: 'try', request: true, ideal: c.tryIdeal },
          { id: 'too_dear', any: c.dearKeys, stay: true, reply: c.dear },
          // who knows the size buys without trying, and a plain no to the fitting room is no goodbye
          { ...buy(), any: c.takeKeys },
          { ...buy(), id: 'buy_untried', any: [...c.noKeys, ...c.doneKeys], none: c.laterKeys.filter((k) => !c.noKeys.includes(k) && !c.doneKeys.some((d) => d.includes(k))), boost: 1 },
          ...sizes,
          ...others,
          { id: 'unsure', any: c.noIdeaKeys, stay: true, boost: 10, reply: c.looking },
          later,
        ],
      }),
      // the fitting room: from here to the compliment the app shows the piece on the avatar
      node({
        id: 'fitting',
        emotion: 'happy',
        say: [say(c.fitting)],
        suggestions: c.fitChips,
        intents: [
          fits('suits'),
          ...sizes,
          { id: 'not_fit', any: c.notFitKeys, stay: true, boost: 10, reply: c.notFit },
          ...others,
          later,
        ],
      }),
      better('smaller', c.smaller),
      better('bigger', c.bigger),
      node({
        id: 'suits',
        emotion: 'excited',
        say: [say(c.suits)],
        suggestions: c.suitsChips,
        intents: [
          buy(),
          { id: 'buy_yes', plainYes: true, next: 'pay', request: true },
          { ...buy(), id: 'buy_done', any: c.doneKeys, boost: 1 },
          // 「It fits perfectly.」
          { id: 'buy_fits', slot: 'fit', slotOptions: ['just'], slotRequired: true, none: c.notFitKeys, next: 'pay', request: true },
          ...sizes,
          ...others,
          later,
        ],
      }),
      node({ id: 'pay', say: c.till.ask, suggestions: c.till.chips, intents: [...c.till.intents('bye'), later] }),
      sold([say(c.done)]),
      // too little money, or a piece that already hangs at home: a way back to the shelves
      node({
        id: 'short',
        say: [say(c.owned, { flag: 'owned_already' }), say(c.short)],
        suggestions: c.shortChips,
        intents: [{ id: 'cheaper', any: c.cheaperKeys, next: 'shelves' }, later],
      }),
      node({ id: 'leave', end: true, emotion: 'happy', say: [say(c.leave)], intents: [] }),
    ]),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// the post office
// ---------------------------------------------------------------------------------------------------------------

export interface PostLines {
  id: string;
  locationId: string;
  characterId: string;
  setup: Gloss;
  till: TownTill;
  hello: Line;
  helloChips: Suggestion[];
  sendIdeal: Line;
  where: Line;
  whereChips: Suggestion[];
  whereIdeal: Line;
  /** the countries' own words, to hear 「a parcel to Egypt」 in one go */
  countryKeys: string[];
  /** the scales and the customs question: a parcel only */
  inside: Line;
  insideChips: Suggestion[];
  insideIdeal: Line;
  how: Line;
  howChips: Suggestion[];
  normalKeys: string[];
  normalIdeal: Line;
  howLongKeys: string[];
  howLong: Line;
  doneUrgent: Line;
  done: Line;
  short: Line;
}

export function buildPostOffice(c: PostLines): Scenario {
  const where = (id: string, next: string): SceneNode =>
    node({
      id,
      say: [say(c.where)],
      suggestions: c.whereChips,
      intents: [{ id: 'country', slot: 'country', capture: 'destination', slotRequired: true, next, step: 'where', ideal: c.whereIdeal }],
    });
  /** what is sent, and from the same sentence the country when it is one of the list */
  const send = (id: string, options: string[], ask: string, known: string): IntentDef[] => {
    const it: IntentDef = { id, slot: 'post', slotOptions: options, slotRequired: true, next: ask, step: 'what', request: true, ideal: c.sendIdeal };
    return [it, { ...it, id: `${id}_to`, all: [c.countryKeys], alsoSlots: ['country'], next: known }];
  };
  return {
    id: c.id,
    locationId: c.locationId,
    characterId: c.characterId,
    level: 'A1',
    title: { en: 'Send something home', ar: 'إرسال شيء إلى البيت' },
    setup: c.setup,
    minutes: 3,
    steps: [
      { id: 'what', text: { en: 'Say what you want to send', ar: 'الشيء المطلوب إرساله' } },
      { id: 'where', text: { en: 'Say which country it goes to', ar: 'البلد المرسَل إليه' } },
      { id: 'how', text: { en: 'Choose standard or express', ar: 'إرسال عادي أو مستعجل' } },
      { id: 'pay', text: { en: 'Pay', ar: 'الدفع' } },
    ],
    start: 'start',
    nodes: asRecord([
      node({
        id: 'start',
        emotion: 'neutral',
        say: [say(c.hello)],
        suggestions: c.helloChips,
        intents: [...send('send_parcel', ['parcel'], 'where', 'inside'), ...send('send_card', ['postcard', 'letter'], 'where_card', 'how')],
      }),
      where('where', 'inside'),
      where('where_card', 'how'),
      node({
        id: 'inside',
        step: 'where',
        say: [say(c.inside)],
        suggestions: c.insideChips,
        intents: [{ id: 'contents', slot: 'contents', slotRequired: true, next: 'how', ideal: c.insideIdeal }],
      }),
      node({
        id: 'how',
        step: 'where',
        say: [say(c.how)],
        suggestions: c.howChips,
        intents: [
          { id: 'how_long', any: c.howLongKeys, stay: true, boost: 4, reply: c.howLong },
          // 「No es urgente」 has 「urgente」 in it: the standard way's own words come first
          { id: 'urgent', slot: 'postSpeed', slotRequired: true, none: c.normalKeys, next: 'pay', step: 'how', request: true },
          { id: 'normal', any: c.normalKeys, next: 'pay', step: 'how', request: true, ideal: c.normalIdeal },
        ],
      }),
      node({ id: 'pay', say: c.till.ask, suggestions: c.till.chips, intents: c.till.intents('bye') }),
      sold([say(c.doneUrgent, { slot: 'postSpeed', in: ['urgent'] }), say(c.done)]),
      node({ id: 'short', end: true, say: [say(c.short)], intents: [] }),
    ]),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// the stand in the street
// ---------------------------------------------------------------------------------------------------------------

export interface StandLines {
  id: string;
  locationId: string;
  characterId: string;
  title: Gloss;
  setup: Gloss;
  /** what the second question is about (a flavour, a colour), as a goal step */
  kindStep: Gloss;
  till: TownTill;
  /** the slot of what you take (a cone, a bunch) and the slot of its kind (chocolate, red) */
  itemSlot: string;
  kindSlot: string;
  hello: Line;
  helloChips: Suggestion[];
  orderIdeal: Line;
  /** 「What flavours are there?」 */
  kindsKeys: string[];
  kinds: Line;
  /** the same, asked once the cone is ordered */
  kindsHere: Line;
  /** 「An ice cream, please」: asked for, but not which way */
  vagueKeys: string[];
  vague: Line;
  kind: Line;
  kindChips: Suggestion[];
  kindIdeal: Line;
  /** the kinds' own words, to hear 「a cone with chocolate」 in one go */
  kindKeys: string[];
  /** one more question before the till (one scoop or two, a present or not): its intents lead to `pay` or, with `wrap`, to `wrap` */
  more: Line;
  moreChips: Suggestion[];
  moreIntents: IntentDef[];
  /** the till after a present was wrapped */
  wrap?: SayVariant[];
  done: Line;
  short: Line;
}

export function buildStand(c: StandLines): Scenario {
  const order: IntentDef = { id: 'order', slot: c.itemSlot, slotRequired: true, next: 'kind', step: 'order', request: true, ideal: c.orderIdeal };
  const items = c.helloChips.slice(0, 2);
  const orders: IntentDef[] = [
    order,
    { ...order, id: 'order_kind', all: [c.kindKeys], alsoSlots: [c.kindSlot], next: 'more' },
    // the kind said first (「Chocolate!」, after hearing the flavours) is kept, and only the item is asked
    { id: 'kind_first', slot: c.kindSlot, slotRequired: true, next: 'which' },
  ];
  const vague: IntentDef = { id: 'order_vague', any: c.vagueKeys, stay: true, reply: c.vague };
  return {
    id: c.id,
    locationId: c.locationId,
    characterId: c.characterId,
    level: 'A1',
    title: c.title,
    setup: c.setup,
    minutes: 2,
    steps: [
      { id: 'order', text: { en: 'Order', ar: 'الطلب' } },
      { id: 'kind', text: c.kindStep },
      { id: 'pay', text: { en: 'Pay', ar: 'الدفع' } },
    ],
    start: 'start',
    nodes: asRecord([
      node({
        id: 'start',
        emotion: 'happy',
        say: [say(c.hello)],
        suggestions: c.helloChips,
        intents: [...orders, { id: 'ask_kinds', any: c.kindsKeys, next: 'kinds', boost: 6 }, vague],
      }),
      node({
        id: 'kinds',
        say: [say(c.kinds)],
        suggestions: [...items, c.kindChips[0]!],
        intents: [...orders, { id: 'ask_kinds', any: c.kindsKeys, stay: true, boost: 6, reply: c.kinds }, vague],
      }),
      node({ id: 'which', emotion: 'happy', say: [say(c.vague)], suggestions: items, intents: [{ ...order, next: 'more' }] }),
      node({
        id: 'kind',
        say: [say(c.kind)],
        suggestions: c.kindChips,
        intents: [
          { id: 'kind', slot: c.kindSlot, slotRequired: true, next: 'more', request: true, ideal: c.kindIdeal },
          { id: 'ask_kinds', any: c.kindsKeys, stay: true, boost: 6, reply: c.kindsHere },
        ],
      }),
      node({ id: 'more', step: 'kind', emotion: 'happy', say: [say(c.more)], suggestions: c.moreChips, intents: c.moreIntents }),
      node({ id: 'pay', say: c.till.ask, suggestions: c.till.chips, intents: c.till.intents('bye') }),
      ...(c.wrap ? [node({ id: 'wrap', emotion: 'happy', say: c.wrap, suggestions: c.till.chips, intents: c.till.intents('bye') })] : []),
      sold([say(c.done)]),
      node({ id: 'short', end: true, say: [say(c.short)], intents: [] }),
    ]),
  };
}
