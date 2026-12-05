// Goen packs in Egyptian pounds with Paymob (docs/GOEN.md "Stage 2 with Paymob"): Paymob's Intention API and its Unified Checkout page
// (bank cards, mobile wallets: whatever the merchant's integrations offer), Paymob's signed transaction callback, and the store
// (goenstore.ts) for the record Stripe keeps on its customer. The same wallet, recovery codes and spend reports as with Stripe
// (goenwallet.ts), so the game does not care which one sold the pack.
//
//   POST /api/goen { a:'checkout', pack, code? }   -> { url, ref }       (Paymob's page; the app keeps `ref` until the purchase is claimed)
//   POST /api/goen { a:'claim', ref }              -> { code, wallet }   (back from Paymob: once Paymob has said the pack is paid)
//   POST /api/goen { a:'wallet' | 'spend', ... }                         (as with Stripe)
//   POST /api/goen?paymob=hook&hmac=…  { type, obj }                     (Paymob's transaction processed callback: paid, refunded, voided)
//
// Env: PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_INTEGRATION_IDS (comma-separated: cards, mobile wallets…),
// GOEN_SUPPORT_EMAIL (the refunds line, and the e-mail Paymob's receipt goes to: the player gives none), a Redis from Vercel's
// Marketplace; PAYMOB_API_KEY optional (the server asks Paymob itself when the callback is late). Prices are set here, never by the app.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { applySpends, b32, cleanCode, envValue, obj, walletOf, type Credit, type Fetch, type Obj, type Pack, type Reply } from './goenwallet';
import { redisEnvOf, StoreError, upstashStore, type GoenStore, type StoredCredit } from './goenstore';

export const PAYMOB_BASE = 'https://accept.paymob.com';

/** In piasters. The same Goen as the dollar packs; 5 and 10 times the smallest pack's price, so its bonus is exactly what it says. */
export const PAYMOB_PACKS: readonly Pack[] = [
  { id: 'p120', goen: 120, bonus: 0, cents: 2900, currency: 'egp' },
  { id: 'p650', goen: 650, bonus: 50, cents: 14500, currency: 'egp' },
  { id: 'p1400', goen: 1400, bonus: 200, cents: 29000, currency: 'egp' },
];

// ---------------------------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------------------------

export interface PaymobConfig {
  secretKey: string;
  publicKey: string;
  hmacSecret: string;
  integrationIds: number[];
  apiKey: string | null;
  support: string;
  /** test keys: no real money */
  test: boolean;
}

export type PaymobProblem = 'secret_key' | 'public_key' | 'key_mode' | 'hmac_secret' | 'integration_ids' | 'support_email' | 'store';

const PAYMOB_VARS = ['PAYMOB_SECRET_KEY', 'PAYMOB_PUBLIC_KEY', 'PAYMOB_HMAC_SECRET', 'PAYMOB_INTEGRATION_IDS'];

/** Paymob sells the packs as soon as one of its settings is there (until all are, the shop is off and says what is missing). */
export const paymobWanted = (env: Record<string, string | undefined>): boolean => PAYMOB_VARS.some((k) => !!env[k]?.trim());

const modeOf = (key: string): 'test' | 'live' | null => (/(^|_)test_/.test(key) ? 'test' : /(^|_)live_/.test(key) ? 'live' : null);

export function paymobConfig(env: Record<string, string | undefined>): { config: PaymobConfig | null; problem: PaymobProblem | null } {
  const secretKey = envValue(env, 'PAYMOB_SECRET_KEY');
  const publicKey = envValue(env, 'PAYMOB_PUBLIC_KEY');
  const hmacSecret = envValue(env, 'PAYMOB_HMAC_SECRET');
  const ids = envValue(env, 'PAYMOB_INTEGRATION_IDS').split(/[\s,;]+/).filter(Boolean);
  const integrationIds = ids.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  const support = envValue(env, 'GOEN_SUPPORT_EMAIL');
  const fail = (problem: PaymobProblem) => ({ config: null, problem });
  // the public key pasted as the secret one (or the other way round) is the usual slip
  if (!/^[A-Za-z0-9_]{16,}$/.test(secretKey) || /(^|_)pk_/.test(secretKey)) return fail('secret_key');
  if (!/^[A-Za-z0-9_]{16,}$/.test(publicKey) || /(^|_)sk_/.test(publicKey)) return fail('public_key');
  const sm = modeOf(secretKey);
  const pm = modeOf(publicKey);
  if (sm && pm && sm !== pm) return fail('key_mode');
  if (hmacSecret.length < 16 || /\s/.test(hmacSecret)) return fail('hmac_secret');
  if (ids.length === 0 || integrationIds.length !== ids.length) return fail('integration_ids');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support)) return fail('support_email');
  return {
    config: { secretKey, publicKey, hmacSecret, integrationIds, apiKey: envValue(env, 'PAYMOB_API_KEY') || null, support, test: sm === 'test' || pm === 'test' },
    problem: null,
  };
}

