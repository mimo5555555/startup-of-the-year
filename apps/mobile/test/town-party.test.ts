// The street parties of Chapter 7 in the four towns, the app side (docs/GAME_DESIGN.md §11.7): when the street is dressed and who is there, the
// host's row in the Talk list, the toast, the closing beat on the spot, the newcomer who comes with Chapter 8, and the shops' small talk. (On
// Saturdays a finished story in a European town got Sakura-chō's festival: its friends were moved to the park of another town.)
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameState, Pred } from '@lw/game';
import { putSaved, wipeSaved } from './_fakeStorage';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  wipeSaved();
  vi.resetModules();
});

const TUESDAY = '2030-01-15';
const SATURDAY = '2030-01-19';

const TOWNS = [
  { target: 'es', host: 'nadia', guests: ['javi', 'lucia'], asked: 'javi', newcomer: 'giulia', partyDay: SATURDAY, fireworks: true, bakery: 'mad_panaderia' },
  { target: 'nl', host: 'noor', guests: ['daan', 'sanne'], asked: 'daan', newcomer: 'tiago', partyDay: '2030-04-27', fireworks: false, bakery: 'ams_kaas' },
  { target: 'de', host: 'jonas', guests: ['kofi', 'lena'], asked: 'kofi', newcomer: 'camila', partyDay: SATURDAY, fireworks: true, bakery: 'berlin_bakery' },
  { target: 'ru', host: 'leila', guests: ['misha', 'anya'], asked: 'misha', newcomer: 'arman', partyDay: SATURDAY, fireworks: true, bakery: 'mos_bulochnaya' },
] as const;

async function learn(target: string) {
  if (target !== 'ja') putSaved('lw.target', target);
  const [{ PACK }, sync, fest, regulars, content, game, { gameView }, { SCENARIOS }, { TOWN }] = await Promise.all([
    import('../src/game/pack'),
    import('../src/game/worldSync'),
    import('../src/game/festivalSync'),
    import('../src/game/regulars'),
    import('@lw/content'),
    import('@lw/game'),
    import('../src/game/selectors'),
    import('../src/target'),
    import('../src/game/town'),
  ]);
  const view = gameView({ vocab: [], discovered: [], lessonsDone: [], streak: { days: 0 }, profile: { name: 'Sam', level: 'A1', goal: 'travel', age: 'adults', createdAt: '2030-01-15T00:00:00.000Z' } } as unknown as Parameters<typeof gameView>[0]);
  const scenarios = new Set(SCENARIOS.map((s) => s.id));
  const env = (state: GameState) => ({ pack: PACK, state, view, scenarios, lessons: new Set<string>() });
  const base = game.createGameState(PACK, new Date(`${TUESDAY}T12:00:00`).getTime());
  /** a save in chapter `n` with these goals filed, on this date */
  const at = (n: number, done: string[] = [], date = TUESDAY, over: Partial<GameState> = {}): GameState => ({
    ...base,
    clock: { ...base.clock, dayIndex: 40, lastLocalDate: date },
    chapter: { ...base.chapter, n, began: { dayIndex: 40, activeDays: 40 }, done: Object.fromEntries(done.map((id) => [id, 'd1'])), completed: PACK.chapters.filter((c) => c.n < n).map((c) => c.n) },
    ...over,
  });
  return { PACK, TOWN, SCENARIOS, at, env, view, content, game, ...sync, ...fest, ...regulars };
}

/** A stand-in world that records what the app asks of it. */
function fakeWorld() {
  const calls: string[] = [];
  let on = false;
  const present = new Map<string, boolean>();
  const known: Record<string, unknown> = {
    calls,
    present,
    setFestival: (x: boolean) => (calls.push(`festival:${x}`), (on = x)),
    isFestival: () => on,
    setFestivalGuests: (ids: string[]) => calls.push(`guests:${ids.join(',')}`),
    fireworks: (x: boolean) => calls.push(`fireworks:${x}`),
    teleportNear: (id: string) => calls.push(`near:${id}`),
    walkTo: (x: number, z: number) => calls.push(`walk:${x},${z}`),
    placeAt: (x: number, z: number, h: number) => calls.push(`place:${x},${z},${h}`),
    setActive: (x: boolean) => calls.push(`active:${x}`),
    setNpcPresent: (id: string, x: boolean) => present.set(id, x),
  };
  // whatever else `syncWorld` sets (shutters, badges, the avatar) is of no interest here
  return new Proxy(known, { get: (t, k) => (k in t ? t[k as string] : () => undefined) }) as unknown as { calls: string[]; present: Map<string, boolean>; isFestival(): boolean } & never;
}

