// Route planning for walks the player did not steer: "take me there" (the goal card, the map list, a phone message), a tap on the
// ground and a tap on someone. Steering straight at the target got stuck on the first thing in the way: from the school, the walk to
// Yuki's café ran into the planter in front of it and stopped there. The route is an A* search on a grid over the walkable area
// (every collider grown by the player's radius), shortened to the fewest straight legs that stay clear.
import type { Rect } from './layout';
import type { Vec2 } from './collision';

export interface RouteOptions {
  /** grid cell in metres */
  cell?: number;
  /** how far around the start and the end the first search looks; the whole bounds when there is no way inside that */
  window?: number;
  /** extra room kept from colliders, on top of the radius, so a leg does not graze a corner */
  margin?: number;
}

const SQRT2 = Math.SQRT2;

/** Distance from (x, z) to a rect (0 inside it). */
function distToRect(x: number, z: number, r: Rect): number {
  const dx = x < r.x0 ? r.x0 - x : x > r.x1 ? x - r.x1 : 0;
  const dz = z < r.z0 ? r.z0 - z : z > r.z1 ? z - r.z1 : 0;
  return Math.hypot(dx, dz);
}

const inBounds = (x: number, z: number, b: Rect) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

/** Whether a circle of `radius` at (x, z) is inside the bounds and clear of every rect. */
export function clearAt(x: number, z: number, radius: number, rects: readonly Rect[], bounds: Rect): boolean {
  if (!inBounds(x, z, bounds)) return false;
  for (const r of rects) if (distToRect(x, z, r) < radius) return false;
  return true;
}

/** Whether a circle of `radius` swept from a to b stays clear (checked every 5 cm). */
export function clearSegment(a: Vec2, b: Vec2, radius: number, rects: readonly Rect[], bounds: Rect): boolean {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.ceil(len / 0.05));
  // only the rects near the segment can touch it
  const near = rects.filter(
    (r) => r.x1 > Math.min(a.x, b.x) - radius && r.x0 < Math.max(a.x, b.x) + radius && r.z1 > Math.min(a.z, b.z) - radius && r.z0 < Math.max(a.z, b.z) + radius,
  );
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!clearAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, radius, near, bounds)) return false;
  }
  return true;
}

/** A min-heap of grid indices keyed by a float priority. */
class Heap {
  private idx: Int32Array;
  private pri: Float64Array;
  size = 0;
  constructor(cap: number) {
    this.idx = new Int32Array(cap);
    this.pri = new Float64Array(cap);
  }
  push(i: number, p: number) {
    if (this.size === this.idx.length) {
      const idx = new Int32Array(this.size * 2);
      idx.set(this.idx);
      const pri = new Float64Array(this.size * 2);
      pri.set(this.pri);
      this.idx = idx;
      this.pri = pri;
    }
    let k = this.size++;
    while (k > 0) {
      const up = (k - 1) >> 1;
      if (this.pri[up] <= p) break;
      this.idx[k] = this.idx[up];
      this.pri[k] = this.pri[up];
      k = up;
    }
    this.idx[k] = i;
    this.pri[k] = p;
  }
  pop(): number {
    const top = this.idx[0];
    const last = --this.size;
    const i = this.idx[last];
    const p = this.pri[last];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= last) break;
      if (c + 1 < last && this.pri[c + 1] < this.pri[c]) c++;
      if (this.pri[c] >= p) break;
      this.idx[k] = this.idx[c];
      this.pri[k] = this.pri[c];
      k = c;
    }
    this.idx[k] = i;
    this.pri[k] = p;
    return top;
  }
}

interface Grid {
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  cell: number;
  blocked: Uint8Array;
}

function makeGrid(area: Rect, cell: number, keep: number, rects: readonly Rect[], bounds: Rect): Grid {
  const nx = Math.max(1, Math.floor((area.x1 - area.x0) / cell) + 1);
  const nz = Math.max(1, Math.floor((area.z1 - area.z0) / cell) + 1);
  const blocked = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) if (!inBounds(area.x0 + i * cell, area.z0 + j * cell, bounds)) blocked[j * nx + i] = 1;
  for (const r of rects) {
    const i0 = Math.max(0, Math.ceil((r.x0 - keep - area.x0) / cell));
    const i1 = Math.min(nx - 1, Math.floor((r.x1 + keep - area.x0) / cell));
    const j0 = Math.max(0, Math.ceil((r.z0 - keep - area.z0) / cell));
    const j1 = Math.min(nz - 1, Math.floor((r.z1 + keep - area.z0) / cell));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) if (distToRect(area.x0 + i * cell, area.z0 + j * cell, r) < keep) blocked[j * nx + i] = 1;
  }
  return { x0: area.x0, z0: area.z0, nx, nz, cell, blocked };
}

