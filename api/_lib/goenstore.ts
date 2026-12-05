// Where Goen packs bought with Paymob are kept (docs/GOEN.md "Stage 2 with Paymob"). Stripe has a customer to write on; Paymob has not, so
// a small Redis (Upstash, through its REST API: Vercel's Marketplace adds it to the project) keeps, for each account, the paid packs (one
// per Paymob transaction, refunds marked), the bought Goen spent and the once-items to give back. Nothing about the player: an account is a
// random id and the recovery code its proof. The same calls run on an in-memory map in the tests and the e2e.
import { emptyMeta, obj, type Fetch, type Meta } from './goenwallet';

export interface StoredCredit {
  /** the wallet's id for it: `pm_<transaction>` */
  id: string;
  txn: string;
  /** our reference for the purchase (Paymob's merchant order id) */
  ref: string;
  goen: number;
  pack: string;
  at: number;
  cents: number;
  currency: string;
  refunded: boolean;
}

export interface GoenStore {
  /** the account's paid packs, oldest first */
  credits(acct: string): Promise<StoredCredit[]>;
  /** records a paid pack once: a second report of the same transaction changes nothing (false) */
  addCredit(acct: string, c: StoredCredit): Promise<boolean>;
  /** marks a transaction's pack refunded; the account it belonged to, or null for a transaction never credited */
  refund(txn: string): Promise<string | null>;
  meta(acct: string): Promise<Meta>;
  /** changes the account's spends under a short lock, so two devices reporting at once both count */
  updateMeta(acct: string, change: (m: Meta) => Meta): Promise<Meta>;
}

export class StoreError extends Error {}

// ---------------------------------------------------------------------------------------------------------------
// Reading what was stored (never trusted blindly)
// ---------------------------------------------------------------------------------------------------------------

export function creditOfJson(raw: unknown): StoredCredit | null {
  let v: unknown;
  try {
    v = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  const c = obj(v);
  const str = (x: unknown) => (typeof x === 'string' ? x : '');
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
  if (!str(c.id) || !str(c.txn) || !(num(c.goen) > 0)) return null;
  return { id: str(c.id), txn: str(c.txn), ref: str(c.ref), goen: num(c.goen), pack: str(c.pack), at: num(c.at), cents: num(c.cents), currency: str(c.currency) || 'egp', refunded: c.refunded === true };
}

export function metaOfJson(raw: unknown): Meta {
  let v: unknown;
  try {
    v = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return emptyMeta();
  }
  const m = obj(v);
  const list = (x: unknown, re: RegExp) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && re.test(s)) : []);
  return { spent: Math.max(0, Math.trunc(Number(m.spent) || 0)), own: list(m.own, /^[a-z0-9_]{1,40}$/), seen: list(m.seen, /^[0-9a-f]{8}$/) };
}

const sameMeta = (a: Meta, b: Meta) => a.spent === b.spent && a.own.join() === b.own.join() && a.seen.join() === b.seen.join();
const byTime = (a: StoredCredit, b: StoredCredit) => a.at - b.at || a.txn.localeCompare(b.txn);

// ---------------------------------------------------------------------------------------------------------------
// Upstash Redis (REST: a command is a JSON array POSTed with the token)
// ---------------------------------------------------------------------------------------------------------------

export interface RedisEnv {
  url: string;
  token: string;
}

/** The Redis Vercel's Marketplace connected (KV_REST_API_* or UPSTASH_REDIS_REST_*), or null. */
export function redisEnvOf(env: Record<string, string | undefined>): RedisEnv | null {
  const url = (env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url) && token ? { url, token } : null;
}

const LOCK_MS = 10_000;

export function upstashStore(r: RedisEnv, ns: string, fetchFn: Fetch, sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))): GoenStore {
  const call = async (cmd: (string | number)[]): Promise<unknown> => {
    let res: Awaited<ReturnType<Fetch>>;
    try {
      res = await fetchFn(r.url, { method: 'POST', headers: { Authorization: `Bearer ${r.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
    } catch {
      throw new StoreError('network');
    }
    const body = obj(await res.json().catch(() => ({})));
    if (!res.ok || typeof body.error === 'string') throw new StoreError(typeof body.error === 'string' ? body.error : `status ${res.status}`);
    return body.result ?? null;
  };
  const key = (...parts: string[]) => [ns, ...parts].join(':');

  const meta = async (acct: string) => metaOfJson(await call(['GET', key('meta', acct)]));

  return {
    async credits(acct) {
      const flat = await call(['HGETALL', key('cr', acct)]);
      const out: StoredCredit[] = [];
      if (Array.isArray(flat)) for (let i = 1; i < flat.length; i += 2) {
        const c = creditOfJson(flat[i]);
        if (c) out.push(c);
      } else for (const v of Object.values(obj(flat))) {
        const c = creditOfJson(v);
        if (c) out.push(c);
      }
      return out.sort(byTime);
    },
    async addCredit(acct, c) {
      const added = (await call(['HSETNX', key('cr', acct), c.txn, JSON.stringify(c)])) === 1;
      await call(['SET', key('tx', c.txn), acct]);
      return added;
    },
    async refund(txn) {
      const acct = await call(['GET', key('tx', txn)]);
      if (typeof acct !== 'string' || !acct) return null;
      const c = creditOfJson(await call(['HGET', key('cr', acct), txn]));
      if (c && !c.refunded) await call(['HSET', key('cr', acct), txn, JSON.stringify({ ...c, refunded: true })]);
      return acct;
    },
    meta,
    async updateMeta(acct, change) {
      const lock = key('lock', acct);
      const mine = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      let held = false;
      for (let i = 0; i < 25 && !held; i++) {
        held = (await call(['SET', lock, mine, 'NX', 'PX', LOCK_MS])) === 'OK';
        if (!held) await sleep(120);
      }
      if (!held) throw new StoreError('busy');
      try {
        const before = await meta(acct);
        const after = change(before);
        if (!sameMeta(before, after)) await call(['SET', key('meta', acct), JSON.stringify(after)]);
        return after;
      } finally {
        await call(['DEL', lock]).catch(() => null);
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// In memory (the tests, the e2e)
// ---------------------------------------------------------------------------------------------------------------

export function memoryStore(): GoenStore & { dump(): { credits: Record<string, StoredCredit[]>; meta: Record<string, Meta> } } {
  const credits = new Map<string, Map<string, StoredCredit>>();
  const owner = new Map<string, string>();
  const metas = new Map<string, Meta>();
  const readMeta = async (acct: string): Promise<Meta> => {
    const m = metas.get(acct) ?? emptyMeta();
    return { spent: m.spent, own: [...m.own], seen: [...m.seen] };
  };
  return {
    async credits(acct) {
      return [...(credits.get(acct)?.values() ?? [])].map((c) => ({ ...c })).sort(byTime);
    },
    async addCredit(acct, c) {
      const m = credits.get(acct) ?? new Map<string, StoredCredit>();
      credits.set(acct, m);
      owner.set(c.txn, acct);
      if (m.has(c.txn)) return false;
      m.set(c.txn, { ...c });
      return true;
    },
    async refund(txn) {
      const acct = owner.get(txn);
      if (!acct) return null;
      const c = credits.get(acct)?.get(txn);
      if (c) c.refunded = true;
      return acct;
    },
    meta: readMeta,
    async updateMeta(acct, change) {
      const after = change(await readMeta(acct));
      metas.set(acct, after);
      return after;
    },
    dump() {
      return {
        credits: Object.fromEntries([...credits].map(([a, m]) => [a, [...m.values()].sort(byTime)])),
        meta: Object.fromEntries(metas),
      };
    },
  };
}
