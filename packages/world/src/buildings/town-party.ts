// The party of a European town (Chapter 7 of its story, docs/GAME_DESIGN.md §11.7): strings of bulbs and pennants between poles, a stage with
// a friend's music on it (or, in Amsterdam, a bridge with decorated boats on both sides), a table of food, and neighbours dancing. One
// builder for all of them: a town only says where things stand and in which colours (`../parties.ts`). Like Tokyo's festival it is built
// by the world on the first `setFestival(true)` and merged into a handful of draw calls (the same budget: +8 calls, +12k triangles).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Batch } from '../batch';
import type { FestivalDef, FestivalExtras, FestivalMaterials, FestivalPark, LightingPreset } from '../festival';
import { boxRect, type Rect } from '../layout';
import { blobTexture, type SignStyle } from '../textures';
import { FESTIVAL_STAGE_PICK } from './festival-park';
import { drawString, haloCloud, localBox, makeFireworks, sagPoint, signAtlas, signQuad, toWorld, type FireworksArea } from './festival-kit';

export interface PartyStage {
  x: number;
  z: number;
  /** rotation.y: its front faces local +z (Math.PI: north, to the street) */
  ry: number;
  w: number;
  d: number;
  h: number;
  /** what stands on it */
  gear: 'guitar' | 'drums' | 'decks';
  /** the cloth round it, two colours in turn */
  cloth: readonly [string, string];
  /** the colour of the curtain at the back; without one one looks through to the wall behind it */
  curtain?: string;
  /** how far behind it the way is shut (the strip up to a wall) */
  behind?: number;
}

export type PartyFood = 'tortilla' | 'cake' | 'appleCake' | 'sponge' | 'pastries' | 'pretzels' | 'bread' | 'bowl' | 'jug' | 'cups' | 'samovar';

export interface PartyTable {
  x: number;
  z: number;
  ry: number;
  w: number;
  cloth: readonly [string, string];
  /** what is on it, from its left to its right */
  food: readonly PartyFood[];
  /** the jug's and the cups' colour */
  drink?: string;
  behind?: number;
}

export interface PartyDancer {
  x: number;
  z: number;
  /** which way they face while they dance */
  ry: number;
  /** the floor under them (a boat's deck); on the ground they are in the way */
  y?: number;
  /** another shirt than their look's */
  top?: string;
}

export interface PartyBoat {
  x: number;
  z: number;
  len: number;
  hull: string;
}

/** a pole by its number, or one of the two posts at the stage's front */
type Post = number | 'L' | 'R';
type PartyString = readonly [from: Post, to: Post, sag: number];

export interface TownParty {
  /** the board on top of the stage; without a stage a banner between two poles */
  sign: { text: string; style: SignStyle };
  banner?: { poles: readonly [number, number]; y: number };
  /** what the minimap calls it */
  label: string;
  /** where people dance: the coloured square on the minimap */
  floor: Rect;
  stage?: PartyStage;
  poles: ReadonlyArray<readonly [x: number, z: number, h?: number]>;
  /** never between the street and somebody to talk to: the camera is up there */
  bulbs: readonly PartyString[];
  pennants: readonly PartyString[];
  /** the pennants' colours, in turn */
  colours: readonly string[];
  tables: readonly PartyTable[];
  dancers: readonly PartyDancer[];
  boats?: readonly PartyBoat[];
  /** the friends' places */
  hosts: FestivalDef['hosts'];
  /** where the player stands for the closing scene */
  stand: FestivalDef['stage'];
  light: LightingPreset;
  fireworks?: FireworksArea;
  clear?: Rect;
}

/** how high the poles and the stage's posts are */
const POLE_H = 4.2;
const POST_H = 3.5;
/** half the ground a dancer takes */
const DANCER_R = 0.3;
const TABLE = { h: 0.8, d: 0.72 };
/** the music's speed: one sway to and fro in this many seconds */
const SWAY_S = 1.02;
/** farther than this from the player nobody is animated */
const DANCE_RANGE = 46;

export const partyStageRect = (s: PartyStage): Rect => {
  const r = boxRect(s.x, s.z, s.w + SPEAKER_W * 2 + 0.2, s.d);
  const back = s.behind ?? 0;
  return Math.cos(s.ry) < 0 ? { ...r, z1: r.z1 + back } : { ...r, z0: r.z0 - back };
};
export const partyTableRect = (t: PartyTable): Rect => {
  const across = Math.abs(Math.sin(t.ry)) > 0.5;
  const r = boxRect(t.x, t.z, across ? TABLE.d : t.w, across ? t.w : TABLE.d);
  const back = t.behind ?? 0;
  if (!back) return r;
  const f = toWorld({ x: 0, z: 0, ry: t.ry }, 0, -back);
  return { x0: r.x0 + Math.min(0, f.x), x1: r.x1 + Math.max(0, f.x), z0: r.z0 + Math.min(0, f.z), z1: r.z1 + Math.max(0, f.z) };
};

