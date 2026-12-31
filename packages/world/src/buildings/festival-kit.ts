// What Tokyo's festival (buildings/festival-park.ts) and the European towns' parties (buildings/town-party.ts) are both built from: things
// turned about their own middle, sagging strings with lights, one texture for all the signs, and the fireworks.
import * as THREE from 'three';
import { Batch, rng } from '../batch';
import { signTexture, type SignStyle } from '../textures';

/** local (lx, lz) of something turned by `ry` -> world (x, z); its front is local +z */
export const toWorld = (s: { x: number; z: number; ry: number }, lx: number, lz: number) => ({
  x: s.x + lx * Math.cos(s.ry) + lz * Math.sin(s.ry),
  z: s.z - lx * Math.sin(s.ry) + lz * Math.cos(s.ry),
});

/** A box in the frame of something turned by `ry`; `rx` tilts it before the turn (Batch rotates YXZ). */
export type Local = (lx: number, y0: number, lz: number, w: number, h: number, d: number, color: string, rx?: number) => void;
export const localBox = (b: Batch, s: { x: number; z: number; ry: number }): Local => (lx, y0, lz, w, h, d, color, rx = 0) => {
  const p = toWorld(s, lx, lz);
  b.boxB(p.x, y0, p.z, w, h, d, color, { ry: s.ry, rx });
};

/** Sample a sagging string between a and b (a parabola is close enough to a catenary at this scale). */
export const sagPoint = (a: THREE.Vector3, b: THREE.Vector3, t: number, sag: number) => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));

/** The string itself: `k` thin segments along the sag. */
export function drawString(b: Batch, from: THREE.Vector3, to: THREE.Vector3, sag: number, color = '#2b2224', k = 8): void {
  for (let i = 0; i < k; i++) {
    const p0 = sagPoint(from, to, i / k, sag);
    const p1 = sagPoint(from, to, (i + 1) / k, sag);
    const d = p1.clone().sub(p0);
    const len = d.length();
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    b.box(mid.x, mid.y, mid.z, 0.025, 0.025, len, color, { ry: Math.atan2(d.x, d.z), rx: -Math.asin(d.y / len) });
  }
}

