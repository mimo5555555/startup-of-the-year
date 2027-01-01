// What the site shows of itself outside the page (index.html, tools/brand/make.mjs): the icon in the browser tab and on a home screen, and the
// picture and words of a link in a chat, an invitation to a friend's world above all. Every file the head names is there, in the size it says.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEGAL_PAGES, businessOf, renderLegalPage } from '../src/legal/pages';
import { siteOrigin, withOrigin } from '../src/legal/site';

const at = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const html = readFileSync(at('../index.html'), 'utf8');
const file = (path: string) => at(`../public${path}`);
const meta = (name: string) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '';
/** the files of ours a page names in its head */
const named = (page: string) => [...page.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="(\/[^"]+)"/g)].map((m) => m[1]!);

/** width and height of a JPEG, from its frame header */
function jpegSize(b: Buffer): [number, number] {
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) {
    const kind = b[i + 1]!;
    if (kind >= 0xc0 && kind <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  }
  throw new Error('no frame header');
}

describe("the site's head", () => {
  it('names an icon for the tab and one for a home screen, and both are there', () => {
    expect(named(html)).toEqual(['/favicon.ico', '/icon.svg', '/apple-touch-icon.png']);
    for (const f of named(html)) expect(existsSync(file(f)), f).toBe(true);
    const ico = readFileSync(file('/favicon.ico'));
    expect(Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16])).toEqual([16, 32, 48]);
    const png = readFileSync(file('/apple-touch-icon.png'));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
    expect(readFileSync(file('/icon.svg'), 'utf8')).not.toMatch(/<script|href="http|class=/);
  });

  it('gives a link its words and a picture of the size it says, small enough for a chat', () => {
    for (const name of ['description', 'og:title', 'og:description', 'og:image:alt']) expect(meta(name).length, name).toBeGreaterThan(10);
    expect(meta('og:description').length).toBeLessThan(110);
    const picture = readFileSync(file(meta('og:image')));
    expect(jpegSize(picture)).toEqual([Number(meta('og:image:width')), Number(meta('og:image:height'))]);
    expect(picture.length).toBeLessThan(300_000);
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it("gives the picture its full address on the project's own domain", () => {
    const origin = siteOrigin({ VERCEL_PROJECT_PRODUCTION_URL: 'play.example.com' });
    expect(origin).toBe('https://play.example.com');
    expect(withOrigin(html, origin)).toContain('<meta property="og:image" content="https://play.example.com/preview.jpg" />');
    // elsewhere (this machine, a name that is no host) the page stays as it is
    for (const env of [{}, { VERCEL_PROJECT_PRODUCTION_URL: ' ' }, { VERCEL_PROJECT_PRODUCTION_URL: 'x"><script>' }]) expect(withOrigin(html, siteOrigin(env))).toBe(html);
  });

  it('the policy pages wear the same icon', () => {
    for (const lang of ['en', 'ar'] as const) for (const page of LEGAL_PAGES) expect(named(renderLegalPage(page, lang, businessOf({})))).toEqual(['/favicon.ico', '/icon.svg']);
  });
});
