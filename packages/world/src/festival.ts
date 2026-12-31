// Festival night: the dusk lighting preset the world fades to on `setFestival(true)`, and what a district's festival is (`FestivalDef`):
// Tokyo's stalls, stage, lanterns and fireworks in the park (slice 5B, `buildings/festival-park.ts`), the European towns' parties
// (`buildings/town-party.ts`). The world has no day/night cycle, so "night" is this one preset.
import * as THREE from 'three';
import type { FireworksArea } from './buildings/festival-kit';
import type { MapRect, Occluder, Rect } from './layout';
import { COLORS } from './palette';

export {
  FESTIVAL_SPOTS,
  FESTIVAL_STAGE,
  FESTIVAL_STAGE_PICK,
  FESTIVAL_STALLS,
  FESTIVAL_STALL_IDS,
  FIREWORKS_AREA,
  TOKYO_FESTIVAL,
  festivalExtras,
  stallPickId,
  stallRect,
  stageRect,
} from './buildings/festival-park';
export type { FestivalStall, FestivalStallId } from './buildings/festival-park';
export type { FireworksArea } from './buildings/festival-kit';

/** How long the lighting takes to fade between day and dusk, in seconds. */
export const FESTIVAL_FADE_S = 1.6;

export interface LightingPreset {
  sky: { top: string; mid: string; bottom: string };
  /** fog and clear colour (kept equal so the horizon has no seam) */
  fog: string;
  hemiSky: string;
  hemiGround: string;
  sun: string;
  /** multipliers on the quality-dependent hemisphere and sun intensities */
  hemiK: number;
  sunK: number;
  /** direction towards the sun (normalised by the world); lower elevation at dusk */
  sunDir: [number, number, number];
  /** where the light comes from when it is not the sun in the sky (a party's lamps) */
  lightDir?: [number, number, number];
}

/** What the world looked like before the preset existed; fading back to it restores the original look exactly. */
export const DAY_LIGHTING: LightingPreset = {
  sky: COLORS.sky,
  fog: COLORS.fog,
  hemiSky: COLORS.hemiSky,
  hemiGround: COLORS.hemiGround,
  sun: COLORS.sun,
  hemiK: 1,
  sunK: 1,
  sunDir: [-0.55, 0.42, 0.72],
};

export const DUSK_LIGHTING: LightingPreset = {
  sky: { top: '#353b82', mid: '#c0749c', bottom: '#ffb07a' },
  fog: '#dca08f',
  hemiSky: '#8c93df',
  hemiGround: '#e9a58e',
  sun: '#ff9a5c',
  hemiK: 0.74,
  sunK: 0.62,
  sunDir: [-0.7, 0.2, 0.68],
};

/**
 * The evening of a town's party: the same dusk sky, but the light is the party's own (strings of bulbs, the stage) and comes from the
 * street side, high up. At dusk's low sun, which stands behind the south houses, everybody who faces the street has a dark face.
 */
export const PARTY_LIGHTING: LightingPreset = {
  ...DUSK_LIGHTING,
  hemiSky: '#b3aee8',
  hemiGround: '#f4c0a4',
  sun: '#ffc98a',
  hemiK: 0.94,
  sunK: 0.6,
  lightDir: [-0.55, 0.62, -0.55],
};

/** A preset resolved to THREE colours, reused frame to frame so a fade allocates nothing. */
export interface Lighting {
  skyTop: THREE.Color;
  skyMid: THREE.Color;
  skyBottom: THREE.Color;
  fog: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  sun: THREE.Color;
  hemiK: number;
  sunK: number;
  sunDir: THREE.Vector3;
  lightDir: THREE.Vector3;
}

export const newLighting = (): Lighting => ({
  skyTop: new THREE.Color(),
  skyMid: new THREE.Color(),
  skyBottom: new THREE.Color(),
  fog: new THREE.Color(),
  hemiSky: new THREE.Color(),
  hemiGround: new THREE.Color(),
  sun: new THREE.Color(),
  hemiK: 1,
  sunK: 1,
  sunDir: new THREE.Vector3(),
  lightDir: new THREE.Vector3(),
});

