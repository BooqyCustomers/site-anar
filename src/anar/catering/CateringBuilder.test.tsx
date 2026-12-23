import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SiteProvider, cateringApi, configureSiteKit } from '@bookingsystemadvancedorg/site-kit'
import { LOCATION_ID, json, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import CateringBuilder from './CateringBuilder'
import { glideTo } from '../lib/glide'
import { ESTIMATE_NOTE } from './selection'

// Många tangenttryck och klick per test: gränsen på 5 s räcker ensam (1,5 s) men inte när hela sviten körs parallellt.
vi.setConfig({ testTimeout: 20_000 })

// Sidan rullas inte på riktigt i testerna: glide.ts har egna tester, här kontrolleras vart sidan skulle rulla.
vi.mock('../lib/glide', () => ({ glideTo: vi.fn(async () => true) }))
const glide = vi.mocked(glideTo)

const settings = {
  enabled: true, minPortions: 10, maxPortions: 300, advanceDays: 5, pickup: true, delivery: true, deliveryArea: 'Linköping',
  maxDistanceKm: 25, priceWithinLimit: 395, priceBeyondLimit: 395, allowOutsideArea: false, cleaningFee: 300, terms: '',
  offerValidDays: 7, paymentTermsDays: 30, minGuests: 15,
}
const PRICES: Record<string, [string, number]> = {
  d1: ['Burrata', 135], d2: ['Toast Skagen', 145], d3: ['Grillad lax', 245], d4: ['Kladdkaka', 95], d5: ['Äppelmust', 45], d6: ['Lättöl', 45],
  d9: ['Havets rätter', 160], d10: ['Kyckling gryta', 150],
}
// Rätter som bara finns i cateringmenyn (ingen träff i vanliga menyn, alltså "Övrigt") och har eget foto från Booqy.
const OWN_PHOTO: Record<string, string> = { d9: 'menu-images/havets-ratter.jpg', d10: 'menu-images/kyckling-gryta.jpg' }
const cateringMenu = {
  packages: [],
  dishes: Object.entries(PRICES).map(([dishId, [name, pricePerPortion]]) => ({ dishId, name, pricePerPortion, ...(OWN_PHOTO[dishId] ? { imageKey: OWN_PHOTO[dishId] } : {}) })),
}
const CATEGORY_OF: Record<string, string> = { d1: 'starters', d2: 'starters', d3: 'mains', d4: 'desserts', d5: 'drinks', d6: 'drinks' }
const regularMenu = {
  items: Object.entries(PRICES).filter(([id]) => id in CATEGORY_OF).map(([id, [name, price]]) => ({ menuItemId: `m-${id}`, name, description: '', price, category: CATEGORY_OF[id], imageKey: null })),
  categories: [
    { categoryId: 'starters', name: 'Förrätter' }, { categoryId: 'mains', name: 'Varmrätter' },
    { categoryId: 'desserts', name: 'Efterrätter' }, { categoryId: 'drinks', name: 'Drycker' },
  ],
}

// Adressförslagen (Photon): ett hus i Linköping och en gata i Stockholm, så att båda sorterna syns.
const photonHit = (properties: Record<string, unknown>) => ({ properties: { countrycode: 'SE', ...properties } })
const PHOTON = {
  features: [
    photonHit({ type: 'house', street: 'Storgatan', housenumber: '10', postcode: '582 23', city: 'Linköping' }),
    photonHit({ type: 'street', name: 'Drottninggatan', postcode: '111 51', city: 'Stockholm' }),
  ],
}
let photon: (url: string) => Response | Promise<Response> = () => json(PHOTON)
const photonCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('photon.komoot.io'))

type Body = { guests: number; dishes?: { dishId: string; quantity: number }[]; [key: string]: unknown }
let fetchMock: ReturnType<typeof vi.fn>

/** Servern i miniatyr: räknar priset som den riktiga (öre) och nekar över 300 portioner. */
function quoteFor(body: Body) {
  const lines = (body.dishes ?? []).map((d) => ({ kind: 'dish', dishId: d.dishId, name: PRICES[d.dishId][0], unitPrice: PRICES[d.dishId][1] * 100, quantity: d.quantity }))
  const portions = lines.reduce((n, l) => n + l.quantity, 0)
  if (portions > 300) return json({ error: 'at most 300 portions', code: 'invalid_request' }, 400)
  const subtotal = lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0)
  const deliveryFee = body.fulfilment === 'delivery' ? 39500 : 0
  const total = subtotal + deliveryFee
  return json({
    lines, guests: body.guests, portions, tierName: null, subtotal, discountPercent: 0, discount: 0, deliveryFee, total,
    vat: Math.round((total * 12) / 112), vatRate: 12, serviceIncluded: true, distanceKm: 4.2, deliveryFeeManual: false, earliestDate: '2026-11-25',
  })
}

