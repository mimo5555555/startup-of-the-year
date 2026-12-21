// Walks the player did not steer go around what is in the way (manual test: from the school, "Next up: Yuki" walked into the planter
// in front of her café and stopped beside it). planRoute on its own, then the real TokyoWorld stepped by hand.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CHARACTERS } from '@lw/content';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import { clearAt, clearSegment, planRoute } from '../src/nav';
import { NPC_SPAWNS, PLAYER_RADIUS, type Rect } from '../src/layout';
import { TokyoWorld, type WorldEvent } from '../src/world';
import { BERLIN_DISTRICT } from '../src/berlin';
import { AMSTERDAM_DISTRICT } from '../src/amsterdam';
import { MADRID_DISTRICT } from '../src/madrid';
import { MOSCOW_DISTRICT } from '../src/moscow';
import type { District } from '../src/district';

beforeAll(installFakeDom);

const R = PLAYER_RADIUS;
const open: Rect = { x0: -20, x1: 20, z0: -20, z1: 20 };
const legsClear = (from: { x: number; z: number }, legs: Array<{ x: number; z: number }>, rects: readonly Rect[], bounds: Rect) => {
  let a = from;
  for (const b of legs) {
    if (!clearSegment(a, b, R, rects, bounds)) return false;
    a = b;
  }
  return true;
};

describe('planRoute', () => {
  it('is one straight leg when nothing is in the way', () => {
    expect(planRoute({ x: -5, z: 0 }, { x: 5, z: 2 }, R, [], open)).toEqual([{ x: 5, z: 2 }]);
  });

  it('goes around a box between the start and the end, every leg clear of it', () => {
    const box: Rect = { x0: -1, x1: 1, z0: -3, z1: 3 };
    const legs = planRoute({ x: -6, z: 0 }, { x: 6, z: 0 }, R, [box], open)!;
    expect(clearSegment({ x: -6, z: 0 }, { x: 6, z: 0 }, R, [box], open)).toBe(false);
    expect(legs.length).toBeGreaterThan(1);
    expect(legs[legs.length - 1]).toEqual({ x: 6, z: 0 });
    expect(legsClear({ x: -6, z: 0 }, legs, [box], open)).toBe(true);
    // the way round is not a long detour: under 1.5x the straight line
    let len = 0;
    let a = { x: -6, z: 0 };
    for (const b of legs) {
      len += Math.hypot(b.x - a.x, b.z - a.z);
      a = b;
    }
    expect(len).toBeLessThan(18);
  });

  it('ends at the nearest clear spot when the end is inside something (a counter)', () => {
    const counter: Rect = { x0: -2, x1: 2, z0: 4, z1: 6 };
    const legs = planRoute({ x: 0, z: -5 }, { x: 0, z: 5 }, R, [counter], open)!;
    const end = legs[legs.length - 1];
    expect(clearAt(end.x, end.z, R, [counter], open)).toBe(true);
    expect(Math.hypot(end.x - 0, end.z - 5)).toBeLessThan(1 + R + 0.4);
  });

  it('gets as close as it can when the end is walled off', () => {
    const walls: Rect[] = [
      { x0: 4, x1: 12, z0: 4, z1: 5 },
      { x0: 4, x1: 12, z0: 11, z1: 12 },
      { x0: 4, x1: 5, z0: 4, z1: 12 },
      { x0: 11, x1: 12, z0: 4, z1: 12 },
    ];
    const legs = planRoute({ x: -5, z: -5 }, { x: 8, z: 8 }, R, walls, open)!;
    const end = legs[legs.length - 1];
    expect(clearAt(end.x, end.z, R, walls, open)).toBe(true);
    expect(Math.hypot(end.x - 8, end.z - 8)).toBeLessThan(5);
    expect(legsClear({ x: -5, z: -5 }, legs, walls, open)).toBe(true);
  });
});

type Internals = {
  playerPos: THREE.Vector3;
  moveTarget: THREE.Vector3 | null;
  step(dt: number): void;
  city: { colliders: Rect[] };
};
const make = (district?: District) => {
  const world = new TokyoWorld({ canvas: fakeCanvas(), characters: CHARACTERS, quality: 'low', district });
  const events: WorldEvent[] = [];
  world.on((e) => {
    if (e.type === 'walk') events.push(e);
  });
  return { world, w: world as unknown as Internals, events };
};
/** steps until the walk is over (or `max` seconds) and returns the seconds it took */
const walkOut = (w: Internals, max = 40, dt = 1 / 30) => {
  let s = 0;
  for (; s < max && w.moveTarget; s += dt) w.step(dt);
  w.step(dt);
  return s;
};
const approach = (id: string) => {
  const n = NPC_SPAWNS.find((s) => s.id === id)!;
  const d = n.radius * 0.62;
  return { x: n.x + Math.sin(n.face) * d, z: n.z + Math.cos(n.face) * d, home: n };
};

