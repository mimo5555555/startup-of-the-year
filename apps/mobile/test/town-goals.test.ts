// The street of the language being learned: the goal card's walk, the maps' pins, the bubbles over people and the goods lists read it, in
// every town. (They read Tokyo's alone: in Madrid, Amsterdam, Berlin and Moscow the goal card's button walked nowhere and no map showed a pin.)
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import type { NextGoal } from '@lw/game';
import { putSaved, wipeSaved } from './_fakeStorage';

afterEach(() => {
  wipeSaved();
  vi.resetModules();
});

const learn = async (target: string) => {
  if (target !== 'ja') putSaved('lw.target', target);
  const { TOWN, keeperOf, shopOf, spawnOf } = await import('../src/game/town');
  const { PACK } = await import('../src/game/pack');
  const sync = await import('../src/game/worldSync');
  const { useGame } = await import('../src/game/gameStore');
  const { useStore } = await import('../src/store');
  return { TOWN, PACK, keeperOf, shopOf, spawnOf, useGame, useStore, ...sync };
};
/** React's server render reads a store's initial state, so the state is set on both */
const both = (store: { setState(x: object): void; getInitialState(): object }, patch: object) => {
  store.setState(patch);
  Object.assign(store.getInitialState(), patch);
};

const TOWNS = [
  ['ja', 'tokyo'],
  ['es', 'madrid'],
  ['nl', 'amsterdam'],
  ['de', 'berlin'],
  ['ru', 'moscow'],
] as const;

describe.each(TOWNS)('learning %s', (target, town) => {
  it('the goal card walks to somebody on this street: everybody the story’s goals, the friends and the shops name', async () => {
    const { TOWN, PACK, approachPoint, goalTarget, pinOf, spawnOf } = await learn(target);
    expect(TOWN.id).toBe(town);
    const named = new Set([...PACK.friends.map((f) => f.id), ...PACK.chapters.flatMap((c) => c.objectives.flatMap((o) => (o.pin?.friend ? [o.pin.friend] : [])))]);
    expect(named.size).toBeGreaterThanOrEqual(3);
    for (const id of named) {
      const goal: NextGoal = { kind: 'objective', id: 'x', text: { en: 'x', ar: 'x' }, pin: { friend: id } };
      expect(goalTarget(goal), id).toEqual({ t: 'npc', id });
      expect(pinOf(goal), id).toEqual({ npc: id });
      const at = approachPoint(id)!;
      const home = spawnOf(id)!;
      // in front of the person, close enough to talk
      expect(Math.hypot(at.x - home.x, at.z - home.z), id).toBeLessThan(home.radius);
    }
  });

  it('a new player’s first goal is somebody to walk to', async () => {
    const { PACK, useGame, pinOf } = await learn(target);
    const { nextBestGoal } = await import('@lw/game');
    const { gameView } = await import('../src/game/selectors');
    const profile = { name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], createdAt: '2030-01-15T00:00:00.000Z' };
    const view = gameView({ vocab: [], discovered: [], lessonsDone: [], streak: { days: 0 }, profile } as unknown as Parameters<typeof gameView>[0]);
    const goal = nextBestGoal(PACK, useGame.getState(), view);
    expect(goal?.kind).toBe('objective');
    expect(pinOf(goal)).not.toBeNull();
  });

  it('every shop of the pack has its keeper on this street and, where it sells something, a goods list', async () => {
    const { PACK, keeperOf, shopOf, goodsOf, goodsShopOf } = await learn(target);
    for (const s of PACK.shops) {
      // Tokyo's vending machines and the station's shelves have nobody behind them; the towns' shops all do
      const who = keeperOf(s.id);
      if (target !== 'ja') expect(who, s.id).not.toBeNull();
      if (!who) continue;
      expect(shopOf(who)).toBe(s.id);
      expect(goodsShopOf(PACK, who)).toBe(goodsOf(PACK, s.id).length ? s.id : null);
    }
  });
});

