// What a friend needs from a shop: the conversations of the daily favours in every European town of the game (packages/game/src/favours.ts has the
// rules). Two short ones, with the shop's own in between:
//   asks    the friend says why and what (「¿Me traes una barra?」). A yes is a promise; then: does the player know where the shop is? A no gets the way.
//   takes   the thing is handed over, the friend asks what it cost, and the player says the price in words, or makes it a present
// A town brings its shops, its goods and its friends (madrid/favours.ts and its three sisters). Every friend × thing with a request is one favour, so a
// handful of goods is two weeks of errands. The goods are the ones a shop offers as a reply option at once: nobody has to type to do a favour. The
// price is the menu's (the town's pack test compares them): the card shows it in digits, and the player says it in words.
import type { FavourDef, FavoursDef, ScenarioMeta } from '@lw/game';
import type { Gloss, IntentDef, Line, Scenario, SceneNode, Suggestion } from './types';
import { asRecord, node, say } from './tokyo/dsl';

/** A shop, as the friend talks about it. */
export interface FavourShop {
  /** 「¿Sabes dónde está la panadería?」 */
  know: Line;
  /** 「Está entre el bar y la churrería. ¿Vale?」 */
  where: Line;
}

export interface FavourGood {
  /** key of the town's `shops` */
  shop: string;
  /** MenuItem id, and its price on the menu (minor units) */
  item: string;
  price: number;
  /** what it is, in titles and goals: 「a loaf of bread」 */
  the: Gloss;
  /** the words that name it: naming it is a yes */
  keys: string[];
  promise: Suggestion;
  give: Suggestion;
  /** the friend is glad, and asks what it cost */
  glad: Line;
  right: Suggestion;
  /** the same price in words that are no numbers: 「dos euros y medio」, 「sechseinhalb」 */
  also?: string[];
  wrong: Suggestion;
  /** the friend has read the receipt: after a wrong price, or 「I forgot」 */
  ticket: Line;
  /** something to be sent, not brought back: the friend asks whether it is on its way */
  sent?: Line;
}

export interface FavourFriend {
  id: string;
  locationId: string;
  name: Gloss;
  agreed: Line;
  later: Line;
  /** 「Do you have it?」 */
  have: Line;
  notYet: Line;
  /** the money, with a little on top */
  paid: Line;
  /** the player wanted nothing for it */
  treat: Line;
  /** key of the town's `goods` → why and what */
  asks: Record<string, Line>;
}

export interface FavourTown {
  /** the scenario ids begin with it: `mad` */
  prefix: string;
  yes: string[];
  no: string[];
  /** a yes with a no in it: 「why not?」, 「no problem」 */
  noButYes: string[];
  shops: Record<string, FavourShop>;
  goods: Record<string, FavourGood>;
  friends: FavourFriend[];
  /** a yes to the favour in other words (「I’ll bring it」); a no in other words (「I’m busy」) */
  doKeys: string[];
  busyKeys: string[];
  busy: Suggestion;
  /** 「I know」; 「where?」; 「thanks」 and 「again, please」 to the way */
  knowKeys: string[];
  know: Suggestion;
  whereKeys: string[];
  where: Suggestion;
  thanksKeys: string[];
  thanks: Suggestion;
  again: Suggestion;
  /** 「here you are」; 「not yet」 */
  hereKeys: string[];
  here: Suggestion;
  notYet: Suggestion;
  /** 「nothing, it’s a present」; 「I don’t remember」 */
  nothingKeys: string[];
  nothing: Suggestion;
  forgotKeys: string[];
  /** the word for yes and the words for handing over, as the task names them */
  say: { yes: string; here: string };
  /** the key of the town's main unit (「euro」): a price under one of it may be said as its cents alone, but not as so many euros */
  unit: string;
  /** a price in digits, as the task shows it */
  digits: (minor: number) => { en: string; ar: string };
  /** minor units a friend adds to the price */
  tip: number;
}

export interface Favours {
  scenarios: Scenario[];
  meta: ScenarioMeta[];
  def: FavoursDef;
}

/** the town's minor units in one of its main unit (cents in a euro, kopecks in a ruble) */
const PER_MAJOR = 100;

