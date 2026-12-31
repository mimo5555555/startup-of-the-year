// Everybody has a face: whatever hair and hat somebody wears, nothing hangs over the eyes, the brows or the cheeks.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AMSTERDAM_CHARACTERS, BERLIN_CHARACTERS, CHARACTERS, MADRID_CHARACTERS, MOSCOW_CHARACTERS, type Accessory, type AvatarSpec, type HairStyle } from '@lw/content';
import { Avatar } from '../src/avatar';

const SKIN = '#f1c9a6';
const HAIR: HairStyle[] = ['short', 'bob', 'ponytail', 'bun', 'spiky', 'long', 'bald'];
const HATS: Accessory[][] = [[], ['headband'], ['cap'], ['beanie'], ['helmet'], ['glasses'], ['cap', 'glasses']];

/** the colour of the first thing a look straight at the face meets, at (x, y) from the middle of the head */
function seenAt(avatar: Avatar, x: number, y: number): string {
  avatar.root.updateMatrixWorld(true);
  // measured in the avatar's own size (people are taller and shorter)
  const k = avatar.root.scale.y;
  const centre = 0.56 + 0.6 + 0.27;
  const ray = new THREE.Raycaster(new THREE.Vector3(x * k, (centre + y) * k, 3), new THREE.Vector3(0, 0, -1));
  const meshes: THREE.Object3D[] = [];
  avatar.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.getAttribute('color')) meshes.push(o);
  });
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit?.face) return 'nothing';
  const c = (hit.object as THREE.Mesh).geometry.getAttribute('color') as THREE.BufferAttribute;
  return `#${new THREE.Color(c.getX(hit.face.a), c.getY(hit.face.a), c.getZ(hit.face.a)).getHexString()}`;
}
/** colours carry a little jitter: the same skin when no channel is far off */
const near = (a: string, b: string) => {
  const p = new THREE.Color(a);
  const q = new THREE.Color(b);
  return Math.max(Math.abs(p.r - q.r), Math.abs(p.g - q.g), Math.abs(p.b - q.b)) < 0.09;
};
/** between the brows, beside the eyes, under them: places of plain skin (the glasses' rims pass elsewhere) */
const PLACES: Array<[string, number, number]> = [
  ['between the eyes', 0, 0.03],
  ['between the brows', 0, 0.085],
  ['under the left eye', -0.1, -0.095],
  ['under the right eye', 0.1, -0.095],
];
const material = new THREE.MeshBasicMaterial({ vertexColors: true });

describe('faces', () => {
  for (const style of HAIR) {
    for (const accessories of HATS) {
      it(`${style} hair${accessories.length ? ` with ${accessories.join(' and ')}` : ''} leaves the face free`, () => {
        const spec: AvatarSpec = { skin: SKIN, hair: { style, color: '#1c1a1d' }, top: '#3fa7a0', bottom: '#343b55', shoes: '#ffffff', accent: '#3b7fd1', accessories };
        const a = new Avatar(spec, material);
        for (const [where, x, y] of PLACES) expect(near(seenAt(a, x, y), SKIN), `${where}: ${seenAt(a, x, y)}`).toBe(true);
        // and the eyes themselves are in front of everything
        for (const side of [-1, 1]) expect(near(seenAt(a, side * 0.118, -0.01), '#2a2230'), `eye: ${seenAt(a, side * 0.118, -0.01)}`).toBe(true);
      });
    }
  }

  it('is true for everybody in the towns', () => {
    const people = [...CHARACTERS, ...MADRID_CHARACTERS, ...AMSTERDAM_CHARACTERS, ...BERLIN_CHARACTERS, ...MOSCOW_CHARACTERS];
    expect(people.length).toBeGreaterThan(60);
    const hidden = people.filter((c) => {
      const a = new Avatar(c.avatar, material);
      return !near(seenAt(a, 0, 0.03), c.avatar.skin) || !near(seenAt(a, 0, 0.085), c.avatar.skin);
    });
    expect(hidden.map((c) => c.id)).toEqual([]);
  });
});
