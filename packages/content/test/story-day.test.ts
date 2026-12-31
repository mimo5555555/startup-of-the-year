// The towns' stories never get stuck (Spanish, Dutch, German, Russian): a player who only taps suggestions, never saves a word and never types a
// line of their own follows the HUD tracker from the first hello to the ending. Everything runs through the real reducer with the real packs.
import { describe, expect, it } from 'vitest';
import { createGameState, evalPred, nextBestGoal, objectiveRows, priceDisplay, quote, reduce, storyObjectives, type DerivedEvent, type GamePack, type GameState, type GameView, type InputEvent, type NextGoal, type Pred, type ShiftResult } from '@lw/game';
import { AMSTERDAM_PACK, AMSTERDAM_SCENARIOS, BERLIN_PACK, BERLIN_SCENARIOS, MADRID_PACK, MADRID_SCENARIOS, MOSCOW_PACK, MOSCOW_SCENARIOS } from '../src';

const TOWNS: Array<[string, GamePack]> = [
  ['Madrid', MADRID_PACK],
  ['Amsterdam', AMSTERDAM_PACK],
  ['Berlin', BERLIN_PACK],
  ['Moscow', MOSCOW_PACK],
];

/** the steps a conversation can tick (its real ones: a weight, a taste, a haggle), by its id */
const STEPS = Object.fromEntries([...MADRID_SCENARIOS, ...AMSTERDAM_SCENARIOS, ...BERLIN_SCENARIOS, ...MOSCOW_SCENARIOS].map((s) => [s.id, s.steps.map((x) => x.id)]));

const NOON = new Date(2030, 0, 15, 12).getTime();
/** an empty notebook, no word reviewed, no lesson done */
const VIEW: GameView = {
  vocab: { total: 0, known: new Set(), dueCount: 0, reviewedKeys: new Set(), reviewedSurfaces: new Set() },
  discovered: [],
  lessonsDone: [],
  streakDays: 0,
  profile: { age: 'adults', goal: 'casual', level: 'A1', createdAt: '2030-01-15T00:00:00.000Z' },
};

