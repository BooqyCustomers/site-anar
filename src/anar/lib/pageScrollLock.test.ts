import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lockPageScroll } from './pageScrollLock'

const html = document.documentElement
let scrollTo: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  Object.defineProperty(window, 'scrollY', { value: 640, configurable: true, writable: true })
})

afterEach(() => {
  scrollTo.mockRestore()
  html.removeAttribute('style')
  document.body.removeAttribute('style')
})

describe('lockPageScroll', () => {
  it('locks <html>, which is what scrolls, and leaves <body> alone (a locked <body> sends the page to the top)', () => {
    const unlock = lockPageScroll()
    expect(html.style.overflow).toBe('hidden')
    expect(html.style.getPropertyValue('scrollbar-gutter')).toBe('stable')
    expect(document.body.style.overflow).toBe('')
    unlock()
    expect(html.style.overflow).toBe('')
    expect(html.style.getPropertyValue('scrollbar-gutter')).toBe('')
  })

  it('puts back what was there before, not just an empty value', () => {
    html.style.overflow = 'auto'
    const unlock = lockPageScroll()
    unlock()
    expect(html.style.overflow).toBe('auto')
  })

  it('does not move the page when it stayed where it was, and puts it back when it did not', () => {
    const stays = lockPageScroll()
    stays()
    expect(scrollTo).not.toHaveBeenCalled()

    const moves = lockPageScroll()
    window.scrollY = 0 // sidan hoppade till toppen medan rutan var öppen
    moves()
    expect(scrollTo).toHaveBeenCalledWith({ top: 640, behavior: 'instant' })
  })

  it('counts several locks: the page is released only when the last one lets go, and a lock lets go once', () => {
    const first = lockPageScroll()
    const second = lockPageScroll()
    first()
    expect(html.style.overflow).toBe('hidden')
    first() // en gång till gör ingenting
    expect(html.style.overflow).toBe('hidden')
    second()
    expect(html.style.overflow).toBe('')
  })
})
