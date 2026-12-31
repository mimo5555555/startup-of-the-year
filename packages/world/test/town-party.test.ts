// The parties of the European towns (Chapter 7 of each story): inside the festival's render budget, the street exactly as it was when they
// are over, no gap the player gets stuck in, every friend within reach, nothing between the camera and the player, the closing spot open;
// and the two things the story asks of the world besides: a newcomer who is not in town before their chapter, and the way to somebody
// who stands at the party instead of at home. Runs the real world with a renderer that draws nothing and steps it by hand.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AMSTERDAM_CHARACTERS, BERLIN_CHARACTERS, MADRID_CHARACTERS, MOSCOW_CHARACTERS, type Character } from '@lw/content';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import { AMSTERDAM_DISTRICT } from '../src/amsterdam';
import { BERLIN_DISTRICT } from '../src/berlin';
import { resolveCircle } from '../src/collision';
import type { District } from '../src/district';
import { DAY_LIGHTING, FESTIVAL_STAGE_PICK, FESTIVAL_TALK_RADIUS, PARTY_LIGHTING } from '../src/festival';
import type { Rect } from '../src/layout';
import { MADRID_DISTRICT } from '../src/madrid';
import { MOSCOW_DISTRICT } from '../src/moscow';
import { TokyoWorld } from '../src/world';

beforeAll(installFakeDom);

const TOWNS: Array<{ name: string; district: District; characters: Character[]; friends: [host: string, ...others: string[]]; newcomer: string; fireworks: boolean }> = [
  { name: 'Madrid', district: MADRID_DISTRICT, characters: MADRID_CHARACTERS, friends: ['nadia', 'javi', 'lucia'], newcomer: 'giulia', fireworks: true },
  { name: 'Amsterdam', district: AMSTERDAM_DISTRICT, characters: AMSTERDAM_CHARACTERS, friends: ['noor', 'daan', 'sanne'], newcomer: 'tiago', fireworks: false },
  { name: 'Berlin', district: BERLIN_DISTRICT, characters: BERLIN_CHARACTERS, friends: ['jonas', 'kofi', 'lena'], newcomer: 'camila', fireworks: true },
  { name: 'Moscow', district: MOSCOW_DISTRICT, characters: MOSCOW_CHARACTERS, friends: ['leila', 'misha', 'anya'], newcomer: 'arman', fireworks: true },
];

const MAX_DRAW_CALLS = 8;
const MAX_TRIANGLES = 12_000;
const PLAYER_R = 0.42;

type Npc = { id: string; home: THREE.Vector3; face: number; radius: number; avatar: { root: THREE.Object3D }; badge: THREE.Sprite; label: THREE.Sprite };
type Internals = {
  scene: THREE.Scene;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  camera: THREE.Camera;
  npcs: Npc[];
  walkers: Array<{ avatar: { root: THREE.Object3D } }>;
  playerPos: THREE.Vector3;
  player: { root: THREE.Object3D };
  dist: number;
  yaw: number;
  city: { colliders: Rect[]; occluders: Rect[]; pickables: Array<{ id: string }>; mapRects: Array<Rect & { label?: string }>; group: THREE.Group };
  festivalScenery: { group: THREE.Group } | null;
  snapCamera(): void;
  step(dt: number): void;
};
const make = (district: District, characters: Character[]) => {
  const world = new TokyoWorld({ canvas: fakeCanvas(), characters, quality: 'high', district });
  return { world, w: world as unknown as Internals };
};
const tick = (w: Internals, frames: number, dt = 1 / 60) => {
  for (let i = 0; i < frames; i++) w.step(dt);
};
const gap = (a: Rect, b: Rect) => Math.hypot(Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), Math.max(a.z0 - b.z1, b.z0 - a.z1, 0));
const inside = (r: Rect, x: number, z: number, pad = 0) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;

/** everything drawn, and the lights */
function census(w: Internals) {
  const out: string[] = [];
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) {
      const g = m.geometry;
      out.push(`${o.type}:${o.name}:${g ? (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) : 0}`);
    }
    o.children.forEach(walk);
  };
  walk(w.scene);
  const light = [w.hemi.color, w.hemi.groundColor, w.sun.color, w.scene.fog!.color].map((c) => c.getHexString()).join(',');
  return { objects: out.sort(), light: `${light}|${w.hemi.intensity}|${w.sun.intensity}` };
}
const counts = (w: Internals) => ({ colliders: w.city.colliders.length, occluders: w.city.occluders.length, picks: w.city.pickables.length, map: w.city.mapRects.length });

