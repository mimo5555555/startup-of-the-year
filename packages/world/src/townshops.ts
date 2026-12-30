// The three places every European town has beside its own shops (content: townshops.ts), so a street says at a glance what they are: a
// clothes shop (racks, shirts in every colour on the back wall, a mannequin, the fitting room's curtain), a post office (scales, parcels,
// pigeonholes) with the town's letter box at the kerb, and an ice-cream cart. Each town gives its colours and its signs.
import type { BuildCtx } from './buildctx';
import { FRONT_Z, type ShopBox } from './layout';

/** the floor of a shop box */
const Y = 0.12;
/** the colours of the clothes on sale (content: TOWN_COLOURS) */
const CLOTHES = ['#4f86f7', '#d8433f', '#f4c340', '#2fb58b', '#f07f23', '#2b2b36', '#f5f5f5'];
const CARDBOARD = ['#c49a6c', '#b98a5a', '#d1ab7f'];

/** a shirt on the wall, seen from the front */
function shirt(ctx: BuildCtx, x: number, y: number, z: number, colour: string): void {
  ctx.solid.boxB(x, y, z, 0.42, 0.6, 0.06, colour, { jitter: 0 });
  for (const s of [-1, 1]) ctx.solid.boxB(x + s * 0.27, y + 0.36, z, 0.24, 0.2, 0.05, colour, { rz: s * -0.55, jitter: 0 });
}

/** a shop-window figure: trousers, a top, a head without a face */
function mannequin(ctx: BuildCtx, x: number, z: number, top: string, bottom: string, scarf?: string): void {
  const { solid } = ctx;
  solid.cyl(x, Y, z, 0.26, 0.28, 0.05, '#8d9298', { seg: 14 });
  solid.boxB(x, Y + 0.05, z, 0.32, 0.82, 0.2, bottom, { jitter: 0 });
  solid.boxB(x, Y + 0.87, z, 0.46, 0.62, 0.24, top, { jitter: 0 });
  for (const s of [-1, 1]) solid.boxB(x + s * 0.29, Y + 0.93, z, 0.12, 0.54, 0.16, top, { rz: s * 0.1, jitter: 0 });
  solid.cyl(x, Y + 1.49, z, 0.06, 0.07, 0.1, '#efe4d6', { seg: 8 });
  solid.sphere(x, Y + 1.72, z, 0.15, '#efe4d6', { sy: 1.25, ws: 10, hs: 8 });
  if (scarf) solid.torus(x, Y + 1.5, z, 0.13, 0.055, scarf, { rx: Math.PI / 2 });
}

/** The clothes shop behind its front: a short counter, a rack on each side, shirts on the back wall, the fitting room at the back right. */
export function clothesShop(ctx: BuildCtx, s: ShopBox, o: { counter: string; curtain: string; shelf: string; fittingPick: string }): void {
  const { solid, glow, pickAt } = ctx;
  const half = s.w / 2 - 0.35;
  const back = FRONT_Z - s.d + 0.55;
  solid.boxB(s.cx, Y, FRONT_Z - 2.3, 2.4, 0.95, 0.85, o.counter);
  solid.boxB(s.cx + 0.75, Y + 0.95, FRONT_Z - 2.35, 0.42, 0.28, 0.34, '#2b2b2b'); // the till
  for (const [i, c] of ['#4f86f7', '#f5f5f5'].entries()) solid.boxB(s.cx - 0.55, Y + 0.95 + i * 0.08, FRONT_Z - 2.3, 0.5, 0.08, 0.38, c, { jitter: 0 }); // folded jumpers
  // a rack on each side: coats on the left, everything on the right
  for (const side of [-1, 1]) {
    const x = s.cx + side * (half - 1.15);
    const z = FRONT_Z - 3.4;
    solid.cyl(x, Y + 1.6 - 1.05, z, 0.025, 0.025, 2.1, '#8d9298', { rz: Math.PI / 2, seg: 6 });
    for (const e of [-1, 1]) solid.cyl(x + e * 1.02, Y, z, 0.025, 0.025, 1.6, '#8d9298', { seg: 6 });
    for (let i = 0; i < 8; i++) {
      const c = side < 0 ? ['#8a5f3f', '#3a3f50', '#6b4a33', '#5a6b8c'][i % 4]! : CLOTHES[i % CLOTHES.length]!;
      const h = side < 0 ? 1.05 : 0.72;
      solid.boxB(x - 0.84 + i * 0.24, Y + 1.54 - h, z, 0.12, h, 0.5, c, { jitter: 0.02 });
    }
  }
  mannequin(ctx, s.cx - half + 0.55, FRONT_Z - 1.1, '#f5f5f5', '#35507a', '#d8433f');
  mannequin(ctx, s.cx + half - 0.55, FRONT_Z - 1.1, '#2fb58b', '#2f3a57');
  // the back wall: shirts in a row over a shelf of folded things
  const wall = s.cx - 1.1;
  for (let i = 0; i < 5; i++) shirt(ctx, wall - 2.0 + i * 1.0, Y + 1.55, back, CLOTHES[i]!);
  solid.boxB(wall, Y + 0.95, back, 5.0, 0.06, 0.5, o.shelf);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) solid.boxB(wall - 2.1 + i * 0.84, Y + 1.01 + k * 0.09, back, 0.5, 0.08, 0.36, CLOTHES[(i + k * 2) % CLOTHES.length]!, { jitter: 0 });
  // the fitting room: a rail, a curtain in folds, a mirror beside it
  const fx = s.cx + half - 0.95;
  const fz = back + 1.2;
  solid.boxB(fx, Y + 2.15, fz, 1.7, 0.07, 0.07, '#8d9298');
  for (let i = 0; i < 7; i++) solid.boxB(fx - 0.72 + i * 0.24, Y + 0.1, fz + (i % 2 ? 0.05 : 0), 0.24, 2.05, 0.07, o.curtain, { jitter: i % 2 ? 0.05 : 0 });
  glow.boxB(fx - 1.35, Y + 0.35, back + 0.02, 0.62, 1.75, 0.03, '#dcecf3');
  pickAt(o.fittingPick, fx, Y + 1.3, fz, 0.8);
}

