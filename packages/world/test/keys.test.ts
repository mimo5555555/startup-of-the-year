import { describe, expect, it } from 'vitest';
import { keyOf } from '../src/keys';

describe('the keys that walk, jump and talk', () => {
  it('a letter goes by what is printed on the key', () => {
    expect(keyOf({ key: 'w', code: 'KeyW' })).toBe('w');
    expect(keyOf({ key: 'W', code: 'KeyW' })).toBe('w');
    // a French keyboard: the key with W printed on it is where Z is elsewhere
    expect(keyOf({ key: 'w', code: 'KeyZ' })).toBe('w');
    expect(keyOf({ key: 'z', code: 'KeyW' })).toBe('z');
  });

  it('on an Arabic or Russian keyboard the same places do the same', () => {
    const arabic = { KeyW: 'ص', KeyA: 'ش', KeyS: 'س', KeyD: 'ي', KeyE: 'ث', KeyT: 'ف' };
    const russian = { KeyW: 'ц', KeyA: 'ф', KeyS: 'ы', KeyD: 'в', KeyE: 'у', KeyT: 'е' };
    for (const layout of [arabic, russian]) expect(Object.entries(layout).map(([code, key]) => keyOf({ key, code })).join('')).toBe('wasdet');
    // with Shift (running), and a key that types two letters at once
    expect(keyOf({ key: 'Ц', code: 'KeyW' })).toBe('w');
    expect(keyOf({ key: 'لا', code: 'KeyB' })).toBe('b');
  });

  it('every other key keeps its own name', () => {
    expect(keyOf({ key: ' ', code: 'Space' })).toBe(' ');
    expect(keyOf({ key: 'ArrowUp', code: 'ArrowUp' })).toBe('arrowup');
    expect(keyOf({ key: 'Shift', code: 'ShiftLeft' })).toBe('shift');
    expect(keyOf({ key: 'Enter', code: 'Enter' })).toBe('enter');
    // (a made-up event without a code)
    expect(keyOf({ key: 'd' })).toBe('d');
  });
});
