import { useEffect, useRef, useState } from 'react';
import { useLocationInfo } from '@bookingsystemadvancedorg/site-kit';
import { useCookieChoice } from '../lib/cookieChoice';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Hitta hit: adressen kommer från platsen i Booqy (gata, sedan postnummer och ort).
 *
 * Googles karta hämtas först när gästen vill det (owner 2026-12-06, integritetsgranskningen): en inbäddad Google-karta
 * kontaktar Google (och kan sätta kakor) så fort den laddas. Det finns två sätt att be om den: ett Godkänn i cookie-rutan
 * (CookieBanner.jsx, sparas i 12 månader, då visas kartan direkt), eller ett tryck på "Visa kartan" bara den här gången
 * (inget sparas, en ny sidladdning visar knappen igen). Innan någotdera skickas ingenting till Google.
 */
export default function RestaurantMapSection() {
  const { t } = useLanguage();
  const { address } = useLocationInfo();
  const name = t('map.name');
  const [LINE1, ...rest] = address.split(',').map((p) => p.trim());
  const LINE2 = rest.join(', ');
  const query = encodeURIComponent([name, address].filter(Boolean).join(', '));
  const MAPS_EMBED = `https://maps.google.com/maps?q=${query}&z=16&output=embed&iwloc=near`;
  const MAPS_NAV = `https://www.google.com/maps/dir/?api=1&destination=${query}`;
  const accepted = useCookieChoice() === 'accepted';
  const [asked, setAsked] = useState(false);
  const shown = accepted || asked;
  const frame = useRef(null);
  const pressed = useRef(false);

  // Knappen försvinner när kartan visas: fokus går till kartan (tangentbordet och skärmläsaren behåller var de är).
  // Visas kartan av ett tidigare Godkänn har gästen inte tryckt på något här, och fokus lämnas där det är.
  useEffect(() => {
    if (shown && pressed.current) frame.current?.focus({ preventScroll: true });
  }, [shown]);

  return (
    <section className="home-map" aria-labelledby="home-map-heading">
      <div className="home-map-inner">
        <h2 className="home-map-title" id="home-map-heading">
          {t('map.title')}
        </h2>
        <p className="home-map-address">
          <span className="home-map-name">{name}</span>
          <span className="home-map-lines" translate="no">
            {LINE1}
            <br />
            {LINE2}
          </span>
        </p>

        <div className={`home-map-frame${shown ? '' : ' home-map-frame--idle'}`}>
          {shown ? (
            <iframe
              ref={frame}
              title={t('map.iframeTitle')}
              className="home-map-iframe"
              src={MAPS_EMBED}
              referrerPolicy="no-referrer"
              loading="lazy"
              width={1280}
              height={549}
            />
          ) : (
            <div className="home-map-idle">
              <p className="home-map-idle-note">{t('map.loadNote')}</p>
              <button
                type="button"
                className="home-map-load"
                onClick={() => {
                  pressed.current = true;
                  setAsked(true);
                }}
              >
                {t('map.load')}
              </button>
            </div>
          )}
        </div>

        <a className="home-map-nav" href={MAPS_NAV} target="_blank" rel="noopener noreferrer">
          {t('map.navigate')}
        </a>
      </div>
    </section>
  );
}
