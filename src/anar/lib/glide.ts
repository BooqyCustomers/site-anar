/**
 * Mjuk rullning till ett element, för att gå vidare till nästa steg i formulär (cateringformuläret, guidedFlow.ts, och
 * bokningen, kitBridge/bookingFlow.ts).
 *
 * Kitet har en egen (glideTo i bokningen) men exporterar den inte, så här är en liten motsvarighet med samma idé:
 * egen easing i stället för webbläsarens `scrollIntoView({ behavior: 'smooth' })`, som i vissa webbläsare hoppar på en
 * enda bildruta, och rullningen avbryts direkt om gästen själv rullar, trycker eller skriver. Med reducerad rörelse
 * flyttas sidan utan animation.
 *
 * Sidan rullar nedåt när formuläret går vidare, och Header.jsx gömmer sig då (useHideOnScroll), så elementets överkant
 * läggs `OFFSET_PX` under fönstrets överkant utan att räkna med headern. Har elementet ett eget `scroll-margin-top` (bokningens
 * steg ligger under den klistrade stegraden, booking-steps.css) och anropet inte anger något eget avstånd, används det
 * i stället om det är större, på samma sätt som webbläsarens egen `scrollIntoView` gör.
 */

/** Avstånd mellan fönstrets överkant och elementets överkant när rullningen är klar. */
export const OFFSET_PX = 20

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Lugn start, snabb mitt, mjuk landning. */
const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Gästens egna rörelser som avbryter en pågående rullning. */
const INTERRUPTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

let stopActive: (() => void) | null = null

/** Elementets `scroll-margin-top` i px (0 när det saknas, och i en miljö utan layout). */
export function scrollMarginTop(el: Element): number {
  if (typeof getComputedStyle !== 'function') return 0
  const value = Number.parseFloat(getComputedStyle(el).scrollMarginTop)
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** Är minst `share` av elementets höjd redan synlig, och ligger dess överkant i fönstrets övre del? */
function mostlyInView(el: HTMLElement, share = 0.6): boolean {
  const rect = el.getBoundingClientRect()
  const height = Math.max(1, rect.height)
  const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0)
  return rect.top >= 0 && rect.top < window.innerHeight * 0.6 && visible / Math.min(height, window.innerHeight) >= share
}

export interface GlideOptions {
  duration?: number
  /** Rulla inte om elementet redan är i stort sett synligt (en klistrad kolumn som Kalkylen behöver ingen rullning). */
  skipIfInView?: boolean
  /**
   * `start` (standard): elementets överkant hamnar högst upp. `nearest`: rulla bara så mycket som behövs för att
   * elementet ska synas, och inte alls om det redan syns (en varning under planritningen).
   */
  block?: 'start' | 'nearest'
  /**
   * Avstånd (px) mellan fönstrets överkant och elementets överkant när rullningen är klar, i stället för OFFSET_PX.
   * Kategoriraden på Beställ avhämtning (kitBridge/chipRail.ts) lägger rubriken under den klistrade raden.
   */
  offset?: number
}

/**
 * Rullar så att `el` hamnar högst upp (eller, med block 'nearest', så att det syns). Löser sig med true när rullningen
 * kom fram, false när den avbröts av gästen eller inte behövdes.
 */
export function glideTo(
  el: HTMLElement | null | undefined,
  { duration = 650, skipIfInView = false, block = 'start', offset: wanted }: GlideOptions = {},
): Promise<boolean> {
  if (!el || typeof window === 'undefined') return Promise.resolve(false)
  stopActive?.()
  if (skipIfInView && mostlyInView(el)) return Promise.resolve(false)

  const root = (document.scrollingElement ?? document.documentElement) as HTMLElement
  const from = window.scrollY
  const max = Math.max(0, root.scrollHeight - window.innerHeight)
  const rect = el.getBoundingClientRect()
  const offset = wanted ?? Math.max(OFFSET_PX, scrollMarginTop(el))
  let delta = rect.top - offset
  if (block === 'nearest') {
    const top = Math.max(OFFSET_PX, wanted === undefined ? offset : 0)
    if (rect.top >= top && rect.bottom <= window.innerHeight - OFFSET_PX) delta = 0
    else if (rect.top < top) delta = rect.top - top
    // Underkanten ska synas, men överkanten får inte hamna ovanför fönstret (ett högt element visas från sin överkant).
    else delta = Math.min(rect.bottom - (window.innerHeight - OFFSET_PX), rect.top - top)
  }
  const to = Math.max(0, Math.min(max, from + delta))
  if (Math.abs(to - from) < 1) return Promise.resolve(false)

  const jump = (top: number) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior })
  if (prefersReducedMotion() || duration <= 0 || typeof requestAnimationFrame !== 'function') {
    jump(to)
    return Promise.resolve(true)
  }

  return new Promise((resolve) => {
    const start = performance.now()
    let frame = 0
    const finish = (arrived: boolean) => {
      cancelAnimationFrame(frame)
      for (const type of INTERRUPTS) window.removeEventListener(type, interrupt)
      if (stopActive === interrupt) stopActive = null
      resolve(arrived)
    }
    const interrupt = () => finish(false)
    for (const type of INTERRUPTS) window.addEventListener(type, interrupt, { passive: true })
    stopActive = interrupt
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      jump(from + (to - from) * easeInOutCubic(t))
      if (t < 1) frame = requestAnimationFrame(step)
      else finish(true)
    }
    frame = requestAnimationFrame(step)
  })
}