export function buildFavours(town: FavourTown): Favours {
  const out: Favours = { scenarios: [], meta: [], def: { ask: {}, list: [], fromChapter: 2, tip: town.tip } };
  for (const who of town.friends) {
    out.def.ask[who.id] = { en: `See what ${who.name.en} needs today`, ar: `معرفة ما ${who.name.ar} بحاجة إليه اليوم` };
    Object.entries(who.asks).forEach(([key, ask], i) => {
      const good = town.goods[key]!;
      const asks = `${town.prefix}_favor_${who.id}_${key}`;
      const takes = `${asks}_2`;
      const def: FavourDef = { id: `${who.id}_${key}`, friend: who.id, item: good.item, asks, takes, ...goals(town, who, good) };
      out.def.list.push(def);
      out.scenarios.push(asking(town, who, good, ask, asks), taking(town, who, good, takes, i));
      for (const id of [asks, takes]) out.meta.push({ id, kind: 'talk', band: 'A1', register: 'casual', pay: 'none', real: true, place: who.locationId, friendId: who.id });
    });
  }
  return out;
}

/** what the goal card says: the shopping, then the way back with the price in digits */
function goals(town: FavourTown, who: FavourFriend, good: FavourGood): Pick<FavourDef, 'buy' | 'bring'> {
  const price = town.digits(good.price);
  const { en, ar } = who.name;
  return good.sent
    ? {
        buy: { en: `Send ${good.the.en} for ${en}`, ar: `إرسال ${good.the.ar} من أجل ${ar}` },
        bring: { en: `Tell ${en} it is on its way: ${good.the.en}, ${price.en}`, ar: `إخبار ${ar} بأن الإرسال تمّ: ${good.the.ar}، ${price.ar}` },
      }
    : {
        buy: { en: `Buy ${good.the.en} for ${en}`, ar: `شراء ${good.the.ar} من أجل ${ar}` },
        bring: { en: `Take it to ${en}: ${good.the.en}, ${price.en}`, ar: `تسليم الغرض إلى ${ar}: ${good.the.ar}، ${price.ar}` },
      };
}

const base = (who: FavourFriend, id: string): Pick<Scenario, 'id' | 'locationId' | 'characterId' | 'level' | 'minutes' | 'start'> => ({
  id,
  locationId: who.locationId,
  characterId: who.id,
  level: 'A1',
  minutes: 1,
  start: 'start',
});

const noButYes = (town: FavourTown, yes: IntentDef): IntentDef => ({ id: `${yes.id}_no_problem`, any: town.noButYes, next: yes.next, step: yes.step, boost: 10 });

function asking(town: FavourTown, who: FavourFriend, good: FavourGood, ask: Line, id: string): Scenario {
  const shop = town.shops[good.shop]!;
  const nos = [...town.no, ...town.busyKeys];
  const promise: IntentDef = { id: 'promise', any: [...town.yes, ...good.keys, ...town.doKeys], none: nos, next: 'way', step: 'promise', ideal: line(good.promise) };
  const know: IntentDef = { id: 'know', any: [...town.yes, ...town.knowKeys], none: town.no, next: 'agreed', step: 'way', ideal: line(town.know) };
  const gotIt: IntentDef = { id: 'got_it', any: [...town.yes, ...town.thanksKeys], none: town.no, next: 'agreed', step: 'way', ideal: line(town.thanks) };
  const nodes: SceneNode[] = [
    node({
      id: 'start',
      say: [say(ask)],
      suggestions: [good.promise, town.busy],
      // 「where is that?」 is a yes already
      intents: [promise, noButYes(town, promise), { id: 'busy', any: nos, next: 'later' }, { id: 'ask_way', any: town.whereKeys, next: 'where', step: 'promise', boost: 8 }],
    }),
    node({
      id: 'way',
      emotion: 'happy',
      say: [say(shop.know)],
      suggestions: [town.know, town.where],
      intents: [know, noButYes(town, know), { id: 'ask_way', any: [...town.no, ...town.whereKeys], next: 'where' }],
    }),
    node({
      id: 'where',
      say: [say(shop.where)],
      suggestions: [town.thanks, town.again],
      intents: [gotIt, noButYes(town, gotIt), { id: 'again', any: [...town.no, ...town.whereKeys], stay: true, reply: shop.where }],
    }),
    node({ id: 'agreed', emotion: 'happy', say: [say(who.agreed)], intents: [], end: true }),
    node({ id: 'later', say: [say(who.later)], intents: [], end: true }),
  ];
  return {
    ...base(who, id),
    title: { en: `A favour for ${who.name.en}`, ar: `خدمة من أجل ${who.name.ar}` },
    setup: {
      en: `${who.name.en} needs something from a shop. Find out what it is, and say yes (${town.say.yes}). Ask the way if you need it.`,
      ar: `${who.name.ar} بحاجة إلى شيء من أحد المتاجر. المهمة: معرفة ما هو، ثم الموافقة (${town.say.yes})، مع السؤال عن الطريق عند الحاجة.`,
    },
    steps: [
      { id: 'promise', text: { en: 'Say yes to the favour', ar: 'الموافقة على الخدمة' } },
      { id: 'way', text: { en: 'Know the way to the shop', ar: 'معرفة الطريق إلى المتجر' } },
    ],
    nodes: asRecord(nodes),
  };
}

