// Shared geometry of the Tokyo district. Units are metres; +x east, +z south, shops face +z.

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export const FRONT_Z = -9; // front plane of the north-side shops
export const ROAD = { z0: -5, z1: 5 };
/** Something the camera must stay out of. Heights default to a full-height building. */
export interface Occluder extends Rect {
  y0?: number;
  y1?: number;
  /** the camera may come closer than the usual minimum to dodge this one (the festival aisle is too narrow for 2.8 m) */
  minD?: number;
}

/** East edge is 106 so ほしぞらホビー (x 85.5..98.5, past Nakamura Motors at 68.5..82.5) and the east end spot fit; the ground, sidewalks and curbs reach x 170. */
export const BOUNDS: Rect = { x0: -46, x1: 106, z0: -8.3, z1: 37.5 };
/** x extent of the ground, sidewalks and curbs that city.ts lays down (traffic wraps inside it, at +-140). */
export const GROUND_X = { x0: -150, x1: 170 };

/** A box centred on (cx, cz). */
export const boxRect = (cx: number, cz: number, w: number, d: number): Rect => ({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });

/** An open-front shop box on the north side of a district's street (any district: Tokyo's ids below, Berlin's own). */
export interface ShopBox {
  id: string;
  cx: number;
  w: number;
  d: number;
  h: number;
}

export interface ShopDef extends ShopBox {
  id: 'konbini' | 'cafe' | 'school' | 'ramen' | 'station' | 'fukufuku' | 'denki' | 'motors' | 'hobby';
}

// The first five keep their indices (city.ts reads SHOPS[0..4]); the new open-front dioramas are appended.
export const SHOPS: ShopDef[] = [
  { id: 'konbini', cx: -28, w: 12, d: 10, h: 5.4 },
  { id: 'cafe', cx: -12, w: 12, d: 10, h: 5.8 },
  { id: 'school', cx: 4, w: 12, d: 12, h: 8.6 },
  { id: 'ramen', cx: 20, w: 11, d: 9.5, h: 5.2 },
  { id: 'station', cx: 40, w: 20, d: 13, h: 8.2 },
  { id: 'fukufuku', cx: -40.4, w: 11, d: 9.5, h: 5.6 }, // x -45.9..-34.9, 0.9 m from the konbini
  { id: 'denki', cx: 57.5, w: 12, d: 10, h: 6.2 }, // x 51.5..63.5, 1.5 m from the station
  { id: 'motors', cx: 75.5, w: 14, d: 10, h: 5.6 }, // x 68.5..82.5, the east extension
  { id: 'hobby', cx: 92, w: 13, d: 10, h: 6.4 }, // x 85.5..98.5: ほしぞらホビー, the figure shop (the second east extension)
];

export const shopRect = (s: ShopBox): Rect => ({ x0: s.cx - s.w / 2, x1: s.cx + s.w / 2, z0: FRONT_Z - s.d, z1: FRONT_Z });

/** Something a spawn can stand inside of: a shop diorama, or Aiko's street stall (the restyled florist front). */
/** Tokyo's: a shop diorama, Aiko's stall, the south-row fronts; another district names its own buildings (Berlin: 'wg', 'hof', …). */
export type SpawnSite = ShopDef['id'] | 'aiko_stall' | 'arcade' | 'karaoke' | 'sento' | 'izakaya' | (string & {});

export interface NpcSpawn {
  id: string;
  x: number;
  z: number;
  /** rotation.y: 0 faces +z (south, toward the street) */
  face: number;
  radius: number;
  kind: 'scenario' | 'lesson';
  /** floor height under the character (staff stand on a raised floor behind the counter) */
  y?: number;
  /** the building that must be built for this NPC to appear (world.ts also needs the character to be registered) */
  site?: SpawnSite;
}

