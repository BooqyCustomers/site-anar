import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { SiteProvider, configureSiteKit } from '@bookingsystemadvancedorg/site-kit'
import { json, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import App from '../../App'
import { resetWeeklyOffer } from './weeklyOfferState'
import { forgetOfferAnswers } from '../hooks/useWelcomeOfferInTheWay'
import { clearCookieChoice, saveCookieChoice } from '../lib/cookieChoice'
import { resetOfferSequence } from '../lib/offerSequence'

const offerMenu = {
  categories: [
    { categoryId: 'mains', name: 'Varmrätter' },
    { categoryId: 'wk', name: 'veckans erbjudande' },
  ],
  items: [
    { menuItemId: 'm1', name: 'Grillad lax', description: '', price: 245, category: 'mains', imageKey: null },
    { menuItemId: 'w1', name: 'shishlig kebab', description: 'Med bulgur och rostade grönsaker.', price: 150, category: 'wk', imageKey: null },
  ],
}

// Välkomsterbjudandet som restaurangen ställer in i Booqy Admin (kitets OfferCard): kortet kommer efter en sekund.
const WELCOME = {
  percent: 20,
  minOrderOre: 10000,
  validDays: 30,
  headline: '20 % på din nästa beställning',
  text: 'Få rabatt på din nästa beställning.',
  buttonLabel: 'Skicka min rabattkod',
  imageUrl: null,
  dishName: null,
  delaySeconds: 1,
  scrollPercent: 0,
  pages: 'menu',
  frequency: 'page',
  showOnMobile: true,
}

function stubSite(menu: unknown, welcome?: unknown) {
  window.history.replaceState(null, '', '/?restaurang=testkrogen')
  const config = siteConfig(welcome === undefined ? {} : { features: { reservations: true, marketing: true } })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(config)
      if (url.endsWith('/menu')) return json(menu)
      if (url.includes('/m/offer')) return json({ offer: welcome ?? null })
      if (url.includes('/m/signup')) return json({ sent: true })
      return json({ items: [] })
    }),
  )
}

function renderSite(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SiteProvider>
        <App />
      </SiteProvider>
    </MemoryRouter>,
  )
}

const OFFER = { name: 'veckans erbjudande' }

beforeEach(() => {
  resetWeeklyOffer()
  resetOfferSequence()
  forgetOfferAnswers()
  window.sessionStorage.clear()
  // Rutan väntar på svaret i cookie-rutan: de flesta testerna börjar med en gäst som redan svarat.
  window.localStorage.clear()
  saveCookieChoice('declined')
})
afterEach(() => {
  configureSiteKit({ apiBaseUrl: 'https://api.test', menuImageBaseUrl: undefined })
  vi.unstubAllGlobals()
  window.localStorage.clear()
  window.sessionStorage.clear()
  clearCookieChoice()
})

describe('Veckans erbjudande på startsidan', () => {
  it('shows the category from the menu as a pop-up with its dishes, prices and descriptions, and closes', async () => {
    stubSite(offerMenu)
    const user = userEvent.setup()
    renderSite('/')

    // Visas en stund efter att sidan öppnats.
    const popup = await screen.findByRole('complementary', OFFER, { timeout: 4000 })
    expect(within(popup).getByRole('heading', { level: 2, name: 'veckans erbjudande' })).toBeInTheDocument()
    expect(within(popup).getByText('shishlig kebab')).toBeInTheDocument()
    expect(within(popup).getByText('150 kr')).toBeInTheDocument()
    expect(within(popup).getByText('Med bulgur och rostade grönsaker.')).toBeInTheDocument()
    // bara erbjudandets rätter, inte menyns andra
    expect(within(popup).queryByText('Grillad lax')).not.toBeInTheDocument()

    await user.click(within(popup).getByRole('button', { name: 'Stäng erbjudandet' }))
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()
  })

  it('closes with Escape too', async () => {
    stubSite(offerMenu)
    const user = userEvent.setup()
    renderSite('/')
    const popup = await screen.findByRole('complementary', OFFER, { timeout: 4000 })
    within(popup).getByRole('button', { name: 'Stäng erbjudandet' }).focus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument())
  })

  it('gets out of the way as soon as the guest starts using the booking', async () => {
    stubSite(offerMenu)
    renderSite('/')
    await screen.findByRole('complementary', OFFER, { timeout: 4000 })
    const booking = document.querySelector('.kit-panel')
    expect(booking).not.toBeNull()
    fireEvent.pointerDown(booking as Element)
    await waitFor(() => expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument())
  })

  it('waits for the answer in the cookie box, so the two never lie on top of each other, and shows up after it', async () => {
    stubSite(offerMenu)
    clearCookieChoice()
    const user = userEvent.setup()
    renderSite('/')
    await screen.findByRole('region', { name: 'Cookies' })
    await new Promise((r) => setTimeout(r, 1800))
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Godkänn' }))
    expect(screen.queryByRole('region', { name: 'Cookies' })).not.toBeInTheDocument()
    expect(await screen.findByRole('complementary', OFFER, { timeout: 4000 })).toBeInTheDocument()
  })

  it('shows nothing when the menu has no such category', async () => {
    stubSite({ categories: offerMenu.categories.slice(0, 1), items: offerMenu.items.slice(0, 1) })
    renderSite('/')
    await screen.findAllByRole('link', { name: 'Meny' })
    await new Promise((r) => setTimeout(r, 1800))
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()
  })

  it('is only on the start page, not on the other pages', async () => {
    stubSite(offerMenu)
    renderSite('/meny')
    await screen.findAllByRole('link', { name: 'Meny' })
    await new Promise((r) => setTimeout(r, 1800))
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()
  })
})