function taking(town: FavourTown, who: FavourFriend, good: FavourGood, id: string, n: number): Scenario {
  const price = town.digits(good.price);
  const right: IntentDef = { id: 'price', amount: good.price / PER_MAJOR, none: town.nothingKeys, next: 'paid', step: 'settle', ideal: line(good.right) };
  const hand: IntentDef = { id: 'hand', any: [...town.yes, ...good.keys, ...town.hereKeys], none: town.no, next: 'pay', step: 'hand', ideal: line(good.give) };
  const nodes: SceneNode[] = [
    node({
      id: 'start',
      say: [say(good.sent ?? who.have)],
      suggestions: good.sent ? [good.give, town.notYet] : [good.give, town.here, town.notYet],
      intents: [hand, { id: 'not_yet', any: town.no, next: 'not_yet' }],
    }),
    node({
      id: 'pay',
      emotion: 'happy',
      say: [say(good.glad)],
      // the right price is not always the first
      suggestions: [...(n % 2 ? [good.wrong, good.right] : [good.right, good.wrong]), town.nothing],
      intents: [
        right,
        // 「ninety-five」 for ninety-five cents will do; 「ninety-five euros」 will not
        ...(good.also ? [{ ...right, id: 'price_also', amount: undefined, any: good.also, boost: 5 }] : []),
        ...(good.price < PER_MAJOR ? [{ ...right, id: 'price_cents', amount: good.price, none: [...town.nothingKeys, town.unit] }] : []),
        { id: 'wrong', amount: 'other', none: town.nothingKeys, stay: true, reply: good.ticket },
        { id: 'treat', any: town.nothingKeys, next: 'treat', step: 'settle', boost: 10 },
        { id: 'forgot', any: town.forgotKeys, stay: true, reply: good.ticket },
      ],
    }),
    node({ id: 'paid', emotion: 'happy', say: [say(who.paid)], intents: [], end: true }),
    node({ id: 'treat', emotion: 'happy', say: [say(who.treat)], intents: [], end: true }),
    node({ id: 'not_yet', say: [say(who.notYet)], intents: [], end: true }),
  ];
  return {
    ...base(who, id),
    title: { en: `For ${who.name.en}: ${good.the.en}`, ar: `من أجل ${who.name.ar}: ${good.the.ar}` },
    setup: good.sent
      ? {
          en: `${good.the.en.replace(/^./, (c) => c.toUpperCase())} is on its way for ${who.name.en}. Say so, and say what it cost: ${price.en}. Or make it a present.`,
          ar: `تمّ الإرسال من أجل ${who.name.ar}: ${good.the.ar}. المهمة: قول ذلك، ثم ذكر الثمن: ${price.ar}. أو تقديمه هدية.`,
        }
      : {
          en: `You have ${good.the.en} for ${who.name.en}. Hand it over (${town.say.here}) and say what it cost: ${price.en}. Or make it a present.`,
          ar: `معك ${good.the.ar} من أجل ${who.name.ar}. المهمة: تسليم الغرض (${town.say.here})، ثم ذكر الثمن: ${price.ar}. أو تقديمه هدية.`,
        },
    steps: [
      { id: 'hand', text: good.sent ? { en: 'Say that it is on its way', ar: 'قول إن الإرسال تمّ' } : { en: 'Hand it over', ar: 'تسليم الغرض' } },
      { id: 'settle', text: { en: 'Say what it cost', ar: 'ذكر الثمن' } },
    ],
    nodes: asRecord(nodes),
  };
}

const line = (s: Suggestion): Line => ({ ja: s.ja, en: s.en, ar: s.ar });
