// The Vite plugin behind the policy pages (docs/LEGAL.md): the dev server answers /contact, /refunds, /terms, /privacy and /ar/… itself,
// and a build writes them to dist/legal/ (vercel.json rewrites the clean addresses to those files). The business's details are read from
// the environment the server or the build runs in (src/legal/pages.ts `businessOf`).
import type { Plugin } from 'vite';
import { LEGAL_PAGES, legalFile, type LegalLang, type LegalPage } from './links';
import { businessOf, renderLegalPage } from './pages';

const PATH = /^\/(?:(ar)\/)?(contact|refunds|terms|privacy)\/?(?:[?#].*)?$/;

/** the page a request asks for, or null */
export function legalPageOf(url: string): { page: LegalPage; lang: LegalLang } | null {
  const m = PATH.exec(url);
  return m ? { page: m[2] as LegalPage, lang: m[1] ? 'ar' : 'en' } : null;
}

/** The site's own address, which a link preview needs for its picture: Vercel tells it to every build (the project's own domain, once it has one). */
export function siteOrigin(env: Record<string, string | undefined>): string {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host && /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : '';
}

/** the page's head with the preview's picture at its full address (chat apps do not look for one relative to the page) */
export const withOrigin = (html: string, origin: string) => html.replace(/(<meta property="og:image" content=")\//, `$1${origin}/`);

export function legalSite(env: Record<string, string | undefined>): Plugin {
  return {
    name: 'lw-legal-pages',
    transformIndexHtml: (html) => withOrigin(html, siteOrigin(env)),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const hit = req.method === 'GET' || req.method === 'HEAD' ? legalPageOf(req.url ?? '') : null;
        if (!hit) return next();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(renderLegalPage(hit.page, hit.lang, businessOf(env)));
      });
    },
    generateBundle() {
      const business = businessOf(env);
      for (const lang of ['en', 'ar'] as const) {
        for (const page of LEGAL_PAGES) this.emitFile({ type: 'asset', fileName: legalFile(page, lang), source: renderLegalPage(page, lang, business) });
      }
    },
  };
}
