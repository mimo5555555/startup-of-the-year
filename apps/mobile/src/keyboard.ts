// The on-screen keyboard of a phone. iOS and today's Chrome leave the page as tall as it was and shrink only the part of it that is in sight
// (window.visualViewport), and iOS also slides that part down to the field; older browsers and some in-app ones shrink the page itself. A screen with a
// field along its lower edge finds its place here: `--kb` is what lies under the keyboard, `--vt` what has slid out of sight at the top, and the
// attribute `data-kb` says that the keyboard is open ("tight": little is left above it).
import { useEffect, useRef, type RefObject } from 'react';

export interface ViewportNow {
  /** the page (window.innerWidth/innerHeight) */
  page: { width: number; height: number };
  /** the part in sight (window.visualViewport) */
  height: number;
  offsetTop: number;
  scale: number;
  /** the cursor is in a text field of this screen */
  field: boolean;
}

export interface KeyboardRoom {
  kb: number;
  top: number;
  state: '' | 'open' | 'tight';
}

/** a browser's own bars come and go by less than this */
const OPEN_PX = 80;
/** with less than this above the keyboard only the newest line and the field stay */
const TIGHT_PX = 420;

export function keyboardRoom(v: ViewportNow): KeyboardRoom {
  // zoomed in with two fingers: what is in sight is small for another reason
  if (v.scale > 1.05) return { kb: 0, top: 0, state: '' };
  const top = Math.max(0, Math.round(v.offsetTop));
  const kb = Math.max(0, Math.round(v.page.height - v.height - v.offsetTop));
  // (a page that was shrunk itself: nothing is hidden, but a phone held upright is never this low without a keyboard)
  const open = v.page.height - v.height > OPEN_PX || (v.field && v.page.height < 450 && v.page.width < 560);
  return { kb, top, state: !open ? '' : v.height < TIGHT_PX ? 'tight' : 'open' };
}

/** Keeps `--kb`, `--vt` and `data-kb` of this element up to date; `onChange` runs after each change (to bring the newest line back in sight). */
export function useKeyboardRoom(ref: RefObject<HTMLElement | null>, onChange?: () => void): void {
  const changed = useRef(onChange);
  changed.current = onChange;
  useEffect(() => {
    const vv = window.visualViewport;
    const el = ref.current;
    if (!vv || !el) return;
    const update = () => {
      const at = document.activeElement;
      const field = at instanceof HTMLInputElement && el.contains(at);
      const r = keyboardRoom({ page: { width: window.innerWidth, height: window.innerHeight }, height: vv.height, offsetTop: vv.offsetTop, scale: vv.scale, field });
      el.style.setProperty('--kb', `${r.kb}px`);
      el.style.setProperty('--vt', `${r.top}px`);
      if (r.state) el.dataset.kb = r.state;
      else delete el.dataset.kb;
      changed.current?.();
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [ref]);
}
