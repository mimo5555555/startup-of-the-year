// Goen packs in Egyptian pounds with Paymob (api/_lib/paymob.ts, api/_lib/goenstore.ts, routed by api/goen.ts) against a fake Paymob and
// a fake Upstash: the settings (each missing one named, nothing secret echoed); the recovery codes (typed leniently, a changed one, another
// mode's or a Stripe one refused); the callback's HMAC in Paymob's field order; checkout (the server's price, no personal details, our
// reference, the Unified Checkout page); the callback crediting a paid pack once and refunds taking it back, everything else ignored;
// claim (paid, unpaid, or asked of Paymob when the callback is late); wallet and spend as with Stripe; the store over Upstash's REST API.
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler, { handle, type Fetch } from '../../../api/goen';
import { memoryStore, redisEnvOf, upstashStore, type GoenStore } from '../../../api/_lib/goenstore';
import {
  HMAC_FIELDS,
  PAYMOB_PACKS,
  acctCode,
  acctOf,
  hmacOf,
  hmacOk,
  hmacString,
  makeRef,
  paidPack,
  parseRef,
  paymobConfig,
  refundedTxns,
  resetPaymobToken,
} from '../../../api/_lib/paymob';

const SECRET = 'g'.repeat(32);
const HMAC_SECRET = 'HMACSECRET0123456789ABCDEF';
const ENV = {
  PAYMOB_SECRET_KEY: 'egy_sk_test_0123456789abcdef0123456789abcdef',
  PAYMOB_PUBLIC_KEY: 'egy_pk_test_ABCDEFGHIJ0123456789',
  PAYMOB_HMAC_SECRET: HMAC_SECRET,
  PAYMOB_INTEGRATION_IDS: '4569876, 4569877',
  GOEN_SUPPORT_EMAIL: 'help@game.example',
  GOEN_SECRET: SECRET,
};
const ORIGIN = 'https://game.example';
const ACCT = '0123456789ABCDEF';

/** bytes that are never random: 0, 1, 2, … */
function counter() {
  let i = 0;
  return (n: number) => Uint8Array.from({ length: n }, () => i++ & 255);
}

type Call = { method: string; url: string; headers: Record<string, string>; body?: unknown };

/** Paymob: the intention, the auth token and the transaction inquiry; `inquiry` answers by reference */
function fakePaymob(opts: { fail?: number; inquiry?: (ref: string) => unknown } = {}) {
  const calls: Call[] = [];
  const fetchFn: Fetch = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method: init.method, url, headers: init.headers, ...(body !== undefined ? { body } : {}) });
    const reply = (b: unknown, status = 200) => ({ ok: status < 400, status, json: async () => b });
    const path = new URL(url).pathname;
    if (path === '/v1/intention/') {
      if (opts.fail) return reply({ billing_data: { phone_number: ['This field is required.'] } }, opts.fail);
      return reply({ id: 'pi_test_1', intention_order_id: 777, client_secret: 'egy_csk_test_abc/def', status: 'intended', confirmed: false });
    }
    if (path === '/api/auth/tokens') return reply({ token: `tok-${calls.length}` });
    if (path === '/api/ecommerce/orders/transaction_inquiry') return reply(opts.inquiry?.((body as { merchant_order_id: string }).merchant_order_id) ?? { detail: 'not found' }, opts.inquiry ? 200 : 404);
    return reply({ detail: 'unknown' }, 404);
  };
  return { calls, fetchFn };
}

/** a paid transaction as Paymob's callback sends it */
function txn(ref: string, over: Record<string, unknown> = {}) {
  const pack = PAYMOB_PACKS.find((p) => p.id === parseRef(ref)?.pack) ?? PAYMOB_PACKS[1]!;
  return {
    id: 192038,
    pending: false,
    amount_cents: pack.cents,
    success: true,
    is_auth: false,
    is_capture: false,
    is_standalone_payment: true,
    is_voided: false,
    is_refunded: false,
    is_3d_secure: true,
    integration_id: 4569876,
    has_parent_transaction: false,
    order: { id: 777, merchant_order_id: ref, amount_cents: pack.cents },
    created_at: '2026-12-05T13:39:44.719228',
    currency: 'EGP',
    error_occured: false,
    owner: 302852,
    source_data: { pan: '2346', type: 'card', sub_type: 'MasterCard' },
    ...over,
  };
}
const signed = (o: Record<string, unknown>, secret = HMAC_SECRET) => hmacOf(o, secret);

