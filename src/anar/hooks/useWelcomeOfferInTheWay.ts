import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { isApiConfigured, offerApi, useSite } from '@bookingsystemadvancedorg/site-kit'
import { useOfferSequence } from '../lib/offerSequence'

/**
 * Är välkomsterbjudandet i vägen för Veckans erbjudande? (owner 2026-12-10: först cookie-rutan, sedan välkomsterbjudandet, och
 * först när gästen skrivit in sin e-post eller tryckt på krysset kommer Veckans erbjudande; inget är framme samtidigt, se
 * lib/offerSequence.ts.)
 *
 * Sant medan välkomsterbjudandet syns, och medan det ligger framför gästen: restaurangen har ett erbjudande som kitet kommer att
 * visa på den här sidan, och gästen har inte hunnit hantera det. Veckans erbjudande får inte komma före det (då skulle de två
 * ligga framme samtidigt när kitets fördröjning gått ut, 5 sekunder på dev).
 *
 * Kitet visar kortet efter `delaySeconds` (eller när gästen rullat `scrollPercent`), bara på sidor som `offerAllowedOn` tillåter,
 * inte på telefon om `showOnMobile` är av, och inte om gästen redan stängt eller tagit det i den här fliken (kitet minns det i
 * `sessionStorage`). Samma frågor ställs här med kitets egna funktioner, så att reglerna inte kan glida isär. Finns inget
 * erbjudande (`{"offer": null}`, som på produktion i dag), är det inte på den här sidan eller redan hanterat, är det inte i vägen,
 * och Veckans erbjudande visas som om välkomsterbjudandet inte fanns.
 *
 * Det får aldrig bli ett hinder som blir kvar: svaret på frågan väntas på högst `ASK_LIMIT_MS` (ett fel eller ett långsamt svar
 * räknas som "inget erbjudande"), och kommer kitets kort inte inom dess fördröjning plus `GIVE_UP_EXTRA_MS` (något i reglerna
 * här skiljer sig från kitets) släpps Veckans erbjudande fram. Visar kitet kortet ändå senare gömmer Veckans erbjudande sig medan
 * kortet syns (`onScreen`), så de ligger inte framme samtidigt i något fall.
 */

type Offer = Awaited<ReturnType<typeof offerApi.getOffer>>

/** Kitets nyckel i fliken för "stängt" eller "tagit koden" (`OFFER_CARD_KEY` i kitets storageRegistry, inte exporterad). */
const KIT_MEMORY_KEY = 'offer-card'
/** Hur länge frågan om erbjudandet väntas på innan det räknas som "inget erbjudande". */
const ASK_LIMIT_MS = 3000
/** Hur länge efter kitets fördröjning kortet väntas på innan Veckans erbjudande släpps fram. */
const GIVE_UP_EXTRA_MS = 5000

const answers = new Map<string, Offer>()
const asking = new Map<string, Promise<Offer>>()

function ask(locationId: string): Promise<Offer> {
  if (answers.has(locationId)) return Promise.resolve(answers.get(locationId) ?? null)
  let request = asking.get(locationId)
  if (!request) {
    request = offerApi
      .getOffer(locationId)
      .then((offer) => {
        const value = offer ?? null
        answers.set(locationId, value)
        return value
      })
      // Ett fel är inget svar: inget sparas, så nästa besök (eller nästa sida) frågar på nytt.
      .catch(() => null)
      .finally(() => asking.delete(locationId))
    asking.set(locationId, request)
  }
  return request
}

/** Bara för testerna: glömmer det som hållits i minnet. */
export function forgetOfferAnswers(): void {
  answers.clear()
  asking.clear()
}

function kitRemembers(): boolean {
  try {
    const value = window.sessionStorage.getItem(KIT_MEMORY_KEY)
    return value === 'closed' || value === 'claimed'
  } catch {
    return false
  }
}

function isPhone(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches
}

export default function useWelcomeOfferInTheWay(): boolean {
  const { config, location } = useSite()
  const { pathname } = useLocation()
  const { onScreen, handled } = useOfferSequence()
  const enabled = Boolean(config.tenant.features.marketing) && isApiConfigured()
  const locationId = location.locationId
  // Svaret för den här platsen, när det kommit (`offer` är null när restaurangen inte har något erbjudande).
  const [found, setFound] = useState<{ id: string; offer: Offer } | null>(() =>
    answers.has(locationId) ? { id: locationId, offer: answers.get(locationId) ?? null } : null,
  )
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (!enabled || answers.has(locationId)) return undefined
    let live = true
    const limit = window.setTimeout(() => {
      if (live) setFound({ id: locationId, offer: null })
    }, ASK_LIMIT_MS)
    ask(locationId).then((offer) => {
      // Svaret kom i tid: gränsen ska inte skriva över det med "inget erbjudande".
      window.clearTimeout(limit)
      if (live) setFound({ id: locationId, offer })
    })
    return () => {
      live = false
      window.clearTimeout(limit)
    }
  }, [enabled, locationId])

  // undefined = frågan är på väg, null = inget erbjudande.
  const offer: Offer | undefined = !enabled
    ? null
    : found?.id === locationId
      ? found.offer
      : answers.has(locationId)
        ? (answers.get(locationId) ?? null)
        : undefined

  const expected = offer != null && offerApi.offerAllowedOn(pathname, offer.pages) && (offer.showOnMobile || !isPhone()) && !kitRemembers()

  useEffect(() => {
    if (!offer || !expected || handled) return undefined
    const timer = window.setTimeout(() => setGaveUp(true), Math.max(1, offer.delaySeconds) * 1000 + GIVE_UP_EXTRA_MS)
    return () => window.clearTimeout(timer)
  }, [offer, expected, handled])

  if (onScreen) return true
  // Frågan är på väg: Veckans erbjudande väntar hellre en stund än visas och måste sedan ge vika.
  if (offer === undefined) return true
  return expected && !handled && !gaveUp
}
