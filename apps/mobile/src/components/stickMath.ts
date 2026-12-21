// The on-screen stick's reading. A phone thumb rarely pushes the knob out to the rim: the stick used to need all 46 px of the knob's
// travel for full speed, and (with the world scaling the push twice) a 20 px push walked at a seventh of the speed. Full speed now
// comes at FULL_PX, and a thumb that lands on the knob off-centre starts from where it landed instead of walking that way at once.

/** how far the knob can travel from the centre, in px (the stick is 124 px across) */
export const KNOB_TRAVEL = 46;
/** no movement inside this, so a resting thumb does not drift */
export const DEAD_PX = 6;
/** full walking speed from here on */
export const FULL_PX = 32;
/** a touch this close to the centre is "on the knob": it becomes the stick's centre for that touch */
export const GRAB_PX = 24;

/** Where a touch that went down `dx, dy` px from the stick's centre puts the stick's own centre for that touch. */
export function stickOrigin(dx: number, dy: number): { x: number; y: number } {
  return Math.hypot(dx, dy) <= GRAB_PX ? { x: dx, y: dy } : { x: 0, y: 0 };
}

/**
 * The move for a thumb `dx, dy` px from the stick's centre for this touch (screen axes, y down): x right, y forward, each in
 * [-1, 1], length 0 inside the dead zone and 1 from FULL_PX on. `knob` is where to draw the knob, inside its travel.
 */
export function stickReading(dx: number, dy: number): { x: number; y: number; knob: { x: number; y: number } } {
  const len = Math.hypot(dx, dy);
  const k = len > KNOB_TRAVEL ? KNOB_TRAVEL / len : 1;
  const knob = { x: dx * k, y: dy * k };
  if (len <= DEAD_PX) return { x: 0, y: 0, knob };
  const mag = Math.min(1, (len - DEAD_PX) / (FULL_PX - DEAD_PX));
  return { x: (dx / len) * mag, y: (-dy / len) * mag, knob };
}
