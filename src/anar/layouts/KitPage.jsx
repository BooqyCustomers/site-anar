import { useLayoutEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { ErrorBoundary } from '@bookingsystemadvancedorg/site-kit';
import PoweredByBooqy from '../components/PoweredByBooqy';

/**
 * Ram runt kitets flöden (boka, beställ, catering, juridik) på Anars bakgrund.
 *
 * Går gästen vidare till en annan sida i ramen (efter en beställning till "Tack! Beställningen är mottagen", efter en
 * cateringförfrågan till "Din förfrågan är skickad", efter en bokning till bokningen) börjar sidan uppifrån. Routern flyttar
 * inte rullningen själv: sidan öppnades kvar där formuläret slutade, längst ner (på en telefon ofta så långt ner att rubriken
 * och beskedet låg ovanför skärmen). De egna sidorna (Meny, Kontakt, ...) gör samma sak i sin egen effekt.
 *
 * Bara när gästen går framåt (länk eller navigate, alltså PUSH eller REPLACE) och sidan byts: en omladdning eller bakåtknappen
 * (POP) lämnar rullningen åt webbläsaren, som minns var gästen stod, och en ändring bara av # eller ? är samma sida.
 */
export default function KitPage() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // navigationType hör till den ändring som gav sidan, så den är inte ett eget skäl att rulla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <main className="kit-page">
      <div className="kit-panel">
        {/* Ett flöde som inte gick att hämta: beskedet visas i panelen, inte direkt på bakgrundsbilden. */}
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
        <PoweredByBooqy />
      </div>
    </main>
  );
}
