import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@bookingsystemadvancedorg/site-kit', () => ({ useLanguage: () => ({ lang: 'sv' }) }))
vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})

import Seo from './Seo'
import { routeFor } from '../config/seoRoutes'

const meta = (attr: 'property' | 'name', key: string) =>
  document.head.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content')

afterEach(() => {
  vi.unstubAllEnvs()
  document.head.querySelectorAll('meta').forEach((m) => m.remove())
})

describe('Seo', () => {
  it("points og:url and the share pictures at the restaurant's own domain once it exists", () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', 'https://www.anarrestaurang.se')
    render(<MemoryRouter initialEntries={['/meny']}><Seo /></MemoryRouter>)
    expect(meta('property', 'og:url')).toBe('https://www.anarrestaurang.se/meny')
    expect(meta('property', 'og:image')).toBe('https://www.anarrestaurang.se/og.jpg')
    expect(meta('name', 'twitter:image')).toBe('https://www.anarrestaurang.se/og.jpg')
  })

  it('updates the tags the build wrote into index.html instead of adding a second set', () => {
    const keys = ['og:type', 'og:title', 'og:description', 'og:url', 'og:image']
    for (const key of keys) document.head.insertAdjacentHTML('beforeend', `<meta property="${key}" content="static" />`)
    document.head.insertAdjacentHTML('beforeend', '<meta name="twitter:card" content="static" />')
    render(<MemoryRouter initialEntries={['/meny']}><Seo /></MemoryRouter>)
    for (const key of keys) expect(document.head.querySelectorAll(`meta[property="${key}"]`), key).toHaveLength(1)
    expect(document.head.querySelectorAll('meta[name="twitter:card"]')).toHaveLength(1)
    expect(meta('property', 'og:url')).not.toBe('static')
  })

  it('uses the address the page is on while there is no domain (not the old site)', () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', '')
    render(<MemoryRouter initialEntries={['/']}><Seo /></MemoryRouter>)
    expect(meta('property', 'og:url')).toBe(`${window.location.origin}/`)
    expect(meta('property', 'og:image')).toBe(`${window.location.origin}/og.jpg`)
    expect(document.head.innerHTML).not.toContain('anarrestaurang.com')
  })

  const titleAt = (path: string) => {
    render(<MemoryRouter initialEntries={[path]}><Seo /></MemoryRouter>)
    return document.title
  }

  it('gives every page its own title (the kit pages had the start page title before 2026-12-10)', () => {
    const paths = ['/', '/meny', '/boka-bord', '/bestall', '/presentkort', '/presentkort/saldo', '/integritetspolicy', '/cookies', '/bokningsvillkor']
    const titles = paths.map((p) => {
      document.title = ''
      const { unmount } = render(<MemoryRouter initialEntries={[p]}><Seo /></MemoryRouter>)
      const title = document.title
      unmount()
      return title
    })
    expect(titles.every(Boolean)).toBe(true)
    expect(new Set(titles).size).toBe(paths.length)
  })

  it('titles the pages of a guest (order, booking, catering request) and keeps them out of search results', () => {
    expect(routeFor('/bestallning/loc/abc')).toMatchObject({ prefix: true, noindex: true })
    expect(routeFor('/bokning/loc/abc')).toMatchObject({ prefix: true, noindex: true })
    expect(routeFor('/catering/loc/abc')).toMatchObject({ prefix: true, noindex: true })
    expect(routeFor('/catering')).toMatchObject({ path: '/catering' })
    expect(routeFor('/catering').noindex).toBeUndefined()
    titleAt('/bestallning/loc/abc')
    expect(document.head.querySelector('meta[name="robots"][data-seo]')?.getAttribute('content')).toBe('noindex')
  })

  it('treats a trailing slash as the same page, and an unknown address as the 404 page with noindex', () => {
    expect(routeFor('/meny/')).toBe(routeFor('/meny'))
    expect(routeFor('/finns-inte')).toMatchObject({ notFound: true, noindex: true })
    expect(routeFor('/historia/extra')).toMatchObject({ notFound: true })
    document.title = ''
    titleAt('/finns-inte')
    expect(document.title).toBe('Sidan finns inte - ANAR Restaurang & Bar')
    expect(document.head.querySelector('meta[name="robots"][data-seo]')).not.toBeNull()
  })

  it('removes the noindex again on a normal page', () => {
    const { unmount } = render(<MemoryRouter initialEntries={['/finns-inte']}><Seo /></MemoryRouter>)
    expect(document.head.querySelector('meta[name="robots"][data-seo]')).not.toBeNull()
    unmount()
    render(<MemoryRouter initialEntries={['/meny']}><Seo /></MemoryRouter>)
    expect(document.head.querySelector('meta[name="robots"][data-seo]')).toBeNull()
  })
})
