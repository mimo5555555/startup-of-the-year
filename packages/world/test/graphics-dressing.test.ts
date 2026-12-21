// The street's look: soft contact shadows under the furniture, the dressed drugstore and bookshop fronts, the passers-by's
// outfits, and the avatars' own contact shadow when the sun casts theirs.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fakeCanvas, installFakeDom } from './fakeDom';

vi.mock('three', async (importOriginal) => ({ ...(await importOriginal<typeof import('three')>()), WebGLRenderer: (await import('./fakeDom')).FakeRenderer }));

import { CHARACTERS } from '@lw/content';
import type { AvatarSpec } from '@lw/content';
import { Avatar } from '../src/avatar';
import { createBuildCtx } from '../src/buildctx';
import { FRONT_DRESSING, FRONT_STYLES } from '../src/buildings';
import { buildCity } from '../src/city';
import { CONTACT_SPREAD, CONTACT_Y, buildContactShadows } from '../src/contact';
import { DOOR_RETURN, LAMPS, PLAYER_RADIUS, SOUTH_FRONTS, VENDING, WALKERS, WALKER_RADIUS, type Rect } from '../src/layout';
import { cleanAvatarSpec } from '../src/remote';
import { TokyoWorld } from '../src/world';

installFakeDom();

const hits = (r: Rect, x: number, z: number, radius: number) => {
  const dx = x - Math.min(Math.max(x, r.x0), r.x1);
  const dz = z - Math.min(Math.max(z, r.z0), r.z1);
  return dx * dx + dz * dz < radius * radius - 1e-9;
};

/** the middle of each quad of the contact-shadow mesh */
const quadCentres = (m: THREE.Mesh) => {
  const pos = m.geometry.getAttribute('position');
  const out: Array<{ x: number; z: number }> = [];
  for (let q = 0; q < pos.count / 4; q++) {
    let x = 0;
    let z = 0;
    for (let j = 0; j < 4; j++) {
      x += pos.getX(q * 4 + j) / 4;
      z += pos.getZ(q * 4 + j) / 4;
    }
    out.push({ x, z });
  }
  return out;
};

describe('contact shadows', () => {
  it('makes nothing when there is nothing to stand on the ground', () => {
    expect(buildContactShadows([])).toBeNull();
  });

  it('lays one soft quad per spot flat on the ground, facing up, turned with its object and as dark as asked', () => {
    const m = buildContactShadows([
      { x: 2, z: 3, w: 2, d: 1 },
      { x: -1, z: 0, w: 2, d: 1, ry: Math.PI / 2, k: 0.3 },
    ])!;
    const pos = m.geometry.getAttribute('position');
    expect(pos.count).toBe(8);
    expect(m.geometry.getIndex()!.count).toBe(12);
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeCloseTo(CONTACT_Y, 6);
    const extent = (q: number, axis: 'x' | 'z') => {
      const v = [0, 1, 2, 3].map((j) => (axis === 'x' ? pos.getX(q * 4 + j) : pos.getZ(q * 4 + j)));
      return Math.max(...v) - Math.min(...v);
    };
    // the first lies along x, the second is turned a quarter and lies along z; both reach past their footprint
    expect(extent(0, 'x')).toBeCloseTo(2 * CONTACT_SPREAD, 5);
    expect(extent(0, 'z')).toBeCloseTo(1 * CONTACT_SPREAD, 5);
    expect(extent(1, 'x')).toBeCloseTo(1 * CONTACT_SPREAD, 5);
    expect(extent(1, 'z')).toBeCloseTo(2 * CONTACT_SPREAD, 5);
    expect(quadCentres(m)).toEqual([
      { x: expect.closeTo(2, 5), z: expect.closeTo(3, 5) },
      { x: expect.closeTo(-1, 5), z: expect.closeTo(0, 5) },
    ]);
    // the alpha in the vertex colour sets each one's darkness
    const col = m.geometry.getAttribute('color');
    expect(col.getW(0)).toBeCloseTo(1, 5);
    expect(col.getW(4)).toBeCloseTo(0.3, 5);
    // the first triangle faces up (+y), so it is seen from the camera above
    const idx = m.geometry.getIndex()!;
    const p = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, idx.getX(i));
    const n = new THREE.Vector3().crossVectors(p(1).sub(p(0)), p(2).sub(p(0)));
    expect(n.y).toBeGreaterThan(0);
    // see-through, and never writes depth (the avatars and the ground's own shading show through)
    const mat = m.material as THREE.MeshBasicMaterial;
    expect(mat.transparent).toBe(true);
    expect(mat.depthWrite).toBe(false);
  });
});