/** Plays the game by the tracker, one goal at a time, the way the app reports it. */
class Player {
  state: GameState;
  derived: DerivedEvent[] = [];
  steps: string[] = [];
  lowest = Infinity;
  private n = 0;
  constructor(
    readonly pack: GamePack,
    state?: GameState,
    readonly now = NOON,
  ) {
    this.state = state ?? createGameState(pack, now);
    this.send({ t: 'day_observed', nowMs: now });
  }
  send(ev: InputEvent): void {
    const r = reduce(this.state, ev, { pack: this.pack, now: this.now, view: VIEW, rng: () => 0.5 });
    this.state = r.state;
    this.derived.push(...r.derived);
    this.lowest = Math.min(this.lowest, this.state.wallet.cash);
  }
  uid(): string {
    return `${this.now}_${(this.n += 1)}`;
  }
  tracker(): NextGoal | null {
    return nextBestGoal(this.pack, this.state, VIEW);
  }
  /** Buys one thing at a shop by talking: its dearest option for `item` null, so the wallet is tested at its worst. */
  buy(scenarioId: string, item: string | null): void {
    const meta = this.pack.scenarioMeta.find((m) => m.id === scenarioId)!;
    const shop = this.pack.shops.find((s) => s.id === meta.shop!.shopId)!;
    const method = shop.pay.includes('cash') ? 'cash' : 'card';
    const ask = (itemId: string) => quote(this.pack, this.state, VIEW, { shopId: shop.id, itemId, qty: 1 });
    // what the conversation offers: the menu (the one-off catalog items, a bike or a bottle of oil, are a dream's)
    const things = Object.values(meta.shop!.itemMap);
    const menu = things.filter((id) => this.pack.menu.some((m) => m.id === id));
    // a clothes shop sells nothing else: the dearest piece not in the wardrobe yet that the wallet reaches (short of money, the shop offers something cheaper)
    const offered = menu.length ? menu : things.filter((id) => !this.state.owned[id] && ask(id).total <= this.state.wallet.cash);
    const itemId = item ?? offered.sort((a, b) => ask(b).total - ask(a).total)[0]!;
    const q = ask(itemId);
    expect(q.total, `${itemId} has a price`).toBeGreaterThan(0);
    expect(this.state.wallet.cash, `${this.pack.id}: enough for ${itemId} (${priceDisplay(q.total, this.pack.currency, this.pack.economy).text})`).toBeGreaterThanOrEqual(q.total);
    const before = this.state.stats.purchases;
    this.send({ t: 'purchase', sessionId: this.uid(), n: 1, shopId: shop.id, itemId, qty: 1, total: q.total, method, lines: q.lines });
    expect(this.state.stats.purchases, `${itemId} bought`).toBe(before + 1);
  }
  /** A finished conversation in which every reply was a tapped suggestion. */
  talk(scenarioId: string, item: string | null = null): void {
    const meta = this.pack.scenarioMeta.find((m) => m.id === scenarioId)!;
    if (meta.shop) this.buy(scenarioId, item);
    this.send({
      t: 'conversation_done',
      facts: {
        sessionId: this.uid(),
        scenarioId,
        characterId: meta.friendId ?? this.holder(scenarioId),
        mode: 'guided',
        abandoned: false,
        durationSec: 90,
        goalDone: 4,
        goalTotal: 4,
        turns: [0, 1, 2, 3].map((id) => ({ id, cls: 'S', credit: 0.35, substantive: true, contentTokens: 3, intentId: `i${id}`, stepIds: STEPS[scenarioId] ?? [], norm: `${scenarioId}${id}`, newWords: [] })),
        fallbacks: 0,
        hintUses: 0,
        accuracy: null,
        requestsPolite: true,
        prepared: false,
        remembered: {},
      },
    });
  }
  holder(scenarioId: string): string {
    const who = Object.entries(this.pack.interactions).find(([, list]) => list.some((i) => i.scenarioId === scenarioId))?.[0];
    expect(who, `${scenarioId} has somebody to talk to`).toBeDefined();
    return who!;
  }
  /** What a person offers now, by the pack's own rows (chapter and gate). */
  rowsOf(who: string) {
    return (this.pack.interactions[who] ?? []).filter((i) => (i.ch ?? 1) <= this.state.chapter.n && (!i.gate || evalPred(i.gate, this.state, { pack: this.pack, view: VIEW })));
  }
  /** The shop conversation at a place, if it is offered now. */
  shopAt(place: string | undefined) {
    const at = (id: string | undefined) => this.pack.scenarioMeta.find((m) => m.id === id);
    return Object.keys(this.pack.interactions)
      .flatMap((who) => this.rowsOf(who))
      .find((i) => at(i.scenarioId)?.shop && at(i.scenarioId)?.place === place);
  }
  shift(job: string): void {
    const customers: ShiftResult['customers'] = [0, 1, 2, 3, 4].map((i) => ({
      templateId: `c${i}`,
      served: true,
      assist: 'none',
      tasks: [
        { kind: 'order', ok: i > 0 },
        { kind: 'total', ok: true, input: 'pick' },
        { kind: 'thanks', ok: true, input: 'pick' },
      ],
    }));
    this.send({ t: 'shift_done', jobId: job, result: { id: this.uid(), jobId: job, customers, quit: false, durationSec: 180, assistWaived: true } });
  }
  /** Does what the tracker asks for, once. */
  follow(goal: NextGoal): void {
    const def = this.pack.chapters.find((c) => c.n === this.state.chapter.n)!;
    const o = storyObjectives(def).find((x) => x.id === goal.id)!;
    expect(o, `${this.pack.id} chapter ${def.n}: the tracker shows a story goal, not ${goal.kind} ${goal.id}`).toBeDefined();
    this.steps.push(goal.buy ? `${goal.id}:buy` : goal.id);
    const pin = goal.pin?.friend;
    if (goal.buy) {
      // the present first: the pin is the keeper of the shop that sells it
      const row = this.rowsOf(pin!).find((i) => i.scenarioId && this.pack.scenarioMeta.find((m) => m.id === i.scenarioId)?.shop?.shopId === goal.buy!.shop)!;
      expect(row, `${pin} sells ${goal.buy.item}`).toBeDefined();
      return this.talk(row.scenarioId!, goal.buy.item);
    }
    const pred: Pred = o.pred;
    switch (pred.k) {
      case 'scenario': {
        const who = pin ?? this.holder(pred.id);
        expect(this.rowsOf(who).some((i) => i.scenarioId === pred.id) || this.rowsOf(this.holder(pred.id)).some((i) => i.scenarioId === pred.id), `${pred.id} can be started`).toBe(true);
        return this.talk(pred.id);
      }
      case 'own': {
        // something to wear: the goal leads to the shop that sells it
        const row = this.shopAt(goal.pin?.place);
        expect(row, `${goal.id}: the tracker leads to a shop (${goal.pin?.place})`).toBeDefined();
        return this.talk(row!.scenarioId!);
      }
      case 'gift': {
        const friend = pred.friend ?? pin!;
        expect(this.rowsOf(friend).some((i) => i.kind === 'gift'), `${friend} takes presents`).toBe(true);
        const bag = Object.entries(this.state.owned).filter(([, x]) => x.qty > 0);
        expect(bag.length, 'something to give').toBeGreaterThan(0);
        return this.send({ t: 'gift_given', friendId: friend, itemId: bag[bag.length - 1]![0], sessionId: this.uid(), assistedHandover: true });
      }
      case 'shift':
        expect(Object.values(this.pack.interactions).flat().some((i) => i.kind === 'shift' && (i.ch ?? 1) <= this.state.chapter.n), 'the shift is offered').toBe(true);
        return this.shift(pred.job!);
      case 'purchases':
      case 'culture': {
        // no place of its own: the tracker must name a person who has a conversation for it
        const row = this.rowsOf(pin!).find((i) => i.kind === 'scenario');
        expect(row, `${goal.id}: the tracker leads to somebody with a conversation (${pin})`).toBeDefined();
        return this.talk(row!.scenarioId!);
      }
      default:
        throw new Error(`${this.pack.id}: story goal ${o.id} asks for ${pred.k}, which a player who taps suggestions may never do`);
    }
  }
}
describe.each(TOWNS)('%s: the story by the tracker alone', (_town, pack) => {
  it('goes from the first hello to the ending in one day, for a player who only taps suggestions', () => {
    const p = new Player(pack);
    for (let i = 0; i < 100 && pack.chapters.some((c) => c.n === p.state.chapter.n); i++) {
      const goal = p.tracker();
      const before = JSON.stringify([p.state.chapter, p.state.stats, p.state.owned]);
      expect(goal?.kind, `chapter ${p.state.chapter.n} after ${p.steps.join(' ')}: ${JSON.stringify(goal)}`).toBe('objective');
      p.follow(goal!);
      expect(JSON.stringify([p.state.chapter, p.state.stats, p.state.owned]), `${goal!.id} moved something`).not.toBe(before);
    }
    expect(p.state.chapter.completed, p.steps.join(' ')).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(p.derived.filter((e) => e.t === 'chapter_done').map((e) => (e.t === 'chapter_done' ? e.n : 0))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(p.state.clock.dayIndex).toBe(new Player(pack).state.clock.dayIndex);
    // no goal needs more than a few visits, and the shopping for the party goes round the shops
    expect(p.steps.length, p.steps.join(' ')).toBeLessThanOrEqual(48);
    const runs = pack.scenarioMeta.filter((m) => m.shop).map((m) => p.state.runs[m.id]?.count ?? 0);
    expect(Math.min(...runs)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...runs)).toBeLessThanOrEqual(3);
    // the dearest thing on every menu, and the wallet never ran dry
    expect(p.lowest).toBeGreaterThanOrEqual(0);
    // the bonus goals are still there for the days to come
    expect(p.tracker()?.kind).not.toBe('objective');
  });

  it('every story goal is one of the things a player meets by going on', () => {
    const kinds = new Set(['scenario', 'purchases', 'own', 'gift', 'shift', 'culture']);
    for (const c of pack.chapters) {
      expect(storyObjectives(c).length, `chapter ${c.n}`).toBeGreaterThanOrEqual(3);
      for (const o of storyObjectives(c)) expect(kinds.has(o.pred.k), `${o.id}: ${o.pred.k}`).toBe(true);
      for (const o of c.objectives) if (!kinds.has(o.pred.k)) expect(o.bonus, `${o.id} is a bonus goal`).toBeGreaterThan(0);
    }
  });

  it('every shop is open from the first day: only the town office waits for Chapter 6, and the story’s own conversations for theirs', () => {
    for (const s of pack.shops) expect(s.openChapter, s.id).toBe(1);
    const late = pack.chapters.filter((c) => c.n > 1).flatMap((c) => c.opens.filter((o) => o.kind === 'place' || o.kind === 'shop').map((o) => [c.n, o.kind]));
    // Chapter 8 opens the corner where the newcomer stands
    expect(late).toEqual([[6, 'place'], [8, 'place']]);
    const kindOf = (id: string | undefined) => pack.scenarioMeta.find((m) => m.id === id)?.kind;
    for (const [who, list] of Object.entries(pack.interactions)) {
      for (const i of list) if (i.kind === 'scenario' && kindOf(i.scenarioId) !== 'hangout' && !storyTalk(i)) expect(i.ch ?? 1, `${who}: ${i.id}`).toBe(i.scenarioId === LATE[pack.id] ? 6 : 1);
    }
  });

  it('a save stuck after breakfast (the flatmate and breakfast done, no word saved) is led on at once', () => {
    const p = new Player(pack);
    const [first, second] = storyObjectives(pack.chapters.find((c) => c.n === 1)!);
    p.talk((first!.pred as { id: string }).id);
    p.talk((second!.pred as { id: string }).id);
    // the save as the old rules left it: the two goals recorded, "practise again" the only thing left
    const saved = JSON.parse(JSON.stringify(p.state)) as GameState;
    expect(Object.keys(saved.chapter.done).sort()).toEqual([first!.id, second!.id].sort());
    const again = new Player(pack, saved, NOON + 3 * 86_400_000);
    const goal = again.tracker();
    expect(goal).toMatchObject({ kind: 'objective' });
    expect(goal!.pin?.place).toBeDefined();
    again.follow(goal!);
    expect(again.state.chapter.n).toBe(2);
  });

  it('a save in the middle of the old story keeps what it has done: nothing is asked twice, nothing locks again', () => {
    // Chapter 4 under the old rules: the three first chapters completed, the chats of the old "all three" goal half done
    const p = new Player(pack);
    for (let i = 0; i < 80 && p.state.chapter.n < 4; i++) p.follow(p.tracker()!);
    const saved = JSON.parse(JSON.stringify(p.state)) as GameState;
    const old = { ...saved, chapter: { ...saved.chapter, began: { dayIndex: saved.clock.dayIndex, activeDays: saved.clock.activeDays } } };
    const again = new Player(pack, old, NOON + 86_400_000);
    expect(again.state.chapter.completed).toEqual([1, 2, 3]);
    expect(again.state.wallet.cash).toBe(old.wallet.cash);
    expect(objectiveRows(pack, again.state, VIEW).every((r) => !r.done)).toBe(true);
    for (let i = 0; i < 90 && again.state.chapter.n < 9; i++) again.follow(again.tracker()!);
    expect(again.state.chapter.completed).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

/** the conversations of Chapters 7 and 8: the invitation, the party, the table, and the newcomer who asks the way (storytalks.ts) */
const storyTalk = (i: { story?: true; ch?: number }) => i.story === true || i.ch === 8;
/** the one conversation that waits for its chapter: registering with the town */
const LATE: Record<string, string> = { es: 'mad_padron', nl: 'ams_gemeente', de: 'berlin_buergeramt', ru: 'mos_mfc' };