export const NPC_SPAWNS: NpcSpawn[] = [
  { id: 'tanaka', x: -28, z: -12.5, face: 0, radius: 5.4, kind: 'scenario', y: 0.28 },
  { id: 'yuki', x: -12, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.28 },
  { id: 'hanako', x: 4, z: -11.6, face: 0, radius: 5.4, kind: 'lesson' },
  { id: 'kenji', x: 20, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.28 },
  { id: 'sato', x: 40, z: -11.4, face: 0, radius: 5.6, kind: 'scenario' },
  { id: 'mio', x: -9, z: 17.2, face: Math.PI, radius: 4.4, kind: 'scenario' },
  { id: 'rin', x: -40.4, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.28, site: 'fukufuku' },
  { id: 'aoi', x: 57.5, z: -12.5, face: 0, radius: 5.4, kind: 'scenario', y: 0.28, site: 'denki' },
  { id: 'nakamura', x: 71.0, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.28, site: 'motors' },
  { id: 'daichi', x: 92, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.28, site: 'hobby' },
  // on the sidewalk in front of the stall wall (z 9.7), behind her counter, facing the street
  { id: 'aiko', x: 35.3, z: 9.15, face: Math.PI, radius: 5.0, kind: 'scenario', site: 'aiko_stall' },
  // the game centre's door, between the two crane machines, facing the street
  { id: 'shota', x: 63, z: 9.2, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'arcade' },
  // the karaoke box's door (the hotel front restyled), beside its price board
  { id: 'nanami', x: 52.2, z: 9.2, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'karaoke' },
  // the izakaya's door (the south row's west end), beside its menu board
  { id: 'misaki', x: 19.0, z: 9.2, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'izakaya' },
  // the public bath's doorway, between the men's and the women's curtains (the bandai is just inside)
  { id: 'genzo', x: 73.9, z: 9.2, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'sento' },
];

export const PLAYER_START = { x: 3.2, z: -6.7, heading: Math.PI };
/** Collision radii used when checking that data leaves room (the world's own constants live in world.ts). */
export const PLAYER_RADIUS = 0.42;
export const NPC_RADIUS = 0.3;
export const WALKER_RADIUS = 0.3;

export interface WalkerRoute {
  points: Array<[number, number]>;
  speed: number;
  loop: boolean;
}

export interface WalkerDef {
  spec: number;
  route: WalkerRoute;
}

export const WALKERS: WalkerDef[] = [
  // the north sidewalk's lane, between the lamps (z -6) and the parked bicycles and benches (z -6.95 and beyond)
  { spec: 0, route: { points: [[-42, -6.6], [58, -6.6]], speed: 1.3, loop: false } },
  // starts at the east end (x 102) so the extension has foot traffic
  { spec: 1, route: { points: [[102, 7.2], [-30, 7.2]], speed: 1.15, loop: false } },
  { spec: 2, route: { points: [[30, -7], [30, 7.4], [30, -7]], speed: 1.25, loop: true } },
  // a stroll round the park's lawn, clear of the benches, the trees and the pond with its ring of rocks (the old loop crossed the water)
  { spec: 3, route: { points: [[-12, 15], [-12, 19], [-24, 19], [-24, 24.6], [-14.8, 24.6], [-14.8, 19]], speed: 1.0, loop: true } },
  // keeps to the south sidewalk: the old leg along z = 12 ran through the solid shop fronts (z 9.7..18.7)
  { spec: 4, route: { points: [[-40, 7.4], [10, 7.4], [48, 7.4], [10, 7.4]], speed: 1.2, loop: true } },
  // the office worker heads east along the street's south edge (clear of the lamps at z 6 and the crossing light)
  { spec: 5, route: { points: [[-30, 6.6], [60, 6.6]], speed: 1.2, loop: false } },
];

export interface MapRect extends Rect {
  color: string;
  label?: string;
}

// ---------------------------------------------------------------------------------------------
// §6.4 data for the game expansion. city.ts / world.ts read these in slice 1H-b; nothing here
// changes the look of the six existing places.
// ---------------------------------------------------------------------------------------------

/** Interior counters of the new shop dioramas (the NPC stands at z about -12.4, behind this). */
export const SHOP_COUNTERS: Partial<Record<ShopDef['id'], Rect>> = {
  fukufuku: boxRect(-40.4, -10.8, 4.4, 0.9),
  denki: boxRect(57.5, -10.8, 5.0, 0.9),
  motors: boxRect(71.0, -10.8, 2.6, 0.9),
  hobby: boxRect(92, -10.8, 5.0, 0.9),
};