/** What the party adds to the street while it is on: things in the way, a stage the camera may not enter, one thing to tap, the minimap. */
export function partyExtras(p: TownParty): FestivalExtras {
  const colliders: Rect[] = [
    ...(p.stage ? [partyStageRect(p.stage)] : []),
    ...p.tables.map(partyTableRect),
    ...p.poles.map(([x, z]) => boxRect(x, z, 0.24, 0.24)),
    ...p.dancers.filter((d) => !d.y).map((d) => boxRect(d.x, d.z, DANCER_R * 2, DANCER_R * 2)),
  ];
  const occluders: FestivalExtras['occluders'] = p.stage ? [{ ...partyStageRect(p.stage), y1: p.stage.curtain ? POST_H : 1.6 }] : [];
  // a tap on the stage (or, without one, on the food) starts the party's conversation, as a tap on Tokyo's stage starts the speech
  const at = p.stage ? { x: p.stage.x, y: 1.5, z: p.stage.z, r: 1.8 } : { x: p.tables[0]!.x, y: 0.9, z: p.tables[0]!.z, r: 1.2 };
  return {
    colliders,
    occluders,
    picks: [{ id: FESTIVAL_STAGE_PICK, pos: new THREE.Vector3(at.x, at.y, at.z), radius: at.r }],
    mapRects: [
      { ...p.floor, color: '#ffb46b', label: p.label },
      ...(p.stage ? [{ ...boxRect(p.stage.x, p.stage.z, p.stage.w, p.stage.d), color: '#e2504a' }] : []),
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// the stage, the tables, the boats
// ---------------------------------------------------------------------------------------------

const SPEAKER_W = 0.62;
const DARK = '#23232b';

/** a flat triangle hanging from its upper edge, seen from both sides */
const PENNANT = (() => {
  const g = new THREE.BufferGeometry();
  const v = [-0.5, 0, 0, 0.5, 0, 0, 0, -1, 0];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...v, v[3]!, v[4]!, v[5]!, v[0]!, v[1]!, v[2]!, v[6]!, v[7]!, v[8]!]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  return g;
})();

function buildPartyStage(solid: Batch, glow: Batch, s: PartyStage, lights: THREE.Vector3[]): void {
  const box = localBox(solid, s);
  const lit = localBox(glow, s);
  const at = (lx: number, lz: number) => toWorld(s, lx, lz);
  // the floor and the cloth round it
  box(0, 0, 0, s.w, s.h, s.d, '#8a6a4e');
  box(0, s.h, 0, s.w + 0.08, 0.05, s.d + 0.08, '#b88a5e');
  const strips = 11;
  for (let i = 0; i < strips; i++) box(-s.w / 2 + ((i + 0.5) * s.w) / strips, 0.03, s.d / 2 + 0.02, s.w / strips, s.h - 0.05, 0.02, s.cloth[i % 2]!);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) box(side * (s.w / 2 + 0.02), 0.03, -s.d / 2 + ((i + 0.5) * s.d) / 5, 0.02, s.h - 0.05, s.d / 5, s.cloth[i % 2]!);
  // four posts and the beams on top, a row of coloured lamps along the front
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = at(sx * (s.w / 2 - 0.1), sz * (s.d / 2 - 0.1));
      solid.cyl(p.x, 0, p.z, 0.05, 0.06, POST_H, '#4a4a55', { seg: 6 });
    }
    box(sx * (s.w / 2 - 0.1), POST_H - 0.1, 0, 0.1, 0.1, s.d - 0.1, '#4a4a55');
  }
  for (const sz of [-1, 1]) box(0, POST_H - 0.1, sz * (s.d / 2 - 0.1), s.w, 0.1, 0.1, '#4a4a55');
  const lamps = ['#ff6a8a', '#ffd166', '#7ad7ff', '#ffd166', '#b28cff'];
  lamps.forEach((c, i) => {
    const lx = -s.w / 2 + 0.6 + ((s.w - 1.2) * i) / (lamps.length - 1);
    const p = at(lx, s.d / 2 - 0.1);
    solid.cyl(p.x, POST_H - 0.36, p.z, 0.09, 0.12, 0.24, DARK, { seg: 7 });
    glow.sphere(p.x, POST_H - 0.37, p.z, 0.1, c, { ws: 7, hs: 4 });
    lights.push(new THREE.Vector3(p.x, POST_H - 0.4, p.z));
  });
  // the curtain, in folds, lit from the front so that it stays bright behind whoever plays
  if (s.curtain) {
    const folds = 12;
    const a = new THREE.Color(s.curtain);
    const b = a.clone().multiplyScalar(0.86);
    for (let i = 0; i < folds; i++) lit(-s.w / 2 + ((i + 0.5) * s.w) / folds, s.h + 0.05, -s.d / 2 + 0.08 + (i % 2) * 0.03, s.w / folds, POST_H - s.h - 0.15, 0.03, `#${(i % 2 ? a : b).getHexString()}`);
  }
  // two speakers on either side
  for (const side of [-1, 1]) {
    const lx = side * (s.w / 2 + 0.08 + SPEAKER_W / 2);
    for (const y of [0, 0.74]) {
      box(lx, y, 0.35, SPEAKER_W, 0.72, 0.5, DARK);
      for (const [dy, r] of [[0.28, 0.2], [0.57, 0.09]] as const) {
        const p = at(lx, 0.61);
        solid.cyl(p.x, y + dy - 0.01, p.z, r, r * 0.8, 0.03, '#4b4b58', { seg: 10, rx: Math.PI / 2, ry: s.ry });
      }
    }
  }
  gear(solid, glow, s);
}

