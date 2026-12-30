// The shared world's wire protocol (docs/SHARED_WORLD.md): JSON text frames over one WebSocket per player, between the app
// (apps/mobile/src/net/) and the relay (api/world.ts, api/_lib/worldhub.ts). A room is private: its 10-letter code is the invitation, and
// only the people given the link can join. Nothing here is stored: names, looks, positions and chat live in the relay's memory while
// someone is in the room. Every message a client sends is checked here before the relay acts on it.

export const WORLD_PROTO = 1;
/** players in one room (a private group, not a lobby) */
export const ROOM_MAX = 6;
export const NAME_MAX = 24;
export const CHAT_MAX = 280;
/** the chat lines a late joiner is sent */
export const CHAT_KEEP = 30;
/** the avatar look, as JSON */
export const LOOK_MAX = 2048;
/** a voice-call signal (an SDP offer or answer, or one ICE candidate) */
export const RTC_MAX = 12_000;
/** one frame from a client */
export const FRAME_MAX = 16_384;
/** how long a dropped player stays in the room (shown as reconnecting) before the others are told they left */
export const AWAY_GRACE_MS = 30_000;
/** how often a client sends its position at most, and at least while standing still */
export const STATE_HZ = 10;
export const IDLE_STATE_MS = 2_000;
/** Vercel ends every connection at the function's time limit (vercel.json: api/world.ts maxDuration), however lively it is */
export const CONNECTION_LIMIT_S = 300;
/**
 * When the app opens the connection that takes over (ms after its welcome): early enough that a page in the background, whose timers a
 * browser may hold back for a minute, still makes it before the limit.
 */
export const renewAfterMs = (limitS: number) => Math.max(limitS / 2, limitS - 70) * 1000;

// unambiguous letters and digits (no i, l, o, 0, 1): read aloud or typed from a screenshot without mistakes
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const ROOM_RE = /^[a-hjkmnp-z2-9]{10}$/;
export const PID_RE = /^[a-z0-9]{8,24}$/;

export interface Pose {
  x: number;
  z: number;
  /** heading (radians) */
  h: number;
  /** walking speed (m/s), for the walk animation */
  m: number;
  /** where the player is: `<district>` on the street, `<district>/<stage>` inside; players only see each other in the same place */
  place: string;
  /** how many jumps this player has made: one more than before means they just jumped (missing from an app that cannot jump yet) */
  j?: number;
}

/** The position alone, out of a message or a member (`j` only when it is there). */
export const poseOf = (p: Pose): Pose => ({ x: p.x, z: p.z, h: p.h, m: p.m, place: p.place, ...(p.j === undefined ? {} : { j: p.j }) });

export interface MemberInfo extends Pose {
  pid: string;
  name: string;
  /** the avatar look (the app's AvatarSpec, checked by the app again before it is drawn) */
  look: unknown;
  /** microphone on */
  voice: boolean;
  /** the connection dropped: reconnecting, still in the room */
  away: boolean;
}

export interface ChatLine {
  id: string;
  pid: string;
  name: string;
  text: string;
  at: number;
}

export type ClientMsg =
  /** `voice`: the microphone is on (a player who comes back mid-call says so at once) */
  | { t: 'hello'; v: number; room: string; pid: string; name: string; look: unknown; pose: Pose; voice?: boolean }
  | ({ t: 's' } & Pose)
  | { t: 'chat'; text: string }
  | { t: 'voice'; on: boolean }
  | { t: 'rtc'; to: string; d: unknown }
  | { t: 'bye' }
  | { t: 'ping' };

export type ErrorCode = 'full' | 'bad' | 'version' | 'rate' | 'replaced';

export type ServerMsg =
  /** `renew`: open the next connection after about this many ms, before the server ends this one */
  | { t: 'welcome'; you: string; room: string; members: MemberInfo[]; chat: ChatLine[]; shared: boolean; renew?: number }
  | { t: 'join'; m: MemberInfo }
  | { t: 'leave'; pid: string }
  | { t: 'away'; pid: string; away: boolean }
  | ({ t: 's'; pid: string } & Pose)
  | { t: 'chat'; line: ChatLine }
  | { t: 'voice'; pid: string; on: boolean }
  | { t: 'rtc'; from: string; d: unknown }
  | { t: 'error'; code: ErrorCode }
  | { t: 'pong' };

/** A new room code: 10 letters from the unambiguous alphabet (about 50 bits: not guessable). */
export function newRoomCode(random: (n: number) => Uint8Array): string {
  return pick(random(10), 10);
}