/** The post office behind its front: a long counter with scales and a parcel on them, parcels on the shelves, pigeonholes for the letters. */
export function postOffice(ctx: BuildCtx, s: ShopBox, o: { counter: string; accent: string; shelf: string }): void {
  const { solid, glow } = ctx;
  const back = FRONT_Z - s.d + 0.6;
  const w = s.w - 3.0;
  solid.boxB(s.cx, Y, FRONT_Z - 2.3, w, 1.0, 0.95, o.counter);
  solid.boxB(s.cx, Y + 0.55, FRONT_Z - 1.81, w - 0.2, 0.18, 0.02, o.accent, { jitter: 0 });
  // the scales with a parcel on them, their lit display, a pile of forms
  solid.boxB(s.cx + 1.5, Y + 1.0, FRONT_Z - 2.3, 0.62, 0.08, 0.5, '#c9ced4');
  solid.boxB(s.cx + 1.5, Y + 1.08, FRONT_Z - 2.3, 0.46, 0.3, 0.36, CARDBOARD[0]!);
  solid.boxB(s.cx + 1.5, Y + 1.38, FRONT_Z - 2.3, 0.08, 0.012, 0.37, '#efe4c8', { jitter: 0 });
  glow.boxB(s.cx + 2.0, Y + 1.0, FRONT_Z - 2.15, 0.26, 0.2, 0.05, '#9be7a8');
  solid.boxB(s.cx - 1.6, Y + 1.0, FRONT_Z - 2.25, 0.32, 0.05, 0.44, '#ffffff', { jitter: 0 });
  // parcels on three shelves to the right, letters in pigeonholes to the left
  const px = s.cx + s.w / 4;
  for (let r = 0; r < 3; r++) {
    solid.boxB(px, Y + 0.45 + r * 0.8, back, s.w / 2 - 1.0, 0.06, 0.6, o.shelf);
    for (let i = 0; i < 4; i++) {
      const bw = 0.42 + ((i * 7 + r * 5) % 4) * 0.08;
      const bh = 0.24 + ((i * 3 + r) % 3) * 0.1;
      const x = px - (s.w / 2 - 1.8) / 2 + i * ((s.w / 2 - 1.8) / 3);
      solid.boxB(x, Y + 0.51 + r * 0.8, back, bw, bh, 0.42, CARDBOARD[(i + r) % 3]!);
      solid.boxB(x, Y + 0.51 + r * 0.8, back + 0.215, 0.07, bh, 0.01, '#efe4c8', { jitter: 0 });
    }
  }
  const lx = s.cx - s.w / 4;
  const pw = s.w / 2 - 1.2;
  solid.boxB(lx, Y + 0.45, back, pw, 2.0, 0.45, o.shelf);
  for (let r = 0; r < 5; r++)
    for (let i = 0; i < 6; i++) {
      const x = lx - pw / 2 + ((i + 0.5) * pw) / 6;
      solid.boxB(x, Y + 0.53 + r * 0.38, back + 0.2, pw / 6 - 0.07, 0.3, 0.07, '#3c3a36', { jitter: 0 });
      if ((i * 5 + r * 3) % 4 !== 0) glow.boxB(x, Y + 0.54 + r * 0.38, back + 0.245, pw / 6 - 0.16, 0.14 + ((i + r) % 3) * 0.04, 0.02, (i + r) % 5 === 0 ? o.accent : '#f7f3ea');
    }
}