/** The recovery codes' secret: GOEN_SECRET, else one made from the Paymob key (so a test-mode code never opens a live account). */
export function paymobSecretOf(env: Record<string, string | undefined>, cfg: PaymobConfig): string {
  const own = (env.GOEN_SECRET ?? '').trim();
  return own.length >= 16 ? own : createHmac('sha256', cfg.secretKey).update('lw-goen-code-v1').digest('hex');
}

// ---------------------------------------------------------------------------------------------------------------
// Accounts, recovery codes and references
// ---------------------------------------------------------------------------------------------------------------

const ACCT = /^[0-9A-HJKMNP-TV-Z]{16}$/;

/** An account: 10 random bytes (16 base32 characters). It exists in the store only once something is paid. */
export const newAccount = (rand: (n: number) => Uint8Array = randomBytes): string => b32(rand(10));

const acctMac = (acct: string, secret: string, test: boolean) => b32(createHmac('sha256', secret).update(`goen-acct|${test ? 'test' : 'live'}|${acct}`).digest().subarray(0, 5));

/** The account and 40 bits of HMAC, in six groups of four: XXXX-XXXX-XXXX-XXXX-XXXX-XXXX. */
export function acctCode(acct: string, secret: string, test: boolean): string {
  if (!ACCT.test(acct)) throw new Error('not an account');
  return `${acct}${acctMac(acct, secret, test)}`.match(/.{4}/g)!.join('-');
}

/** The account of a recovery code typed by a person, or null (a Stripe code, a code from the other mode or a changed one included). */
export function acctOf(code: unknown, secret: string, test: boolean): string | null {
  if (typeof code !== 'string' || code.length > 120) return null;
  const clean = cleanCode(code);
  if (clean.length !== 24) return null;
  const acct = clean.slice(0, 16);
  if (!ACCT.test(acct)) return null;
  const want = Buffer.from(acctMac(acct, secret, test));
  const got = Buffer.from(clean.slice(16));
  return want.length === got.length && timingSafeEqual(want, got) ? acct : null;
}

/** Our reference for one purchase (Paymob's `special_reference`, its merchant order id): the account, the pack, 40 random bits. */
export const makeRef = (acct: string, pack: string, nonce: string): string => `lw-${acct}-${pack}-${nonce}`;

export function parseRef(ref: unknown): { acct: string; pack: string } | null {
  if (typeof ref !== 'string') return null;
  const m = ref.match(/^lw-([0-9A-HJKMNP-TV-Z]{16})-(p\d{1,6})-[0-9A-HJKMNP-TV-Z]{8}$/);
  return m ? { acct: m[1]!, pack: m[2]! } : null;
}

// ---------------------------------------------------------------------------------------------------------------
// The callback: its HMAC, what it says
// ---------------------------------------------------------------------------------------------------------------

/** The transaction's fields Paymob signs, in its order (concatenated with nothing between them, SHA-512 with the HMAC secret, hex). */
export const HMAC_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order.id',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

const field = (o: Obj, path: string): unknown => {
  // `order` is an object in the server's callback and a bare id in some of Paymob's other payloads
  if (path === 'order.id' && (typeof o.order === 'number' || typeof o.order === 'string')) return o.order;
  return path.split('.').reduce<unknown>((v, k) => obj(v)[k], o);
};

const text = (v: unknown, nullAs: string): string => (v === null || v === undefined || typeof v === 'object' ? nullAs : String(v));

export const hmacString = (o: Obj, nullAs = ''): string => HMAC_FIELDS.map((f) => text(field(o, f), nullAs)).join('');