describe('Veckans erbjudande kommer efter välkomsterbjudandet (stegvis: cookie, välkomsterbjudande, Veckans erbjudande)', () => {
  const WELCOME_NAME = { name: WELCOME.headline }
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

  it('waits for the welcome offer, never lies on the same screen, and comes when the guest has pressed its cross', async () => {
    stubSite(offerMenu, WELCOME)
    const user = userEvent.setup()
    renderSite('/')

    const welcome = await screen.findByRole('region', WELCOME_NAME, { timeout: 4000 })
    expect(welcome).toHaveAttribute('data-offer-toast')
    // Mer än den vanliga väntan har gått: Veckans erbjudande står kvar och väntar
    await pause(1800)
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()

    await user.click(within(welcome).getByRole('button', { name: 'Stäng erbjudandet' }))
    expect(welcome).toHaveAttribute('data-offer-collapsed') // cirkeln
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument() // en stunds paus innan nästa
    expect(await screen.findByRole('complementary', OFFER, { timeout: 4000 })).toBeInTheDocument()
  }, 20000)

  it('goes away while the welcome message is opened again from the circle, and comes back when the guest closes it', async () => {
    stubSite(offerMenu, WELCOME)
    const user = userEvent.setup()
    renderSite('/')
    const welcome = await screen.findByRole('region', WELCOME_NAME, { timeout: 4000 })
    await user.click(within(welcome).getByRole('button', { name: 'Stäng erbjudandet' }))
    await screen.findByRole('complementary', OFFER, { timeout: 4000 })

    await user.click(screen.getByRole('button', { name: 'Öppna erbjudandet: 20 % rabatt' }))
    await waitFor(() => expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument())
    expect(welcome).toHaveAttribute('data-offer-toast')

    await user.click(within(welcome).getByRole('button', { name: 'Stäng erbjudandet' }))
    expect(await screen.findByRole('complementary', OFFER, { timeout: 4000 })).toBeInTheDocument()
  }, 20000)

  it('comes after the guest has sent an e-mail address and the confirmation "Koden är på väg!" has gone', async () => {
    stubSite(offerMenu, WELCOME)
    const user = userEvent.setup()
    renderSite('/')
    const welcome = await screen.findByRole('region', WELCOME_NAME, { timeout: 4000 })

    await user.type(within(welcome).getByPlaceholderText('din@epost.se'), 'gast@example.com')
    await user.click(within(welcome).getByRole('checkbox'))
    await user.click(within(welcome).getByRole('button', { name: 'Skicka min rabattkod' }))
    expect(await screen.findByRole('heading', { name: 'Koden är på väg!' })).toBeInTheDocument()
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()

    // Beskedet står kvar en stund (kitet stänger det aldrig själv), sedan stänger bryggan det och Veckans erbjudande följer
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Koden är på väg!' })).not.toBeInTheDocument(), { timeout: 12000 })
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()
    expect(await screen.findByRole('complementary', OFFER, { timeout: 4000 })).toBeInTheDocument()
  }, 30000)

  it('does not wait for a welcome offer that is not coming (the restaurant has none, as in production today)', async () => {
    stubSite(offerMenu, null)
    renderSite('/')
    expect(await screen.findByRole('complementary', OFFER, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.queryByRole('region', WELCOME_NAME)).not.toBeInTheDocument()
  })

  it('does not wait for it when the kit remembers that the guest has already closed or taken it in this tab', async () => {
    window.sessionStorage.setItem('offer-card', 'closed')
    stubSite(offerMenu, WELCOME)
    renderSite('/')
    expect(await screen.findByRole('complementary', OFFER, { timeout: 4000 })).toBeInTheDocument()
    await pause(1500)
    expect(screen.queryByRole('region', WELCOME_NAME)).not.toBeInTheDocument()
  }, 20000)

  it('still waits for the cookie answer before anything: first the cookie box, then the welcome offer', async () => {
    stubSite(offerMenu, WELCOME)
    clearCookieChoice()
    const user = userEvent.setup()
    renderSite('/')
    await screen.findByRole('region', { name: 'Cookies' })
    await pause(2200)
    // Kitets kort finns, men ligger gömt bakom cookie-rutan, och Veckans erbjudande väntar
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()
    expect(document.querySelector('aside.offer-card')).toHaveAttribute('data-offer-hold')

    await user.click(screen.getByRole('button', { name: 'Godkänn' }))
    const welcome = await screen.findByRole('region', WELCOME_NAME, { timeout: 4000 })
    expect(welcome).toHaveAttribute('data-offer-toast')
    expect(screen.queryByRole('complementary', OFFER)).not.toBeInTheDocument()
  }, 20000)
})
