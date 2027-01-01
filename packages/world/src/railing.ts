import * as THREE from 'three';
import type { Batch } from './batch';

/** a thin bar: three sides and no ends (they are hidden), a third of a box's points; at 3 cm nobody can tell */
const BAR = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true);

/**
 * A balcony's iron railing: a handrail, a foot rail and thin bars, so the window behind it shows (a plain box looked like a black crate).
 * It stands on the slab at height `y`, `d` in front of the wall at `zWall`, and returns to the wall on both sides; the front faces `face`.
 */
export function railing(solid: Batch, x: number, y: number, zWall: number, face: 1 | -1, o: { w: number; d: number; h: number; colour: string; gap?: number }): void {
  const { w, d, h, colour } = o;
  const zFront = zWall + face * d;
  const bars = Math.max(2, Math.round(w / (o.gap ?? 0.2)));
  const upright = (bx: number, bz: number) => solid.raw(BAR, bx, y + (h - 0.03) / 2, bz, 0.019, h - 0.03, 0.019, colour);
  solid.boxB(x, y + h - 0.05, zFront, w + 0.04, 0.05, 0.05, colour);
  solid.raw(BAR, x, y + 0.08, zFront, 0.019, w, 0.019, colour, { rz: Math.PI / 2 });
  for (let i = 0; i <= bars; i++) upright(x - w / 2 + (w * i) / bars, zFront);
  for (const s of [-1, 1]) {
    solid.raw(BAR, x + (s * w) / 2, y + h - 0.025, zWall + (face * d) / 2, 0.028, d, 0.028, colour, { rx: Math.PI / 2 });
    upright(x + (s * w) / 2, zWall + (face * d) / 2);
  }
}
