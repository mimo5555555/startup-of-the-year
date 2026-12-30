// The shared world, end to end (docs/SHARED_WORLD.md), with real people's stand-ins that share nothing: each player is a separate Chromium
// process with its own profile, as two phones would be. "Ali" starts a shared world and copies the invitation; "Ibrahim", who has never
// played, opens the link, makes a character and only then joins, by pressing Join. They meet at the school; each must see the other's
// name tag and avatar, the other's deliberate left and right movement (Ali with the keys, Ibrahim with the touch stick), and the other's
// jump. They write to each other both ways in the chat over the street, and talk (fake microphones: the call must connect and carry audio
// both ways); as Ali walks away, both hear each other fade to nothing, and come back as Ali does. Ibrahim's browser behaves like an iPhone's
// there: a page cannot set the volume of a sound. Then: leaving and joining again by code, a dropped network that comes back, staying past
// the time limit of a connection with voice on (nobody may notice it), the relay itself restarting in the middle of a call, a third player in
// another room who sees neither, and solo play, which must open no connection at all.
// Nothing here is an NPC or an AI call standing in for a person.
//
//   node tools/e2e/game/shared-world.mjs              one relay (tools/world-relay.mjs on :8787, the dev server proxies /api/world to it),
//                                                     which ends every connection after 40 s, as Vercel does after 300 s
//   node tools/e2e/game/shared-world.mjs --relays 2   Ali on one relay, Ibrahim on another, linked through Redis (needs redis-server on
//                                                     127.0.0.1:6379, or REDIS_URL): what Vercel's separate instances do
//   BASE=https://<the site>/ node tools/e2e/game/shared-world.mjs --live
//                                                     the deployed site and its own relay (/api/world): no local relay, so no forced
//                                                     restart; the time limit is the platform's own (300 s)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumPath } from '../browser.mjs';
import { BASE, assertNoHScroll, skipBeats } from './_common.mjs';

const ROOT = new URL('../../../', import.meta.url).pathname;
const shots = new URL('../shots/game/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const TWO = process.argv.includes('--relays') && process.argv[process.argv.indexOf('--relays') + 1] === '2';
const LIVE = process.argv.includes('--live');
const TAG = LIVE ? 'shared-live-' : TWO ? 'shared2-' : 'shared-';
if (LIVE) assert.ok(/^https:\/\//.test(BASE) && !TWO, "--live needs BASE=https://<the site>/ and the site's own relay (no --relays 2)");
/** a live run goes out through this machine's HTTPS proxy, if it has one (the browser already trusts its certificate) */
const PROXY = LIVE ? (process.env.HTTPS_PROXY ?? process.env.https_proxy) : undefined;
/** every connection is ended at this age: by the platform (vercel.json: api/world.ts maxDuration), or by the local relay, sooner */
const LIMIT_S = LIVE ? 300 : 40;
const PORT_A = 8787;
const PORT_B = 8788;
const REDIS = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';

const step = (m) => console.log(`• ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms = 15000, every = 100) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`timed out after ${ms} ms: ${what}`);
    await sleep(every);
  }
}

// ---------------- the relays ----------------

const relays = new Map();
async function relayAlive(port) {
  try {
    return (await fetch(`http://127.0.0.1:${port}/api/world`)).ok;
  } catch {
    return false;
  }
}
async function startRelay(port) {
  assert.equal(await relayAlive(port), false, `port ${port} is free (stop the relay already running there)`);
  const env = { ...process.env, ...(TWO ? { REDIS_URL: REDIS } : {}) };
  const p = spawn(process.execPath, ['tools/world-relay.mjs', '--port', String(port), '--limit', String(LIMIT_S)], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => process.stdout.write(`    [relay :${port}] ${d}`));
  p.stderr.on('data', (d) => process.stdout.write(`    [relay :${port} !] ${d}`));
  relays.set(port, p);
  await until(() => relayAlive(port), `relay on :${port} up`, 15000, 200);
  return p;
}
async function killRelay(port) {
  const p = relays.get(port);
  if (!p) return;
  relays.delete(port);
  const gone = new Promise((r) => p.once('exit', r));
  p.kill('SIGKILL');
  await gone;
}

// ---------------- the people ----------------

/**
 * In the page, before anything else: keeps every audio element and every gain the page makes, so the test can read how loud a friend's voice
 * really plays. `fixed`: the volume of an audio element cannot be set, as on iPhones and iPads.
 */
function listenIn(fixed) {
  const kept = (window.__sounds = { els: [], gains: [] });
  /** (the game's own sounds use gains too: a voice's is the one in a context that a call's stream goes into) */
  const calls = new WeakSet();
  const source = AudioContext.prototype.createMediaStreamSource;
  AudioContext.prototype.createMediaStreamSource = function (stream) {
    calls.add(this);
    return source.call(this, stream);
  };
  const RealAudio = window.Audio;
  window.Audio = function (...a) {
    const el = new RealAudio(...a);
    kept.els.push(el);
    return el;
  };
  window.Audio.prototype = RealAudio.prototype;
  if (fixed) Object.defineProperty(HTMLMediaElement.prototype, 'volume', { configurable: true, get: () => 1, set: () => undefined });
  const make = AudioContext.prototype.createGain;
  AudioContext.prototype.createGain = function () {
    const g = make.call(this);
    if (!calls.has(this)) return g;
    const out = this.createAnalyser();
    g.connect(out);
    kept.gains.push({ ctx: this, g, out });
    return g;
  };
}
/** how loud the friend's voice plays on `p`'s device right now: what the element or the gain is set to, and what comes out of the gain */
const plays = (p) => p.page.evaluate(async () => {
  const el = window.__sounds.els.filter((a) => a.srcObject).at(-1);
  if (!el) return null;
  const g = window.__sounds.gains.filter((x) => x.ctx.state !== 'closed').at(-1);
  if (!g) return { by: 'element', loud: el.muted ? 0 : el.volume, paused: el.paused };
  // the fake microphone beeps once a second
  let top = 0;
  const buf = new Float32Array(g.out.fftSize);
  for (const t0 = performance.now(); performance.now() - t0 < 1300; await new Promise((r) => setTimeout(r, 20))) {
    g.out.getFloatTimeDomainData(buf);
    for (const v of buf) top = Math.max(top, Math.abs(v));
  }
  return { by: 'gain', loud: g.g.gain.value, elementMuted: el.muted, out: Math.round(top * 1000) / 1000 };
});

const people = [];
async function person(name, { iphone = false } = {}) {
  const browser = await chromium.launch({
    executablePath: chromiumPath(),
    args: [
      '--no-sandbox',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--enable-webgl',
      // a fake microphone (a beeping tone) the browser grants without a prompt, and local addresses for two browsers on one machine
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--disable-features=WebRtcHideLocalIpsWithMdns',
      '--autoplay-policy=no-user-gesture-required',
    ],
    ...(PROXY ? { proxy: { server: PROXY } } : {}),
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-US', permissions: ['microphone'] });
  await context.addInitScript(listenIn, iphone);
  const page = await context.newPage();
  const p = { name, browser, context, page, logs: [], sockets: [], calls: [] };
  page.on('console', (m) => p.logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => p.logs.push(`[pageerror] ${e.message}`));
  // every connection to the shared world's relay, and every request to it (solo play must have none)
  page.on('websocket', (ws) => ws.url().includes('/api/world') && p.sockets.push(ws.url()));
  page.on('request', (r) => r.url().includes('/api/world') && p.calls.push(r.url()));
  p.shot = (n) => page.screenshot({ path: `${shots}${TAG}${n}.png` });
  people.push(p);
  return p;
}

/** The real onboarding, at `url` (an invitation link keeps its ?world=), to the street. */
async function onboardAt(p, url = BASE) {
  const { page } = p;
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.onb');
  await page.getByRole('button', { name: 'English' }).first().click();
  const next = () => page.locator('.onb-foot .btn.primary').click();
  await next();
  await page.fill('#name', p.name);
  await next();
  await next();
  await next();
  for (const i of [2, 4, 5]) await page.locator('.chips.wrap .chip').nth(i).click();
  await next();
  await page.waitForFunction(() => !!window.__world && !!window.__lw, null, { timeout: 60000 });
  await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ seenTutorial: true }));
}

