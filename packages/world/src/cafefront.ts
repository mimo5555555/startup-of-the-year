// The front of a café at street level, the same in every town: warm windows in a painted wooden frame, five bays wide, the door in the middle.
import type { BuildCtx } from './buildctx';

/** `x`, `w`: its middle and its width; the wall it stands against is at `zFront` and faces `face`; `wood` and `panel`: the frame and the door's lower half */
export function cafeFront(ctx: BuildCtx, x: number, zFront: number, face: 1 | -1, w: number, wood: string, panel: string): void {
  const { solid, glow } = ctx;
  const z = zFront + face * 0.06;
  const bay = w / 5;
  glow.boxB(x, 0.5, zFront + face * 0.03, w, 2.6, 0.04, '#f6d9a1');
  solid.boxB(x, 0, z, w + 0.1, 0.62, 0.12, wood);
  solid.boxB(x, 2.98, z, w + 0.1, 0.14, 0.12, wood);
  solid.boxB(x, 2.3, z, w + 0.1, 0.07, 0.1, wood);
  for (let i = 0; i <= 5; i++) solid.boxB(x - w / 2 + bay * i, 0, z, 0.13, 3.1, 0.13, wood);
  solid.boxB(x, 0, zFront + face * 0.065, bay - 0.1, 1.0, 0.13, panel);
  solid.boxB(x + bay * 0.34, 1.05, zFront + face * 0.14, 0.05, 0.4, 0.05, '#d4a24c'); // the handle
}
