/**
 * Sidans egen adress för og:url och og:image.
 *
 * Restaurangens domän (booqy.json, environments.prod.domain, samma som <link rel="canonical"> i
 * src/shared/Canonical.tsx) när den är kopplad i Booqy, annars adressen sidan ligger på just nu
 * (anar.booqy.se eller förhandsvisningen). Den ska inte vara en fast adress: produktionens
 * tenant har ingen domän än, och den gamla sajten på www.anarrestaurang.com är inte den här.
 */
export function siteOrigin() {
  const own = import.meta.env.VITE_CANONICAL_ORIGIN;
  if (own) return String(own).replace(/\/+$/, '');
  return typeof window !== 'undefined' ? window.location.origin : '';
}

/** Delningsbilden ligger i public/ och hämtas från samma adress som sidan. */
export function defaultOgImage() {
  return `${siteOrigin()}/og.webp`;
}