/** What makes the music: Javi's guitar, Kofi's drums, Misha's decks. */
function gear(solid: Batch, glow: Batch, s: PartyStage): void {
  const y0 = s.h + 0.05;
  const box = localBox(solid, s);
  const at = (lx: number, lz: number) => toWorld(s, lx, lz);
  if (s.gear === 'guitar') {
    // a microphone, an amplifier, the guitar on its stand
    const m = at(0.42, 0.62);
    solid.cyl(m.x, y0, m.z, 0.016, 0.016, 1.22, '#8d9399', { seg: 5 });
    solid.cyl(m.x, y0, m.z, 0.14, 0.17, 0.03, DARK, { seg: 9 });
    solid.sphere(m.x, y0 + 1.27, m.z, 0.055, DARK, { ws: 7, hs: 5 });
    box(-1.5, y0, -0.35, 0.66, 0.56, 0.32, DARK);
    box(-1.5, y0 + 0.08, -0.18, 0.56, 0.36, 0.02, '#6b5a4a');
    const g = at(1.25, 0.1);
    for (const [dy, r] of [[0.3, 0.2], [0.55, 0.155]] as const) solid.cyl(g.x, y0 + dy - 0.05, g.z, r, r, 0.1, '#c98842', { seg: 14, rx: Math.PI / 2, ry: s.ry });
    const hole = at(1.25, 0.155);
    solid.cyl(hole.x, y0 + 0.43, hole.z, 0.06, 0.06, 0.02, '#3a2418', { seg: 10, rx: Math.PI / 2, ry: s.ry });
    box(1.25, y0 + 0.6, 0.13, 0.055, 0.66, 0.035, '#5b3a26');
    box(1.25, y0 + 1.25, 0.13, 0.1, 0.16, 0.03, '#3a2418');
    box(1.25, y0, 0.0, 0.3, 0.12, 0.26, '#4a4a55');
  } else if (s.gear === 'drums') {
    const red = '#c8322e';
    const drum = (lx: number, lz: number, y: number, r: number, h: number, stand = true) => {
      const p = at(lx, lz);
      solid.cyl(p.x, y0 + y, p.z, r, r, h, red, { seg: 12 });
      solid.cyl(p.x, y0 + y + h, p.z, r + 0.008, r + 0.008, 0.02, '#f6f1e4', { seg: 12 });
      if (stand) solid.cyl(p.x, y0, p.z, 0.02, 0.1, y, '#8d9399', { seg: 5 });
    };
    // the bass drum lies on its side with its skin to the front
    const b = at(0, 0.45);
    solid.cyl(b.x, y0 + 0.18, b.z, 0.36, 0.36, 0.4, red, { seg: 16, rx: Math.PI / 2, ry: s.ry });
    const f = at(0, 0.66);
    solid.cyl(f.x, y0 + 0.37, f.z, 0.325, 0.325, 0.02, '#f6f1e4', { seg: 16, rx: Math.PI / 2, ry: s.ry });
    drum(-0.24, 0.36, 0.78, 0.16, 0.18, false);
    drum(0.24, 0.36, 0.78, 0.16, 0.18, false);
    drum(-0.66, 0.12, 0.5, 0.19, 0.14);
    drum(0.7, 0.05, 0.34, 0.23, 0.32);
    for (const [lx, lz, y] of [[-0.86, 0.5, 1.12], [0.86, 0.5, 1.2]] as const) {
      const p = at(lx, lz);
      solid.cyl(p.x, y0, p.z, 0.015, 0.015, y, '#8d9399', { seg: 5 });
      solid.cyl(p.x, y0 + y, p.z, 0.02, 0.27, 0.035, '#e0b84a', { seg: 14 });
    }
  } else {
    // a desk with a laptop and two decks
    box(0, y0, 0.45, 1.7, 0.9, 0.5, s.cloth[0]);
    box(0, y0 + 0.9, 0.45, 1.8, 0.05, 0.6, DARK);
    for (const lx of [-0.55, 0.55]) {
      const p = at(lx, 0.45);
      solid.cyl(p.x, y0 + 0.95, p.z, 0.19, 0.19, 0.03, '#15151b', { seg: 16 });
      solid.cyl(p.x, y0 + 0.98, p.z, 0.06, 0.06, 0.008, '#e8743b', { seg: 10 });
    }
    // the laptop is open towards whoever plays; its lid shows at the front
    box(0, y0 + 0.95, 0.42, 0.42, 0.025, 0.28, '#b9bec4');
    box(0, y0 + 0.96, 0.57, 0.42, 0.28, 0.02, '#b9bec4', 0.25);
    const lit = localBox(glow, s);
    for (let i = 0; i < 4; i++) lit(-0.27 + i * 0.045, y0 + 0.955, 0.6, 0.025, 0.02, 0.025, ['#8dffb0', '#ffd166', '#ff6a8a', '#7ad7ff'][i]!);
  }
}