/** The town's letter box at the kerb: a round pillar (Correos) or a box on its foot (PostNL, Deutsche Post, Почта России). */
export function letterBox(ctx: BuildCtx, pick: string, x: number, z: number, o: { shape: 'pillar' | 'box'; body: string; band: string }): void {
  const { solid, glow, collide, pickAt } = ctx;
  if (o.shape === 'pillar') {
    solid.cyl(x, 0, z, 0.32, 0.34, 0.14, '#3a3a3a', { seg: 16 });
    solid.cyl(x, 0.14, z, 0.29, 0.29, 1.12, o.body, { seg: 18, jitter: 0 });
    solid.sphere(x, 1.26, z, 0.29, o.body, { sy: 0.55, ws: 18, hs: 8, jitter: 0 });
    solid.cyl(x, 0.78, z, 0.3, 0.3, 0.12, o.band, { seg: 18, jitter: 0 });
    glow.boxB(x, 1.02, z - 0.28, 0.32, 0.05, 0.04, '#1a1a1a');
    glow.boxB(x, 1.02, z + 0.28, 0.32, 0.05, 0.04, '#1a1a1a');
  } else {
    solid.boxB(x, 0, z, 0.12, 0.62, 0.12, '#4a4a4a');
    solid.boxB(x, 0.62, z, 0.62, 0.74, 0.42, o.body, { jitter: 0 });
    solid.boxB(x, 1.36, z, 0.68, 0.06, 0.48, o.band, { jitter: 0 });
    solid.boxB(x, 0.8, z + 0.215, 0.42, 0.14, 0.01, o.band, { jitter: 0 });
    glow.boxB(x, 1.16, z + 0.215, 0.44, 0.05, 0.02, '#1a1a1a');
  }
  collide(x, z, 0.7, 0.7);
  pickAt(pick, x, 1.0, z, 0.6);
}

/**
 * An ice-cream cart under its striped canopy, its counter towards `face` (−1 north, 1 south): four steel lids, a stack of cones, and a
 * giant cone beside it that is seen from the other end of the square. Its keeper stands on the other side.
 */
export function iceCreamCart(ctx: BuildCtx, x: number, z: number, face: 1 | -1, o: { body: string; trim: string; stripes: [string, string]; sign: string; pick: string; fg?: string }): void {
  const { solid, signPlane, collide } = ctx;
  solid.boxB(x, 0.34, z, 2.0, 0.76, 0.95, o.body, { jitter: 0 });
  solid.boxB(x, 1.1, z, 2.12, 0.06, 1.06, o.trim, { jitter: 0 });
  for (const s of [-1, 1]) {
    // wheels on both sides, and the feet that hold it level
    for (const side of [-1, 1]) {
      solid.cyl(x + s * 0.62, 0.32 - 0.03, z + side * 0.5, 0.32, 0.32, 0.06, '#3a3a3a', { rx: Math.PI / 2, seg: 16 });
      solid.cyl(x + s * 0.62, 0.32 - 0.04, z + side * 0.5, 0.1, 0.1, 0.08, o.trim, { rx: Math.PI / 2, seg: 10 });
    }
    for (const side of [-1, 1]) solid.cyl(x + s * 1.0, 1.16, z + side * 0.48, 0.025, 0.025, 1.12, '#d7dce0', { seg: 6 });
  }
  for (let i = 0; i < 4; i++) {
    solid.cyl(x - 0.66 + i * 0.36, 1.16, z, 0.15, 0.15, 0.07, '#d7dce0', { seg: 14 });
    solid.sphere(x - 0.66 + i * 0.36, 1.26, z, 0.035, '#8d9298', { ws: 6, hs: 5 });
  }
  for (let i = 0; i < 3; i++) solid.cone(x + 0.82, 1.16 + i * 0.09, z, 0.08, 0.26, '#d9a35a', { seg: 8 });
  // the canopy, in stripes, with a scalloped edge
  for (let i = 0; i < 7; i++) {
    const c = o.stripes[i % 2]!;
    const sx = x - 0.96 + i * 0.32;
    solid.boxB(sx, 2.28, z, 0.32, 0.07, 1.4, c, { jitter: 0 });
    for (const side of [-1, 1]) solid.boxB(sx, 2.12, z + side * 0.69, 0.32, 0.18, 0.03, c, { jitter: 0 });
  }
  signPlane(o.sign, { bg: o.trim, fg: o.fg ?? '#ffffff', round: 10 }, { x, y: 0.72, z: z + face * 0.49, w: 1.5, h: 0.44, ry: face < 0 ? Math.PI : 0, pickId: o.pick });
  // the giant cone
  const gx = x + 1.65;
  solid.cyl(gx, 0, z, 0.28, 0.32, 0.12, '#5a5a5a', { seg: 14 });
  solid.cone(gx, 0.1, z, 0.34, 1.05, '#d9a35a', { rx: Math.PI, seg: 14 });
  solid.sphere(gx, 1.26, z, 0.36, '#ff9fb6', { ws: 14, hs: 10, jitter: 0 });
  solid.sphere(gx, 1.66, z, 0.3, '#fff4d6', { ws: 14, hs: 10, jitter: 0 });
  solid.sphere(gx, 1.98, z, 0.23, '#8a5a3c', { ws: 12, hs: 8, jitter: 0 });
  collide(x, z, 2.2, 1.1);
  collide(gx, z, 0.7, 0.7);
}