/** a tab pointed at the second relay (two-relay mode): before the app connects */
const useRelay = (p, port) => p.page.evaluate((u) => localStorage.setItem('lw.world.url', u), `ws://127.0.0.1:${port}/api/world`);

const shared = (p) => p.page.evaluate(() => {
  const s = window.__lw.useShared.getState();
  return { status: s.status, room: s.room, you: s.you, members: s.members.map((m) => ({ ...m })), chat: s.chat.map((l) => ({ ...l })), mic: s.mic, error: s.error, unread: s.unread, chatOpen: s.chatOpen };
});
/** the other players as this player's 3D world draws them */
const seen = (p) => p.page.evaluate(() => window.__world.snapshot().players);
const me = (p) => p.page.evaluate(() => window.__world.snapshot().player);
const openSheet = async (p) => {
  if (await p.page.locator('.sw-sheet').count()) return;
  const chip = p.page.locator('[data-sw-chip]');
  if (await chip.count()) await chip.click();
  else {
    await p.page.locator('[data-guide=menu]').click();
    await p.page.locator('[data-menu=together]').click();
  }
  await p.page.waitForSelector('.sw-sheet');
};
const closeSheet = async (p) => {
  if (await p.page.locator('.sw-sheet').count()) await p.page.locator('.sw-sheet .word-close').click();
};
/** the chat over the street, from its button on the HUD */
const openChat = async (p) => {
  await closeSheet(p);
  if (!(await p.page.locator('[data-sw-chat-panel]').count())) await p.page.locator('[data-sw-chat]').click();
  await p.page.waitForSelector('[data-sw-chat-panel]');
};
const closeChat = async (p) => {
  if (await p.page.locator('[data-sw-chat-panel]').count()) await p.page.locator('[data-sw-chat-close]').click();
};
const sees = async (p, name, { visible = true } = {}) => (await seen(p)).find((r) => r.name === name && (!visible || r.visible));
/** this player's position once they have come to a stop (a slow software-rendered frame can still be moving them after the key is up) */
async function settled(p) {
  let a = await me(p);
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    const b = await me(p);
    if (Math.hypot(b.x - a.x, b.z - a.z) < 0.01) return b;
    a = b;
  }
  throw new Error(`${p.name} never came to a stop`);
}
/** `watcher`'s 3D world draws `who` within 0.35 m of where `who` really is (both read now): the seen pose, else null */
async function seesWhere(watcher, who) {
  const [r, at] = [await sees(watcher, who.name), await me(who)];
  return r && Math.hypot(r.x - at.x, r.z - at.z) < 0.35 ? r : null;
}

