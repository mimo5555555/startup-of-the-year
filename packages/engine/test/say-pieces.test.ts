// The reader of English and Arabic is made ready ahead of the first sentence, a piece at a time (src/sayit.ts): it knows the same as one that was made at once,
// and a sentence that comes before it is ready is understood as well.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const LINES = ['a coffee please', 'how much is the omelette?', "my name is Sam and I'm from Egypt", 'قهوة لو سمحت', 'أنا من مصر'];

describe('the reader in pieces', () => {
  beforeEach(() => void vi.resetModules());

  const fresh = async () => {
    const { ES, prepareSayIt, sayIt } = await import('../src');
    const at = { scenario: ES.say!.scenarios.find((s) => s.id === 'mad_bar'), nodeId: 'start', priced: true };
    return { prepare: (l1: 'en' | 'ar', enough?: () => boolean) => prepareSayIt(ES, l1, enough), read: () => LINES.map((text) => sayIt(text, /[a-z]/i.test(text) ? 'en' : 'ar', ES, at)) };
  };

  it('knows the same as one made at once', async () => {
    const whole = (await fresh()).read();
    expect(whole.every((r) => r?.ja)).toBe(true);
    vi.resetModules();
    const bit = await fresh();
    let pieces = 1;
    while (!bit.prepare('ar', () => true)) pieces++;
    expect(pieces).toBeGreaterThan(300);
    expect(bit.prepare('ar')).toBe(true);
    expect(bit.read()).toEqual(whole);
  });

  it('is finished at once when a sentence comes first', async () => {
    const whole = (await fresh()).read();
    vi.resetModules();
    const early = await fresh();
    expect(early.prepare('en', () => true)).toBe(false);
    expect(early.read()).toEqual(whole);
    expect(early.prepare('ar', () => true)).toBe(true);
  });
});
