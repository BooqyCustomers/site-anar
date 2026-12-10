import { Link } from 'react-router-dom';
import { useSite } from '@bookingsystemadvancedorg/site-kit';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Felsidan: en adress som inte finns visar detta i stället för startsidan (ägaren 2026-12-10). Headern, sidfoten och
 * bakgrunden är sajtens egna (SiteLayout), här står bara budskapet och några vägar vidare. Seo.jsx ger sidan en egen titel och
 * `noindex`, så att sökmotorer inte tar upp felaktiga adresser. Statuskoden är 200: en sida som körs i webbläsaren kan inte
 * sätta 404, det kräver att värden (CloudFront) svarar med 404 för okända adresser.
 */
export default function NotFoundPage() {
  const { t } = useLanguage();
  const { config } = useSite();
  const canBook = Boolean(config.tenant.features.reservations);
  return (
    <main className="not-found" id="main">
      <div className="not-found-panel">
        <p className="not-found-code" aria-hidden="true">
          404
        </p>
        <h1 className="not-found-title">{t('notFound.title')}</h1>
        <p className="not-found-text">{t('notFound.text')}</p>
        <div className="not-found-links">
          <Link className="not-found-primary" to="/">
            {t('notFound.home')}
          </Link>
          <Link className="not-found-link" to="/meny">
            {t('nav.meny')}
          </Link>
          {canBook && (
            <Link className="not-found-link" to="/">
              {t('orderBar.book')}
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
