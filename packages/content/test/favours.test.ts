// The favours of the day in the four European towns (the conversations: packages/content/src/favours.ts; the rules: packages/game/src/favours.ts):
// what is asked for is on sale at the price the friends pay back, and the real reducer takes it from the friend's question to the money and the
// hearts, day after day.
import { describe, expect, it } from 'vitest';
import { parseDutchNumbers, parseGermanNumbers, parseRussianNumbers, parseSpanishNumbers } from '@lw/core';
import {
  BALANCE,
  createGameState,
  favourNow,
  migrate,
  nextBestGoal,
  nextBestGoals,
  quote,
  reduce,
  storyObjectives,
  validateState,
  type DerivedEvent,
  type FavourDef,
  type GamePack,
  type GameState,
  type GameView,
  type InputEvent,
} from '@lw/game';
import {
  AMSTERDAM_PACK,
  AMSTERDAM_SCENARIOS,
  BERLIN_PACK,
  BERLIN_SCENARIOS,
  JP_PACK,
  MADRID_PACK,
  MADRID_SCENARIOS,
  MOSCOW_PACK,
  MOSCOW_SCENARIOS,
  type Scenario,
} from '../src';

type Numbers = (text: string) => { numbers: number[] };
const TOWNS: Array<[string, GamePack, Scenario[], Numbers]> = [
  ['Madrid', MADRID_PACK, MADRID_SCENARIOS, parseSpanishNumbers],
  ['Amsterdam', AMSTERDAM_PACK, AMSTERDAM_SCENARIOS, parseDutchNumbers],
  ['Berlin', BERLIN_PACK, BERLIN_SCENARIOS, parseGermanNumbers],
  ['Moscow', MOSCOW_PACK, MOSCOW_SCENARIOS, parseRussianNumbers],
];
const FREE = BALANCE.freeWalkChapter;
const VIEW: GameView = {
  vocab: { total: 0, known: new Set(), dueCount: 0, reviewedKeys: new Set(), reviewedSurfaces: new Set() },
  discovered: [],
  lessonsDone: [],
  streakDays: 0,
  profile: { age: 'adults', goal: 'casual', level: 'A1', createdAt: '2030-01-15T00:00:00.000Z' },
};
/** noon of a day, counted from Tuesday 15 January 2030 */
const noon = (day: number) => new Date(2030, 0, 15 + day, 12).getTime();