function buildTable(solid: Batch, t: PartyTable): void {
  const box = localBox(solid, t);
  const at = (lx: number, lz: number) => toWorld(t, lx, lz);
  const top = TABLE.h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (t.w / 2 - 0.12), 0, sz * (TABLE.d / 2 - 0.1), 0.06, top - 0.04, 0.06, '#6b4a3c');
  // the cloth: checks along the front and the sides
  box(0, top - 0.04, 0, t.w, 0.04, TABLE.d, t.cloth[0]);
  const cols = Math.max(4, Math.round(t.w / 0.26));
  for (const side of [-1, 1]) {
    for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) box(-t.w / 2 + ((i + 0.5) * t.w) / cols, top - 0.24 - j * 0.2, side * (TABLE.d / 2 + 0.005), t.w / cols, 0.2, 0.012, t.cloth[(i + j) % 2]!);
    box(side * (t.w / 2 + 0.005), top - 0.44, 0, 0.012, 0.4, TABLE.d, t.cloth[side > 0 ? 0 : 1]);
  }
  const drink = t.drink ?? '#f6d565';
  t.food.forEach((f, i) => {
    const lx = -t.w / 2 + ((i + 0.5) * t.w) / t.food.length;
    const p = at(lx, 0.02);
    const cyl = (dx: number, y: number, dz: number, rt: number, rb: number, h: number, c: string, seg = 12) => {
      const q = at(lx + dx, 0.02 + dz);
      solid.cyl(q.x, top + y, q.z, rt, rb, h, c, { seg });
    };
    const ball = (dx: number, y: number, dz: number, r: number, c: string, sy = 1) => {
      const q = at(lx + dx, 0.02 + dz);
      solid.sphere(q.x, top + y, q.z, r, c, { ws: 6, hs: 4, sy });
    };
    if (f === 'tortilla') {
      cyl(0, 0, 0, 0.25, 0.2, 0.02, '#f4f1ea');
      cyl(0, 0.02, 0, 0.2, 0.2, 0.06, '#e9c24d');
      cyl(0, 0.08, 0, 0.18, 0.19, 0.012, '#c98a35');
    } else if (f === 'cake' || f === 'sponge') {
      cyl(0, 0, 0, 0.06, 0.1, 0.09, '#f4f1ea');
      cyl(0, 0.09, 0, 0.25, 0.25, 0.015, '#f4f1ea');
      cyl(0, 0.105, 0, 0.2, 0.2, 0.11, f === 'cake' ? '#8a5233' : '#d99b4a');
      cyl(0, 0.215, 0, 0.202, 0.202, 0.025, f === 'cake' ? '#fff3e2' : '#f6ecd8');
      for (let k = 0; k < 6; k++) ball(Math.cos(k * 1.047) * 0.14, 0.255, Math.sin(k * 1.047) * 0.14, 0.03, f === 'cake' ? '#d1263b' : '#c98a35');
    } else if (f === 'appleCake') {
      box(lx, top, 0.02, 0.52, 0.03, 0.4, '#8d9399');
      box(lx, top + 0.03, 0.02, 0.46, 0.06, 0.34, '#d99b4a');
      for (const d of [-0.15, 0, 0.15]) box(lx + d, top + 0.085, 0.02, 0.04, 0.02, 0.34, '#f0cd8a');
      for (const d of [-0.1, 0.03]) box(lx, top + 0.085, 0.05 + d, 0.46, 0.022, 0.04, '#f0cd8a');
    } else if (f === 'pastries') {
      box(lx, top, 0.02, 0.56, 0.02, 0.36, '#f4f1ea');
      for (let k = 0; k < 6; k++) {
        const dx = -0.18 + (k % 3) * 0.18;
        const dz = k < 3 ? -0.08 : 0.09;
        box(lx + dx, top + 0.02, 0.02 + dz, 0.13, 0.03, 0.1, '#dca35c');
        box(lx + dx, top + 0.05, 0.02 + dz, 0.125, 0.04, 0.095, '#fff6e2');
        box(lx + dx, top + 0.09, 0.02 + dz, 0.13, 0.025, 0.1, '#f28c1e');
      }
    } else if (f === 'pretzels') {
      cyl(0, 0, 0, 0.27, 0.22, 0.02, '#c9a06a');
      for (const [dx, dz] of [[-0.1, 0.03], [0.1, 0.05], [0, -0.09]] as const) {
        const q = at(lx + dx, 0.02 + dz);
        solid.torus(q.x, top + 0.045, q.z, 0.072, 0.024, '#8a4f24', { rx: Math.PI / 2 });
      }
    } else if (f === 'bread') {
      box(lx, top, 0.02, 0.52, 0.09, 0.3, '#a87848');
      for (let k = 0; k < 3; k++) {
        const q = at(lx, 0.02 - 0.09 + k * 0.09);
        solid.sphere(q.x, top + 0.12, q.z, 0.055, '#d9a35a', { ws: 6, hs: 4, sx: Math.abs(Math.cos(t.ry)) > 0.5 ? 4.4 : 1, sz: Math.abs(Math.cos(t.ry)) > 0.5 ? 1 : 4.4 });
      }
    } else if (f === 'bowl') {
      cyl(0, 0, 0, 0.21, 0.12, 0.13, '#3b7fd1');
      ball(0, 0.12, 0, 0.19, '#efdc8e', 0.4);
      for (const [dx, dz] of [[0.06, 0.05], [-0.08, 0], [0.01, -0.09]] as const) ball(dx, 0.19, dz, 0.022, '#4f9a4a');
    } else if (f === 'jug') {
      cyl(0, 0, 0, 0.09, 0.115, 0.27, drink);
      cyl(0, 0.27, 0, 0.1, 0.09, 0.03, '#ffffff');
      solid.torus(p.x, top + 0.15, p.z, 0.13, 0.016, '#ffffff', { ry: t.ry });
    } else if (f === 'cups') {
      for (let k = 0; k < 6; k++) {
        cyl(-0.14 + (k % 3) * 0.14, 0, k < 3 ? -0.08 : 0.09, 0.045, 0.034, 0.11, '#ffffff', 8);
        cyl(-0.14 + (k % 3) * 0.14, 0.095, k < 3 ? -0.08 : 0.09, 0.041, 0.041, 0.018, drink, 8);
      }
    } else if (f === 'samovar') {
      const gold = '#d9a93f';
      cyl(0, 0, 0, 0.09, 0.14, 0.06, gold);
      cyl(0, 0.06, 0, 0.17, 0.09, 0.12, gold);
      cyl(0, 0.18, 0, 0.13, 0.17, 0.2, gold);
      cyl(0, 0.38, 0, 0.06, 0.13, 0.06, gold);
      ball(0, 0.5, 0, 0.09, '#c8322e', 0.9);
      cyl(0, 0.2, 0.19, 0.018, 0.018, 0.07, '#8a6a2a', 6);
    }
  });
}

