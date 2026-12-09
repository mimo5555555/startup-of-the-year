// The website's policy pages (docs/LEGAL.md): their addresses, for the links in the game. The pages are rendered to plain HTML at build time
// (src/legal/pages.ts through src/legal/site.ts) so they open without loading the game.
export const LEGAL_PAGES = ['contact', 'refunds', 'terms', 'privacy'] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
export type LegalLang = 'en' | 'ar';

/** `/privacy`, `/ar/privacy` (vercel.json rewrites them to the built files; the dev server answers them itself) */
export const legalHref = (page: LegalPage, lang: LegalLang): string => (lang === 'ar' ? `/ar/${page}` : `/${page}`);

/** where the built page is written in dist/ */
export const legalFile = (page: LegalPage, lang: LegalLang): string => (lang === 'ar' ? `legal/ar/${page}.html` : `legal/${page}.html`);
