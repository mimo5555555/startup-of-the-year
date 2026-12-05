// Goen packs in Egyptian pounds with Paymob (docs/GOEN.md "Stage 2 with Paymob") in the REAL UI at 360 px, English or Arabic (--ar), against
// the REAL server code (api/goen.ts `handle` -> api/_lib/paymob.ts) with an in-memory store, a fake Paymob and a stand-in for its Unified
// Checkout page. Paymob's transaction callback is signed with the HMAC secret the way Paymob signs it:
//   the shrine shows three packs in pounds (145 for 650), the Paymob line and the test card/wallet line -> buy 650 -> Paymob's page (the
//   server's price, no player details) -> paid (the callback) -> back in the game: Paymob's details cleaned from the address, +650 Goen with a
//   thank-you, the recovery code kept -> a spend with bought Goen is reported (250 spent, the once-item) -> Settings: the code, the receipt in
//   pounds, the refunds line with the support address -> a fresh device restores with the code: 400 Goen and the Kyoto Journey -> a failed
//   payment says nothing was charged -> a late callback: claimed when it comes -> a page closed before coming back: claimed when the game
//   opens again -> a refund made on Paymob takes that pack's Goen back and marks the receipt -> a younger player first meets the grown-up
//   check, then Paymob's page.
// After every step: no horizontal scroll, no console error, the Goen balance = its ledger, and the yen wallet never moved.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/goen-paymob.mjs [--ar]
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { assertNoConsoleErrors, assertNoHScroll, liveGame, onboard, openBlank, openSettings, start, BASE } from './_common.mjs';

register('./_tsresolve.mjs', import.meta.url);
const { handle } = await import('../../../api/goen.ts');
const { hmacOf, parseRef } = await import('../../../api/_lib/paymob.ts');
const { memoryStore } = await import('../../../api/_lib/goenstore.ts');