/** A low open boat, pointed at its bow (+x), with a mast at either end: decorated from bow to stern. */
const BOAT = { w: 2.1, deck: -0.42, rim: -0.12, keel: -1.0, mast: 2.5 };
const boatMasts = (b: PartyBoat): [THREE.Vector3, THREE.Vector3] => [new THREE.Vector3(b.x - b.len / 2 + 0.35, BOAT.mast, b.z), new THREE.Vector3(b.x + b.len / 2 - 0.9, BOAT.mast, b.z)];

function buildBoat(solid: Batch, b: PartyBoat): void {
  const outline = (k: number) => {
    const s = new THREE.Shape();
    const l = b.len / 2;
    const w = (BOAT.w / 2) * k;
    s.moveTo(-l * k, -w);
    s.lineTo(l * 0.45 * k, -w);
    s.quadraticCurveTo(l * 0.9 * k, -w * 0.7, l * k, 0);
    s.quadraticCurveTo(l * 0.9 * k, w * 0.7, l * 0.45 * k, w);
    s.lineTo(-l * k, w);
    s.closePath();
    return s;
  };
  const slab = (k: number, y0: number, h: number, c: string) => {
    const g = new THREE.ExtrudeGeometry(outline(k), { depth: h, bevelEnabled: false, curveSegments: 5 });
    g.rotateX(-Math.PI / 2);
    solid.raw(g, b.x, y0, b.z, 1, 1, 1, c);
    g.dispose();
  };
  slab(1, BOAT.keel, BOAT.rim - 0.12 - BOAT.keel, b.hull);
  slab(1.02, BOAT.rim - 0.12, 0.1, '#f28c1e');
  slab(0.9, BOAT.rim - 0.03, 0.02, '#c89a63');
  for (const m of boatMasts(b)) {
    solid.cyl(m.x, BOAT.deck, m.z, 0.035, 0.045, BOAT.mast - BOAT.deck, '#e8dcc4', { seg: 6 });
    solid.sphere(m.x, BOAT.mast + 0.05, m.z, 0.07, '#f28c1e', { ws: 6, hs: 4 });
  }
  // the flag at the stern: red, white, blue under an orange streamer
  const a = boatMasts(b)[0];
  ['#c8322e', '#ffffff', '#2f4f9a'].forEach((c, i) => solid.boxB(a.x - 0.36, BOAT.mast - 0.2 - i * 0.16, a.z, 0.66, 0.16, 0.02, c));
  solid.boxB(a.x - 0.4, BOAT.mast - 0.02, a.z, 0.76, 0.07, 0.02, '#f28c1e');
  // balloons at the bow
  const f = boatMasts(b)[1];
  for (const [dx, y, dz, c] of [[0.3, 1.5, 0.12, '#f28c1e'], [0.42, 1.72, -0.12, '#ffffff'], [0.22, 1.85, 0.02, '#ff9d3a']] as const) solid.sphere(f.x + dx, y, f.z + dz, 0.15, c, { ws: 7, hs: 5, sy: 1.15 });
}

// ---------------------------------------------------------------------------------------------
// the dancers: one mesh, every arm and leg moved on the CPU
// ---------------------------------------------------------------------------------------------

interface Look {
  skin: string;
  hair: string;
  long?: boolean;
  top: string;
  bottom: string;
  skirt?: boolean;
  shoes: string;
  /** height */
  k?: number;
}

