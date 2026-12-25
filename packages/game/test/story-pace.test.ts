// The towns' story rules (docs/GAME_DESIGN.md §11.7): bonus goals never hold a chapter back and pay once, a pack with `storyPace: 'free'` goes on
// the same day, and the tracker always leads to somebody the player can go to.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/balance';
import { bonusRows, chapterStatus, evaluateAll, nextBestGoal, nextBestGoals, objectiveRows, storyObjectives } from '../src/objectives';
import type { ChapterDef, GamePack, GameState, Interaction, MenuItem, Objective, Pred, ReduceResult } from '../src/types';
import { validatePack } from '../src/validate';
import { apFor, ctxOf, friendAt, FRIENDS, mkQuestPack, mkRun, mkState, mkView, SCENARIOS } from './fixtures-quest';

const g = (en: string) => ({ en, ar: `ar:${en}` });
const obj = (id: string, pred: Pred, more: Partial<Objective> = {}): Objective => ({ id, pred, text: g(id), ...more });
const chapter = (n: number, objectives: Objective[], reward = 1000): ChapterDef => ({ n, title: { ja: `${n}`, ...g(`${n}`) }, minDays: n, reward, opens: [], beats: { open: `b${n}_open`, close: `b${n}_close` }, objectives });
const row = (id: string, scenarioId: string): Interaction => ({ id, kind: 'scenario', label: g(id), scenarioId });

/** Two shops, two friends, three short chapters; chapter 1 and 2 carry bonus goals. */
const town = (over: Partial<GamePack> = {}): GamePack =>
  mkQuestPack({
    storyPace: 'free',
    chapters: [
      chapter(1, [
        obj('s1', { k: 'scenario', id: 'konbini', complete: true }, { pin: { place: 'place_konbini' } }),
        obj('x1', { k: 'words_saved', n: 5 }, { bonus: 500 }),
        obj('x2', { k: 'say_new', n: 3 }, { bonus: 700 }),
      ]),
      chapter(2, [obj('s2', { k: 'purchases', n: 2 }), obj('x3', { k: 'hearts_count', atLeast: 3, n: 1 }, { bonus: 900 })]),
      chapter(3, [obj('s3', { k: 'scenario', id: 'cafe', complete: true }, { pin: { place: 'place_cafe' } })]),
    ],
    interactions: { tanaka: [row('int_konbini', 'konbini')], cook: [row('int_cafe', 'cafe')], mio: [row('int_park', 'park')] },
    ...over,
  });

const evaluate = (pack: GamePack, state: GameState, view = mkView()): ReduceResult => evaluateAll(state, ctxOf(pack, view));
const played = (state: GameState, id: string): GameState => ({ ...state, runs: { ...state.runs, [id]: mkRun({ complete: true, stars: 1 }) } });
const fresh = (): GameState => mkState({ chapter: 1, dayIndex: 0, activeDays: 1 });
const toasts = (r: ReduceResult, key: string) => r.effects.filter((e) => e.t === 'toast' && e.key === key);