/** Two kei cars inside Nakamura Motors: 3.4 x 1.5 m, lying along x, 0.2 m apart. */
export const KEI = { len: 3.4, wid: 1.5 };
export const MOTORS_CARS: Array<{ x: number; z: number }> = [
  { x: 76.8, z: -14.2 },
  { x: 80.4, z: -14.2 },
];
export const keiRect = (c: { x: number; z: number }): Rect => boxRect(c.x, c.z, KEI.len, KEI.wid);

/** Three bikes parked outside Nakamura Motors, lying along z so their 0.5 m colliders do not overlap (ry = PI/2). */
export const MOTORS_BIKES: Array<{ x: number; z: number; ry: number }> = [66.2, 67.0, 67.8].map((x) => ({ x, z: -7.4, ry: Math.PI / 2 }));
/** A bike is 1.4 m long and 0.5 m wide along its own x axis. */
export const bikeRect = (b: { x: number; z: number; ry: number }): Rect => {
  const c = Math.abs(Math.cos(b.ry));
  const s = Math.abs(Math.sin(b.ry));
  return boxRect(b.x, b.z, c * 1.4 + s * 0.5, s * 1.4 + c * 0.5);
};

/** South-side decorative fronts: solid boxes at front plane z = 9.7, depth 9 (an NPC cannot stand inside them). */
export const SOUTH_FRONT = { z0: 9.7, d: 9, gap: 0.4, x0: 15 };
export const SOUTH_FRONTS: Array<{ id: 'izakaya' | 'yakkyoku' | 'hanaya' | 'honya' | 'hotel' | 'game' | 'sento'; w: number; cx: number; rect: Rect }> = (() => {
  // the public bath (sento, x 67.4..80.4) extends the row east past the game centre
  const defs = [['izakaya', 8], ['yakkyoku', 8], ['hanaya', 7], ['honya', 8], ['hotel', 11], ['game', 8], ['sento', 13]] as const;
  let x = SOUTH_FRONT.x0;
  return defs.map(([id, w]) => {
    const cx = x + w / 2;
    x += w + SOUTH_FRONT.gap;
    return { id, w, cx, rect: { x0: cx - w / 2, x1: cx + w / 2, z0: SOUTH_FRONT.z0, z1: SOUTH_FRONT.z0 + SOUTH_FRONT.d } };
  });
})();
/** The alley between the park and the first south front. */
export const ALLEY: Rect = boxRect(12, 15, 4, 12);

/** Aiko's tea house: the florist front (x 31.8..38.8) restyled as a street stall. The NPC spawn is in NPC_SPAWNS. */
export const AIKO_STALL = {
  front: 'hanaya' as const,
  sign: { text: '小野茶房', sub: 'ono sabō' },
  plate: '小野荘', // balcony plate of the flat above
  counter: boxRect(35.3, 8.3, 4.6, 0.9), // h 0.95, collider
  counterH: 0.95,
  awningY: 2.8,
  /** flower pots kept at the two sides of the counter (the florist's six pots shrink to three) */
  pots: [{ x: 32.4, z: 8.8 }, { x: 38.0, z: 8.8 }, { x: 38.5, z: 8.8 }],
};

/**
 * ゲームセンター「ピコピコ」: the game front (x 59..67) with its door open between two crane machines on the sidewalk, against the wall.
 * The machines are colliders; tapping one (`arcade:crane`) opens the crane game. Shota (NPC_SPAWNS) stands in the doorway.
 */
export const ARCADE = {
  front: 'game' as const,
  sign: { text: 'ゲームセンター', sub: 'piko piko' },
  cranes: [boxRect(60.6, 9.05, 1.3, 1.0), boxRect(65.4, 9.05, 1.3, 1.0)],
  craneH: 2.1,
  pick: 'arcade:crane',
};

/**
 * カラオケ「うたひろば」: the hotel front (x 47.6..58.6) restyled as a karaoke box: a lit door with Nanami at the desk inside it, a price board
 * on the sidewalk (a collider), and a pick on the door (`karaoke:room`) that takes a booked room up with a friend.
 */
