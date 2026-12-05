// The app's side of Goen packs with Paymob (src/game/goenPay.ts): prices in pounds without zero piasters; the purchase this device started
// kept until the server says it is paid (a week at most, junk ignored, a full storage survived); the trip to Paymob's page only (another page
// from the server is refused); the way back: Paymob's details cleaned from the address, "did not go through" said at once, a paid pack
// claimed (the code kept, the Goen added once, a thank-you), one Paymob has not confirmed yet kept for later; a quiet sync claims it too.
import './_fakeStorage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS } from '@lw/content';
import { goenCode } from '@lw/game';
import { breakWrites, putSaved, savedJson, wipeSaved } from './_fakeStorage';
import { init, resetBridgeForTests } from '../src/game/bridge';
import { getGame, useGame } from '../src/game/gameStore';
import { addPending, buyPack, claimPending, handleReturn, pendingRefs, priceText, syncWallet, usePay } from '../src/game/goenPay';
import { translate } from '../src/i18n';
import { useStore, type Profile } from '../src/store';

const profile: Profile = { name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar: CHARACTERS[0]!.avatar, createdAt: '2030-01-15T00:00:00.000Z' };
const REF = 'lw-0123456789ABCDEF-p650-ABCDEFGH';
const REF2 = 'lw-0123456789ABCDEF-p120-ZZZZZZZZ';
const CODE = '0123-4567-89AB-CDEF-GH12-JK34';
const PAGE = 'https://accept.paymob.com/unifiedcheckout/?publicKey=egy_pk_test_x&clientSecret=egy_csk_test_y';
const wallet = (goen: number, id = 'pm_192038') => ({ credits: [{ id, goen, pack: 'p650', at: 1, cents: 14500, currency: 'egp' }], refunded: [], spent: 0, own: [], left: goen });

type Sent = { a?: string; ref?: string; code?: string; pack?: string };
let sent: Sent[];
let answer: (b: Sent) => { status: number; body: unknown };
let assigned: string[];
let replaced: string[];

const toast = () => useStore.getState().toast?.text ?? '';
const T = (k: string, v?: Record<string, string | number>) => translate('en', k as never, v);