describe('bonus goals', () => {
  it('never hold the chapter back: the story goal alone completes it, and the bonus goals stay open', () => {
    const pack = town();
    const r = evaluate(pack, played(fresh(), 'konbini'));
    expect(r.state.chapter.n).toBe(2);
    expect(r.state.chapter.completed).toEqual([1]);
    expect(r.state.chapter.done).toEqual({ s1: expect.any(String) });
    expect(storyObjectives(pack.chapters[0]!).map((o) => o.id)).toEqual(['s1']);
    expect(chapterStatus(pack, fresh(), mkView())).toMatchObject({ done: 0, total: 1 });
    expect(objectiveRows(pack, fresh(), mkView()).map((o) => o.id)).toEqual(['s1']);
  });

  it('pay once, with a toast that names the amount, in their chapter and in any later one', () => {
    const pack = town();
    const start = fresh();
    const first = evaluate(pack, start, mkView({ saved: 5 }));
    expect(first.state.wallet.cash).toBe(start.wallet.cash + 500);
    expect(first.state.chapter.n).toBe(1);
    expect(toasts(first, 'quests.bonusDone')).toEqual([{ t: 'toast', key: 'quests.bonusDone', vars: { n: 500 } }]);
    expect(first.derived).toContainEqual({ t: 'objective_done', id: 'x1' });
    expect(first.derived).toContainEqual({ t: 'wallet_changed', delta: 500, balance: first.state.wallet.cash, kind: 'goal' });
    // again, or with the words gone from the notebook: nothing more
    expect(evaluate(pack, first.state, mkView({ saved: 9 })).state.wallet.cash).toBe(first.state.wallet.cash);
    expect(evaluate(pack, first.state, mkView()).state.chapter.done.x1).toBeDefined();
    // the one left behind in chapter 1 pays in chapter 3
    const late: GameState = { ...mkState({ chapter: 3 }), stats: { ...mkState().stats, sayNew: 3 } };
    const r = evaluate(pack, late);
    expect(r.state.chapter.n).toBe(3);
    expect(r.state.wallet.cash).toBe(late.wallet.cash + 700);
    // a goal of a chapter still to come is not paid before its time
    const early = evaluate(pack, { ...fresh(), friends: { mio: friendAt(apFor(3)) } });
    expect(early.state.chapter.done.x3).toBeUndefined();
  });

  it('have rows of their own: all of this chapter, the unfinished ones of the chapters before, also at Free Walk', () => {
    const pack = town();
    const ids = (s: GameState, view = mkView()) => bonusRows(pack, s, view).map((r) => `${r.id}${r.done ? '+' : ''}`);
    expect(ids(fresh())).toEqual(['x1', 'x2']);
    expect(ids(fresh(), mkView({ saved: 5 }))).toEqual(['x1+', 'x2']);
    expect(ids(mkState({ chapter: 2 }), mkView({ saved: 5 }))).toEqual(['x2', 'x3']);
    expect(ids(mkState({ chapter: BALANCE.freeWalkChapter }))).toEqual(['x1', 'x2', 'x3']);
    expect(bonusRows(pack, fresh(), mkView())[0]).toMatchObject({ bonus: 500, progress: { done: 0, total: 5 } });
  });

  it('are checked: a chapter needs a story goal, and a bonus pays a whole amount above nothing', () => {
    const codes = (pack: GamePack) => validatePack(pack, { level: 2 }).filter((i) => i.path.startsWith('chapters')).map((i) => i.code);
    expect(codes(town())).toEqual([]);
    expect(codes(town({ chapters: [chapter(1, [obj('x', { k: 'words_saved', n: 1 }, { bonus: 100 })])] })).length).toBeGreaterThan(0);
    expect(codes(town({ chapters: [chapter(1, [obj('s', { k: 'purchases', n: 1 }), obj('x', { k: 'words_saved', n: 1 }, { bonus: 0 })])] })).length).toBeGreaterThan(0);
    expect(codes(town({ chapters: [chapter(1, [obj('s', { k: 'purchases', n: 1 }), obj('x', { k: 'words_saved', n: 1 }, { bonus: 1.5 })])] })).length).toBeGreaterThan(0);
  });
});

describe("a pack whose story has no waiting days (storyPace: 'free')", () => {
  it('goes through several chapters on one day; the same story without the flag waits', () => {
    const all = (s: GameState): GameState => ({ ...played(played(s, 'konbini'), 'cafe'), stats: { ...s.stats, purchases: 2 } });
    const pack = town();
    const r = evaluate(pack, all(fresh()));
    expect(r.state.chapter.completed).toEqual([1, 2, 3]);
    expect(r.state.chapter.n).toBe(BALANCE.freeWalkChapter);
    // every chapter's reward, once
    expect(r.state.wallet.cash).toBe(fresh().wallet.cash + 3000);
    expect(r.effects.filter((e) => e.t === 'beat').map((e) => (e.t === 'beat' ? e.id : ''))).toEqual(['b1_close', 'b2_open', 'b2_close', 'b3_open', 'b3_close']);
    const slow = evaluate(town({ storyPace: undefined }), all(fresh()));
    expect(slow.state.chapter).toMatchObject({ n: 2, completed: [1] });
    expect(chapterStatus(town({ storyPace: undefined }), slow.state, mkView()).waitDays).toBeGreaterThan(0);
    expect(chapterStatus(pack, slow.state, mkView()).waitDays).toBe(0);
  });

  it('a save that was waiting for its days moves on with the next event, whatever that is', () => {
    // chapter 2 finished under the old rules, on the day it began
    const waiting: GameState = { ...mkState({ chapter: 2, dayIndex: 3, activeDays: 1, began: { dayIndex: 3, activeDays: 1 } }), stats: { ...mkState().stats, purchases: 2 } };
    waiting.chapter.done.s2 = 'd3';
    expect(evaluate(town({ storyPace: undefined }), waiting).state.chapter.n).toBe(2);
    expect(evaluate(town(), waiting).state.chapter.n).toBe(3);
  });
});

