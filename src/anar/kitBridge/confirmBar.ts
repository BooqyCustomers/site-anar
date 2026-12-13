/**
 * Temporär brygga: en klistrad rad längst ned på telefon med en sammanfattning av valet och knappen "Bekräfta bord" (ägaren
 * 2026-12-10, punkt 10 i granskningen). Kitet ritar sammanfattningen ("Ditt val") och knappen sist i steg 3, under en lång plan
 * och en lista med bord, så en gäst som har valt ett bord måste rulla ned för att hitta knappen.
 *
 * Raden är ett tillägg, inte en ersättning: kitets egen knapp finns kvar och är den som gör bokningen. Radens knapp trycker på
 * kitets knapp (`click()`), så villkor, spärrar och fel är kitets. Raden visas bara
 *  - på telefon (max 700 px, samma gräns som planens zoomknappar),
 *  - medan kitets knapp finns, det vill säga när ett bord är valt,
 *  - och medan kitets knapp inte syns i fönstret (IntersectionObserver): syns den är raden dubbel och göms.
 *
 * Sammanfattningen byggs av det kitet redan har översatt på sidan: vald tid (den valda tidsknappen), sällskapets storlek
 * (antalspinnen) och bordets namn (den valda knappen i bordslistan, utan "· 2 platser"). Raden är `translate="no"` för att
 * den inte ska översättas en gång till. Radens knapp är `aria-hidden` och utanför tabbordningen: kitets knapp är den som
 * skärmläsare och tangentbord använder, så att samma åtgärd inte finns två gånger (och inte två knappar med samma namn).
 *
 * Ta bort modulen och CSS:en (confirm-bar.css) när kitet har en egen klistrad bekräftelse.
 */

const MOBILE = '(max-width: 700px)'
const BLOCK = '.booking-confirm-tables'
const REAL_BUTTON = `${BLOCK} button.btn-primary`
const TIME = '.booking-times .filter-pill.active'
const PARTY = '.party-stepper .combo'
const TABLE = '.booking-table-list .filter-pill.active'
const BAR_CLASS = 'confirm-bar'

const clean = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim()

/** "Bord 2 · 2 platser" blir "Bord 2". */
export function tableName(label: string): string {
  return clean(label.split('·')[0])
}

/** "09:00 · 2 personer · Bord 2": de delar som finns, i den ordningen. */
export function summaryOf(parts: Array<string | null | undefined>): string {
  return parts.map(clean).filter(Boolean).join(' · ')
}

export function installConfirmBar(doc: Document = document): () => void {
  const win = doc.defaultView
  if (!win || typeof win.matchMedia !== 'function') return () => undefined
  const mobile = win.matchMedia(MOBILE)

  let bar: HTMLElement | null = null
  let summary: HTMLElement | null = null
  let button: HTMLButtonElement | null = null
  let watched: Element | null = null
  let observer: IntersectionObserver | null = null
  let realVisible = false
  let frame = 0

  const text = (selector: string) => doc.querySelector(selector)?.textContent

  function ensureBar(): HTMLElement {
    if (bar?.isConnected) return bar
    bar = doc.createElement('div')
    bar.className = BAR_CLASS
    bar.setAttribute('translate', 'no')
    bar.hidden = true
    summary = doc.createElement('p')
    summary.className = `${BAR_CLASS}-summary`
    button = doc.createElement('button')
    button.type = 'button'
    button.className = `btn-primary ${BAR_CLASS}-button`
    button.tabIndex = -1
    button.setAttribute('aria-hidden', 'true')
    button.addEventListener('click', () => doc.querySelector<HTMLButtonElement>(REAL_BUTTON)?.click())
    bar.append(summary, button)
    doc.body.appendChild(bar)
    return bar
  }

  function removeBar() {
    observer?.disconnect()
    watched = null
    bar?.remove()
    bar = summary = button = null
  }

  function watch(real: Element) {
    if (watched === real) return
    observer?.disconnect()
    watched = real
    realVisible = false
    if (typeof win!.IntersectionObserver !== 'function') return
    observer = new win!.IntersectionObserver(
      (entries) => {
        realVisible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.9)
        if (bar) bar.hidden = realVisible
      },
      { threshold: [0, 0.9, 1] },
    )
    observer.observe(real)
  }

  function sync() {
    frame = 0
    const real = doc.querySelector<HTMLButtonElement>(REAL_BUTTON)
    if (!mobile.matches || !real) {
      if (bar) removeBar()
      return
    }
    ensureBar()
    watch(real)
    summary!.textContent = summaryOf([text(TIME), text(PARTY), tableName(text(TABLE) ?? '')])
    const label = clean(real.textContent)
    if (button!.textContent !== label) button!.textContent = label
    button!.disabled = real.disabled
    bar!.hidden = realVisible
  }

  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(sync)
  }
  const mutations = new MutationObserver(schedule)
  mutations.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'disabled'] })
  mobile.addEventListener('change', schedule)
  sync()

  return () => {
    mutations.disconnect()
    mobile.removeEventListener('change', schedule)
    if (frame) win.cancelAnimationFrame(frame)
    removeBar()
  }
}
