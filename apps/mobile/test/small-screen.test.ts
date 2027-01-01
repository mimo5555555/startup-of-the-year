// A conversation where little height is left (src/keyboard.ts, src/convoLayout.ts): what the keyboard leaves, where the face goes, what of the list is in sight. The real screens
// are measured by tools/e2e/game/small-phone.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { convoFrame, newestTop } from '../src/convoLayout';
import { keyboardRoom, type ViewportNow } from '../src/keyboard';

const phone: ViewportNow = { page: { width: 390, height: 664 }, height: 664, offsetTop: 0, scale: 1, field: false };

describe('the room the on-screen keyboard leaves', () => {
  it('closed: nothing changes, also while the bars of the browser come and go', () => {
    expect(keyboardRoom(phone)).toEqual({ kb: 0, top: 0, state: '' });
    expect(keyboardRoom({ ...phone, height: 614, field: true }).state).toBe('');
  });
  it('open over the page (iOS, today’s Chrome): its height lies under the keyboard', () => {
    expect(keyboardRoom({ ...phone, height: 328, field: true })).toEqual({ kb: 336, top: 0, state: 'tight' });
    expect(keyboardRoom({ ...phone, page: { width: 412, height: 860 }, height: 524, field: true })).toEqual({ kb: 336, top: 0, state: 'open' });
  });
  it('the page slid up to the field (iOS): what is left is between both, also when it slid all the way', () => {
    expect(keyboardRoom({ ...phone, height: 328, offsetTop: 150, field: true })).toEqual({ kb: 186, top: 150, state: 'tight' });
    expect(keyboardRoom({ ...phone, height: 328, offsetTop: 336, field: true })).toEqual({ kb: 0, top: 336, state: 'tight' });
  });
  it('a browser that shrinks the page itself: low, upright and with the cursor in the field', () => {
    const shrunk = { ...phone, page: { width: 390, height: 330 }, height: 330 };
    expect(keyboardRoom({ ...shrunk, field: true })).toEqual({ kb: 0, top: 0, state: 'tight' });
    expect(keyboardRoom(shrunk).state).toBe('');
    // held sideways a phone is as low without any keyboard
    expect(keyboardRoom({ ...phone, page: { width: 740, height: 340 }, height: 340, field: true }).state).toBe('');
  });
  it('zoomed in with two fingers: no keyboard', () => {
    expect(keyboardRoom({ ...phone, height: 300, offsetTop: 40, scale: 2.2 })).toEqual({ kb: 0, top: 0, state: '' });
  });
});

describe('the place of the face in the picture', () => {
  const at = (W: number, H: number, sheet: { left: number; top: number; width: number; height: number }, head = 100) => {
    const f = convoFrame({ width: W, height: H }, sheet, head);
    return { x: f.x * W, y: f.y * H };
  };
  it('a whole phone screen and a wide window keep the picture they had: the middle, 30% from the top', () => {
    expect(at(390, 844, { left: 0, top: 354, width: 390, height: 490 })).toEqual({ x: 195, y: expect.closeTo(253, 0) });
    expect(at(1366, 768, { left: 926, top: 0, width: 440, height: 768 })).toEqual({ x: 683, y: expect.closeTo(230, 0) });
  });
  it('a taller sheet moves it up with the edge of the sheet', () => {
    for (const [H, top] of [[664, 224], [640, 200], [548, 200]] as const) {
      const { x, y } = at(390, H, { left: 0, top, width: 390, height: H - top });
      expect(x).toBe(195);
      expect(y).toBeGreaterThan(top * 0.6);
      expect(y).toBeLessThan(top * 0.8);
    }
  });
  it('a sheet at the side: inside the free part, on either side (Arabic has the sheet on the left), and under the header on a low screen', () => {
    for (const [W, H, w] of [[740, 340, 414], [844, 340, 473], [900, 700, 440]] as const) {
      const ltr = at(W, H, { left: W - w, top: 0, width: w, height: H });
      const rtl = at(W, H, { left: 0, top: 0, width: w, height: H });
      expect(ltr.x).toBeGreaterThan((W - w) * 0.45);
      expect(ltr.x).toBeLessThan((W - w) * 0.8);
      expect(rtl.x).toBeGreaterThan(w + (W - w) * 0.45);
      expect(rtl.x).toBeLessThan(w + (W - w) * 0.8);
      for (const p of [ltr, rtl]) expect(p.y).toBeGreaterThan(H < 400 ? 160 : 170);
    }
  });
  it('nothing measured yet: the usual place', () => {
    expect(convoFrame({ width: 0, height: 0 }, { left: 0, top: 0, width: 0, height: 0 }, 0)).toEqual({ x: 0.5, y: 0.3 });
  });
});

describe('what of the list is in sight when something new arrives', () => {
  it('all of it where it fits: the end of the list', () => {
    expect(newestTop({ view: 300, content: 900, newest: 700 })).toBe(600);
    expect(newestTop({ view: 300, content: 200, newest: 20 })).toBe(0);
    expect(newestTop({ view: 300, content: 900, newest: null })).toBe(600);
  });
  it('a line taller than the list: its beginning', () => {
    const top = newestTop({ view: 129, content: 320, newest: 16 });
    expect(top).toBeLessThanOrEqual(16);
    const later = newestTop({ view: 129, content: 900, newest: 600 });
    expect(later).toBeLessThanOrEqual(600);
    expect(later).toBeGreaterThan(580);
  });
});

describe('the styles', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const block = (head: string) => css.slice(css.indexOf(head), css.indexOf('\n}', css.indexOf(head)));
  it('the sheet and the call stand on what the keyboard leaves', () => {
    expect(block('\n.convo-sheet {')).toMatch(/bottom: var\(--kb/);
    expect(block('\n.call-room {')).toMatch(/inset: var\(--vt, 0px\) 0 var\(--kb, 0px\)/);
    expect(css).toMatch(/\.convo\[data-kb\]:not\(\.ph-chat\) \.convo-sheet \{\n  height: calc\(100% - var\(--kb, 0px\) - var\(--vt, 0px\)/);
  });
  it('a field never has type under 16px (iOS would zoom the page in)', () => {
    expect(block('\n.say {')).toMatch(/font: 600 16px/);
    for (const m of css.matchAll(/\.say \{([^}]*)\}/g)) expect(m[1]).not.toMatch(/font-size/);
  });
});
