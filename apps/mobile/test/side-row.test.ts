// The rows of chips with a mouse: which way and how far the wheel moves a row that is longer than its box (src/sideRow.ts).
import { describe, expect, it } from 'vitest';
import { sideStep } from '../src/sideRow';

const long = { scrollWidth: 781, clientWidth: 440, rtl: false };
const wheel = (deltaY: number, deltaX = 0, deltaMode = 0) => ({ deltaX, deltaY, deltaMode });

describe('the wheel on a row of chips', () => {
  it('moves a long row along the reading direction', () => {
    expect(sideStep(long, wheel(120))).toBe(120);
    expect(sideStep(long, wheel(-120))).toBe(-120);
    // Arabic: the row starts at the right, and scrollLeft counts down from 0
    expect(sideStep({ ...long, rtl: true }, wheel(120))).toBe(-120);
  });
  it('counts lines as lines (Firefox)', () => {
    expect(sideStep(long, wheel(3, 0, 1))).toBe(48);
  });
  it('leaves a row that fits, and a wheel that already goes sideways, alone', () => {
    expect(sideStep({ ...long, scrollWidth: 440 }, wheel(120))).toBe(0);
    expect(sideStep(long, wheel(2, 40))).toBe(0);
  });
});
