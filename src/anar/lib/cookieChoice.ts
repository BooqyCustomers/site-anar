import { useSyncExternalStore } from 'react'

/**
 * Gästens svar på cookie-frågan (CookieBanner.jsx): Godkänn eller Avböj. Det enda sajten frågar om är Googles karta på
 * startsidan (RestaurantMapSection.jsx), men ett Godkänn gäller kartan hela sajten igenom.
 *
 * Svaret sparas i webbläsaren (`localStorage`, nyckeln nedan) i 12 månader och frågan ställs sedan om. Inget annat sparas:
 * ingen cookie, inget id. Nyckeln står i kitets lista över det som sparas (cookieChoiceList.ts), så att Cookies-sidan
 * redovisar den. Går det inte att spara (privat läge, blockerad lagring) gäller svaret så länge sidan är öppen.
 */

export type CookieChoice = 'accepted' | 'declined'

export const COOKIE_CHOICE_KEY = 'anar-cookie-choice'
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000

let fallback: CookieChoice | null = null
const listeners = new Set<() => void>()

/** Svaret som gäller nu, eller null när gästen inte svarat (eller svaret är äldre än 12 månader). */
export function readCookieChoice(now: number = Date.now()): CookieChoice | null {
  try {
    const raw = window.localStorage.getItem(COOKIE_CHOICE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as { choice?: unknown; at?: unknown }
      const fresh = typeof saved.at === 'number' && saved.at <= now + 60_000 && now - saved.at <= MAX_AGE_MS
      if (fresh && (saved.choice === 'accepted' || saved.choice === 'declined')) return saved.choice
      return null
    }
  } catch {
    // Lagringen går inte att läsa, eller innehållet är trasigt: som om gästen inte svarat.
  }
  return fallback
}

function notify() {
  listeners.forEach((fn) => fn())
}

export function saveCookieChoice(choice: CookieChoice): void {
  try {
    window.localStorage.setItem(COOKIE_CHOICE_KEY, JSON.stringify({ choice, at: Date.now() }))
    fallback = null
  } catch {
    fallback = choice
  }
  notify()
}

/** Tar bort svaret, så att frågan ställs igen. */
export function clearCookieChoice(): void {
  fallback = null
  try {
    window.localStorage.removeItem(COOKIE_CHOICE_KEY)
  } catch {
    // inget att ta bort
  }
  notify()
}

/** Anropar `onChange` när svaret ändras (här eller i en annan flik). Returnerar en funktion som slutar lyssna. */
export function subscribeCookieChoice(onChange: () => void): () => void {
  listeners.add(onChange)
  // Ett svar i en annan flik gäller här också.
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === COOKIE_CHOICE_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/** Svaret som gäller nu; sidan ritas om när det ändras. */
export function useCookieChoice(): CookieChoice | null {
  return useSyncExternalStore(subscribeCookieChoice, () => readCookieChoice(), () => null)
}
