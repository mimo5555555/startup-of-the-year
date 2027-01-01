// Moscow (Russian step 2): one street off Chistye Prudy and the boulevard along it. North side: the open fronts of the coffee shop
// «Зерно», the bulochnaya, the stolovaya, the Metro entrance (the red «М», the ticket office inside) and the flower shop, each under a
// pre-revolutionary apartment block in pastel yellow, pink, mint or pale blue, with tall white-framed windows, little pediments over them
// and a green metal roof. In front of them the pavement, a street with tram rails; then the boulevard: lime trees and birches, benches,
// the pond (Чистые пруды), the green Moscow street lamps. On the south side, the entrance of your block (Anya waits at the door), the
// archway into the courtyard (Misha) and the conversation club (Leila).
// Russian step 4 adds three fronts to the north side: the MFC «Мои документы» at the west end (Svetlana at the desk, the ticket machine
// of the queue, the number display), and east of the flower shop the apteka with its green cross (Boris) and the café-bar «Огонёк» with
// its string of little lights and the hockey on the screen over the bar (Kostya). Russian step 6: the clothes shop «Вешалка» (Vika) and the
// post office (Timofey Ilyich) at the east end, and Uncle Gosha's ice-cream cart beside the pond. Units are metres, +x east, +z south, the
// north fronts face +z.
import * as THREE from 'three';
import { Batch, resetJitter } from './batch';
import { createBuildCtx, makeShutter, type BuildCtx } from './buildctx';
import { cafeFront } from './cafefront';
import type { City } from './city';
import type { District } from './district';
import { FRONT_Z, shopRect, type NpcSpawn, type Rect, type ShopBox, type WalkerDef } from './layout';
import { MOSCOW_PARTY } from './parties';
import { railing } from './railing';
import { asphaltTexture, blobTexture, sidewalkTexture, skyMaterial } from './textures';
import { clothesShop, iceCreamCart, letterBox, postOffice } from './townshops';

/** the open fronts of the north side, named as the Moscow pack names its shops */
export const MOSCOW_SHOPS: ShopBox[] = [
  { id: 'kofeinya', cx: -30, w: 9, d: 9, h: 4.8 },
  { id: 'bulochnaya', cx: -18, w: 8, d: 9, h: 4.6 },
  { id: 'stolovaya', cx: -5, w: 10, d: 10, h: 4.8 },
  { id: 'metro', cx: 8, w: 9, d: 10, h: 5.0 },
  { id: 'tsvety', cx: 21, w: 7, d: 8, h: 4.4 },
  // Russian step 4: the apteka (Chapter 4), the café-bar (Chapter 5) and the MFC (Chapter 6; no shop of the pack, so it never closes)
  { id: 'apteka', cx: 28, w: 7, d: 9, h: 4.6 },
  { id: 'kafebar', cx: 36, w: 9, d: 9, h: 4.6 },
  { id: 'mfc', cx: -40.25, w: 11.5, d: 10, h: 5.0 },
  // Russian step 6: «Вешалка» and the post office
  { id: 'odezhda', cx: 47.5, w: 9, d: 9, h: 4.8 },
  { id: 'pochta', cx: 59, w: 9, d: 9, h: 4.8 },
];

const SOUTH_Z = 18.6; // the front plane of the south side
/** the boulevard between the street and the south side: trees, benches, the pond */
export const BULVAR: Rect = { x0: -40, x1: 64, z0: 0, z1: 15 };
/** the pond of Chistye Prudy, in the middle of the boulevard */
export const POND: Rect = { x0: 4, x1: 20, z0: 4.5, z1: 10.5 };
/** Uncle Gosha's ice-cream cart, between the pond and the lawn, its counter towards the street */
const CART = { x: 22.3, z: 4.6 };
export const MOSCOW_BOUNDS: Rect = { x0: -46, x1: 66, z0: -8.3, z1: 18 };

export const MOSCOW_SPAWNS: NpcSpawn[] = [
  { id: 'dasha', x: -30, z: -12.2, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'kofeinya' },
  { id: 'galina', x: -18, z: -12.2, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'bulochnaya' },
  { id: 'nina', x: -5, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.12, site: 'stolovaya' },
  { id: 'olga', x: 8, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.12, site: 'metro' },
  { id: 'rustam', x: 21, z: -11.6, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'tsvety' },
  // Russian step 4: behind the apteka's counter, behind the café-bar's bar, at the MFC's desk
  { id: 'boris', x: 28, z: -12.2, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'apteka' },
  { id: 'kostya', x: 36, z: -12.0, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'kafebar' },
  { id: 'svetlana', x: -40.25, z: -12.4, face: 0, radius: 5.4, kind: 'scenario', y: 0.12, site: 'mfc' },
  // Russian step 6: behind the counters of the clothes shop and the post office, behind the ice-cream cart
  { id: 'vika', x: 47.5, z: -12.2, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'odezhda' },
  { id: 'timofey', x: 59, z: -12.2, face: 0, radius: 5.2, kind: 'scenario', y: 0.12, site: 'pochta' },
  { id: 'gosha', x: CART.x, z: CART.z + 1.2, face: Math.PI, radius: 4.8, kind: 'scenario', site: 'morozhenoe' },
  // on the south side, facing the boulevard (-z): Anya at the entrance of your block, Misha at the archway, Leila at the club
  { id: 'anya', x: -22, z: 17.9, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'kvartira' },
  { id: 'misha', x: -2, z: 17.9, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'dvor' },
  { id: 'leila', x: 27, z: 17.9, face: Math.PI, radius: 4.6, kind: 'scenario', site: 'klub' },
  // Chapter 8: Arman, a student from Almaty, by the pond
  { id: 'arman', x: 11.5, z: 3.5, face: Math.PI, radius: 4.4, kind: 'scenario', site: 'prud' },
];

