import { useEffect, useState } from 'react';
import { ApiError, apiGet, isApiConfigured } from '@bookingsystemadvancedorg/site-kit';

/**
 * Finns det evenemang just nu? Länken Evenemang i headern visas bara då (ägaren 2026-12-02): har restaurangen inget på
 * evenemang är länken borta, i raden och i telefonmenyn. Planens funktion "evenemang" (config.tenant.features.events) är
 * ett villkor för att fråga alls, inte skälet att visa länken.
 *
 * Svaret kommer från kitets egen lista över kommande evenemang (samma anrop som sidan /evenemang gör: GET
 * /public/locations/<plats>/events, nu eller längre fram, ett slutsålt räknas också). Ingen länk förrän svaret är ja: medan
 * frågan är på väg, vid ett fel och vid 404 (platsen har inte funktionen) visas den inte. Svaret hålls i minnet under
 * besöket så att headern inte frågar igen på varje sida; ett fel sparas inte, så nästa besök (eller en ny header) frågar på
 * nytt. Inget sparas i webbläsaren (en nyckel där skulle behöva stå på kitets sida om kakor och lagring).
 *
 * Sidan /evenemang finns kvar på sin adress för direktlänkar (mejl, biljetter) och visar "inga evenemang" när listan är tom.
 */

const answers = new Map();
const asking = new Map();

function ask(locationId) {
  if (answers.has(locationId)) return Promise.resolve(answers.get(locationId));
  if (!asking.has(locationId)) {
    const request = apiGet(`/public/locations/${encodeURIComponent(locationId)}/events`)
      .then((out) => {
        const has = Array.isArray(out?.events) && out.events.length > 0;
        answers.set(locationId, has);
        return has;
      })
      .catch((err) => {
        // 404: platsen har inte funktionen, ett riktigt svar. Annat fel: inget svar, så frågan kan ställas igen.
        if (err instanceof ApiError && err.status === 404) answers.set(locationId, false);
        return false;
      })
      .finally(() => asking.delete(locationId));
    asking.set(locationId, request);
  }
  return asking.get(locationId);
}

/** Bara för testerna: glömmer det som hållits i minnet. */
export function forgetEventsAnswers() {
  answers.clear();
  asking.clear();
}

/**
 * @param {boolean} enabled planen har funktionen evenemang; annars frågas inget och svaret är nej
 * @param {string} locationId
 * @returns {boolean} sant bara när platsen har minst ett evenemang
 */
export default function useHasEvents(enabled, locationId) {
  const [found, setFound] = useState(() => ({ id: locationId, has: answers.get(locationId) === true }));

  useEffect(() => {
    if (!enabled || !isApiConfigured() || answers.has(locationId)) return undefined;
    let live = true;
    ask(locationId).then((has) => {
      if (live) setFound({ id: locationId, has });
    });
    return () => {
      live = false;
    };
  }, [enabled, locationId]);

  const has = found.id === locationId ? found.has : answers.get(locationId) === true;
  return Boolean(enabled && has);
}
