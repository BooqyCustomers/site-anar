import { useSyncExternalStore } from 'react'

/**
 * Ordningen på det som kommer upp för en gäst på startsidan (owner 2026-12-10, "stegvis"): först cookie-rutan, sedan
 * välkomsterbjudandet, och när gästen har skrivit in sin e-post eller tryckt på krysset kommer Veckans erbjudande. Inget av dem
 * ligger framme samtidigt.
 *
 * Cookie-rutan är en egen ruta (CookieBanner.jsx) som båda de andra väntar på. Välkomsterbjudandet är kitets kort, som
 * kitModulen `kitBridge/offerToast.ts` styr; Veckans erbjudande (WeeklyOfferPopup.jsx) är Anars egen ruta. De två känner inte till
 * varandra, så den här lilla modulen är det de delar: bryggan skriver hur det går för välkomsterbjudandet, och Veckans
 * erbjudande läser det (tillsammans med `useWelcomeOfferInTheWay`, som vet om ett välkomsterbjudande alls väntar).
 *
 * Bara i minnet (inget sparas i webbläsaren), som `weeklyOfferState`: en omladdning börjar om från cookie-rutan.
 */

export interface OfferSequence {
  /** Välkomsterbjudandet syns just nu (meddelandet, eller "Koden är på väg!"). Cirkeln räknas inte: den är en liten knapp. */
  onScreen: boolean
  /** Gästen är klar med välkomsterbjudandet under besöket: stängde det med krysset, eller skickade sin e-post och stängde beskedet. */
  handled: boolean
}

const INITIAL: OfferSequence = { onScreen: false, handled: false }

let state: OfferSequence = INITIAL
const listeners = new Set<() => void>()

function set(next: Partial<OfferSequence>) {
  if ((Object.keys(next) as (keyof OfferSequence)[]).every((key) => state[key] === next[key])) return
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}

export const getOfferSequence = (): OfferSequence => state

export function subscribeOfferSequence(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}

export const setWelcomeOnScreen = (onScreen: boolean): void => set({ onScreen })
export const markWelcomeHandled = (): void => set({ handled: true })

/** Bara för tester: som en ny besökare. */
export function resetOfferSequence(): void {
  state = INITIAL
  listeners.forEach((fn) => fn())
}

export function useOfferSequence(): OfferSequence {
  return useSyncExternalStore(subscribeOfferSequence, getOfferSequence, getOfferSequence)
}