describe('Paymob: the settings', () => {
  it('takes over the shop with any PAYMOB_* setting and names the first one missing; nothing secret goes out', async () => {
    const get = async (env: Record<string, string>, store: GoenStore | null = memoryStore()) => (await handle('GET', null, env, ORIGIN, fakePaymob().fetchFn, { store })).body as Record<string, unknown>;
    // nothing of Paymob: still Stripe's shop
    expect(await get({})).not.toHaveProperty('provider');
    const cases: Array<[Record<string, string>, string]> = [
      [{ ...ENV, PAYMOB_SECRET_KEY: '' }, 'secret_key'],
      [{ ...ENV, PAYMOB_SECRET_KEY: ENV.PAYMOB_PUBLIC_KEY }, 'secret_key'],
      [{ ...ENV, PAYMOB_PUBLIC_KEY: ENV.PAYMOB_SECRET_KEY }, 'public_key'],
      [{ ...ENV, PAYMOB_PUBLIC_KEY: 'egy_pk_live_ABCDEFGHIJ0123456789' }, 'key_mode'],
      [{ ...ENV, PAYMOB_HMAC_SECRET: 'short' }, 'hmac_secret'],
      [{ ...ENV, PAYMOB_INTEGRATION_IDS: '' }, 'integration_ids'],
      [{ ...ENV, PAYMOB_INTEGRATION_IDS: '4569876, card' }, 'integration_ids'],
      [{ ...ENV, GOEN_SUPPORT_EMAIL: '' }, 'support_email'],
    ];
    for (const [env, problem] of cases) {
      const body = await get(env);
      expect(body, problem).toMatchObject({ enabled: false, provider: 'paymob', packs: [], problem });
      expect(JSON.stringify(body)).not.toMatch(/0123456789abcdef|HMACSECRET/);
    }
    expect(await get(ENV, null)).toMatchObject({ enabled: false, problem: 'store' });
    const on = await get(ENV);
    expect(on).toEqual({
      enabled: true,
      test: true,
      provider: 'paymob',
      support: 'help@game.example',
      packs: [
        { id: 'p120', goen: 120, bonus: 0, cents: 2900, currency: 'egp' },
        { id: 'p650', goen: 650, bonus: 50, cents: 14500, currency: 'egp' },
        { id: 'p1400', goen: 1400, bonus: 200, cents: 29000, currency: 'egp' },
      ],
    });
    expect(JSON.stringify(on)).not.toMatch(/sk_|HMACSECRET|4569876/);
    // pasted with quotes, a name in front or a line break: still read
    expect(paymobConfig({ ...ENV, PAYMOB_SECRET_KEY: `PAYMOB_SECRET_KEY="${ENV.PAYMOB_SECRET_KEY}"\n` }).config?.secretKey).toBe(ENV.PAYMOB_SECRET_KEY);
    expect(paymobConfig({ ...ENV, PAYMOB_INTEGRATION_IDS: ' 1;2 3 ' }).config?.integrationIds).toEqual([1, 2, 3]);
    expect(paymobConfig({ ...ENV, PAYMOB_SECRET_KEY: 'egy_sk_live_0123456789abcdef', PAYMOB_PUBLIC_KEY: 'egy_pk_live_0123456789abcdef' }).config?.test).toBe(false);
    // off: every purchase call is refused
    expect((await handle('POST', { a: 'checkout', pack: 'p120' }, { ...ENV, GOEN_SUPPORT_EMAIL: '' }, ORIGIN, fakePaymob().fetchFn, { store: memoryStore() })).status).toBe(503);
  });

  it('prices every pack in piasters, the bonus exactly what the smallest pack’s rate gives', () => {
    const [small] = PAYMOB_PACKS;
    for (const p of PAYMOB_PACKS) {
      expect(p.currency).toBe('egp');
      expect(p.goen - p.bonus).toBe((p.cents / small!.cents) * small!.goen);
    }
  });
});

