import { Link } from 'react-router-dom';
import { useSite } from '@bookingsystemadvancedorg/site-kit';
import OpeningHoursContent from './OpeningHoursContent';
import { useLanguage } from '../i18n/LanguageContext';
import useMenuPages from '../hooks/useMenuPages';

// `page`: länken visas bara när den menysidan har minst en rätt i Booqy (hooks/useMenuPages.js, ägaren 2026-12-15).
const LINKS = [
  { to: '/meny', key: 'nav.meny' },
  { to: '/drinkmeny', key: 'nav.drinkmeny', page: 'drink' },
  { to: '/historia', key: 'nav.historia' },
  { to: '/parkering', key: 'nav.parkering' },
  { to: '/kontakt', key: 'nav.kontakt' },
];

/**
 * Endast mobil och surfplatta (upp till 800 px): längst ned, inuti den svarta sidfoten, står
 * öppettiderna (ett dragspel) och under dem länkarna till sidorna. På dator ligger tiderna i
 * rutan under "Öppettider" i headern och länkarna i headern och sidfoten.
 */
export default function MobilePreFooterNav() {
  const { t } = useLanguage();
  const { location } = useSite();
  const menuPages = useMenuPages(location.locationId);

  return (
    <nav className="mobile-pre-footer" aria-label={t('a11y.preFooterNav')}>
      <div className="mobile-pre-footer-hours">
        <p className="mobile-pre-footer-hours-heading">{t('hours.title')}</p>
        <OpeningHoursContent className="opening-hours--mobile-pre-footer" accordion />
      </div>
      <ul className="mobile-pre-footer-links">
        {LINKS.filter((item) => !item.page || menuPages[item.page]).map((item) => (
          <li key={item.to}>
            <Link className="mobile-pre-footer-link" to={item.to}>
              {t(item.key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