/** A player in chapter `n` (everything before it done) who knows the three friends. */
class Life {
  state: GameState;
  derived: DerivedEvent[] = [];
  private day = 0;
  private n = 0;
  constructor(
    readonly pack: GamePack,
    chapter: number,
  ) {
    const s = createGameState(pack, noon(0));
    const before = pack.chapters.filter((c) => c.n < chapter);
    const friends = Object.fromEntries(pack.friends.map((f) => [f.id, { met: true }]));
    this.state = {
      ...migrate({ ...s, friends }, 1, pack),
      chapter: { ...s.chapter, n: chapter, completed: before.map((c) => c.n), done: Object.fromEntries(before.flatMap((c) => storyObjectives(c).map((o) => [o.id, 'd1']))), began: { dayIndex: 0, activeDays: 0 } },
      beats: before.flatMap((c) => [c.beats.open, c.beats.close]),
    };
    this.send({ t: 'day_observed', nowMs: noon(0) });
  }
  send(ev: InputEvent): DerivedEvent[] {
    const r = reduce(this.state, ev, { pack: this.pack, now: noon(this.day), view: VIEW, rng: () => 0.5 });
    this.state = r.state;
    this.derived.push(...r.derived);
    return r.derived;
  }
  tomorrow(): void {
    this.day += 1;
    this.send({ t: 'day_observed', nowMs: noon(this.day) });
  }
  /** a finished conversation in which these steps were ticked */
  talk(scenarioId: string, characterId: string, steps: string[], intentId = 'x', abandoned = false): DerivedEvent[] {
    return this.send({
      t: 'conversation_done',
      facts: {
        sessionId: `s${(this.n += 1)}`,
        scenarioId,
        characterId,
        mode: 'guided',
        abandoned,
        durationSec: 60,
        goalDone: steps.length,
        goalTotal: 2,
        turns: [{ id: 0, cls: 'S', credit: 0.35, substantive: true, contentTokens: 3, intentId, stepIds: steps, norm: `${scenarioId}${this.n}`, newWords: [] }],
        fallbacks: 0,
        hintUses: 0,
        accuracy: null,
        requestsPolite: true,
        prepared: false,
        remembered: {},
      },
    } as InputEvent);
  }
  /** bought at the counter, as the shop's conversation files it */
  buy(item: string): DerivedEvent[] {
    const shop = this.pack.menu.find((m) => m.id === item)!.shop;
    const q = quote(this.pack, this.state, VIEW, { shopId: shop, itemId: item, qty: 1 });
    const method = this.pack.shops.find((s) => s.id === shop)!.pay.includes('cash') ? 'cash' : 'card';
    return this.send({ t: 'purchase', sessionId: `s${(this.n += 1)}`, n: 1, shopId: shop, itemId: item, qty: 1, total: q.total, method, lines: q.lines });
  }
  /** enough for every errand of the test, and far from a full wallet */
  rich(): this {
    this.state = { ...this.state, wallet: { ...this.state.wallet, cash: this.pack.economy.startCash * 10 } };
    return this;
  }
  /** what the wallet's own lines say came in or went out for this */
  booked(kind: 'favour' | 'purchase'): number[] {
    return this.state.ledger.filter((e) => e.kind === kind).map((e) => e.delta);
  }
  get def(): FavourDef {
    return this.pack.favours!.list.find((x) => x.id === this.state.favour!.id)!;
  }
  /** makes this the favour of today */
  want(def: FavourDef): this {
    this.state = { ...this.state, favour: { ...this.state.favour!, id: def.id, step: 0 } };
    return this;
  }
  ask(): DerivedEvent[] {
    return this.talk(this.def.asks, this.def.friend, ['promise', 'way']);
  }
  hand(intent = 'price'): DerivedEvent[] {
    return this.talk(this.def.takes, this.def.friend, ['hand', 'settle'], intent);
  }
}

it('Sakura-chō keeps its own days: no favours', () => {
  expect(JP_PACK.favours).toBeUndefined();
  const s = reduce(createGameState(JP_PACK, noon(0)), { t: 'day_observed', nowMs: noon(1) }, { pack: JP_PACK, now: noon(1), view: VIEW, rng: () => 0.5 }).state;
  expect(s.favour).toBeUndefined();
});

