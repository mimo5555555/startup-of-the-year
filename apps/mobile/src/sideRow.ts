// The rows of chips that go along under a finger (goals, reply options, tools, manners). With a mouse they wrap (styles.css), so there is nothing to
// scroll; where a row still runs off the edge (a touch laptop that calls itself a phone, a narrow window), the wheel moves it along.
import type { WheelEvent } from 'react';

const LINE_PX = 16;

/** How far `scrollLeft` moves for one turn of the wheel: along the reading direction; 0 when the row fits or the wheel already goes sideways. */
export function sideStep(row: { scrollWidth: number; clientWidth: number; rtl: boolean }, wheel: { deltaX: number; deltaY: number; deltaMode: number }): number {
  if (row.scrollWidth <= row.clientWidth + 1 || Math.abs(wheel.deltaX) >= Math.abs(wheel.deltaY)) return 0;
  return (row.rtl ? -1 : 1) * wheel.deltaY * (wheel.deltaMode === 1 ? LINE_PX : 1);
}

export function sideWheel(e: WheelEvent<HTMLElement>): void {
  const el = e.currentTarget;
  const step = sideStep({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, rtl: getComputedStyle(el).direction === 'rtl' }, e);
  if (!step) return;
  // snapping to a chip would pull small turns of the wheel back
  el.style.scrollSnapType = 'none';
  el.scrollLeft += step;
}
