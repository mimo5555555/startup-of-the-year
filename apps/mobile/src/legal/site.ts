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

export function legalSite(env: Record<string, string | undefined>): Plugin {
  return {
    name: 'lw-legal-pages',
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