export const KARAOKE = {
  front: 'hotel' as const,
  sign: { text: 'カラオケ', sub: 'uta hiroba' },
  board: boxRect(55.6, 9.1, 1.0, 0.5),
  pick: 'karaoke:room',
  /** where the friend the player sings with stands while the room's conversation runs: beside the door, facing the street */
  guest: { x: 50.4, z: 9.0, face: Math.PI },
};

/**
 * 居酒屋「なごみ」 (Nagomi): the izakaya front (x 15..23) with its door open under a red noren, two red lanterns, the board above and a
 * hand-written menu board standing flush against the wall (a collider). Misaki (NPC_SPAWNS) stands in the doorway. Opens with Chapter 6.
 */
export const IZAKAYA = {
  front: 'izakaya' as const,
  sign: { text: '居酒屋なごみ', sub: 'izakaya nagomi' },
  board: boxRect(21.8, 9.45, 0.9, 0.5),
};

/**
 * 銭湯「桜の湯」 (Sakura-no-yu): the public bath front (x 67.4..80.4), one storey under a tall chimney. Genzō (NPC_SPAWNS) stands in the
 * doorway between the 男 and 女 curtains under a curved gable; a wooden bench (west) and the shoe lockers (east) stand flush against the wall,
 * the only colliders it adds. The sign teaches 銭湯, the chimney 煙突, the curtains のれん (picks of the SIGNS table).
 */
export const SENTO = {
  front: 'sento' as const,
  sign: { text: '桜の湯', sub: 'sakura no yu' },
  bench: boxRect(69.6, 9.4, 1.7, 0.6),
  lockers: boxRect(77.4, 9.4, 1.6, 0.6),
  lockersH: 1.5,
  /** the chimney on the roof, behind the front's face (inside the front's own collider) */
  chimney: { x: 78.5, z: 16.2, r: 0.62, top: 19.4 },
};

export type DoorId = 'door:dorm' | 'door:mio' | 'door:kenji' | 'door:aiko' | 'door:flat';

export interface DoorDef {
  id: DoorId;
  /** the small facade box (collider and occluder); door:aiko is a pick on the stall, with no box of its own */
  body?: { rect: Rect; h: number };
  sign: { text: string; sub: string };
  /** ray pick point (picks are ray-based and need no proximity) */
  pick: { x: number; y: number; z: number };
  radius: number;
}

export const DOORS: DoorDef[] = [
  { id: 'door:dorm', body: { rect: boxRect(-4, -10.5, 3.6, 3), h: 4.2 }, sign: { text: '寮', sub: 'ryō' }, pick: { x: -3.15, y: 1.2, z: -8.8 }, radius: 1.2 },
  // stairs lead up to the flat above the ramen shop
  { id: 'door:kenji', body: { rect: boxRect(27.7, -11, 3.6, 4), h: 6.4 }, sign: { text: '住居', sub: 'jūkyo' }, pick: { x: 27.7, y: 1.2, z: -8.8 }, radius: 1.2 },
  // flush against the north face of the alley block (z 9..21)
  { id: 'door:mio', body: { rect: boxRect(12, 8.6, 3.6, 0.8), h: 6.4 }, sign: { text: 'ミオ', sub: 'mio' }, pick: { x: 12, y: 1.2, z: 8.2 }, radius: 1.2 },
  { id: 'door:aiko', sign: { text: '小野荘', sub: 'ono-sō' }, pick: { x: 38.2, y: 1.2, z: 9.55 }, radius: 1.2 },
  // the player's rented room: a second balcony door on the same Ono-sō wall, at its west end (open once the flat is rented)
  { id: 'door:flat', sign: { text: '小野荘', sub: '2F' }, pick: { x: 32.2, y: 1.2, z: 9.55 }, radius: 1.0 },
];

/**
 * Where the player stands when they come out of a home (`exitStage`): on the walkable strip one metre in front of the door,
 * facing away from it. The facades are in `buildings/doors.ts`; `door:dorm` and `door:flat` are the player's own rooms (wave B2).
 */
