// Helpers of the browser tests that play one of the European towns (underscore: tools/e2e/game.mjs does not run it as a script): a page on a PC or
// a phone with a clock of its own, the real onboarding in the town's language, and the moves every such test makes.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { launch } from '../browser.mjs';
import { assertAmounts, assertNoConsoleErrors, assertNoHScroll, liveGame, openBlank } from './_common.mjs';

export const BASE = process.env.BASE ?? 'http://127.0.0.1:5173/';
export const SAVES = { es: 'lw.game.es.v1', nl: 'lw.game.nl.v1', de: 'lw.game.de.v1', ru: 'lw.game.ru.v1' };
const shots = new URL('../shots/game/', import.meta.url).pathname;

/** the packs the app plays, read from their source */
export async function townPacks() {
  const bundled = await build({ entryPoints: [new URL('../../../packages/content/src/index.ts', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' });
  const content = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString('base64')}`);
  return { es: content.MADRID_PACK, nl: content.AMSTERDAM_PACK, de: content.BERLIN_PACK, ru: content.MOSCOW_PACK };
}

/** A page in the town of `L`; `now` (an ISO date-time) is what its clock says at the start. The app's own pauses run four times as fast. */
export async function openTown(name, L, { ar = false, phone = false, now } = {}) {
  mkdirSync(shots, { recursive: true });
  const T0 = Date.now();
  const { browser, context, page, logs } = await launch({ width: phone ? 390 : 1366, height: phone ? 844 : 768, dpr: 1, mobile: phone, locale: ar ? 'ar-EG' : 'en-US' });
  await context.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms = 0, ...a) => real(fn, ms > 100 ? ms / 4 : ms, ...a);
  });
  if (now)
    await context.addInitScript((off) => {
      const Real = Date;
      function Shifted(...a) {
        if (!new.target) return new Real(Real.now() + off).toString();
        return a.length ? new Real(...a) : new Real(Real.now() + off);
      }
      Shifted.prototype = Real.prototype;
      Shifted.now = () => Real.now() + off;
      Shifted.parse = Real.parse;
      Shifted.UTC = Real.UTC;
      globalThis.Date = Shifted;
    }, new Date(now).getTime() - Date.now());

  const sleep = (ms) => page.waitForTimeout(ms);
  const screen = () => page.evaluate(() => window.__lw.useStore.getState().screen);
  const t = {
    browser,
    context,
    page,
    logs,
    sleep,
    screen,
    game: () => liveGame(page),
    step: (m) => console.log(`• [${L}${ar ? ' ar' : ''} ${Math.round((Date.now() - T0) / 1000)}s] ${m}`),
    shot: (n) => page.screenshot({ path: `${shots}${name}-${L}${ar ? '-ar' : ''}${phone ? '-phone' : ''}-${n}.png` }),
    go: (s) => page.evaluate((x) => window.__lw.useStore.getState().go(x), s),
    async check(where) {
      await assertNoHScroll(page, where);
      await assertAmounts(page, where);
      assertNoConsoleErrors(logs);
    },
    /** closes what opens by itself: story beats (no diary), culture cards */
    async settle() {
      for (let i = 0, calm = 0; i < 160; i++) {
        if (await page.locator('.cul-scrim').count()) await page.locator('.cul-scrim .btn.primary').click();
        else if ((await screen()) === 'beat') await page.locator('.panel .btn.primary:not(:disabled), .panel [data-step=diary] [data-skip]').last().click({ timeout: 4000 }).catch(() => {});
        else if (++calm >= 4) return;
        else {
          await sleep(100);
          continue;
        }
        calm = 0;
        await sleep(120);
      }
      throw new Error('overlays did not clear');
    },
    /** a new player: the real onboarding, then no tour, no voice and the light graphics */
    async onboard() {
      await page.goto(BASE, { waitUntil: 'load' });
      await page.waitForSelector('.onb', { timeout: 60000 });
      await page.getByRole('button', { name: ar ? 'العربية' : 'English' }).first().click();
      await page.locator(`[data-learn=${L}]`).click();
      await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.locator('.onb-foot .btn.primary').click()]);
      await page.waitForSelector('.onb');
      const next = () => page.locator('.onb-foot .btn.primary').click();
      await next();
      await page.fill('#name', 'Sam');
      await next();
      await next();
      await next();
      for (const i of [2, 4, 5]) await page.locator('.chips.wrap .chip').nth(i).click();
      await next();
      await t.started();
      await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true, autoSpeak: false, graphics: 'low' }));
      await sleep(800);
      await t.settle();
    },
    started: () => page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 }),
    /** changes the save on disk (what a player who was away comes back with) and opens the app again */
    async withSave(change) {
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      await openBlank(page);
      const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVES[L]);
      change(saved.state);
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVES[L], JSON.stringify(saved)]);
      await page.goto(BASE, { waitUntil: 'load' });
      await t.started();
    },
    /** Talk to whoever is near, and the row meant when a sheet opens */
    async talk(rowId) {
      await page.locator('.talk-btn').click();
      await page.waitForSelector(`[data-opt="${rowId}"], .prep, .convo`, { timeout: 15000 });
      const row = page.locator(`[data-opt="${rowId}"]`);
      if (await row.count()) {
        assert.equal(await page.locator(`[data-opt="${rowId}"][aria-disabled=true], [data-opt="${rowId}"]:disabled`).count(), 0, `${rowId} is open`);
        await row.click();
      }
    },
    async meet(who) {
      await page.evaluate((id) => window.__world.teleportNear(id), who);
      await page.waitForFunction((id) => window.__world.nearby === id, who, { timeout: 15000 });
    },
    /** types these lines into the conversation on screen; each must be understood (an answer to a line that was not has the mark `fb`) */
    async type(lines) {
      await page.waitForSelector('.prep, .convo', { timeout: 25000 });
      if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
      await page.waitForSelector('.convo', { timeout: 25000 });
      await page.waitForFunction(() => document.querySelectorAll('.sg').length > 0 && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
      for (const text of lines) {
        const n = await page.locator('.msg.char').count();
        await page.fill('#say', text);
        await page.locator('.send').click();
        await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), n, { timeout: 40000 });
        const answer = await page.evaluate(() => {
          const e = [...document.querySelectorAll('.msg.char')].at(-1);
          return { fb: e.classList.contains('fb'), line: e.innerText.replace(/\s+/g, ' ') };
        });
        assert.equal(answer.fb, false, `「${text}」 is understood (answer: ${answer.line})`);
      }
    },
    /** from the card of a finished conversation to its feedback */
    async feedback() {
      await page.waitForSelector('.done-card', { timeout: 40000 });
      await page.locator('.done-card .btn.primary').click();
      await page.waitForSelector('.feedback .dbf-card', { timeout: 25000 });
      await sleep(200);
    },
    /** plays the conversation on screen with the first reply option not said yet until it is done, and closes its feedback */
    async converse({ onDone } = {}) {
      await page.waitForSelector('.prep, .convo', { timeout: 25000 });
      if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
      await page.waitForSelector('.convo', { timeout: 25000 });
      const said = new Set();
      for (let turn = 0; turn < 40; turn++) {
        await page.waitForFunction(() => (document.querySelectorAll('.sg').length > 0 || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
        if (await page.locator('.done-card').count()) break;
        const options = await page.evaluate(() => [...document.querySelectorAll('.suggest .sg')].map((c) => c.innerText.split('\n')[0]));
        const i = Math.max(0, options.findIndex((o) => !said.has(o)));
        said.add(options[i]);
        const n = await page.locator('.msg.char').count();
        await page.locator('.sg').nth(i).click();
        await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), n, { timeout: 40000 });
      }
      await page.waitForSelector('.done-card', { timeout: 10000 });
      if (onDone) await onDone();
      await page.locator('.done-card .btn.primary').click();
      await page.waitForSelector('.feedback .dbf-card', { timeout: 25000 });
      await page.locator('.panel-foot .btn.primary').click();
      await sleep(300);
    },
  };
  return t;
}