const DANCER_LOOKS: readonly Look[] = [
  { skin: '#f1c9a6', hair: '#3a2b2a', top: '#e8503a', bottom: '#343b55', shoes: '#f5f5f5' },
  { skin: '#8a5a3c', hair: '#1f1b1d', long: true, top: '#f2c230', bottom: '#7a2a4a', skirt: true, shoes: '#c8322e' },
  { skin: '#f6d3ba', hair: '#c98a3a', top: '#3fa7a0', bottom: '#4a4a55', shoes: '#5a3a2a', k: 1.06 },
  { skin: '#e8bd98', hair: '#6b3f2e', long: true, top: '#ffffff', bottom: '#d8433f', skirt: true, shoes: '#2a2a30', k: 0.96 },
  { skin: '#c68a5e', hair: '#241c1c', top: '#5a7fd6', bottom: '#2a2d3e', shoes: '#f5f5f5', k: 1.03 },
  { skin: '#f8dcc6', hair: '#d9d9de', top: '#b28cd9', bottom: '#4a4a55', skirt: true, shoes: '#4a3f3a', k: 0.92 },
  { skin: '#efc39a', hair: '#2a2224', long: true, top: '#ff8fa8', bottom: '#33506b', shoes: '#f0f0f0', k: 0.98 },
  { skin: '#5f3d2a', hair: '#15110f', top: '#f28c1e', bottom: '#3a4058', shoes: '#ffffff', k: 1.05 },
];

const HIP = 0.56;
const SHOULDER = 0.47;
const PARTS = ['body', 'armL', 'armR', 'legL', 'legR'] as const;

/** One dancer's parts, each about its own joint, low-poly versions of the town's people (avatar.ts has the same proportions). */
function dancerParts(l: Look): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[][] = PARTS.map(() => []);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const colour = new THREE.Color();
  const add = (part: number, g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]) => {
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(...r, 'YXZ')), new THREE.Vector3(...s)));
    g.deleteAttribute('uv');
    colour.set(c);
    const n = g.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([colour.r, colour.g, colour.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts[part]!.push(g);
  };
  // open cylinders: every end is inside the next part
  const cyl = (rt: number, rb: number, h: number, seg: number) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, true);
  const ball = (ws: number, hs: number) => new THREE.SphereGeometry(1, ws, hs);
  // the body: hips, torso, shoulders, neck, head, hair, a face
  if (l.skirt) add(0, cyl(0.23, 0.36, 0.38, 10), l.bottom, 0, -0.08, 0);
  else add(0, cyl(0.225, 0.22, 0.14, 8), l.bottom, 0, 0.04, 0);
  add(0, cyl(0.205, 0.222, 0.44, 8), l.top, 0, 0.29, 0);
  add(0, new THREE.SphereGeometry(1, 8, 2, 0, Math.PI * 2, 0, Math.PI / 2), l.top, 0, 0.5, 0, [0.21, 0.11, 0.21]);
  const cy = 0.87;
  add(0, ball(9, 6), l.skin, 0, cy, 0, [0.3, 0.291, 0.3]);
  add(0, new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI * 0.5), l.hair, 0, cy + 0.02, -0.02, [0.325, 0.32, 0.325], [-0.38, 0, 0]);
  if (l.long) add(0, ball(7, 4), l.hair, 0, cy - 0.16, -0.17, [0.27, 0.36, 0.16]);
  for (const s of [-1, 1]) add(0, ball(5, 3), '#2a2230', s * 0.115, cy + 0.005, 0.278, [0.042, 0.056, 0.026]);
  add(0, ball(5, 3), '#8a3b45', 0, cy - 0.115, 0.27, [0.06, 0.034, 0.025]);
  // the arms hang from the shoulder, the legs from the hip
  for (const [i, s] of [[1, -1], [2, 1]] as const) {
    add(i, cyl(0.072, 0.066, 0.26, 6), l.top, 0, -0.13, 0);
    add(i, cyl(0.055, 0.05, 0.24, 6), l.skin, 0, -0.38, 0);
    add(i, ball(5, 3), l.skin, 0, -0.52, 0, [0.066, 0.066, 0.066]);
    add(i, ball(5, 3), l.top, s * -0.01, 0, 0, [0.08, 0.08, 0.08]);
  }
  for (const i of [3, 4]) {
    add(i, cyl(0.095, 0.08, 0.46, 6), l.skirt ? l.skin : l.bottom, 0, -0.23, 0);
    add(i, new THREE.BoxGeometry(0.17, 0.1, 0.3), l.shoes, 0, -0.51, 0.045);
  }
  return parts.map((list) => {
    const merged = mergeGeometries(list, false)!;
    list.forEach((g) => g.dispose());
    return merged;
  });
}