export const hmacOf = (o: Obj, secret: string, nullAs = ''): string => createHmac('sha512', secret).update(hmacString(o, nullAs)).digest('hex');

/** Whether Paymob signed this transaction. A field Paymob sends empty (null) is read the ways Paymob may have joined it. */
export function hmacOk(o: Obj, given: unknown, secret: string): boolean {
  if (typeof given !== 'string' || !/^[0-9a-f]{128}$/i.test(given)) return false;
  const want = Buffer.from(given.toLowerCase(), 'hex');
  for (const nullAs of ['', 'null', 'None']) {
    if (timingSafeEqual(Buffer.from(hmacOf(o, secret, nullAs), 'hex'), want)) return true;
  }
  return false;
}

/** The reference of the purchase a transaction belongs to (the order's merchant order id, else the extras we sent). */
export function refOf(o: Obj): string | null {
  const order = obj(o.order);
  for (const v of [order.merchant_order_id, o.merchant_order_id, obj(obj(o.payment_key_claims).extra).ref, obj(o.extras).ref]) if (typeof v === 'string' && v) return v;
  return null;
}

export interface PaidPack {
  acct: string;
  ref: string;
  pack: Pack;
  txn: string;
  at: number;
}

/**
 * The pack a transaction pays for, or null: a completed sale (not pending, not an authorisation, a refund or a void, no error) of one of
 * our references, for exactly that pack's price in pounds. `expected` is the reference asked about when the transaction carries none.
 */
export function paidPack(o: Obj, packs: readonly Pack[], expected?: string): PaidPack | null {
  if (o.success !== true || o.pending === true || o.error_occured === true) return null;
  if (o.is_auth === true || o.is_voided === true || o.is_refunded === true || o.is_void === true || o.is_refund === true) return null;
  if (Number(o.refunded_amount_cents) > 0) return null;
  const ref = refOf(o) ?? expected ?? null;
  if (expected && ref !== expected) return null;
  const p = parseRef(ref);
  const pack = p && packs.find((x) => x.id === p.pack);
  if (!p || !pack || !ref) return null;
  if (Number(o.amount_cents) !== pack.cents || String(o.currency ?? '').toUpperCase() !== 'EGP') return null;
  const txn = String(o.id ?? '');
  if (!/^\d{1,20}$/.test(txn)) return null;
  const at = typeof o.created_at === 'string' ? Date.parse(o.created_at) : NaN;
  return { acct: p.acct, ref, pack, txn, at: Number.isFinite(at) ? at : 0 };
}

/** The transactions a callback says were taken back: the transaction itself when refunded or voided, the parent of a refund made apart. */
export function refundedTxns(o: Obj): string[] {
  const out: string[] = [];
  if (o.is_refunded === true || o.is_voided === true || Number(o.refunded_amount_cents) > 0) out.push(String(o.id ?? ''));
  if ((o.is_refund === true || o.is_void === true) && o.parent_transaction !== null && o.parent_transaction !== undefined) out.push(String(o.parent_transaction));
  return out.filter((s) => /^\d{1,20}$/.test(s));
}

export const storedCredit = (p: PaidPack, now: number): StoredCredit => ({
  id: `pm_${p.txn}`,
  txn: p.txn,
  ref: p.ref,
  goen: p.pack.goen,
  pack: p.pack.id,
  at: p.at || now,
  cents: p.pack.cents,
  currency: p.pack.currency,
  refunded: false,
});

const walletCredit = (c: StoredCredit): Credit => ({ id: c.id, goen: c.goen, pack: c.pack, at: c.at, cents: c.cents, currency: c.currency, refunded: c.refunded });

// ---------------------------------------------------------------------------------------------------------------
// Paymob's API
// ---------------------------------------------------------------------------------------------------------------

export class PaymobError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function paymobCall(fetchFn: Fetch, path: string, init: { method: string; headers: Record<string, string>; body?: string }): Promise<Obj> {
  let res: Awaited<ReturnType<Fetch>>;
  try {
    res = await fetchFn(`${PAYMOB_BASE}${path}`, init);
  } catch {
    throw new PaymobError(0, 'network');
  }
  const body = obj(await res.json().catch(() => ({})));
  // what Paymob says is wrong (a field, a key) goes to the server's log: the owner's hint; it holds nothing secret
  if (!res.ok) throw new PaymobError(res.status, JSON.stringify(body).slice(0, 300));
  return body;
}