const posts = (suffix: string) =>
  fetchMock.mock.calls.filter(([url, init]) => String(url).endsWith(suffix) && init?.method === 'POST').map(([, init]) => JSON.parse(String(init.body)) as Body)
const lastQuote = () => posts('/catering/quote').at(-1)

beforeEach(() => {
  photon = () => json(PHOTON)
  glide.mockClear()
  window.history.replaceState(null, '', '/?restaurang=testkrogen')
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('photon.komoot.io')) return photon(url)
    if (url.includes('/site-config')) return json(siteConfig())
    if (url.endsWith('/catering/settings')) return json(settings)
    if (url.endsWith('/catering/menu')) return json(cateringMenu)
    if (url.endsWith('/catering/discount-tiers')) return json({ tiers: [] })
    if (url.endsWith('/catering/quote')) return quoteFor(JSON.parse(String(init?.body)))
    if (url.endsWith('/catering/requests')) return json({ requestId: 'r1', locationId: LOCATION_ID, token: 'tok' }, 201)
    if (url.endsWith('/menu')) return json(regularMenu)
    return json({})
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  configureSiteKit({ apiBaseUrl: 'https://api.test', menuImageBaseUrl: undefined })
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

function renderBuilder() {
  return render(
    <MemoryRouter initialEntries={['/catering']}>
      <SiteProvider>
        <Routes>
          <Route path="catering" element={<CateringBuilder />} />
          <Route path="catering/:locationId/:requestId" element={<p>Gästens sida</p>} />
        </Routes>
      </SiteProvider>
    </MemoryRouter>,
  )
}

const flat = (s: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
/** Kalkylens rader som gästen läser dem: namn och belopp med ett mellanrum. */
const rowsOf = (el: HTMLElement) => [...el.querySelectorAll('li, .cart-total')].map((r) => flat([...r.children].map((c) => c.textContent).join(' ')))
const GROUP_OF: Record<string, string> = {
  Burrata: 'Förrätter', 'Toast Skagen': 'Förrätter', 'Grillad lax': 'Varmrätter', Kladdkaka: 'Efterrätter', Äppelmust: 'Drycker', Lättöl: 'Drycker',
}
type User = ReturnType<typeof userEvent.setup>
/** Gästens val av en del av menyn: kryssar delen (om den inte redan är vald) och öppnar dess flik. */
async function openGroup(user: User, group: string) {
  const chip = screen.getByRole('checkbox', { name: group }) as HTMLInputElement
  if (!chip.checked) await user.click(chip)
  const tab = screen.getByRole('tab', { name: new RegExp(`^${group}`) })
  if (tab.getAttribute('aria-selected') !== 'true') await user.click(tab)
}
/** Väljer rätternas delar av menyn, öppnar flikarna och kryssar rätterna. */
async function tick(user: User, ...names: string[]) {
  for (const name of names) {
    await openGroup(user, GROUP_OF[name])
    await user.click(screen.getByRole('checkbox', { name }))
  }
}

async function openWith30Guests() {
  const user = userEvent.setup()
  const view = renderBuilder()
  await user.type(await screen.findByLabelText('Antal gäster'), '30')
  return { user, ...view }
}

describe('Catering: tick what you want', () => {
  it('asks first which parts of the menu the guest wants, and shows no dishes before that', async () => {
    const { container } = await openWith30Guests()
    for (const name of ['Förrätter', 'Varmrätter', 'Efterrätter', 'Drycker']) expect(screen.getByRole('checkbox', { name })).not.toBeChecked()
    expect(screen.getByRole('heading', { name: 'Vad vill du ha?' })).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Burrata' })).not.toBeInTheDocument()
    expect(container.querySelectorAll('input[type="number"]')).toHaveLength(0)
  })

  it('opens a part when it is chosen and closes the others: one group at a time, with no quantity field to fill in', async () => {
    const { user, container } = await openWith30Guests()
    await openGroup(user, 'Förrätter')
    expect(screen.getByRole('tab', { name: 'Förrätter' })).toHaveAttribute('aria-selected', 'true')
    expect(within(screen.getByRole('tabpanel', { name: 'Förrätter' })).getAllByRole('checkbox')).toHaveLength(2)

    // väljs varmrätt öppnas den, och förrätterna stängs (kvar i sidan men dolda)
    await openGroup(user, 'Varmrätter')
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    expect(screen.getByRole('tab', { name: 'Varmrätter' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('checkbox', { name: 'Grillad lax' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Burrata' })).not.toBeInTheDocument()
    expect(container.querySelectorAll('[role="tabpanel"][hidden]')).toHaveLength(1)

    // och med ett klick på fliken är det tvärtom
    await user.click(screen.getByRole('tab', { name: 'Förrätter' }))
    expect(screen.getByRole('checkbox', { name: 'Burrata' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Grillad lax' })).not.toBeInTheDocument()
    expect(container.querySelectorAll('input[type="number"]')).toHaveLength(0)
  })

  it('shows how many are picked in each tab, and keeps the picks when a part is unticked and ticked again', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Burrata', 'Toast Skagen')
    await waitFor(() => expect(lastQuote()?.dishes?.length).toBe(2), { timeout: 3000 })
    expect(screen.getByRole('tab', { name: 'Förrätter Valda: 2' })).toBeInTheDocument()

    // förrätt bort: fliken och kalkylens innehåll försvinner, rätterna ligger kvar bakom kulisserna
    await user.click(screen.getByRole('checkbox', { name: 'Förrätter' }))
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.getByText(/Fyll i antal gäster och välj vad du vill ha/)).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Förrätter' }))
    expect(screen.getByRole('checkbox', { name: 'Burrata' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Toast Skagen' })).toBeChecked()
    expect(screen.getByRole('tab', { name: 'Förrätter Valda: 2' })).toBeInTheDocument()
  })

  it('moves between the tabs with the arrow keys', async () => {
    const { user } = await openWith30Guests()
    await openGroup(user, 'Förrätter')
    await openGroup(user, 'Efterrätter')
    await user.click(screen.getByRole('tab', { name: 'Förrätter' }))
    screen.getByRole('tab', { name: 'Förrätter' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Efterrätter' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Efterrätter' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Förrätter' })).toHaveFocus() // runt
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'Efterrätter' })).toHaveFocus()
  })

  it('works out the quantities itself: starters share the guests with five extra each, 1 per guest for a single main, dessert and each drink', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Burrata', 'Toast Skagen', 'Grillad lax', 'Kladdkaka', 'Äppelmust', 'Lättöl')

    await waitFor(() => expect(lastQuote()?.dishes?.length).toBe(6), { timeout: 3000 })
    const q = Object.fromEntries(lastQuote()!.dishes!.map((d) => [d.dishId, d.quantity]))
    expect(q).toEqual({ d1: 20, d2: 20, d3: 30, d4: 30, d5: 30, d6: 30 })
    expect(lastQuote()!.guests).toBe(30)
  })

  it('shows an approximate total with exkl. moms and moms, never a price or quantity per dish', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Burrata', 'Toast Skagen', 'Grillad lax', 'Kladdkaka', 'Äppelmust', 'Lättöl')

    const cart = screen.getByRole('complementary', { name: 'Kalkyl' })
    await waitFor(() => expect(flat(cart.textContent)).toContain('ca 18 900 kr'), { timeout: 3000 })
    // bara summor (avrundade till 100 kr), leverans 395 kr exakt, inget pris per rätt
    expect(rowsOf(cart)).toEqual(['Leverans (4,2 km) 395 kr', 'Uppskattat pris inkl. moms ca 18 900 kr'])
    expect(flat(cart.textContent)).toContain('Exkl. moms: ca 16 900 kr')
    expect(flat(cart.textContent)).toContain('Moms 12 %: ca 2 000 kr')
    expect(flat(cart.textContent)).not.toMatch(/Mat ca|Dryck ca/)
    expect(flat(cart.textContent)).not.toMatch(/\d+ × /)
    expect(flat(cart.textContent)).not.toContain('Burrata')
  })

  it('drinks are ticked like the dishes: one of each per guest, with no number to choose and none shown', async () => {
    const { user, container } = await openWith30Guests()
    await tick(user, 'Grillad lax', 'Äppelmust', 'Lättöl')

    await waitFor(() => {
      const q = Object.fromEntries((lastQuote()?.dishes ?? []).map((d) => [d.dishId, d.quantity]))
      expect(q).toEqual({ d3: 30, d5: 30, d6: 30 })
    }, { timeout: 3000 })
    // inget val av antal (ingen omställare, inget talfält) och ingen siffra vid dryckerna
    expect(screen.queryByRole('radiogroup', { name: 'Hur många av varje dryck?' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'En per gäst av varje' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Jag väljer antal själv' })).not.toBeInTheDocument()
    expect(container.querySelectorAll('input[type="number"]')).toHaveLength(0)
    expect(screen.queryByText(/× \d+/)).not.toBeInTheDocument()
    expect(screen.getByText('Mängden dryck räknas ut åt dig, utifrån antalet gäster.')).toBeInTheDocument()
  })

  it('"Övrigt" is ticked too, and shares the guests like the other groups: 30 guests and two picks give 20 + 20', async () => {
    const { user, container } = await openWith30Guests()
    await user.click(screen.getByRole('checkbox', { name: 'Övrigt' }))
    await user.click(screen.getByRole('checkbox', { name: 'Havets rätter' }))
    await user.click(screen.getByRole('checkbox', { name: 'Kyckling gryta' }))

    await waitFor(() => {
      const q = Object.fromEntries((lastQuote()?.dishes ?? []).map((d) => [d.dishId, d.quantity]))
      expect(q).toEqual({ d9: 20, d10: 20 })
    }, { timeout: 3000 })
    expect(container.querySelectorAll('input[type="number"]')).toHaveLength(0)
    expect(screen.queryByLabelText(/^Portioner /)).not.toBeInTheDocument()
  })

  it("shows the dish's own photo, and a button that enlarges it without ticking the dish", async () => {
    configureSiteKit({ menuImageBaseUrl: 'https://cdn.test/' })
    const { user } = await openWith30Guests()
    await openGroup(user, 'Övrigt')
    const zoom = await screen.findAllByRole('button', { name: 'Förstora bilden' })
    expect(zoom).toHaveLength(2)
    expect(zoom[0].querySelector('img')).toHaveAttribute('src', expect.stringMatching(/^https:\/\/cdn\.test\/menu-images\/.+\.jpg$/))

    await user.click(zoom[0])
    const dialog = await screen.findByRole('dialog', { name: /Havets rätter|Kyckling gryta/ })
    expect(dialog.querySelector('img')).toHaveAttribute('src', zoom[0].querySelector('img')!.getAttribute('src'))
    expect(screen.getByRole('checkbox', { name: 'Havets rätter' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Kyckling gryta' })).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Stäng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('checkbox', { name: 'Havets rätter' })).not.toBeChecked()
  })

  it('leaves the page where it was when the photo is opened and closed: <html> is locked, never <body>, and the place is put back', async () => {
    configureSiteKit({ menuImageBaseUrl: 'https://cdn.test/' })
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    Object.defineProperty(window, 'scrollY', { value: 900, configurable: true, writable: true })
    try {
      const { user } = await openWith30Guests()
      await openGroup(user, 'Övrigt')
      await user.click((await screen.findAllByRole('button', { name: 'Förstora bilden' }))[0])
      await screen.findByRole('dialog')
      // Med <body> låst klipper den innehållet och sidan hoppar till toppen (<html> är det som rullar).
      expect(document.documentElement.style.overflow).toBe('hidden')
      expect(document.body.style.overflow).toBe('')

      window.scrollY = 0 // sidan hoppade ändå medan rutan var öppen
      await user.click(screen.getByRole('button', { name: 'Stäng' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(document.documentElement.style.overflow).toBe('')
      expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'instant' })
    } finally {
      scrollTo.mockRestore()
    }
  })

  it('shows the next steps only when there are guests and something ticked', async () => {
    const { user } = await openWith30Guests()
    expect(screen.queryByRole('heading', { name: '2. När och var' })).not.toBeInTheDocument()
    expect(screen.getByText(/Fyll i antal gäster och välj vad du vill ha/)).toBeInTheDocument()
    await tick(user, 'Grillad lax')
    expect(await screen.findByRole('heading', { name: '2. När och var' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '3. Dina uppgifter' })).toBeInTheDocument()
  })

  it('goes on to the menu when the guest presses Enter after the number of guests, and does not send the form', async () => {
    const user = userEvent.setup()
    renderBuilder()
    const guests = await screen.findByLabelText('Antal gäster')
    await user.type(guests, '30{Enter}')

    await waitFor(() => expect(glide).toHaveBeenCalledOnce())
    expect(glide.mock.calls[0][0]).toBe(document.getElementById('cb-want'))
    expect(document.activeElement).not.toBe(guests) // tangentbordet på en telefon stängs
    expect(posts('/catering/requests')).toHaveLength(0)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says what is missing when Enter is pressed with too few guests, and does not roll the page', async () => {
    const user = userEvent.setup()
    renderBuilder()
    await user.type(await screen.findByLabelText('Antal gäster'), '5{Enter}')

    expect(await screen.findByText('Minst 15 gäster.')).toHaveAttribute('role', 'alert')
    expect(glide).not.toHaveBeenCalled()
  })

  it('has no text about minimum, discount and preparation time under the guests field, and no intro about the amounts', async () => {
    renderBuilder()
    await screen.findByLabelText('Antal gäster')
    expect(screen.queryByText(/förberedelsetiden beror på antalet gäster/)).not.toBeInTheDocument()
    expect(screen.queryByText(/rabatt från/)).not.toBeInTheDocument()
    expect(screen.queryByText(/behöver inget antal/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Restaurangen skickar sedan en offert som du kan be att få ändrad/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument() // en tom ruta är inget fel
    expect(screen.getByLabelText('Antal gäster')).not.toHaveAttribute('aria-invalid')
  })

  it('turns the guests field red with "Minst N gäster." as soon as the number is under the minimum, and clears it when it is enough', async () => {
    const user = userEvent.setup()
    renderBuilder()
    const guests = await screen.findByLabelText('Antal gäster')

    await user.type(guests, '14')
    const alert = await screen.findByText('Minst 15 gäster.')
    expect(alert).toHaveAttribute('role', 'alert')
    expect(guests).toHaveAttribute('aria-invalid', 'true')
    expect(guests).toHaveAccessibleDescription('Minst 15 gäster.')
    expect(posts('/catering/quote')).toHaveLength(0) // ingen kalkyl för ett antal som inte går att skicka

    await user.type(guests, '{Backspace}{Backspace}15')
    await waitFor(() => expect(screen.queryByText('Minst 15 gäster.')).not.toBeInTheDocument())
    expect(guests).not.toHaveAttribute('aria-invalid')
  })

  it('turns the guests field red with the maximum and a call to the restaurant when the number is over the maximum', async () => {
    const user = userEvent.setup()
    renderBuilder()
    const guests = await screen.findByLabelText('Antal gäster')

    await user.type(guests, '301')
    const alert = await screen.findByText(/^Max 300 gäster\. För fler gäster, vänligen ring restaurangen/)
    expect(alert).toHaveAttribute('role', 'alert')
    expect(guests).toHaveAttribute('aria-invalid', 'true')

    await user.type(guests, '{Backspace}')
    await waitFor(() => expect(screen.queryByText(/^Max 300 gäster/)).not.toBeInTheDocument())
    expect(guests).not.toHaveAttribute('aria-invalid')
  })

  it('does not roll on or ask for a quote for too many guests, even with a dish ticked', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Grillad lax')
    await waitFor(() => expect(posts('/catering/quote').length).toBeGreaterThan(0))
    const before = posts('/catering/quote').length
    glide.mockClear()

    const guests = screen.getByLabelText('Antal gäster')
    await user.clear(guests)
    await user.type(guests, '400')
    expect(await screen.findByText(/^Max 300 gäster/)).toBeInTheDocument()
    expect(await screen.findByText(/^Nästa steg: Max 300 gäster/)).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 600)) // längre än kalkylens paus
    expect(posts('/catering/quote')).toHaveLength(before)
    expect(screen.queryByRole('button', { name: 'Gå vidare till När och var' })).not.toBeInTheDocument()
  })

  it('rolls on by itself to the menu a moment after the number of guests, and not before', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderBuilder()
      await user.type(await screen.findByLabelText('Antal gäster'), '30')
      expect(glide).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1600)
      expect(glide).toHaveBeenCalledOnce()
      expect(glide.mock.calls[0][0]).toBe(document.getElementById('cb-want'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('has a button after the dishes that goes on to "När och var" at once, shown when there is something to go on with', async () => {
    const { user } = await openWith30Guests()
    expect(screen.queryByRole('button', { name: 'Gå vidare till När och var' })).not.toBeInTheDocument()
    await tick(user, 'Grillad lax')
    glide.mockClear()

    await user.click(await screen.findByRole('button', { name: 'Gå vidare till När och var' }))
    // Sidan kan också ha rullat av sig själv till menyn efter antalet gäster (en paus som går av under testet): det
    // som räknas är att knappen rullar till "När och var".
    const section = screen.getByRole('region', { name: 'När och var' })
    await waitFor(() => expect(glide.mock.calls.map(([el]) => el)).toContain(section))
  })

  it('has a send button that reads as unavailable until everything is filled in, but can still be reached and pressed', async () => {
    const user = userEvent.setup()
    renderBuilder()
    const send = await screen.findByRole('button', { name: 'Skicka förfrågan' })

    expect(send).toHaveAttribute('aria-disabled', 'true')
    expect(send).not.toBeDisabled() // en avstängd knapp tar inte emot ett klick och nås inte med tangentbordet
    expect(send).toHaveClass('is-incomplete')
    expect(screen.getByText('Nästa steg: Fyll i antal gäster.')).toBeInTheDocument()
    expect(send).toHaveAccessibleDescription('Nästa steg: Fyll i antal gäster.')

    await user.tab() // tangentbordet når knappen (fokus kommer först till antal gäster)
    send.focus()
    expect(send).toHaveFocus()
  })

  it('says right above the button what comes next, as the guest fills in the form', async () => {
    const { user } = await openWith30Guests()
    expect(await screen.findByText('Nästa steg: Välj minst en maträtt eller dryck.')).toBeInTheDocument()

    await tick(user, 'Grillad lax')
    expect(await screen.findByText('Nästa steg: Fyll i leveransadressen (gata, postnummer och ort).')).toBeInTheDocument()
    expect(screen.queryByText('Nästa steg: Välj minst en maträtt eller dryck.')).not.toBeInTheDocument()
  })

  it('takes the guest to the part that needs filling when the button is pressed too early: guests first', async () => {
    const user = userEvent.setup()
    renderBuilder()
    const guests = await screen.findByLabelText('Antal gäster')
    await user.click(await screen.findByRole('button', { name: 'Skicka förfrågan' }))

    expect(await screen.findByText('Fyll i antal gäster.')).toHaveAttribute('role', 'alert')
    await waitFor(() => expect(glide.mock.calls.map(([el]) => el)).toContain(document.querySelector('.cb-form .catering-step-title')))
    await waitFor(() => expect(guests).toHaveFocus())
    expect(posts('/catering/requests')).toHaveLength(0)
  })

  it('takes the guest to the menu when nothing is ticked, and to "När och var" when the address is missing', async () => {
    const { user } = await openWith30Guests()
    await user.click(await screen.findByRole('button', { name: 'Skicka förfrågan' }))

    expect(await screen.findByText('Välj minst en maträtt eller dryck.')).toBeInTheDocument()
    await waitFor(() => expect(glide.mock.calls.map(([el]) => el)).toContain(document.getElementById('cb-want')))
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('#cb-want input')))

    await tick(user, 'Grillad lax')
    glide.mockClear()
    await user.click(await screen.findByRole('button', { name: 'Skicka förfrågan' }))

    expect(await screen.findByText('Fyll i leveransadressen (gata, postnummer och ort).')).toBeInTheDocument()
    const section = screen.getByRole('region', { name: 'När och var' })
    await waitFor(() => expect(glide.mock.calls.map(([el]) => el)).toContain(section))
    await waitFor(() => expect(document.getElementById('catering-street')).toHaveFocus())
    expect(posts('/catering/requests')).toHaveLength(0)
  })

  it('takes the guest to the contact details, and finally to the consent box, one thing at a time', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Grillad lax')
    await user.type(await screen.findByLabelText('Gatuadress'), 'Storgatan 1')
    await user.type(screen.getByLabelText('Postnummer'), '58223')
    await user.type(screen.getByLabelText('Ort'), 'Linköping')
    await user.click(screen.getByRole('radio', { name: /Rengjord utrustning/ }))
    glide.mockClear()

    await user.click(screen.getByRole('button', { name: 'Skicka förfrågan' }))
    expect(await screen.findByText('Fyll i ditt namn.')).toBeInTheDocument()
    await waitFor(() => expect(glide.mock.calls.map(([el]) => el)).toContain(screen.getByRole('region', { name: 'Dina uppgifter' })))
    await waitFor(() => expect(document.getElementById('catering-name')).toHaveFocus())

    await user.type(document.getElementById('catering-name') as HTMLElement, 'Anna Svensson')
    await user.type(screen.getByLabelText('E-post'), 'anna@example.se')
    await user.type(screen.getByLabelText('Mobilnummer'), '0701234567')
    glide.mockClear()
    await user.click(screen.getByRole('button', { name: 'Skicka förfrågan' }))

    expect(await screen.findByText('Godkänn villkoren för att skicka förfrågan.')).toBeInTheDocument()
    const consent = document.getElementById('catering-accept') as HTMLElement
    await waitFor(() => expect(glide.mock.calls.map(([el, o]) => [el, o?.block])).toContainEqual([consent, 'nearest']))
    await waitFor(() => expect(consent).toHaveFocus())
  })

  it('explains in words a guest follows when the choice is too big for one request', async () => {
    const user = userEvent.setup()
    renderBuilder()
    await user.type(await screen.findByLabelText('Antal gäster'), '100')
    await tick(user, 'Burrata', 'Grillad lax', 'Kladdkaka', 'Äppelmust', 'Lättöl')

    // 5 x 100 = 500 portioner, tak 300
    const alert = await screen.findByText(/högst 300 portioner/, undefined, { timeout: 3000 })
    expect(alert).toHaveAttribute('role', 'alert')
    expect(alert.textContent).toContain('varje dryck räknas som en portion')
  })

  it('does not send anything and says what is missing when the form is incomplete', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Grillad lax')
    await user.click(await screen.findByRole('button', { name: 'Skicka förfrågan' }))

    expect(await screen.findByText('Fyll i leveransadressen (gata, postnummer och ort).')).toBeInTheDocument()
    expect(posts('/catering/requests')).toHaveLength(0)
  })

  it('has one short line about the contact details, with a link to the privacy policy, instead of the long notice', async () => {
    await openWith30Guests()
    expect(screen.getByText(/Vill du veta hur vi använder dina kontaktuppgifter/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Läs integritetspolicyn' })).toHaveAttribute('href', '/integritetspolicy')
    expect(screen.queryByText(/personuppgiftsansvarig/)).not.toBeInTheDocument()
  })

  it('keeps the consent boxes unticked and sends the request with the computed quantities and a note about them', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Burrata', 'Toast Skagen', 'Grillad lax', 'Äppelmust')

    const accept = await screen.findByRole('checkbox', { name: 'Jag godkänner att restaurangen kontaktar mig om förfrågan.' })
    expect(accept).not.toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Avhämtning' }))
    await user.click(screen.getByRole('radio', { name: /Rengjord utrustning/ }))
    await user.type(screen.getByLabelText('Namn'), 'Anna Svensson')
    await user.type(screen.getByLabelText('E-post'), 'anna@example.se')
    await user.type(screen.getByLabelText('Mobilnummer'), '0701234567')
    await user.type(screen.getByLabelText(/Önskemål/), 'Utan nötter, tack.')
    await user.click(accept)
    // Allt är ifyllt: knappen är inte längre avstängd och inget "nästa steg" visas.
    const send = screen.getByRole('button', { name: 'Skicka förfrågan' })
    expect(send).not.toHaveAttribute('aria-disabled')
    expect(send).not.toHaveClass('is-incomplete')
    expect(screen.queryByText(/^Nästa steg:/)).not.toBeInTheDocument()
    await user.click(send)

    expect(await screen.findByText('Gästens sida')).toBeInTheDocument()
    const [sent] = posts('/catering/requests')
    expect(sent).toMatchObject({
      guests: 30, fulfilment: 'pickup', equipmentReturn: 'cleaned', customerType: 'private', name: 'Anna Svensson',
      email: 'anna@example.se', phone: '+46701234567', acceptTerms: true, language: 'sv',
    })
    expect(Object.fromEntries(sent.dishes!.map((d) => [d.dishId, d.quantity]))).toEqual({ d1: 20, d2: 20, d3: 30, d5: 30 })
    expect(sent.notes).toBe(`Utan nötter, tack.\n\n${ESTIMATE_NOTE}`)
    expect(sent).not.toHaveProperty('marketingConsent')
    // gästens sida hittar länkens token efter skickandet
    expect(cateringApi.tokenFor('r1', '')).toBe('tok')
  })

  it('keeps the requestId for an identical resend and makes a new one after changed_retry or an edit', async () => {
    const { user } = await openWith30Guests()
    await tick(user, 'Burrata')
    await user.click(screen.getByRole('radio', { name: 'Avhämtning' }))
    await user.click(screen.getByRole('radio', { name: /Rengjord utrustning/ }))
    await user.type(screen.getByLabelText('Namn'), 'Anna Svensson')
    await user.type(screen.getByLabelText('E-post'), 'anna@example.se')
    await user.type(screen.getByLabelText('Mobilnummer'), '0701234567')
    await user.click(screen.getByRole('checkbox', { name: 'Jag godkänner att restaurangen kontaktar mig om förfrågan.' }))

    const server = fetchMock.getMockImplementation() as (url: string, init?: RequestInit) => Promise<Response>
    let answer = (): Response => { throw new TypeError('Failed to fetch') }
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      (String(url).endsWith('/catering/requests') ? answer() : server(url, init)))
    const ids = () => posts('/catering/requests').map((body) => body.requestId)
    const send = async () => {
      const before = ids().length
      await user.click(screen.getByRole('button', { name: 'Skicka förfrågan' }))
      await waitFor(() => expect(ids()).toHaveLength(before + 1))
      await waitFor(() => expect(screen.getByRole('button', { name: 'Skicka förfrågan' })).toBeEnabled())
    }

    await send()
    answer = () => json({ error: 'changed_retry' }, 409)
    await send()
    expect(await screen.findByText('Förfrågan ändrades sedan förra försöket. Tryck på Skicka förfrågan igen.')).toBeInTheDocument()
    answer = () => { throw new TypeError('Failed to fetch') }
    await send()
    await user.type(screen.getByLabelText('Namn'), ' B')
    await send()
    expect(ids()[0]).toMatch(/^[0-9a-f]{32}$/)
    expect(ids()[1]).toBe(ids()[0])
    expect(ids()[2]).not.toBe(ids()[1])
    expect(ids()[3]).not.toBe(ids()[2])
  })

  describe('address suggestions', () => {
    async function openAddress() {
      const { user } = await openWith30Guests()
      await tick(user, 'Grillad lax')
      const street = await screen.findByRole('combobox', { name: 'Gatuadress' })
      return { user, street }
    }
    const value = (name: string) => (screen.getByLabelText(name) as HTMLInputElement).value

    it('asks for nothing until three characters are typed, and then once after a pause, not once per letter', async () => {
      const { user, street } = await openAddress()
      await user.type(street, 'St')
      await new Promise((r) => setTimeout(r, 500))
      expect(photonCalls()).toHaveLength(0)

      await user.type(street, 'orgata')
      await screen.findByRole('option', { name: /Storgatan 10/ }, { timeout: 3000 })
      expect(photonCalls()).toHaveLength(1)
      expect(new URL(String(photonCalls()[0][0])).searchParams.get('q')).toBe('Storgata')
    })

    it('fills in street, number, postcode and city when a house address is picked with the keyboard, and does not send the form', async () => {
      const { user, street } = await openAddress()
      expect(street).toHaveAttribute('aria-expanded', 'false')
      await user.type(street, 'Storg')
      await screen.findByRole('option', { name: /Storgatan 10/ }, { timeout: 3000 })
      expect(street).toHaveAttribute('aria-expanded', 'true')

      await user.keyboard('{ArrowDown}')
      const first = screen.getByRole('option', { name: /Storgatan 10/ })
      expect(first).toHaveAttribute('aria-selected', 'true')
      expect(street).toHaveAttribute('aria-activedescendant', first.id)
      await user.keyboard('{Enter}')

      expect(value('Gatuadress')).toBe('Storgatan 10')
      expect(value('Postnummer')).toBe('582 23')
      expect(value('Ort')).toBe('Linköping')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(street).toHaveFocus()
      expect(posts('/catering/requests')).toHaveLength(0)
      // adressen som fylldes i söks inte på nytt
      await new Promise((r) => setTimeout(r, 500))
      expect(photonCalls()).toHaveLength(1)
    })

    it('fills in the street and the city only when a street without number is picked, and leaves the postcode: the guest adds the number', async () => {
      const { user, street } = await openAddress()
      await user.type(screen.getByLabelText('Postnummer'), '12345')
      await user.type(street, 'Drott')
      await user.click(await screen.findByRole('option', { name: /Drottninggatan/ }, { timeout: 3000 }))

      expect(value('Gatuadress')).toBe('Drottninggatan ')
      expect(value('Ort')).toBe('Stockholm')
      expect(value('Postnummer')).toBe('12345')
      expect(street).toHaveFocus()
    })

    it('shows the postcode and city on the second line of each suggestion, as names that are never translated', async () => {
      const { user, street } = await openAddress()
      await user.type(street, 'Stor')
      const list = await screen.findByRole('listbox', { name: 'Adressförslag' }, { timeout: 3000 })
      expect(list).toHaveAttribute('translate', 'no')
      expect(within(list).getByRole('option', { name: /Storgatan 10/ })).toHaveTextContent('Storgatan 10582 23 Linköping')
      expect(within(list).getByRole('option', { name: /Drottninggatan/ })).toHaveTextContent('DrottninggatanStockholm')
    })

    it('closes the list with Escape and leaves what was typed as it was', async () => {
      const { user, street } = await openAddress()
      await user.type(street, 'Stor')
      await screen.findByRole('option', { name: /Storgatan 10/ }, { timeout: 3000 })
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(value('Gatuadress')).toBe('Stor')
      expect(value('Postnummer')).toBe('')
    })

    it('works as before when the service cannot be reached: no list, no error, and the address can be typed by hand', async () => {
      photon = () => json({}, 500)
      const { user, street } = await openAddress()
      await user.type(street, 'Storgatan 1')
      await waitFor(() => expect(photonCalls().length).toBeGreaterThan(0), { timeout: 3000 })
      expect(screen.queryByRole('option')).not.toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      await user.type(screen.getByLabelText('Postnummer'), '582 23')
      await user.type(screen.getByLabelText('Ort'), 'Linköping')
      expect(value('Gatuadress')).toBe('Storgatan 1')
      expect(value('Ort')).toBe('Linköping')

      photon = () => Promise.reject(new TypeError('Failed to fetch')) // blockerad av nätet eller CSP:n
      await user.type(street, '0')
      await new Promise((r) => setTimeout(r, 600))
      expect(screen.queryByRole('option')).not.toBeInTheDocument()
    })

    it('tells where the suggestions come from, and there are none when the order is picked up', async () => {
      const { user } = await openAddress()
      expect(screen.getByText(/Adressförslagen kommer från OpenStreetMap \(via Photon\)/)).toBeInTheDocument()
      await user.click(screen.getByRole('radio', { name: 'Avhämtning' }))
      expect(screen.queryByRole('combobox', { name: 'Gatuadress' })).not.toBeInTheDocument()
      expect(screen.queryByText(/Adressförslagen/)).not.toBeInTheDocument()
    })
  })
})