const WALKERS: WalkerDef[] = [
  { spec: 1, route: { points: [[-42, -7.2], [62, -7.2]], speed: 1.15, loop: false } },
  { spec: 3, route: { points: [[62, 16.2], [-42, 16.2]], speed: 0.95, loop: false } },
  { spec: 0, route: { points: [[-36, 1.4], [36, 1.4]], speed: 1.0, loop: false } },
];

/** Moscow's façades: the pastel yellow of the old blocks, pink, mint, pale blue, cream, red brick */
const FACADE = ['#e8c872', '#e3a8a0', '#a8cdb8', '#a9c4dc', '#efe4cc', '#d9b26a', '#c9867a', '#b9d3c4'];
const TRIM = '#f4f1ea';
const ROOF = ['#4d6b5a', '#5a5f63', '#6b4f45'];

export const MOSCOW_DISTRICT: District = {
  id: 'moscow',
  bounds: MOSCOW_BOUNDS,
  shops: MOSCOW_SHOPS,
  npcSpawns: MOSCOW_SPAWNS,
  doors: [],
  spots: [],
  walkers: WALKERS,
  playerStart: { x: -24, z: -2.6, heading: Math.PI },
  festival: MOSCOW_PARTY,
  build(ctx) {
    buildMoscowFronts(ctx);
  },
  buildCity: () => buildMoscowCity(),
};

/**
 * An old Moscow apartment block (доходный дом) over a ground floor that starts at `y0`: rows of tall white-framed windows with a small
 * pediment over each, a white band between the floors, a few balconies, a cornice and a metal roof; the front faces `face`. `doors`: where
 * something else stands at street level (a door, the club's front), from x to x; no window there, or its frame would show through.
 */
function dom(
  ctx: BuildCtx, x0: number, x1: number, zFront: number, depth: number, y0: number, top: number, colour: string, face: 1 | -1, R: () => number,
  doors: ReadonlyArray<readonly [number, number]> = [],
): void {
  const { solid, glow } = ctx;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const zc = zFront - (face * depth) / 2;
  solid.boxB(cx, y0, zc, w, top - y0, depth, colour);
  const zWin = zFront + face * 0.03;
  const cols = Math.max(2, Math.floor((w - 0.6) / 1.9));
  const pitch = (w - 0.6) / cols;
  for (let y = y0 + 0.8; y + 2.0 < top - 0.6; y += 2.9) {
    solid.boxB(cx, y - 0.4, zFront + face * 0.04, w, 0.12, 0.1, TRIM); // the band of each floor
    for (let i = 0; i < cols; i++) {
      const x = x0 + 0.3 + pitch * (i + 0.5);
      const balcony = R() < 0.12;
      if (y < 2 && doors.some(([a, b]) => x + 0.6 > a && x - 0.6 < b)) continue;
      const lit = (Math.round(x * 5 + y) & 3) === 0;
      glow.boxB(x, y, zWin, 0.85, 1.9, 0.02, lit ? '#f7dc96' : '#3b4652');
      // the white frame and the little pediment over the window
      solid.boxB(x, y - 0.08, zFront + face * 0.03, 1.05, 0.1, 0.07, TRIM);
      for (const s of [-1, 1]) solid.boxB(x + s * 0.5, y, zFront + face * 0.03, 0.1, 1.9, 0.07, TRIM);
      solid.boxB(x, y + 1.95, zFront + face * 0.05, 1.2, 0.14, 0.12, TRIM);
      solid.boxB(x, y + 2.09, zFront + face * 0.05, 0.8, 0.12, 0.1, TRIM);
      // now and then a balcony with a painted railing
      if (balcony) {
        solid.boxB(x, y - 0.12, zFront + face * 0.3, 1.3, 0.1, 0.6, '#c9c2b6');
        railing(solid, x, y - 0.02, zFront, face, { w: 1.28, d: 0.58, h: 0.85, colour: '#2f3a33' });
      }
    }
  }
  // the cornice and the metal roof behind it
  solid.boxB(cx, top - 0.35, zFront + face * 0.18, w + 0.2, 0.35, 0.5, TRIM);
  solid.boxB(cx, top, zc - face * 0.4, w, 0.8, depth - 0.8, ROOF[Math.floor(R() * ROOF.length)]!);
}

