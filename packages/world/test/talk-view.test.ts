// Whoever the player walks up to, in any town, by day: nothing stands between the follow camera and the player, on a phone (the camera 9.2 m behind)
// or on a computer (7.6 m). A tree's crown is no obstacle for the feet or for the camera's own collisions, so it is only seen here: in Madrid one
// filled the whole screen in front of the very first friend.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AMSTERDAM_CHARACTERS, BERLIN_CHARACTERS, CHARACTERS, MADRID_CHARACTERS, MOSCOW_CHARACTERS, type Character } from '@lw/content';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import { AMSTERDAM_DISTRICT } from '../src/amsterdam';
import { BERLIN_DISTRICT } from '../src/berlin';
import { TOKYO_DISTRICT, type District } from '../src/district';
import { MADRID_DISTRICT } from '../src/madrid';
import { MOSCOW_DISTRICT } from '../src/moscow';
import { TokyoWorld } from '../src/world';

beforeAll(installFakeDom);

const TOWNS: Array<[string, District, readonly Character[]]> = [
  ['Tokyo', TOKYO_DISTRICT, CHARACTERS],
  ['Madrid', MADRID_DISTRICT, MADRID_CHARACTERS],
  ['Amsterdam', AMSTERDAM_DISTRICT, AMSTERDAM_CHARACTERS],
  ['Berlin', BERLIN_DISTRICT, BERLIN_CHARACTERS],
  ['Moscow', MOSCOW_DISTRICT, MOSCOW_CHARACTERS],
];

describe.each(TOWNS)('in front of everybody in %s', (_, district, characters) => {
  it('the player is in sight of the camera', () => {
    const world = new TokyoWorld({ canvas: fakeCanvas(), characters: [...characters], quality: 'high', district });
    const w = world as unknown as {
      npcs: Array<{ id: string }>;
      city: { group: THREE.Group };
      scene: THREE.Scene;
      camera: THREE.Camera;
      playerPos: THREE.Vector3;
      dist: number;
      snapCamera(): void;
      step(dt: number): void;
    };
    w.step(1 / 60);
    const solid: THREE.Object3D[] = [];
    w.city.group.traverseVisible((o) => (o as THREE.Mesh).isMesh && !/sky/.test(o.name) && solid.push(o));
    expect(w.npcs.length).toBeGreaterThan(5);
    const hidden: string[] = [];
    for (const { id } of w.npcs) {
      for (const dist of [9.2, 7.6]) {
        world.teleportNear(id);
        w.dist = dist;
        w.snapCamera();
        w.scene.updateMatrixWorld(true);
        const cam = w.camera.position.clone();
        const head = w.playerPos.clone().setY(1.35);
        // from the player's head to the camera: a crown is met from outside, even when the camera is in it
        const ray = new THREE.Raycaster(head, cam.clone().sub(head).normalize(), 0.5, head.distanceTo(cam));
        const hit = ray.intersectObjects(solid, false)[0];
        if (hit) hidden.push(`${id} from ${dist} m: ${hit.object.name} at ${hit.point.toArray().map((v) => v.toFixed(1)).join(', ')}`);
      }
    }
    expect(hidden).toEqual([]);
    world.dispose();
  });
});