const t = await start('goen-paymob', { weekday: true });
const { page } = t;
const AR = t.arabic;
const T0 = Date.now();
const step = (m) => console.log(`• [${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
const ORIGIN = new URL(BASE).origin;
const HMAC_SECRET = 'E2EHMACSECRET0123456789ABCDEF';
const SUPPORT = 'help@game.example';
const ENV = {
  PAYMOB_SECRET_KEY: 'egy_sk_test_e2e0123456789abcdef0123456789',
  PAYMOB_PUBLIC_KEY: 'egy_pk_test_E2E0123456789ABCDEF',
  PAYMOB_HMAC_SECRET: HMAC_SECRET,
  PAYMOB_INTEGRATION_IDS: '4569876, 4569877',
  GOEN_SUPPORT_EMAIL: SUPPORT,
  GOEN_SECRET: 'e2e-secret-0123456789abcdef',
};
const store = memoryStore();
const serverLog = [];

// ---- a fake Paymob: only the intention is called while the game plays (no PAYMOB_API_KEY: claims wait for the callback) ----
const paymob = { intentions: new Map(), auth: [], n: 0, txn: 300000 };
const fakeFetch = async (url, init) => {
  const path = new URL(url).pathname;
  const reply = (b, status = 200) => ({ ok: status < 400, status, json: async () => b });
  if (path === '/v1/intention/' && init.method === 'POST') {
    const body = JSON.parse(init.body);
    paymob.auth.push(init.headers.Authorization);
    const cs = `egy_csk_test_e2e${++paymob.n}`;
    paymob.intentions.set(cs, { body, ref: body.special_reference, order: 9000 + paymob.n });
    return reply({ id: `pi_test_e2e${paymob.n}`, intention_order_id: 9000 + paymob.n, client_secret: cs, status: 'intended', confirmed: false });
  }
  return reply({ detail: 'not found' }, 404);
};

const claims = { n: 0 };
await page.route(`${ORIGIN}/api/goen`, async (route) => {
  const req = route.request();
  const body = req.method() === 'POST' ? JSON.parse(req.postData() ?? '{}') : null;
  if (body?.a === 'claim') claims.n++;
  const r = await handle(req.method(), body, ENV, ORIGIN, fakeFetch, { store, log: (m) => serverLog.push(m) });
  await route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) });
});
// Paymob's Unified Checkout page (the test drives the payment from here: the callback, then Paymob's redirect)
await page.route('https://accept.paymob.com/**', async (route) => {
  const it = paymob.intentions.get(new URL(route.request().url()).searchParams.get('clientSecret'));
  await route.fulfill({ contentType: 'text/html', body: `<!doctype html><title>Paymob test</title><p>${it?.body.items?.[0]?.name}, ${it?.body.amount} piasters</p>` });
});

/** On Paymob's page: the intention behind it, checked */
const onPaymob = async () => {
  await page.waitForURL(/^https:\/\/accept\.paymob\.com\/unifiedcheckout\//, { timeout: 20000 });
  const u = new URL(page.url());
  assert.equal(u.searchParams.get('publicKey'), ENV.PAYMOB_PUBLIC_KEY, 'the public key on the page');
  const it = paymob.intentions.get(u.searchParams.get('clientSecret'));
  assert.ok(it, 'the intention exists');
  assert.equal(paymob.auth.at(-1), `Token ${ENV.PAYMOB_SECRET_KEY}`, 'the secret key, server to server only');
  assert.equal(it.body.notification_url, `${ORIGIN}/api/goen?paymob=hook`, 'the callback comes to the game');
  assert.equal(it.body.redirection_url, `${ORIGIN}/?goen_back=1`, 'Paymob sends the player back to the game');
  return it;
};
/** a transaction as Paymob's callback sends it */
const txnOf = (it, over = {}) => ({
  id: ++paymob.txn,
  pending: false,
  amount_cents: it.body.amount,
  success: true,
  is_auth: false,
  is_capture: false,
  is_standalone_payment: true,
  is_voided: false,
  is_refunded: false,
  is_3d_secure: true,
  integration_id: 4569876,
  has_parent_transaction: false,
  order: { id: it.order, merchant_order_id: it.ref, amount_cents: it.body.amount },
  created_at: new Date().toISOString().slice(0, 23),
  currency: 'EGP',
  error_occured: false,
  owner: 302852,
  source_data: { pan: '2346', type: 'card', sub_type: 'MasterCard' },
  ...over,
});
/** Paymob's transaction processed callback, signed */
const callback = async (o) => {
  const r = await handle('POST', { type: 'TRANSACTION', obj: o }, ENV, ORIGIN, fakeFetch, { store, query: new URLSearchParams({ paymob: 'hook', hmac: hmacOf(o, HMAC_SECRET) }), log: (m) => serverLog.push(m) });
  assert.deepEqual(r, { status: 200, body: { ok: true } }, "Paymob's callback is taken");
};
/** Paymob's redirect back to the game, with the transaction's details as Paymob adds them */
const backToGame = async (it, o) => {
  const q = new URLSearchParams({ id: String(o.id), pending: 'false', amount_cents: String(o.amount_cents), success: String(o.success), merchant_order_id: it.ref, 'data.message': o.success ? 'Approved' : 'Declined', hmac: hmacOf(o, HMAC_SECRET) });
  await page.goto(`${it.body.redirection_url}&${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__lw, null, { timeout: 60000 });
};

const check = async (where) => {
  await assertNoHScroll(page, where);
  assertNoConsoleErrors(t.logs);
  const g = await liveGame(page);
  assert.equal(g.goen.balance, g.goen.totals.earned - g.goen.totals.spent, `${where}: Goen = its ledger`);
  return g;
};
const toastText = () => page.evaluate(() => window.__lw.useStore.getState().toast?.text ?? '');
const waitToast = async (re, what) => {
  for (let i = 0; i < 100; i++) {
    if (re.test(await toastText())) return;
    await t.sleep(200);
  }
  assert.fail(`${what}: the toast never said ${re} (last: ${await toastText()})`);
};
const go = (s) => page.evaluate((x) => window.__lw.useStore.getState().go(x), s);
const balanceIs = (n, timeout = 20000) => page.waitForFunction((x) => (window.__lw.getGame().goen?.balance ?? 0) === x, n, { timeout });
const pendingSaved = () => page.evaluate(() => localStorage.getItem('lw.goen.pending'));
const buy = async (pack) => {
  await go('shrine');
  await page.waitForSelector(`[data-buy=${pack}]:not([disabled])`, { timeout: 20000 });
  await page.locator(`[data-buy=${pack}]`).click();
  return onPaymob();
};

