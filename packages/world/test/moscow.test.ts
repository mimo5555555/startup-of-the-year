// The Moscow street and boulevard (Russian step 2): built by its own district, with every character's site, every spawn on open ground
// inside the bounds and in reach of the player, the open fronts named as the Moscow pack's shops (and the MFC, Russian step 4), the pond
// and the club's board solid, something to tap for every sign, and nothing of the other cities' streets.
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeDom } from './fakeDom';
import { MOSCOW_DISTRICT, MOSCOW_SHOPS, MOSCOW_SPAWNS, POND, buildMoscowCity } from '../src/moscow';
import { resolveCircle } from '../src/collision';
import type { City } from '../src/city';
import { MOSCOW_CHARACTERS, MOSCOW_PACK, MOSCOW_SIGNS, RU_LEXICON } from '@lw/content';

beforeAll(installFakeDom);

const inside = (p: { x: number; z: number }, r: { x0: number; x1: number; z0: number; z1: number }) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;

describe('the Moscow street', () => {
  let city: City;
  beforeAll(() => {
    city = buildMoscowCity();
  });

  const settle = (p: { x: number; z: number }) => {
    const q = { ...p };
    resolveCircle(q, 0.42, city.colliders, MOSCOW_DISTRICT.bounds);
    return q;
  };
  const free = (p: { x: number; z: number }) => {
    const q = settle(p);
    return Math.hypot(q.x - p.x, q.z - p.z) < 1e-6;
  };

  it('builds every site a Moscow character stands at, one spawn for each of the cast', () => {
    for (const s of MOSCOW_SPAWNS) expect(city.built.has(s.site!), `${s.id} at ${s.site}`).toBe(true);
    expect(MOSCOW_SPAWNS.map((s) => s.id).sort()).toEqual(MOSCOW_CHARACTERS.map((c) => c.id).sort());
  });

  it('names its open fronts as the Moscow pack names its shops, every one of them', () => {
    expect(MOSCOW_SHOPS.map((s) => s.id)).toEqual(['kofeinya', 'bulochnaya', 'stolovaya', 'metro', 'tsvety', 'apteka', 'kafebar', 'mfc', 'odezhda', 'pochta']);
    // the MFC is an office, not a shop of the pack: it never closes; the ice-cream cart is a shop without a front
    expect(MOSCOW_PACK.shops.map((s) => s.id).sort()).toEqual([...MOSCOW_SHOPS.map((s) => s.id).filter((id) => id !== 'mfc'), 'morozhenoe'].sort());
    expect(MOSCOW_SPAWNS.find((s) => s.id === 'gosha')?.site).toBe('morozhenoe');
    const spans = MOSCOW_SHOPS.map((s) => [s.cx - s.w / 2, s.cx + s.w / 2] as const).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < spans.length; i++) expect(spans[i]![0], `${i}`).toBeGreaterThanOrEqual(spans[i - 1]![1]);
  });

  it('puts the player on open ground, and every character where the player can walk up and talk', () => {
    const start = MOSCOW_DISTRICT.playerStart!;
    expect(city.colliders.some((c) => inside(start, c))).toBe(false);
    expect(inside(start, MOSCOW_DISTRICT.bounds)).toBe(true);
    for (const s of MOSCOW_SPAWNS) {
      expect(inside(s, { x0: MOSCOW_DISTRICT.bounds.x0, x1: MOSCOW_DISTRICT.bounds.x1, z0: -20, z1: MOSCOW_DISTRICT.bounds.z1 }), s.id).toBe(true);
      const spots = [-1, 1].flatMap((side) => [1.6, 2.4, 3.2, 4.2, 4.6].map((d) => ({ x: s.x + Math.sin(s.face) * d + side * 0.3, z: s.z + Math.cos(s.face) * d })));
      const open = spots.filter(free);
      expect(open.length, `${s.id}: somewhere to stand in front`).toBeGreaterThan(0);
      expect(Math.hypot(open[0]!.x - s.x, open[0]!.z - s.z), `${s.id}: in reach`).toBeLessThan(s.radius);
    }
  });

  it('the pond is solid; the paths of the boulevard around it are open', () => {
    expect(free({ x: (POND.x0 + POND.x1) / 2, z: (POND.z0 + POND.z1) / 2 })).toBe(false);
    for (const [x, z] of [[0, 8], [-12, 8], [24, 2], [12, 14], [-20, 2]] as const) expect(free({ x, z }), `${x},${z}`).toBe(true);
  });

  it('is Moscow’s own street: no shrine, no other city’s shop, a map of its own', () => {
    expect(city.shrine.busy()).toBe(false);
    expect(city.shrine.info()).toEqual({ meshes: 0, triangles: 0 });
    for (const id of ['konbini', 'school', 'ramen', 'station', 'bakery', 'spaeti', 'doener', 'ubahn', 'cafe', 'kaas', 'gvb', 'bar', 'panaderia', 'churreria', 'mercado', 'farmacia', 'taberna', 'padron', 'apotheke', 'kneipe', 'buergeramt']) expect(city.built.has(id), id).toBe(false);
    for (const label of ['Кофейня', 'Булочная', 'Столовая', 'Метро', 'Цветы', 'Аптека', 'Кафе-бар', 'МФЦ', 'Одежда', 'Почта', 'Мороженое', 'Бульвар', 'Пруд']) expect(city.mapRects.some((r) => r.label === label), label).toBe(true);
    expect(MOSCOW_DISTRICT.buildCity).toBeDefined();
  });

  it('has something to tap for every Moscow sign, and every sign is a Russian word', () => {
    const picks = new Set(city.pickables.map((p) => p.id));
    for (const sg of MOSCOW_SIGNS) {
      expect(picks.has(sg.id), sg.id).toBe(true);
      expect(RU_LEXICON.get(sg.lex), sg.lex).toBeDefined();
    }
    expect(MOSCOW_SIGNS.length).toBeGreaterThanOrEqual(12);
  });

  it('closes a shop not open yet with a shutter, and opens it again', () => {
    const before = city.group.children.length;
    city.setShopOpen('tsvety', false);
    expect(city.group.children.length).toBe(before + 1);
    const shutter = city.group.children[before]!;
    expect(shutter.visible).toBe(true);
    city.setShopOpen('tsvety', true);
    expect(shutter.visible).toBe(false);
    city.setShopOpen('kvartira', false);
    // the apteka and the café-bar close too until their chapter
    for (const id of ['apteka', 'kafebar']) {
      const n = city.group.children.length;
      city.setShopOpen(id, false);
      expect(city.group.children.length, id).toBe(n + 1);
      city.setShopOpen(id, true);
    }
  });

  it('updates and disposes without trouble', () => {
    city.update(0.016, 1, { x: 0, y: 0, z: 0 } as never);
    expect(() => city.dispose()).not.toThrow();
  });
});