function buildMoscowFronts(ctx: BuildCtx): void {
  const { solid, glow, collide, occlude, shopFrame, hangSign, signPlane, markBuilt, mapRect, pickAt } = ctx;
  const R = ctx.rng('moscow');
  const pick = <T,>(a: readonly T[]) => a[Math.floor(R() * a.length)]!;
  const shop = (id: string) => MOSCOW_SHOPS.find((s) => s.id === id)!;

  // ---------- north side: the fronts ----------
  // the coffee shop «Зерно»: dark wood, a long counter with the machine, cups on the shelves
  const kof = shop('kofeinya');
  shopFrame(kof, { wall: '#3b2f2a', inner: '#efe3d0', trim: '#1f1915', roof: '#2a221e', floor: '#8a6a4f', ceil: '#f6ede0', openH: 3.3 });
  hangSign('kofeinya', kof, 'Зерно', 'кофейня', '#1f1915', '#f3e7d3', 3.3, 1.5, '#c8a26b');
  solid.boxB(kof.cx, 0.12, FRONT_Z - 2.3, 7, 1.0, 1.0, '#6b4a33');
  solid.boxB(kof.cx, 1.12, FRONT_Z - 2.3, 7, 0.05, 1.05, '#d8d2c8');
  solid.boxB(kof.cx + 2.4, 1.17, FRONT_Z - 2.4, 0.9, 0.55, 0.55, '#b9bec4'); // the coffee machine
  for (let i = 0; i < 4; i++) solid.cyl(kof.cx - 2.4 + i * 0.6, 1.17, FRONT_Z - 2.25, 0.12, 0.09, 0.16, '#f4f1ea', { seg: 8 }); // cups
  for (let i = 0; i < 6; i++) glow.cyl(kof.cx - 2.6 + i * 1.0, 1.9, FRONT_Z - 8.6, 0.14, 0.14, 0.3, pick(['#c8a26b', '#7a4a1a', '#f4f1ea']), { seg: 8 });
  glow.boxB(kof.cx - 3.0, 2.2, FRONT_Z - 8.7, 1.6, 1.1, 0.03, '#1f1f1f'); // the menu board
  mapRect(shopRect(kof), '#3b2f2a', 'Кофейня');

  // the bulochnaya: white and warm, loaves on wooden shelves, pirozhki and gingerbread under the glass
  const bul = shop('bulochnaya');
  shopFrame(bul, { wall: '#f1e4c8', inner: '#fbf3df', trim: '#8c5a2b', roof: '#e3d3ad', floor: '#c9a97b', ceil: '#fffaf0', openH: 3.2 });
  hangSign('bulochnaya', bul, 'Булочная', 'хлеб · пирожки', '#8c5a2b', '#fff8e6', 3.2, 1.4, '#e0b860');
  solid.boxB(bul.cx, 0.12, FRONT_Z - 2.3, 6.2, 0.95, 1.0, '#b88a55');
  glow.boxB(bul.cx, 0.6, FRONT_Z - 1.78, 6.0, 0.45, 0.02, '#fff1cf'); // the glass of the counter
  for (let row = 0; row < 3; row++) {
    solid.boxB(bul.cx, 0.9 + row * 0.7, FRONT_Z - 8.5, 6.4, 0.06, 0.6, '#8a6a4a');
    for (let i = 0; i < 7; i++) solid.sphere(bul.cx - 2.8 + i * 0.95, 1.08 + row * 0.7, FRONT_Z - 8.5, 0.26, row === 1 ? '#3b2418' : '#d8a35c', { sx: 1.5, sy: 0.7, ws: 8, hs: 6 });
  }
  for (let i = 0; i < 5; i++) solid.sphere(bul.cx - 1.8 + i * 0.9, 1.13, FRONT_Z - 2.3, 0.16, '#c98b3c', { sx: 1.4, sy: 0.6, ws: 8, hs: 6 }); // pirozhki
  for (let i = 0; i < 3; i++) solid.boxB(bul.cx + 2.0 + i * 0.32, 1.07, FRONT_Z - 2.15, 0.28, 0.06, 0.2, '#7a3b1f'); // gingerbread
  mapRect(shopRect(bul), '#d9b26a', 'Булочная');

  // the stolovaya: a canteen with a tray rail along the counter and the pans of the day
  const sto = shop('stolovaya');
  shopFrame(sto, { wall: '#e9ede7', inner: '#f4f6f2', trim: '#6b8e7a', roof: '#d9ddd6', floor: '#b5b9b0', ceil: '#fbfbfb', openH: 3.3 });
  hangSign('stolovaya', sto, 'Столовая', 'первое · второе · компот', '#6b8e7a', '#ffffff', 3.3, 1.5, '#e8c872');
  solid.boxB(sto.cx, 0.12, FRONT_Z - 2.3, 8, 0.95, 1.0, '#c8ccc6');
  solid.boxB(sto.cx, 0.9, FRONT_Z - 1.6, 8, 0.05, 0.4, '#b9bec4'); // the tray rail
  for (let i = 0; i < 5; i++) solid.cyl(sto.cx - 3 + i * 1.5, 1.07, FRONT_Z - 2.35, 0.42, 0.38, 0.32, '#c0c4c8', { seg: 12 }); // pans
  glow.cyl(sto.cx - 3, 1.38, FRONT_Z - 2.35, 0.36, 0.36, 0.02, '#a8323e', { seg: 12 }); // borscht
  for (let i = 0; i < 4; i++) glow.cyl(sto.cx + 3.4, 1.07 + i * 0.0, FRONT_Z - 1.9 - i * 0.22, 0.07, 0.07, 0.22, '#d98ca6', { seg: 6 }); // glasses of kompot
  for (let i = 0; i < 4; i++) solid.boxB(sto.cx - 3.3 + i * 2.2, 0, FRONT_Z - 6.6, 1.4, 0.75, 0.9, '#9a7b55'); // tables
  mapRect(shopRect(sto), '#6b8e7a', 'Столовая');

  // the Metro: a hall with its ticket office and turnstiles; the red «М» on a post at the kerb
  const met = shop('metro');
  shopFrame(met, { wall: '#d9c8a8', inner: '#f2ede4', trim: '#c8102e', roof: '#cbbd9f', floor: '#a9a39a', ceil: '#fbf6ec', openH: 3.6 });
  hangSign('metro', met, 'Метро', 'Чистые пруды', '#c8102e', '#ffffff', 3.6, 1.5, '#ffffff');
  solid.boxB(met.cx - 2.2, 0.12, FRONT_Z - 2.3, 3.6, 1.0, 1.0, '#cfd4da');
  glow.boxB(met.cx - 2.2, 1.55, FRONT_Z - 2.3, 3.4, 0.9, 0.04, '#d9eef7'); // the glass of the ticket office
  for (let i = 0; i < 3; i++) {
    solid.boxB(met.cx + 1.2 + i * 1.1, 0.12, FRONT_Z - 4.6, 0.3, 1.0, 1.2, '#9aa0a6'); // turnstiles
    glow.cyl(met.cx + 1.2 + i * 1.1, 1.12, FRONT_Z - 4.2, 0.1, 0.1, 0.02, '#ffcc00', { seg: 10 }); // the yellow circle
  }
  for (let i = 0; i < 3; i++) glow.sphere(met.cx - 2.5 + i * 2.5, 3.0, FRONT_Z - 5.0, 0.35, '#fff4d6', { ws: 10, hs: 8 }); // chandeliers
  glow.boxB(met.cx, 2.6, FRONT_Z - 9.3, 6, 1.8, 0.04, '#f6f1e6'); // the network map
  for (let i = 0; i < 10; i++) glow.boxB(met.cx - 2.7 + i * 0.6, 2.2 + (i % 3) * 0.55, FRONT_Z - 9.26, 0.55, 0.06, 0.02, pick(['#e4002b', '#4baf4f', '#0072ba', '#1ea4dc', '#915133', '#f07e22', '#943e90', '#ffd702', '#a2a5b4']));
  solid.cyl(met.cx - 5.0, 0, -5.9, 0.07, 0.07, 3.0, '#3a3a3a', { seg: 6 });
  glow.cyl(met.cx - 5.0, 3.0, -5.9, 0.55, 0.55, 0.08, '#c8102e', { seg: 16, rx: Math.PI / 2 });
  signPlane('М', { bg: '#c8102e', fg: '#ffffff', round: 40 }, { x: met.cx - 5.0, y: 3.0, z: -5.84, w: 0.9, h: 0.9 });
  pickAt('metro_sign', met.cx - 5.0, 3.4, -5.9, 0.9);
  collide(met.cx - 5.0, -5.9, 0.3, 0.3);
  mapRect(shopRect(met), '#c8102e', 'Метро');

  // the flower shop: buckets of roses, tulips and chrysanthemums out front and inside, open all night
  const tsv = shop('tsvety');
  shopFrame(tsv, { wall: '#2e5e4e', inner: '#f1f6f1', trim: '#1d3d33', roof: '#24493d', floor: '#a7b5a8', ceil: '#ffffff', openH: 3.2 });
  hangSign('tsvety', tsv, 'Цветы', 'круглосуточно', '#1d3d33', '#ffffff', 3.2, 1.4, '#e63946');
  solid.boxB(tsv.cx, 0.12, FRONT_Z - 2.3, 5.4, 0.9, 0.9, '#7a8c7e');
  const flowers = ['#e63946', '#ff8fab', '#f4d35e', '#ffffff', '#f77f00', '#c77dff'];
  for (let i = 0; i < 7; i++) {
    const x = tsv.cx - 2.7 + i * 0.9;
    solid.cyl(x, 0, FRONT_Z - 5.5, 0.28, 0.22, 0.5, '#8a9aa6', { seg: 10 }); // a bucket
    for (let k = 0; k < 4; k++) solid.sphere(x + (k % 2 ? 0.12 : -0.12), 0.85 + (k > 1 ? 0.14 : 0), FRONT_Z - 5.5 + (k > 1 ? 0.1 : -0.1), 0.12, flowers[(i + k) % flowers.length]!, { ws: 6, hs: 5 });
  }
  pickAt('kiosk', tsv.cx + 2.2, 1.2, FRONT_Z - 2.3, 0.9);
  mapRect(shopRect(tsv), '#2e5e4e', 'Цветы');

  // the apteka: white and green, a counter with the till, shelves of little boxes behind it, the green cross lit on a bracket by the door
  const apt = shop('apteka');
  shopFrame(apt, { wall: '#f4f7f4', inner: '#ffffff', trim: '#1f8a4c', roof: '#dfe6df', floor: '#d3dbd5', ceil: '#ffffff', openH: 3.2 });
  hangSign('apteka', apt, 'Аптека', 'лекарства · витамины', '#1f8a4c', '#ffffff', 3.2, 1.4, '#ffffff');
  solid.boxB(apt.cx, 0.12, FRONT_Z - 2.3, 5.0, 0.95, 1.0, '#e8ecea'); // the counter
  solid.boxB(apt.cx + 1.6, 1.07, FRONT_Z - 2.4, 0.5, 0.3, 0.4, '#5a5f63'); // the till
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) glow.boxB(apt.cx - 2.5 + i * 1.0, 0.5 + r * 0.6, FRONT_Z - 8.55, 0.7, 0.42, 0.06, pick(['#ffffff', '#2e9e5b', '#a8dadc', '#ffd166', '#e76f51', '#f4f7f4']));
  const crossX = apt.cx + apt.w / 2 - 0.5;
  solid.boxB(crossX, 3.7, FRONT_Z + 0.25, 0.08, 0.08, 0.5, '#3a3a3a'); // the bracket
  glow.boxB(crossX, 3.3, FRONT_Z + 0.55, 0.3, 0.9, 0.08, '#2ecc71');
  glow.boxB(crossX, 3.6, FRONT_Z + 0.55, 0.9, 0.3, 0.08, '#2ecc71');
  pickAt('krest', crossX, 3.75, FRONT_Z + 0.55, 0.7);
  mapRect(shopRect(apt), '#1f8a4c', 'Аптека');

  // the café-bar «Огонёк»: dark wood, a bar with a copper tap and glasses of beer and mors, a string of little lights over the opening,
  // the hockey on the screen over the bar, two round tables
  const kaf = shop('kafebar');
  shopFrame(kaf, { wall: '#3a2a24', inner: '#f3e2c4', trim: '#2b1d17', roof: '#2c201b', floor: '#7a5a40', ceil: '#efdcbc', openH: 3.1 });
  hangSign('kafebar', kaf, 'Огонёк', 'кафе-бар', '#2b1d17', '#ffd9a0', 3.1, 1.4, '#e07a1f');
  solid.boxB(kaf.cx, 0.12, FRONT_Z - 2.3, 6.6, 1.0, 1.0, '#5a3420'); // the bar
  solid.boxB(kaf.cx, 1.12, FRONT_Z - 2.3, 6.6, 0.05, 1.05, '#3a2a24'); // its top
  solid.cyl(kaf.cx + 0.8, 1.17, FRONT_Z - 2.3, 0.05, 0.05, 0.45, '#b87333', { seg: 6 }); // the tap
  for (let i = 0; i < 4; i++) glow.cyl(kaf.cx - 2.4 + i * 0.6, 1.17, FRONT_Z - 2.25, 0.08, 0.07, 0.24, i % 2 ? '#f2a93b' : '#b3263e', { seg: 8 }); // beer, mors
  for (let i = 0; i < 11; i++) glow.sphere(kaf.cx - 4.0 + i * 0.8, 2.85 - (i % 2) * 0.08, FRONT_Z + 0.12, 0.07, '#ffd27a', { ws: 6, hs: 5 }); // the little lights
  glow.boxB(kaf.cx + 2.4, 2.0, FRONT_Z - 8.55, 1.8, 1.05, 0.03, '#eef4f8'); // the screen: the ice
  glow.boxB(kaf.cx + 2.4, 2.02, FRONT_Z - 8.52, 0.04, 1.0, 0.02, '#c8102e'); // the red line
  for (const [dx, dy, c] of [[-0.5, 0.3, '#c8102e'], [-0.2, 0.7, '#c8102e'], [0.4, 0.4, '#1f4e9a'], [0.6, 0.8, '#1f4e9a']] as const) glow.boxB(kaf.cx + 2.4 + dx, 2.0 + dy, FRONT_Z - 8.5, 0.1, 0.16, 0.02, c); // the players
  for (const dx of [-2.6, 1.0]) {
    solid.cyl(kaf.cx + dx, 0.12, FRONT_Z - 6.6, 0.08, 0.1, 0.75, '#2b1d17', { seg: 8 });
    solid.cyl(kaf.cx + dx, 0.87, FRONT_Z - 6.6, 0.55, 0.55, 0.05, '#7a5a40', { seg: 14 }); // a round table
  }
  mapRect(shopRect(kaf), '#3a2a24', 'Кафе-бар');

  // the MFC «Мои документы»: white and blue, a long desk with its windows, the number display, the ticket machine of the queue by the
  // door, rows of waiting chairs
  const mfc = shop('mfc');
  shopFrame(mfc, { wall: '#eef1f4', inner: '#f7f9fb', trim: '#1f6f8b', roof: '#d8dde2', floor: '#c4c8cc', ceil: '#fafafa', openH: 3.5 });
  hangSign('mfc', mfc, 'Мои документы', 'МФЦ', '#1f6f8b', '#ffffff', 3.5, 1.5, '#f28c28');
  solid.boxB(mfc.cx, 0.12, FRONT_Z - 2.3, 5.6, 0.9, 1.1, '#d9dee3'); // the desk
  for (const dx of [-1.6, 1.6]) glow.boxB(mfc.cx + dx, 1.02, FRONT_Z - 2.5, 0.6, 0.4, 0.04, '#bcd4e6'); // the screens
  glow.boxB(mfc.cx - 3.6, 2.6, FRONT_Z - 9.6, 2.2, 0.8, 0.04, '#1a1a1a'); // the number display
  for (let i = 0; i < 3; i++) glow.boxB(mfc.cx - 4.2 + i * 0.6, 2.7, FRONT_Z - 9.55, 0.4, 0.55, 0.02, '#4cd964');
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) solid.boxB(mfc.cx - 1.8 + i * 1.0, 0.12, FRONT_Z - 6.2 - r * 1.6, 0.7, 0.45, 0.6, '#f28c28');
  const talonX = mfc.cx + mfc.w / 2 - 1.3;
  solid.boxB(talonX, 0.12, FRONT_Z - 1.4, 0.7, 1.45, 0.5, '#d9dee3'); // the ticket machine
  glow.boxB(talonX, 1.05, FRONT_Z - 1.13, 0.5, 0.4, 0.02, '#9fd3f2');
  pickAt('talon', talonX, 1.2, FRONT_Z - 1.2, 0.7);
  mapRect(shopRect(mfc), '#1f6f8b', 'МФЦ');

  // «Вешалка»: raspberry and brass, coats and shirts on the racks, the fitting room at the back
  const ode = shop('odezhda');
  shopFrame(ode, { wall: '#8c3b4a', inner: '#f6ece4', trim: '#5e2733', roof: '#6d2f3b', floor: '#b08a63', ceil: '#fff8ef', openH: 3.3 });
  hangSign('odezhda', ode, 'Вешалка', 'одежда · обувь', '#5e2733', '#ffe9c4', 3.3, 1.4, '#e8c872');
  clothesShop(ctx, ode, { counter: '#7a5236', curtain: '#2f5d73', shelf: '#9a7048', fittingPick: 'primerochnaya' });
  mapRect(shopRect(ode), '#8c3b4a', 'Одежда');

  // the post office: white and blue, its blue letter box at the kerb
  const poc = shop('pochta');
  shopFrame(poc, { wall: '#eef1f5', inner: '#f7f9fb', trim: '#1f4e9a', roof: '#d6dce3', floor: '#c2c6ca', ceil: '#fbfcfd', openH: 3.3 });
  hangSign('pochta', poc, 'Почта', 'посылки · письма · открытки', '#1f4e9a', '#ffffff', 3.3, 1.4, '#ffffff');
  postOffice(ctx, poc, { counter: '#dfe5ec', accent: '#1f4e9a', shelf: '#c9d1da' });
  letterBox(ctx, 'yashchik', 53.2, -6.3, { shape: 'box', body: '#1f4e9a', band: '#ffffff' });
  mapRect(shopRect(poc), '#1f4e9a', 'Почта');

  // the blocks over the shops, and the blocks between them
  MOSCOW_SHOPS.forEach((s) => dom(ctx, s.cx - s.w / 2, s.cx + s.w / 2, FRONT_Z, s.d, s.h, 15 + Math.floor(R() * 3) * 1.2, pick(FACADE), 1, R));
  const northGaps: Array<[number, number]> = [[-25.5, -22], [-14, -10], [0, 3.5], [12.5, 17.5], [40.5, 43], [52, 54.5], [63.5, 76]];
  northGaps.forEach(([x0, x1]) => {
    const door: Array<[number, number]> = x1 - x0 > 3 ? [[x0 + 0.7, x0 + 2.1]] : [];
    dom(ctx, x0, x1, FRONT_Z, 12, 0, 14 + Math.floor(R() * 3) * 1.1, pick(FACADE), 1, R, door);
    if (x1 - x0 > 3) {
      solid.boxB(x0 + 1.4, 0, FRONT_Z + 0.06, 1.4, 2.6, 0.12, pick(['#4a3a30', '#2f2a26', '#2e4a3e'])); // before the white band
      solid.boxB(x0 + 1.4, 2.6, FRONT_Z + 0.35, 1.8, 0.1, 0.7, '#5a5f63'); // the little canopy over the door
    }
    collide((x0 + x1) / 2, FRONT_Z - 6, x1 - x0, 12);
    occlude({ x0, x1, z0: FRONT_Z - 12, z1: FRONT_Z });
  });
  signPlane('Мясницкая улица', { bg: '#1f3d6b', fg: '#ffffff', round: 6 }, { x: -22, y: 3.2, z: FRONT_Z + 0.06, w: 2.8, h: 0.5, pickId: 'ulitsa' });

  // ---------- south side: your block, the archway into the courtyard, the conversation club ----------
  const south: Array<[number, number]> = [[-46, -38], [-38, -30], [-30, -26], [-26, -18], [-18, -10], [-10, -5], [1, 6], [6, 14], [14, 22], [22, 32], [32, 39], [39, 46], [46, 55], [55, 63], [63, 76]];
  const fronts: Array<[number, number]> = [[-22.8, -20.7], [23, 31]]; // the entrance of your block with its intercom, and the club
  south.forEach(([x0, x1]) => dom(ctx, x0, x1, SOUTH_Z, 12, 0, 13.5 + Math.floor(R() * 3) * 1.1, pick(FACADE), -1, R, fronts));
  // the archway: the building goes over it on two piers, and the courtyard is seen through it (a lamp in the passage; bushes, a bench, the
  // house at the back)
  const over = pick(FACADE);
  dom(ctx, -5, 1, SOUTH_Z, 12, 3.6, 15.2, over, -1, R);
  for (const s of [-1, 1]) {
    solid.boxB(-2 + s * 2.55, 0, SOUTH_Z + 6, 0.9, 3.6, 12, over);
    solid.boxB(-2 + s * 2.2, 0, SOUTH_Z - 0.05, 0.3, 3.4, 0.12, TRIM);
  }
  solid.boxB(-2, 3.4, SOUTH_Z - 0.05, 4.7, 0.25, 0.12, TRIM);
  solid.boxB(-2, 0, SOUTH_Z + 6, 4.3, 0.03, 12, '#8d8880');
  glow.sphere(-2, 3.3, SOUTH_Z + 4, 0.18, '#ffe9b0', { ws: 8, hs: 6 });
  solid.boxB(-2, 0, SOUTH_Z + 21, 20, 12, 1, '#e3b98c');
  for (let x = -10; x <= 6; x += 2) for (const y of [0.9, 3.8]) glow.boxB(x, y, SOUTH_Z + 20.48, 0.9, 1.9, 0.04, (x + Math.round(y)) % 3 === 0 ? '#f7dc96' : '#3b4652');
  for (let i = 0; i < 4; i++) solid.sphere(-4.4 + i * 1.5, 0.45, SOUTH_Z + 17 + (i % 2), 0.9, '#5f8f4a', { ws: 8, hs: 6 });
  solid.boxB(-2.4, 0.42, SOUTH_Z + 14.6, 1.8, 0.08, 0.5, '#7a4b32');
  for (const dx of [-0.7, 0.7]) solid.boxB(-2.4 + dx, 0, SOUTH_Z + 14.6, 0.1, 0.42, 0.44, '#24493d');
  pickAt('dvor', -2, 1.8, SOUTH_Z - 0.3, 1.4);
  markBuilt('dvor');
  collide(15, SOUTH_Z + 6, 122, 12);
  occlude({ x0: -46, x1: 76, z0: SOUTH_Z, z1: SOUTH_Z + 12 });
  mapRect({ x0: -46, x1: 76, z0: SOUTH_Z, z1: SOUTH_Z + 12 }, '#e8c872');
  // the entrance of your block: a metal door, its canopy, the intercom, the number of the entrance
  solid.boxB(-22, 0, SOUTH_Z - 0.05, 1.6, 2.5, 0.1, '#4a5560');
  solid.boxB(-22, 2.7, SOUTH_Z - 0.6, 2.4, 0.1, 1.2, '#5a5f63');
  solid.boxB(-20.9, 1.2, SOUTH_Z - 0.1, 0.25, 0.4, 0.05, '#c0c4c8');
  signPlane('Подъезд 2', { bg: '#1f3d6b', fg: '#ffffff', round: 6 }, { x: -22, y: 3.05, z: SOUTH_Z - 0.1, w: 1.6, h: 0.35, ry: Math.PI, pickId: 'podezd' });
  markBuilt('kvartira');
  // the conversation club: warm windows in a painted wooden front with its door, its name, a board with the week's topics
  cafeFront(ctx, 27, SOUTH_Z, -1, 8, '#264653', '#2f5a68');
  signPlane('Разговорный клуб', { bg: '#264653', fg: '#f4f1ea', round: 8 }, { x: 27, y: 3.6, z: SOUTH_Z - 0.1, w: 3.6, h: 0.6, ry: Math.PI, pickId: 'klub_sign' });
  solid.boxB(23.6, 0, 16.9, 0.9, 1.4, 0.1, '#3a2f28', { ry: 0.2 }); // the board on the pavement
  collide(23.6, 16.9, 1.1, 0.5);
  markBuilt('klub');
}

