import { glideTo } from '../lib/glide'

/**
 * Kategoriraden på Beställ avhämtning (kitets `.chip-rail`): ett klick på en kategori rullar mjukt
 * till sektionen i stället för att hoppa.
 *
 * Kitet ritar kategorierna som ankarlänkar (`<a class="chip" href="#bestall-...">`), så webbläsaren
 * hoppar på en enda bildruta, flera hundra pixlar, och gästen tappar var hen är. Här tas ett vanligt
 * klick på en sådan länk över och sidan glider dit med sajtens egen mjuka rullning (lib/glide.ts):
 * egen easing, avbryts direkt om gästen rullar, trycker eller skriver, ingen animation med reducerad rörelse.
 *
 * Rubriken hamnar strax under den klistrade raden. Raden är klistrad på `top` (under headern, eller högst
 * upp när headern är gömd) och kan vara en eller två rader hög (CSS: på dator bryts den i stället för att
 * klippas), så målet räknas ut från raden som den ser ut just nu och inte från ett fast mått.
 *
 * Kitets egen onClick (den aktiva kategorin) körs som vanligt: klicket stoppas inte, bara länkens hopp.
 * Headern står still under rullningen av useHideOnScroll, som lyssnar på samma klick. Ett klick med
 * Ctrl, Cmd, Shift, Alt eller mittenknappen går till webbläsaren som förut.
 */

/** Luft (px) mellan den klistrade raden och sektionens överkant. */
export const RAIL_GAP_PX = 8

const LINK = '.chip-rail a.chip[href^="#"]'

export function installChipRail(): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>(LINK) : null
    if (!link) return
    const id = decodeURIComponent(link.getAttribute('href')!.slice(1))
    const section = id ? document.getElementById(id) : null
    const rail = link.closest<HTMLElement>('.chip-rail')
    if (!section || !rail) return

    event.preventDefault()
    // Raden sitter klistrad på sitt `top`; dess höjd är en eller två rader. Sektionens överkant landar strax under.
    const stuckTop = parseFloat(getComputedStyle(rail).top) || 0
    const offset = stuckTop + rail.offsetHeight + RAIL_GAP_PX
    // Nästa tick: en rullning som startar inne i själva tangenttryckningen (Enter på länken) avbryts av samma
    // tryckning, eftersom glide.ts lyssnar på keydown.
    window.setTimeout(() => void glideTo(section, { offset }), 0)
  }

  document.addEventListener('click', onClick)
  return () => document.removeEventListener('click', onClick)
}