/** every place the player can walk to from (x, z), on a grid of 0.3 m */
function reachable(from: { x: number; z: number }, colliders: Rect[], bounds: Rect): (x: number, z: number, within: number) => boolean {
  const S = 0.3;
  const nx = Math.ceil((bounds.x1 - bounds.x0) / S);
  const nz = Math.ceil((bounds.z1 - bounds.z0) / S);
  const at = (i: number, j: number) => ({ x: bounds.x0 + (i + 0.5) * S, z: bounds.z0 + (j + 0.5) * S });
  const near = colliders.filter((c) => c.x1 > bounds.x0 - 1 && c.x0 < bounds.x1 + 1 && c.z1 > bounds.z0 - 1 && c.z0 < bounds.z1 + 1);
  const open = new Uint8Array(nx * nz).fill(2);
  const isOpen = (i: number, j: number) => {
    const k = j * nx + i;
    if (open[k] === 2) {
      const p = at(i, j);
      open[k] = p.x > bounds.x0 + PLAYER_R && p.x < bounds.x1 - PLAYER_R && p.z > bounds.z0 + PLAYER_R && p.z < bounds.z1 - PLAYER_R && !near.some((c) => gap({ x0: p.x, x1: p.x, z0: p.z, z1: p.z }, c) < PLAYER_R) ? 1 : 0;
    }
    return open[k] === 1;
  };
  const seen = new Uint8Array(nx * nz);
  const queue = [[Math.floor((from.x - bounds.x0) / S), Math.floor((from.z - bounds.z0) / S)] as [number, number]];
  seen[queue[0]![1] * nx + queue[0]![0]] = 1;
  for (let q = 0; q < queue.length; q++) {
    const [i, j] = queue[q]!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a] || !isOpen(a, b)) continue;
      seen[b * nx + a] = 1;
      queue.push([a, b]);
    }
  }
  return (x, z, within) => queue.some(([i, j]) => Math.hypot(at(i, j).x - x, at(i, j).z - z) <= within);
}

