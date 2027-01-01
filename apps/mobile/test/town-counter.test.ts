// The counter of the European towns with the game's own prices, purse and receipt (apps/mobile/src/game/convoHooks.ts): what is asked about is not
// bought, a second thing comes on top of the first or in its place, how many or how much stays with its own thing, and all of it is one receipt.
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
  const { CHARACTERS, scenarioById } = await import('../src/target');
  const { createConvoGame } = await import('../src/game/convoHooks');
  const { gameView } = await import('../src/game/selectors');
  const { ConversationSession } = await import('@lw/engine');
  const { BALANCE } = await import('@lw/game');
  await bridge.init();
  useStore.getState().completeOnboarding({ name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar: CHARACTERS[0].avatar, createdAt: '2030-01-15T00:00:00.000Z' } as never);
  useGame.setState((s) => ({ wallet: { ...s.wallet, cash: PACK.economy.startCash * 20 } }));
  const priceOf = (id: string): number => (PACK.items.find((i) => i.id === id) ?? PACK.menu.find((m) => m.id === id))!.price;
  let n = 0;
  /** says these sentences one after the other, and tells what was answered, what was bought and what it cost the purse */
  const talk = (scenarioId: string, said: string[]) => {
    const scenario = scenarioById(scenarioId)!;
    const sessionId = `s_${(n += 1)}`;
    const game = createConvoGame({ pack: PACK, scenarioId, sessionId, state: getGame, view: () => gameView(useStore.getState()), commit: bridge.dispatch, characterId: scenario.characterId });
    const session = new ConversationSession({
      scenario,
      character: CHARACTERS.find((c) => c.id === scenario.characterId)!,
      l1: 'en',
      profileName: 'Sam',
      topics: [],
      sessionId,
      game: game.hooks,
      flags: { ...game.flags, adult: true },
      policy: BALANCE,
    });
    session.start();
    const before = getGame().wallet.cash;
    const answers = said.map((text) => {
      const r = session.submit({ text, mode: 'typed_ja' });
      return { kind: r.character.kind, line: r.character.line.written, bought: game.purchases.length };
    });
    const lines = game.purchases.flatMap((p) => p.receipt.lines.map((l) => [l.ref, l.qty] as const));
    return { answers, lines, ended: session.ended, total: game.purchases.reduce((a, p) => a + p.receipt.total, 0), spent: before - getGame().wallet.cash, receipts: game.purchases.length };
  };
  return { PACK, priceOf, talk };
}

