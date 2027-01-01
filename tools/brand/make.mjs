// The site's icon and the picture of its link previews, made from the game itself:
//   icon.svg, favicon.ico (16, 32, 48 px), apple-touch-icon.png (180 px): Koko (apps/mobile/src/guide/Koko.tsx) on the game's pink
//   preview.jpg (1200 x 630): five people of Madrid on their street, each saying hello in one of the five languages
// Usage, with the dev server or a build running: BASE=http://127.0.0.1:5173/ node tools/brand/make.mjs [--icons | --preview]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { launch } from '../e2e/browser.mjs';
import { openTown } from '../e2e/game/_town.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = process.env.OUT ?? `${ROOT}apps/mobile/public/`;
const only = process.argv[2];
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------------------------------------------------------- the icon
/** Koko's drawing as plain SVG, without the classes only the app's CSS knows */
async function koko(mood) {
  const bundle = await build({
    stdin: {
      contents: `import { renderToStaticMarkup } from 'react-dom/server'; import { createElement } from 'react'; import { Koko } from './apps/mobile/src/guide/Koko'; export const svg = (mood) => renderToStaticMarkup(createElement(Koko, { mood }));`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true, format: 'cjs', platform: 'node', jsx: 'automatic', write: false, logLevel: 'error',
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url));
  return mod.exports.svg(mood).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/ class="[^"]*"/g, '').replace(/koko-neck-[A-Za-z0-9_-]*/g, 'neck');
}
/** `round`: the corners of the square (a phone rounds its own icons) */
const iconSvg = (drawing, round) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#f0769a"/><stop offset="1" stop-color="#d8416d"/></linearGradient><clipPath id="edge"><rect width="64" height="64" rx="${round}"/></clipPath></defs><g clip-path="url(#edge)"><rect width="64" height="64" fill="url(#bg)"/><svg viewBox="24 6 52 52" width="64" height="64">${drawing}</svg></g></svg>\n`;

