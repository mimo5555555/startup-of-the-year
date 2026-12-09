// Links to the website's policy pages (docs/LEGAL.md), in the app's language. They open in a new tab, so the game stays where it was.
import { useT } from '../hooks';
import { LEGAL_PAGES, legalHref, type LegalPage } from '../legal/links';

export function LegalLinks({ pages = LEGAL_PAGES, className = '' }: { pages?: readonly LegalPage[]; className?: string }) {
  const { t, lang } = useT();
  return (
    <nav className={`legal-links small ${className}`.trim()} aria-label={t('legal.label')} data-legal-links>
      {pages.map((p, i) => (
        <span key={p}>
          {i > 0 && (
            <span className="legal-sep" aria-hidden="true">
              ·
            </span>
          )}
          <a href={legalHref(p, lang)} target="_blank" rel="noopener" data-legal={p}>
            {t(`legal.${p}`)}
          </a>
        </span>
      ))}
    </nav>
  );
}
