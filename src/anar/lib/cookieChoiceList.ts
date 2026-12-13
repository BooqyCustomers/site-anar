import { STORAGE_REGISTRY, type StorageEntry } from '@bookingsystemadvancedorg/site-kit'
import { COOKIE_CHOICE_KEY } from './cookieChoice'

/**
 * Kitets lista över det som sparas i gästens webbläsare (`STORAGE_REGISTRY`) är facit för Cookies-sidan och integritetspolicyn,
 * och kitet säger själv: lägger du till något, lägg till det i listan först. Kitets lista har ingen plats för sajtens egna
 * rader, så Anar lägger sina två till i samma lista när sajten startar (main.tsx). Cookies-sidan ritar listan när den öppnas,
 * så raderna syns där.
 *
 * Tillfälligt: be Booqy om en egen plats för sajtens rader, eller om en samtyckesruta i kitet, och ta bort den här filen
 * (och CookieBanner.jsx) då.
 */
export const COOKIE_CHOICE_ENTRIES: StorageEntry[] = [
  {
    name: COOKIE_CHOICE_KEY,
    kind: 'localStorage',
    setBy: 'Webbplatsen',
    purpose:
      'Ditt svar (Godkänn eller Avböj) på frågan om Googles karta på startsidan, så att frågan inte ställs igen. Sparas bara när du svarar.',
    lifetime: '12 månader',
    category: 'funktionell',
  },
  {
    name: 'Google Maps',
    kind: 'cookie',
    setBy: 'Google (kartan på startsidan)',
    purpose:
      'Kartan kommer från Google. Den hämtas bara om du godkänner eller trycker på Visa kartan, och då kan Google sätta egna cookies. Vilka och hur länge bestämmer Google, inte webbplatsen.',
    lifetime: 'Bestäms av Google',
    category: 'funktionell',
    where: 'Startsidan, kartan',
  },
]

/** Lägger sajtens rader sist i kitets lista, en gång. */
export function registerCookieChoiceInKitList(): void {
  try {
    const list = STORAGE_REGISTRY as unknown as StorageEntry[]
    for (const entry of COOKIE_CHOICE_ENTRIES) {
      if (!list.some((e) => e.name === entry.name)) list.push(entry)
    }
  } catch {
    // Kitet har gjort listan oföränderlig: då får raderna redovisas på annat sätt (Booqy).
  }
}
