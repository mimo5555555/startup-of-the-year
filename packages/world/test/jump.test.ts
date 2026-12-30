// The jump (src/jump.ts): the space bar or the HUD's button. Only the figure goes up: where the player stands on the map, the collisions
// and the camera stay on the ground. Friends in a shared world hear how many jumps somebody has made, and draw the whole arc themselves.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AvatarSpec } from '@lw/content';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import { CHARACTERS } from '@lw/content';
import { Avatar } from '../src/avatar';
import { JUMP_EARLY_S, JUMP_M, JUMP_S, Jumper, jumpHeight } from '../src/jump';
import { RemotePlayers } from '../src/remote';
import { TokyoWorld } from '../src/world';

/** the listeners the world puts on the window, so that a test can press a key */
const keys: Record<string, ((e: unknown) => void)[]> = {};
beforeAll(() => {
  installFakeDom();
  (globalThis as unknown as { window: { addEventListener(t: string, f: (e: unknown) => void): void } }).window.addEventListener = (t, f) => {
    (keys[t] ??= []).push(f);
  };
});

const LOOK: AvatarSpec = { skin: '#f1c7a5', hair: { style: 'short', color: '#2a2a2a' }, top: '#4f7fe8', bottom: '#333344', shoes: '#222222', accent: '#e5527c', accessories: [] };
type Internals = {
  playerPos: THREE.Vector3;
  yaw: number;
  step(dt: number): void;
  camPos: THREE.Vector3;
  player: Avatar;
};
const build = () => {
  for (const k of Object.keys(keys)) keys[k] = [];
  const world = new TokyoWorld({ canvas: fakeCanvas(), characters: CHARACTERS, quality: 'low' });
  return { world, w: world as unknown as Internals };
};
const press = (key: string, more: object = {}) => {
  const e = { key, repeat: false, target: null, prevented: false, preventDefault: () => void (e.prevented = true), ...more };
  for (const f of keys.keydown ?? []) f(e);
  return e;
};
const release = (key: string) => (keys.keyup ?? []).forEach((f) => f({ key, target: null }));

describe('the arc', () => {
  it('leaves the ground at once, tops out half way, and is down again after JUMP_S', () => {
    expect(jumpHeight(0)).toBe(0);
    expect(jumpHeight(1 / 60)).toBeGreaterThan(0.05);
    expect(jumpHeight(JUMP_S / 2)).toBeCloseTo(JUMP_M, 6);
    expect(jumpHeight(JUMP_S * 0.25)).toBeCloseTo(jumpHeight(JUMP_S * 0.75), 6);
    expect(jumpHeight(JUMP_S)).toBe(0);
    expect(jumpHeight(-1)).toBe(0);
  });

  it('is the same at every frame rate', () => {
    for (const fps of [20, 30, 60, 144]) {
      const j = new Jumper();
      j.start();
      let top = 0;
      let t = 0;
      while (j.inAir) {
        top = Math.max(top, j.step(1 / fps));
        t += 1 / fps;
      }
      expect(top, `${fps} fps`).toBeGreaterThan(JUMP_M * 0.95);
      expect(top).toBeLessThanOrEqual(JUMP_M);
      expect(t, `${fps} fps`).toBeGreaterThanOrEqual(JUMP_S - 1e-9);
      expect(t).toBeLessThan(JUMP_S + 1 / fps + 1e-9);
    }
  });

  it('a press in the air is ignored, one just before the landing starts the next jump', () => {
    const j = new Jumper();
    expect(j.start()).toBe(true);
    j.step(0.1);
    expect(j.start()).toBe(false);
    j.step(JUMP_S); // down: that press was too early
    expect(j.inAir).toBe(false);
    expect(j.count).toBe(1);
    j.start();
    j.step(JUMP_S - JUMP_EARLY_S / 2);
    j.start();
    expect(j.count).toBe(2);
    j.step(JUMP_EARLY_S);
    expect(j.inAir).toBe(true);
    expect(j.count).toBe(3);
  });
});

