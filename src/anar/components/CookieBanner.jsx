import { useCookieChoice, saveCookieChoice } from '../lib/cookieChoice';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Cookie-rutan (owner 2026-12-06): visas längst ned tills gästen svarat Godkänn eller Avböj, och svaret sparas i 12 månader
 * (lib/cookieChoice.ts). Det sajten frågar om är Googles karta på startsidan: ett Godkänn visar kartan direkt, ett Avböj
 * lämnar kartan bakom knappen "Visa kartan" (RestaurantMapSection.jsx). Gästen kan ändra sig i Cookies-rutan i sidfoten
 * (CookieChoiceNote.jsx).
 *
 * Det är inte en modal: sidan bakom går att använda. Rutan ligger först i sidan så att tangentbordet når den först, och
 * den tar inte fokus. Länken till Cookies öppnar sidfotens egen Cookies-ruta (LegalPopups.jsx fångar klicket).
 */
export default function CookieBanner() {
  const { t } = useLanguage();
  const choice = useCookieChoice();
  if (choice) return null;

  return (
    <section className="cookie-banner" aria-label={t('cookie.title')}>
      <p className="cookie-banner-text">{t('cookie.text')}</p>
      <a className="cookie-banner-link" href="/cookies">
        {t('cookie.more')}
      </a>
      <div className="cookie-banner-actions">
        <button type="button" className="cookie-banner-btn cookie-banner-btn--accept" onClick={() => saveCookieChoice('accepted')}>
          {t('cookie.accept')}
        </button>
        <button type="button" className="cookie-banner-btn" onClick={() => saveCookieChoice('declined')}>
          {t('cookie.decline')}
        </button>
      </div>
    </section>
  );
}
