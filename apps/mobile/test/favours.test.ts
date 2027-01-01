// The favour of the day on the screens (docs/GAME_DESIGN.md §11.7; the rules are tested in packages/content/test/favours.test.ts, the conversations
// in packages/engine/test/favours.test.ts): the friend's row in the Talk list and its lock, the badge over the friend, the goal card, the card in
// Quests, the line in the debrief and the word on the street, in every town that has favours; none of them in Sakura-chō.
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement, type ReactElement } from 'react';
import type { DerivedEvent, FavourState, GameState } from '@lw/game';
import { putSaved, wipeSaved } from './_fakeStorage';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  wipeSaved();
  vi.resetModules();
});

const TODAY = '2030-01-16';
const DAY = 40;
const FREE = 9;
const html = (el: ReactElement) => renderToStaticMarkup(el);
/** the visible text of markup: a number wrapped for left-to-right does not split a sentence */
const text = (markup: string) => markup.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

async function learn(target: string) {
  if (target !== 'ja') putSaved('lw.target', target);
  const [{ PACK }, sync, logic, game, { gameView }, { SCENARIOS }, { useStore }, { useGame }, { useUi }, bridge, { Quests }, { FavourStrip }, { TrackerCard }, { characterById, displayName }, { spawnOf }] = await Promise.all([
    import('../src/game/pack'),
    import('../src/game/worldSync'),
    import('../src/game/favourLogic'),
    import('@lw/game'),
    import('../src/game/selectors'),
    import('../src/target'),
    import('../src/store'),
    import('../src/game/gameStore'),
    import('../src/ui'),
    import('../src/game/bridge'),
    import('../src/screens/Quests'),
    import('../src/components/game/Favour'),
    import('../src/components/game/TrackerCard'),
    import('../src/content'),
    import('../src/game/town'),
  ]);
  const avatar = characterById(PACK.friends[0]!.id)!.avatar;
  const profile = { name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar, createdAt: '2030-01-15T00:00:00.000Z' };
  const view = gameView({ vocab: [], discovered: [], lessonsDone: [], streak: { days: 0 }, profile } as unknown as Parameters<typeof gameView>[0]);
  const scenarios = new Set(SCENARIOS.map((s) => s.id));
  const env = (state: GameState) => ({ pack: PACK, state, view, scenarios, lessons: new Set<string>() });
  const base = game.createGameState(PACK, new Date(`${TODAY}T12:00:00`).getTime());
  /** a player in chapter `n` (everything before it done) who knows the three friends, with this favour */
  const at = (n: number, favour?: Partial<FavourState> & { id: string }, over: Partial<GameState> = {}): GameState => {
    const before = PACK.chapters.filter((c) => c.n < n);
    return {
      ...base,
      clock: { ...base.clock, dayIndex: DAY, lastLocalDate: TODAY },
      chapter: { ...base.chapter, n, began: { dayIndex: DAY, activeDays: DAY }, done: Object.fromEntries(before.flatMap((c) => c.objectives.map((o) => [o.id, 'd1']))), completed: before.map((c) => c.n) },
      beats: before.flatMap((c) => [c.beats.open, c.beats.close]),
      friends: Object.fromEntries(PACK.friends.map((f) => [f.id, { ...game.emptyFriend(0), met: true }])),
      // the story's conversations of the chapters before this one have been played
      runs: Object.fromEntries(Object.values(PACK.interactions).flat().filter((i) => i.story && before.some((c) => c.objectives.some((o) => 'id' in o.pred && o.pred.id === i.scenarioId))).map((i) => [i.scenarioId!, { count: 1 }])) as unknown as GameState['runs'],
      ...(favour ? { favour: { day: DAY, step: 0, done: 0, recent: [favour.id], ...favour } } : {}),
      ...over,
    };
  };
  /** the screens read the stores; React's server render reads their first state */
  const show = (state: GameState, lang: 'en' | 'ar' = 'en') => {
    useGame.getState().setGame(state);
    useStore.setState({ profile: profile as never, ready: true, uiLang: lang });
    for (const store of [useGame, useStore, useUi] as unknown as Array<{ getInitialState(): object; getState(): object }>) Object.assign(store.getInitialState(), store.getState());
  };
  const quests = (state: GameState, lang: 'en' | 'ar', tab: 'today' | 'story' = 'today') => {
    useUi.setState({ args: { quests: { tab } } });
    show(state, lang);
    return html(createElement(Quests));
  };
  const keeper = (shop: string) => PACK.scenarioMeta.find((m) => m.kind === 'shop' && m.shop?.shopId === shop && Object.values(PACK.interactions).some((l) => l.some((i) => i.scenarioId === m.id)));
  return { PACK, SCENARIOS, at, env, view, game, useStore, useGame, useUi, show, quests, keeper, FavourStrip, TrackerCard, characterById, displayName, spawnOf, ...sync, ...logic, ...bridge };
}

