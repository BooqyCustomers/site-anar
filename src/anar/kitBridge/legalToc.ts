/**
 * Innehållsförteckning överst på de långa juridiska sidorna (Integritetspolicy, Cookies, Bokningsvillkor), för telefon
 * (granskningen 2026-12-10, punkt 30). Sidorna är kitets (`article.page-prose`, antingen som sida eller inne i pop-upen
 * i LegalPopups.jsx) och har inga ankarlänkar. Bryggan läser rubrikerna (h2) när sidan finns, sätter ett id på varje som
 * saknar ett och lägger en lista med länkar efter raden "Senast uppdaterad" (eller efter h1).
 *
 * - En länk rullar till rubriken och flyttar fokus dit, men ändrar inte adressen: i pop-upen vore en `#`-länk en ny
 *   historikpost som inte hör till pop-upen, och på sidan behövs den inte.
 * - Listan byggs om när rubrikernas text ändras (kitet översätter sidan när gästen byter språk), och sätts tillbaka om
 *   kitet ritar om artikeln. Länkarnas text är en kopia av rubrikens, så den är `translate="no"`; rubriken ovanför listan är
 *   vanlig text som kitet översätter, och den byggs aldrig om (en ny kopia av den översatta texten översätts en gång till).
 *   Rubriken är en hel mening ("Välj ett avsnitt att hoppa till"): en enstaka svensk ord som "Innehåll" tolkades av
 *   översättningen som danska eller rumänska ("Contenti", "Tabel de contenu").
 * - Bara när det finns minst tre rubriker: en kort sida behöver ingen lista.
 * - Visas bara på telefon och liten surfplatta (legal-toc.css); på en dator ryms sidan i fönstret och pop-upen är kort.
 */

const ARTICLE = 'article.page-prose'
const MIN_HEADINGS = 3
const TOC_CLASS = 'legal-toc'

/** Rubriken som en länk-id-vänlig textsträng ("Så rensar du" -> "sa-rensar-du"). */
export function slugify(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'avsnitt'
  )
}

let instances = 0

interface Entry {
  id: string
  text: string
}

/** Rubrikerna i artikeln, var och en med ett id (befintligt eller nytt, unikt i sidan). */
export function collectEntries(article: Element, prefix: string): Entry[] {
  const entries: Entry[] = []
  const used = new Set<string>()
  let n = 0
  for (const h of article.querySelectorAll<HTMLElement>('h2')) {
    if (h.closest(`.${TOC_CLASS}`)) continue
    const text = (h.textContent ?? '').trim()
    if (!text) continue
    n += 1
    let id = h.id
    if (!id) {
      id = `${prefix}-${n}-${slugify(text)}`.slice(0, 80)
      h.id = id
    }
    if (used.has(id)) continue
    used.add(id)
    entries.push({ id, text })
  }
  return entries
}

function signature(entries: readonly Entry[]): string {
  return entries.map((e) => `${e.id}\u0000${e.text}`).join('\u0001')
}

function buildList(entries: readonly Entry[], doc: Document): HTMLOListElement {
  const list = doc.createElement('ol')
  list.className = `${TOC_CLASS}-list`
  for (const entry of entries) {
    const item = doc.createElement('li')
    const link = doc.createElement('a')
    link.href = `#${entry.id}`
    link.dataset.tocTarget = entry.id
    link.className = `${TOC_CLASS}-link`
    link.setAttribute('translate', 'no')
    link.textContent = entry.text
    item.appendChild(link)
    list.appendChild(item)
  }
  return list
}

function buildNav(entries: readonly Entry[], doc: Document, titleText: string): HTMLElement {
  const nav = doc.createElement('nav')
  nav.className = TOC_CLASS
  const title = doc.createElement('p')
  title.className = `${TOC_CLASS}-title`
  title.id = `${TOC_CLASS}-title-${instances}`
  title.textContent = titleText
  nav.setAttribute('aria-labelledby', title.id)
  nav.append(title, buildList(entries, doc))
  return nav
}

/** Var listan ska stå: efter raden "Senast uppdaterad" om den finns, annars efter h1. */
function anchorOf(article: Element): Element | null {
  return article.querySelector(':scope > p.cell-muted') ?? article.querySelector(':scope > h1')
}

/** Rullar till rubriken (utan att ändra adressen) och flyttar fokus dit så att skärmläsare och tangentbord följer med. */
export function goToHeading(article: Element, id: string): boolean {
  const target = Array.from(article.querySelectorAll<HTMLElement>('[id]')).find((el) => el.id === id)
  if (!target) return false
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.scrollIntoView({ block: 'start', behavior: 'auto' })
  target.focus({ preventScroll: true })
  return true
}

/**
 * Sätter in och håller listan uppdaterad i varje juridisk artikel som finns i sidan. Returnerar en funktion som tar bort
 * allt igen.
 */
export function installLegalToc(doc: Document = document, titleText = 'Välj ett avsnitt att hoppa till'): () => void {
  let frame = 0
  const signatures = new WeakMap<Element, string>()
  const prefixes = new WeakMap<Element, string>()

  const sync = () => {
    frame = 0
    for (const article of doc.querySelectorAll(ARTICLE)) {
      let prefix = prefixes.get(article)
      if (!prefix) {
        instances += 1
        prefix = `toc${instances}`
        prefixes.set(article, prefix)
      }
      const entries = collectEntries(article, prefix)
      const existing = article.querySelector(`:scope > .${TOC_CLASS}`)
      if (entries.length < MIN_HEADINGS) {
        existing?.remove()
        signatures.delete(article)
        continue
      }
      const sig = signature(entries)
      if (existing && signatures.get(article) === sig) continue
      if (existing) {
        // Bara listan byggs om. Rubriken "Välj ett avsnitt ..." rörs inte: kitet har redan översatt den, och en ny kopia av
        // den översatta texten hade översatts en gång till (från svenska, som kitet utgår från) och blivit nonsens.
        const list = existing.querySelector(`.${TOC_CLASS}-list`)
        if (list) list.replaceWith(buildList(entries, doc))
        else existing.appendChild(buildList(entries, doc))
        signatures.set(article, sig)
        continue
      }
      const anchor = anchorOf(article)
      if (!anchor) continue
      anchor.after(buildNav(entries, doc, titleText))
      signatures.set(article, sig)
    }
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(sync)
  }

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(`.${TOC_CLASS}-link`)
    if (!link) return
    const article = link.closest(ARTICLE)
    const id = link.dataset.tocTarget
    if (!article || !id) return
    if (goToHeading(article, id)) event.preventDefault()
  }

  const observer = new MutationObserver((records) => {
    // Våra egna ändringar (listan) ska inte starta en ny körning.
    const inside = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest(`.${TOC_CLASS}`) != null
    if (records.every((r) => inside(r.target))) return
    schedule()
  })
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true })
  doc.addEventListener('click', onClick)
  sync()

  return () => {
    observer.disconnect()
    doc.removeEventListener('click', onClick)
    if (frame) cancelAnimationFrame(frame)
    for (const nav of doc.querySelectorAll(`.${TOC_CLASS}`)) nav.remove()
  }
}