describe("the city's contact shadows", () => {
  const city = buildCity();
  const mesh = city.group.getObjectByName('contact-shadows') as THREE.Mesh | undefined;
  const centres = mesh ? quadCentres(mesh) : [];
  const near = (x: number, z: number) => centres.some((c) => Math.hypot(c.x - x, c.z - z) < 0.05);

  it('is one mesh of many spots', () => {
    expect(mesh).toBeTruthy();
    expect(centres.length).toBeGreaterThan(60);
  });

  it('sits under every vending machine, street lamp and bicycle, the post box and the café terrace', () => {
    for (const v of VENDING) expect(near(v.x, v.z), `vending ${v.x},${v.z}`).toBe(true);
    for (const x of LAMPS.northX) expect(near(x, LAMPS.northZ), `lamp ${x}`).toBe(true);
    for (const [x, z] of [
      [-19.8, -7.3],
      [11, -7.2],
      [24.5, -7.8],
      [-3.6, 8.2],
    ]) {
      expect(near(x, z), `bicycle ${x},${z}`).toBe(true);
    }
    expect(near(-2.6, 8.6)).toBe(true); // the post box
  });
});

describe('the dressed fronts', () => {
  const ids = Object.keys(FRONT_DRESSING) as Array<keyof typeof FRONT_DRESSING>;

  it('dresses the drugstore and the bookshop', () => {
    expect(ids.sort()).toEqual(['honya', 'yakkyoku']);
  });

  it.each(ids)('%s: an awning, a door and a window, its props on the pavement in front of it, each with a contact shadow and a board', (id) => {
    const sf = SOUTH_FRONTS.find((f) => f.id === id)!;
    const zf = sf.rect.z0;
    const { ctx, out } = createBuildCtx();
    FRONT_DRESSING[id]!(ctx, { id, cx: sf.cx, w: sf.w, zf, d: sf.rect.z1 - sf.rect.z0, style: FRONT_STYLES[id] });
    const solid = ctx.solid.build(ctx.toon)!;
    const glow = ctx.glow.build(ctx.glowMat)!;
    expect(solid.geometry.getAttribute('position').count).toBeGreaterThan(1500);
    // the lit window glass
    expect(glow.geometry.getAttribute('position').count).toBeGreaterThan(0);
    // what stands outside: inside the front's own stretch, on the pavement in front of the wall
    expect(out.colliders.length).toBeGreaterThanOrEqual(2);
    for (const c of out.colliders) {
      expect(c.x0).toBeGreaterThanOrEqual(sf.rect.x0);
      expect(c.x1).toBeLessThanOrEqual(sf.rect.x1);
      expect(c.z1).toBeLessThanOrEqual(zf);
      expect(c.z0).toBeGreaterThan(zf - 1.2);
    }
    expect(out.contacts.length).toBeGreaterThanOrEqual(out.colliders.length);
    // a board on the pavement, its sign facing the street (-z)
    const boards = ctx.group.children.filter((o) => (o as THREE.Mesh).geometry?.type === 'PlaneGeometry' && Math.abs(o.rotation.y - Math.PI) < 1e-9);
    expect(boards.length).toBe(1);
    expect(boards[0].position.z).toBeLessThan(zf);
  });

  it('keeps every walker\'s lane and the spot where the player comes out of a door clear of the street\'s furniture and the fronts\' props', () => {
    const city = buildCity();
    for (const [i, w] of WALKERS.entries()) {
      const pts = w.route.points;
      // a looping walker goes from its last point back to its second (world.updateWalkers)
      const legs = pts.slice(0, -1).map((p, k) => [p, pts[k + 1]]);
      if (w.route.loop) legs.push([pts[pts.length - 1], pts[1]]);
      for (const [[x0, z0], [x1, z1]] of legs) {
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.05));
        for (let s = 0; s <= n; s++) {
          const x = x0 + ((x1 - x0) * s) / n;
          const z = z0 + ((z1 - z0) * s) / n;
          // the dressed fronts and the street's furniture (lamps, poles, the crossing lights) alike
          for (const c of city.colliders) if (hits(c, x, z, WALKER_RADIUS)) throw new Error(`walker ${i} hits ${JSON.stringify(c)} at ${x.toFixed(2)},${z.toFixed(2)}`);
        }
      }
    }
    for (const [id, r] of Object.entries(DOOR_RETURN)) {
      for (const c of city.colliders) expect(hits(c, r!.x, r!.z, PLAYER_RADIUS), id).toBe(false);
    }
  });
});

const BASE: AvatarSpec = { skin: '#f4d0b4', hair: { style: 'short', color: '#2a2224' }, top: '#6bc7a6', bottom: '#2f3a57', shoes: '#ffffff', accent: '#c8423e', accessories: [] };
const vertexCount = (o: THREE.Object3D) => {
  let n = 0;
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.isMesh) n += m.geometry.getAttribute('position').count;
  });
  return n;
};
/** whether any vertex of the object has this colour */
const hasColour = (o: THREE.Object3D, hex: string) => {
  const want = new THREE.Color(hex);
  let found = false;
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    const col = m.isMesh ? m.geometry.getAttribute('color') : undefined;
    if (!col) return;
    for (let i = 0; i < col.count && !found; i++) {
      if (Math.abs(col.getX(i) - want.r) < 0.004 && Math.abs(col.getY(i) - want.g) < 0.004 && Math.abs(col.getZ(i) - want.b) < 0.004) found = true;
    }
  });
  return found;
};