describe.each(['es', 'nl', 'de', 'ru'])('the favours on the screens, learning %s', (target) => {
  it('the friend’s row: open to ask, locked with what to buy, open again to hand it over, gone when it is done; nobody else has one', async () => {
    const g = await learn(target);
    const list = g.PACK.favours!.list;
    expect(list.length).toBeGreaterThanOrEqual(15);
    for (const def of list) {
      const rows = (step: 0 | 1 | 2 | 3, who: string = def.friend) => g.interactionRows(g.env(g.at(FREE, { id: def.id, step })), who);
      expect(rows(0)[0], def.id).toMatchObject({ it: { id: g.FAVOUR_ROW_ID, scenarioId: def.asks }, lock: null });
      expect(rows(1)[0], def.id).toMatchObject({ it: { id: g.FAVOUR_ROW_ID }, lock: { note: def.buy } });
      expect(rows(2)[0], def.id).toMatchObject({ it: { id: g.FAVOUR_ROW_ID, scenarioId: def.takes }, lock: null });
      expect(rows(3).some((r) => r.it.id === g.FAVOUR_ROW_ID), def.id).toBe(false);
      // what the row says is the conversation's own name, in both languages
      for (const step of [0, 2] as const) for (const lang of ['en', 'ar'] as const) expect(rows(step)[0]!.it.label[lang].length, def.id).toBeGreaterThan(4);
      for (const f of g.PACK.friends) if (f.id !== def.friend) expect(rows(0, f.id).some((r) => r.it.id === g.FAVOUR_ROW_ID), `${def.id}: ${f.id}`).toBe(false);
    }
  });

  it('the story’s conversation that waits comes before it, everything else after it', async () => {
    const g = await learn(target);
    // Chapter 7 begins with an invitation: the friend who gets it may need something on the same day
    const asked = g.PACK.friends.map((f) => f.id).find((id) => g.interactionRows(g.env(g.at(7)), id)[0]?.it.story)!;
    const def = g.PACK.favours!.list.find((x) => x.friend === asked)!;
    const rows = g.interactionRows(g.env(g.at(7, { id: def.id })), asked);
    expect(rows[0]!.it.story).toBe(true);
    expect(rows[1]!.it.id).toBe(g.FAVOUR_ROW_ID);
    expect(rows.slice(2).every((r) => r.it.id !== g.FAVOUR_ROW_ID)).toBe(true);
    expect(rows.length).toBeGreaterThan(2);
  });

  it('the badge over the friend says there is something new, also when this favour was done before', async () => {
    const g = await learn(target);
    const def = g.PACK.favours!.list[0]!;
    const who = g.characterById(def.friend)!;
    const played = Object.fromEntries(Object.values(g.PACK.interactions[def.friend]!).flatMap((i) => (i.scenarioId ? [[i.scenarioId, { count: 1 }]] : [])).concat([[def.asks, { count: 2 }], [def.takes, { count: 2 }]])) as unknown as GameState['runs'];
    const badge = (step: 0 | 1 | 2 | 3) => g.npcBadge(g.env(g.at(FREE, { id: def.id, step }, { runs: played })), who, {}, []);
    expect([badge(0), badge(1), badge(2), badge(3)]).toEqual(['new', 'done', 'new', 'done']);
  });

  it('after the story the goal card leads to it: to the friend, to the shop, back to the friend', async () => {
    const g = await learn(target);
    for (const def of g.PACK.favours!.list) {
      const shop = g.PACK.menu.find((m) => m.id === def.item)!.shop;
      const seller = Object.keys(g.PACK.interactions).find((id) => g.PACK.interactions[id]!.some((i) => i.scenarioId === g.keeper(shop)!.id))!;
      const goal = (step: 0 | 1 | 2 | 3) => g.favourGoal(g.PACK, g.at(FREE, { id: def.id, step }), g.view);
      const first = g.game.nextBestGoals(g.PACK, g.at(FREE, { id: def.id }), g.view)[0]!;
      expect(first.kind, def.id).toBe('favour');
      expect(g.goalTarget(goal(0))).toEqual({ t: 'npc', id: def.friend });
      expect(g.goalTarget(goal(1)), def.id).toEqual({ t: 'npc', id: seller });
      expect(g.goalTarget(goal(2))).toEqual({ t: 'npc', id: def.friend });
      expect(goal(3)).toBeNull();
      expect(goal(1)!.text).toEqual(def.buy);
      expect(goal(2)!.text).toEqual(def.bring);
      // both stand somewhere on the street, so the walk there has an end
      for (const id of [def.friend, seller]) expect(g.spawnOf(id), id).toBeTruthy();
    }
  });

  it('the goal card names the shopkeeper, and the friend only once (the goal says the name already)', async () => {
    const g = await learn(target);
    for (const lang of ['en', 'ar'] as const)
      for (const def of g.PACK.favours!.list.slice(0, 6)) {
        const friend = g.characterById(def.friend)!;
        for (const step of [0, 1, 2] as const) {
          const state = g.at(FREE, { id: def.id, step });
          g.show(state, lang);
          const goal = g.favourGoal(g.PACK, state, g.view)!;
          const out = text(html(createElement(g.TrackerCard, { goal, onGo: () => undefined })));
          expect(out, def.id).toContain(goal.text[lang]);
          const times = (name: string) => out.split(name).length - 1;
          if (step === 1) expect(times(g.displayName(g.characterById(goal.pin!.friend!)!, lang)), `${def.id}: ${out}`).toBe(1);
          else {
            expect(times(g.firstName(friend, lang)), `${def.id}: ${out}`).toBe(1);
            expect(times(g.displayName(friend, lang)), `${def.id}: ${out}`).toBe(0);
          }
        }
      }
  });

  it('Quests: who asks, then the three steps with a way to whoever is next, then done; what is wanted stays the friend’s to say', async () => {
    const g = await learn(target);
    const def = g.PACK.favours!.list[1]!;
    for (const lang of ['en', 'ar'] as const) {
      const card = (step: 0 | 1 | 2 | 3, done = 0, tab: 'today' | 'story' = 'today', n = FREE) => g.quests(g.at(n, { id: def.id, step, done }), lang, tab);
      const steps = (out: string) => [...out.matchAll(/data-favour-step="(\w+)" data-done="(\d)"/g)].map((m) => m[1]! + m[2]!);
      const fresh = card(0);
      expect(fresh).toContain('data-favour="0"');
      expect(steps(fresh)).toEqual(['ask0']);
      expect(text(fresh)).toContain(g.PACK.favours!.ask[def.friend]![lang]);
      expect(text(fresh)).not.toContain(def.buy[lang]);
      expect(fresh).toContain('data-act="favour-walk"');
      expect(fresh).not.toContain('data-favours=');
      expect(steps(card(1))).toEqual(['ask1', 'buy0']);
      expect(text(card(1))).toContain(def.buy[lang]);
      // (what it cost is for the till to say)
      expect(text(card(1))).not.toContain(def.bring[lang]);
      expect(steps(card(2))).toEqual(['ask1', 'buy1', 'bring0']);
      expect(text(card(2))).toContain(def.bring[lang]);
      const over = card(3, 4);
      expect(over).toContain('data-favour="done"');
      expect(steps(over)).toEqual(['ask1', 'buy1', 'bring1']);
      expect(over).toContain('data-favours="4"');
      expect(over).not.toContain('data-act="favour-walk"');
      // in the chapters it stands over the daily goals only; after the story it is what the Story tab goes on with
      expect(card(0, 0, 'today', 3)).toContain('data-favour="0"');
      expect(card(0, 0, 'story', 3)).not.toContain('data-favour=');
      expect(card(0, 0, 'story')).toContain('data-favour="0"');
    }
    // (none yet: a player in the first chapter)
    expect(g.quests(g.at(1), 'en')).not.toContain('data-favour=');
  });

  it('the debrief says what comes next, and in the end what the friend gave', async () => {
    const g = await learn(target);
    const def = g.PACK.favours!.list[0]!;
    const strip = (step: 1 | 2 | 3, derived: DerivedEvent[], lang: 'en' | 'ar' = 'en') => {
      g.show(g.at(FREE, { id: def.id, step }), lang);
      return html(createElement(g.FavourStrip, { data: { derived } as never }));
    };
    const name = g.firstName(g.characterById(def.friend)!, 'en');
    const promised = strip(1, [{ t: 'favour_step', id: def.id, step: 1 }]);
    expect(promised).toContain('data-favour-news="next"');
    expect(text(promised)).toContain(def.buy.en);
    expect(text(strip(1, [{ t: 'favour_step', id: def.id, step: 1 }], 'ar'))).toContain(def.buy.ar);
    expect(text(strip(2, [{ t: 'favour_step', id: def.id, step: 2 }]))).toContain(def.bring.en);
    const paid = g.PACK.menu.find((m) => m.id === def.item)!.price + g.PACK.favours!.tip;
    const done = text(strip(3, [{ t: 'favour_done', id: def.id, friendId: def.friend, paid, treat: false }]));
    expect(done).toContain(target === 'ru' ? `${paid / 100}`.slice(0, 2) : (paid / 100).toFixed(2).replace('.', done.includes(',') ? ',' : '.'));
    expect(done).toMatch(target === 'ru' ? /₽/ : /€/);
    expect(done).not.toMatch(/[¥{}]/);
    const treat = text(strip(3, [{ t: 'favour_done', id: def.id, friendId: def.friend, paid: 0, treat: true }]));
    expect(treat).toContain(name);
    expect(treat).not.toMatch(/[¥€₽{}]/);
    // any other conversation: nothing
    expect(strip(1, [])).toBe('');
  });

  it('the street says in the morning who needs something, once it is in sight; not when the player has heard it already', async () => {
    const g = await learn(target);
    g.resetBridgeForTests();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${TODAY}T09:00:00`));
    vi.stubGlobal('window', { __world: null });
    const texts: string[] = [];
    const off = g.useStore.subscribe((st, prev) => {
      if (!st.toast || st.toast === prev.toast) return;
      texts.push(st.toast.text);
      const { id } = st.toast;
      setTimeout(() => g.useStore.setState((x) => (x.toast?.id === id ? { toast: null } : {})), 2300);
    });
    const morning = (heard: boolean) => {
      texts.length = 0;
      const last = g.PACK.favours!.list[0]!;
      const s = g.at(FREE, { id: last.id, step: 3, day: DAY - 1, done: 1 });
      g.show({ ...s, clock: { ...s.clock, dayIndex: DAY, lastLocalDate: '2030-01-15' } });
      g.useStore.setState({ screen: 'world', toast: null });
      vi.stubGlobal('window', { __world: null });
      g.dispatch({ t: 'day_observed', nowMs: Date.now() });
      const now = g.useGame.getState().favour!;
      expect(now).toMatchObject({ step: 0, done: 1 });
      expect(now.id).not.toBe(last.id);
      vi.advanceTimersByTime(6000);
      const who = g.PACK.favours!.list.find((x) => x.id === now.id)!.friend;
      const said = `${g.firstName(g.characterById(who)!, 'en')} needs something today.`;
      expect(texts).not.toContain(said);
      if (heard) g.useGame.getState().setGame({ ...g.useGame.getState(), favour: { ...now, step: 1 } });
      vi.stubGlobal('window', { __world: {} });
      vi.advanceTimersByTime(12_000);
      return texts.filter((x) => x === said).length;
    };
    expect(morning(false)).toBe(1);
    expect(morning(true)).toBe(0);
    off();
  });
});

it('Sakura-chō has none of it', async () => {
  const g = await learn('ja');
  const s = g.at(8);
  for (const id of Object.keys(g.PACK.interactions)) expect(g.interactionRows(g.env(s), id).some((r) => r.it.id === g.FAVOUR_ROW_ID), id).toBe(false);
  expect(g.favourCard(g.PACK, s, g.view)).toBeNull();
  expect(g.favourGoal(g.PACK, s, g.view)).toBeNull();
  expect(g.quests(s, 'en')).not.toContain('data-favour');
});
