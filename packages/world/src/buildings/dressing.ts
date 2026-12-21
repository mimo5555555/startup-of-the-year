// Street dressing for a shop front: a striped awning, a door with its step and mat, a display window with something in it, a
// standing sign and a few props on the pavement, so that no two fronts read the same (the plain south fronts were one lit pane
// under a sign). Merged into the city's batches; nothing here draws from the city's shared random stream or its colour jitter.
import type { BuildCtx } from '../buildctx';

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('')}`;
};

export interface AwningStyle {
  /** the two stripe colours */
  a: string;
  b: string;
  /** stripes across the width (default about one per 0.6 m) */
  stripes?: number;
  /** a scalloped edge hanging under the front, else a straight band */
  scallop?: boolean;
  /** how far it reaches out over the pavement, and how far its edge drops below where it hangs */
  depth?: number;
  drop?: number;
}

/**
 * An awning across `w` metres centred on `cx`, hung at height `y` on the wall plane `z`, sloping out towards the street, which
 * lies `dir` of the wall (+1: the street is towards +z, as for the north shops; -1: towards -z, as for the south fronts).
 * Returns the height of its lowest edge.
 */
export function awning(ctx: BuildCtx, cx: number, w: number, y: number, z: number, dir: 1 | -1, s: AwningStyle): number {
  const depth = s.depth ?? 1.15;
  const drop = s.drop ?? 0.45;
  const n = s.stripes ?? Math.max(4, Math.round(w / 0.6));
  const sw = w / n;
  const len = Math.hypot(depth, drop);
  const slope = Math.atan2(drop, depth);
  const zEdge = z + dir * depth;
  const yEdge = y - drop;
  for (let i = 0; i < n; i++) {
    const x = cx - w / 2 + sw * (i + 0.5);
    const col = i % 2 ? s.b : s.a;
    // the canvas, sloping down from the wall to the edge
    ctx.solid.box(x, y - drop / 2, z + (dir * depth) / 2, sw + 0.002, 0.045, len, col, { rx: dir * slope });
    // the valance hanging from the edge
    ctx.solid.box(x, yEdge - 0.1, zEdge, sw + 0.002, 0.2, 0.03, col);
    if (s.scallop) ctx.solid.sphere(x, yEdge - 0.2, zEdge, sw * 0.5, col, { sy: 0.42, sz: 0.06, ws: 10, hs: 6 });
  }
  // the rail it hangs from, and two arms out to the edge
  ctx.solid.box(cx, y + 0.03, z + dir * 0.04, w + 0.1, 0.07, 0.07, '#3d3a44');
  for (const sx of [-1, 1]) ctx.solid.box(cx + sx * (w / 2 - 0.05), y - drop / 2 - 0.05, z + (dir * depth) / 2, 0.04, 0.04, len, '#3d3a44', { rx: dir * slope });
  return yEdge - (s.scallop ? 0.26 : 0.2);
}

export interface DoorStyle {
  frame: string;
  /** a glass door (lit from inside), else a solid panel in this colour */
  glass?: boolean;
  panel?: string;
  /** a pair of sliding doors (the drugstore's), else one */
  double?: boolean;
  mat?: string;
}

/** A door at `x` on the wall plane `z`, opening onto the street that lies `dir` of it: frame, door, handle, step and mat. */
export function door(ctx: BuildCtx, x: number, z: number, dir: 1 | -1, s: DoorStyle) {
  const w = s.double ? 1.9 : 1.05;
  const h = 2.25;
  const out = (k: number) => z + dir * k;
  ctx.solid.boxB(x, 0, out(0.05), w + 0.22, h + 0.14, 0.1, s.frame);
  if (s.glass) {
    ctx.glow.boxB(x, 0.06, out(0.11), w - 0.08, h - 0.08, 0.02, '#cfe6ef');
    // the sash bars of each leaf, and a push bar
    const leaves = s.double ? 2 : 1;
    for (let i = 0; i < leaves; i++) {
      const lx = x - w / 2 + (w / leaves) * (i + 0.5);
      ctx.solid.boxB(lx, 0.04, out(0.125), 0.05, h - 0.06, 0.02, s.frame);
      ctx.solid.box(lx, 1.05, out(0.14), w / leaves - 0.25, 0.05, 0.03, '#c7ccd4');
    }
  } else {
    ctx.solid.boxB(x, 0.04, out(0.11), w - 0.1, h - 0.1, 0.03, s.panel ?? shade(s.frame, 1.3));
    for (const y of [0.55, 1.45]) ctx.solid.boxB(x, y, out(0.13), w - 0.36, 0.6, 0.02, shade(s.panel ?? s.frame, 0.85));
    ctx.solid.sphere(x + w / 2 - 0.16, 1.05, out(0.16), 0.045, '#e2c26a', { ws: 8, hs: 6 });
  }
  // a step and a mat in front
  ctx.solid.boxB(x, 0, out(0.32), w + 0.4, 0.06, 0.45, '#9b948a');
  ctx.solid.boxB(x, 0.06, out(0.36), w * 0.8, 0.012, 0.34, s.mat ?? '#5b5f6e');
}

/**
 * A display window at `x` (width `w`) on the wall plane `z`: a frame, the lit glass and mullions. `fill` puts things in it: its
 * `at(k)` is the z to stand them at, just in front of the glass, `k` metres further out towards the street.
 */
export function displayWindow(ctx: BuildCtx, x: number, w: number, z: number, dir: 1 | -1, frame: string, fill?: (at: (k?: number) => number) => void) {
  const out = (k: number) => z + dir * k;
  ctx.solid.boxB(x, 0.38, out(0.04), w + 0.16, 2.1, 0.08, frame);
  ctx.glow.boxB(x, 0.46, out(0.085), w - 0.06, 1.94, 0.012, '#f6ecd2');
  // the sill, and a mullion every metre or so
  ctx.solid.boxB(x, 0.3, out(0.16), w + 0.3, 0.1, 0.22, shade(frame, 0.85));
  const panes = Math.max(1, Math.round(w / 1.1));
  for (let i = 1; i < panes; i++) ctx.solid.boxB(x - w / 2 + (w / panes) * i, 0.46, out(0.105), 0.05, 1.94, 0.025, frame);
  // what stands in the window sits just in front of the glass (the building is solid behind it)
  fill?.((k = 0) => out(0.15 + k));
}

/** A folding standing sign (an A-board) with a painted face that reads `text`, its back to the wall `z` and its face to the street. */
export function aBoard(ctx: BuildCtx, x: number, z: number, dir: 1 | -1, face: { text: string; sub?: string; bg: string; fg: string; border?: string }) {
  const zc = z + dir * 0.62;
  const wood = '#8a5a3a';
  // two leaves leaning together at the top
  for (const k of [-1, 1]) ctx.solid.box(x, 0.48, zc + k * 0.1, 0.62, 0.92, 0.03, wood, { rx: -k * 0.2 });
  // the painted face on the street-side leaf, leaning with it
  ctx.solid.box(x, 0.48, zc + dir * 0.12, 0.54, 0.8, 0.01, face.bg, { rx: -dir * 0.2 });
  const sign = ctx.signPlane(face.text, { bg: face.bg, fg: face.fg, ...(face.sub ? { sub: face.sub, subColor: face.fg } : {}), border: face.border ?? wood, round: 10 }, { x, y: 0.49, z: zc + dir * 0.135, w: 0.5, h: 0.74, texW: 256, ry: dir < 0 ? Math.PI : 0 });
  sign.rotation.x = -dir * 0.2;
  ctx.collide(x, zc, 0.7, 0.5);
}

/** A potted plant: a pot and a round bush (`size` 1 is knee-high). */
export function pottedPlant(ctx: BuildCtx, x: number, z: number, pot: string, leaf: string, size = 1) {
  ctx.solid.cyl(x, 0, z, 0.24 * size, 0.18 * size, 0.42 * size, pot, { seg: 10 });
  ctx.solid.sphere(x, 0.62 * size, z, 0.34 * size, leaf, { sy: 0.85, ws: 10, hs: 8 });
  ctx.solid.sphere(x + 0.14 * size, 0.78 * size, z - 0.05 * size, 0.2 * size, shade(leaf, 1.12), { ws: 8, hs: 6 });
  ctx.collide(x, z, 0.55 * size, 0.55 * size);
}
