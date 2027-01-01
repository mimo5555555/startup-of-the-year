// Everybody has a face: whatever hair and hat somebody wears, nothing hangs over the eyes, the brows or the cheeks.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AMSTERDAM_CHARACTERS, BERLIN_CHARACTERS, CHARACTERS, MADRID_CHARACTERS, MOSCOW_CHARACTERS, type Accessory, type AvatarSpec, type HairStyle } from '@lw/content';
import type { Emotion } from '@lw/content';
import { Avatar } from '../src/avatar';

const SKIN = '#f1c9a6';
const HAIR: HairStyle[] = ['short', 'bob', 'ponytail', 'bun', 'spiky', 'long', 'bald'];
const HATS: Accessory[][] = [[], ['headband'], ['cap'], ['beanie'], ['helmet'], ['glasses'], ['cap', 'glasses']];

/** the colour of the first thing a look straight at the face meets, at (x, y) from the middle of the head (`from` 'side': at the ear) */
function seenAt(avatar: Avatar, x: number, y: number, from: 'front' | 'side' = 'front'): string {
  avatar.root.updateMatrixWorld(true);
  // measured in the avatar's own size (people are taller and shorter)
  const k = avatar.root.scale.y;
  const centre = 0.56 + 0.6 + 0.27;
  const ray =
    from === 'side'
      ? new THREE.Raycaster(new THREE.Vector3(3, (centre + y) * k, x * k), new THREE.Vector3(-1, 0, 0))
      : new THREE.Raycaster(new THREE.Vector3(x * k, (centre + y) * k, 3), new THREE.Vector3(0, 0, -1));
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

describe('moods', () => {
  const spec: AvatarSpec = { skin: SKIN, hair: { style: 'short', color: '#1c1a1d' }, top: '#3fa7a0', bottom: '#343b55', shoes: '#ffffff', accent: '#3b7fd1', accessories: [] };
  const BROW = 7; // columns of a brow, and of the mouth
  const MOUTH = 15;
  /** the face after a second in this mood: for each column of a strip the height of its middle and how tall it is there */
  const faceOf = (mood: Emotion, talk?: number, accessories: Accessory[] = []) => {
    const a = new Avatar({ ...spec, accessories }, material);
    a.setEmotion(mood);
    if (talk !== undefined) a.setMouthLevel(talk);
    for (let i = 0; i < 90; i++) a.update(1 / 60, i / 60);
    let mesh: THREE.Mesh | undefined;
    a.root.traverse((o) => {
      if (o.name === 'face') mesh = o as THREE.Mesh;
    });
    const pos = mesh!.geometry.getAttribute('position');
    const strip = (from: number, cols: number) => Array.from({ length: cols }, (_, i) => ({ y: (pos.getY(from + i * 2) + pos.getY(from + i * 2 + 1)) / 2, tall: pos.getY(from + i * 2) - pos.getY(from + i * 2 + 1) }));
    const right = strip(0, BROW);
    const left = strip(BROW * 2, BROW);
    return {
      // both brows from the nose to the temple
      brows: [right.reverse(), left],
      mouth: pos.count > BROW * 4 ? strip(BROW * 4, MOUTH) : [],
    };
  };
  const corners = (f: ReturnType<typeof faceOf>) => (f.mouth[0].y + f.mouth[MOUTH - 1].y) / 2 - f.mouth[(MOUTH - 1) / 2].y;
  /** how much higher a brow is at the nose than at the temple */
  const worry = (f: ReturnType<typeof faceOf>) => Math.max(...f.brows.map((b) => b[0].y - b[BROW - 1].y));
  const gape = (f: ReturnType<typeof faceOf>) => Math.max(...f.mouth.map((m) => m.tall));

  it('everybody looks friendly until a line says otherwise', () => {
    // the corners of the mouth are up, and no brow hangs at the temple: that is how worry is drawn
    for (const mood of ['neutral', 'happy', 'excited'] as const) {
      expect(corners(faceOf(mood)), mood).toBeGreaterThan(0.01);
      expect(worry(faceOf(mood)), mood).toBeLessThan(0.008);
    }
    expect(corners(faceOf('happy'))).toBeGreaterThan(corners(faceOf('neutral')) * 1.3);
  });

  it('a sad face hangs, a puzzled one lifts one brow, a surprised one stands open', () => {
    expect(corners(faceOf('sad'))).toBeLessThan(-0.01);
    expect(worry(faceOf('sad'))).toBeGreaterThan(0.02);
    const [r, l] = faceOf('confused').brows.map((b) => b[3].y);
    expect(Math.abs(r - l)).toBeGreaterThan(0.02);
    const [r0, l0] = faceOf('neutral').brows.map((b) => b[3].y);
    expect(Math.abs(r0 - l0)).toBeLessThan(0.001);
    expect(gape(faceOf('surprised'))).toBeGreaterThan(gape(faceOf('neutral')) * 3);
    expect(faceOf('surprised').brows[0][3].y).toBeGreaterThan(faceOf('neutral').brows[0][3].y + 0.01);
  });

  it('the mouth opens with the voice, whatever the mood, and a mask covers it', () => {
    for (const mood of ['neutral', 'happy', 'excited', 'surprised', 'confused', 'sad'] as const) expect(gape(faceOf(mood, 1)), mood).toBeGreaterThan(Math.max(0.07, gape(faceOf(mood, 0))));
    expect(faceOf('happy', 1, ['mask']).mouth).toEqual([]);
  });

  it('glasses sit in front of the face, whole, with the brows above them', () => {
    const a = new Avatar({ ...spec, accessories: ['glasses'] }, material);
    const frame = '#2b2b36';
    for (const side of [-1, 1]) {
      // the inner edge of each rim sank into the face beside the nose
      expect(near(seenAt(a, side * 0.0459, 0.005), frame), `inner rim: ${seenAt(a, side * 0.0459, 0.005)}`).toBe(true);
      expect(near(seenAt(a, side * 0.188, 0.005), frame), `outer rim: ${seenAt(a, side * 0.188, 0.005)}`).toBe(true);
    }
    expect(near(seenAt(a, 0, 0.02), frame), `bridge: ${seenAt(a, 0, 0.02)}`).toBe(true);
    const rim = 0.005 + 0.076 + 0.0105;
    for (const b of faceOf('neutral', 0, ['glasses']).brows) expect(b[3].y).toBeGreaterThan(rim);
  });

  it('ears stand out of short hair, and a bob hangs over them', () => {
    const at = (style: HairStyle) => seenAt(new Avatar({ ...spec, hair: { style, color: '#1c1a1d' } }, material), 0, -0.01, 'side');
    const ear = '#efbe8f'; // the skin, a shade darker
    for (const style of ['short', 'ponytail', 'bun', 'spiky', 'bald'] as const) expect(near(at(style), ear), `${style}: ${at(style)}`).toBe(true);
    for (const style of ['bob', 'long'] as const) expect(near(at(style), '#1c1a1d'), `${style}: ${at(style)}`).toBe(true);
  });
});