type Bought = Record<string, number>;
const TALKS: Record<string, Array<[what: string, scenario: string, said: string[], bought: Bought]>> = {
  es: [
    ['a second thing on top, after its price', 'mad_bar', ['Un café con leche, por favor.', '¿Cuánto cuesta la tortilla?', '¿Y la tostada?', 'Me la llevo.', 'En efectivo.'], { 'bar:cafe': 1, 'bar:tostada': 1 }],
    ['how many of each', 'mad_bar', ['Dos cafés con leche, por favor.', 'Un zumo de naranja, por favor.', 'Nada más.', 'En efectivo.'], { 'bar:cafe': 2, 'bar:zumo': 1 }],
    ['how much of each', 'mad_mercado', ['Un kilo de naranjas, por favor.', 'Medio kilo de tomates, por favor.', 'Nada más.', 'En efectivo.'], { 'mercado:naranjas': 2, 'mercado:tomates': 1 }],
    ['what was never weighed is not paid', 'mad_mercado', ['Naranjas, por favor.', 'Mejor tomates.', 'Un kilo.', 'Nada más.', 'En efectivo.'], { 'mercado:tomates': 2 }],
    ['one piece of clothing, the last one named', 'mad_ropa', ['Una camiseta azul, la M, por favor.', 'Mejor un abrigo.', 'La L.', 'En negro.', 'Me lo llevo.', 'En efectivo.'], { mad_coat: 1 }],
  ],
  nl: [
    ['a second thing on top, after its price', 'ams_cafe', ['Een koffie, graag.', 'Wat kost een thee?', 'Ik neem het.', 'Dat is alles.', 'Contant.'], { 'cafe:koffie': 1, 'cafe:thee': 1 }],
    ['how much of each', 'ams_kaas', ['Een pond oude kaas, graag.', 'En een half pond jonge kaas, graag.', 'Contant.'], { 'kaas:oud': 2, 'kaas:jong': 1 }],
    ['one piece of clothing, the last one named', 'ams_kleding', ['Een T-shirt in het blauw, maat M, graag.', 'Een jas, graag.', 'Maat L.', 'In het zwart.', 'Ik neem hem.', 'Contant.'], { ams_coat: 1 }],
    ['the second round is on the house', 'ams_kroeg', ['Een cola, graag.', 'Ja, graag.', 'Proost!', 'Nog een cola, graag.', 'De rekening, graag.', 'Met pin.'], { 'bruincafe:cola': 1, 'bruincafe:bitterballen': 1 }],
  ],
  de: [
    ['a second thing on top, after its price', 'berlin_bakery', ['Zwei Brötchen, bitte.', 'Was kostet ein Croissant?', 'Das nehme ich.', 'Das ist alles.', 'Zum Mitnehmen.', 'Bar.'], { 'bakery:broetchen': 2, 'bakery:croissant': 1 }],
    ['another thing instead', 'berlin_bakery', ['Eine Brezel, bitte.', 'Keine Brezel, ein Croissant.', 'Das ist alles.', 'Zum Mitnehmen.', 'Bar.'], { 'bakery:croissant': 1 }],
    ['one piece of clothing, the last one named', 'berlin_kleidung', ['Ein T-Shirt in Blau, Größe M, bitte.', 'Lieber einen Mantel.', 'In L.', 'In Schwarz.', 'Den nehme ich.', 'Bar.'], { berlin_coat: 1 }],
  ],
  ru: [
    ['a second thing on top, after its price', 'mos_kofeinya', ['Капучино, пожалуйста.', 'Сколько стоит круассан?', 'Беру.', 'Наличными.'], { 'kofeinya:kapuchino': 1, 'kofeinya:kruassan': 1 }],
    ['another thing instead', 'mos_kofeinya', ['Латте, пожалуйста.', 'Не латте, а чай.', 'Это всё.', 'Наличными.'], { 'kofeinya:chai': 1 }],
    ['one piece of clothing, the last one named', 'mos_odezhda', ['Синюю футболку, размер М, пожалуйста.', 'Лучше пальто.', 'Размер L.', 'Чёрное.', 'Беру.', 'Наличными.'], { mos_coat: 1 }],
  ],
};

describe.each(Object.entries(TALKS))('the counter, learning %s', (target, talks) => {
  it('sells what was asked for, on one receipt', async () => {
    const { priceOf, talk } = await town(target);
    for (const [what, scenario, said, bought] of talks) {
      const r = talk(scenario, said);
      expect(r.answers.filter((a) => a.kind === 'fallback').map((a) => a.line), what).toEqual([]);
      expect(r.ended, what).toBe(true);
      expect(Object.fromEntries(r.lines), what).toEqual(bought);
      const sum = Object.entries(bought).reduce((a, [id, qty]) => a + priceOf(id) * qty, 0);
      expect([r.receipts, r.total, r.spent], what).toEqual([1, sum, sum]);
      // nothing is taken before the money is on the counter
      expect(r.answers.slice(0, -1).every((a) => a.bought === 0), what).toBe(true);
    }
  });
});

it('tells the price of a thing, of two, of an amount, and of all so far, in the money of the town', async () => {
  const { talk } = await town('es');
  const told = (scenario: string, said: string[]) => talk(scenario, said).answers.at(-1)!.line;
  expect(told('mad_bar', ['¿Cuánto cuesta el café con leche?'])).toBe('Son 1,80 €.');
  expect(told('mad_bar', ['¿Cuánto cuestan un café con leche y una tostada?'])).toBe('Son 4,30 €.');
  expect(told('mad_bar', ['Un café con leche, por favor.', '¿Cuánto cuesta la tostada?'])).toBe('Son 2,50 €.');
  expect(told('mad_bar', ['¿Cuánto cuesta?'])).toBe('¿Cuál?');
  expect(told('mad_bar', ['¿Cuánto cuesta una cerveza?'])).toMatch(/^¿Perdón\?/);
  expect(told('mad_mercado', ['¿Cuánto cuestan las naranjas?'])).toBe('Son 0,95 € el medio kilo.');
  expect(told('mad_mercado', ['¿Cuánto cuesta un kilo de naranjas?'])).toBe('Son 1,90 €.');
});