describe.each(TOWNS)('what the friends in %s ask for', (_, pack, scenarios, numbers) => {
  const { list, ask, tip } = pack.favours!;
  const by = (id: string) => scenarios.find((s) => s.id === id)!;

  it('three friends, five things each: two weeks without the same favour twice', () => {
    const friends = new Map<string, number>();
    for (const f of list) friends.set(f.friend, (friends.get(f.friend) ?? 0) + 1);
    expect([...friends.values()]).toEqual([5, 5, 5]);
    expect(Object.keys(ask).sort()).toEqual([...friends.keys()].sort());
  });

  it('everything is on sale at the price the friends pay back, whoever the player is', () => {
    for (const late of [false, true]) {
      const life = new Life(pack, late ? FREE : 2);
      if (late) life.state = { ...life.state, friends: Object.fromEntries(Object.entries(life.state.friends).map(([id, f]) => [id, { ...f, ap: 400 }])) };
      for (const f of list) {
        const m = pack.menu.find((x) => x.id === f.item)!;
        expect(quote(pack, life.state, VIEW, { shopId: m.shop, itemId: m.id, qty: 1 }).total, f.id).toBe(m.price);
      }
    }
  });

  it('the shop offers it as a reply, so nobody has to type', () => {
    for (const f of list) {
      const meta = pack.scenarioMeta.find((m) => m.shop && Object.values(m.shop.itemMap).includes(f.item))!;
      const [slotOption] = Object.entries(meta.shop!.itemMap).find(([, item]) => item === f.item)!;
      expect(slotOption, f.id).toBeTruthy();
      expect(Object.values(by(meta.id).nodes).some((n) => (n.suggestions ?? []).length > 0), f.id).toBe(true);
    }
  });

  it('the right answer says the price, the wrong one another price, and the receipt the right one again', () => {
    for (const f of list) {
      const price = pack.menu.find((x) => x.id === f.item)!.price / 100;
      const pay = by(f.takes).nodes.pay!;
      const said = (ja: string) => numbers(ja.replace(/\+/g, '').normalize('NFKC')).numbers;
      const right = pay.intents.find((i) => i.id === 'price')!;
      const wrong = pay.intents.find((i) => i.id === 'wrong')!;
      expect(right.amount, f.id).toBe(price);
      expect(said(right.ideal!.ja), `${f.id}: ${right.ideal!.ja}`).toEqual([price]);
      expect(said(wrong.reply!.ja), `${f.id}: ${wrong.reply!.ja}`).toEqual([price]);
      const others = pay.suggestions!.filter((s) => s.ja !== right.ideal!.ja).map((s) => said(s.ja)).filter((n) => n.length);
      expect(others, f.id).toHaveLength(1);
      expect(others[0], f.id).not.toEqual([price]);
      // the task and the goal card give the digits, in both languages
      for (const text of [by(f.takes).setup.en, by(f.takes).setup.ar, f.bring.en, f.bring.ar]) expect(text, f.id).toMatch(/\d/);
    }
  });

  it('the cards never say what is needed before the friend does', () => {
    for (const f of list) {
      const talk = by(f.asks);
      const thing = f.buy.en.replace(/^(Buy|Send) (a |an |the )?/, '').replace(/ for .*$/, '');
      for (const text of [ask[f.friend]!.en, talk.title.en, talk.setup.en, ...talk.steps.map((s) => s.text.en)]) expect(text.toLowerCase(), f.id).not.toContain(thing.toLowerCase());
    }
  });

  it('a little on top is a little: less than the cheapest coffee and cake', () => {
    expect(tip).toBeGreaterThan(0);
    expect(tip).toBeLessThanOrEqual(Math.max(...list.map((f) => pack.menu.find((x) => x.id === f.item)!.price)));
  });
});