// ---------------------------------------------------------------------------------------------------------------
await onboard(page, { arabic: AR });
const yen0 = (await liveGame(page)).wallet;
step('fresh profile');
await go('shrine');
await page.waitForSelector('[data-goen-shop=on] [data-buy]', { timeout: 20000 });
assert.equal(await page.locator('[data-buy]').count(), 3, 'three packs');
const label = await page.locator('[data-buy=p650]').innerText();
assert.match(label, /\b145\b/, 'the price comes from the server');
assert.match(label, AR ? /ج\.م\./ : /EGP/, 'in pounds');
assert.doesNotMatch(label, /[٠-٩]|145[.,]00/, 'Latin digits, no zero piasters');
assert.match(await page.locator('[data-goen-shop]').innerText(), /Paymob/, 'the Paymob line');
assert.match(await page.locator('[data-goen-test]').innerText(), /5123 4567 8901 2346/, 'the test card in test mode');
await page.locator('[data-goen-shop]').scrollIntoViewIfNeeded();
await t.shot('packs');
await check('shrine');
step('the shrine shows three packs in pounds (145 for 650), the Paymob line, the test card');

let it = await buy('p650');
assert.equal(it.body.amount, 14500, "the server's price, in piasters");
assert.equal(it.body.currency, 'EGP');
assert.deepEqual(it.body.payment_methods, [4569876, 4569877], 'card and wallet');
assert.equal(it.body.billing_data.email, SUPPORT, 'no player e-mail');
assert.doesNotMatch(JSON.stringify(it.body), /Sam/, "nothing of the player's");
const ACCT = parseRef(it.ref)?.acct;
assert.ok(ACCT, 'our reference for the purchase');
const first = txnOf(it);
await callback(first);
await backToGame(it, first);
await balanceIs(650);
assert.equal(new URL(page.url()).search, '', "Paymob's details are cleaned from the address");
let g = await check('back from Paymob');
assert.ok(g.goen.paid?.code, 'the recovery code is kept');
await waitToast(/650/, 'paid');
assert.deepEqual(g.wallet, yen0, 'yen untouched');
assert.equal(await pendingSaved(), null, 'the purchase is let go once claimed');
const CODE = g.goen.paid.code;
step(`paid on Paymob -> +650 Goen, code ${CODE}`);

// a spend with bought Goen (the coin toss of the Kyoto Journey) is reported
await page.evaluate(() => window.__lw.dispatch({ t: 'goen_spend', itemId: 'journey_kyoto', id: 'e2e' }));
await page.waitForFunction(() => (window.__lw.getGame().goen?.paid?.outbox ?? [1]).length === 0, null, { timeout: 20000 });
assert.equal(store.dump().meta[ACCT]?.spent, 250, 'the server counts the bought Goen spent');
assert.ok(store.dump().meta[ACCT].own.includes('journey_kyoto'), 'the server keeps the once-item');
step('the Kyoto Journey bought with bought Goen: reported (250 spent, the item kept)');

await openSettings(page);
await page.waitForSelector('[data-goen-code]');
assert.equal((await page.locator('[data-goen-code]').innerText()).trim(), CODE);
await page.waitForSelector(`[data-receipt=pm_${first.id}]`, { timeout: 10000 });
assert.match(await page.locator(`[data-receipt=pm_${first.id}]`).innerText(), /\b145\b/, 'the receipt in pounds');
await page.waitForSelector('[data-goen-support]', { timeout: 10000 });
assert.equal((await page.locator('[data-goen-support]').innerText()).trim(), SUPPORT, 'the refunds line names the support address');
await page.locator('[data-goen-purchases]').scrollIntoViewIfNeeded();
await t.shot('settings');
await check('settings');
step('Settings: the code, the receipt (145), refunds and questions at the support address');

