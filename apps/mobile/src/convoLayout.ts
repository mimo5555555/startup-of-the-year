// How a conversation shares a small screen: where the face of the person goes in the part of the picture that the header and the sheet leave free, and
// which part of the list is in sight when something new arrives.

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** room between the newest thing and the upper edge of the list */
const GAP_PX = 10;
/** a face and half of the hair over it, on the lowest screens */
const FACE_PX = 78;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The place of the face, as shares of the picture's width and height (`TokyoWorld.setConversationFrame`). Sheet under the picture (a phone held upright): in
 * the lower middle of what is free above it. Sheet beside the picture (a wide window, a phone held sideways; on the left in Arabic): inside the free part,
 * in the middle of the picture where that is free, and below the header where the screen is low. `picture` is the whole screen, `sheet` and `headBottom` are
 * measured from its upper left corner.
 */
export function convoFrame(picture: { width: number; height: number }, sheet: Box, headBottom: number): { x: number; y: number } {
  const { width: W, height: H } = picture;
  if (W <= 0 || H <= 0) return { x: 0.5, y: 0.3 };
  if (sheet.width >= W * 0.9) return { x: 0.5, y: Math.min(0.3, (sheet.top * 0.714) / H) };
  const atLeft = sheet.left < 1;
  const from = atLeft ? sheet.width : 0;
  const free = atLeft ? W - sheet.width : sheet.left;
  return { x: clamp(W / 2, from + free * 0.5, from + free * 0.74) / W, y: clamp(headBottom + FACE_PX, 0.3 * H, 0.56 * H) / H };
}

/**
 * Where the list goes when something new has arrived: to its end when the newest thing fits, else to where that begins. A long line is read from its first
 * word; with the end in sight a phone showed the translation and not the sentence.
 */
export function newestTop(list: { view: number; content: number; newest: number | null }): number {
  const end = list.content - list.view;
  return Math.max(0, list.newest === null ? end : Math.min(end, list.newest - GAP_PX));
}

/** what counts as the newest thing: a line or a card, not the short note that may stand under it */
const THINGS = ':scope > .msg, :scope > .assist, :scope > .hint-card, :scope > .setup';

export function showNewest(list: HTMLElement | null): void {
  if (!list) return;
  const last = [...list.querySelectorAll<HTMLElement>(THINGS)].at(-1);
  list.scrollTo({ top: newestTop({ view: list.clientHeight, content: list.scrollHeight, newest: last ? last.offsetTop : null }), behavior: 'smooth' });
}