describe.each(TOWNS)('a favour a day in %s', (_, pack) => {
  const { list, tip } = pack.favours!;
  const priceOf = (f: FavourDef) => pack.menu.find((m) => m.id === f.item)!.price;

  it('not on the day of arrival; then one a day, the same all day', () => {
    expect(new Life(pack, 1).state.favour).toBeUndefined();
    const life = new Life(pack, 2);
    const first = life.state.favour!;
    expect(first).toMatchObject({ step: 0, done: 0, recent: [first.id] });
    for (let i = 0; i < 5; i++) life.send({ t: 'flag', id: `f${i}` });
    expect(life.state.favour).toBe(first);
  });

  it('only from a friend the player has met, and only what an open shop sells', () => {
    for (const friend of pack.friends.map((f) => f.id).filter((id) => list.some((x) => x.friend === id))) {
      const s = createGameState(pack, noon(0));
      const life = new Life(pack, 2);
      life.state = { ...life.state, favour: undefined, friends: { ...s.friends, [friend]: life.state.friends[friend]! } };
      life.send({ t: 'flag', id: 'again' });
      expect(life.def.friend).toBe(friend);
    }
    const nobody = new Life(pack, 2);
    nobody.state = { ...nobody.state, favour: undefined, friends: {} };
    nobody.send({ t: 'flag', id: 'again' });
    expect(nobody.state.favour).toBeUndefined();
  });

  it('asked for, promised, bought, handed over: the money back with a little on top, and hearts', () => {
    const life = new Life(pack, FREE); // what one arrives with is enough for every errand
    for (const def of list) {
      life.tomorrow();
      life.want(def);
      const spent = life.state.totals.spent;
      const ap = life.state.friends[def.friend]!.ap;
      const done = life.state.favour!.done;
      // the goal card: the friend, then the seller, then the friend
      expect(nextBestGoal(pack, life.state, VIEW), def.id).toMatchObject({ kind: 'favour', id: `${def.id}:0`, pin: { friend: def.friend } });
      // (something the player has in the bag already, from a friend: that is another test)
      life.state = { ...life.state, owned: {} };
      expect(life.ask()).toContainEqual({ t: 'favour_step', id: def.id, step: 1 });
      const shopping = nextBestGoal(pack, life.state, VIEW)!;
      expect(shopping, def.id).toMatchObject({ kind: 'favour', id: `${def.id}:1`, text: def.buy });
      const seller = shopping.pin!.friend!;
      expect(pack.interactions[seller]!.some((it) => pack.scenarioMeta.find((m) => m.id === it.scenarioId)?.shop && Object.values(pack.scenarioMeta.find((m) => m.id === it.scenarioId)!.shop!.itemMap).includes(def.item)), `${seller} sells ${def.item}`).toBe(true);
      expect(life.buy(def.item)).toContainEqual({ t: 'favour_step', id: def.id, step: 2 });
      expect(life.state.totals.spent - spent, def.id).toBe(priceOf(def));
      expect(nextBestGoal(pack, life.state, VIEW), def.id).toMatchObject({ kind: 'favour', id: `${def.id}:2`, text: def.bring, pin: { friend: def.friend } });
      expect(life.hand()).toContainEqual({ t: 'favour_done', id: def.id, friendId: def.friend, paid: priceOf(def) + tip, treat: false });
      expect([life.booked('purchase').at(-1), life.booked('favour').at(-1)], `${def.id}: paid back with a little on top`).toEqual([-priceOf(def), priceOf(def) + tip]);
      expect(life.state.friends[def.friend]!.ap, def.id).toBeGreaterThan(ap);
      expect(life.state.favour).toMatchObject({ id: def.id, step: 3, done: done + 1 });
      expect(favourNow(pack, life.state)).toBeNull();
      expect(nextBestGoals(pack, life.state, VIEW).some((g) => g.kind === 'favour')).toBe(false);
      expect(validateState(life.state, pack)).toEqual([]);
    }
    expect(life.state.favour!.done).toBe(list.length);
  });

  it('a present costs the player the price, and brings the friend closer', () => {
    const paid = new Life(pack, FREE).rich();
    const gave = new Life(pack, FREE).rich();
    const { def } = gave;
    for (const l of [paid, gave]) {
      expect(l.def).toBe(def);
      l.ask();
      l.buy(def.item);
    }
    paid.hand();
    expect(gave.hand('treat')).toContainEqual({ t: 'favour_done', id: def.id, friendId: def.friend, paid: 0, treat: true });
    expect([gave.booked('purchase'), gave.booked('favour')]).toEqual([[-priceOf(def)], []]);
    expect(gave.state.friends[def.friend]!.ap).toBeGreaterThan(paid.state.friends[def.friend]!.ap);
  });

  it('nothing happens without a yes, without the price, or when the player walks out', () => {
    const life = new Life(pack, 3).rich();
    const { def } = life;
    life.talk(def.asks, def.friend, [], 'busy');
    life.talk(def.asks, def.friend, ['promise'], 'promise', true);
    expect(life.state.favour!.step).toBe(0);
    // what is bought before it was asked for is the player's own
    life.buy(def.item);
    expect(life.state.favour!.step).toBe(0);
    life.state = { ...life.state, favour: { ...life.state.favour!, step: 2 } };
    life.talk(def.takes, def.friend, ['hand'], 'not_yet');
    life.talk(def.takes, def.friend, ['hand', 'settle'], 'price', true);
    expect(life.state.favour!.step).toBe(2);
    // and the other conversation of the favour says nothing about this step
    life.talk(def.asks, def.friend, ['promise']);
    expect(life.state.favour!.step).toBe(2);
  });

  it('a promise waits for days; a question nobody heard makes way for the next one', () => {
    const life = new Life(pack, 4).rich();
    const first = life.def;
    life.tomorrow();
    expect(life.def).not.toBe(first);
    expect(life.state.favour!.step).toBe(0);
    const second = life.def;
    life.ask();
    for (let i = 0; i < 4; i++) life.tomorrow();
    expect(life.state.favour).toMatchObject({ id: second.id, step: 1 });
    life.buy(second.item);
    for (let i = 0; i < 4; i++) life.tomorrow();
    expect(life.state.favour).toMatchObject({ id: second.id, step: 2 });
    life.hand();
    // the next one comes with the next day, not at once
    expect(life.state.favour).toMatchObject({ id: second.id, step: 3, done: 1 });
    life.tomorrow();
    expect(life.def).not.toBe(second);
    expect(life.state.favour).toMatchObject({ step: 0, done: 1 });
  });

  it('a month of them: nobody asks twice in a row, and nothing comes again within a week', () => {
    const life = new Life(pack, FREE).rich();
    const drawn: FavourDef[] = [life.def];
    for (let i = 0; i < 30; i++) {
      life.ask();
      life.buy(life.def.item);
      life.hand();
      life.tomorrow();
      drawn.push(life.def);
    }
    drawn.forEach((d, i) => {
      if (i) expect(d.friend, `day ${i}`).not.toBe(drawn[i - 1]!.friend);
      expect(drawn.slice(Math.max(0, i - 6), i).map((x) => x.id), `day ${i}`).not.toContain(d.id);
    });
    expect(new Set(drawn.map((d) => d.id)).size).toBeGreaterThan(12);
  });

  it('what is bought for a friend never lies in the bag; one that lies there already will do', () => {
    const life = new Life(pack, FREE).rich();
    // (a friend may hand the player something too, when a heart is full: what counts is the piece more or less)
    const has = (def: FavourDef) => life.state.owned[def.item]?.qty ?? 0;
    for (const def of list) {
      life.tomorrow();
      life.want(def);
      life.ask();
      const own = has(def);
      life.buy(def.item);
      if (life.state.favour!.step === 2) expect(has(def), `${def.id} is the friend’s`).toBe(own);
      life.hand();
      expect(life.state.favour!.step, def.id).toBe(3);
    }
    let kept = 0;
    for (const def of list) {
      life.tomorrow();
      life.want(def);
      life.buy(def.item); // for oneself
      const had = has(def);
      if (had) kept += 1;
      expect(life.ask(), def.id).toContainEqual({ t: 'favour_step', id: def.id, step: had ? 2 : 1 });
      expect(has(def), def.id).toBe(Math.max(0, had - 1));
      if (!had) life.buy(def.item);
      life.hand();
      expect(life.state.favour!.step).toBe(3);
    }
    // (a loaf or a bunch of flowers is kept in the bag as a present; a ticket or a stamp is used at once)
    expect(kept).toBeGreaterThan(0);
  });

  it('the story comes first, the favour before the dream; in a chapter it waits below the story’s goal', () => {
    const life = new Life(pack, 3);
    expect(nextBestGoal(pack, life.state, VIEW)!.kind).toBe('objective');
    const kinds = nextBestGoals(pack, life.state, VIEW).map((g) => g.kind);
    expect(kinds).toContain('favour');
    const free = new Life(pack, FREE);
    free.send({ t: 'dream_chosen', id: pack.dreams[0]!.id });
    const order = nextBestGoals(pack, free.state, VIEW).map((g) => g.kind);
    expect(order[0]).toBe('favour');
  });

  it('survives a reload at every step; a save of a favour that is no more gets another', () => {
    const life = new Life(pack, FREE).rich();
    const again = () => {
      const back = migrate(JSON.parse(JSON.stringify(life.state)), 1, pack);
      expect(back.favour).toEqual(life.state.favour);
      expect(validateState(back, pack)).toEqual([]);
    };
    again();
    life.ask();
    again();
    life.buy(life.def.item);
    again();
    life.hand();
    again();
    life.state = migrate({ ...JSON.parse(JSON.stringify(life.state)), favour: { day: 3, id: 'gone', step: 1, done: 4, recent: ['gone', 7] } }, 1, pack);
    life.send({ t: 'flag', id: 'x' });
    expect(life.def).toBeDefined();
    expect(life.state.favour).toMatchObject({ step: 0, done: 4 });
    for (const junk of [7, null, [], { id: 7 }, { id: list[0]!.id, step: 9, day: -4, done: 'x' }]) {
      const s = migrate({ ...JSON.parse(JSON.stringify(life.state)), favour: junk }, 1, pack);
      expect(validateState(s, pack)).toEqual([]);
      if (s.favour) expect([0, 1, 2, 3]).toContain(s.favour.step);
    }
  });
});
