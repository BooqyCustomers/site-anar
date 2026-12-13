/**
 * Adressförslag medan gästen skriver leveransadressen i cateringformuläret (owner 2026-12-02).
 *
 * Tjänsten är Photon (photon.komoot.io), en söktjänst för OpenStreetMaps adresser som är gjord för sökning medan man
 * skriver. Den behöver ingen nyckel och inget konto, och Anar sparar och skickar ingenting annat än det gästen skrivit i
 * adressfältet (minst tre tecken, efter en paus). Nominatim, OpenStreetMaps egen söktjänst, tillåter inte sök-medan-man-skriver
 * på den öppna servern, och Google Places kräver en nyckel och en betalkoppling som restaurangen måste skaffa först.
 * Tjänsten är ett tillägg: går den inte att nå (nätet, gränsen för anrop, CSP:n i index.html) visas inga förslag och
 * formuläret fungerar som förut med adressen skriven för hand.
 *
 * Det som byts om tjänsten byts är ENDPOINT, parametrarna och toSuggestions. Adressen som skickas till tjänsten är det gästen
 * skrivit (aldrig namn, e-post eller telefon), anropet har ingen referer och inga kakor.
 */

export interface AddressSuggestion {
  /** Samma adress två gånger i listan är en gång. */
  key: string
  /** En husadress har gata, nummer och postnummer; en gata saknar nummer, så gästen skriver numret själv. */
  kind: 'house' | 'street'
  /** "Storgatan 10" för en husadress, "Storgatan" för en gata. */
  street: string
  /** "582 23", eller tom när tjänsten inte har ett (och alltid tom för en gata: en gata kan ha flera postnummer). */
  postalCode: string
  city: string
  /** Raden i listan, t.ex. "Storgatan 10, 582 23 Linköping". */
  label: string
}

export const ENDPOINT = 'https://photon.komoot.io/api/'
/** Kortare sökningar ger bara brus (och onödiga anrop). */
export const MIN_QUERY_LENGTH = 3
/** Så många förslag visas som mest. */
export const MAX_SUGGESTIONS = 6
/** Sverige i grova drag (väst, syd, öst, nord): tjänsten tar bara med träffar inom rutan, och träffar i grannländerna sorteras bort efteråt. */
const SWEDEN_BBOX = '10.5,55.0,24.5,69.5'

interface PhotonFeature {
  properties?: {
    type?: string
    name?: string
    street?: string
    housenumber?: string
    postcode?: string
    city?: string
    locality?: string
    district?: string
    countrycode?: string
  }
}

/** "58223" och "582 23" blir "582 23"; allt annat (flera postnummer, utländska) räknas som okänt. */
function postalCodeOf(raw: string | undefined): string {
  const digits = (raw ?? '').replace(/\s+/g, '')
  return /^\d{5}$/.test(digits) ? `${digits.slice(0, 3)} ${digits.slice(3)}` : ''
}

/**
 * Tjänstens svar som förslag: bara svenska hus (gata, nummer och ort) och gator (gata och ort), utan dubbletter
 * (flera butiker på samma adress är en adress).
 */
export function toSuggestions(features: readonly PhotonFeature[]): AddressSuggestion[] {
  const out: AddressSuggestion[] = []
  const seen = new Set<string>()
  for (const { properties: p } of features) {
    if (!p || p.countrycode !== 'SE') continue
    const city = (p.city ?? p.locality ?? p.district ?? '').trim()
    if (!city) continue

    let suggestion: AddressSuggestion
    if (p.type === 'house') {
      const street = p.street?.trim()
      const number = p.housenumber?.trim()
      if (!street || !number) continue
      const postalCode = postalCodeOf(p.postcode)
      const text = `${street} ${number}`
      suggestion = { key: `h|${text}|${postalCode}|${city}`.toLowerCase(), kind: 'house', street: text, postalCode, city, label: `${text}, ${postalCode ? `${postalCode} ` : ''}${city}` }
    } else if (p.type === 'street') {
      const street = (p.name ?? p.street)?.trim()
      if (!street) continue
      suggestion = { key: `s|${street}|${city}`.toLowerCase(), kind: 'street', street, postalCode: '', city, label: `${street}, ${city}` }
    } else {
      continue
    }
    if (seen.has(suggestion.key)) continue
    seen.add(suggestion.key)
    out.push(suggestion)
  }
  return out
}

/**
 * Förslag för det gästen skrivit hittills. `near` är restaurangen: träffar nära den kommer först, men gästen kan välja en adress
 * var som helst i Sverige. Kastar vid ett fel (nät, avbrutet, fel svar), så att anroparen kan låta bli att visa något.
 */
export async function searchAddresses(query: string, near: { lat: number; lon: number }, signal?: AbortSignal): Promise<AddressSuggestion[]> {
  const q = query.trim()
  if (q.length < MIN_QUERY_LENGTH) return []

  const url = new URL(ENDPOINT)
  url.searchParams.set('q', q)
  url.searchParams.set('limit', '12') // flera än som visas: träffar utanför Sverige och dubbletter sorteras bort
  url.searchParams.append('layer', 'house')
  url.searchParams.append('layer', 'street')
  url.searchParams.set('bbox', SWEDEN_BBOX)
  url.searchParams.set('lat', String(near.lat))
  url.searchParams.set('lon', String(near.lon))
  url.searchParams.set('location_bias_scale', '0.4')
  url.searchParams.set('lang', 'default')

  const res = await fetch(url.toString(), { signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Adressförslag: svar ${res.status}`)
  const data = (await res.json()) as { features?: PhotonFeature[] }
  return toSuggestions(data.features ?? []).slice(0, MAX_SUGGESTIONS)
}