describe('Paymob: recovery codes and references', () => {
  it('a code gives its account back, typed any way, and refuses a change, the other mode, another secret or a Stripe code', () => {
    const code = acctCode(ACCT, SECRET, true);
    expect(code).toMatch(/^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/);
    expect(acctOf(code, SECRET, true)).toBe(ACCT);
    expect(acctOf(` ${code.toLowerCase().replace(/-/g, ' ')} `, SECRET, true)).toBe(ACCT);
    expect(acctOf(code.replace(/0/g, 'O'), SECRET, true)).toBe(ACCT);
    const flip = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    expect(acctOf(flip, SECRET, true)).toBeNull();
    expect(acctOf(code, SECRET, false)).toBeNull();
    expect(acctOf(code, 'h'.repeat(32), true)).toBeNull();
    expect(acctOf('C5N3-4D9F-AXRK-XA00-1234-5678-9ABC', SECRET, true)).toBeNull();
    expect(acctOf(42, SECRET, true)).toBeNull();
    expect(() => acctCode('not-an-account', SECRET, true)).toThrow();
  });

  it('a reference names the account and the pack, with a random tail', () => {
    const ref = makeRef(ACCT, 'p650', 'ABCDEFGH');
    expect(ref).toBe(`lw-${ACCT}-p650-ABCDEFGH`);
    expect(parseRef(ref)).toEqual({ acct: ACCT, pack: 'p650' });
    for (const bad of [`lw-${ACCT}-p650`, `lw-${ACCT}-p650-ABCDEFG`, `lw-${ACCT.toLowerCase()}-p650-ABCDEFGH`, `xx-${ACCT}-p650-ABCDEFGH`, 7, null])
      expect(parseRef(bad), String(bad)).toBeNull();
  });
});

describe("Paymob: the callback's HMAC", () => {
  it('joins the 20 fields in Paymob’s order, booleans as true/false, the nested ones by path', () => {
    expect(HMAC_FIELDS).toHaveLength(20);
    const o = txn('x', { amount_cents: 100, created_at: '2020-03-25T18:39:44.719228' });
    const s = hmacString(o);
    // the start and the end of Paymob's own worked example
    expect(s.startsWith('1002020-03-25T18:39:44.719228EGPfalsefalse')).toBe(true);
    expect(s.endsWith('MasterCardcardtrue')).toBe(true);
    expect(s).toBe(
      ['100', '2020-03-25T18:39:44.719228', 'EGP', 'false', 'false', '192038', '4569876', 'true', 'false', 'false', 'false', 'true', 'false', '777', '302852', 'false', '2346', 'MasterCard', 'card', 'true'].join(''),
    );
    // the order as a bare id reads the same
    expect(hmacString({ ...o, order: 777 })).toBe(s);
  });

  it('accepts Paymob’s signature (any case) and refuses a changed field, another secret or junk', () => {
    const o = txn(makeRef(ACCT, 'p650', 'ABCDEFGH'));
    const h = createHmac('sha512', HMAC_SECRET).update(hmacString(o)).digest('hex');
    expect(hmacOk(o, h, HMAC_SECRET)).toBe(true);
    expect(hmacOk(o, h.toUpperCase(), HMAC_SECRET)).toBe(true);
    expect(hmacOk({ ...o, amount_cents: 1 }, h, HMAC_SECRET)).toBe(false);
    expect(hmacOk({ ...o, success: false }, h, HMAC_SECRET)).toBe(false);
    expect(hmacOk(o, h, 'another-secret-0123456789')).toBe(false);
    for (const junk of [undefined, '', 'abc', h.slice(0, -2), `${h}00`]) expect(hmacOk(o, junk, HMAC_SECRET)).toBe(false);
    // an empty field is read however Paymob joined it
    const empty = { ...o, source_data: { pan: null, type: 'wallet', sub_type: null } };
    for (const nullAs of ['', 'null', 'None']) expect(hmacOk(empty, createHmac('sha512', HMAC_SECRET).update(hmacString(empty, nullAs)).digest('hex'), HMAC_SECRET)).toBe(true);
  });

  it('a paid pack is a completed sale of one of our references at exactly its price; refunds and voids name what they take back', () => {
    const ref = makeRef(ACCT, 'p650', 'ABCDEFGH');
    expect(paidPack(txn(ref), PAYMOB_PACKS)).toMatchObject({ acct: ACCT, ref, txn: '192038', pack: { id: 'p650', goen: 650 } });
    const nots: Array<[string, Record<string, unknown>]> = [
      ['failed', { success: false }],
      ['pending', { pending: true }],
      ['an error', { error_occured: true }],
      ['an authorisation', { is_auth: true }],
      ['refunded', { is_refunded: true }],
      ['voided', { is_voided: true }],
      ['a refund', { is_refund: true }],
      ['another price', { amount_cents: 100 }],
      ['dollars', { currency: 'USD' }],
      ['not ours', { order: { id: 1, merchant_order_id: 'order-123' } }],
      ['no pack', { order: { id: 1, merchant_order_id: makeRef(ACCT, 'p999', 'ABCDEFGH') } }],
      ['no id', { id: 'x' }],
    ];
    for (const [why, over] of nots) expect(paidPack(txn(ref, over), PAYMOB_PACKS), why).toBeNull();
    // asked about one reference: another one is not it; none at all is the one asked about
    expect(paidPack(txn(ref), PAYMOB_PACKS, makeRef(ACCT, 'p650', 'ZZZZZZZZ'))).toBeNull();
    expect(paidPack(txn(ref, { order: 777 }), PAYMOB_PACKS, ref)).toMatchObject({ ref });
    // the extras we sent, when the order has no merchant id
    expect(paidPack(txn(ref, { order: { id: 777 }, payment_key_claims: { extra: { ref } } }), PAYMOB_PACKS)).toMatchObject({ ref });
    expect(refundedTxns(txn(ref, { is_refunded: true }))).toEqual(['192038']);
    expect(refundedTxns(txn(ref, { is_voided: true }))).toEqual(['192038']);
    expect(refundedTxns(txn(ref, { id: 192099, is_refund: true, has_parent_transaction: true, parent_transaction: 192038 }))).toEqual(['192038']);
    expect(refundedTxns(txn(ref))).toEqual([]);
  });
});

