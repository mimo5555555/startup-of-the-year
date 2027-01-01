// The website's policy pages (src/legal/pages.ts, src/legal/site.ts, docs/LEGAL.md): every page in English and Arabic is a whole document
// with its language and direction, the four-page menu and the switch to the other language; the business's details come only from the
// environment (missing ones left out, odd values refused, everything escaped); the prices are the server's; the privacy policy names
// everyone data goes to; links go only to our pages, mail or https; nothing is left unfilled; the Arabic never guesses the reader's gender;
// the dev server answers the clean addresses and a build writes all eight files.
import { describe, expect, it } from 'vitest';
import vercel from '../../../vercel.json';
import { PAYMOB_PACKS } from '../../../api/_lib/paymob';
import { LEGAL_PAGES, PACK_PRICES, UPDATED, businessOf, legalFile, legalHref, legalTexts, lineHtml, renderLegalPage, type Business, type LegalLang } from '../src/legal/pages';
import { legalPageOf, legalSite } from '../src/legal/site';
import { genderedWords } from './_arabicGender';

const NONE: Business = { name: null, address: null, phone: null, email: null };
const FULL = businessOf({ BUSINESS_NAME: 'Example Studio', BUSINESS_ADDRESS: '12 Example Street, Cairo', BUSINESS_PHONE: '+20 100 000 0000', GOEN_SUPPORT_EMAIL: 'help@game.example' });
const LANGS: LegalLang[] = ['en', 'ar'];
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!);

describe('the business, from the environment', () => {
  it('takes what people paste (spaces, quotes, NAME=) and refuses what is not an e-mail or a phone number', () => {
    expect(FULL).toEqual({ name: 'Example Studio', address: '12 Example Street, Cairo', phone: '+20 100 000 0000', email: 'help@game.example' });
    expect(businessOf({ BUSINESS_NAME: ' "Example  Studio" ', GOEN_SUPPORT_EMAIL: 'GOEN_SUPPORT_EMAIL=help@game.example', BUSINESS_ADDRESS: '1 St\nCairo' })).toEqual({
      name: 'Example Studio',
      address: '1 St Cairo',
      phone: null,
      email: 'help@game.example',
    });
    expect(businessOf({ GOEN_SUPPORT_EMAIL: 'not an email', BUSINESS_PHONE: 'call me', BUSINESS_NAME: 'x'.repeat(121) })).toEqual(NONE);
    expect(businessOf({ GOEN_SUPPORT_EMAIL: 'a<b>@game.example' }).email).toBeNull();
    expect(businessOf({})).toEqual(NONE);
  });
});

