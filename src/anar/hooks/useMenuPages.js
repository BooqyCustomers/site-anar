import { useEffect, useState } from 'react';
import { ApiError, DEFAULT_CATEGORIES, apiGet, isApiConfigured } from '@bookingsystemadvancedorg/site-kit';
import { buildSections, pagesWithDishes } from '../data/booqyMenu';

/**
 * Vilka menysidor har något att visa just nu? Länkarna till en meny som är tom i Booqy (till exempel Lunch buffe utan en enda
 * rätt) ska inte synas alls (ägaren 2026-12-15: är en kategori tom ska hela alternativet vara osynligt): i headern, i
 * telefonmenyn och i telefonens sidfot. Sidan själv finns kvar på sin adress för direktlänkar.
 *
 * Svaret kommer från samma anrop som menysidorna gör (GET /locations/<plats>/menu) och räknas med samma regel som dem
 * (buildSections i data/booqyMenu.js: bara kategorier med minst en rätt). Det hålls i minnet under besöket, så headern och
 * sidfoten tillsammans ställer en enda fråga per besök (en pågående fråga delas); ett fel sparas inte, så nästa besök frågar
 * på nytt. Inget sparas i webbläsaren.
 *
 * Medan frågan är på väg är ingen länk synlig (som Evenemang, useHasEvents.js): en länk som visas och sedan tas bort hoppar i
 * raden. Vid ett fel (nätverket, 5xx) går det inte att veta, och då visas länkarna som förut: att dölja Lunch buffe för att
 * nätet hackade är sämre än att visa en länk till en sida som själv säger att menyn inte gick att hämta. Ett 404 (platsen har
 * ingen meny alls) är ett riktigt svar: inga rätter, inga länkar.
 */

const NONE = Object.freeze({ meny: false, drink: false, dagens: false, kolgrill: false });
const ALL = Object.freeze({ meny: true, drink: true, dagens: true, kolgrill: true });

const answers = new Map();
const asking = new Map();

function ask(locationId) {
  if (answers.has(locationId)) return Promise.resolve(answers.get(locationId));
  if (!asking.has(locationId)) {
    const request = apiGet(`/locations/${encodeURIComponent(locationId)}/menu`)
      .then((out) => {
        // Samma urval som kitets menylista: rätter som är avstängda (active: false) visas inte, och utan kategorier från
        // Booqy gäller kitets standardkategorier.
        const items = (Array.isArray(out?.items) ? out.items : []).filter((i) => i.active !== false);
        const categories = Array.isArray(out?.categories) && out.categories.length ? out.categories : DEFAULT_CATEGORIES;
        const pages = Object.freeze(pagesWithDishes(buildSections(items, categories)));
        answers.set(locationId, pages);
        return pages;
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) {
          answers.set(locationId, NONE);
          return NONE;
        }
        return ALL;
      })
      .finally(() => asking.delete(locationId));
    asking.set(locationId, request);
  }
  return asking.get(locationId);
}

/** Bara för testerna: glömmer det som hållits i minnet. */
export function forgetMenuPages() {
  answers.clear();
  asking.clear();
}

/**
 * @param {string} locationId
 * @returns {{ meny: boolean, drink: boolean, dagens: boolean, kolgrill: boolean }} sant för en sida som har minst en rätt
 */
export default function useMenuPages(locationId) {
  const [found, setFound] = useState(() => ({ id: locationId, pages: answers.get(locationId) ?? null }));

  useEffect(() => {
    if (!isApiConfigured() || answers.has(locationId)) return undefined;
    let live = true;
    ask(locationId).then((pages) => {
      if (live) setFound({ id: locationId, pages });
    });
    return () => {
      live = false;
    };
  }, [locationId]);

  // Utan API (en utvecklingsmiljö utan backend) finns inget att fråga: länkarna visas, sidorna visar själva sitt fel.
  if (!isApiConfigured()) return ALL;
  const pages = found.id === locationId ? found.pages : (answers.get(locationId) ?? null);
  return pages ?? NONE;
}
