import type { Occluder, Rect } from './layout';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 extends Vec2 {
  y: number;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function clampToBounds(p: Vec2, bounds: Rect) {
  p.x = clamp(p.x, bounds.x0, bounds.x1);
  p.z = clamp(p.z, bounds.z0, bounds.z1);
}

/** Push a circle out of axis-aligned boxes (sliding along their faces) and keep it inside the world bounds. */
export function resolveCircle(p: Vec2, radius: number, rects: readonly Rect[], bounds: Rect) {
  clampToBounds(p, bounds);
  for (const r of rects) {
    const cx = clamp(p.x, r.x0, r.x1);
    const cz = clamp(p.z, r.z0, r.z1);
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      p.x = cx + (dx / d) * radius;
      p.z = cz + (dz / d) * radius;
    } else {
      // the centre is inside the box: leave by the nearest side
      const left = p.x - r.x0;
      const right = r.x1 - p.x;
      const top = p.z - r.z0;
      const bottom = r.z1 - p.z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) p.x = r.x0 - radius;
      else if (m === right) p.x = r.x1 + radius;
      else if (m === top) p.z = r.z0 - radius;
      else p.z = r.z1 + radius;
    }
  }
  clampToBounds(p, bounds);
}

/**
 * How far a camera can travel from `origin` along `dir` before it would end up inside something.
 * Occluders have a height range, so a low hedge only blocks a low camera. Never returns less than `minD` (or the
 * occluder's own `minD`).
 */