/** an .ico that holds PNGs (every browser since Internet Explorer 9 reads them) */
function ico(pngs) {
  const head = Buffer.alloc(6 + pngs.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let at = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    head.writeUInt8(size, e);
    head.writeUInt8(size, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(at, e + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

async function icons() {
  const drawing = await koko('excited');
  const rounded = iconSvg(drawing, 14);
  const { browser, page } = await launch({ width: 200, height: 200, dpr: 1, mobile: false });
  const png = async (svg, size) => {
    await page.setContent(`<body style="margin:0"><img width="${size}" height="${size}" style="display:block" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
    return page.screenshot({ clip: { x: 0, y: 0, width: size, height: size }, omitBackground: true });
  };
  writeFileSync(`${OUT}icon.svg`, rounded);
  writeFileSync(`${OUT}favicon.ico`, ico(await [16, 32, 48].reduce(async (all, size) => [...(await all), { size, data: await png(rounded, size) }], Promise.resolve([]))));
  writeFileSync(`${OUT}apple-touch-icon.png`, await png(iconSvg(drawing, 0), 180));
  await browser.close();
}

// ---------------------------------------------------------------------------------------------------------------- the preview
const HELLO = [['rafa', 'Hallo!', 'de'], ['nadia', 'Привет!', 'ru'], ['lucia', '¡Hola!', 'es'], ['javi', 'こんにちは', 'ja'], ['lola', 'Hoi!', 'nl']];

async function preview() {
  const t = await openTown('preview', 'es', { now: '2027-06-07T09:40:00Z' });
  const { page } = t;
  await page.setViewportSize({ width: 1200, height: 630 });
  await t.onboard();
  await page.evaluate(() => window.__lw.useStore.getState().updateSettings({ graphics: 'high' }));
  // the five stand in a row on the street before the shops and look at the camera (only for this picture: every frame, over what the world does)
  await page.evaluate((ids) => {
    const w = window.__world;
    const V = w.camera.position.constructor;
    const everybody = [...w.npcs, ...w.awayNpcs];
    const five = ids.map((id) => everybody.find((n) => n.id === id));
    const mid = new V(-24.6, 0, -3.4);
    const eye = new V(-24.0, 1.72, 2.5);
    const look = new V(-24.55, 1.62, -3.4);
    const follow = w.updateCamera.bind(w);
    w.updateCamera = (dt) => {
      follow(dt);
      for (const n of everybody) n.badge.visible = n.label.visible = false;
      w.player.root.visible = false;
      five.forEach((n, i) => {
        const k = i - 2;
        n.avatar.root.visible = true;
        n.avatar.root.position.set(mid.x + k * 1.3, 0, mid.z - Math.abs(k) * 0.24);
        n.avatar.root.rotation.y = Math.atan2(eye.x - n.avatar.root.position.x, eye.z - n.avatar.root.position.z);
        n.avatar.lookToward(eye);
        n.avatar.setEmotion(i % 2 ? 'happy' : 'excited');
      });
      w.camera.position.copy(eye);
      w.camera.lookAt(look);
      w.camera.fov = 37;
      w.camera.updateProjectionMatrix();
    };
  }, HELLO.map(([id]) => id));
  await t.sleep(2500);
  // where each head's top is on the picture
  const heads = await page.evaluate((ids) => {
    const w = window.__world;
    const everybody = [...w.npcs, ...w.awayNpcs];
    return ids.map((id) => {
      const n = everybody.find((x) => x.id === id);
      const p = n.avatar.root.position.clone();
      p.y = 1.78 * n.avatar.root.scale.y;
      p.project(w.camera);
      return { x: ((p.x + 1) / 2) * 1200, y: ((1 - p.y) / 2) * 630 };
    });
  }, HELLO.map(([id]) => id));
  await page.evaluate(([hello, at]) => {
    document.querySelector('.hud')?.remove();
    const css = document.createElement('style');
    css.textContent = `.hud, .toast, [class*=guide], [class*=hud] { display: none !important; }
      .pv { position: fixed; inset: 0; z-index: 9999; font-family: Nunito, sans-serif; color: #fff; background: linear-gradient(180deg, rgba(36,31,61,.95) 0, rgba(36,31,61,.88) 24%, rgba(36,31,61,0) 44%); }
      .pv h1 { margin: 0; padding-top: 30px; text-align: center; font: 800 84px/1 Nunito, sans-serif; letter-spacing: -1px; }
      .pv p { margin: 12px 0 0; text-align: center; font: 700 32px/1.2 Nunito, sans-serif; color: #ffe3ec; }
      .pv b { position: absolute; transform: translate(-50%, -100%); background: #fff; color: #2a2447; border-radius: 22px; padding: 8px 20px 10px; font: 800 30px/1.15 Nunito, 'Zen Maru Gothic', sans-serif; white-space: nowrap; box-shadow: 0 6px 18px rgba(20,16,40,.28); }
      .pv b::after { content: ''; position: absolute; left: 50%; bottom: -10px; margin-left: -11px; border: 11px solid transparent; border-bottom: 0; border-top-color: #fff; }`;
    document.head.append(css);
    const el = document.createElement('div');
    el.className = 'pv';
    el.innerHTML = '<h1>Language World</h1><p>Learn a language by living in it</p>';
    hello.forEach(([, text, lang], i) => {
      const b = document.createElement('b');
      b.textContent = text;
      b.lang = lang;
      b.style.left = `${at[i].x}px`;
      b.style.top = `${at[i].y - 12}px`;
      el.append(b);
    });
    document.body.append(el);
  }, [HELLO, heads]);
  await page.evaluate(() => document.fonts.ready);
  await t.sleep(600);
  await page.screenshot({ path: `${OUT}preview.jpg`, type: 'jpeg', quality: 84 });
  await t.browser.close();
}

if (only !== '--preview') await icons();
if (only !== '--icons') await preview();
console.log(`brand: written to ${OUT}`);
