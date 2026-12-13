import { useId } from 'react';
import { saveCookieChoice, useCookieChoice } from '../lib/cookieChoice';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Överst i Cookies-rutan i sidfoten (LegalPopups.jsx, bara för /cookies): kitets text säger att webbplatsen inte frågar om
 * samtycke och inte har någon cookie-ruta, men kartan från Google gör det (CookieBanner.jsx). Här står undantaget, och gästen
 * kan ändra sitt svar lika enkelt som hon gav det.
 *
 * Kitets två meningar ("frågar vi inte om samtycke", "inga ... tjänster från tredje part") ligger kvar tills Booqy ändrar
 * dem i kitet.
 */
export default function CookieChoiceNote() {
  const { t } = useLanguage();
  const choice = useCookieChoice();
  const titleId = useId();

  return (
    <section className="cookie-note" aria-labelledby={titleId}>
      <h2 className="cookie-note-title" id={titleId}>
        {t('cookie.note.title')}
      </h2>
      <p className="cookie-note-text">{t('cookie.note.text')}</p>
      <p className="cookie-note-status" role="status">
        {t(`cookie.note.${choice ?? 'none'}`)}
      </p>
      <div className="cookie-banner-actions">
        <button type="button" className="cookie-banner-btn" aria-pressed={choice === 'accepted'} onClick={() => saveCookieChoice('accepted')}>
          {t('cookie.accept')}
        </button>
        <button type="button" className="cookie-banner-btn" aria-pressed={choice === 'declined'} onClick={() => saveCookieChoice('declined')}>
          {t('cookie.decline')}
        </button>
      </div>
    </section>
  );
}
