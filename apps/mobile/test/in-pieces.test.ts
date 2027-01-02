// Long work in short pieces (src/inPieces.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inPieces } from '../src/inPieces';

describe('long work in short pieces', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
  afterEach(() => void vi.useRealTimers());

  /** work of 20 steps of 2 ms each; the time of each piece */
  const work = () => {
    let left = 20;
    const pieces: number[] = [];
    const piece = (enough: () => boolean): boolean => {
      const from = performance.now();
      while (left > 0) {
        left--;
        vi.setSystemTime(Date.now() + 2);
        vi.advanceTimersByTime(2);
        if (enough()) break;
      }
      pieces.push(performance.now() - from);
      return left === 0;
    };
    return { piece, pieces, left: () => left };
  };

  it('waits first, takes no piece longer than it may, and ends when all is done', () => {
    const w = work();
    inPieces(w.piece, { start: 500, pause: 30, most: 6 });
    vi.advanceTimersByTime(499);
    expect(w.pieces).toEqual([]);
    vi.advanceTimersByTime(3000);
    expect(w.left()).toBe(0);
    expect(w.pieces.length).toBe(7);
    expect(Math.max(...w.pieces)).toBeLessThanOrEqual(6);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops when the screen is left', () => {
    const w = work();
    const stop = inPieces(w.piece, { start: 500, pause: 30, most: 6 });
    vi.advanceTimersByTime(540);
    const done = w.pieces.length;
    expect(done).toBeGreaterThan(0);
    stop();
    vi.advanceTimersByTime(3000);
    expect(w.pieces.length).toBe(done);
  });
});