export const DOOR_RETURN: Partial<Record<DoorId, { x: number; z: number; heading: number }>> = {
  'door:mio': { x: 12, z: 7.0, heading: Math.PI },
  'door:kenji': { x: 27.7, z: -7.6, heading: 0 },
  'door:aiko': { x: 39.5, z: 8.7, heading: Math.PI },
  'door:dorm': { x: -3.15, z: -7.6, heading: 0 },
  'door:flat': { x: 32.2, z: 7.4, heading: Math.PI },
};

export type SpotId = 'spot:torii' | 'spot:pond' | 'spot:east_end' | 'spot:west_end' | 'spot:station_plaza';

/** Invisible circles; walking into one emits the world event `{type:'spot', id}` (dream `bike` and `visit` objectives). */
export interface SpotDef {
  id: SpotId;
  x: number;
  z: number;
  r: number;
}

export const SPOTS: SpotDef[] = [
  { id: 'spot:torii', x: -12, z: 10.5, r: 3 },
  { id: 'spot:pond', x: -23, z: 28.5, r: 4 },
  { id: 'spot:east_end', x: 103, z: 0, r: 3 },
  { id: 'spot:west_end', x: -44, z: 0, r: 3 },
  { id: 'spot:station_plaza', x: 40, z: -6, r: 4 },
];

/** Spots that contain the point (a spot at a pick-less place has no sparkle, so the world polls this). */
export const spotsAt = (x: number, z: number, spots: readonly SpotDef[] = SPOTS): SpotDef[] => spots.filter((s) => Math.hypot(x - s.x, z - s.z) <= s.r);

/**
 * The shrine (桜町神社, Goen stage 1, docs/GOEN.md) just inside the park's torii: west of the path, its hall facing east across it.
 * The colliders touch each other, the hedge or leave >= 0.84 m (the player's width), so there is no slit to get stuck in: the box's
 * collider runs back to the hall's front and north to the ema rack, which stands against the hedge and the hall.
 */
export const SHRINE = {
  /** the hall (haiden front): its back wall is at x0, its front (the lattice doors) faces +x at x1; flush with the hedge at z0 */
  hall: { x0: -20.6, x1: -18.4, z0: 9.95, z1: 12.75 } as Rect,
  /** the saisen box's collider (the box itself is x -18.35..-17.8, z 10.85..11.85) */
  box: { x0: -18.4, x1: -17.75, z0: 10.35, z1: 11.85 } as Rect,
  /** the ema rack against the hedge, its plaques facing south */
  ema: { x0: -18.4, x1: -17.3, z0: 9.95, z1: 10.35 } as Rect,
  /** the chōzuya (water basin under a little roof) by the entrance: against the hedge, the stone lantern and the vending machine */
  chozuya: { x0: -15.85, x1: -14.95, z0: 9.95, z1: 10.85 } as Rect,
  /** where the worshipper stands for the ritual: in front of the box, facing it (west) */
  stand: { x: -17.3, z: 11.35, heading: -Math.PI / 2 },
  /** where the friend who hears the wish stands (`setShrineGuest`): by the hall's south-east corner, turned to the worshipper */
  guest: { x: -17.6, z: 13.4, face: 2.31 },
  /** the moved park bin (it stood on the line from the path to the box, then in the ritual shot) */
  bin: { x: -14.3, z: 15.6 },
};
export const SHRINE_BOX_PICK = 'shrine:box';
export const SHRINE_CHOZUYA_PICK = 'shrine:chozuya';
/** the ray picks: the box (with the bell rope above it) opens the Shrine panel, the basin the shrine manners card */
export const SHRINE_PICKS: ReadonlyArray<{ id: string; x: number; y: number; z: number; radius: number }> = [
  { id: SHRINE_BOX_PICK, x: -18.0, y: 1.05, z: 11.35, radius: 1.0 },
  { id: SHRINE_CHOZUYA_PICK, x: -15.4, y: 0.95, z: 10.4, radius: 0.8 },
];
export const shrineColliders = (): Rect[] => [SHRINE.hall, SHRINE.box, SHRINE.ema, SHRINE.chozuya].map((r) => ({ ...r }));

