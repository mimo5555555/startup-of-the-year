// Camera occlusion at the park gate (manual test: orbiting near the torii, its posts, its sign or the trees by the path hid most of the
// avatar). What stands between the camera and the player fades to a ghost and comes back when it is out of the way.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import type { Fade } from '../src/city';
import { FADE_OPACITY, TokyoWorld } from '../src/world';

beforeAll(installFakeDom);

type Internals = { playerPos: THREE.Vector3; yaw: number; pitch: number; step(dt: number): void; snapCamera(): void; city: { fades: Fade[] }; camera: THREE.PerspectiveCamera };

const make = () => {
  const world = new TokyoWorld({ canvas: fakeCanvas(), characters: [], quality: 'high' });
  return { world, w: world as unknown as Internals };
};
const fade = (w: Internals, name: string) => w.city.fades.find((f) => f.name === name)!;
const settle = (w: Internals, frames = 40) => {
  for (let i = 0; i < frames; i++) w.step(1 / 60);
};

describe('the park gate fades out of the camera\'s way', () => {
  it('has the torii, its lanterns, the path lamp and the nearest trees as parts of their own, solid to start with', () => {
    const { world, w } = make();
    const names = w.city.fades.map((f) => f.name).sort();
    expect(names).toEqual(['gate-lamp', 'gate-pole', 'gate-vending', 'lantern-e', 'lantern-w', 'sakura-0', 'sakura-1', 'sakura-2', 'torii-post-e', 'torii-post-w', 'torii-top'].sort());
    for (const f of w.city.fades) {
      expect(f.opacity).toBe(1);
      expect(f.meshes.length).toBeGreaterThan(0);
      for (const m of f.materials) {
        expect(m.transparent).toBe(true); // from the start: no shader recompile when it fades
        expect(m.opacity).toBe(1);
      }
      for (const m of f.meshes) expect(m.parent).toBeTruthy();
    }
    // the sign hangs with the beams and fades with them
    expect(fade(w, 'torii-top').meshes.some((m) => (m.material as THREE.MeshBasicMaterial).map)).toBe(true);
    // the post's bounds are where the post is
    const post = fade(w, 'torii-post-w').box;
    expect(post.min.x).toBeCloseTo(-12 - 2.2 - 0.36, 1);
    expect(post.max.y).toBeCloseTo(4.4, 1);
    world.dispose();
  });

  it('fades the post the camera looks past at the player, only that one, and brings it back when the camera moves on', () => {
    const { world, w } = make();
    w.playerPos.set(-11.4, 0, 9.2); // in the gate, just east of its middle
    w.yaw = -Math.PI / 2; // the camera to the west, the west post between it and the player
    w.pitch = 0.5; // above the hedge (a lower camera is pulled in by the hedge's occluder, to the post itself)
    w.snapCamera();
    settle(w);
    expect(w.camera.position.x).toBeLessThan(-14.6);
    expect(fade(w, 'torii-post-w').opacity).toBeCloseTo(FADE_OPACITY, 2);
    for (const name of ['torii-post-e', 'lantern-e', 'sakura-1']) expect(fade(w, name).opacity, name).toBe(1);
    for (const m of fade(w, 'torii-post-w').materials) {
      expect(m.opacity).toBeCloseTo(FADE_OPACITY, 2);
      expect(m.depthWrite).toBe(false);
    }
    // the camera swings round to the street side: nothing in the way, solid again
    w.yaw = Math.PI;
    w.snapCamera();
    settle(w, 60);
    expect(fade(w, 'torii-post-w').opacity).toBe(1);
    for (const m of fade(w, 'torii-post-w').materials) expect(m.depthWrite).toBe(true);
    world.dispose();
  });

  it('fades the path lamp for a player walking in at the gate, seen from the park', () => {
    const { world, w } = make();
    w.playerPos.set(-12, 0, 10.6);
    w.yaw = 0; // the camera to the north (+z), inside the park, the lamp at (-12, 13) between
    w.pitch = 0.2;
    w.snapCamera();
    settle(w);
    expect(w.camera.position.z).toBeGreaterThan(13.4);
    expect(fade(w, 'gate-lamp').opacity).toBeCloseTo(FADE_OPACITY, 2);
    world.dispose();
  });

  it('fades the vending machine and the utility pole beside the gate when they stand in the way', () => {
    const { world, w } = make();
    // under the gate, the camera low and swung round to the west-north-west: the machine at (-14.4, 9.9) is between
    w.playerPos.set(-12, 0, 9.2);
    w.yaw = 5.24;
    w.pitch = 0.12;
    w.snapCamera();
    settle(w);
    expect(fade(w, 'gate-vending').opacity).toBeCloseTo(FADE_OPACITY, 2);
    expect(fade(w, 'gate-pole').opacity).toBe(1);
    // by the east post, the camera to the west and a little south: the pole at (-16, 8.4) is between
    w.playerPos.set(-10.6, 0, 9.9);
    w.yaw = 4.45;
    w.pitch = 0.32;
    w.snapCamera();
    settle(w, 60);
    expect(fade(w, 'gate-pole').opacity).toBeCloseTo(FADE_OPACITY, 2);
    world.dispose();
  });

  it('leaves everything solid on the street, far from the gate', () => {
    const { world, w } = make();
    w.playerPos.set(30, 0, 0);
    w.yaw = 0.4;
    w.snapCamera();
    settle(w);
    for (const f of w.city.fades) expect(f.opacity, f.name).toBe(1);
    world.dispose();
  });
});
