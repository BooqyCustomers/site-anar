import { Link, useLocation } from 'react-router-dom';
import { useSite } from '@bookingsystemadvancedorg/site-kit';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Knapparna under headern. Boka bord (kitets flöde) visas när restaurangen har
 * bokning i planen och inte på startsidan, som är bokningen. Beställa är EN knapp,
 * "Beställ mat" (ägaren 2026-11-30: avhämtning och hemleverans ska inte vara två
 * knappar): den går till avhämtningen (/bestall, kitets flöde) när planen har den,
 * annars till Beställ hem (/bestall-hem, Uber Eats och foodora). På de två
 * beställningssidorna ersätts knappen av ett val med båda, "Avhämtning" och
 * "Leverans", där den sida man står på är vald, så att man kan byta utan att gå
 * tillbaka. Utan avhämtning i planen finns bara hemleveransen, och då behövs inget val.
 *
 * Knappsystem (ägaren 2026-12-10): bokningen är den primära handlingen (guld) och Beställ mat den sekundära (kantad).
 * På startsidan, som är bokningen, finns bara Beställ mat. På de två beställningssidorna är Boka bord sekundär, för där är
 * beställningen det man gör. På telefon visas på undersidor bara Boka bord (och på beställningssidorna bara valet): Beställ
 * mat ligger först i telefonmenyn (Header.jsx), och raden ovanför innehållet blir ca 140 px i stället för 280.
 */
export default function OrderBar() {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const { config, location } = useSite();
  const { features } = config.tenant;
  const canBook = Boolean(features.reservations);
  const canPickup = Boolean(features.ordering && location.ordering?.pickup);
  const onStart = pathname === '/'; // startsidan är bokningen
  const onPickup = pathname === '/bestall';
  const onDelivery = pathname === '/bestall-hem';
  const onOrderPage = onPickup || onDelivery;

  return (
    <section
      className={`order-bar${onDelivery ? ' order-bar--bestall-page' : ''}${onStart ? '' : ' order-bar--sub'}${onOrderPage ? ' order-bar--order-page' : ''}`}
      aria-label={t('orderBar.aria')}
    >
      <div className="order-bar-actions">
        {canBook && !onStart && (
          <Link className={`order-bar-cta order-bar-cta--book${onOrderPage ? ' order-bar-cta--secondary' : ''}`} to="/">
            {t('orderBar.book')}
          </Link>
        )}
        {!onOrderPage && (
          <Link className="order-bar-cta order-bar-cta--order order-bar-cta--secondary" to={canPickup ? '/bestall' : '/bestall-hem'}>
            {t('orderBar.order')}
          </Link>
        )}
        {onOrderPage && canPickup && (
          <div className="order-bar-switch" role="group" aria-label={t('orderBar.optionsAria')}>
            <Link className="order-bar-switch-option" to="/bestall" aria-current={onPickup ? 'page' : undefined}>
              {t('orderBar.optionPickup')}
            </Link>
            <Link className="order-bar-switch-option" to="/bestall-hem" aria-current={onDelivery ? 'page' : undefined}>
              {t('orderBar.optionDelivery')}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
