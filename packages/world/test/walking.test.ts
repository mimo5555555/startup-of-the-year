// Mobile walking: "the character can slow down severely and barely move, as if something is holding it back". Measured in a
// phone-sized touch browser: the stick's push was applied twice (once in the speed, once more because the direction was not made
// unit length), so speed went with the square of the push: 20 px of thumb travel walked at 14% of the speed, 30 px at 41%. And a
// step that hit the end of a stool or a planter head-on stopped dead. moveCircle (collision.ts) slides and slips round such ends.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import { moveCircle, NUDGE_REACH, type SlideState } from '../src/collision';
import type { Rect } from '../src/layout';
import { TokyoWorld } from '../src/world';

beforeAll(installFakeDom);

const R = 0.42;
const open: Rect = { x0: -50, x1: 50, z0: -50, z1: 50 };
/** walks `secs` at 4.1 m/s along (ux, uz) in 60 Hz frames, the way the world does */
const walk = (p: { x: number; z: number }, ux: number, uz: number, rects: Rect[], secs: number, slide: SlideState | undefined, bounds = open) => {
  const dt = 1 / 60;
  const l = Math.hypot(ux, uz);
  for (let t = 0; t < secs - 1e-9; t += dt) moveCircle(p, (ux / l) * 4.1 * dt, (uz / l) * 4.1 * dt, R, rects, bounds, 0.25, slide);
  return p;
};

describe('moveCircle', () => {
  const stool: Rect = { x0: -0.25, x1: 0.25, z0: -0.25, z1: 0.25 };
  const wall: Rect = { x0: -10, x1: 10, z0: -0.5, z1: 0.5 };

  it('moves the whole way when nothing is in the way', () => {
    const p = walk({ x: 0, z: 5 }, 0, -1, [], 1, { side: 0 });
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(5 - 4.1, 1);
  });

  it('slips round a stool hit head-on, instead of stopping dead against it', () => {
    for (const offset of [0, 0.1, -0.2, 0.3]) {
      const slide = { side: 0 };
      const p = walk({ x: offset, z: 3 }, 0, -1, [stool], 2, slide);
      expect(p.z, `offset ${offset}`).toBeLessThan(-1.5); // past it
    }
  });

  it('without the slide state it stops against the stool, as before', () => {
    const p = walk({ x: 0, z: 3 }, 0, -1, [stool], 2, undefined);
    expect(p.z).toBeCloseTo(0.25 + R, 3);
  });

  it('slips round the end of a wall hit within reach of its corner', () => {
    const p = walk({ x: 9.8, z: 3 }, 0, -1, [wall], 2, { side: 0 });
    expect(p.z).toBeLessThan(-1);
    expect(p.x).toBeGreaterThan(10);
  });

  it('stops head-on against a long wall, with no sideways drift', () => {
    const p = walk({ x: 2, z: 3 }, 0, -1, [wall], 2, { side: 0 });
    expect(p.z).toBeCloseTo(0.5 + R, 3);
    expect(p.x).toBeCloseTo(2, 6);
    expect(10 - 2).toBeGreaterThan(NUDGE_REACH + R); // the corner is out of reach
  });

  it('still slides along a wall walked into at an angle, at the speed along it', () => {
    const p = walk({ x: -5, z: 0.5 + R }, 1, -0.5, [wall], 1, { side: 0 });
    expect(p.z).toBeCloseTo(0.5 + R, 3);
    expect(p.x - -5).toBeGreaterThan(4.1 * 0.89 * 0.95); // cos(26.6 degrees) of the speed
  });

  it('stops in a corner and at the edge of the world', () => {
    const corner: Rect[] = [
      { x0: -5, x1: 0, z0: -0.5, z1: 0.5 },
      { x0: -0.5, x1: 0.5, z0: -0.5, z1: 5 },
    ];
    const p = walk({ x: -2, z: 2 }, 1, -1, corner, 2, { side: 0 });
    expect(p.x).toBeLessThan(-0.5 - R + 1e-3);
    expect(p.z).toBeGreaterThan(0.5 + R - 1e-3);
    const edge: Rect = { x0: -5, x1: 5, z0: -5, z1: 5 };
    const q = walk({ x: 0, z: 0 }, 0, -1, [], 3, { side: 0 }, edge);
    expect(q).toEqual({ x: 0, z: -5 });
  });

  it('keeps going round the same side (no flip-flop on a stool hit dead centre)', () => {
    const slide = { side: -1 };
    const p = walk({ x: 0, z: 3 }, 0, -1, [stool], 2, slide);
    expect(slide.side).toBe(-1);
    expect(p.x).toBeLessThan(0);
  });

  it('a fast frame still cannot jump through a thin box', () => {
    const thin: Rect = { x0: -3, x1: 3, z0: -0.05, z1: 0.05 };
    const p = { x: 0, z: 1 };
    moveCircle(p, 0, -3, R, [thin], open, 0.25, { side: 0 });
    expect(p.z).toBeGreaterThan(0);
  });
});

type Internals = { playerPos: THREE.Vector3; yaw: number; step(dt: number): void; vel: THREE.Vector3; playerHeading: number };

describe('the stick: speed follows the push once, not squared', () => {
  const speedAt = (x: number, y: number) => {
    const world = new TokyoWorld({ canvas: fakeCanvas(), characters: [], quality: 'low' });
    const w = world as unknown as Internals;
    w.playerPos.set(-20, 0, 0); // the open street
    w.yaw = Math.PI / 2; // forward is -x
    world.setMove(x, y);
    for (let i = 0; i < 30; i++) w.step(1 / 60); // up to speed
    const a = w.playerPos.clone();
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    const v = w.playerPos.distanceTo(a);
    world.dispose();
    return v;
  };

  it('a full push walks at the walking speed, keys or stick', () => {
    expect(speedAt(0, 1)).toBeCloseTo(4.1, 1);
  });

  it('half a push walks at well over half the speed (was a quarter)', () => {
    const half = speedAt(0, 0.5);
    expect(half).toBeCloseTo(4.1 * 0.575, 1);
    expect(half / speedAt(0, 1)).toBeGreaterThan(0.55);
  });

  it('a sideways or diagonal push is just as fast as a forward one', () => {
    expect(speedAt(0.5, 0)).toBeCloseTo(speedAt(0, 0.5), 2);
    expect(speedAt(0.6, 0.6)).toBeCloseTo(4.1 * Math.min(1, Math.hypot(0.6, 0.6) * 1.15), 1);
    expect(speedAt(0.75, 0.75)).toBeCloseTo(4.1, 1);
  });

  it('faces the way it actually goes', () => {
    const world = new TokyoWorld({ canvas: fakeCanvas(), characters: [], quality: 'low' });
    const w = world as unknown as Internals;
    w.playerPos.set(-20, 0, 0);
    w.yaw = Math.PI / 2;
    world.setMove(0, 1);
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(Math.abs(Math.sin(w.playerHeading - -Math.PI / 2))).toBeLessThan(0.05);
    world.dispose();
  });
});
