// Shared helpers for driving the app in the preinstalled Chromium.
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';

export function chromiumPath() {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  const direct = `${root}/chromium`;
  if (existsSync(direct)) {
    // `chromium` may itself be the install dir or a launcher
    const candidates = ['chrome-linux/chrome', 'chrome', 'chrome-linux64/chrome'];
    for (const c of candidates) if (existsSync(`${direct}/${c}`)) return `${direct}/${c}`;
    return direct;
  }
  const dirs = readdirSync(root).filter((d) => d.startsWith('chromium-'));
  for (const d of dirs) for (const c of ['chrome-linux/chrome', 'chrome-linux64/chrome']) if (existsSync(`${root}/${d}/${c}`)) return `${root}/${d}/${c}`;
  throw new Error('No Chromium found');
}

/**
 * HEADED=1 (under `xvfb-run -a`) lets the browser put the page together with acceleration, as a phone does. Without it that happens in software,
 * which has a flaw of its own: where an opaque box covers the lower part of the 3D canvas (the reply area on a phone), a strip as high as the
 * box can be missing at the canvas's top. It is the browser's: the game's own picture (canvas.toDataURL) and an accelerated browser are whole.
 */
export async function launch({ width = 412, height = 860, dpr = 2, mobile = true, locale = 'en-US', colorScheme = 'light' } = {}) {
  // E2E_SIZE=375x548: every test that opens a phone opens this one (between the bars of its browser a phone has much less height than its screen)
  const size = mobile && /^(\d+)x(\d+)$/.exec(process.env.E2E_SIZE ?? '');
  if (size) [width, height] = [Number(size[1]), Number(size[2])];
  const browser = await chromium.launch({
    executablePath: chromiumPath(),
    headless: !process.env.HEADED,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--enable-webgl'],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    isMobile: mobile,
    hasTouch: mobile,
    locale,
    colorScheme,
  });
  const page = await context.newPage();
  const logs = [];
  // (the browser's own line about a file it could not load does not name the file)
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}${/^Failed to load resource/.test(m.text()) ? ` <${m.location().url}>` : ''}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  return { browser, context, page, logs };
}