describe.each(TOWNS)('the party, learning $target', ({ target, host, guests, asked, newcomer, partyDay, fireworks, bakery }) => {
  const needsOf = (g: Awaited<ReturnType<typeof learn>>) => g.game.partyNeeds(g.PACK.party!, g.PACK.chapters.find((c) => c.n === 7)!).map((o) => o.id);

  it('dresses the street and brings the three friends once everything is ready, whatever the day; never by Sakura-chō’s rules', async () => {
    const g = await learn(target);
    const ready = needsOf(g);
    expect(g.festivalWanted(g.PACK, g.at(7, ready))).toEqual({ on: true, guests: [host, ...guests] });
    // Sakura-chō's festival opens on the second play day of Chapter 7, and on every Saturday after it
    expect(g.content.festivalOpen(g.at(7, [], SATURDAY))).toBe(true);
    expect(g.festivalWanted(g.PACK, g.at(7, [], SATURDAY))).toEqual({ on: false, guests: [] });
    const w = fakeWorld();
    g.syncWorld(w, g.env(g.at(7)), { completed: {}, lessonsDone: [] });
    expect(w.calls).toEqual([]);
    g.syncWorld(w, g.env(g.at(7, ready)), { completed: {}, lessonsDone: [] });
    expect(w.calls).toEqual([`guests:${[host, ...guests].join(',')}`, 'festival:true']);
  });

  it('the host’s row: a taste of what is coming, then locked with what is missing, then first in the list; afterwards on party days only', async () => {
    const g = await learn(target);
    const party = g.PACK.party!;
    const row = (s: GameState) => g.interactionRows(g.env(s), host).find((r) => r.it.scenarioId === party.scenario);
    expect(row(g.at(5))).toBeUndefined();
    expect(row(g.at(6))?.lock).toEqual({ ch: 7 });
    expect(row(g.at(7))?.lock).toEqual({ note: { en: 'After the invitation and the shopping', ar: 'بعد الدعوة والتسوّق' } });
    const ready = needsOf(g);
    const rows = g.interactionRows(g.env(g.at(7, ready)), host);
    expect(rows[0]).toMatchObject({ lock: null, it: { scenarioId: party.scenario } });
    // over: the ordinary list again, and the party's row back with the party
    const beats = [party.beat];
    expect(row(g.at(8, [...ready], TUESDAY, { beats }))).toBeUndefined();
    expect(row(g.at(9, [...ready], TUESDAY, { beats }))).toBeUndefined();
    expect(row(g.at(9, [...ready], partyDay, { beats }))?.lock).toBeNull();
  });

  it('the invitation comes first in the friend’s list, and after everything else once it has been played', async () => {
    const g = await learn(target);
    const s = g.at(7);
    const rows = g.interactionRows(g.env(s), asked);
    const invite = rows[0]!.it;
    expect(invite.story).toBe(true);
    expect(rows[0]!.lock).toBeNull();
    const played = { ...s, runs: { ...s.runs, [invite.scenarioId!]: { ...(Object.values(s.runs)[0] ?? {}), count: 1 } as never } };
    const after = g.interactionRows(g.env(played), asked).filter((r) => r.it.scenarioId);
    expect(after[0]!.it.id).not.toBe(invite.id);
    expect(after.map((r) => r.it.id)).toContain(invite.id);
    // everything that is not the story's keeps its own order
    const table = (g.PACK.interactions[asked] ?? []).filter((it) => !it.story).map((it) => it.id);
    const rest = after.filter((r) => !r.it.story).map((r) => r.it.id).filter((id) => table.includes(id));
    expect(rest).toEqual(table.filter((id) => rest.includes(id)));
  });

  it('the stage is the host’s conversation', async () => {
    const g = await learn(target);
    const ready = needsOf(g);
    expect(g.festivalRowOf(g.PACK, { t: 'stage' })).toEqual({ characterId: host, scenarioId: g.PACK.party!.scenario });
    expect(g.festivalPlan(g.env(g.at(7)), { t: 'stage' })).toBeNull();
    const plan = g.festivalPlan(g.env(g.at(7, ready)), { t: 'stage' });
    expect(plan && 'scenarioId' in plan ? plan.scenarioId : null).toBe(g.PACK.party!.scenario);
  });

  it('the closing beat plays there: the party stays on, the player beside the host, fireworks where there are some', async () => {
    const g = await learn(target);
    const party = g.PACK.party!;
    expect(g.festivalBeatOf(g.PACK, party.beat)).toEqual({ host, fireworks });
    expect(g.festivalBeatOf(g.PACK, 'b_ch7_close')).toBeNull();
    expect(g.festivalBeatOf(g.PACK, undefined)).toBeNull();
    const w = fakeWorld();
    vi.stubGlobal('window', { __world: w });
    vi.useFakeTimers();
    const s = g.at(8, needsOf(g), TUESDAY, { beats: [party.beat] });
    g.syncFestival(w, g.PACK, s);
    g.festivalBeat(true, g.PACK, { host, fireworks });
    expect(w.isFestival()).toBe(true);
    const spot = g.TOWN.festival!.stage;
    expect(w.calls).toContain(`place:${spot.x},${spot.z},${spot.heading}`);
    vi.advanceTimersByTime(2000);
    expect(w.calls.includes('fireworks:true')).toBe(fireworks);
    // the beat is filed while it plays: the party does not go out behind it
    g.syncFestival(w, g.PACK, s);
    expect(w.isFestival()).toBe(true);
    g.festivalBeat(false, g.PACK, { host, fireworks });
    expect(w.isFestival()).toBe(false);
  });

  it('the newcomer is in town from Chapter 8, with a place to walk to', async () => {
    const g = await learn(target);
    const w = fakeWorld();
    g.syncWorld(w, g.env(g.at(7)), { completed: {}, lessonsDone: [] });
    expect([...w.present]).toEqual([[newcomer, false]]);
    g.syncWorld(w, g.env(g.at(8)), { completed: {}, lessonsDone: [] });
    expect([...w.present]).toEqual([[newcomer, true]]);
    // the goal of the chapter finds them, and the goal card asks the world where they are
    const o = g.PACK.chapters.find((c) => c.n === 8)!.objectives.find((x) => x.pin?.place && g.npcAtPlace(x.pin.place) === newcomer);
    expect(o).toBeDefined();
    expect(g.approachPoint(newcomer)).not.toBeNull();
    const asks: string[] = [];
    vi.stubGlobal('window', { __world: { approachPoint: (id: string) => (asks.push(id), id === newcomer ? null : { x: 1, z: 2 }) } });
    expect(g.approachPoint(newcomer)).toBeNull();
    expect(g.approachPoint(host)).toEqual({ x: 1, z: 2 });
    expect(asks).toEqual([newcomer, host]);
  });

  it('the shops make small talk about the weekend and the season, not about Sakura-chō’s festival or its new places', async () => {
    const g = await learn(target);
    const meta = g.PACK.scenarioMeta.find((m) => m.id === bakery)!;
    expect(meta.kind).toBe('shop');
    for (const day of ['2030-01-19T12:00:00', '2030-07-23T12:00:00']) {
      const topics = g.talkTopics(g.PACK, g.at(9, [], day.slice(0, 10)), meta, new Date(day).getTime(), g.view);
      expect(topics.length).toBeGreaterThan(0);
      // the opening line has words for every one of them
      const sc = g.SCENARIOS.find((x) => x.id === bakery)!;
      const known = sc.nodes[sc.start]!.say.map((v) => (v.when && 'flag' in v.when ? v.when.flag : ''));
      for (const id of topics) expect(known, id).toContain(`talk_${id}`);
    }
  });

  it('says in a toast that the party has begun, and later that it is back, once the street is in sight and its other toasts are gone', async () => {
    const g = await learn(target);
    const { useStore } = await import('../src/store');
    const { useGame } = await import('../src/game/gameStore');
    const { useUi } = await import('../src/ui');
    const { dispatch, resetBridgeForTests } = await import('../src/game/bridge');
    resetBridgeForTests();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${TUESDAY}T12:00:00`));
    vi.stubGlobal('window', { __world: null });
    // (what the Toasts component does: a toast is gone after 2.3 s)
    const texts: string[] = [];
    const off = useStore.subscribe((st, prev) => {
      if (!st.toast || st.toast === prev.toast) return;
      texts.push(st.toast.text);
      const { id } = st.toast;
      setTimeout(() => useStore.setState((x) => (x.toast?.id === id ? { toast: null } : {})), 2300);
    });
    useStore.setState({ uiLang: 'en', screen: 'world', toast: null });
    const ready = needsOf(g);
    const party = g.PACK.party!;
    // the sixteenth purchase is what was missing: made by talking, so the conversation is still on the screen
    const last = g.PACK.chapters.find((c) => c.n === 7)!.objectives.find((o) => o.pred.k === 'purchases')!;
    const n = (last.pred as Extract<Pred, { k: 'purchases' }>).n;
    const s = g.at(7, ready.filter((id) => id !== last.id));
    useGame.getState().setGame({ ...s, stats: { ...s.stats, purchases: n } });
    useUi.setState({ convo: { scenarioId: bakery, characterId: host } as never });
    vi.stubGlobal('window', { __world: {} });
    dispatch({ t: 'day_observed', nowMs: Date.now() });
    expect(g.game.partyOn(g.PACK, useGame.getState())).toBe(true);
    vi.advanceTimersByTime(20_000);
    expect(texts).not.toContain(party.starts.en);
    useUi.setState({ convo: null });
    vi.advanceTimersByTime(8000);
    expect(texts.filter((x) => x === party.starts.en)).toHaveLength(1);
    // back on its day, long after the story: the first event of a session, the 3D world not there yet
    vi.stubGlobal('window', { __world: null });
    const old = g.at(9, g.PACK.chapters.flatMap((c) => c.objectives.map((o) => o.id)), TUESDAY, { beats: g.PACK.chapters.flatMap((c) => [c.beats.open, c.beats.close]) });
    useGame.getState().setGame(old);
    vi.setSystemTime(new Date(`${partyDay}T12:00:00`));
    dispatch({ t: 'day_observed', nowMs: Date.now() });
    vi.advanceTimersByTime(20_000);
    expect(texts).not.toContain(party.back.en);
    vi.stubGlobal('window', { __world: {} });
    vi.advanceTimersByTime(8000);
    expect(texts.filter((x) => x === party.back.en)).toHaveLength(1);
    off();
  });
});