for (const town of TOWNS) {
  describe(`the party in ${town.name}`, () => {
    let world: TokyoWorld;
    let w: Internals;
    const def = town.district.festival!;
    const npc = (id: string) => w.npcs.find((n) => n.id === id)!;
    const [host] = town.friends;
    beforeAll(() => {
      ({ world, w } = make(town.district, town.characters));
      tick(w, 2);
    });
    afterAll(() => world.dispose());
    const party = (fn: () => void) => {
      world.setFestivalGuests(town.friends);
      world.setFestival(true, true);
      try {
        fn();
      } finally {
        world.fireworks(false);
        world.setFestival(false, true);
        tick(w, 2);
      }
    };

    it('leaves the street exactly as it was when it is over, however often it comes, and is built once', () => {
      expect(world.festivalInfo()).toBeNull(); // nothing is built before the first party
      const day = census(w);
      const lists = counts(w);
      const homes = w.npcs.map((n) => [n.id, n.home.toArray(), n.face, n.radius]);
      let group: THREE.Group | null = null;
      for (let i = 0; i < 4; i++) {
        party(() => {
          tick(w, 5);
          expect(census(w).light).not.toBe(day.light);
          group ??= w.festivalScenery!.group;
          expect(w.festivalScenery!.group).toBe(group);
        });
        expect(census(w)).toEqual(day);
        expect(counts(w)).toEqual(lists);
        expect(w.npcs.map((n) => [n.id, n.home.toArray(), n.face, n.radius])).toEqual(homes);
      }
    });

    it(`stays inside the festival's budget: <= ${MAX_DRAW_CALLS} draw calls, <= ${MAX_TRIANGLES} triangles`, () => {
      party(() => {
        world.fireworks(true);
        tick(w, 60);
        const info = world.festivalInfo()!;
        console.log(`${town.name}: ${info.meshes} draw calls, ${info.triangles} triangles`);
        expect(info.meshes).toBeLessThanOrEqual(MAX_DRAW_CALLS);
        expect(info.triangles).toBeLessThanOrEqual(MAX_TRIANGLES);
        expect(info.picks).toEqual([FESTIVAL_STAGE_PICK]);
        expect(info.guests.sort()).toEqual([...town.friends].sort());
      });
    });

    it('is on the minimap, and its light comes from the street side', () => {
      party(() => {
        const label = def.extras().mapRects[0]!.label!;
        expect(w.city.mapRects.some((r) => r.label === label)).toBe(true);
        tick(w, 1);
        const dir = w.sun.position.clone().sub((w.sun as THREE.DirectionalLight).target.position).normalize();
        expect(dir.z).toBeLessThan(-0.3);
        expect(w.sun.intensity).toBeCloseTo(2.2 * PARTY_LIGHTING.sunK, 6);
      });
      tick(w, 1);
      const day = w.sun.position.clone().sub(w.sun.target.position).normalize();
      expect(day.distanceTo(new THREE.Vector3(...DAY_LIGHTING.sunDir).normalize())).toBeLessThan(1e-6);
    });

    it('leaves no gap narrower than the player (flush or wide enough)', () => {
      const all = [...w.city.colliders];
      const mine = def.extras().colliders;
      for (const a of mine) {
        for (const b of [...all, ...mine]) {
          if (a === b) continue;
          const g = gap(a, b);
          expect(g === 0 || g >= PLAYER_R * 2, `${JSON.stringify(a)} / ${JSON.stringify(b)}: gap ${g.toFixed(3)}`).toBe(true);
        }
      }
    });

    it('the three friends stand where the player can walk up to them, and nobody stands in anybody', () => {
      party(() => {
        const can = reachable(town.district.playerStart!, w.city.colliders, town.district.bounds);
        for (const id of town.friends) {
          const n = npc(id);
          expect(n.home.x, id).toBeCloseTo(def.hosts[id]!.x, 6);
          expect(n.radius, id).toBe(FESTIVAL_TALK_RADIUS);
          expect(n.home.y, id).toBeCloseTo(def.hosts[id]!.y ?? 0, 6);
          expect(can(n.home.x, n.home.z, FESTIVAL_TALK_RADIUS), `${id}: within reach`).toBe(true);
          // what the guide and the map aim at is open ground in front of them
          const p = world.approachPoint(id)!;
          expect(can(p.x, p.z, 1), `${id}: the way there`).toBe(true);
          expect(Math.hypot(p.x - n.home.x, p.z - n.home.z), id).toBeLessThan(FESTIVAL_TALK_RADIUS);
        }
        for (const a of w.npcs) for (const b of w.npcs) if (a.id < b.id) expect(Math.hypot(a.home.x - b.home.x, a.home.z - b.home.z), `${a.id} / ${b.id}`).toBeGreaterThan(1.2);
        // everybody else is where they always are, and can still be reached
        for (const n of w.npcs) if (!town.friends.includes(n.id)) expect(can(n.home.x, n.home.z, n.radius), n.id).toBe(true);
      });
    });

    it('nothing hides the player or the friend from the camera, on a phone and on a computer', () => {
      party(() => {
        // people move, bulbs and garlands are thin: what must not be in the way is everything else
        const solid: THREE.Object3D[] = [];
        for (const root of [w.city.group, w.festivalScenery!.group]) root.traverseVisible((o) => (o as THREE.Mesh).isMesh && !/lanterns|dancers|feet|sky/.test(o.name) && solid.push(o));
        for (const id of town.friends) {
          for (const dist of [9.2, 7.6]) {
            world.teleportNear(id);
            w.dist = dist;
            w.snapCamera();
            w.scene.updateMatrixWorld(true);
            const cam = w.camera.position.clone();
            // from the player's head to the camera: a tree's crown is met from outside, even when the camera is in it
            const head = w.playerPos.clone().setY(w.playerPos.y + 1.35);
            const ray = new THREE.Raycaster(head, cam.clone().sub(head).normalize(), 0.5, head.distanceTo(cam));
            const hit = ray.intersectObjects(solid, false)[0];
            expect(hit ? `${hit.object.name || hit.object.type} at ${hit.point.toArray().map((v) => v.toFixed(1))}` : 'free', `${id} from ${dist} m`).toBe('free');
          }
        }
      });
    });

    it('the closing: open ground beside the host, and fireworks where the town has them', () => {
      party(() => {
        const s = def.stage;
        const q = { x: s.x, z: s.z };
        resolveCircle(q, PLAYER_R, w.city.colliders, town.district.bounds);
        expect(Math.hypot(q.x - s.x, q.z - s.z)).toBeLessThan(1e-6);
        expect(Math.hypot(npc(host).home.x - s.x, npc(host).home.z - s.z)).toBeLessThan(2.4);
        world.placeAt(s.x, s.z, s.heading);
        expect(w.playerPos.toArray()).toEqual([s.x, 0, s.z]);
        const yaw = w.yaw;
        world.fireworks(true);
        expect(world.isFireworks()).toBe(town.fireworks);
        if (!town.fireworks) return expect(w.yaw).toBe(yaw); // nothing in the sky: the camera stays on the people
        tick(w, 180);
        expect(w.camera.getWorldDirection(new THREE.Vector3()).y).toBeGreaterThan(0);
        for (const r of w.city.occluders) expect(inside(r, w.camera.position.x, w.camera.position.z)).toBe(false);
        // the shells burst in the open sky of the picture: under the top of it, and above the card of the beat, which covers the lower third
        const f = def.fireworks!;
        w.camera.updateMatrixWorld(true);
        const at = new THREE.Vector3((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, (f.z0 + f.z1) / 2).project(w.camera);
        expect(Math.abs(at.x)).toBeLessThan(0.2);
        const down = (1 - at.y) / 2;
        expect(down).toBeGreaterThan(0.12);
        expect(down).toBeLessThan(0.55);
      });
    });

    it('while a beat of the story plays there, nobody has a bubble or a name over them', () => {
      party(() => {
        world.teleportNear(host);
        tick(w, 2);
        const shown = () => w.npcs.filter((n) => n.badge.visible || n.label.visible).map((n) => n.id);
        expect(shown()).toEqual(expect.arrayContaining(town.friends));
        world.setBeat(true);
        tick(w, 2);
        expect(shown()).toEqual([]);
        world.setBeat(false);
        tick(w, 2);
        expect(shown()).toEqual(expect.arrayContaining(town.friends));
      });
    });

    it('a friend who is talking to the player as it begins or ends goes when the conversation is over', () => {
      const [, asked] = town.friends;
      const home = npc(asked!).home.clone();
      const spot = def.hosts[asked!]!;
      world.teleportNear(asked!);
      world.enterConversation(asked!);
      world.setFestivalGuests(town.friends);
      world.setFestival(true, true);
      expect(npc(asked!).home.toArray()).toEqual(home.toArray());
      expect([npc(host).home.x, npc(host).home.z]).toEqual([def.hosts[host]!.x, def.hosts[host]!.z]);
      world.exitConversation();
      expect([npc(asked!).home.x, npc(asked!).home.z]).toEqual([spot.x, spot.z]);
      world.teleportNear(asked!);
      world.enterConversation(asked!);
      world.setFestival(false, true);
      expect([npc(asked!).home.x, npc(asked!).home.z]).toEqual([spot.x, spot.z]);
      world.exitConversation();
      expect(npc(asked!).home.toArray()).toEqual(home.toArray());
      tick(w, 2);
    });

    it('passers-by do not walk through the dancers', () => {
      if (!def.clear) return;
      const visible = () => w.walkers.filter((x) => x.avatar.root.visible).length;
      const day = visible();
      party(() => expect(visible()).toBeLessThan(day));
      expect(visible()).toBe(day);
    });

    it('the newcomer is in town only from their chapter on: until then there is nobody to see, tap or walk to', () => {
      const id = town.newcomer;
      const who = npc(id);
      const drawn = () => [who.avatar.root, who.badge, who.label].some((o) => o.visible);
      expect(drawn()).toBe(true);
      const p = world.approachPoint(id)!;
      expect(p).not.toBeNull();
      world.setNpcPresent(id, false);
      world.setNpcPresent(id, false); // twice changes nothing
      tick(w, 2);
      expect(world.snapshot().npcs.map((n) => n.id)).not.toContain(id);
      expect(world.approachPoint(id)).toBeNull();
      const back = w.playerPos.clone();
      w.playerPos.set(p.x, 0, p.z);
      tick(w, 2);
      expect(world.nearby).not.toBe(id);
      expect(drawn()).toBe(false); // not even from close by
      w.playerPos.copy(back);
      world.setNpcPresent(id, true);
      tick(w, 2);
      expect(world.snapshot().npcs.map((n) => n.id)).toContain(id);
      expect(world.approachPoint(id)).toEqual(p);
      expect(drawn()).toBe(true);
      expect(() => world.setNpcPresent('nobody', false)).not.toThrow();
    });
  });
}

describe('a street without a party', () => {
  it('stays as it is: no dusk, nobody moves, nothing is built', () => {
    const { festival: _none, ...plain } = MADRID_DISTRICT;
    const { world, w } = make(plain, MADRID_CHARACTERS);
    tick(w, 2);
    const before = census(w);
    const homes = w.npcs.map((n) => n.home.toArray());
    world.setFestivalGuests(['nadia', 'javi', 'lucia']);
    world.setFestival(true, true);
    world.fireworks(true);
    tick(w, 30);
    expect(world.isFestival()).toBe(false);
    expect(world.festivalInfo()).toBeNull();
    expect(census(w)).toEqual(before);
    expect(w.npcs.map((n) => n.home.toArray())).toEqual(homes);
    world.dispose();
  });
});
