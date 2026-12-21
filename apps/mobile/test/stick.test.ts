// The on-screen stick (mobile walking): full speed well before the rim, a dead zone for a resting thumb, and a thumb that lands on
// the knob off-centre does not start walking that way.
import { describe, expect, it } from 'vitest';
import { DEAD_PX, FULL_PX, GRAB_PX, KNOB_TRAVEL, stickOrigin, stickReading } from '../src/components/stickMath';

const len = (r: { x: number; y: number }) => Math.hypot(r.x, r.y);

describe('stickReading', () => {
  it('reads nothing inside the dead zone', () => {
    expect(len(stickReading(DEAD_PX - 1, 0))).toBe(0);
    expect(len(stickReading(0, 0))).toBe(0);
  });

  it('reaches full speed at FULL_PX, well inside the knob travel', () => {
    expect(FULL_PX).toBeLessThan(KNOB_TRAVEL * 0.75);
    expect(len(stickReading(0, -FULL_PX))).toBeCloseTo(1, 6);
    expect(len(stickReading(80, 80))).toBeCloseTo(1, 6);
  });

  it('a 20 px push is more than half a push (the old stick: 0.35, walked at 14% of the speed)', () => {
    expect(len(stickReading(0, -20))).toBeGreaterThan(0.5);
  });

  it('points the way the thumb went: up is forward, right is right', () => {
    const up = stickReading(0, -30);
    expect(up.y).toBeGreaterThan(0.9);
    expect(Math.abs(up.x)).toBeLessThan(1e-9);
    const right = stickReading(30, 0);
    expect(right.x).toBeGreaterThan(0.9);
  });

  it('draws the knob inside its travel', () => {
    const r = stickReading(300, 0);
    expect(r.knob.x).toBeCloseTo(KNOB_TRAVEL, 6);
    expect(r.knob.y).toBe(0);
  });
});

describe('stickOrigin', () => {
  it('a touch on the knob becomes the centre for that touch', () => {
    expect(stickOrigin(12, -9)).toEqual({ x: 12, y: -9 });
    expect(len(stickReading(12 - stickOrigin(12, -9).x, -9 - stickOrigin(12, -9).y))).toBe(0);
  });

  it('a touch on the ring walks that way at once', () => {
    const o = stickOrigin(GRAB_PX + 10, 0);
    expect(o).toEqual({ x: 0, y: 0 });
    expect(stickReading(GRAB_PX + 10, 0).x).toBeGreaterThan(0.9);
  });
});
