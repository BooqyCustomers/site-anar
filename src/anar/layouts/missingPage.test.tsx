import { Suspense, lazy } from 'react'
import type { ComponentType } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SiteProvider, sitePages } from '@bookingsystemadvancedorg/site-kit'
import { json, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'

// Första testet laddar hela sajtens layout: 5 s räcker inte när hela sviten körs parallellt.
vi.setConfig({ testTimeout: 20_000 })

// En flik från före en ny version: bitarna finns inte längre på servern.
const gone = () => Promise.reject<{ default: ComponentType }>(new TypeError('Failed to fetch dynamically imported module'))

beforeEach(() => {
  // React skriver det fångade felet i konsolen.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  Object.assign(sitePages, { booking: gone, privacy: gone })
  window.history.replaceState(null, '', '/?restaurang=testkrogen')
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : json({ items: [] }))))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Modulerna läser sitePages när de laddas: hämtas efter att bitarna tagits bort. */
async function renderSite(home: 'page' | 'missing') {
  const { default: SiteLayout } = await import('./SiteLayout')
  const { default: HomePage } = await import('../pages/HomePage')
  const Missing = lazy(gone)
  return render(
    <MemoryRouter>
      <SiteProvider>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={home === 'page' ? <HomePage /> : <Missing />} />
          </Route>
        </Routes>
      </SiteProvider>
    </MemoryRouter>,
  )
}

it('a page that cannot be fetched shows a message between the header and the footer, not a blank site', async () => {
  await renderSite('missing')
  expect(await screen.findByRole('alert')).toHaveTextContent('Sidan kunde inte visasLadda om sidan och försök igen.')
  expect(screen.getByRole('button', { name: 'Ladda om' })).toBeInTheDocument()
  expect(screen.getByRole('contentinfo')).toBeInTheDocument()
})

it('the start page keeps everything but the booking, and a legal popup that cannot be fetched can be closed', async () => {
  const user = userEvent.setup()
  const { container } = await renderSite('page')
  expect(await screen.findByRole('alert')).toHaveTextContent('Bokningen kunde inte visas. Ladda om sidan och försök igen.')
  expect(container.querySelector('.reviews-column')).not.toBeNull()
  await user.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Integritetspolicy' }))
  const dialog = await screen.findByRole('dialog', { name: 'Integritetspolicy' })
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Sidan kunde inte visas')
  expect(within(dialog).getByRole('button', { name: 'Ladda om' })).toBeInTheDocument()
})

it('a flow that cannot be fetched shows the message in the panel, not straight on the background', async () => {
  const { default: KitPage } = await import('./KitPage')
  const Missing = lazy(gone)
  const { container } = render(
    <MemoryRouter>
      <Suspense>
        <Routes>
          <Route element={<KitPage />}>
            <Route index element={<Missing />} />
          </Route>
        </Routes>
      </Suspense>
    </MemoryRouter>,
  )
  const alert = await screen.findByRole('alert')
  expect(container.querySelector('main .kit-panel')).toContainElement(alert)
})