/** What the server asks Paymob for one pack. The player gives no personal details: the receipt goes to the game's support address. */
export function intentionBody(pack: Pack, ref: string, cfg: PaymobConfig, origin: string): Obj {
  return {
    amount: pack.cents,
    currency: 'EGP',
    payment_methods: cfg.integrationIds,
    items: [{ name: `${pack.goen} Goen`, amount: pack.cents, description: 'Goen for Language World: journeys, seasons and looks. Never yen or lesson progress.', quantity: 1 }],
    billing_data: {
      first_name: 'NA',
      last_name: 'NA',
      email: cfg.support,
      phone_number: 'NA',
      apartment: 'NA',
      floor: 'NA',
      street: 'NA',
      building: 'NA',
      city: 'NA',
      state: 'NA',
      country: 'EGY',
    },
    special_reference: ref,
    extras: { lw: 1, ref, pack: pack.id, goen: pack.goen },
    notification_url: `${origin}/api/goen?paymob=hook`,
    redirection_url: `${origin}/?goen_back=1`,
    expiration: 3600,
  };
}

export const checkoutUrl = (publicKey: string, clientSecret: string): string =>
  `${PAYMOB_BASE}/unifiedcheckout/?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(clientSecret)}`;

let token: { key: string; value: string; until: number } | null = null;
export const resetPaymobToken = (): void => {
  token = null;
};

async function authToken(apiKey: string, fetchFn: Fetch, now: number): Promise<string> {
  if (token && token.key === apiKey && token.until > now) return token.value;
  const body = await paymobCall(fetchFn, '/api/auth/tokens', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: apiKey }) });
  if (typeof body.token !== 'string' || !body.token) throw new PaymobError(502, 'no token');
  token = { key: apiKey, value: body.token, until: now + 50 * 60_000 };
  return body.token;
}

/** Paymob's own word on a purchase (by our reference) when its callback is late: the transaction, or the order's transactions. */
export async function inquire(ref: string, apiKey: string, fetchFn: Fetch, now: number): Promise<Obj[]> {
  const t = await authToken(apiKey, fetchFn, now);
  const body = await paymobCall(fetchFn, '/api/ecommerce/orders/transaction_inquiry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify({ auth_token: t, merchant_order_id: ref }),
  });
  const list = Array.isArray(body.transactions) ? body.transactions.map(obj) : [body];
  return list.filter((x) => x.id !== undefined && x.id !== null);
}

// ---------------------------------------------------------------------------------------------------------------
// The handler (api/goen.ts sends here when Paymob is set up)
// ---------------------------------------------------------------------------------------------------------------

export interface PaymobDeps {
  /** where Paymob sends the player and its callback */
  origin: string;
  fetchFn: Fetch;
  /** the store; made from the env's Redis when not given */
  store?: GoenStore | null;
  query: URLSearchParams;
  now: number;
  rand: (n: number) => Uint8Array;
  log: (msg: string) => void;
}

