// A conversation on a phone as its browser leaves it, in every town (docs/ROADMAP.md, "A phone in its browser"). Between the bars of Safari or Chrome a page has 550 to 700 px
// of height, about 340 px when the phone is held sideways, and half of it while the keyboard is open; the other browser tests use whole screens (780 px and more).
// At each of these sizes: the newest line is in sight from its first word, the person's face is in the part of the picture that is free, the field and its two buttons can be
// reached, above the keyboard too (also where iOS has slid the page up), and nothing scrolls sideways. Then an answer by a tap and one typed over the keyboard: the reply is in
// sight from its first word each time.
// Usage: node tools/e2e/game/small-phone.mjs [es nl de ru ja] [--ar]   (dev server up; BASE overrides the URL)
import assert from 'node:assert/strict';
import { assertNoConsoleErrors, assertNoHScroll, onboard, skipBeats, start } from './_common.mjs';
import { openTown } from './_town.mjs';

const args = process.argv.slice(2);
const AR = args.includes('--ar');
const langs = args.filter((a) => !a.startsWith('-'));
const FIRST = { es: 'lucia', nl: 'sanne', de: 'lena', ru: 'leila', ja: 'yuki' };
/** a long line for the card: it is understood at every moment, and has two or three rows on a phone */
const OWN = { en: 'yes, thank you very much', ar: 'نعم، شكرا جزيلا' };
/** width, height, the keyboard, and the least share of the sentence that is in sight without it (the Russian and Japanese lines have a second row under each word) */
const SIZES = [
  { name: 'iPhone in Safari', w: 390, h: 664, kb: 336, seen: 0.95, tall: 0.8 },
  { name: 'small iPhone in Safari', w: 375, h: 548, kb: 260, seen: 0.9, tall: 0.45 },
  { name: 'small Android in Chrome', w: 360, h: 640, kb: 290, seen: 0.9, tall: 0.7 },
  { name: 'iPhone, the page slid up by the keyboard', w: 390, h: 664, kb: 336, pan: 150, seen: 0.95, tall: 0.8 },
  { name: 'held sideways', w: 740, h: 340, kb: 190, seen: 0.95, tall: 0.6 },
  { name: 'a narrow window', w: 900, h: 700, kb: 0, seen: 0.95, tall: 0.95 },
];

/** the keyboard as the page sees it: the part in sight (window.visualViewport) shrinks, and iOS may slide it down */
const keyboard = (page, kb, pan = 0) =>
  page.evaluate(
    ([kb, pan]) => {
      const vv = window.visualViewport;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => innerHeight - kb });
      Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => pan });
      const say = document.querySelector('#say');
      if (kb) say.focus({ preventScroll: true });
      else say.blur();
      vv.dispatchEvent(new Event('resize'));
    },
    [kb, pan],
  );

/** what is in sight now */
const look = (page, who) =>
  page.evaluate((who) => {
    const vv = window.visualViewport;
    const top = vv.offsetTop;
    const foot = vv.offsetTop + vv.height;
    const box = (e) => (typeof e === 'string' ? document.querySelector(e) : e).getBoundingClientRect();
    const list = box('.messages');
    const last = [...document.querySelectorAll('.messages .msg.char')].at(-1);
    const words = box(last.querySelector('.ja'));
    const edge = Math.max(list.top, top);
    const reach = (s) => {
      const b = box(s);
      const at = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
      return b.top >= top && b.bottom <= foot + 0.5 && !!at?.closest(s);
    };
    // the face: the mesh the brows and the mouth are drawn on, as the camera shows it
    const w = window.__world;
    const npc = (w.stage?.npcs ?? w.npcs).find((n) => n.id === who);
    let face = null;
    npc.avatar.root.traverse((o) => {
      if (o.name !== 'face') return;
      o.geometry.computeBoundingSphere();
      const { center, radius } = o.geometry.boundingSphere;
      const at = (dy) => {
        const v = center.clone();
        v.y += dy;
        v.applyMatrix4(o.matrixWorld).project(w.camera);
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
      };
      const mid = at(0);
      face = { x: mid.x, y: mid.y, r: Math.abs(at(radius * 0.8).y - mid.y) };
    });
    const sheet = box('.convo-sheet');
    const beside = sheet.width < innerWidth * 0.9;
    const free = { left: beside && sheet.left < 1 ? sheet.right : 0, right: beside && sheet.left >= 1 ? sheet.left : innerWidth, top: box('.goals').bottom, bottom: beside ? innerHeight : sheet.top };
    return {
      text: last.querySelector('.ja').textContent.slice(0, 40),
      first: words.top >= edge - 1,
      seen: Math.max(0, Math.min(words.bottom, list.bottom, foot) - Math.max(words.top, edge)) / words.height,
      px: Math.round(Math.max(0, Math.min(words.bottom, list.bottom, foot) - Math.max(words.top, edge))),
      field: reach('#say'),
      send: reach('.send'),
      mic: reach('.convo .mic'),
      face,
      free,
      inFree: !!face && face.x - face.r > free.left && face.x + face.r < free.right && face.y - face.r > free.top - 14 && face.y + face.r < free.bottom,
    };
  }, who);

