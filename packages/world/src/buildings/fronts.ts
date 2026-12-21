// The two plain south fronts, the drugstore (薬局) and the bookshop (本屋), were one lit pane under a sign. Each now has its own
// awning, entrance, display window and things on the pavement, in its own colours. The fronts face the street towards -z.
import type { BuildCtx } from '../buildctx';
import { aBoard, awning, displayWindow, door, pottedPlant } from './dressing';
import type { FrontInfo, SouthFrontId } from './index';

/** the street is towards -z of the south fronts */
const DIR = -1 as const;

/** 薬局: green and white stripes, automatic glass doors, shelves of colourful boxes, a sale board and a rack of goods outside. */
function dressYakkyoku(ctx: BuildCtx, f: FrontInfo) {
  const { cx, w, zf } = f;
  const green = f.style.trim;
  const R = ctx.rng('front:yakkyoku');
  const goods = ['#ff6b6b', '#ffd166', '#4cc9f0', '#f78fb3', '#06d6a0', '#b8a1ff', '#ff9f68', '#ffffff'];
  awning(ctx, cx, w - 0.3, 3.12, zf, DIR, { a: green, b: '#f1efe6', depth: 1.05, drop: 0.38 });
  // the shop window on the left, its shelves of boxes, bottles and tubes
  const winX = cx - 1.45;
  const winW = 4.3;
  displayWindow(ctx, winX, winW, zf, DIR, '#9aa3ad', (at) => {
    for (const y of [0.62, 1.12, 1.62]) {
      ctx.solid.boxB(winX, y - 0.04, at(), winW - 0.3, 0.04, 0.12, '#e7ebef');
      for (let x = winX - winW / 2 + 0.3; x < winX + winW / 2 - 0.25; x += 0.2 + R() * 0.1) {
        const h = 0.16 + R() * 0.2;
        ctx.solid.boxB(x, y, at(), 0.13, h, 0.08, goods[Math.floor(R() * goods.length)]);
      }
    }
  });
  // two automatic sliding doors on the right
  door(ctx, cx + 2.2, zf, DIR, { frame: '#9aa3ad', glass: true, double: true, mat: '#2e7d52' });
  // the green cross that hangs out over the pavement, lit
  const sx = cx - w / 2 + 0.45;
  ctx.solid.box(sx, 4.25, zf - 0.08, 0.12, 0.12, 0.16, '#5b5f6e');
  ctx.glow.box(sx, 4.25, zf - 0.55, 0.1, 0.86, 0.86, '#ffffff');
  for (const k of [-1, 1]) {
    ctx.glow.box(sx + k * 0.056, 4.25, zf - 0.55, 0.012, 0.6, 0.18, green);
    ctx.glow.box(sx + k * 0.056, 4.25, zf - 0.55, 0.012, 0.18, 0.6, green);
  }
  // a wire rack of goods out front, and the sale board
  const rx = cx - 2.55;
  const rz = zf - 0.55;
  ctx.solid.boxB(rx, 0, rz, 1.3, 0.08, 0.46, '#b9c0cb');
  for (const y of [0.35, 0.72]) {
    ctx.solid.boxB(rx, y, rz, 1.3, 0.03, 0.46, '#b9c0cb');
    for (let i = 0; i < 6; i++) ctx.solid.boxB(rx - 0.55 + i * 0.22, y + 0.03, rz + (R() - 0.5) * 0.12, 0.17, 0.12 + R() * 0.1, 0.17, goods[Math.floor(R() * goods.length)]);
  }
  for (const k of [-1, 1]) ctx.solid.boxB(rx + k * 0.63, 0, rz, 0.04, 1.0, 0.46, '#8f98a3');
  ctx.collide(rx, rz, 1.4, 0.56);
  ctx.contact(rx, rz, 1.35, 0.5, 0, 0.85);
  aBoard(ctx, cx + 3.5, zf, DIR, { text: '特売', sub: 'tokubai', bg: '#ffd166', fg: '#c0392b', border: '#c0392b' });
  ctx.contact(cx + 3.5, zf - 0.62, 0.68, 0.5, 0, 0.8);
}

/** 本屋: a navy scalloped awning, a wooden door, books in the window, a magazine rack, a board of new titles and a plant. */
function dressHonya(ctx: BuildCtx, f: FrontInfo) {
  const { cx, w, zf } = f;
  const navy = f.style.trim;
  const R = ctx.rng('front:honya');
  const spines = ['#c0392b', '#2e9e5b', '#3f4a86', '#e9b949', '#7a4a9a', '#e8789e', '#2aa198', '#8a5a3a', '#f4f1e6'];
  awning(ctx, cx, w - 0.3, 3.12, zf, DIR, { a: navy, b: '#efe6cf', scallop: true, depth: 1.0, drop: 0.36 });
  const winX = cx - 1.05;
  const winW = 4.9;
  displayWindow(ctx, winX, winW, zf, DIR, '#6b4a3c', (at) => {
    // two shelves of spines, and a few books stood face-out on the sill
    for (const y of [0.98, 1.58]) {
      ctx.solid.boxB(winX, y - 0.04, at(), winW - 0.3, 0.04, 0.14, '#8a5a3a');
      for (let x = winX - winW / 2 + 0.25; x < winX + winW / 2 - 0.2; x += 0.07 + R() * 0.04) {
        ctx.solid.boxB(x, y, at(), 0.055, 0.3 + R() * 0.14, 0.12, spines[Math.floor(R() * spines.length)]);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = winX - 1.6 + i * 1.05;
      ctx.solid.box(x, 0.68, at(0.03), 0.42, 0.56, 0.03, spines[(i * 2 + 1) % spines.length], { rx: 0.12 });
      ctx.solid.box(x, 0.74, at(0.05), 0.28, 0.12, 0.01, '#f4f1e6', { rx: 0.12 });
    }
  });
  door(ctx, cx + 2.65, zf, DIR, { frame: '#6b4a3c', panel: '#8a5a3a', mat: '#3f4a86' });
  // a magazine rack on the pavement, east of the window's middle: the west end stays clear, where the player comes out of Aiko's
  // door (DOOR_RETURN['door:aiko'] at x 39.5)
  const mx = cx + 0.95;
  const mz = zf - 0.5;
  ctx.solid.boxB(mx, 0, mz, 0.9, 1.15, 0.36, '#5b5f6e');
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 3; i++) ctx.solid.box(mx - 0.28 + i * 0.28, 0.42 + r * 0.32, mz - 0.2, 0.24, 0.3, 0.02, spines[Math.floor(R() * spines.length)], { rx: 0.18 });
  }
  ctx.collide(mx, mz, 1.0, 0.5);
  ctx.contact(mx, mz, 0.95, 0.45, 0, 0.85);
  aBoard(ctx, cx - 1.75, zf, DIR, { text: '新刊', sub: 'shinkan', bg: '#2f4a3a', fg: '#f4f1e6', border: '#8a5a3a' });
  ctx.contact(cx - 1.75, zf - 0.62, 0.68, 0.5, 0, 0.8);
  pottedPlant(ctx, cx + 3.5, zf - 0.45, '#c9b79c', '#4f9a5c', 1.15);
  ctx.contact(cx + 3.5, zf - 0.45, 0.6, 0.6, 0, 0.8);
}

/** Fronts dressed here; the city leaves out its plain lit pane for them. */
export const FRONT_DRESSING: Partial<Record<SouthFrontId, (ctx: BuildCtx, f: FrontInfo) => void>> = {
  yakkyoku: dressYakkyoku,
  honya: dressHonya,
};