function buildDancers(list: readonly PartyDancer[], material: THREE.Material): { meshes: THREE.Mesh[]; update(t: number): void; dispose(): void } {
  const geos: THREE.BufferGeometry[] = [];
  const spans: Array<{ who: number; part: number; from: number; to: number }> = [];
  let count = 0;
  list.forEach((d, who) => {
    const look = DANCER_LOOKS[who % DANCER_LOOKS.length]!;
    dancerParts(d.top ? { ...look, top: d.top } : look).forEach((g, part) => {
      const n = g.getAttribute('position').count;
      spans.push({ who, part, from: count, to: count + n });
      count += n;
      geos.push(g);
    });
  });
  const geo = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  nor.setUsage(THREE.DynamicDrawUsage);
  const P = pos.array as Float32Array;
  const N = nor.array as Float32Array;
  const P0 = P.slice();
  const N0 = N.slice();

  const root = new THREE.Matrix4();
  const body = new THREE.Matrix4();
  const limb = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  /** `parent` moved to a joint and turned there */
  const joint = (out: THREE.Matrix4, parent: THREE.Matrix4, x: number, y: number, z: number, rx: number, rz: number) => out.multiplyMatrices(parent, tmp.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz, 'YXZ')), one));

  const pose = (t: number) => {
    let who = -1;
    let a = 0;
    let sway = 0;
    for (const s of spans) {
      const d = list[s.who]!;
      if (s.who !== who) {
        // everybody is on the beat, each a little early or late, turned their own way
        who = s.who;
        a = (t / SWAY_S) * Math.PI * 2 + who * 0.55;
        sway = Math.sin(a);
        const jump = who % 4 === 2 ? 0.17 : 0.05;
        const k = DANCER_LOOKS[who % DANCER_LOOKS.length]!.k ?? 1;
        root.compose(p.set(d.x, (d.y ?? 0) + Math.abs(sway) * jump, d.z), q.setFromEuler(e.set(0, d.ry + 0.42 * Math.sin(a * 0.5 + who), 0)), new THREE.Vector3(k, k, k));
        joint(body, root, 0, HIP, 0, 0, sway * 0.09);
      }
      let m = body;
      if (s.part === 1 || s.part === 2) {
        const side = s.part === 1 ? -1 : 1;
        // three ways to dance: both arms in the air, one arm up, clapping in front
        const way = who % 3;
        const up = way === 0 || (way === 1 && side === (Math.floor(a / (Math.PI * 4)) % 2 ? 1 : -1));
        const rz = way === 2 ? side * (-0.28 + 0.2 * Math.abs(sway)) : up ? side * (2.5 + 0.3 * Math.sin(a + side)) : side * (0.5 + 0.12 * sway);
        const rx = way === 2 ? -1.35 : up ? 0 : -0.35 + 0.3 * sway * side;
        m = joint(limb, body, side * 0.28, SHOULDER, 0, rx, rz);
      } else if (s.part >= 3) {
        const side = s.part === 3 ? -1 : 1;
        m = joint(limb, root, side * 0.115, HIP, 0, sway * side * 0.34, side * 0.05);
      }
      const v = m.elements;
      for (let i = s.from * 3; i < s.to * 3; i += 3) {
        const x = P0[i]!;
        const y = P0[i + 1]!;
        const z = P0[i + 2]!;
        P[i] = v[0]! * x + v[4]! * y + v[8]! * z + v[12]!;
        P[i + 1] = v[1]! * x + v[5]! * y + v[9]! * z + v[13]!;
        P[i + 2] = v[2]! * x + v[6]! * y + v[10]! * z + v[14]!;
        const nx = N0[i]!;
        const ny = N0[i + 1]!;
        const nz = N0[i + 2]!;
        N[i] = v[0]! * nx + v[4]! * ny + v[8]! * nz;
        N[i + 1] = v[1]! * nx + v[5]! * ny + v[9]! * nz;
        N[i + 2] = v[2]! * nx + v[6]! * ny + v[10]! * nz;
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  };
  pose(0);
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius += 0.8; // arms and jumps
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'festival:dancers';
  mesh.castShadow = true;

  // a soft shadow under everybody: the sun's own is off with light graphics
  const discs = list.map((d) => new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2).translate(d.x, (d.y ?? 0) + 0.022, d.z));
  const feetGeo = mergeGeometries(discs, false)!;
  discs.forEach((g) => g.dispose());
  const feetMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false });
  const feet = new THREE.Mesh(feetGeo, feetMat);
  feet.name = 'festival:feet';
  return {
    meshes: [mesh, feet],
    update: pose,
    dispose() {
      geo.dispose();
      feetGeo.dispose();
      feetMat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------------------------

export function buildTownParty(p: TownParty, materials: FestivalMaterials): FestivalPark {
  const group = new THREE.Group();
  group.name = 'festival';
  const disposables: Array<{ dispose(): void }> = [];
  const solid = new Batch();
  const glow = new Batch();
  const lights: THREE.Vector3[] = [];

  if (p.stage) buildPartyStage(solid, glow, p.stage, lights);
  for (const t of p.tables) buildTable(solid, t);
  for (const b of p.boats ?? []) buildBoat(solid, b);

  // the poles, white with a coloured foot
  const tops = p.poles.map(([x, z, h = POLE_H], i) => {
    solid.cyl(x, 0, z, 0.045, 0.06, h, '#f3ede0', { seg: 6 });
    solid.cyl(x, 0, z, 0.1, 0.12, 0.34, p.colours[i % p.colours.length]!, { seg: 7 });
    solid.sphere(x, h + 0.04, z, 0.085, p.colours[i % p.colours.length]!, { ws: 6, hs: 4 });
    return new THREE.Vector3(x, h, z);
  });
  const post = (at: Post): THREE.Vector3 => {
    if (typeof at === 'number') return tops[at]!;
    const s = p.stage!;
    const q = toWorld(s, (at === 'L' ? -1 : 1) * (s.w / 2 - 0.1), s.d / 2 - 0.1);
    return new THREE.Vector3(q.x, POST_H, q.z);
  };

  // bulbs: warm ones, every fourth in one of the party's colours
  const string = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    drawString(glow, a, b, sag, '#3a3034');
    const n = Math.max(3, Math.round(a.distanceTo(b) / 0.72));
    for (let i = 1; i < n; i++) {
      const at = sagPoint(a, b, i / n, sag);
      glow.sphere(at.x, at.y - 0.1, at.z, 0.075, i % 4 === 2 ? p.colours[(i >> 2) % p.colours.length]! : '#ffe7ae', { ws: 5, hs: 4, sy: 1.25 });
      lights.push(new THREE.Vector3(at.x, at.y - 0.1, at.z));
    }
  };
  const flags = (a: THREE.Vector3, b: THREE.Vector3, sag: number, size = 1) => {
    drawString(solid, a, b, sag, '#f3ede0', 6);
    const n = Math.max(4, Math.round(a.distanceTo(b) / (0.46 * size)));
    const ry = Math.atan2(-(b.z - a.z), b.x - a.x);
    for (let i = 0; i < n; i++) {
      const at = sagPoint(a, b, (i + 0.5) / n, sag);
      solid.raw(PENNANT, at.x, at.y, at.z, 0.32 * size, 0.4 * size, 1, p.colours[i % p.colours.length]!, { ry });
    }
  };
  for (const [a, b, sag] of p.bulbs) string(post(a), post(b), sag);
  for (const [a, b, sag] of p.pennants) flags(post(a), post(b), sag);
  for (const b of p.boats ?? []) {
    const [aft, fore] = boatMasts(b);
    string(aft, fore, 0.35);
    flags(aft.clone().setY(1.05), fore.clone().setY(1.05), 0.12, 0.8);
  }

  if (p.banner) {
    const [a, b] = p.banner.poles.map((i) => tops[i]!) as [THREE.Vector3, THREE.Vector3];
    for (const dy of [0.5, -0.5]) drawString(solid, a.clone().setY(p.banner.y + dy), b.clone().setY(p.banner.y + dy), 0.02, '#f3ede0', 2);
  }

  const solidMesh = solid.build(materials.toon, { name: 'festival:solid' });
  const glowMesh = glow.build(materials.glow, { cast: false, receive: false, name: 'festival:lanterns' });
  for (const m of [solidMesh, glowMesh]) {
    if (!m) continue;
    group.add(m);
    disposables.push(m.geometry);
  }

  // the board stands on top of the stage, above everybody's name label; without a stage a banner between two poles, below the bulbs
  const atlas = signAtlas([p.sign]);
  const s = p.stage;
  let quad: THREE.BufferGeometry;
  if (s) {
    const w = Math.min(s.w - 0.7, 3.8);
    const q = toWorld(s, 0, s.d / 2 - 0.02);
    quad = signQuad(w, w / 4, atlas.slot(0), q.x, POST_H + 0.06 + w / 8, q.z, s.ry);
  } else {
    const [a, b] = p.banner!.poles.map((i) => tops[i]!.clone().setY(p.banner!.y)) as [THREE.Vector3, THREE.Vector3];
    const w = Math.min(a.distanceTo(b) - 0.6, 4.4);
    // it faces the street: its front is the side with the smaller z
    quad = signQuad(w, w / 4, atlas.slot(0), (a.x + b.x) / 2, p.banner!.y, (a.z + b.z) / 2, Math.PI);
  }
  const signMat = new THREE.MeshBasicMaterial({ map: atlas.texture, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(quad, signMat);
  sign.name = 'festival:signs';
  group.add(sign);
  disposables.push(quad, signMat, atlas.texture);

  const dancers = buildDancers(p.dancers, materials.toon);
  group.add(...dancers.meshes);
  disposables.push(dancers);

  const dot = blobTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
  const halos = haloCloud(lights, dot, 0.62, '#ffc078');
  group.add(halos.points);
  disposables.push(halos, dot);

  const fw = p.fireworks ? makeFireworks(dot, p.fireworks) : null;
  if (fw) {
    group.add(fw.points);
    disposables.push(fw);
  }

  return {
    group,
    update(dt, t, player) {
      halos.material.opacity = 0.55 + Math.sin(t * 2.3) * 0.05;
      if (Math.hypot(player.x - (p.floor.x0 + p.floor.x1) / 2, player.z - (p.floor.z0 + p.floor.z1) / 2) < DANCE_RANGE) dancers.update(t);
      fw?.update(dt);
    },
    setFireworks: (on) => fw?.set(on),
    fireworksOn: () => !!fw?.on,
    resetFireworks: () => fw?.reset(),
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/** A town's party as its district's festival. */
export const townParty = (p: TownParty): FestivalDef => ({
  build: (materials) => buildTownParty(p, materials),
  extras: () => partyExtras(p),
  hosts: p.hosts,
  guests: [],
  stage: p.stand,
  light: p.light,
  ...(p.fireworks ? { fireworks: p.fireworks } : {}),
  ...(p.clear ? { clear: p.clear } : {}),
});