describe('avatar outfits', () => {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  type Parts = { upper: THREE.Group; legL: THREE.Group };
  const parts = (spec: AvatarSpec) => new Avatar(spec, mat) as unknown as Parts;

  it('a skirt flares over the thighs in the bottom colour, and the legs under it show', () => {
    const plain = parts(BASE);
    const skirt = parts({ ...BASE, accessories: ['skirt'] });
    expect(vertexCount(skirt.upper)).toBeGreaterThan(vertexCount(plain.upper));
    expect(hasColour(plain.legL, BASE.bottom)).toBe(true);
    expect(hasColour(skirt.legL, BASE.bottom)).toBe(false);
  });

  it('a coat reaches below the waist in the top colour, belted in the accent', () => {
    const plain = parts(BASE);
    const coat = parts({ ...BASE, accessories: ['coat'] });
    expect(vertexCount(coat.upper)).toBeGreaterThan(vertexCount(plain.upper));
    expect(hasColour(plain.upper, BASE.accent)).toBe(false);
    expect(hasColour(coat.upper, BASE.accent)).toBe(true);
  });

  it('a kimono takes the place of both', () => {
    const kimono = parts({ ...BASE, accessories: ['kimono'] });
    const both = parts({ ...BASE, accessories: ['kimono', 'skirt', 'coat'] });
    expect(vertexCount(both.upper)).toBe(vertexCount(kimono.upper));
  });

  it('a shared-world spec keeps the new outfits', () => {
    expect(cleanAvatarSpec({ ...BASE, accessories: ['skirt', 'coat', 'jetpack'] }, BASE).accessories).toEqual(['skirt', 'coat']);
  });
});

describe("the avatar's own shadow", () => {
  const blob = (a: Avatar) => (a as unknown as { blob: THREE.Mesh }).blob;

  it('is the whole soft shadow without the sun, and a smaller contact shadow at the feet with it', () => {
    const a = new Avatar({ ...BASE, stocky: 1.2 }, new THREE.MeshBasicMaterial());
    a.setBlob(true);
    expect(blob(a).visible).toBe(true);
    expect(blob(a).scale.x).toBeCloseTo(1.2, 5);
    a.setBlob(false);
    expect(blob(a).visible).toBe(true);
    expect(blob(a).scale.x).toBeGreaterThan(0.5);
    expect(blob(a).scale.x).toBeLessThan(1.2 * 0.8);
  });

  it('stays under the player, the characters and the passers-by in high graphics', () => {
    const world = new TokyoWorld({ canvas: fakeCanvas(), characters: CHARACTERS, quality: 'high' });
    const w = world as unknown as { player: Avatar; npcs: Array<{ avatar: Avatar }>; walkers: Array<{ avatar: Avatar }> };
    for (const a of [w.player, ...w.npcs.map((n) => n.avatar), ...w.walkers.map((x) => x.avatar)]) expect(blob(a).visible).toBe(true);
    world.dispose();
  });

  it('follows the graphics setting for a friend in the shared world too, from the moment they join', () => {
    const world = new TokyoWorld({ canvas: fakeCanvas(), characters: CHARACTERS, quality: 'high' });
    const friend = () => (world as unknown as { remotes: { list: Map<string, { avatar: Avatar }> } }).remotes.list.get('p1')!.avatar;
    world.setRemote('p1', 'Ibrahim', { ...BASE });
    expect(blob(friend()).scale.x).toBeLessThan(0.8); // the sun casts theirs: a contact shadow at the feet
    world.setQuality('low');
    expect(blob(friend()).scale.x).toBeCloseTo(1, 5); // light graphics: the whole soft shadow
    world.setRemote('p1', 'Ibrahim', { ...BASE, top: '#d8433f' }); // a new outfit rebuilds the avatar
    expect(blob(friend()).scale.x).toBeCloseTo(1, 5);
    world.setQuality('high');
    expect(blob(friend()).scale.x).toBeLessThan(0.8);
    world.dispose();
  });
});

describe('passers-by', () => {
  it('look different from one another: outfits, builds and heights', () => {
    const world = new TokyoWorld({ canvas: fakeCanvas(), characters: CHARACTERS, quality: 'high' });
    const specs = (world as unknown as { walkers: Array<{ avatar: Avatar }> }).walkers.map((x) => x.avatar.spec);
    expect(specs.length).toBe(WALKERS.length);
    expect(new Set(specs.map((s) => [...s.accessories].sort().join('+'))).size).toBe(specs.length);
    expect(new Set(specs.map((s) => s.hair.style)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(specs.map((s) => s.height ?? 1)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(specs.map((s) => s.stocky ?? 1)).size).toBeGreaterThanOrEqual(3);
    expect(specs.some((s) => s.accessories.includes('skirt'))).toBe(true);
    expect(specs.some((s) => s.accessories.includes('coat'))).toBe(true);
    world.dispose();
  });
});