/** A player id for this device's session (kept across reconnects, so a dropped connection rejoins as the same player). */
export function newPlayerId(random: (n: number) => Uint8Array): string {
  return pick(random(16), 16, 'abcdefghijklmnopqrstuvwxyz0123456789');
}

function pick(bytes: Uint8Array, n: number, alphabet = CODE_ALPHABET): string {
  let s = '';
  for (let i = 0; i < n; i++) s += alphabet[bytes[i] % alphabet.length];
  return s;
}

/** The room code in an invitation link or typed by hand (spaces, dashes and capitals are forgiven), or null. */
export function cleanRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.toLowerCase().replace(/[\s-]/g, '');
  return ROOM_RE.test(s) ? s : null;
}

// control characters, bidi overrides and zero-width marks are dropped (a name or a message must not reorder the text around it)
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

/** A display name: trimmed, one line, at most NAME_MAX characters; '' when nothing is left. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return [...raw.replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
}

/** A chat message: one line, at most CHAT_MAX characters; '' when nothing is left. */
export function cleanText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return [...raw.replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim()].slice(0, CHAT_MAX).join('').trim();
}

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const PLACE_RE = /^[a-z0-9_-]{1,24}(\/[a-z0-9_-]{1,32})?$/;

/** A position a client reports, or null (coordinates stay inside any district's bounds with room to spare). */
export function cleanPose(v: unknown): Pose | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const x = num(o.x, -500, 500);
  const z = num(o.z, -500, 500);
  const h = num(o.h, -1000, 1000);
  const m = num(o.m, 0, 50);
  const place = typeof o.place === 'string' && PLACE_RE.test(o.place) ? o.place : null;
  if (x === null || z === null || h === null || m === null || place === null) return null;
  // two decimals are enough (1 cm, under a hundredth of a radian) and keep the frames small
  const r = (n: number) => Math.round(n * 100) / 100;
  const j = num(o.j, 0, 1e9);
  return { x: r(x), z: r(z), h: r(h), m: r(m), place, ...(j === null ? {} : { j: Math.floor(j) }) };
}

/** The avatar look as sent: a small plain object (the app checks its fields again before drawing it), or null. */
export function cleanLook(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  let json: string;
  try {
    json = JSON.stringify(v);
  } catch {
    return null;
  }
  return json.length <= LOOK_MAX ? JSON.parse(json) : null;
}

/** One frame from a client, checked; null for anything malformed (the relay answers `bad`). */
export function parseClientMsg(raw: string): ClientMsg | null {
  if (typeof raw !== 'string' || raw.length > FRAME_MAX) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  switch (o.t) {
    case 'hello': {
      const room = cleanRoomCode(o.room);
      const pid = typeof o.pid === 'string' && PID_RE.test(o.pid) ? o.pid : null;
      const name = cleanName(o.name);
      const pose = cleanPose(o.pose);
      const vNum = num(o.v, 0, 1000);
      if (!room || !pid || !name || !pose || vNum === null) return null;
      return { t: 'hello', v: vNum, room, pid, name, look: cleanLook(o.look), pose, ...(typeof o.voice === 'boolean' ? { voice: o.voice } : {}) };
    }
    case 's': {
      const pose = cleanPose(o);
      return pose ? { t: 's', ...pose } : null;
    }
    case 'chat': {
      const text = cleanText(o.text);
      return text ? { t: 'chat', text } : null;
    }
    case 'voice':
      return typeof o.on === 'boolean' ? { t: 'voice', on: o.on } : null;
    case 'rtc': {
      if (typeof o.to !== 'string' || !PID_RE.test(o.to) || o.d === undefined) return null;
      let size = 0;
      try {
        size = JSON.stringify(o.d).length;
      } catch {
        return null;
      }
      return size <= RTC_MAX ? { t: 'rtc', to: o.to, d: o.d } : null;
    }
    case 'bye':
      return { t: 'bye' };
    case 'ping':
      return { t: 'ping' };
    default:
      return null;
  }
}

/** A frame from the relay, as the app reads it (the relay is trusted, but a broken frame must not throw). */
export function parseServerMsg(raw: unknown): ServerMsg | null {
  if (typeof raw !== 'string') return null;
  try {
    const v = JSON.parse(raw) as { t?: unknown };
    return v && typeof v === 'object' && typeof v.t === 'string' ? (v as ServerMsg) : null;
  } catch {
    return null;
  }
}