describe('every page, in both languages', () => {
  it('is a whole document with its language, direction, title, date, the menu and the switch to the other language', () => {
    for (const lang of LANGS) {
      const other = lang === 'ar' ? 'en' : 'ar';
      for (const page of LEGAL_PAGES) {
        for (const b of [NONE, FULL]) {
          const html = renderLegalPage(page, lang, b);
          expect(html.startsWith('<!doctype html>')).toBe(true);
          expect(html).toContain(`<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`);
          expect(html).toMatch(/<title>[^<]+ · Language World<\/title>/);
          expect(html.match(/<h1>/g)).toHaveLength(1);
          expect(html).toContain(UPDATED[lang]);
          for (const p of LEGAL_PAGES) expect(html).toContain(`href="${legalHref(p, lang)}"`);
          expect(html).toContain(`<a href="${legalHref(page, lang)}" aria-current="page">`);
          expect(html).toContain(`class="switch" href="${legalHref(page, other)}"`);
          // nothing unfilled, no script, our pages / mail / phone / https only
          expect(html, `${lang} ${page}`).not.toMatch(/\{\w+\}|<script|\]\(/);
          for (const h of hrefs(html)) expect(h, `${lang} ${page}`).toMatch(/^(\/|\/favicon\.ico|\/icon\.svg|\/(ar\/)?(contact|refunds|terms|privacy)|mailto:help@game\.example|tel:\+201000000000)$/);
        }
      }
    }
  });

  it("shows the business's details where they are set and only those; the contact page says when there are none", () => {
    for (const lang of LANGS) {
      const none = renderLegalPage('contact', lang, NONE);
      expect(none).toContain(lang === 'ar' ? 'ستُضاف بيانات التواصل هنا قريبًا.' : 'Our contact details will be listed here soon.');
      expect(none).not.toContain('mailto:');
      // with no e-mail, the refund request points at the contact page
      expect(renderLegalPage('refunds', lang, NONE)).toContain(`href="${legalHref('contact', lang)}"`);
      const full = renderLegalPage('contact', lang, FULL);
      for (const s of ['Example Studio', '12 Example Street, Cairo', '+20 100 000 0000', 'mailto:help@game.example', 'tel:+201000000000']) expect(full).toContain(s);
      expect(full).not.toMatch(/listed here soon|ستُضاف بيانات التواصل/);
      expect(renderLegalPage('terms', lang, FULL)).toContain('<bdi>Example Studio</bdi>');
      expect(renderLegalPage('terms', lang, NONE)).not.toMatch(/run by|يديرها/);
      // every page's footer names who to write to
      for (const page of LEGAL_PAGES) expect(renderLegalPage(page, lang, FULL)).toMatch(/<footer>[\s\S]*Example Studio[\s\S]*help@game\.example/);
    }
  });

  it('escapes whatever the environment holds', () => {
    const b = { ...FULL, name: '<script>alert(1)</script> & [x](https://evil.example)', address: '"quoted" <b>' };
    for (const page of LEGAL_PAGES) {
      const html = renderLegalPage(page, 'en', b);
      expect(html).not.toContain('<script>alert');
      expect(html).not.toContain('href="https://evil.example"');
      expect(html).not.toContain('<b>');
    }
    expect(renderLegalPage('contact', 'en', b)).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; [x](https://evil.example)');
  });

  it('makes links only of our pages, mail and https; anything else in brackets stays text', () => {
    expect(lineHtml('See [our terms](/terms) and {email}.', { email: '<a href="mailto:a@b.co">a@b.co</a>' })).toBe(
      'See <a href="/terms"><bdi>our terms</bdi></a> and <a href="mailto:a@b.co">a@b.co</a>.',
    );
    expect(lineHtml('[bad](javascript:alert(1)) [ok](https://x.example) <i>', {})).toBe(
      '[bad](javascript:alert(1)) <a href="https://x.example"><bdi>ok</bdi></a> &lt;i&gt;',
    );
  });
});

describe('what the pages say', () => {
  it("lists the server's own packs and prices", () => {
    expect(PACK_PRICES.map((p) => ({ goen: p.goen, bonus: p.bonus, cents: p.egp * 100 }))).toEqual(PAYMOB_PACKS.map((p) => ({ goen: p.goen, bonus: p.bonus, cents: p.cents })));
    expect(PAYMOB_PACKS.every((p) => p.currency === 'egp')).toBe(true);
    const en = renderLegalPage('refunds', 'en', NONE);
    for (const s of ['120 Goen: EGP 29', '650 Goen, including a 50 Goen bonus: EGP 145', '1,400 Goen, including a 200 Goen bonus: EGP 290']) expect(en).toContain(s);
    const ar = renderLegalPage('refunds', 'ar', NONE);
    for (const s of ['120 غوإن: 29 جنيهًا مصريًا', '650 غوإن، منها 50 غوإن هدية: 145 جنيهًا مصريًا', '1,400 غوإن، منها 200 غوإن هدية: 290 جنيهًا مصريًا']) expect(ar).toContain(s);
  });

  it('the privacy policy names everyone data goes to, and the refund window, in both languages', () => {
    for (const lang of LANGS) {
      const privacy = renderLegalPage('privacy', lang, FULL);
      for (const who of ['Vercel', 'Anthropic', 'Claude', 'Paymob', 'Upstash', 'Google Fonts', 'Chrome', 'Safari']) expect(privacy, `${lang} ${who}`).toContain(who);
      expect(renderLegalPage('refunds', lang, FULL)).toContain(lang === 'ar' ? '14 يومًا' : '14 days');
      expect(renderLegalPage('terms', lang, FULL)).toContain(lang === 'ar' ? 'جمهورية مصر العربية' : 'Arab Republic of Egypt');
    }
  });

  it('the privacy policy names the country the shared-world server runs in (vercel.json)', () => {
    const countries: Record<string, Record<LegalLang, string>> = { fra1: { en: 'the shared-world server (Germany)', ar: 'خادم العالم المشترك (ألمانيا)' } };
    const [region, ...more] = vercel.functions['api/world.ts'].regions;
    expect(more).toEqual([]); // (two regions would split rooms between continents)
    for (const lang of LANGS) expect(renderLegalPage('privacy', lang, FULL)).toContain(countries[region!]?.[lang] ?? `the country of ${region}`);
  });

  it('never guesses the reader’s gender in Arabic (GAME_DESIGN §8.5), and never slips English into it', () => {
    expect(genderedWords(legalTexts('ar'))).toEqual([]);
    // the Arabic pages are Arabic apart from names (Language World, Paymob, …) and figures
    // (the {placeholders} are filled when the page is drawn; the link paths are /ar/…)
    const latinWords = new Set(legalTexts('ar').flatMap((s) => s.replace(/\{\w+\}/g, '').match(/[A-Za-z]{3,}/g) ?? []));
    expect([...latinWords].sort()).toEqual(['Anthropic', 'Apple', 'Chrome', 'Claude', 'Fonts', 'Google', 'Language', 'Paymob', 'Safari', 'Upstash', 'Vercel', 'World', 'contact', 'privacy', 'refunds', 'terms'].sort());
  });
});

describe('the site', () => {
  it('answers the clean addresses, in English and under /ar/', () => {
    expect(legalPageOf('/privacy')).toEqual({ page: 'privacy', lang: 'en' });
    expect(legalPageOf('/ar/terms/')).toEqual({ page: 'terms', lang: 'ar' });
    expect(legalPageOf('/refunds?from=shop')).toEqual({ page: 'refunds', lang: 'en' });
    for (const u of ['/', '/privacyx', '/ar/', '/fr/privacy', '/legal/privacy.html', '/api/goen']) expect(legalPageOf(u), u).toBeNull();
  });

  it('the dev server renders the page asked for with the environment’s details; other requests go on', () => {
    const plugin = legalSite({ BUSINESS_NAME: 'Example Studio', GOEN_SUPPORT_EMAIL: 'help@game.example' });
    let handler: ((req: unknown, res: unknown, next: () => void) => void) | null = null;
    (plugin.configureServer as (s: unknown) => void)({ middlewares: { use: (h: typeof handler) => (handler = h) } });
    const run = (method: string, url: string) => {
      const res = { statusCode: 0, headers: {} as Record<string, string>, body: '', setHeader(k: string, v: string) { this.headers[k] = v; }, end(b: string) { this.body = b; } };
      let passed = false;
      handler!({ method, url }, res, () => (passed = true));
      return { res, passed };
    };
    const hit = run('GET', '/ar/contact');
    expect(hit.passed).toBe(false);
    expect(hit.res.statusCode).toBe(200);
    expect(hit.res.headers['Content-Type']).toBe('text/html; charset=utf-8');
    expect(hit.res.body).toContain('<html lang="ar" dir="rtl">');
    expect(hit.res.body).toContain('Example Studio');
    expect(run('GET', '/').passed).toBe(true);
    expect(run('POST', '/privacy').passed).toBe(true);
  });

  it('a build writes the eight pages where vercel.json looks for them', () => {
    const plugin = legalSite({ GOEN_SUPPORT_EMAIL: 'help@game.example' });
    const files: Record<string, string> = {};
    (plugin.generateBundle as (this: unknown) => void).call({ emitFile: (f: { fileName: string; source: string }) => (files[f.fileName] = f.source) });
    expect(Object.keys(files).sort()).toEqual(LANGS.flatMap((l) => LEGAL_PAGES.map((p) => legalFile(p, l))).sort());
    expect(files['legal/ar/privacy.html']).toContain('<html lang="ar" dir="rtl">');
    expect(files['legal/refunds.html']).toContain('mailto:help@game.example');
    expect(vercel.rewrites).toEqual([
      { source: '/:page(contact|refunds|terms|privacy)', destination: '/legal/:page.html' },
      { source: '/ar/:page(contact|refunds|terms|privacy)', destination: '/legal/ar/:page.html' },
    ]);
    expect(LEGAL_PAGES.join('|')).toBe('contact|refunds|terms|privacy');
  });
});
