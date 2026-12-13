/** Ett värde i en CSS-attributväljare med citattecken: bara \ och " behöver skyddas. */
function attr(value) {
  return String(value).replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\a ');
}

/**
 * CSS som döljer de här kategorierna på Beställ avhämtning: kitets sektion (`section[data-category]`) och dess knapp i
 * kategoriraden (`a[href="#bestall-<id>"]`). Matchas på kategorins id från Booqy, inte på texten, för kitet översätter
 * rubrikerna men id:t är detsamma på alla språk.
 */
export function hidingCss(categoryIds) {
  return categoryIds
    .map(
      (id) =>
        `.order-menu section.menu-section[data-category="${attr(id)}"],` +
        `.order-menu .chip-rail a[href="#bestall-${attr(id)}"]{display:none !important}`,
    )
    .join('\n');
}

/**
 * Medan menysvaret är på väg: kitets meny är osynlig men tar sin plats, så inget flyttar sig när sektionen för lunch sedan
 * döljs (se HideLunchFromOrder).
 */
export const PENDING_CSS = '.order-menu{visibility:hidden}';

/** Längst så här länge hålls menyn osynlig i väntan på vårt eget menysvar (ms): hänger anropet sig syns menyn ändå. */
export const GIVE_UP_MS = 4000;