describe('the walk to Yuki from the school (manual test, item 6)', () => {
  // where Hanako's lesson leaves the player, and the planter in front of the café that the straight line runs into
  const school = { x: 4, z: -7.7 };
  const yuki = approach('yuki');

  it('the straight line is blocked by the planter, the planned route is not', () => {
    const { world, w } = make();
    expect(clearSegment(school, yuki, R, w.city.colliders, { x0: -46, x1: 106, z0: -8.3, z1: 37.5 })).toBe(false);
    const legs = planRoute(school, yuki, R, w.city.colliders, { x0: -46, x1: 106, z0: -8.3, z1: 37.5 })!;
    expect(legs.length).toBeGreaterThan(1);
    expect(legsClear(school, legs, w.city.colliders, { x0: -46, x1: 106, z0: -8.3, z1: 37.5 })).toBe(true);
    world.dispose();
  });

  it('arrives next to Yuki (in talking range) instead of stopping at the planter, and says so', () => {
    const { world, w, events } = make();
    w.playerPos.set(school.x, 0, school.z);
    world.walkTo(yuki.x, yuki.z);
    const s = walkOut(w);
    expect(s).toBeLessThan(12);
    // past the planter (x -9.75..-7.85): the old walk stopped at x -7.4
    expect(w.playerPos.x).toBeLessThan(-10);
    expect(Math.hypot(w.playerPos.x - yuki.home.x, w.playerPos.z - yuki.home.z)).toBeLessThan(yuki.home.radius);
    expect(world.nearby).toBe('yuki');
    expect(events.map((e) => e.type === 'walk' && `${e.phase}:${e.auto}`)).toEqual(['start:true', 'arrive:true']);
    world.dispose();
  });

  it('Stop ends the walk where the player is, and says so', () => {
    const { world, w, events } = make();
    w.playerPos.set(school.x, 0, school.z);
    world.walkTo(yuki.x, yuki.z);
    for (let i = 0; i < 20; i++) w.step(1 / 30);
    expect(world.walking).toBe(true);
    world.cancelWalk();
    expect(world.walking).toBe(false);
    for (let i = 0; i < 10; i++) w.step(1 / 30);
    const at = w.playerPos.clone();
    for (let i = 0; i < 30; i++) w.step(1 / 30);
    expect(w.playerPos.distanceTo(at)).toBeLessThan(0.05);
    expect(events.map((e) => e.type === 'walk' && e.phase)).toEqual(['start', 'stop']);
    world.dispose();
  });

  it('the stick takes over at once (manual override)', () => {
    const { world, w, events } = make();
    w.playerPos.set(school.x, 0, school.z);
    world.walkTo(yuki.x, yuki.z);
    w.step(1 / 30);
    world.setMove(0, 1);
    w.step(1 / 30);
    expect(world.walking).toBe(false);
    world.setMove(0, 0);
    expect(events.map((e) => e.type === 'walk' && e.phase)).toEqual(['start', 'stop']);
    world.dispose();
  });

  it('a new walk replaces the one under way: the old one ends with stop first', () => {
    const { world, w, events } = make();
    w.playerPos.set(school.x, 0, school.z);
    world.walkTo(yuki.x, yuki.z);
    w.step(1 / 30);
    world.walkTo(10, -6);
    walkOut(w);
    expect(events.map((e) => e.type === 'walk' && e.phase)).toEqual(['start', 'stop', 'start', 'arrive']);
    world.dispose();
  });
});

describe('every character can be walked to from the start and from every other character', () => {
  const cities: Array<[string, District | undefined]> = [
    ['Tokyo', undefined],
    ['Berlin', BERLIN_DISTRICT],
    ['Amsterdam', AMSTERDAM_DISTRICT],
    ['Madrid', MADRID_DISTRICT],
    ['Moscow', MOSCOW_DISTRICT],
  ];
  for (const [name, district] of cities) {
    it(`${name}: a route to each one ends in talking range, every leg clear`, () => {
      const { world, w } = make(district);
      const spawns = district?.npcSpawns ?? NPC_SPAWNS;
      const bounds = district?.bounds ?? { x0: -46, x1: 106, z0: -8.3, z1: 37.5 };
      const snap = world.snapshot();
      const people = spawns.filter((s) => snap.npcs.some((n) => n.id === s.id) || !s.site);
      const starts = [{ x: snap.player.x, z: snap.player.z }, ...people.map((p) => ({ x: p.x + Math.sin(p.face) * p.radius * 0.62, z: p.z + Math.cos(p.face) * p.radius * 0.62 }))];
      for (const from of starts) {
        if (!clearAt(from.x, from.z, R, w.city.colliders, bounds)) continue;
        for (const p of people) {
          const to = { x: p.x + Math.sin(p.face) * p.radius * 0.62, z: p.z + Math.cos(p.face) * p.radius * 0.62 };
          const legs = planRoute(from, to, R, w.city.colliders, bounds);
          expect(legs, `${name}: ${JSON.stringify(from)} -> ${p.id}`).not.toBeNull();
          const end = legs![legs!.length - 1];
          expect(Math.hypot(end.x - p.x, end.z - p.z), `${name}: ${p.id} from ${JSON.stringify(from)}`).toBeLessThan(p.radius);
          expect(legsClear(from, legs!, w.city.colliders, bounds), `${name}: ${p.id}`).toBe(true);
        }
      }
      world.dispose();
    });
  }
});