export interface VendingDef {
  x: number;
  z: number;
  /** rotation.y: 0 faces +z */
  face: number;
  body: string;
}

/** The fourth machine moved from (51.4, -8.2), which now stands in front of Hikari Denki, to the shop's east side. */
export const VENDING: VendingDef[] = [
  { x: -21.0, z: -9.6, face: 0, body: '#d8433f' },
  { x: -19.4, z: -9.6, face: 0, body: '#3b6fb6' },
  { x: -14.4, z: 9.9, face: Math.PI, body: '#e8a640' },
  { x: 64.6, z: -8.2, face: 0, body: '#2e9e5b' },
];
export const VENDING_SIZE = { w: 1.1, d: 0.9 };

/** Street lamps: x positions along the north (z -6) and south (z 6) sidewalks; 70, 84 and 100 light the east extensions. */
export const LAMPS = {
  northZ: -6,
  southZ: 6,
  northX: [-44, -34, -20, -4, 12, 28, 52, 62, 70, 84, 100],
  southX: [-38, -24, -9.5, 2, 16, 34, 46, 60, 84, 100],
  size: 0.3,
};

/** Utility poles on the south sidewalk. The pole at x 32 stood inside Aiko's stall footprint (x 31.8..38.8), so it moved to 30.5; 80 is new. */
export const POLES = { z: 8.4, x: [-40, -16, 8, 30.5, 56, 80], size: 0.5 };

/** Cars wrap at +-140 (inside the ground, which reaches x 170) so they never pop in or out at the east edge (106). */
export const TRAFFIC = { wrapX: 140 };

/** Skyline bands. The east band starts at 124, past the east edge (106) with room to spare (towers are at most 16 wide). */
export const SKYLINE = { eastX0: 124, eastSpan: 14, maxTowerW: 16 };

/** Every collider this module has data for, keyed for tests and for 1H-b (shop footprints stand in for whole buildings). */
export function layoutColliders(): Array<{ id: string; rect: Rect }> {
  const out: Array<{ id: string; rect: Rect }> = [];
  for (const s of SHOPS) out.push({ id: `shop:${s.id}`, rect: shopRect(s) });
  for (const [id, rect] of Object.entries(SHOP_COUNTERS)) out.push({ id: `counter:${id}`, rect: rect! });
  ARCADE.cranes.forEach((rect, i) => out.push({ id: `arcade:crane${i}`, rect }));
  out.push({ id: 'karaoke:board', rect: KARAOKE.board });
  out.push({ id: 'izakaya:board', rect: IZAKAYA.board });
  out.push({ id: 'sento:bench', rect: SENTO.bench });
  out.push({ id: 'sento:lockers', rect: SENTO.lockers });
  for (const f of SOUTH_FRONTS) out.push({ id: `front:${f.id}`, rect: f.rect });
  out.push({ id: 'alley', rect: ALLEY });
  out.push({ id: 'counter:aiko', rect: AIKO_STALL.counter });
  for (const d of DOORS) if (d.body) out.push({ id: d.id, rect: d.body.rect });
  VENDING.forEach((v, i) => out.push({ id: `vending:${i}`, rect: boxRect(v.x, v.z, VENDING_SIZE.w, VENDING_SIZE.d) }));
  MOTORS_BIKES.forEach((b, i) => out.push({ id: `bike:motors:${i}`, rect: bikeRect(b) }));
  for (const x of LAMPS.northX) out.push({ id: `lamp:n:${x}`, rect: boxRect(x, LAMPS.northZ, LAMPS.size, LAMPS.size) });
  for (const x of LAMPS.southX) out.push({ id: `lamp:s:${x}`, rect: boxRect(x, LAMPS.southZ, LAMPS.size, LAMPS.size) });
  for (const x of POLES.x) out.push({ id: `pole:${x}`, rect: boxRect(x, POLES.z, POLES.size, POLES.size) });
  shrineColliders().forEach((rect, i) => out.push({ id: `shrine:${['hall', 'box', 'ema', 'chozuya'][i]}`, rect }));
  return out;
}