describe('the player jumps', () => {
  it('goes up and comes down where they stand; the map, the collisions and the camera stay on the ground', () => {
    const { world, w } = build();
    for (let i = 0; i < 60; i++) w.step(1 / 60); // the camera is at rest
    const at = w.playerPos.clone();
    const cam = w.camPos.y;
    expect(world.jump()).toBe(true);
    let top = 0;
    let bent = 0;
    for (let i = 0; i < 60; i++) {
      w.step(1 / 60);
      top = Math.max(top, world.snapshot().player.air);
      expect(w.playerPos.y).toBe(0);
      expect(w.player.root.position.y).toBeCloseTo(world.snapshot().player.air, 6);
      expect(w.camPos.y).toBeCloseTo(cam, 3);
      bent = Math.max(bent, Math.abs((w.player as unknown as { armR: THREE.Group }).armR.rotation.z));
    }
    expect(top).toBeGreaterThan(JUMP_M * 0.95);
    expect(bent).toBeGreaterThan(0.8); // the arms go out in the air
    expect(world.snapshot().player.air).toBe(0);
    expect(w.playerPos.distanceTo(at)).toBeLessThan(1e-6);
    world.dispose();
  });

  it('goes on walking at the same speed in the air, and through nothing', () => {
    const far = (jumping: boolean) => {
      const { world, w } = build();
      w.playerPos.set(-20, 0, 0);
      w.yaw = Math.PI / 2;
      world.setMove(0, 1);
      for (let i = 0; i < 150; i++) {
        if (jumping) world.jump();
        w.step(1 / 60);
      }
      const p = w.playerPos.clone();
      world.dispose();
      return p;
    };
    expect(far(true).distanceTo(far(false))).toBeLessThan(1e-6);
  });

  it('the shadow stays on the ground', () => {
    const a = new Avatar({ ...LOOK, height: 1.1 }, new THREE.MeshBasicMaterial());
    const blob = (a as unknown as { blob: THREE.Mesh }).blob;
    a.root.position.y = 0.66;
    a.setAir(0.66);
    a.update(1 / 60, 1);
    a.root.updateMatrixWorld(true);
    expect(new THREE.Vector3().setFromMatrixPosition(blob.matrixWorld).y).toBeCloseTo(0.02 * 1.1, 6);
    expect(blob.scale.x).toBeLessThan(1);
    a.root.position.y = 0;
    a.setAir(0);
    for (let i = 0; i < 60; i++) a.update(1 / 60, 1);
    expect(blob.position.y).toBeCloseTo(0.02, 6);
    expect(blob.scale.x).toBeCloseTo(1, 6);
  });

  it('not in a conversation, not while the world is paused; a door puts the feet down', () => {
    const { world, w } = build();
    const id = world.snapshot().npcs[0].id;
    world.teleportNear(id);
    world.enterConversation(id);
    expect(world.jump()).toBe(false);
    world.exitConversation();
    world.setPaused(true);
    expect(world.jump()).toBe(false);
    world.setPaused(false);
    expect(world.jump()).toBe(true);
    w.step(0.05);
    w.step(0.05);
    expect(world.snapshot().player.air).toBeGreaterThan(0.2);
    world.teleportNear(id);
    expect(world.snapshot().player.air).toBe(0);
    expect(w.player.root.position.y).toBe(0);
    world.dispose();
  });

  it('jumps on the ride too', () => {
    const { world, w } = build();
    world.setRide('bike');
    world.jump();
    w.step(0.05);
    w.step(0.05);
    const ride = (world as unknown as { rideMesh: THREE.Object3D }).rideMesh;
    expect(ride.position.y).toBeCloseTo(world.snapshot().player.air, 6);
    expect(ride.position.y).toBeGreaterThan(0.2);
    world.dispose();
  });
});