/** a Moscow street lamp: a dark green post with a curved arm and its globe */
function fonar(ctx: BuildCtx, x: number, z: number): void {
  const { solid, glow, collide } = ctx;
  solid.cyl(x, 0, z, 0.15, 0.2, 0.5, '#24493d', { seg: 8 });
  solid.cyl(x, 0.5, z, 0.07, 0.09, 3.4, '#24493d', { seg: 8 });
  solid.torus(x, 3.9, z, 0.35, 0.05, '#24493d', { arc: Math.PI });
  glow.sphere(x, 4.0, z, 0.26, '#fff0c4', { ws: 10, hs: 8 });
  collide(x, z, 0.35, 0.35);
}

/** The whole street and boulevard: sky, ground, the fronts, the boulevard's trees, benches and pond, the lamps. */
export function buildMoscowCity(): City {
  resetJitter(19);
  const { ctx, out } = createBuildCtx();
  const { group, solid, glow, collide, pickAt, own, ramp, toon, glowMat } = ctx;

  // sky: a clear northern blue, pale at the horizon
  const skyGeo = new THREE.SphereGeometry(400, 24, 16);
  const skyMat = skyMaterial('#4f86c6', '#b4cde8', '#eef1f2');
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -10;
  group.add(sky);
  own(skyGeo, skyMat);
  const sunDir = new THREE.Vector3(-0.5, 0.42, 0.75).normalize();
  const sunTex = blobTexture('rgba(255,248,232,1)', 'rgba(255,224,180,0)', 256);
  const sunMat = new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const sunSprite = new THREE.Sprite(sunMat);
  sunSprite.scale.setScalar(140);
  group.add(sunSprite);
  own(sunTex, sunMat);

  const planeMat = (tex: THREE.Texture, repX: number, repY: number, tint?: string) => {
    tex.repeat.set(repX, repY);
    const m = new THREE.MeshToonMaterial({ map: tex, gradientMap: ramp, ...(tint ? { color: tint } : {}) });
    own(tex, m);
    return m;
  };
  const flat = (w: number, d: number, x: number, z: number, y: number, mat: THREE.Material) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    own(g);
    return m;
  };
  const X0 = -120;
  const X1 = 120;
  const mid = (X0 + X1) / 2;
  const len = X1 - X0;
  const groundMat = new THREE.MeshToonMaterial({ color: '#8fa37c', gradientMap: ramp });
  own(groundMat);
  flat(600, 600, 0, 0, -0.04, groundMat);
  // the north pavement, the street with its tram rails, the boulevard's paths and lawns, the south pavement
  flat(len, 3.4, mid, -7.3, 0.015, planeMat(sidewalkTexture(), len / 4, 1, '#cfccc4'));
  flat(len, 3.8, mid, -3.7, 0, planeMat(asphaltTexture(), len / 6, 1, '#7d7b78'));
  for (const z of [-4.5, -3.0]) for (const dz of [-0.36, 0.36]) solid.boxB(mid, 0, z + dz, len, 0.03, 0.08, '#4a4a4a'); // the tram rails
  flat(BULVAR.x1 - BULVAR.x0, BULVAR.z1 - BULVAR.z0 + 1.8, (BULVAR.x0 + BULVAR.x1) / 2, (BULVAR.z0 + BULVAR.z1) / 2 - 0.9, 0.012, planeMat(sidewalkTexture(), 12, 4, '#d8cdb4'));
  for (const [x0, x1, z0, z1] of [[-38, -14, 3.5, 12.5], [25, 62, 3.5, 12.5]] as const) flat(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, 0.02, groundMat); // lawns
  flat(len, 3.6, mid, SOUTH_Z - 1.8, 0.015, planeMat(sidewalkTexture(), len / 4, 1, '#cfccc4'));
  for (const z of [-5.6, -1.8]) solid.boxB(mid, 0, z, len, 0.1, 0.2, '#a9a49b'); // the kerbs
  pickAt('bulvar', -30, 0.2, 2.2, 1.2);

  buildMoscowFronts(ctx);

  // the pond: a stone rim, the water, a pair of swans
  const pw = POND.x1 - POND.x0;
  const pd = POND.z1 - POND.z0;
  const pcx = (POND.x0 + POND.x1) / 2;
  const pcz = (POND.z0 + POND.z1) / 2;
  solid.boxB(pcx, 0, pcz, pw, 0.35, pd, '#b9b2a4');
  glow.boxB(pcx, 0.3, pcz, pw - 0.5, 0.04, pd - 0.5, '#6f9fb8');
  for (const [dx, dz] of [[-2, 0.4], [-1.2, -0.3]] as const) {
    solid.sphere(pcx + dx, 0.45, pcz + dz, 0.22, '#ffffff', { sx: 1.5, sy: 0.8, ws: 8, hs: 6 });
    solid.cyl(pcx + dx + 0.25, 0.45, pcz + dz, 0.04, 0.04, 0.35, '#ffffff', { seg: 6 });
  }
  collide(pcx, pcz, pw, pd);
  pickAt('prud', pcx, 0.8, pcz, 2.0);

  // Uncle Gosha's ice cream, in the blue and white of a summer sky
  iceCreamCart(ctx, CART.x, CART.z, -1, { body: '#f7f3ea', trim: '#2f7fb8', stripes: ['#4f9bd9', '#f7f3ea'], sign: 'Мороженое', pick: 'morozhenoe' });
  ctx.markBuilt('morozhenoe');
  ctx.markBuilt('prud');

  // lime trees and birches along the boulevard
  const lipa = (x: number, z: number) => {
    solid.cyl(x, 0, z, 0.18, 0.26, 3.4, '#5a4a3c', { seg: 8 });
    for (const [dx, dy, dz, r] of [[0, 4.6, 0, 1.9], [0.9, 4.0, 0.5, 1.3], [-0.9, 4.1, -0.5, 1.3], [0.2, 5.6, -0.2, 1.2]] as const) solid.sphere(x + dx, dy, z + dz, r, '#4f7d3e', { ws: 10, hs: 8 });
    collide(x, z, 0.6, 0.6);
  };
  const bereza = (x: number, z: number) => {
    solid.cyl(x, 0, z, 0.12, 0.16, 4.6, '#f1efe8', { seg: 8 });
    for (let i = 0; i < 5; i++) solid.boxB(x, 0.6 + i * 0.8, z + 0.13, 0.16, 0.08, 0.04, '#2a2a2a'); // the black marks of the bark
    for (const [dx, dy, dz, r] of [[0, 5.0, 0, 1.3], [0.6, 4.3, 0.3, 1.0], [-0.6, 4.4, -0.3, 1.0]] as const) solid.sphere(x + dx, dy, z + dz, r, '#8fb85a', { ws: 10, hs: 8 });
    collide(x, z, 0.5, 0.5);
  };
  for (const [x, z] of [[-34, 4], [-26, 11], [-16, 4], [33, 12], [36, 6], [44, 11], [56, 5]] as const) lipa(x, z);
  for (const [x, z] of [[-30, 8], [-20, 12.6], [0, 4], [31, 8], [41, 5.5], [50, 7.5], [61, 10]] as const) bereza(x, z);
  pickAt('derevo', -16, 2.4, 4, 1.0);

  // benches along the paths, facing the pond
  const skameyka = (x: number, z: number, ry: number) => {
    const b = new Batch();
    b.boxB(0, 0.42, 0, 1.8, 0.08, 0.5, '#6b4a33');
    b.boxB(0, 0.62, -0.25, 1.8, 0.4, 0.06, '#6b4a33');
    for (const dx of [-0.8, 0.8]) b.boxB(dx, 0, 0, 0.08, 0.42, 0.5, '#24493d');
    const m = b.build(ctx.toon);
    if (m) {
      m.position.set(x, 0, z);
      m.rotation.y = ry;
      m.castShadow = true;
      group.add(m);
    }
    collide(x, z, 2.0, 0.8);
  };
  skameyka(8, 12.6, Math.PI);
  skameyka(16, 12.6, Math.PI);
  skameyka(-8, 7.5, Math.PI / 2);
  skameyka(48, 13.6, Math.PI);
  pickAt('skameyka', -8, 0.6, 7.5, 1.0);

  // the street lamps along the pavements and on the boulevard
  for (const x of [-42, -24, -12, 1, 14, 32, 41.8, 65]) fonar(ctx, x, -5.95);
  for (const [x, z] of [[-36, 13], [-10, 13], [2, 9], [24, 13], [40, 13], [58, 13]] as const) fonar(ctx, x, z);
  pickAt('fonar', -12, 3.9, -5.95, 0.8);

  // a bin at the kerb
  solid.cyl(-38, 0, -6.6, 0.26, 0.22, 0.9, '#2e4a3e', { seg: 10 });
  collide(-38, -6.6, 0.7, 0.7);
  pickAt('urna', -38, 0.6, -6.6, 0.7);

  const solidMesh = solid.build(toon, { cast: true, receive: true, name: 'moscow-solid' });
  if (solidMesh) group.add(solidMesh);
  const glowMesh = glow.build(glowMat, { cast: false, receive: false, name: 'moscow-glow' });
  if (glowMesh) group.add(glowMesh);
  out.mapRects.push({ x0: X0, x1: X1, z0: -5.6, z1: -1.8, color: '#7d7b78' });
  out.mapRects.push({ ...BULVAR, color: '#d8cdb4', label: 'Бульвар' });
  out.mapRects.push({ ...POND, color: '#6f9fb8', label: 'Пруд' });
  out.mapRects.push({ x0: CART.x - 1.2, x1: CART.x + 2.1, z0: CART.z - 0.7, z1: CART.z + 0.7, color: '#4f9bd9', label: 'Мороженое' });

  // Moscow has no shrine: the ritual hooks are inert
  const shrine: City['shrine'] = { group: new THREE.Group(), play: () => undefined, busy: () => false, info: () => ({ meshes: 0, triangles: 0 }) };
  return {
    group,
    colliders: out.colliders,
    occluders: out.occluders,
    pickables: out.pickables,
    mapRects: out.mapRects,
    sky,
    sunDir,
    materials: { toon, glow: glowMat },
    built: out.built,
    shrine,
    setShopOpen(shopId, open) {
      let shutter = out.shutters.get(shopId);
      if (!shutter && !open) {
        const opening = out.openings.get(shopId);
        if (!opening) return;
        shutter = makeShutter(ctx, opening, { text: 'Закрыто' });
        group.add(shutter);
        out.shutters.set(shopId, shutter);
      }
      if (shutter) shutter.visible = !open;
    },
    update(dt, t, player) {
      sky.position.copy(player);
      sunSprite.position.copy(player).addScaledVector(sunDir, 330);
      for (const a of out.animators) a(dt, t, player);
    },
    // nothing here stands where the follow camera looks past it at the player (city.ts `Fade`)
    fades: [],
    setShadows(on) {
      if (solidMesh) solidMesh.castShadow = on;
    },
    dispose() {
      for (const d of out.disposables) d.dispose();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    },
  };
}