describe('where the tracker leads', () => {
  const pin = (goal: { pin?: { friend?: string; place?: string } } | undefined) => goal?.pin?.friend ?? goal?.pin?.place ?? null;

  it('a goal that names no place leads to a conversation never played, then to the one played least, so nobody is sent to one shop again and again', () => {
    const pack = town();
    const s = mkState({ chapter: 2 });
    const at = (konbini: GameState['runs'][string] | null, cafe: GameState['runs'][string] | null) =>
      pin(nextBestGoal(pack, { ...s, runs: { ...(konbini ? { konbini } : {}), ...(cafe ? { cafe } : {}) } }, mkView()) ?? undefined);
    expect(nextBestGoal(pack, s, mkView())).toMatchObject({ kind: 'objective', id: 's2', pin: { friend: 'tanaka' } });
    expect(at(mkRun({ stars: 1 }), null)).toBe('cook');
    expect(at(mkRun({ stars: 1 }), mkRun({ stars: 1 }))).toBe('tanaka');
    expect(at(mkRun({ count: 2, stars: 1 }), mkRun({ stars: 1 }))).toBe('cook');
    // as often: the one with fewer stars
    expect(at(mkRun({ stars: 3 }), mkRun({ stars: 1 }))).toBe('cook');
  });

  it('a goal for stars leads only to conversations that still lack them', () => {
    const pack = town({ chapters: [chapter(1, [obj('st', { k: 'stars', atLeast: 2, n: 3 })])] });
    const s = { ...fresh(), runs: { konbini: mkRun({ stars: 2 }), cafe: mkRun({ count: 4, stars: 1 }), park: mkRun({ stars: 3 }) } };
    expect(nextBestGoal(pack, s, mkView())).toMatchObject({ id: 'st', pin: { friend: 'cook' } });
  });

  it('a goal that needs hearts leads to a friend not talked with today, and steps back once all have been seen', () => {
    const pack = town({ chapters: [chapter(1, [obj('h', { k: 'hearts_count', atLeast: 3, n: 1 })])] });
    const met = (over: Partial<GameState['friends'][string]> = {}) => ({ ...friendAt(apFor(1)), met: true, ...over });
    const s = { ...fresh(), clock: { ...fresh().clock, dayIndex: 4 }, friends: { tanaka: met(), mio: met({ ap: apFor(2) }) } } as GameState;
    expect(nextBestGoal(pack, s, mkView())).toMatchObject({ id: 'h', pin: { friend: 'mio' } });
    const one = { ...s, friends: { ...s.friends, mio: met({ ap: apFor(2), talkDay: 4 }) } };
    expect(pin(nextBestGoal(pack, one, mkView()) ?? undefined)).toBe('tanaka');
    // everybody seen: something else first (here a dream or practice), the goal itself without a pin
    const all = { ...one, runs: { park: mkRun({ stars: 1 }) }, friends: { ...one.friends, tanaka: met({ talkDay: 4 }) } };
    const goals = nextBestGoals(pack, all, mkView());
    expect(goals.find((x) => x.id === 'h')).toEqual({ kind: 'objective', id: 'h', text: g('h') });
    // a friend the player has not met yet is not somebody to go to
    expect(nextBestGoals(pack, { ...s, friends: {} }, mkView()).find((x) => x.id === 'h')?.pin).toBeUndefined();
  });

  it('a present with an empty bag leads to the shop that sells what the friend likes, then back to the friend', () => {
    const food = (id: string, extra: Partial<MenuItem> = {}): MenuItem => ({ id: `cafe:${id}`, shop: 'cafe', slot: 'food', option: id, name: { ja: id, ...g(id) }, price: 300, cat: 'food', tags: [], ...extra }) as MenuItem;
    const base = town();
    const pack: GamePack = {
      ...base,
      menu: [food('soup', { giftable: false }), food('cake'), food('pie')],
      friends: FRIENDS.map((f) => (f.id === 'mio' ? { ...f, loves: ['pie'] } : f)),
      scenarioMeta: SCENARIOS.map((m) => (m.id === 'cafe' ? { ...m, shop: { ...m.shop!, itemMap: { soup: 'cafe:soup', cake: 'cafe:cake', pie: 'cafe:pie' } } } : m)),
      chapters: [chapter(1, [obj('p', { k: 'gift', friend: 'mio', n: 1 }, { pin: { friend: 'mio' } })])],
    };
    const empty = { ...fresh(), owned: {} };
    expect(nextBestGoal(pack, empty, mkView())).toEqual({ kind: 'objective', id: 'p', text: g('p'), pin: { friend: 'cook' }, buy: { item: 'cafe:pie', shop: 'cafe' } });
    // soup cannot be handed over, so it does not count
    const soup = { ...empty, owned: { 'cafe:soup': { qty: 1 } } } as unknown as GameState;
    expect(nextBestGoal(pack, soup, mkView())?.buy).toBeDefined();
    const cake = { ...empty, owned: { 'cafe:cake': { qty: 1 } } } as unknown as GameState;
    expect(nextBestGoal(pack, cake, mkView())).toEqual({ kind: 'objective', id: 'p', text: g('p'), pin: { friend: 'mio' } });
  });

  it('bonus goals come after the story, the dream and the daily goals, and before "practise again"', () => {
    const pack = town();
    const s = { ...mkState({ chapter: 2 }), runs: { konbini: mkRun({ stars: 1 }) } };
    const goals = nextBestGoals(pack, s, mkView());
    const kinds = goals.map((x) => x.kind);
    expect(kinds[0]).toBe('objective');
    expect(kinds.lastIndexOf('objective')).toBeLessThan(kinds.indexOf('bonus'));
    expect(kinds.indexOf('bonus')).toBeLessThan(kinds.indexOf('practice'));
    expect(goals.filter((x) => x.kind === 'bonus').map((x) => x.id)).toEqual(['x1', 'x2', 'x3']);
  });
});