/** A touch drag on the stick (CDP touch events: the browser turns them into the pointer events the stick reads), held `ms`. */
async function stickDrag(p, dx, dy, ms) {
  const box = await p.page.locator('.stick').boundingBox();
  assert.ok(box, 'the stick is on screen');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await p.context.newCDPSession(p.page);
  const at = (px, py) => [{ x: px, y: py, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(x, y) });
  for (let i = 1; i <= 6; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x + (dx * i) / 6, y + (dy * i) / 6) });
    await sleep(16);
  }
  await sleep(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/**
 * One deliberate move, and the other screen following it: `who` moves (keys or stick), `watcher` must see their avatar end where they
 * really stopped (within 0.35 m) and move the same way. Returns how long the other screen took to catch up after the move ended (ms).
 */
async function moveAndWatch(who, watcher, how, label) {
  const before = await me(who);
  const seenBefore = await sees(watcher, who.name);
  assert.ok(seenBefore, `${watcher.name} sees ${who.name} before ${label}`);
  if (how.key) {
    await who.page.keyboard.down(how.key);
    await sleep(how.ms);
    await who.page.keyboard.up(how.key);
  } else await stickDrag(who, how.dx, 0, how.ms);
  const after = await settled(who);
  const ended = Date.now();
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  assert.ok(moved > 0.8, `${who.name} really moved ${label} (${moved.toFixed(2)} m)`);
  const caught = await until(
    async () => {
      const r = await sees(watcher, who.name);
      return r && Math.hypot(r.x - after.x, r.z - after.z) < 0.35 ? r : null;
    },
    `${watcher.name}'s screen shows ${who.name} where they stopped after ${label}`,
    5000,
    50,
  );
  const lag = Date.now() - ended;
  // the same direction on both screens
  const own = { x: after.x - before.x, z: after.z - before.z };
  const other = { x: caught.x - seenBefore.x, z: caught.z - seenBefore.z };
  const cos = (own.x * other.x + own.z * other.z) / (Math.hypot(own.x, own.z) * Math.hypot(other.x, other.z) || 1);
  assert.ok(cos > 0.95, `${watcher.name} saw ${who.name} move the same way ${label} (cos ${cos.toFixed(3)})`);
  step(`${label}: ${who.name} moved ${moved.toFixed(2)} m; ${watcher.name}'s screen matched it ${lag} ms after ${who.name} came to a stop`);
  return { lag, before, after };
}

/** `who` jumps (the space bar, or a tap on the button); how high they went on their own screen and on `watcher`'s */
async function jumpAndWatch(who, watcher, how) {
  const top = { own: 0, seen: 0 };
  if (how === 'key') await who.page.keyboard.press('Space');
  else await who.page.locator('.hud-jump').tap();
  for (const t0 = Date.now(); Date.now() - t0 < 2500 && (top.seen < 0.3 || top.own < 0.3); await sleep(30)) {
    const [a, b] = await Promise.all([me(who), sees(watcher, who.name)]);
    top.own = Math.max(top.own, a.air);
    top.seen = Math.max(top.seen, b?.air ?? 0);
  }
  assert.ok(top.own >= 0.3, `${who.name} jumped (${how}): ${top.own} m`);
  assert.ok(top.seen >= 0.3, `${watcher.name} saw ${who.name} jump: ${top.seen} m`);
  await until(async () => (await sees(watcher, who.name)).air === 0 && (await me(who)).air === 0, `${who.name} is back on the ground on both screens`, 5000);
  return top;
}

const report = [];
let failed = null;
try {
  if (!LIVE) {
    await startRelay(PORT_A);
    if (TWO) await startRelay(PORT_B);
  }

  // ---------------- solo play: no connection at all ----------------
  const ali = await person('Ali');
  step('Ali plays alone first: no connection to the relay, no shared-world chip');
  await onboardAt(ali);
  await skipBeats(ali.page);
  await sleep(1500);
  assert.equal(ali.sockets.length, 0, 'solo play opens no WebSocket to the relay');
  assert.equal(ali.calls.length, 0, 'solo play sends no request to the relay');
  assert.equal(await ali.page.locator('[data-sw-chip], [data-sw-chat], [data-sw-mic-btn]').count(), 0, 'no shared-world chip, chat or microphone in solo play');
  assert.equal((await shared(ali)).status, 'off');
  // the street's own button to invite a friend opens the sheet, and that connects nothing
  await ali.page.locator('[data-sw-invite]').tap();
  await ali.page.waitForSelector('.sw-sheet');
  await closeSheet(ali);
  assert.equal(ali.sockets.length, 0, 'the invitation button connects nothing');

  // ---------------- the calls list: AI characters, said in words ----------------
  await ali.page.evaluate(() => window.__lw.useStore.getState().go('calls'));
  await ali.page.waitForSelector('.call-ai-note');
  const aiTags = await ali.page.locator('.call-ai-tag').count();
  assert.ok(aiTags > 0, 'every call partner is tagged AI');
  assert.match(await ali.page.locator('.call-ai-note').innerText(), /AI characters, not real people/);
  await ali.shot('calls-ai');
  // the calls screen's own button to play with a real friend opens the shared-world sheet on the street
  await ali.page.locator('[data-sw-from-calls]').click();
  await ali.page.waitForSelector('.sw-sheet');
  assert.equal(await ali.page.evaluate(() => window.__lw.useStore.getState().screen), 'world');
  assert.equal(ali.sockets.length, 0, 'opening the sheet connects nothing either');
  await ali.shot('sheet-start');

  // ---------------- Ali starts a shared world ----------------
  step('Ali starts a shared world');
  await ali.page.locator('[data-sw-start]').click();
  await ali.page.waitForSelector('[data-sw-status=connected]', { timeout: 15000 });
  assert.equal(ali.sockets.length, 1, 'one connection, made when Ali pressed Start');
  const link = await ali.page.inputValue('.sw-link');
  const code = (await ali.page.locator('[data-sw-code]').innerText()).trim();
  assert.match(code, /^[a-z2-9]{10}$/, 'a ten-letter room code');
  assert.ok(link.includes(`world=${code}`) && link.includes('from=Ali'), `the invitation link carries the room and the inviter (${link})`);
  await assertNoHScroll(ali.page, 'the shared-world sheet');
  await ali.shot('sheet-hosting');
  await closeSheet(ali);
  assert.equal(await ali.page.locator('[data-sw-invite]').count(), 0, 'the invitation button made room for the shared-world row');
  report.push(`invitation: ${link}`);

  // ---------------- Ibrahim, who never played, opens the link ----------------
  const ibrahim = await person('Ibrahim', { iphone: true });
  step('Ibrahim opens the invitation link in another browser, makes a character, and is asked before anything connects');
  if (TWO) {
    await ibrahim.page.goto(BASE, { waitUntil: 'load' });
    await useRelay(ibrahim, PORT_B);
  }
  await onboardAt(ibrahim, link);
  if (TWO) await useRelay(ibrahim, PORT_B); // onboardAt cleared the storage: point the tab at the second relay again
  await ibrahim.page.waitForSelector('[data-sw-accept]', { timeout: 15000 });
  assert.match(await ibrahim.page.locator('.sw-invite').innerText(), /Ali invited you to play together/);
  assert.equal(ibrahim.sockets.length, 0, 'nothing connects before Join');
  await ibrahim.shot('invite-prompt');
  await ibrahim.page.locator('[data-sw-accept]').click();
  await skipBeats(ibrahim.page);
  await until(async () => (await shared(ibrahim)).status === 'connected', 'Ibrahim connected', 15000);
  assert.ok(!(await ibrahim.page.url()).includes('world='), 'the invitation left the address bar');
  await until(async () => (await shared(ali)).members.some((m) => m.name === 'Ibrahim'), 'Ali has Ibrahim in the world', 10000);
  await until(async () => (await shared(ibrahim)).members.some((m) => m.name === 'Ali'), 'Ibrahim has Ali in the world', 10000);
  if (TWO) assert.ok(ibrahim.sockets.every((u) => u.includes(`:${PORT_B}`)) && ali.sockets.every((u) => !u.includes(`:${PORT_B}`)), 'the two are on different relays');

  // ---------------- they meet at the school ----------------
  step('both go to the school (Hanako)');
  await ali.page.evaluate(() => window.__world.teleportNear('hanako'));
  await ibrahim.page.evaluate(() => window.__world.teleportNear('hanako'));
  // Ibrahim steps a little aside, so the two do not stand in one spot
  await ibrahim.page.keyboard.down('d');
  await sleep(500);
  await ibrahim.page.keyboard.up('d');
  await until(() => sees(ali, 'Ibrahim'), "Ibrahim's avatar is drawn on Ali's screen", 8000);
  await until(() => sees(ibrahim, 'Ali'), "Ali's avatar is drawn on Ibrahim's screen", 8000);
  const [aliPos, ibrahimPos] = [await settled(ali), await settled(ibrahim)];
  const where = async (watcher, who) => JSON.stringify({ seen: await sees(watcher, who.name), real: await me(who) });
  const aliSeesIbrahim = await until(() => seesWhere(ali, ibrahim), 'Ali sees Ibrahim where Ibrahim is', 8000).catch(async (e) => {
    throw new Error(`${e.message}: ${await where(ali, ibrahim)}`);
  });
  const ibrahimSeesAli = await until(() => seesWhere(ibrahim, ali), 'Ibrahim sees Ali where Ali is', 8000).catch(async (e) => {
    throw new Error(`${e.message}: ${await where(ibrahim, ali)}`);
  });
  assert.equal(aliSeesIbrahim.place, ibrahimSeesAli.place, 'the same place');
  report.push(`at the school: Ali (${aliPos.x.toFixed(1)}, ${aliPos.z.toFixed(1)}), Ibrahim (${ibrahimPos.x.toFixed(1)}, ${ibrahimPos.z.toFixed(1)}), both drawn on both screens`);
  // both names in both sheets, each tagged as a real person
  for (const [p, other] of [
    [ali, 'Ibrahim'],
    [ibrahim, 'Ali'],
  ]) {
    await openSheet(p);
    const row = p.page.locator('.sw-person:not(.me)', { hasText: other });
    await row.waitFor();
    assert.match(await row.innerText(), /Real person/);
    assert.match(await row.innerText(), /Here/);
    assert.match(await p.page.locator('.sw-person.me').innerText(), new RegExp(p.name));
    await p.shot(`${p.name.toLowerCase()}-sheet-people`);
    await closeSheet(p);
  }
  await sleep(400);
  await ali.shot('ali-at-school');
  await ibrahim.shot('ibrahim-at-school');

  // ---------------- deliberate left / right movement, each seen by the other ----------------
  step('Ali walks right, then left (keys); Ibrahim watches');
  const lags = [];
  lags.push((await moveAndWatch(ali, ibrahim, { key: 'd', ms: 700 }, 'Ali to the right')).lag);
  await ibrahim.shot('ibrahim-sees-ali-right');
  lags.push((await moveAndWatch(ali, ibrahim, { key: 'a', ms: 700 }, 'Ali to the left')).lag);
  await ibrahim.shot('ibrahim-sees-ali-left');
  step('Ibrahim walks right, then left (the touch stick); Ali watches');
  lags.push((await moveAndWatch(ibrahim, ali, { dx: 60, ms: 650 }, 'Ibrahim to the right')).lag);
  await ali.shot('ali-sees-ibrahim-right');
  lags.push((await moveAndWatch(ibrahim, ali, { dx: -60, ms: 650 }, 'Ibrahim to the left')).lag);
  await ali.shot('ali-sees-ibrahim-left');
  report.push(`movement: 4 moves, the other screen matched each within ${Math.max(...lags)} ms of the mover coming to a stop (${lags.join(', ')} ms)`);

  // ---------------- jumping, seen by the other ----------------
  step('Ali jumps (the space bar), then Ibrahim (the button); each sees the other');
  const jumps = [await jumpAndWatch(ali, ibrahim, 'key'), await jumpAndWatch(ibrahim, ali, 'button')];
  report.push(`jumps: Ali ${jumps[0].own.toFixed(2)} m (Ibrahim saw ${jumps[0].seen.toFixed(2)} m), Ibrahim ${jumps[1].own.toFixed(2)} m (Ali saw ${jumps[1].seen.toFixed(2)} m)`);

  // ---------------- messages, both ways, in the chat over the street ----------------
  step('Ibrahim writes to Ali, Ali answers');
  const say = async (p, text) => {
    await openChat(p);
    await p.page.locator('[data-sw-chat-input]').fill(text);
    await p.page.locator('[data-sw-chat-input]').press('Enter');
    await p.page.locator('.sw-log li', { hasText: text }).waitFor();
  };
  const hi = 'こんにちは、アリさん！ Hi Ali';
  await say(ibrahim, hi);
  await until(async () => (await shared(ali)).chat.some((l) => l.name === 'Ibrahim' && l.text === hi), 'Ali received the message', 8000);
  assert.equal((await shared(ali)).unread, 1, "Ali's chat button counts the unread message");
  assert.equal(await ali.page.locator('[data-sw-chat] .dot-badge').innerText(), '1');
  assert.equal((await sees(ali, 'Ibrahim')).saying, hi, "the message floats over Ibrahim's avatar on Ali's screen");
  // the street also shows it as a line; a tap on it opens the chat, which reads it
  const news = ali.page.locator('.sw-news-line', { hasText: hi });
  await news.waitFor({ timeout: 3000 });
  assert.match(await news.innerText(), /^Ibrahim/);
  await ali.shot('ali-sees-message');
  await news.tap();
  await ali.page.waitForSelector('[data-sw-chat-panel]');
  assert.equal((await shared(ali)).unread, 0, 'the open chat has been read');
  assert.equal(await ali.page.locator('.sw-news-line').count(), 0, 'no line on the street while the chat is open');
  const back = 'Hi Ibrahim! げんき？';
  await say(ali, back);
  await until(async () => (await shared(ibrahim)).chat.some((l) => l.name === 'Ali' && l.text === back), 'Ibrahim received the answer', 8000);
  await ibrahim.page.locator('.sw-log li', { hasText: back }).waitFor();
  assert.equal((await shared(ibrahim)).unread, 0, 'what arrives in the open chat is read');
  assert.equal(await ali.page.locator('.sw-log li', { hasText: hi }).count(), 1, 'the first message is in Ali’s log');
  // a ready-made line in the language being learned, with its meaning on both sides
  await ali.page.locator('[data-sw-quick=where]').tap();
  const asked = ibrahim.page.locator('.sw-log li', { hasText: 'いまどこ？' });
  await asked.waitFor({ timeout: 8000 });
  assert.match(await asked.innerText(), /Where are you\?/);
  await assertNoHScroll(ibrahim.page, 'the chat');
  await ibrahim.shot('ibrahim-chat');
  for (const p of [ali, ibrahim]) await closeChat(p);
  report.push('messages: Ibrahim → Ali and Ali → Ibrahim, in the logs, over the avatars and as a line on the street; a ready-made line with its meaning');

  // ---------------- voice ----------------
  step('both turn voice on (fake microphones); the call must connect and carry audio both ways');
  const talk = async (from) => {
    for (const p of [ali, ibrahim]) {
      if (from === 'sheet') {
        await openSheet(p);
        await p.page.locator('[data-sw-voice=on]').click();
        await p.page.waitForSelector('[data-sw-mic=on]', { timeout: 10000 });
      } else {
        await closeSheet(p);
        await p.page.locator('[data-sw-mic-btn=off]').tap();
        await p.page.waitForSelector('[data-sw-mic-btn=on]', { timeout: 10000 });
      }
    }
    for (const [p, other] of [
      [ali, 'Ibrahim'],
      [ibrahim, 'Ali'],
    ])
      await until(async () => (await shared(p)).members.find((m) => m.name === other)?.call === 'connected', `${p.name}'s call with ${other} connected`, 20000, 250);
  };
  const stats = async (p) => Object.values(await p.page.evaluate(() => window.__lw.voiceStats()));
  await talk('sheet');
  await sleep(2500);
  const [sa, sb] = [await stats(ali), await stats(ibrahim)];
  assert.equal(sa.length, 1);
  assert.equal(sb.length, 1);
  assert.ok(sa[0].received > 2000 && sb[0].received > 2000, `audio arrived both ways (Ali got ${sa[0].received} B, Ibrahim got ${sb[0].received} B)`);
  assert.match(await ali.page.locator('.sw-person:not(.me)', { hasText: 'Ibrahim' }).innerText(), /Voice: close and clear/);
  await ali.shot('ali-voice');
  report.push(`voice: connected both ways; audio received Ali ${sa[0].received} B, Ibrahim ${sb[0].received} B in ~2.5 s`);

  // ---------------- voice by distance ----------------
  step('Ali walks 36 m down the street and back: both hear each other fade away and return');
  for (const p of [ali, ibrahim]) await closeSheet(p);
  const nearBy = [await plays(ali), await plays(ibrahim)];
  assert.deepEqual([nearBy[0].by, nearBy[0].loud, nearBy[0].paused], ['element', 1, false], "Ali hears Ibrahim's voice in full, from an audio element");
  assert.deepEqual([nearBy[1].by, nearBy[1].loud, nearBy[1].elementMuted], ['gain', 1, true], "Ibrahim's device hears Ali's in full, through a gain");
  assert.ok(nearBy[1].out > 0.02, `sound comes out of it (${nearBy[1].out})`);
  const start = await me(ali);
  /** walks Ali to (x, z) and keeps, all the way, how far apart the two are and how loud each hears the other */
  const walkTo = async (x, z) => {
    await ali.page.evaluate(([x, z]) => window.__world.walkTo(x, z), [x, z]);
    const way = [];
    for (const t0 = Date.now(); Date.now() - t0 < 45000; await sleep(150)) {
      const [a, b, la, lb, going] = [await me(ali), await me(ibrahim), (await stats(ali))[0]?.loud, (await stats(ibrahim))[0]?.loud, await ali.page.evaluate(() => window.__world.walking)];
      way.push({ m: Math.hypot(a.x - b.x, a.z - b.z), la, lb });
      if (!going) break;
    }
    await sleep(2500); // (the last steps reach the other screen, and the voice gets there)
    return way;
  };
  const out = await walkTo(40, -6);
  const far = { m: Math.hypot((await me(ali)).x - (await me(ibrahim)).x, (await me(ali)).z - (await me(ibrahim)).z), a: await plays(ali), b: await plays(ibrahim) };
  assert.ok(far.m > 31, `Ali is out of earshot (${far.m.toFixed(1)} m)`);
  assert.equal(far.a.loud, 0, 'Ali hears nothing any more');
  assert.deepEqual([far.b.loud, far.b.out], [0, 0], "nothing comes out of Ibrahim's device any more");
  for (const who of ['la', 'lb']) {
    const heard = out.map((x) => x[who]);
    for (let i = 1; i < heard.length; i++) assert.ok(heard[i] <= heard[i - 1] + 0.001, `it only gets quieter on the way out (${who}: ${heard.map((v) => v.toFixed(2)).join(' ')})`);
    assert.ok(heard.filter((v) => v > 0.05 && v < 0.95).length >= 5, `and it fades, in steps (${who}: ${heard.map((v) => v.toFixed(2)).join(' ')})`);
  }
  await openSheet(ibrahim);
  assert.match(await ibrahim.page.locator('.sw-person:not(.me)', { hasText: 'Ali' }).innerText(), /Voice: too far away/);
  await ibrahim.shot('ibrahim-ali-far');
  await closeSheet(ibrahim);
  assert.ok((await stats(ibrahim))[0].state === 'connected', 'the call itself goes on');
  await walkTo(start.x, start.z);
  const again = [await plays(ali), await plays(ibrahim)];
  assert.deepEqual([again[0].loud, again[1].loud], [1, 1], 'close together again, both hear each other in full');
  assert.ok(again[1].out > 0.02, `and sound comes out of Ibrahim's device again (${again[1].out})`);
  const some = [2, 8, 12, 16, 20, 25, 30].map((m) => out.reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a))).map((x) => `${x.m.toFixed(0)} m ${Math.round(x.lb * 100)}%`);
  report.push(`voice by distance, as Ibrahim heard Ali walk away: ${some.join(', ')}; silent at ${far.m.toFixed(0)} m; in full again on return (an audio element for Ali, a Web Audio gain for Ibrahim)`);

  // muting stops the level; voice off ends the call on both sides
  for (const p of [ali, ibrahim]) await openSheet(p);
  await ibrahim.page.locator('.sw-sheet button[aria-pressed]').click();
  await ibrahim.page.waitForSelector('[data-sw-mic=muted]');
  await ibrahim.page.locator('[data-sw-voice=off]').click();
  await ibrahim.page.waitForSelector('[data-sw-mic=off]');
  await until(async () => (await shared(ali)).members.find((m) => m.name === 'Ibrahim')?.voice === false, "Ali sees Ibrahim's voice off", 8000);
  await until(async () => (await ali.page.evaluate(() => window.__lw.voiceStats()).then((s) => Object.keys(s).length)) === 0, "Ali's call ended", 8000);
  await ali.page.locator('[data-sw-voice=off]').click();
  for (const p of [ali, ibrahim]) await closeSheet(p);

  // ---------------- leaving, and joining again by code ----------------
  step('Ibrahim leaves; Ali sees it; Ibrahim joins again with the code');
  await openSheet(ibrahim);
  await ibrahim.page.locator('[data-sw-leave]').click();
  await until(async () => (await shared(ibrahim)).status === 'off', "Ibrahim's shared world is off", 5000);
  await until(async () => !(await shared(ali)).members.some((m) => m.name === 'Ibrahim'), 'Ali no longer has Ibrahim', 5000);
  assert.equal(await sees(ali, 'Ibrahim', { visible: false }), undefined, "Ibrahim's avatar is gone from Ali's world");
  assert.equal((await seen(ibrahim)).length, 0, "Ali's avatar is gone from Ibrahim's world");
  await ibrahim.page.locator('#sw-code-in').fill(code);
  await ibrahim.page.locator('.sw-code button[type=submit]').click();
  await until(async () => (await shared(ibrahim)).status === 'connected', 'Ibrahim connected again', 10000);
  await until(() => sees(ali, 'Ibrahim'), 'Ali sees Ibrahim again', 8000);
  await closeSheet(ibrahim);
  report.push('leave and join: Ibrahim left (gone from Ali’s list and world), joined again by code');

  // ---------------- a dropped network ----------------
  step("Ibrahim's network drops for 6 s and comes back");
  await ibrahim.context.setOffline(true);
  const awayShown = await until(async () => (await shared(ali)).members.find((m) => m.name === 'Ibrahim')?.away, 'Ali sees Ibrahim reconnecting', 45000, 250).then(
    () => true,
    () => false,
  );
  await sleep(1000);
  await ibrahim.context.setOffline(false);
  await until(async () => (await shared(ibrahim)).status === 'connected', 'Ibrahim reconnected', 30000, 250);
  await until(async () => (await shared(ali)).members.find((m) => m.name === 'Ibrahim')?.away === false, 'Ali sees Ibrahim back', 10000);
  assert.equal((await shared(ali)).members.filter((m) => m.name === 'Ibrahim').length, 1, 'still one Ibrahim');
  await moveAndWatch(ibrahim, ali, { key: 'd', ms: 500 }, 'Ibrahim after reconnecting');
  report.push(`network drop: ${awayShown ? 'Ali saw "Reconnecting…", then' : 'the drop was too short for Ali to see it; then'} Ibrahim came back as the same player and moved`);

  // ---------------- past the time limit of a connection, in a call ----------------
  /** both players for `ms`: every connection state, microphone state, call state and "reconnecting" either screen showed */
  const watch = async (ms) => {
    const showed = { status: new Set(), mic: new Set(), call: new Set(), friend: new Set() };
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(100))
      for (const s of await Promise.all([shared(ali), shared(ibrahim)])) {
        showed.status.add(s.status);
        showed.mic.add(s.mic);
        const m = s.members[0];
        showed.call.add(m?.call ?? 'none');
        showed.friend.add(!m ? 'gone' : m.away ? 'reconnecting' : 'here');
      }
    return Object.fromEntries(Object.entries(showed).map(([k, v]) => [k, [...v].join('/')]));
  };
  const heard = async () => [(await stats(ali))[0]?.received ?? 0, (await stats(ibrahim))[0]?.received ?? 0];
  step(`both turn voice on again and stay for ${LIMIT_S + 10} s: every connection open now is ended by then (time limit ${LIMIT_S} s)`);
  await talk('street'); // (the microphone button on the HUD this time)
  const socketsBefore = [ali.sockets.length, ibrahim.sockets.length];
  const quiet = { status: 'connected', mic: 'on', call: 'connected', friend: 'here' };
  assert.deepEqual(await watch((LIMIT_S + 10) * 1000), quiet, 'nobody noticed the time limit: connected, voice on, the call up and the friend there all the time');
  const opened = [ali.sockets.length - socketsBefore[0], ibrahim.sockets.length - socketsBefore[1]];
  assert.ok(opened.every((n) => n >= 1), `both opened new connections meanwhile (${opened.join(', ')})`);
  const [h0, h1] = [await heard(), (await sleep(2500), await heard())];
  assert.ok(h1[0] - h0[0] > 2000 && h1[1] - h0[1] > 2000, `audio still arrives both ways (${h1[0] - h0[0]} B and ${h1[1] - h0[1]} B in 2.5 s)`);
  await moveAndWatch(ali, ibrahim, { key: 'a', ms: 500 }, 'Ali after the time limit');
  report.push(`time limit (${LIMIT_S} s per connection): in a call for ${LIMIT_S + 10} s; new connections: Ali ${opened[0]}, Ibrahim ${opened[1]}; neither screen ever showed a reconnect, and the call never stopped`);

  if (!LIVE) {
    // ---------------- the relay restarts (a new version of the site, a server going away), in a call ----------------
    step('the relay restarts in the middle of the call: both come back by themselves, still talking');
    await killRelay(PORT_A);
    if (TWO) await killRelay(PORT_B);
    await until(async () => (await shared(ali)).status !== 'connected', 'Ali notices the relay is gone', 10000);
    await ali.shot('ali-reconnecting');
    await startRelay(PORT_A);
    if (TWO) await startRelay(PORT_B);
    for (const p of [ali, ibrahim]) await until(async () => (await shared(p)).status === 'connected', `${p.name} reconnected after the restart`, 30000, 250);
    await until(async () => (await shared(ali)).members[0]?.away === false, 'Ali sees Ibrahim back after the restart', 15000);
    await until(async () => (await shared(ibrahim)).members[0]?.away === false, 'Ibrahim sees Ali back after the restart', 15000);
    for (const p of [ali, ibrahim]) {
      const s = await shared(p);
      assert.deepEqual([s.mic, s.members[0].voice, s.members[0].call], ['on', true, 'connected'], `${p.name} is still in the call after the restart`);
    }
    await moveAndWatch(ali, ibrahim, { key: 'd', ms: 500 }, 'Ali after the restart');
    report.push('relay restart: both reconnected by themselves, still in their call, and saw each other move again');
  }
  // voice off again, before the third player: the call ends on both sides
  for (const p of [ali, ibrahim]) {
    await openSheet(p);
    await p.page.locator('[data-sw-voice=off]').click();
    await p.page.waitForSelector('[data-sw-mic=off]');
    await closeSheet(p);
  }

  // ---------------- another room: isolation ----------------
  step('Chika starts her own shared world: nobody sees anybody across rooms');
  const chika = await person('Chika');
  await onboardAt(chika);
  await skipBeats(chika.page);
  if (TWO) await useRelay(chika, PORT_B);
  await chika.page.evaluate(() => window.__world.teleportNear('hanako'));
  await openSheet(chika);
  await chika.page.locator('[data-sw-start]').click();
  await chika.page.waitForSelector('[data-sw-status=connected]');
  const chikaCode = (await chika.page.locator('[data-sw-code]').innerText()).trim();
  assert.notEqual(chikaCode, code, 'a different room');
  await sleep(2000);
  assert.equal((await shared(chika)).members.length, 0, 'Chika is alone in her room');
  assert.equal((await seen(chika)).length, 0, 'Chika sees no one');
  for (const p of [ali, ibrahim]) {
    assert.ok(!(await shared(p)).members.some((m) => m.name === 'Chika'), `${p.name} does not have Chika`);
    assert.ok(!(await seen(p)).some((r) => r.name === 'Chika'), `${p.name} does not see Chika`);
  }
  await chika.shot('chika-alone');
  report.push('isolation: Chika, in her own room at the same school, saw nobody and nobody saw her');

  for (const p of people) {
    const errors = p.logs.filter((l) => /\[pageerror\]|\[error\]/.test(l) && !/Failed to load resource|ERR_|net::|favicon|googleapis|gstatic|WebSocket/.test(l));
    assert.equal(errors.length, 0, `${p.name}: no console errors\n${errors.join('\n')}`);
  }
} catch (e) {
  failed = e;
} finally {
  for (const p of people) await p.browser.close().catch(() => undefined);
  for (const port of [...relays.keys()]) await killRelay(port);
}
console.log(`\n${report.map((r) => `  - ${r}`).join('\n')}`);
if (failed) {
  console.error(failed);
  process.exit(1);
}
console.log(`shared-world${LIVE ? ` (live: ${BASE})` : TWO ? ' (two relays, Redis)' : ''}: PASS`);