// a fresh device: onboard again (storage cleared), restore with the code
await openBlank(page);
await page.evaluate(() => localStorage.clear());
await onboard(page, { arabic: AR, name: 'Ren' });
assert.equal((await liveGame(page)).goen.balance, 0, 'a fresh device starts at 0');
await openSettings(page);
await page.fill('[data-restore-input]', CODE.toLowerCase().replace(/-/g, ' '));
await page.locator('[data-restore-go]').click();
await balanceIs(400);
g = await check('restored');
assert.ok(g.goen.owned.journey_kyoto, 'the Journey is back');
assert.equal(g.goen.paid.code, CODE);
const yen1 = g.wallet;
step('a fresh device restores: 400 Goen and the Kyoto Journey');

// a failed payment: Paymob reports it too (nothing credited), the game says so at once
it = await buy('p120');
const failed = txnOf(it, { success: false });
await callback(failed);
await backToGame(it, failed);
await waitToast(/go through|لم يكتمل/, 'failed');
assert.equal(new URL(page.url()).search, '', 'cleaned after a failure too');
assert.equal((await liveGame(page)).goen.balance, 400, 'nothing added');
await check('failed');
step('a failed payment: "did not go through, nothing charged", nothing added');

// a late callback: back in the game first, the callback a moment later
it = await buy('p120');
const late = txnOf(it);
const asked = claims.n;
await backToGame(it, late);
for (let i = 0; i < 100 && claims.n === asked; i++) await t.sleep(100);
assert.ok(claims.n > asked, 'the game asked once: not paid yet');
assert.equal((await liveGame(page)).goen.balance, 400, 'nothing before the callback');
await callback(late);
await balanceIs(520, 30000);
await waitToast(/120/, 'late');
await check('late callback');
step('a late callback: claimed when it comes (+120)');

// a page closed before coming back: the callback came; the game opens again without Paymob's redirect
it = await buy('p120');
const closed = txnOf(it);
await callback(closed);
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__lw, null, { timeout: 60000 });
await balanceIs(640);
await waitToast(/120/, 'closed');
await check('closed page');
step('Paymob closed before coming back: claimed when the game opens again (+120)');

// a refund made on Paymob (a refund transaction with its parent): that pack's Goen taken back, the receipt marked
await callback(txnOf(it, { is_refund: true, has_parent_transaction: true, parent_transaction: late.id }));
assert.equal(store.dump().credits[ACCT].find((c) => c.txn === String(late.id))?.refunded, true, 'the store marks it refunded');
await openSettings(page);
await balanceIs(520);
await page.waitForSelector(`[data-receipt=pm_${late.id}] small`, { timeout: 10000 });
g = await check('refunded');
assert.deepEqual(g.wallet, yen1, 'yen untouched on this device');
step('a refund on Paymob: 120 Goen taken back, the receipt marked');

// a younger player: the grown-up check first
await page.evaluate(() => window.__lw.useStore.setState((s) => ({ profile: { ...s.profile, age: 'kids' } })));
await go('world');
await go('shrine');
await page.waitForSelector('[data-buy=p120]:not([disabled])', { timeout: 20000 });
await page.locator('[data-buy=p120]').click();
await page.waitForSelector('[data-goen-gate]');
await t.shot('gate');
const q = await page.locator('[data-goen-gate] .gp-gate-q span').innerText();
const [a, b] = q.match(/\d+/g).map(Number);
await page.fill('[data-goen-gate] input', String(a * b + 1));
await page.locator('[data-gate-ok]').click();
await page.waitForSelector('[data-goen-gate] [role=alert]');
assert.ok(!page.url().includes('paymob'), 'a wrong answer stays');
await page.fill('[data-goen-gate] input', String(a * b));
await page.locator('[data-gate-ok]').click();
await onPaymob();
step("a younger player: the grown-up check (wrong stays, right goes on to Paymob's page)");

assert.deepEqual(serverLog, [], 'the server logged nothing (no refused callback, no Paymob error)');
await t.browser.close();
console.log(`goen-paymob e2e passed (${AR ? 'ar' : 'en'}) in ${Math.round((Date.now() - T0) / 1000)}s`);
