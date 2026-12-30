// Every conversation of the four European towns as the app plays it (the engine, the shops' own rules and the game's records together), for a player
// who taps the first reply option not said yet. It ends, it sells, and it ticks the story goal that asks for it; and no conversation is held back
// for a scene the town does not have.
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { putSaved, wipeSaved } from './_fakeStorage';

afterEach(() => {
  wipeSaved();
  vi.resetModules();
});

async function town(target: string) {
  putSaved('lw.target', target);
  const bridge = await import('../src/game/bridge');
  const { getGame, useGame } = await import('../src/game/gameStore');
  const { PACK } = await import('../src/game/pack');
  const { useStore } = await import('../src/store');
  const { useUi } = await import('../src/ui');
  const { CHARACTERS, scenarioById } = await import('../src/target');
  const { createConvoGame } = await import('../src/game/convoHooks');
  const { completeFriendFacts, planFriendConvo } = await import('../src/game/friendsLogic');
  const { gameView } = await import('../src/game/selectors');
  const { ConversationSession } = await import('@lw/engine');
  const { BALANCE, evalPred, storyObjectives } = await import('@lw/game');
  await bridge.init();
  useStore.getState().completeOnboarding({ name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar: CHARACTERS[0].avatar, createdAt: '2030-01-15T00:00:00.000Z' });
  const view = () => gameView(useStore.getState());
  /** a player in chapter `n` with enough in the wallet for anything */
  const at = (n: number) => useGame.setState((s) => ({ chapter: { ...s.chapter, n }, wallet: { ...s.wallet, cash: PACK.economy.startCash * 20 } }));
  let id = 0;
  const hooks = (scenarioId: string, characterId: string) => {
    const scenario = scenarioById(scenarioId)!;
    const character = CHARACTERS.find((c) => c.id === characterId)!;
    const sessionId = `s_${(id += 1)}`;
    const friend = planFriendConvo(PACK, getGame(), { scenarioId, characterId }, { nodeIds: Object.keys(scenario.nodes), interests: character.interests, today: new Date() });
    return { scenario, character, sessionId, friend, game: createConvoGame({ pack: PACK, scenarioId, sessionId, state: getGame, view, commit: bridge.dispatch, friend, characterId }) };
  };
  /** The conversation from the first line to the end, then its record in the game. */
  const play = (scenarioId: string, characterId: string) => {
    const { scenario, character, sessionId, friend, game } = hooks(scenarioId, characterId);
    const session = new ConversationSession({
      scenario,
      character,
      l1: 'en',
      profileName: 'Sam',
      topics: [],
      sessionId,
      game: game.hooks,
      flags: game.flags,
      startNode: friend?.startNode,
      recalled: game.recalled,
      policy: BALANCE,
    });
    session.start();
    const said = new Set<string>();
    for (let turn = 0; turn < 30 && !session.ended; turn++) {
      const options = session.suggestions().map((o) => o.written);
      const i = Math.max(
        0,
        options.findIndex((o) => !said.has(o)),
      );
      said.add(options[i]);
      session.pickSuggestion(i);
    }
    const facts = session.facts({ mode: 'guided', prepared: false });
    bridge.dispatch({ t: 'conversation_done', facts: friend ? completeFriendFacts(friend, facts, session.stepsDone) : facts });
    return { ended: session.ended, said: [...said], bought: game.purchases.length };
  };
  const holderOf = (scenarioId: string) => Object.entries(PACK.interactions).find(([, rows]) => rows.some((r) => r.scenarioId === scenarioId))![0];
  return { PACK, at, play, hooks, holderOf, getGame, view, useUi, startConversation: bridge.startConversation, evalPred, storyObjectives };
}

describe.each(['es', 'nl', 'de', 'ru'])('the conversations of the town, learning %s', (target) => {
  it('each story goal that asks for a conversation is met by having it, the first reply option every time', async () => {
    const { PACK, at, play, holderOf, getGame, view, evalPred, storyObjectives } = await town(target);
    let n = 0;
    for (const c of PACK.chapters)
      for (const o of storyObjectives(c)) {
        if (o.pred.k !== 'scenario') continue;
        at(c.n);
        const { ended, said } = play(o.pred.id, o.pin?.friend ?? holderOf(o.pred.id));
        expect(ended, `${o.id}: ${o.pred.id} ends (${said.join(' / ')})`).toBe(true);
        expect(evalPred(o.pred, getGame(), { pack: PACK, view: view() }), `${o.id}: ${o.pred.id} counts (${said.join(' / ')})`).toBe(true);
        n += 1;
      }
    expect(n).toBeGreaterThanOrEqual(10);
  });

  it('every shop sells something in its conversation', async () => {
    const { PACK, at, play, holderOf } = await town(target);
    const shops = PACK.scenarioMeta.filter((m) => m.shop);
    expect(shops.length).toBeGreaterThanOrEqual(6);
    for (const m of shops) {
      at(6);
      const { ended, said, bought } = play(m.id, holderOf(m.id));
      expect([m.id, ended, bought > 0], said.join(' / ')).toEqual([m.id, true, true]);
    }
  });

  it('in every chapter and in Free Walk a conversation opens when it is asked for', async () => {
    const { PACK, at, holderOf, useUi, startConversation } = await town(target);
    for (const n of [1, 2, 3, 4, 5, 6, 9])
      for (const m of PACK.scenarioMeta.filter((x) => x.shop)) {
        at(n);
        useUi.getState().clearRequests();
        startConversation({ scenarioId: m.id, characterId: holderOf(m.id) });
        const { convo, beats } = useUi.getState();
        expect([n, m.id, convo?.scenarioId, beats]).toEqual([n, m.id, m.id, []]);
      }
  });

  it('where a shop haggles, it haggles over everything it sells', async () => {
    const { PACK, at, hooks, holderOf } = await town(target);
    const shops = PACK.scenarioMeta.filter((m) => m.shop && PACK.rules.negotiation[m.shop.shopId]);
    expect(shops.map((m) => m.id)).toEqual(target === 'de' ? ['berlin_flohmarkt'] : []);
    at(3);
    for (const m of shops)
      for (const option of Object.keys(m.shop!.itemMap)) {
        const slotIds = { [m.shop!.itemSlot!]: option };
        const { game } = hooks(m.id, holderOf(m.id));
        const before = game.hooks.vars(slotIds, {}).total;
        expect(before, option).toBeDefined();
        expect(game.hooks.intent!('haggle', { slotIds, assisted: true }).ok, option).toBe(true);
        expect(game.hooks.vars(slotIds, {}).total, `${option} is cheaper now`).not.toEqual(before);
      }
  });
});
