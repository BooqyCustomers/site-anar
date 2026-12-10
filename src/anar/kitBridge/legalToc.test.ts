import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collectEntries, goToHeading, installLegalToc, slugify } from './legalToc'

const flush = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

function article(headings: Array<string | { id: string; text: string }>): HTMLElement {
  const el = document.createElement('article')
  el.className = 'page-prose'
  el.innerHTML = '<h1>Integritetspolicy</h1><p class="cell-muted">Senast uppdaterad 2026-01-01</p>'
  for (const h of headings) {
    const heading = document.createElement('h2')
    if (typeof h === 'string') heading.textContent = h
    else {
      heading.id = h.id
      heading.textContent = h.text
    }
    el.append(heading, Object.assign(document.createElement('p'), { textContent: 'Text.' }))
  }
  document.body.appendChild(el)
  return el
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('slugify', () => {
  it('makes a short id of a heading, with Swedish letters flattened', () => {
    expect(slugify('Så rensar du')).toBe('sa-rensar-du')
    expect(slugify('Vilka uppgifter vi behandlar och varför')).toBe('vilka-uppgifter-vi-behandlar-och-varfor')
    expect(slugify('???')).toBe('avsnitt')
  })

  it('keeps letters of other scripts (the kit translates the headings)', () => {
    expect(slugify('حقوقك')).toBe('حقوقك')
  })
})

describe('collectEntries', () => {
  it('keeps an id the heading already has and gives the others one, unique in the page', () => {
    const a = article([{ id: 'cookies', text: 'Cookies och lagring' }, 'Dina rättigheter', 'Dina rättigheter'])
    const entries = collectEntries(a, 'toc1')
    expect(entries.map((e) => e.id)).toEqual(['cookies', 'toc1-2-dina-rattigheter', 'toc1-3-dina-rattigheter'])
    expect(new Set(entries.map((e) => e.id)).size).toBe(3)
    expect(a.querySelectorAll('h2')[1].id).toBe('toc1-2-dina-rattigheter')
  })
})

describe('installLegalToc', () => {
  it('puts a list of links after the "Senast uppdaterad" line when the page has three or more headings', async () => {
    const a = article(['Personuppgiftsansvarig', 'Dina rättigheter', 'Cookies'])
    const stop = installLegalToc(document, 'Välj ett avsnitt')
    const nav = a.querySelector(':scope > nav.legal-toc') as HTMLElement
    expect(nav).not.toBeNull()
    expect(nav.previousElementSibling).toHaveClass('cell-muted')
    expect(nav.querySelector('.legal-toc-title')?.textContent).toBe('Välj ett avsnitt')
    expect(nav).toHaveAttribute('aria-labelledby', nav.querySelector('.legal-toc-title')!.id)
    const links = [...nav.querySelectorAll('a')]
    expect(links.map((l) => l.textContent)).toEqual(['Personuppgiftsansvarig', 'Dina rättigheter', 'Cookies'])
    // texten är en kopia av rubrikens: den ska inte översättas en gång till
    expect(links.every((l) => l.getAttribute('translate') === 'no')).toBe(true)
    for (const link of links) expect(a.querySelector(link.getAttribute('href')!)).not.toBeNull()
    stop()
    expect(document.querySelector('.legal-toc')).toBeNull()
  })

  it('adds nothing to a short page', () => {
    const a = article(['Ett', 'Två'])
    const stop = installLegalToc()
    expect(a.querySelector('.legal-toc')).toBeNull()
    stop()
  })

  it('scrolls to the heading and moves focus there, without changing the address', () => {
    const a = article(['Personuppgiftsansvarig', 'Dina rättigheter', 'Cookies'])
    const stop = installLegalToc()
    const before = window.location.href
    const link = a.querySelectorAll<HTMLAnchorElement>('.legal-toc-link')[2]
    const notPrevented = link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
    expect(notPrevented).toBe(false)
    const heading = a.querySelectorAll('h2')[2]
    expect(heading).toHaveFocus()
    expect(heading).toHaveAttribute('tabindex', '-1')
    expect(heading.scrollIntoView).toHaveBeenCalled()
    expect(window.location.href).toBe(before)
    stop()
  })

  it('leaves a click with a modifier key to the browser', () => {
    const a = article(['A', 'B', 'C'])
    const stop = installLegalToc()
    const link = a.querySelector<HTMLAnchorElement>('.legal-toc-link')!
    const notPrevented = link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true }))
    expect(notPrevented).toBe(true)
    stop()
  })

  it('rebuilds the list when the headings change (the kit translates the page) but never touches the title above it', async () => {
    const a = article(['Personuppgiftsansvarig', 'Dina rättigheter', 'Cookies'])
    const stop = installLegalToc(document, 'Välj ett avsnitt')
    const title = a.querySelector('.legal-toc-title') as HTMLElement
    title.textContent = 'Select a section' // the kit translated it
    a.querySelectorAll('h2')[1].textContent = 'Your rights'
    await flush()
    await flush()
    const links = [...a.querySelectorAll('.legal-toc-link')].map((l) => l.textContent)
    expect(links).toEqual(['Personuppgiftsansvarig', 'Your rights', 'Cookies'])
    expect(a.querySelector('.legal-toc-title')).toBe(title)
    expect(title.textContent).toBe('Select a section')
    stop()
  })

  it('puts the list back if the kit draws the article again, and serves a page that appears later (a pop-up)', async () => {
    const stop = installLegalToc()
    const a = article(['A', 'B', 'C'])
    await flush()
    expect(a.querySelector('.legal-toc')).not.toBeNull()
    a.querySelector('.legal-toc')!.remove()
    a.appendChild(document.createElement('p'))
    await flush()
    await flush()
    expect(a.querySelector('.legal-toc')).not.toBeNull()
    stop()
  })

  it('goToHeading says no for an id that is not in the article', () => {
    const a = article(['A', 'B', 'C'])
    expect(goToHeading(a, 'finns-inte')).toBe(false)
  })
})