describe('Paymob: a purchase', () => {
  let store: ReturnType<typeof memoryStore>;
  let logs: string[];
  const opts = (over: Record<string, unknown> = {}) => ({ store, rand: counter(), now: 1_700_000_000_000, log: (m: string) => logs.push(m), ...over });
  const hook = async (o: Record<string, unknown>, sig: string | null = signed(o), env: Record<string, string> = ENV, extra: Record<string, unknown> = {}) =>
    handle('POST', { type: 'TRANSACTION', obj: o, ...extra }, env, ORIGIN, fakePaymob().fetchFn, opts({ query: new URLSearchParams(sig === null ? 'paymob=hook' : `paymob=hook&hmac=${sig}`) }));

  beforeEach(() => {
    store = memoryStore();
    logs = [];
    resetPaymobToken();
  });

  it('checkout asks Paymob for the server’s price, with no personal details and our reference, and sends the player to Unified Checkout', async () => {
    const pm = fakePaymob();
    const r = await handle('POST', { a: 'checkout', pack: 'p650', cents: 1 }, ENV, ORIGIN, pm.fetchFn, opts());
    expect(r.status).toBe(200);
    const { url, ref } = r.body as { url: string; ref: string };
    expect(url).toBe(`https://accept.paymob.com/unifiedcheckout/?publicKey=${ENV.PAYMOB_PUBLIC_KEY}&clientSecret=egy_csk_test_abc%2Fdef`);
    expect(parseRef(ref)).toMatchObject({ pack: 'p650' });
    const call = pm.calls[0]!;
    expect(call.url).toBe('https://accept.paymob.com/v1/intention/');
    expect(call.headers.Authorization).toBe(`Token ${ENV.PAYMOB_SECRET_KEY}`);
    const sent = call.body as Record<string, any>;
    expect(sent).toMatchObject({
      amount: 14500,
      currency: 'EGP',
      payment_methods: [4569876, 4569877],
      items: [{ name: '650 Goen', amount: 14500, quantity: 1 }],
      special_reference: ref,
      extras: { lw: 1, ref, pack: 'p650', goen: 650 },
      notification_url: `${ORIGIN}/api/goen?paymob=hook`,
      redirection_url: `${ORIGIN}/?goen_back=1`,
    });
    // nothing about the player: placeholders, the receipt to the game's support address
    expect(sent.billing_data).toMatchObject({ first_name: 'NA', last_name: 'NA', phone_number: 'NA', email: 'help@game.example', country: 'EGY' });
    expect(sent.items.reduce((n: number, i: { amount: number; quantity: number }) => n + i.amount * i.quantity, 0)).toBe(sent.amount);
    // a player with a code buys into the same account; a bad code, an unknown pack are refused
    const code = acctCode(ACCT, SECRET, true);
    const again = await handle('POST', { a: 'checkout', pack: 'p120', code }, ENV, ORIGIN, pm.fetchFn, opts());
    expect(parseRef((again.body as { ref: string }).ref)).toEqual({ acct: ACCT, pack: 'p120' });
    expect((await handle('POST', { a: 'checkout', pack: 'p120', code: 'AAAA-BBBB-CCCC' }, ENV, ORIGIN, pm.fetchFn, opts())).status).toBe(401);
    expect((await handle('POST', { a: 'checkout', pack: 'p999' }, ENV, ORIGIN, pm.fetchFn, opts())).status).toBe(400);
    expect(pm.calls).toHaveLength(2);
  });

  it('a refused intention is a 502, with Paymob’s reason in the log and never the key', async () => {
    const r = await handle('POST', { a: 'checkout', pack: 'p120' }, ENV, ORIGIN, fakePaymob({ fail: 400 }).fetchFn, opts());
    expect(r).toEqual({ status: 502, body: { error: 'paymob' } });
    expect(logs.join()).toContain('phone_number');
    expect(logs.join()).not.toContain(ENV.PAYMOB_SECRET_KEY);
    const down: Fetch = async () => Promise.reject(new Error('ECONNRESET'));
    expect((await handle('POST', { a: 'checkout', pack: 'p120' }, ENV, ORIGIN, down, opts())).status).toBe(502);
  });

  it('the callback credits a paid pack once; claim then gives the code and the wallet; unpaid is 409', async () => {
    const ref = makeRef(ACCT, 'p650', 'ABCDEFGH');
    const claim = () => handle('POST', { a: 'claim', ref }, ENV, ORIGIN, fakePaymob().fetchFn, opts());
    expect(await claim()).toEqual({ status: 409, body: { error: 'unpaid' } });
    expect((await handle('POST', { a: 'claim', ref: 'lw-nope' }, ENV, ORIGIN, fakePaymob().fetchFn, opts())).status).toBe(400);
    const o = txn(ref);
    expect(await hook(o)).toEqual({ status: 200, body: { ok: true } });
    expect(await hook(o)).toEqual({ status: 200, body: { ok: true } });
    const r = await claim();
    expect(r.status).toBe(200);
    const body = r.body as { code: string; wallet: { credits: { id: string; goen: number; cents: number; currency: string }[]; left: number; refunded: string[] } };
    expect(acctOf(body.code, SECRET, true)).toBe(ACCT);
    expect(body.wallet.credits).toEqual([{ id: 'pm_192038', goen: 650, pack: 'p650', at: Date.parse('2026-12-05T13:39:44.719228'), cents: 14500, currency: 'egp' }]);
    expect(body.wallet).toMatchObject({ left: 650, refunded: [], spent: 0 });
    // the HMAC may come in the body too
    const o2 = txn(makeRef(ACCT, 'p120', 'BBBBBBBB'), { id: 192040 });
    expect((await hook(o2, null, ENV, { hmac: signed(o2) })).status).toBe(200);
    expect(store.dump().credits[ACCT]!.map((c) => c.id)).toEqual(['pm_192038', 'pm_192040']);
  });

  it('a callback not signed by Paymob changes nothing; one that is not a paid pack is thanked and ignored', async () => {
    const ref = makeRef(ACCT, 'p650', 'ABCDEFGH');
    const o = txn(ref);
    expect(await hook(o, signed(o, 'not-the-secret-0123456789'))).toEqual({ status: 401, body: { error: 'hmac' } });
    expect(await hook(o, null)).toEqual({ status: 401, body: { error: 'hmac' } });
    expect(await hook({ ...o, amount_cents: 100 }, signed(o))).toEqual({ status: 401, body: { error: 'hmac' } });
    for (const over of [{ amount_cents: 100 }, { currency: 'USD' }, { pending: true }, { success: false }, { order: { id: 1, merchant_order_id: 'shop-42' } }]) {
      const x = txn(ref, over);
      expect((await hook(x)).status).toBe(200);
    }
    const token = { ...o, id: 192050 };
    expect((await handle('POST', { type: 'TOKEN', obj: token }, ENV, ORIGIN, fakePaymob().fetchFn, opts({ query: new URLSearchParams(`paymob=hook&hmac=${signed(token)}`) }))).status).toBe(200);
    expect(store.dump().credits).toEqual({});
    expect(logs.filter((l) => l.includes('HMAC'))).toHaveLength(3);
  });

  it('a refund or a void takes the pack back, whether Paymob marks the payment or sends the refund apart', async () => {
    const code = acctCode(ACCT, SECRET, true);
    const wallet = async () => ((await handle('POST', { a: 'wallet', code }, ENV, ORIGIN, fakePaymob().fetchFn, opts())).body as { wallet: { refunded: string[]; left: number } }).wallet;
    const a = txn(makeRef(ACCT, 'p650', 'AAAAAAAA'), { id: 1001 });
    const b = txn(makeRef(ACCT, 'p120', 'BBBBBBBB'), { id: 1002 });
    const c = txn(makeRef(ACCT, 'p120', 'CCCCCCCC'), { id: 1003 });
    for (const x of [a, b, c]) await hook(x);
    expect(await wallet()).toMatchObject({ refunded: [], left: 890 });
    await hook({ ...a, is_refunded: true });
    await hook(txn(makeRef(ACCT, 'p120', 'BBBBBBBB'), { id: 1099, is_refund: true, has_parent_transaction: true, parent_transaction: 1002, amount_cents: 2900 }));
    await hook({ ...c, is_voided: true });
    expect(await wallet()).toMatchObject({ refunded: ['pm_1001', 'pm_1002', 'pm_1003'], left: 0 });
    // a refund for something never credited is thanked and ignored
    expect((await hook(txn(makeRef(ACCT, 'p120', 'DDDDDDDD'), { id: 5555, is_refunded: true }))).status).toBe(200);
  });

  it('claim asks Paymob itself when the callback is late (with PAYMOB_API_KEY), the token kept a while', async () => {
    const ref = makeRef(ACCT, 'p1400', 'ABCDEFGH');
    const env = { ...ENV, PAYMOB_API_KEY: 'api-key-0123456789' };
    const pm = fakePaymob({ inquiry: (r) => (r === ref ? txn(ref, { id: 2001 }) : { detail: 'not found' }) });
    const r = await handle('POST', { a: 'claim', ref }, env, ORIGIN, pm.fetchFn, opts());
    expect(r.status).toBe(200);
    expect((r.body as { wallet: { left: number } }).wallet.left).toBe(1400);
    expect(pm.calls.map((c) => new URL(c.url).pathname)).toEqual(['/api/auth/tokens', '/api/ecommerce/orders/transaction_inquiry']);
    expect(pm.calls[0]!.body).toEqual({ api_key: 'api-key-0123456789' });
    expect(pm.calls[1]!.headers.Authorization).toBe('Bearer tok-1');
    expect(pm.calls[1]!.body).toMatchObject({ merchant_order_id: ref });
    // already credited: Paymob is not asked again; another reference asks without a new token
    await handle('POST', { a: 'claim', ref }, env, ORIGIN, pm.fetchFn, opts());
    expect(pm.calls).toHaveLength(2);
    const other = makeRef(ACCT, 'p120', 'ZZZZZZZZ');
    expect((await handle('POST', { a: 'claim', ref: other }, env, ORIGIN, pm.fetchFn, opts())).status).toBe(409);
    expect(pm.calls.map((c) => new URL(c.url).pathname).slice(2)).toEqual(['/api/ecommerce/orders/transaction_inquiry']);
    // an answer for another reference, or an order's list of transactions
    const wrong = fakePaymob({ inquiry: () => txn(makeRef(ACCT, 'p120', 'YYYYYYYY'), { id: 2002 }) });
    expect((await handle('POST', { a: 'claim', ref: makeRef(ACCT, 'p120', 'XXXXXXXX') }, env, ORIGIN, wrong.fetchFn, opts())).status).toBe(409);
    const ref3 = makeRef(ACCT, 'p120', 'WWWWWWWW');
    const listed = fakePaymob({ inquiry: () => ({ id: 777, transactions: [txn(ref3, { id: 2003, success: false }), txn(ref3, { id: 2004 })] }) });
    expect((await handle('POST', { a: 'claim', ref: ref3 }, env, ORIGIN, listed.fetchFn, opts())).status).toBe(200);
    expect(store.dump().credits[ACCT]!.map((c) => c.id)).toEqual(['pm_2001', 'pm_2004']);
  });

  it('wallet and spend as with Stripe: each report once, the once-items kept, never more than was bought', async () => {
    const code = acctCode(ACCT, SECRET, true);
    await hook(txn(makeRef(ACCT, 'p650', 'ABCDEFGH')));
    const items = [
      { id: 'goen:spend:journey_kyoto', itemId: 'journey_kyoto', paid: 250, keep: true },
      { id: 'goen:spend:omamori_streak:c1', itemId: 'omamori_streak', paid: 30, keep: false },
    ];
    const spend = (it: unknown[]) => handle('POST', { a: 'spend', code, items: it }, ENV, ORIGIN, fakePaymob().fetchFn, opts());
    expect((await spend(items)).body).toMatchObject({ accepted: items.map((i) => i.id), rejected: [], wallet: { spent: 280, own: ['journey_kyoto'], left: 370 } });
    expect((await spend(items)).body).toMatchObject({ wallet: { spent: 280 } });
    expect((await spend([{ id: 'big', itemId: 'kimono_momiji', paid: 400, keep: true }])).body).toMatchObject({ rejected: ['big'], wallet: { spent: 280 } });
    expect((await handle('POST', { a: 'wallet', code }, ENV, ORIGIN, fakePaymob().fetchFn, opts())).body).toMatchObject({ wallet: { spent: 280, left: 370, own: ['journey_kyoto'] } });
    expect((await handle('POST', { a: 'wallet', code: 'nope' }, ENV, ORIGIN, fakePaymob().fetchFn, opts())).status).toBe(401);
    expect((await handle('POST', { a: 'dance', code }, ENV, ORIGIN, fakePaymob().fetchFn, opts())).status).toBe(400);
    // a test-mode code means nothing to the live shop
    const live = { ...ENV, PAYMOB_SECRET_KEY: 'egy_sk_live_0123456789abcdef', PAYMOB_PUBLIC_KEY: 'egy_pk_live_0123456789abcdef' };
    expect((await handle('POST', { a: 'wallet', code }, live, ORIGIN, fakePaymob().fetchFn, opts())).status).toBe(401);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The store over Upstash's REST API
// ---------------------------------------------------------------------------------------------------------------

function fakeUpstash(token = 'redis-token') {
  const data = new Map<string, unknown>();
  const sent: unknown[][] = [];
  let down = false;
  const hash = (k: string) => {
    if (!data.has(k)) data.set(k, new Map<string, string>());
    return data.get(k) as Map<string, string>;
  };
  const fetchFn: Fetch = async (url, init) => {
    const reply = (b: unknown, status = 200) => ({ ok: status < 400, status, json: async () => b });
    if (down) throw new Error('ECONNREFUSED');
    if (url !== 'https://redis.example' || init.headers.Authorization !== `Bearer ${token}`) return reply({ error: 'Unauthorized' }, 401);
    const cmd = JSON.parse(init.body!) as (string | number)[];
    sent.push(cmd);
    const [name, key, ...rest] = cmd.map(String);
    switch (name) {
      case 'GET':
        return reply({ result: (data.get(key!) as string | undefined) ?? null });
      case 'SET': {
        if (rest.includes('NX') && data.has(key!)) return reply({ result: null });
        data.set(key!, rest[0]);
        return reply({ result: 'OK' });
      }
      case 'DEL':
        return reply({ result: data.delete(key!) ? 1 : 0 });
      case 'HSETNX': {
        const h = hash(key!);
        if (h.has(rest[0]!)) return reply({ result: 0 });
        h.set(rest[0]!, rest[1]!);
        return reply({ result: 1 });
      }
      case 'HSET':
        hash(key!).set(rest[0]!, rest[1]!);
        return reply({ result: 1 });
      case 'HGET':
        return reply({ result: hash(key!).get(rest[0]!) ?? null });
      case 'HGETALL':
        return reply({ result: [...hash(key!)].flat() });
      default:
        return reply({ error: `ERR unknown command '${name}'` }, 400);
    }
  };
  return { data, sent, fetchFn, setDown: (v: boolean) => (down = v) };
}

describe('the store over Upstash', () => {
  const REDIS = { url: 'https://redis.example', token: 'redis-token' };
  const credit = (txn: string, at: number) => ({ id: `pm_${txn}`, txn, ref: makeRef(ACCT, 'p120', 'ABCDEFGH'), goen: 120, pack: 'p120', at, cents: 2900, currency: 'egp', refunded: false });

  it('finds the Redis Vercel connected, under either name', () => {
    expect(redisEnvOf({ KV_REST_API_URL: 'https://redis.example/', KV_REST_API_TOKEN: ' t ' })).toEqual({ url: 'https://redis.example', token: 't' });
    expect(redisEnvOf({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' })).toEqual({ url: 'https://x.upstash.io', token: 't' });
    expect(redisEnvOf({ KV_REST_API_URL: 'redis://x', KV_REST_API_TOKEN: 't' })).toBeNull();
    expect(redisEnvOf({ KV_REST_API_URL: 'https://x.upstash.io' })).toBeNull();
  });

  it('keeps credits once each, oldest first, marks refunds, and changes the spends under a lock it lets go', async () => {
    const up = fakeUpstash();
    const s = upstashStore(REDIS, 'lw:goen:test', up.fetchFn, async () => {});
    expect(await s.credits(ACCT)).toEqual([]);
    expect(await s.addCredit(ACCT, credit('20', 2000))).toBe(true);
    expect(await s.addCredit(ACCT, credit('10', 1000))).toBe(true);
    expect(await s.addCredit(ACCT, { ...credit('10', 1000), goen: 9999 })).toBe(false);
    expect((await s.credits(ACCT)).map((c) => [c.id, c.goen])).toEqual([
      ['pm_10', 120],
      ['pm_20', 120],
    ]);
    expect(await s.refund('20')).toBe(ACCT);
    expect(await s.refund('99')).toBeNull();
    expect((await s.credits(ACCT)).map((c) => c.refunded)).toEqual([false, true]);
    const m = await s.updateMeta(ACCT, (x) => ({ ...x, spent: x.spent + 50, own: ['journey_kyoto'] }));
    expect(m).toEqual({ spent: 50, own: ['journey_kyoto'], seen: [] });
    expect(await s.meta(ACCT)).toEqual(m);
    expect([...up.data.keys()].filter((k) => k.includes('lock'))).toEqual([]);
    expect(up.sent.find((c) => c[0] === 'SET' && String(c[1]).includes('lock'))).toEqual(['SET', `lw:goen:test:lock:${ACCT}`, expect.any(String), 'NX', 'PX', 10000]);
    // every key under the shop's mode
    expect([...up.data.keys()].every((k) => k.startsWith('lw:goen:test:'))).toBe(true);
  });

  it('a lock held elsewhere is "busy" for the app to retry; Redis down or refusing is a store error', async () => {
    const up = fakeUpstash();
    up.data.set(`lw:goen:test:lock:${ACCT}`, 'someone');
    const s = upstashStore(REDIS, 'lw:goen:test', up.fetchFn, async () => {});
    await expect(s.updateMeta(ACCT, (x) => x)).rejects.toThrow('busy');
    const code = acctCode(ACCT, SECRET, true);
    const env = { ...ENV, KV_REST_API_URL: REDIS.url, KV_REST_API_TOKEN: REDIS.token };
    const both: Fetch = (url, init) => (url.startsWith('https://redis.example') ? up.fetchFn(url, init) : fakePaymob().fetchFn(url, init));
    const r = await handle('POST', { a: 'spend', code, items: [] }, env, ORIGIN, both, { log: () => {} });
    expect(r).toEqual({ status: 503, body: { error: 'busy' } });
    up.setDown(true);
    expect(await handle('POST', { a: 'wallet', code }, env, ORIGIN, both, { log: () => {} })).toEqual({ status: 503, body: { error: 'store' } });
    up.setDown(false);
    const refused = upstashStore({ ...REDIS, token: 'wrong' }, 'lw:goen:test', up.fetchFn);
    await expect(refused.credits(ACCT)).rejects.toThrow('Unauthorized');
  });
});

describe('the endpoint on Vercel', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reads Paymob's callback from the URL and keeps the pack in the project's Redis", async () => {
    const up = fakeUpstash();
    for (const [k, v] of Object.entries({ ...ENV, KV_REST_API_URL: 'https://redis.example', KV_REST_API_TOKEN: 'redis-token' })) vi.stubEnv(k, v);
    vi.stubGlobal('fetch', up.fetchFn);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const o = txn(makeRef(ACCT, 'p650', 'ABCDEFGH'));
    const res = { statusCode: 0, headers: {} as Record<string, string>, text: '', setHeader(k: string, v: string) { this.headers[k] = v; }, end(t: string) { this.text = t; } };
    const req = { method: 'POST', url: `/api/goen?paymob=hook&hmac=${signed(o)}`, headers: { host: 'game.example' }, body: { type: 'TRANSACTION', obj: o } };
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.text)).toEqual({ ok: true });
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(up.data.get(`lw:goen:test:tx:192038`)).toBe(ACCT);
    // a forged one is turned away and logged
    const bad = { ...req, url: `/api/goen?paymob=hook&hmac=${'0'.repeat(128)}` };
    await handler(bad as never, res as never);
    expect(res.statusCode).toBe(401);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('HMAC'));
  });
});