/** The free cell nearest to (x, z) within `reach` metres, or -1. */
function nearestFree(g: Grid, x: number, z: number, reach: number): number {
  const ci = Math.round((x - g.x0) / g.cell);
  const cj = Math.round((z - g.z0) / g.cell);
  const rings = Math.ceil(reach / g.cell);
  let best = -1;
  let bestD = Infinity;
  for (let ring = 0; ring <= rings; ring++) {
    // a ring's cells are at least (ring - 1) cells away: once one is found, one more ring can still hold a nearer one
    if (best >= 0 && (ring - 1) * g.cell > bestD) break;
    for (let j = cj - ring; j <= cj + ring; j++)
      for (let i = ci - ring; i <= ci + ring; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue;
        if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue;
        const k = j * g.nx + i;
        if (g.blocked[k]) continue;
        const d = Math.hypot(g.x0 + i * g.cell - x, g.z0 + j * g.cell - z);
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
  }
  return best;
}

const clampCell = (g: Grid, x: number, z: number) => {
  const i = Math.min(g.nx - 1, Math.max(0, Math.round((x - g.x0) / g.cell)));
  const j = Math.min(g.nz - 1, Math.max(0, Math.round((z - g.z0) / g.cell)));
  return j * g.nx + i;
};

/** A* from cell `s` towards cell `t`; when `t` cannot be reached, the reached cell nearest to (tx, tz). Returns the cells, s first. */
function search(g: Grid, s: number, t: number, tx: number, tz: number): { cells: number[]; reached: boolean } {
  const n = g.nx * g.nz;
  const cost = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const ti = t % g.nx;
  const tj = (t - ti) / g.nx;
  const h = (k: number) => {
    const dx = Math.abs((k % g.nx) - ti);
    const dz = Math.abs(Math.floor(k / g.nx) - tj);
    return dx + dz + (SQRT2 - 2) * Math.min(dx, dz);
  };
  const heap = new Heap(1024);
  cost[s] = 0;
  heap.push(s, h(s));
  let nearest = s;
  let nearestD = Infinity;
  while (heap.size) {
    const k = heap.pop();
    if (closed[k]) continue;
    closed[k] = 1;
    if (k === t) {
      nearest = k;
      break;
    }
    const i = k % g.nx;
    const j = (k - i) / g.nx;
    const d = Math.hypot(g.x0 + i * g.cell - tx, g.z0 + j * g.cell - tz);
    if (d < nearestD) {
      nearestD = d;
      nearest = k;
    }
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= g.nx || nj >= g.nz) continue;
        const nk = nj * g.nx + ni;
        if (g.blocked[nk] || closed[nk]) continue;
        // a diagonal step never cuts a blocked corner
        if (di && dj && (g.blocked[j * g.nx + ni] || g.blocked[nj * g.nx + i])) continue;
        const c = cost[k] + (di && dj ? SQRT2 : 1);
        if (c < cost[nk]) {
          cost[nk] = c;
          from[nk] = k;
          heap.push(nk, c + h(nk));
        }
      }
  }
  const cells: number[] = [];
  for (let k = nearest; k >= 0; k = from[k]) cells.push(k);
  cells.reverse();
  return { cells, reached: nearest === t };
}

/**
 * The legs of a walk from `from` to `to`: the turning points and the end, `from` left out. When `to` is inside something (a counter, a
 * stall) or cannot be reached, the walk ends at the clear spot nearest to it that can. Null when not even the start has clear ground
 * around it.
 */
export function planRoute(from: Vec2, to: Vec2, radius: number, rects: readonly Rect[], bounds: Rect, opts: RouteOptions = {}): Vec2[] | null {
  const cell = opts.cell ?? 0.25;
  const margin = opts.margin ?? 0.08;
  const keep = radius + margin;
  const goalClear = clearAt(to.x, to.z, radius, rects, bounds);
  // nothing in the way: one straight leg (the common case, and the old behaviour)
  if (goalClear && clearSegment(from, to, radius, rects, bounds)) return [{ x: to.x, z: to.z }];
  const pad = opts.window ?? 14;
  const windows: Rect[] = [
    {
      x0: Math.max(bounds.x0, Math.min(from.x, to.x) - pad),
      x1: Math.min(bounds.x1, Math.max(from.x, to.x) + pad),
      z0: Math.max(bounds.z0, Math.min(from.z, to.z) - pad),
      z1: Math.min(bounds.z1, Math.max(from.z, to.z) + pad),
    },
    bounds,
  ];
  let best: { pts: Vec2[]; reached: boolean; miss: number } | null = null;
  for (const area of windows) {
    const g = makeGrid(area, cell, keep, rects, bounds);
    const s = nearestFree(g, from.x, from.z, 3);
    const t = nearestFree(g, to.x, to.z, 8);
    if (s < 0) continue;
    // no clear ground near the end: head for the grid cell under it anyway, and stop at the nearest cell that can be reached
    const under = clampCell(g, to.x, to.z);
    const { cells, reached } = search(g, s, t < 0 ? under : t, to.x, to.z);
    const at = (k: number): Vec2 => ({ x: g.x0 + (k % g.nx) * cell, z: g.z0 + Math.floor(k / g.nx) * cell });
    const pts = cells.map(at);
    const end = pts[pts.length - 1];
    if (reached && t >= 0 && goalClear) pts[pts.length - 1] = { x: to.x, z: to.z };
    const miss = Math.hypot(end.x - to.x, end.z - to.z);
    if (!best || miss < best.miss - 0.01) best = { pts, reached: reached && t >= 0, miss };
    if (best.reached) break;
  }
  if (!best) return null;
  // the fewest straight legs: from each corner, the furthest point of the grid path (up to 30 m on) that can be walked to in a straight
  // line, keeping half the margin from everything
  const pts = best.pts;
  const legs: Vec2[] = [];
  const room = radius + margin / 2;
  const ahead = Math.ceil(30 / cell);
  let anchor: Vec2 = { x: from.x, z: from.z };
  let k = 0;
  while (k < pts.length - 1) {
    let far = k;
    for (let m = Math.min(pts.length - 1, k + ahead); m > k; m--) {
      if (clearSegment(anchor, pts[m], room, rects, bounds)) {
        far = m;
        break;
      }
    }
    // no straight line from here (the start is pressed against something): take the next grid point
    if (far === k) far = k + 1;
    legs.push(pts[far]);
    anchor = pts[far];
    k = far;
  }
  if (!legs.length) legs.push(pts[pts.length - 1]);
  return legs;
}