const A = new THREE.Color();
const B = new THREE.Color();
const VA = new THREE.Vector3();
const VB = new THREE.Vector3();
const mix = (out: THREE.Color, a: string, b: string, t: number) => {
  if (t <= 0) return out.set(a);
  if (t >= 1) return out.set(b);
  return out.copy(A.set(a)).lerp(B.set(b), t);
};
const mixN = (a: number, b: number, t: number) => (t <= 0 ? a : t >= 1 ? b : a + (b - a) * t);
const mixDir = (out: THREE.Vector3, a: readonly number[], b: readonly number[], t: number) =>
  out.copy(VA.set(a[0]!, a[1]!, a[2]!).normalize()).lerp(VB.set(b[0]!, b[1]!, b[2]!).normalize(), Math.min(1, Math.max(0, t))).normalize();

/** out = a at t = 0, b at t = 1 (exactly: the ends are the presets' own colours, not a rounded blend). */
export function mixLighting(out: Lighting, a: LightingPreset, b: LightingPreset, t: number): Lighting {
  mix(out.skyTop, a.sky.top, b.sky.top, t);
  mix(out.skyMid, a.sky.mid, b.sky.mid, t);
  mix(out.skyBottom, a.sky.bottom, b.sky.bottom, t);
  mix(out.fog, a.fog, b.fog, t);
  mix(out.hemiSky, a.hemiSky, b.hemiSky, t);
  mix(out.hemiGround, a.hemiGround, b.hemiGround, t);
  mix(out.sun, a.sun, b.sun, t);
  out.hemiK = mixN(a.hemiK, b.hemiK, t);
  out.sunK = mixN(a.sunK, b.sunK, t);
  mixDir(out.sunDir, a.sunDir, b.sunDir, t);
  mixDir(out.lightDir, a.lightDir ?? a.sunDir, b.lightDir ?? b.sunDir, t);
  return out;
}

/** The shared materials a festival builder draws with (one merged Batch each, like every other building). */
export interface FestivalMaterials {
  toon: THREE.Material;
  glow: THREE.Material;
}

export interface FestivalHandle {
  /** the stalls, stage, lights and fireworks; the world shows it while the festival is on */
  group: THREE.Group;
  update?(dt: number, t: number, player: THREE.Vector3): void;
  dispose(): void;
}

export interface FestivalPark extends FestivalHandle {
  /** start or stop the fireworks (the festival group must be visible for them to show) */
  setFireworks(on: boolean): void;
  fireworksOn(): boolean;
  /** clear the sky at once */
  resetFireworks(): void;
}

/** Where somebody stands at a festival. */
export interface FestivalSpot {
  x: number;
  z: number;
  /** rotation.y (0 faces +z) */
  face: number;
  /** the floor under them, when it is not the ground (a stage) */
  y?: number;
}

/** The colliders, camera occluders, picks and minimap rects the world adds while the festival is on (and takes away again). */
export interface FestivalExtras {
  colliders: Rect[];
  occluders: Occluder[];
  picks: Array<{ id: string; pos: THREE.Vector3; radius: number }>;
  mapRects: MapRect[];
}

/** talk radius of a person at the festival (the street's 4.4-5.4 m would overlap in a crowd this close) */
export const FESTIVAL_TALK_RADIUS = 2.4;

/**
 * A district's festival: Tokyo's in the park, the party of each European town in its own open place. Built on the first
 * `setFestival(true)`, so a world that never holds one pays nothing for it; a district without one stays as it is.
 */
export interface FestivalDef {
  build(materials: FestivalMaterials): FestivalPark;
  extras(): FestivalExtras;
  /** the people with a place of their own there, by character id */
  hosts: Readonly<Record<string, FestivalSpot>>;
  /** the hosts who are there whoever was asked */
  always?: readonly string[];
  /** the places of the other guests, in order */
  guests: readonly FestivalSpot[];
  /** where the player stands for the chapter's closing, and which way they look */
  stage: { x: number; z: number; heading: number };
  /** its light (without it DUSK_LIGHTING) */
  light?: LightingPreset;
  /** where the fireworks burst: the camera turns to them (without it `fireworks(true)` does nothing) */
  fireworks?: FireworksArea;
  /** the passers-by whose way leads through here stay away while the festival is on */
  clear?: Rect;
}