describe('the keys', () => {
  it('the space bar jumps once per press, and never scrolls the page', () => {
    const { world, w } = build();
    expect(press(' ').prevented).toBe(true);
    expect(world.playerPose().j).toBe(1);
    for (let i = 0; i < 60; i++) {
      press(' ', { repeat: true }); // held down
      w.step(1 / 60);
    }
    expect(world.playerPose().j).toBe(1);
    release(' ');
    press(' ');
    expect(world.playerPose().j).toBe(2);
    world.dispose();
  });

  it('is typed in a text box and presses a focused button, instead of jumping', () => {
    const { world } = build();
    const inside = (tag: string) => ({ closest: (sel: string) => (sel.split(/,\s*/).includes(tag) ? {} : null) });
    for (const tag of ['input', 'textarea', 'button', 'a']) expect(press(' ', { target: inside(tag) }).prevented, tag).toBe(false);
    expect(world.playerPose().j).toBe(0);
    // the arrows still walk with a button focused; in a text box they move the cursor
    expect(press('ArrowUp', { target: inside('button') }).prevented).toBe(true);
    expect(press('ArrowUp', { target: inside('input') }).prevented).toBe(false);
    world.dispose();
  });

  it('leaves the keys to another screen, a sheet or a conversation', () => {
    const { world, w } = build();
    const start = w.playerPos.clone();
    const quiet = (why: string) => {
      expect(press(' ').prevented, why).toBe(false);
      expect(press('ArrowDown').prevented, why).toBe(false);
      release('ArrowDown');
    };
    world.setActive(false);
    quiet('another screen');
    world.setActive(true);
    // a key that was down when the sheet opened does not walk on behind it
    press('w');
    world.setKeys(false);
    quiet('a sheet');
    for (let i = 0; i < 20; i++) w.step(1 / 60);
    expect(w.playerPos.distanceTo(start)).toBeLessThan(1e-6);
    world.setKeys(true);
    expect(world.playerPose().j).toBe(0);
    expect(press(' ').prevented).toBe(true);
    expect(world.playerPose().j).toBe(1);
    world.dispose();
  });
});

describe('friends see it', () => {
  const setup = () => {
    const mat = new THREE.MeshBasicMaterial();
    const scene = new THREE.Scene();
    const players = new RemotePlayers(scene, mat, mat, LOOK);
    players.upsert('p1', 'Ali', null);
    const pose = (j?: number, place = 'tokyo') => ({ x: 0, z: 0, h: 0, m: 0, place, ...(j === undefined ? {} : { j }) });
    /** the highest their feet get over the next second */
    const top = (from: number) => {
      let best = 0;
      for (let t = from; t < from + 1000; t += 16) {
        players.update(0.016, t, 'tokyo', t / 1000);
        best = Math.max(best, players.info('tokyo')[0].air);
      }
      return best;
    };
    return { scene, players, pose, top };
  };

  it('one more jump than before is drawn as a whole jump; the count they arrive with is not', () => {
    const { players, pose, top } = setup();
    players.pose('p1', pose(7), 1000);
    expect(top(1000)).toBe(0);
    players.pose('p1', pose(8), 2000);
    expect(top(2000)).toBeGreaterThan(JUMP_M * 0.95);
    players.pose('p1', pose(8), 3000);
    expect(top(3000)).toBe(0);
  });

  it('a page loaded again starts to count anew, and an older app sends no count: neither looks like a jump', () => {
    const { players, pose, top } = setup();
    players.pose('p1', pose(8), 1000);
    players.pose('p1', pose(0), 1100);
    expect(top(1100)).toBe(0);
    players.pose('p1', pose(), 2200);
    expect(top(2200)).toBe(0);
    players.pose('p1', pose(1), 3300);
    expect(top(3300)).toBeGreaterThan(JUMP_M * 0.95);
  });

  it('the ring they stand on stays on the ground', () => {
    const { scene, players, pose } = setup();
    players.pose('p1', pose(0), 1000);
    players.pose('p1', pose(1), 1100);
    players.update(0.016, 1250, 'tokyo', 1);
    players.update(0.2, 1450, 'tokyo', 1);
    const root = scene.children[scene.children.length - 1];
    expect(root.position.y).toBeGreaterThan(0.5);
    root.updateMatrixWorld(true);
    const ring = root.children.find((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.RingGeometry)!;
    expect(new THREE.Vector3().setFromMatrixPosition(ring.matrixWorld).y).toBeCloseTo(0.03, 6);
  });
});