beforeEach(async () => {
  wipeSaved();
  breakWrites(false);
  useStore.getState().reset();
  resetBridgeForTests();
  useGame.getState().resetGame();
  await init();
  useStore.getState().completeOnboarding(profile);
  useStore.setState({ toast: null });
  usePay.getState().set({ status: 'on', provider: 'paymob', support: 'help@game.example', test: true, busy: false, wallet: null });
  sent = [];
  assigned = [];
  replaced = [];
  answer = () => ({ status: 404, body: {} });
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    const b = JSON.parse(String(init?.body ?? '{}')) as Sent;
    sent.push(b);
    const r = answer(b);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('window', {
    location: { search: '', pathname: '/', hash: '', assign: (u: string) => assigned.push(u) },
    history: { replaceState: (_s: unknown, _t: string, u: string) => replaced.push(u) },
  });
  vi.stubGlobal('navigator', { onLine: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  breakWrites(false);
});

describe('prices in pounds', () => {
  it('reads EGP 145 in English and 145 ج.م. in Arabic, Latin digits, no zero piasters; dollars keep their cents', () => {
    // (a no-break space: the price never wraps)
    expect(priceText(14500, 'egp', 'en')).toBe('EGP\u00a0145');
    const ar = priceText(14500, 'egp', 'ar');
    expect(ar).toContain('145');
    expect(ar).toContain('ج.م.');
    expect(ar).not.toMatch(/[٠-٩]/);
    expect(priceText(499, 'usd', 'en')).toBe('$4.99');
    expect(priceText(2950, 'egp', 'en')).toBe('EGP\u00a029.50');
  });
});

describe('the purchases this device started', () => {
  it('are kept once each for a week, junk and a full storage survived', () => {
    const now = Date.now();
    addPending(REF, now);
    addPending(REF2, now);
    addPending(REF, now);
    expect(pendingRefs(now).map((p) => p.ref)).toEqual([REF2, REF]);
    expect(pendingRefs(now + 8 * 24 * 3600_000)).toEqual([]);
    putSaved('lw.goen.pending', [{ ref: 'not-ours', at: now }, { ref: REF, at: 'x' }, null, { ref: REF2, at: now }]);
    expect(pendingRefs(now).map((p) => p.ref)).toEqual([REF2]);
    putSaved('lw.goen.pending', '{oops');
    expect(pendingRefs(now)).toEqual([]);
    breakWrites();
    expect(() => addPending(REF, now)).not.toThrow();
  });
});

describe('buying with Paymob', () => {
  it("goes to Paymob's page with the reference kept; any other page from the server is refused", async () => {
    answer = () => ({ status: 200, body: { url: PAGE, ref: REF } });
    await buyPack('p650');
    expect(sent).toEqual([{ a: 'checkout', pack: 'p650', code: null }]);
    expect(assigned).toEqual([PAGE]);
    expect(pendingRefs().map((p) => p.ref)).toEqual([REF]);

    for (const body of [{ url: 'https://checkout.stripe.com/c/pay/cs_1', ref: REF2 }, { url: 'https://evil.example/unifiedcheckout/', ref: REF2 }, { url: PAGE }]) {
      usePay.getState().set({ busy: false });
      answer = () => ({ status: 200, body });
      await buyPack('p120');
      expect(toast()).toBe(T('gp.error'));
    }
    expect(assigned).toHaveLength(1);
    expect(pendingRefs().map((p) => p.ref)).toEqual([REF]);
  });
});

describe('back from Paymob', () => {
  it("cleans Paymob's details from the address and says at once when the payment did not go through", async () => {
    addPending(REF);
    window.location.pathname = '/play';
    await handleReturn('?goen_back=1&success=false&id=192038&hmac=abc&merchant_order_id=x');
    expect(replaced).toEqual(['/play']);
    expect(toast()).toBe(T('gp.failed'));
    expect(sent).toEqual([]);
    expect(pendingRefs()).toHaveLength(1);
  });

  it('a paid pack: the code kept, the Goen added once, a thank-you; the reference let go', async () => {
    addPending(REF);
    answer = (b) => (b.a === 'claim' ? { status: 200, body: { code: CODE, wallet: wallet(650) } } : { status: 200, body: { wallet: wallet(650) } });
    const before = getGame().goen.balance;
    await handleReturn('?goen_back=1&success=true&id=192038');
    expect(sent[0]).toEqual({ a: 'claim', ref: REF });
    expect(getGame().goen.balance).toBe(before + 650);
    expect(goenCode(getGame())).toBe(CODE);
    expect(toast()).toBe(T('gp.thanks', { n: 650 }));
    expect(pendingRefs()).toEqual([]);
    expect(savedJson('lw.goen.pending')).toBeNull();
    // the same purchase again adds nothing
    addPending(REF);
    expect(await claimPending()).toEqual({ added: 0, waiting: 0 });
    expect(getGame().goen.balance).toBe(before + 650);
  });

  it('not confirmed yet (a kiosk payment still pending is not called failed): tried a few times, then "being confirmed", the reference kept; a reference the server does not know is let go', async () => {
    vi.useFakeTimers();
    addPending(REF);
    answer = () => ({ status: 409, body: { error: 'unpaid' } });
    const done = handleReturn('?goen_back=1&success=false&pending=true');
    await vi.runAllTimersAsync();
    await done;
    expect(sent.filter((b) => b.a === 'claim')).toHaveLength(5);
    expect(toast()).toBe(T('gp.pending'));
    expect(pendingRefs()).toHaveLength(1);
    answer = () => ({ status: 400, body: { error: 'ref' } });
    expect(await claimPending()).toEqual({ added: 0, waiting: 0 });
    expect(pendingRefs()).toEqual([]);
  });

  it('a quiet sync claims a purchase left waiting (the page closed before coming back)', async () => {
    addPending(REF);
    answer = (b) => (b.a === 'claim' ? { status: 200, body: { code: CODE, wallet: wallet(650) } } : { status: 200, body: { wallet: wallet(650) } });
    expect(await syncWallet()).toBe('ok');
    expect(sent.map((b) => b.a)).toEqual(['claim', 'wallet']);
    expect(toast()).toBe(T('gp.thanks', { n: 650 }));
    expect(getGame().goen.paid?.code).toBe(CODE);
  });
});

describe("the shop's Arabic", () => {
  it('never guesses the player’s gender: no imperative or second-person verb aimed at the player (GAME_DESIGN §8.5)', async () => {
    const { ar } = await import('../src/strings/goen-pay');
    // the masculine and feminine forms both: either one picks a gender
    const GENDERED = new Set([
      'احصل', 'احصلي', 'استخدم', 'استخدمي', 'حاول', 'حاولي', 'واصل', 'واصلي', 'اطلب', 'اطلبي', 'أدخل', 'أدخلي', 'ادخل', 'احفظ', 'احفظي',
      'انسخ', 'انسخي', 'تحقق', 'تحققي', 'راسل', 'راسلي', 'اشتر', 'اشتري', 'اسأل', 'اسألي', 'اضغط', 'اضغطي', 'اختر', 'اختاري', 'اكتب', 'اكتبي',
      'تدفع', 'تدفعين', 'تعود', 'تعودين', 'تكسب', 'تكسبها', 'تكسبين', 'تريد', 'تريدين', 'تستطيع', 'تستطيعين', 'تحتاج', 'تحتاجين', 'أنتَ', 'أنتِ',
    ]);
    const bad: string[] = [];
    for (const [k, v] of Object.entries(ar)) {
      for (const w of v.replace(/[ً-ْ]/g, '').split(/[^\p{L}]+/u).filter(Boolean)) {
        const bare = w.length > 3 && /^[وف]/.test(w) && GENDERED.has(w.slice(1)) ? w.slice(1) : w;
        if (GENDERED.has(bare)) bad.push(`${k}: ${w}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
