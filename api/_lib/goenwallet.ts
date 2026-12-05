// The wallet of Goen packs, whatever sells them (docs/GOEN.md "Stage 2"): the recovery code's base32, the paid packs (credits), the bought
// Goen spent and the once-items to give back, and the spend reports, each counted once. Pure, so it is tested without Stripe or Paymob.
import { createHash } from 'node:crypto';

export interface Pack {
  id: string;
  goen: number;
  /** of `goen`, the extra over the smallest pack's rate */
  bonus: number;
  /** the price in the currency's cents (piasters for EGP) */
  cents: number;
  currency: 'usd' | 'egp';
}

export interface Reply {
  status: number;
  body: unknown;
}

export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type Obj = Record<string, unknown>;
export const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {});

// ---------------------------------------------------------------------------------------------------------------
// Crockford base32 (the recovery codes)
// ---------------------------------------------------------------------------------------------------------------

const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function b32(bytes: Uint8Array): string {
  let out = '';
  let bits = 0;
  let acc = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(acc >>> (bits - 5)) & 31];
      bits -= 5;
    }
    acc &= (1 << bits) - 1;
  }
  if (bits > 0) out += B32[(acc << (5 - bits)) & 31];
  return out;
}

export function unb32(s: string): Uint8Array | null {
  const out: number[] = [];
  let bits = 0;
  let acc = 0;
  for (const ch of s) {
    const v = B32.indexOf(ch);
    if (v < 0) return null;
    acc = (acc << 5) | v;
    bits += 5;
    if (bits >= 8) {
      out.push((acc >>> (bits - 8)) & 255);
      bits -= 8;
    }
    acc &= (1 << bits) - 1;
  }
  if (acc !== 0) return null; // the padding bits of a real code are zero
  return Uint8Array.from(out);
}

/** A code as a person types it: any case, spaces or dashes, O for 0, I or L for 1. */
export const cleanCode = (code: string): string => code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

// ---------------------------------------------------------------------------------------------------------------
// The wallet
// ---------------------------------------------------------------------------------------------------------------

export interface Credit {
  id: string;
  goen: number;
  pack: string;
  at: number;
  cents: number;
  currency: string;
  refunded: boolean;
}

export interface Meta {
  /** bought Goen spent (all devices) */
  spent: number;
  /** once-items to give back on a restore */
  own: string[];
  /** short hashes of the spend reports already counted (idempotency) */
  seen: string[];
}

export const emptyMeta = (): Meta => ({ spent: 0, own: [], seen: [] });

export interface Wallet {
  credits: { id: string; goen: number; pack: string; at: number; cents: number; currency: string }[];
  refunded: string[];
  spent: number;
  own: string[];
  /** bought Goen not spent yet */
  left: number;
}

export function walletOf(credits: Credit[], meta: Meta): Wallet {
  const live = credits.filter((c) => !c.refunded).reduce((n, c) => n + c.goen, 0);
  return {
    credits: credits.map(({ refunded: _r, ...c }) => c),
    refunded: credits.filter((c) => c.refunded).map((c) => c.id),
    spent: meta.spent,
    own: meta.own,
    left: Math.max(0, live - meta.spent),
  };
}

export interface SpendItem {
  id: string;
  itemId: string;
  paid: number;
  keep: boolean;
}

/** Applies spend reports once each: bought Goen beyond what is left is refused (that report is dropped, the item is not kept). */
export function applySpends(meta: Meta, credits: Credit[], items: unknown[]): { meta: Meta; accepted: string[]; rejected: string[] } {
  let m: Meta = { spent: meta.spent, own: [...meta.own], seen: [...meta.seen] };
  const accepted: string[] = [];
  const rejected: string[] = [];
  const live = credits.filter((c) => !c.refunded).reduce((n, c) => n + c.goen, 0);
  for (const raw of items.slice(0, 50)) {
    const r = obj(raw);
    const id = typeof r.id === 'string' && r.id.length <= 100 ? r.id : null;
    const itemId = typeof r.itemId === 'string' && /^[a-z0-9_]{1,40}$/.test(r.itemId) ? r.itemId : null;
    const paid = Math.trunc(Number(r.paid));
    if (!id || !itemId || !(paid >= 0)) continue;
    const h = createHash('sha256').update(id).digest('hex').slice(0, 8);
    if (m.seen.includes(h)) {
      accepted.push(id);
      continue;
    }
    if (m.spent + paid > live) {
      rejected.push(id);
      continue;
    }
    m = { spent: m.spent + paid, own: r.keep === true && !m.own.includes(itemId) ? [...m.own, itemId] : m.own, seen: [...m.seen, h].slice(-50) };
    accepted.push(id);
  }
  return { meta: m, accepted, rejected };
}

/** A pasted setting cleaned of what a copy often adds: spaces, a line break, quotes, `NAME=` in front. */
export function envValue(env: Record<string, string | undefined>, name: string): string {
  let k = (env[name] ?? '').trim();
  k = k.replace(new RegExp(`^${name}\\s*=\\s*`), '').trim();
  const q = k.match(/^(['"`])(.*)\1$/s);
  if (q) k = q[2]!.trim();
  return k;
}