/** A soft glow round every light: one additive point each, all in one draw call. */
export function haloCloud(at: readonly THREE.Vector3[], dot: THREE.Texture, size: number, color: string): { points: THREE.Points; material: THREE.PointsMaterial; dispose(): void } {
  const geometry = new THREE.BufferGeometry().setFromPoints([...at]);
  const material = new THREE.PointsMaterial({ size, map: dot, color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material);
  points.name = 'festival:halos';
  return {
    points,
    material,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// fireworks: one Points cloud, each burst a slot of particles animated on the CPU
// ---------------------------------------------------------------------------------------------

const BURSTS = 6;
const PER_BURST = 72;
const RISE_S = 0.9;
const LIFE_S = 2.6;
/** a new burst every this many seconds */
const EVERY_S = 0.85;
const FW_COLORS = ['#ff6a8a', '#ffd166', '#7ad7ff', '#b28cff', '#8dffb0', '#ffffff'];

interface Burst {
  t0: number;
  centre: THREE.Vector3;
  color: THREE.Color;
  /** false: the slot is free (its particles are black, so additive blending draws nothing) */
  alive: boolean;
}

/** The box in the sky the shells burst in. */
export interface FireworksArea {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export function makeFireworks(dot: THREE.Texture, area: FireworksArea) {
  const n = BURSTS * PER_BURST;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2, (area.z0 + area.z1) / 2), 40);
  const mat = new THREE.PointsMaterial({ size: 0.75, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const points = new THREE.Points(geo, mat);
  points.name = 'festival:fireworks';
  points.frustumCulled = false;
  points.visible = false;

  // unit directions on a sphere (Fibonacci), one set shared by every burst, with a per-particle speed
  const dirs: THREE.Vector3[] = [];
  const speed: number[] = [];
  const R = rng(77);
  for (let i = 0; i < PER_BURST; i++) {
    const y = 1 - ((i + 0.5) / PER_BURST) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    dirs.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    speed.push(0.8 + R() * 0.3);
  }
  const bursts: Burst[] = Array.from({ length: BURSTS }, () => ({ t0: 0, centre: new THREE.Vector3(), color: new THREE.Color(), alive: false }));
  let clock = 0;
  let next = 0;
  let k = 0;
  let on = false;

  const launch = () => {
    const b = bursts[k % BURSTS];
    const A = area;
    b.t0 = clock;
    b.centre.set(A.x0 + R() * (A.x1 - A.x0), A.y0 + R() * (A.y1 - A.y0), A.z0 + R() * (A.z1 - A.z0));
    b.color.set(FW_COLORS[k % FW_COLORS.length]);
    b.alive = true;
    k++;
  };

  const update = (dt: number) => {
    if (!points.visible) return;
    clock += dt;
    if (on && clock >= next) {
      launch();
      next = clock + EVERY_S * (0.75 + R() * 0.5);
    }
    // off and the last shell has faded: stop drawing the cloud at all
    if (!on && bursts.every((b) => !b.alive || clock - b.t0 > RISE_S + LIFE_S)) {
      points.visible = false;
      return;
    }
    for (let bi = 0; bi < BURSTS; bi++) {
      const b = bursts[bi];
      const age = clock - b.t0;
      if (b.alive && age > RISE_S + LIFE_S) b.alive = false;
      for (let i = 0; i < PER_BURST; i++) {
        const j = (bi * PER_BURST + i) * 3;
        if (!b.alive) {
          col[j] = col[j + 1] = col[j + 2] = 0;
          continue;
        }
        if (age < RISE_S) {
          // the shell climbs as one faint dot (72 of them stack into a bright one)
          const u = age / RISE_S;
          pos[j] = b.centre.x;
          pos[j + 1] = b.centre.y - 14 * (1 - u) * (1 - u);
          pos[j + 2] = b.centre.z;
          col[j] = col[j + 1] = col[j + 2] = 0.03;
          continue;
        }
        const t = age - RISE_S;
        const out = 6.5 * speed[i] * (1 - Math.exp(-2.6 * t));
        const d = dirs[i];
        pos[j] = b.centre.x + d.x * out;
        pos[j + 1] = b.centre.y + d.y * out - 0.9 * t * t;
        pos[j + 2] = b.centre.z + d.z * out;
        const fade = Math.pow(Math.max(0, 1 - t / LIFE_S), 1.6) * (t < 0.12 ? 1.6 : 1) * (0.85 + 0.15 * Math.sin(clock * 30 + i));
        col[j] = b.color.r * fade;
        col[j + 1] = b.color.g * fade;
        col[j + 2] = b.color.b * fade;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };

  return {
    points,
    update,
    /** on: bursts start at once; off: no new shells, the ones in the air finish */
    set(v: boolean) {
      if (v && !on) next = clock;
      on = v;
      if (v) points.visible = true;
    },
    get on() {
      return on;
    },
    /** stops at once and clears the sky (the festival is over) */
    reset() {
      on = false;
      for (const b of bursts) b.alive = false;
      col.fill(0);
      geo.attributes.color.needsUpdate = true;
      points.visible = false;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// signs: one canvas atlas for all of them (at most `ATLAS.slots`), drawn as one merged mesh
// ---------------------------------------------------------------------------------------------

const ATLAS = { w: 512, slotH: 128, slots: 8 };

/** Every sign of a festival on one texture: `slot(i)` is the v range of the i-th. */
export function signAtlas(signs: ReadonlyArray<{ text: string; style: SignStyle }>): { texture: THREE.CanvasTexture; slot: (i: number) => [number, number] } {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS.w;
  canvas.height = ATLAS.slotH * ATLAS.slots;
  const ctx = canvas.getContext('2d')!;
  // each sign is drawn with the street's own sign painter, then copied into its slot
  signs.forEach((s, i) => {
    const t = signTexture(s.text, s.style, ATLAS.w, ATLAS.slotH);
    ctx.drawImage(t.image as HTMLCanvasElement, 0, i * ATLAS.slotH);
    t.dispose();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // v runs bottom-up in three.js (flipY): slot i covers v from 1 - (i+1)/slots to 1 - i/slots
  return { texture, slot: (i) => [1 - (i + 1) / ATLAS.slots, 1 - i / ATLAS.slots] };
}

/** a sign plane (w x h) with its uvs set to one atlas slot, placed and turned */
export function signQuad(w: number, h: number, v: [number, number], x: number, y: number, z: number, ry: number) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > 0.5 ? v[1] : v[0]);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)));
  return g;
}
