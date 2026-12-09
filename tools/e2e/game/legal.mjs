// The website's policy pages (docs/LEGAL.md) at 360 px, English or Arabic (--ar):
//   the first screen links the four pages in the app's language, opening in a new tab -> every page, in both languages, loads on its own
//   (no game, no script): its language and direction, one title, the menu with the page marked, the switch to the same page in the other
//   language, no horizontal scroll -> the contact page lists the business's details (the dev server's BUSINESS_* and GOEN_SUPPORT_EMAIL)
//   or says they are coming -> "Back to the game" -> Settings links the four pages -> the shop links the refund policy and the terms
//   beside the packs. No console error anywhere.
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/legal.mjs [--ar]
// (to check the details on the contact page, start the dev server with BUSINESS_NAME=… and pass the same BUSINESS_NAME to this script)
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, onboard, openSettings, start, BASE } from './_common.mjs';

const t = await start('legal');
const { page, context } = t;
const AR = t.arabic;
const LANG = AR ? 'ar' : 'en';
const T0 = Date.now();
const step = (m) => console.log(`• [${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
const PAGES = ['contact', 'refunds', 'terms', 'privacy'];
const href = (p, lang = LANG) => (lang === 'ar' ? `/ar/${p}` : `/${p}`);
const linksOf = (sel) => page.locator(`${sel} a`).evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel })));
const assertLinks = (links, pages, where) => {
  assert.deepEqual(links.map((a) => a.href), pages.map((p) => href(p)), `${where}: the pages, in the app's language`);
  assert.ok(links.every((a) => a.target === '_blank' && a.rel.includes('noopener')), `${where}: a new tab`);
};

// ---- the first screen ----
await page.goto(BASE, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.onb');
if (AR) await page.getByRole('button', { name: 'العربية' }).first().click();
await page.waitForSelector('.onb [data-legal-links]');
assertLinks(await linksOf('.onb [data-legal-links]'), PAGES, 'first screen');
await page.locator('.onb [data-legal-links]').scrollIntoViewIfNeeded();
await t.shot('first-screen');
await assertNoHScroll(page, 'first screen');
const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('.onb [data-legal=privacy]').click()]);
await tab.waitForLoadState('load');
assert.equal(new URL(tab.url()).pathname, href('privacy'), 'the privacy policy opens in a new tab');
assert.equal(await tab.evaluate(() => document.documentElement.lang), LANG);
await tab.close();
step("the first screen links the four pages in the app's language; privacy opens in a new tab");

// ---- every page, in both languages ----
for (const lang of ['en', 'ar']) {
  const other = lang === 'ar' ? 'en' : 'ar';
  for (const p of PAGES) {
    const where = `${lang} ${p}`;
    const r = await page.goto(new URL(href(p, lang), BASE).href, { waitUntil: 'load' });
    assert.equal(r.status(), 200, where);
    const info = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      h1: document.querySelectorAll('h1').length,
      current: document.querySelector('nav a[aria-current=page]')?.getAttribute('href'),
      menu: [...document.querySelectorAll('nav a')].map((a) => a.getAttribute('href')),
      switchTo: document.querySelector('a.switch')?.getAttribute('href'),
      scripts: document.scripts.length,
      game: !!window.__lw,
    }));
    assert.deepEqual(info, { lang, dir: lang === 'ar' ? 'rtl' : 'ltr', h1: 1, current: href(p, lang), menu: PAGES.map((x) => href(x, lang)), switchTo: href(p, other), scripts: 0, game: false }, where);
    await assertNoHScroll(page, where);
  }
}
step('every page in both languages: its own language and direction, the menu, the switch, no script, no horizontal scroll');

await page.goto(new URL(href('privacy'), BASE).href, { waitUntil: 'load' });
await t.shot('privacy');
await page.goto(new URL(href('contact'), BASE).href, { waitUntil: 'load' });
const who = await page.locator('ul.who').innerText();
if (process.env.BUSINESS_NAME) assert.ok(who.includes(process.env.BUSINESS_NAME), 'the business named on the contact page');
const mail = await page.locator('ul.who a[href^="mailto:"]').count();
const soon = await page.locator('main p', { hasText: AR ? 'ستُضاف بيانات التواصل' : 'listed here soon' }).count();
assert.ok(mail === 1 || soon === 1, 'the contact page lists an e-mail address or says the details are coming');
await t.shot('contact');
await page.locator('main a[href="/"]').click();
await page.waitForSelector('.onb', { timeout: 60000 });
step(`the contact page: ${mail ? 'the business and its e-mail' : 'details coming'}; "back to the game" goes home`);

// ---- Settings ----
await onboard(page, { arabic: AR });
await openSettings(page);
await page.waitForSelector('[data-legal-links]');
assertLinks(await linksOf('[data-legal-links]'), PAGES, 'Settings');
await page.locator('[data-legal-links]').scrollIntoViewIfNeeded();
await t.shot('settings');
await assertNoHScroll(page, 'Settings');
step('Settings links the four pages');

// ---- the shop (on, with Paymob) ----
await page.route(`${new URL(BASE).origin}/api/goen`, (route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      enabled: true,
      test: true,
      provider: 'paymob',
      support: 'help@game.example',
      packs: [
        { id: 'p120', goen: 120, bonus: 0, cents: 2900, currency: 'egp' },
        { id: 'p650', goen: 650, bonus: 50, cents: 14500, currency: 'egp' },
        { id: 'p1400', goen: 1400, bonus: 200, cents: 29000, currency: 'egp' },
      ],
    }),
  }),
);
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => !!window.__lw, null, { timeout: 60000 });
await page.evaluate(() => window.__lw.useStore.getState().go('shrine'));
await page.waitForSelector('[data-goen-shop=on] .gp-legal', { timeout: 20000 });
assertLinks(await linksOf('.gp-legal'), ['refunds', 'terms'], 'the shop');
await page.locator('.gp-legal').scrollIntoViewIfNeeded();
await t.shot('shop');
await assertNoHScroll(page, 'the shop');
step('the shop links the refund policy and the terms beside the packs');

assertNoConsoleErrors(t.logs);
await t.browser.close();
console.log(`legal e2e passed (${LANG}) in ${Math.round((Date.now() - T0) / 1000)}s`);
