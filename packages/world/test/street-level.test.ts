// At street level, a door or a café's front never stands over a window of the house behind it: the window's frame, its flowers or its balcony
// would stick out of the door (they did, beside Lucía in Madrid and behind Leila in Moscow).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeDom } from './fakeDom';
import { Batch } from '../src/batch';
import { buildAmsterdamCity } from '../src/amsterdam';
import { buildBerlinCity } from '../src/berlin';
import { buildMadridCity } from '../src/madrid';
import { buildMoscowCity } from '../src/moscow';

interface Piece {
  x: number;
  z: number;
  w: number;
}
const balconies: Piece[] = [];
vi.mock('../src/railing', () => ({
  railing: (_solid: Batch, x: number, y: number, z: number, _face: number, o: { w: number }) => {
    if (y < 2.2) balconies.push({ x, z, w: o.w });
  },
}));

beforeAll(installFakeDom);

/** what a town builds at street level: the windows of its houses, and the doors and café fronts before them */
function streetLevel(build: () => unknown): { windows: Piece[]; doors: Piece[] } {
  const windows: Piece[] = [];
  const doors: Piece[] = [];
  balconies.length = 0;
  const real = Batch.prototype.boxB;
  const spy = vi.spyOn(Batch.prototype, 'boxB').mockImplementation(function (this: Batch, ...a: Parameters<Batch['boxB']>) {
    const [x, y, z, w, h, d] = a;
    if (d <= 0.021 && h >= 1.8 && h <= 2.2 && y >= 0.5 && y <= 1.2 && w < 2) windows.push({ x, z, w });
    else if (d <= 0.12 && y <= 0.35 && h >= 2.3 && h <= 3.4 && w >= 1 && w <= 2.4) doors.push({ x, z, w });
    else if (d === 0.04 && y === 0.5 && h === 2.6) doors.push({ x, z, w });
    return real.apply(this, a);
  });
  build();
  spy.mockRestore();
  return { windows: [...windows, ...balconies], doors };
}

describe.each([
  ['Madrid', buildMadridCity],
  ['Amsterdam', buildAmsterdamCity],
  ['Berlin', buildBerlinCity],
  ['Moscow', buildMoscowCity],
] as const)('%s at street level', (_name, build) => {
  it('has no window or balcony behind a door', () => {
    const { windows, doors } = streetLevel(build);
    expect(windows.length).toBeGreaterThan(20);
    expect(doors.length).toBeGreaterThan(3);
    const through = doors.flatMap((d) => windows.filter((w) => Math.abs(w.z - d.z) < 0.4 && Math.abs(w.x - d.x) < (w.w + d.w) / 2 - 0.05).map((w) => `door at ${d.x.toFixed(1)}: window at ${w.x.toFixed(1)}`));
    expect(through).toEqual([]);
  });
});