export function clipDistance(origin: Vec3, dir: Vec3, maxD: number, occluders: readonly Occluder[], pad = 0.35, minD = 2.8): number {
  let best = maxD;
  for (const r of occluders) {
    const x0 = r.x0 - pad;
    const x1 = r.x1 + pad;
    const z0 = r.z0 - pad;
    const z1 = r.z1 + pad;
    let tmin = 0;
    let tmax = best;
    const slab = (o: number, d: number, lo: number, hi: number) => {
      if (Math.abs(d) < 1e-6) return o >= lo && o <= hi;
      let t1 = (lo - o) / d;
      let t2 = (hi - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      return tmin <= tmax;
    };
    if (slab(origin.x, dir.x, x0, x1) && slab(origin.z, dir.z, z0, z1) && tmin > 0.01) {
      const yAt = origin.y + dir.y * tmin;
      if (yAt > (r.y0 ?? 0) - 0.4 && yAt < (r.y1 ?? 9) + 0.4) best = Math.min(best, Math.max(r.minD ?? minD, tmin - 0.3));
    }
  }
  return best;
}

/** Which way the last nudge round an obstacle went (-1, 1, or 0 for none yet): kept between frames so the choice does not flip. */
export interface SlideState {
  side: number;
}

/** How far to either side `moveCircle` looks for the way past something it ran into head-on, in metres. */
export const NUDGE_REACH = 0.75;

/**
 * Moves a circle by (dx, dz) through boxes in sub-steps of at most `maxStep` (so a fast frame cannot jump through a thin box),
 * sliding along their faces. With a `slide` state, a step stopped nearly head-on by the end of something (a stool, the corner of a
 * planter or a wall) is turned towards the way past it when that way is within `NUDGE_REACH` to one side: the player slips round the
 * corner instead of stopping dead against it. Head-on into a long wall, into a corner or against the world's edge it stops as before.
 */
export function moveCircle(p: Vec2, dx: number, dz: number, radius: number, rects: readonly Rect[], bounds: Rect, maxStep: number, slide?: SlideState) {
  const len = Math.hypot(dx, dz);
  if (len < 1e-9) {
    resolveCircle(p, radius, rects, bounds);
    return;
  }
  const steps = Math.max(1, Math.ceil(len / maxStep));
  const h = len / steps;
  const ux = dx / len;
  const uz = dz / len;
  for (let i = 0; i < steps; i++) {
    const x0 = p.x;
    const z0 = p.z;
    const wasClear = circleClear(p, radius - 1e-3, rects, bounds);
    p.x += ux * h;
    p.z += uz * h;
    settle(p, radius, rects, bounds);
    // a gap narrower than the player (a chair and a cabinet 0.75 m apart): the pushes out of each side only trade places, so the step
    // is not taken rather than ending half inside the furniture
    if (wasClear && !circleClear(p, radius - 1e-3, rects, bounds)) {
      p.x = x0;
      p.z = z0;
    }
    if (!slide) continue;
    const gain = (p.x - x0) * ux + (p.z - z0) * uz;
    if (gain >= 0.35 * h) continue; // moving, or sliding along a face at a shallow angle
    const side = wayPast({ x: x0, z: z0 }, ux, uz, radius, rects, bounds, slide.side);
    if (!side) continue;
    // the step turned 60 degrees towards the way past: it slides along the face, still pressing in, until the corner is behind it
    const lx = -uz * side;
    const lz = ux * side;
    const q = { x: x0 + (ux * 0.5 + lx * 0.866) * h, z: z0 + (uz * 0.5 + lz * 0.866) * h };
    settle(q, radius, rects, bounds);
    // never into a squeeze the straight step stayed out of (furniture against a room's wall)
    if (!circleClear(q, radius - 1e-3, rects, bounds)) continue;
    slide.side = side;
    p.x = q.x;
    p.z = q.z;
  }
}

/** resolveCircle until nothing moves it (a push out of one box can put the circle into the next one), at most three passes */
function settle(p: Vec2, radius: number, rects: readonly Rect[], bounds: Rect) {
  for (let k = 0; k < 3; k++) {
    const x = p.x;
    const z = p.z;
    resolveCircle(p, radius, rects, bounds);
    if (Math.abs(p.x - x) + Math.abs(p.z - z) < 1e-9) return;
  }
}

/** The side (-1 or 1, `prefer` first when both are as near) on which a circle blocked going along u could go on within reach, or 0. */
function wayPast(at: Vec2, ux: number, uz: number, radius: number, rects: readonly Rect[], bounds: Rect, prefer: number): number {
  const r = radius - 0.01; // the circle rests exactly at `radius` from what it touches
  const near = rects.filter((q) => q.x1 > at.x - NUDGE_REACH - 1.2 && q.x0 < at.x + NUDGE_REACH + 1.2 && q.z1 > at.z - NUDGE_REACH - 1.2 && q.z0 < at.z + NUDGE_REACH + 1.2);
  const sides = prefer < 0 ? [-1, 1] : [1, -1];
  for (let d = 0.15; d <= NUDGE_REACH + 1e-9; d += 0.15) {
    for (const s of sides) {
      const q = { x: at.x - uz * s * d, z: at.z + ux * s * d };
      const ahead = { x: q.x + ux * 0.35, z: q.z + uz * 0.35 };
      if (circleClear(ahead, r, near, bounds) && sweepClear(at, q, r, near, bounds) && sweepClear(q, ahead, r, near, bounds)) return s;
    }
  }
  return 0;
}

function circleClear(p: Vec2, radius: number, rects: readonly Rect[], bounds: Rect): boolean {
  if (p.x < bounds.x0 || p.x > bounds.x1 || p.z < bounds.z0 || p.z > bounds.z1) return false;
  for (const r of rects) {
    const dx = p.x < r.x0 ? r.x0 - p.x : p.x > r.x1 ? p.x - r.x1 : 0;
    const dz = p.z < r.z0 ? r.z0 - p.z : p.z > r.z1 ? p.z - r.z1 : 0;
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  return true;
}

function sweepClear(a: Vec2, b: Vec2, radius: number, rects: readonly Rect[], bounds: Rect): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (!circleClear({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, radius, rects, bounds)) return false;
  }
  return true;
}
