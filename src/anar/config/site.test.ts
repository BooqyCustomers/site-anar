import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultOgImage, siteOrigin } from './site'
import { CATEGORY_INTROS, categoryIntro } from '../data/booqyMenu'

afterEach(() => vi.unstubAllEnvs())

describe('siteOrigin (og:url and og:image)', () => {
  it("is the restaurant's own domain when Booqy has attached one (the same value as the canonical link)", () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', 'https://www.anarrestaurang.se')
    expect(siteOrigin()).toBe('https://www.anarrestaurang.se')
    expect(defaultOgImage()).toBe('https://www.anarrestaurang.se/og.webp')
  })

  it('has no double slash when the domain is written with a trailing slash', () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', 'https://anar.example/')
    expect(defaultOgImage()).toBe('https://anar.example/og.webp')
  })

  it('is the address the page is on while there is no domain, never the old site', () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', '')
    expect(siteOrigin()).toBe(window.location.origin)
    expect(defaultOgImage()).toBe(`${window.location.origin}/og.webp`)
    expect(defaultOgImage()).not.toContain('anarrestaurang.com')
  })
})

describe('category intros', () => {
  it('say no price: a price comes from Booqy, not from a text in the code', () => {
    const all = Object.values(CATEGORY_INTROS).flat().join(' ')
    expect(all).not.toMatch(/\d\s*kr\b/i)
    expect(categoryIntro('Förrätter').length).toBe(1)
  })
})