describe('the goods list of a town', () => {
  it('names the goods and says the prices in the language being learned', async () => {
    const { useStore } = await learn('es');
    const { GoodsSheet } = await import('../src/components/game/GoodsSheet');
    both(useStore, { uiLang: 'en' });
    const out = renderToStaticMarkup(createElement(GoodsSheet, { shopId: 'panaderia', onClose: () => {} }));
    expect(out).toContain('napolitana');
    expect(out).toMatch(/1,50\s€/);
    // the words of the shopkeeper's 「Son 1,50 €」, not Japanese ones
    expect(out.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).toContain('un euro con cincuenta');
    expect(out).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
  });
  it('gives a Russian name its Latin letters when the reading aid is on', async () => {
    const { useStore } = await learn('ru');
    const { nameToken, GoodsSheet } = await import('../src/components/game/GoodsSheet');
    expect(nameToken({ ja: 'пирожок', en: 'Pie', ar: 'فطيرة' }).rom).toMatch(/^[a-z]+$/);
    both(useStore, { uiLang: 'ar' });
    const out = renderToStaticMarkup(createElement(GoodsSheet, { shopId: 'bulochnaya', onClose: () => {} })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(out).toMatch(/рубл/);
    expect(out).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
  });
});

describe('a present to give with an empty bag', () => {
  it('the goal card says what to buy first and where; the present sheet names the shops', async () => {
    const { useStore, useGame, PACK } = await learn('es');
    const { TrackerCard } = await import('../src/components/game/TrackerCard');
    const { presentShops } = await import('../src/game/friendsLogic');
    const goal: NextGoal = { kind: 'objective', id: 'ec4_2', text: { en: 'Give a present', ar: 'تقديم هدية' }, pin: { friend: 'carmen' }, buy: { item: 'mad_aceite', shop: 'mercado' } };
    for (const [uiLang, text] of [
      ['en', 'First buy a present: Tin of olive oil'],
      ['ar', 'أولًا شراء هدية: علبة زيت زيتون'],
    ] as const) {
      both(useStore, { uiLang });
      const out = renderToStaticMarkup(createElement(TrackerCard, { goal, onGo: () => {} }));
      expect(out).toContain('data-con="buy"');
      expect(out).toContain(text);
      expect(out).toContain(PACK.shops.find((s) => s.id === 'mercado')!.name[uiLang]);
    }
    // the shops of the first day, the friend's favourite first (Nadia loves strawberries: the market)
    const shops = presentShops(PACK, useGame.getState(), 'nadia').map((s) => s.id);
    expect(shops.length).toBeGreaterThanOrEqual(3);
    expect(['mercado', 'churreria']).toContain(shops[0]);
    expect(shops).not.toContain('farmacia');
    expect(shops).not.toContain('metro');
  });
});

describe('an Arabic hint that quotes the language being learned', () => {
  it('keeps every quote a left-to-right island with its closing mark', async () => {
    await learn('de');
    const { Quoted } = await import('../src/components/game/ObjectiveRow');
    const html = (text: string) => renderToStaticMarkup(createElement(Quoted, { text }));
    expect(html('سؤال لغريتا: Geht es ein bisschen billiger?')).toBe('سؤال لغريتا: <bdi dir="ltr">Geht es ein bisschen billiger?</bdi>');
    expect(html('Mit allem? Und scharf? سيسألك أمره.')).toBe('<bdi dir="ltr">Mit allem? Und scharf?</bdi> سيسألك أمره.');
    expect(html('وفي النهاية: ¿Me cobras?')).toBe('وفي النهاية: <bdi dir="ltr">¿Me cobras?</bdi>');
    expect(html('ثم: Ich habe … für dich!')).toBe('ثم: <bdi dir="ltr">Ich habe … für dich!</bdi>');
    expect(html('ثم: У меня для тебя тюльпан!')).toBe('ثم: <bdi dir="ltr">У меня для тебя тюльпан!</bdi>');
    // an English hint is left alone
    expect(html('Ask Greta: Geht es ein bisschen billiger?')).toBe('Ask Greta: Geht es ein bisschen billiger?');
    // every hint of the four towns: no quote loses a word, none is left outside
    const c = await import('@lw/content');
    for (const pack of [c.MADRID_PACK, c.AMSTERDAM_PACK, c.BERLIN_PACK, c.MOSCOW_PACK])
      for (const o of pack.chapters.flatMap((ch) => ch.objectives))
        if (o.hint) {
          const out = html(o.hint.ar);
          expect(out.replace(/<\/?bdi[^>]*>/g, '').replace(/&#x27;/g, "'"), o.id).toBe(o.hint.ar);
          expect(out.replace(/<bdi[^>]*>[^<]*<\/bdi>/g, ''), o.id).not.toMatch(/[A-Za-z\u0400-\u04ff]{2,}/);
        }
  });
});