export async function handlePaymob(method: string, body: unknown, env: Record<string, string | undefined>, d: PaymobDeps): Promise<Reply> {
  const { config: cfg, problem: settingsProblem } = paymobConfig(env);
  const redis = redisEnvOf(env);
  const store = cfg ? (d.store ?? (redis ? upstashStore(redis, `lw:goen:${cfg.test ? 'test' : 'live'}`, d.fetchFn) : null)) : null;
  const problem: PaymobProblem | null = settingsProblem ?? (store ? null : 'store');
  const on = !!cfg && !!store && !problem;
  if (method === 'GET') {
    return {
      status: 200,
      body: {
        enabled: on,
        test: cfg?.test ?? false,
        provider: 'paymob',
        packs: on ? PAYMOB_PACKS.map(({ id, goen, bonus, cents, currency }) => ({ id, goen, bonus, cents, currency })) : [],
        ...(on ? { support: cfg!.support } : {}),
        ...(problem ? { problem } : {}),
      },
    };
  }
  if (method !== 'POST') return { status: 405, body: { error: 'method' } };
  if (!on || !cfg || !store) return { status: 503, body: { error: 'off' } };
  const secret = paymobSecretOf(env, cfg);
  const b = obj(body);
  try {
    if (d.query.get('paymob') === 'hook') return await callback(b, cfg, store, d);
    if (b.a === 'checkout') {
      const pack = PAYMOB_PACKS.find((p) => p.id === b.pack);
      if (!pack) return { status: 400, body: { error: 'pack' } };
      let acct: string;
      if (b.code === undefined || b.code === null) acct = newAccount(d.rand);
      else {
        const known = acctOf(b.code, secret, cfg.test);
        if (!known) return { status: 401, body: { error: 'code' } };
        acct = known;
      }
      const ref = makeRef(acct, pack.id, b32(d.rand(5)));
      const intention = await paymobCall(d.fetchFn, '/v1/intention/', {
        method: 'POST',
        headers: { Authorization: `Token ${cfg.secretKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(intentionBody(pack, ref, cfg, d.origin)),
      });
      const clientSecret = typeof intention.client_secret === 'string' ? intention.client_secret : '';
      if (!clientSecret) throw new PaymobError(502, 'no client_secret');
      return { status: 200, body: { url: checkoutUrl(cfg.publicKey, clientSecret), ref } };
    }
    if (b.a === 'claim') {
      const p = parseRef(b.ref);
      if (!p) return { status: 400, body: { error: 'ref' } };
      const ref = b.ref as string;
      let credits = await store.credits(p.acct);
      if (!credits.some((c) => c.ref === ref) && cfg.apiKey) {
        // the callback is late (or was lost): ask Paymob itself
        const found = await inquire(ref, cfg.apiKey, d.fetchFn, d.now).catch((e: Error) => {
          d.log(`paymob inquiry: ${e.message}`);
          return [] as Obj[];
        });
        for (const t of found) {
          const paid = paidPack(t, PAYMOB_PACKS, ref);
          if (paid) await store.addCredit(paid.acct, storedCredit(paid, d.now));
          for (const txn of refundedTxns(t)) await store.refund(txn);
        }
        credits = await store.credits(p.acct);
      }
      if (!credits.some((c) => c.ref === ref)) return { status: 409, body: { error: 'unpaid' } };
      return { status: 200, body: { code: acctCode(p.acct, secret, cfg.test), wallet: walletOf(credits.map(walletCredit), await store.meta(p.acct)) } };
    }
    const acct = acctOf(b.code, secret, cfg.test);
    if (!acct) return { status: 401, body: { error: 'code' } };
    const credits = (await store.credits(acct)).map(walletCredit);
    if (b.a === 'wallet') return { status: 200, body: { wallet: walletOf(credits, await store.meta(acct)) } };
    if (b.a === 'spend') {
      let r: { accepted: string[]; rejected: string[] } = { accepted: [], rejected: [] };
      const meta = await store.updateMeta(acct, (m) => {
        const x = applySpends(m, credits, Array.isArray(b.items) ? b.items : []);
        r = x;
        return x.meta;
      });
      return { status: 200, body: { wallet: walletOf(credits, meta), accepted: r.accepted, rejected: r.rejected } };
    }
    return { status: 400, body: { error: 'action' } };
  } catch (e) {
    if (e instanceof PaymobError) {
      d.log(`paymob ${e.status}: ${e.message}`);
      return { status: 502, body: { error: 'paymob' } };
    }
    if (e instanceof StoreError) {
      d.log(`goen store: ${e.message}`);
      return { status: 503, body: { error: e.message === 'busy' ? 'busy' : 'store' } };
    }
    throw e;
  }
}

/** Paymob's transaction processed callback: signed or refused; a paid pack is credited once, a refund or a void taken back. */
async function callback(b: Obj, cfg: PaymobConfig, store: GoenStore, d: PaymobDeps): Promise<Reply> {
  const o = obj(b.obj);
  const given = d.query.get('hmac') ?? (typeof b.hmac === 'string' ? b.hmac : null);
  if (!hmacOk(o, given, cfg.hmacSecret)) {
    d.log('paymob callback refused: the HMAC does not match');
    return { status: 401, body: { error: 'hmac' } };
  }
  if (typeof b.type === 'string' && b.type !== 'TRANSACTION') return { status: 200, body: { ok: true } };
  for (const txn of refundedTxns(o)) await store.refund(txn);
  const paid = paidPack(o, PAYMOB_PACKS);
  if (paid) await store.addCredit(paid.acct, storedCredit(paid, d.now));
  return { status: 200, body: { ok: true } };
}