async function town(L) {
  const who = FIRST[L];
  let t;
  if (L === 'ja') {
    t = await start('small-phone', { arabic: AR, width: 390, height: 664, weekday: true });
    await onboard(t.page, { arabic: AR });
    await t.page.evaluate(() => window.__lw.useStore.getState().updateSettings({ autoSpeak: false, graphics: 'low' }));
    await skipBeats(t.page).catch(() => {});
    await t.sleep(800);
    await t.page.evaluate(() => window.__lw.useUi.getState().startConvo({ scenarioId: 'cafe', characterId: 'yuki', mode: 'guided' }));
  } else {
    t = await openTown('small-phone', L, { phone: true, ar: AR, now: '2027-01-04T10:20:00Z' });
    await t.onboard();
    await t.meet(who);
    await t.talk(`story:${who}`);
  }
  const { page } = t;
  const answered = (n) => page.waitForFunction((k) => document.querySelectorAll('.msg.char').length > k && !document.querySelector('.bubble.typing'), n, { timeout: 40000 });
  await page.waitForSelector('.prep, .convo', { timeout: 25000 });
  if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
  await answered(0);
  await page.waitForSelector('.sg');
  /** the smooth scrolling and the camera have come to rest: the same twice */
  const settled = async () => {
    let before = '';
    for (let i = 0; i < 30; i++) {
      await t.sleep(200);
      const now = JSON.stringify(await look(page, who), (k, v) => (typeof v === 'number' ? Math.round(v / 2) : v));
      if (now === before) break;
      before = now;
    }
    return look(page, who);
  };
  const tall = L === 'ja' || L === 'ru';
  for (const s of SIZES) {
    await page.setViewportSize({ width: s.w, height: s.h });
    const where = `${L}${AR ? ' ar' : ''} ${s.w}x${s.h} (${s.name})`;
    await keyboard(page, 0);
    const a = await settled();
    await page.screenshot({ path: new URL(`../shots/game/small-phone-${L}${AR ? '-ar' : ''}-${s.w}x${s.h}.png`, import.meta.url).pathname });
    assert.ok(a.first, `${where}: the line 「${a.text}」 is in sight from its first word`);
    assert.ok(a.seen >= (tall ? s.tall : s.seen), `${where}: ${Math.round(a.seen * 100)}% of 「${a.text}」 is in sight`);
    assert.deepEqual([a.field, a.send, a.mic], [true, true, true], `${where}: the field, Send and the microphone can be reached`);
    assert.ok(a.inFree, `${where}: the face is in the free part of the picture (${JSON.stringify(a.face)} in ${JSON.stringify(a.free)})`);
    await assertNoHScroll(page, where);
    let typed = '';
    if (s.kb) {
      await keyboard(page, s.kb, s.pan);
      const b = await settled();
      await page.screenshot({ path: new URL(`../shots/game/small-phone-${L}${AR ? '-ar' : ''}-${s.w}x${s.h}-kb${s.pan ? '-slid' : ''}.png`, import.meta.url).pathname });
      assert.ok(b.first, `${where}, typing: the line is in sight from its first word`);
      assert.ok(b.px >= 44, `${where}, typing: ${b.px} px of the line are in sight`);
      assert.deepEqual([b.field, b.send], [true, true], `${where}, typing: the field and Send are above the keyboard`);
      await keyboard(page, 0);
      typed = `; over the keyboard ${Math.round(b.seen * 100)}%`;
    }
    t.step(`${s.w}x${s.h}: ${Math.round(a.seen * 100)}% of the line${typed}`);
  }

  // an answer by a tap, then one typed over the keyboard
  await page.setViewportSize({ width: 390, height: 664 });
  await keyboard(page, 0);
  let n = await page.locator('.msg.char').count();
  await page.locator('.sg').first().click();
  await answered(n);
  let now = await settled();
  assert.ok(now.first, `${L}: the reply 「${now.text}」 is in sight from its first word`);
  await page.waitForFunction(() => document.querySelectorAll('.sg').length > 0);
  const line = (await page.locator('.sg .ja').first().innerText()).replace(/\s+/g, ' ').trim();
  await keyboard(page, 336);
  n = await page.locator('.msg.char').count();
  await page.fill('#say', line);
  await page.locator('.send').click();
  await answered(n);
  now = await settled();
  assert.ok(now.first && now.field, `${L}, typing: the reply 「${now.text}」 is in sight from its first word, with the field`);
  await keyboard(page, 0);
  t.step(`two answers (「${line}」 typed): each reply from its first word`);

  // one's own words (English or Arabic): the keyboard goes when the card with the line in the town's language opens, and at every size the line begins in sight and
  // the card's buttons can be reached, Send and Cancel
  await page.waitForFunction(() => document.querySelectorAll('.sg').length > 0);
  for (const s of [...SIZES, { name: 'the whole screen of an iPhone', w: 390, h: 844, kb: 336 }]) {
    await page.setViewportSize({ width: s.w, height: s.h });
    const where = `${L}${AR ? ' ar' : ''} ${s.w}x${s.h} (${s.name}), the card`;
    await keyboard(page, s.kb, s.pan);
    await page.fill('#say', OWN[AR ? 'ar' : 'en']);
    await page.locator('.send').click();
    await page.waitForSelector('.assist');
    if (s.kb) assert.equal(await page.evaluate(() => document.activeElement?.id ?? ''), '', `${where}: the keyboard is gone`);
    await keyboard(page, 0);
    let c = null;
    for (let i = 0, before = ''; i < 30; i++) {
      await t.sleep(200);
      c = await card(page);
      if (JSON.stringify(c) === before) break;
      before = JSON.stringify(c);
    }
    await page.screenshot({ path: new URL(`../shots/game/small-phone-${L}${AR ? '-ar' : ''}-${s.w}x${s.h}-card.png`, import.meta.url).pathname });
    assert.deepEqual(c, { line: true, send: true, cancel: true }, where);
    await assertNoHScroll(page, where);
    await page.locator('.assist .link-btn').click();
    await page.waitForSelector('.assist', { state: 'detached' });
  }
  t.step(`「${OWN[AR ? 'ar' : 'en']}」: the card's line and its buttons are in sight at every size`);
  assertNoConsoleErrors(t.logs);
  await t.browser.close();
}

/** the card with a line in the town's language: its first word, Send and Cancel can be reached */
const card = (page) =>
  page.evaluate(() => {
    const reach = (e) => {
      const b = e.getBoundingClientRect();
      const at = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
      return b.top >= 0 && b.bottom <= innerHeight + 0.5 && !!at && (e === at || e.contains(at));
    };
    return {
      line: reach(document.querySelector('.assist .ja .tok')),
      send: reach(document.querySelector('.assist-actions .btn.primary')),
      cancel: reach(document.querySelector('.assist .link-btn')),
    };
  });

for (const L of langs.length ? langs : Object.keys(FIRST)) await town(L);
console.log('small-phone: OK');
