import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SiteProvider, configureSiteKit } from '@bookingsystemadvancedorg/site-kit'
import { json, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import App from './App'
import { forgetEventsAnswers } from './anar/hooks/useHasEvents'
import { forgetMenuPages } from './anar/hooks/useMenuPages'

// Ett evenemang som kitets lista (GET /public/locations/<plats>/events) kan svara med.
const EVENT = { eventId: 'e1', title: 'Persisk kväll', nextOccurrence: '2026-12-20T18:00:00Z', fromPriceSek: 250, soldOut: false }
const isEventsList = (url: string) => /\/public\/locations\/[^/]+\/events$/.test(url)
const isMenu = (url: string) => /\/locations\/[^/]+\/menu$/.test(url)
// En meny med en lunchrätt och en drink: Lunch buffe och Drinkmeny har något att visa, så deras länkar finns (useMenuPages.js).
const MENU = {
  items: [
    { menuItemId: 'l1', name: 'Dagens fisk', description: 'Torsk.', price: 135, category: 'lunch', imageKey: null },
    { menuItemId: 'd1', name: 'Mojito', description: 'Mynta.', price: 125, category: 'drinks', imageKey: null },
  ],
  categories: [
    { categoryId: 'lunch', name: 'Dagens lunch Buffe' },
    { categoryId: 'drinks', name: 'Cocktails' },
  ],
}
/** Platsens inställningar, och listan över evenemang besvarad med `events`; menyn `MENU`, allt annat som tomma listor. */
const stubEvents = (config: ReturnType<typeof siteConfig>, events: Response) =>
  vi.fn(async (url: string) =>
    url.includes('/site-config') ? json(config) : isEventsList(url) ? events.clone() : isMenu(url) ? json(MENU) : json({ items: [] }),
  )
const eventCalls = (fetchMock: ReturnType<typeof vi.fn>) => fetchMock.mock.calls.filter(([url]) => isEventsList(String(url)))

// Sidor som hämtas i efterhand och många tangenttryck per test: standardgränsen på 5 s räcker ensam men inte i en parallell körning.
vi.setConfig({ testTimeout: 20_000 })

function renderSite(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SiteProvider>
        <App />
      </SiteProvider>
    </MemoryRouter>,
  )
}

// jsdom har ingen layout, så headern står i läget med menyknappen (headerFit.ts): länkarna i raden är
// dolda (aria-hidden, inert) och nås genom panelen, som på en telefon. Header.test.tsx provar båda lägena.
async function clickMenuLink(name: string) {
  await userEvent.click(screen.getByRole('button', { name: 'Öppna meny' }))
  await userEvent.click(within(document.getElementById('mobile-drawer') as HTMLElement).getByRole('link', { name }))
}

afterEach(() => {
  forgetEventsAnswers()
  forgetMenuPages()
  configureSiteKit({ apiBaseUrl: 'https://api.test', menuImageBaseUrl: undefined })
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  sessionStorage.clear()
})

describe('App on SiteProvider', () => {
  it("renders Anar's shell on the restaurant from /site-config - nav, booking button and legal links", async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(siteConfig())
      return json({ items: [] })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderSite()

    expect((await screen.findAllByRole('link', { name: 'Meny' })).length).toBeGreaterThan(0)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/site-config?slug=testkrogen')
    expect(screen.getByRole('link', { name: 'Beställ mat' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Integritetspolicy' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cookies' })).toBeInTheDocument()
  })

  it('has one Beställ mat button instead of two, and on the order pages a choice between Avhämtning and Leverans', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { reservations: true, ordering: true } })
    cfg.locations[0] = { ...cfg.locations[0], ordering: { pickup: true, prepMinutes: 20 } }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(cfg) : json({ items: [] }))))
    const bar = () => within(screen.getByRole('region', { name: 'Beställ och boka' })).getAllByRole('link')

    for (const [path, expected] of [
      ['/', ['Beställ mat']],
      ['/meny', ['Boka bord', 'Beställ mat']],
      ['/bestall', ['Boka bord', 'Avhämtning', 'Leverans']],
      ['/bestall-hem', ['Boka bord', 'Avhämtning', 'Leverans']],
    ] as const) {
      const view = renderSite(path)
      await screen.findByRole('region', { name: 'Beställ och boka' })
      expect(bar().map((l) => l.textContent), path).toEqual(expected)
      view.unmount()
    }

    // Beställ mat går till avhämtningen, och på beställningssidorna är den sida man står på vald
    const menu = renderSite('/meny')
    await screen.findByRole('region', { name: 'Beställ och boka' })
    expect(bar().find((l) => l.textContent === 'Beställ mat')).toHaveAttribute('href', '/bestall')
    menu.unmount()
    for (const [path, current] of [['/bestall', 'Avhämtning'], ['/bestall-hem', 'Leverans']] as const) {
      const view = renderSite(path)
      await screen.findByRole('region', { name: 'Beställ och boka' })
      const choice = within(screen.getByRole('group', { name: 'Hur vill du beställa?' })).getAllByRole('link')
      expect(choice.find((l) => l.getAttribute('aria-current') === 'page')?.textContent, path).toBe(current)
      expect(choice.map((l) => l.getAttribute('href'))).toEqual(['/bestall', '/bestall-hem'])
      view.unmount()
    }
  })

  it('has a button system: booking is the primary (gold) button and Beställ mat the secondary (outline) one, and the order pages swap them', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { reservations: true, ordering: true } })
    cfg.locations[0] = { ...cfg.locations[0], ordering: { pickup: true, prepMinutes: 20 } }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(cfg) : json({ items: [] }))))
    const link = (name: string) => within(screen.getByRole('region', { name: 'Beställ och boka' })).getByRole('link', { name })

    // startsidan är bokningen: bara Beställ mat, sekundär
    let view = renderSite('/')
    await screen.findByRole('region', { name: 'Beställ och boka' })
    expect(link('Beställ mat')).toHaveClass('order-bar-cta--secondary')
    expect(screen.getByRole('region', { name: 'Beställ och boka' })).not.toHaveClass('order-bar--sub')
    view.unmount()

    // en undersida: Boka bord är primär (inte sekundär), Beställ mat sekundär; raden är den kompakta
    view = renderSite('/meny')
    await screen.findByRole('region', { name: 'Beställ och boka' })
    expect(link('Boka bord')).not.toHaveClass('order-bar-cta--secondary')
    expect(link('Beställ mat')).toHaveClass('order-bar-cta--secondary')
    expect(screen.getByRole('region', { name: 'Beställ och boka' })).toHaveClass('order-bar--sub')
    view.unmount()

    // beställningssidorna: beställningen är det man gör, så Boka bord blir sekundär
    renderSite('/bestall')
    await screen.findByRole('region', { name: 'Beställ och boka' })
    expect(link('Boka bord')).toHaveClass('order-bar-cta--secondary')
    expect(screen.getByRole('region', { name: 'Beställ och boka' })).toHaveClass('order-bar--order-page')
  })

  it('shows the 404 page, not the start page, for an address that does not exist, and has the skip link first in the page', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : json({ items: [] }))))

    renderSite('/finns-inte-alls')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sidan finns inte' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Till startsidan' })).toHaveAttribute('href', '/')
    // den första länken i sidan är "Hoppa till innehållet", före headerns länkar
    const first = document.querySelector('a, button') as HTMLElement
    expect(first).toHaveTextContent('Hoppa till innehållet')
    expect(document.title).toBe('Sidan finns inte - ANAR Restaurang & Bar')
  })

  it('goes straight to Beställ hem when the plan has no pickup, and then there is nothing to choose between', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig({ features: { reservations: true, ordering: false } })) : json({ items: [] }))))
    const bar = () => within(screen.getByRole('region', { name: 'Beställ och boka' })).getAllByRole('link')

    const menu = renderSite('/meny')
    await screen.findByRole('region', { name: 'Beställ och boka' })
    expect(bar().find((l) => l.textContent === 'Beställ mat')).toHaveAttribute('href', '/bestall-hem')
    menu.unmount()

    renderSite('/bestall-hem')
    await screen.findByRole('region', { name: 'Beställ och boka' })
    expect(bar().map((l) => l.textContent)).toEqual(['Boka bord'])
    expect(screen.queryByRole('group', { name: 'Hur vill du beställa?' })).not.toBeInTheDocument()
  })

  it('has Boka bord and Beställ mat first in the menu, on every page, with the same conditions as the order bar', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { reservations: true, ordering: true } })
    cfg.locations[0] = { ...cfg.locations[0], ordering: { pickup: true, prepMinutes: 20 } }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(cfg) : json({ items: [] }))))
    const actions = () => {
      const drawer = document.getElementById('mobile-drawer') as HTMLElement
      const list = drawer.querySelector('.mobile-drawer-list--actions') as HTMLElement
      return within(list).getAllByRole('link', { hidden: true }).map((l) => [l.textContent, l.getAttribute('href')])
    }

    // också på sidor där knappen i beställningsraden är gömd eller bytt mot valet: menyn visar båda
    for (const path of ['/', '/meny', '/bestall', '/bestall-hem']) {
      const view = renderSite(path)
      await screen.findByRole('region', { name: 'Beställ och boka' })
      expect(actions(), path).toEqual([['Boka bord', '/'], ['Beställ mat', '/bestall']])
      // de ligger före sidlänkarna
      const links = within(document.getElementById('mobile-drawer') as HTMLElement).getAllByRole('link', { hidden: true }).map((l) => l.textContent)
      expect(links.slice(0, 3), path).toEqual(['Boka bord', 'Beställ mat', 'Meny'])
      view.unmount()
    }
  })

  it('leaves Boka bord out of the menu when the plan has no booking, and sends Beställ mat to Beställ hem when there is no pickup', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig({ features: { reservations: false, ordering: false } })) : json({ items: [] }))))

    renderSite('/meny')
    await screen.findAllByRole('link', { name: 'Meny' })
    const list = (document.getElementById('mobile-drawer') as HTMLElement).querySelector('.mobile-drawer-list--actions') as HTMLElement
    expect(within(list).getAllByRole('link', { hidden: true }).map((l) => [l.textContent, l.getAttribute('href')])).toEqual([['Beställ mat', '/bestall-hem']])
  })

  it('hides booking when the plan has no reservations', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      url.includes('/site-config')
        ? json(siteConfig({ features: { reservations: false } }))
        : json({ items: [] })))

    renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    expect(screen.queryByRole('link', { name: 'Boka bord' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Bokningsvillkor' })).not.toBeInTheDocument()
  })

  it('shows Presentkort with the feature in the plan, and Evenemang only when there is something on', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', stubEvents(siteConfig({ features: { giftCards: true, events: true } }), json({ events: [EVENT] })))

    renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    const header = screen.getByRole('banner', { hidden: true })
    const drawer = document.getElementById('mobile-drawer') as HTMLElement
    expect(within(header).getByRole('link', { name: 'Presentkort', hidden: true })).toBeInTheDocument()
    for (const name of ['Presentkort', 'Evenemang']) {
      expect(await within(header).findByRole('link', { name, hidden: true })).toBeInTheDocument()
      expect(within(drawer).getByRole('link', { name, hidden: true })).toBeInTheDocument()
    }
    expect(within(header).getByRole('link', { name: 'Evenemang', hidden: true })).toHaveAttribute('href', '/evenemang')
  })

  it('has no Evenemang link when there are no events: not while the answer is on its way, not for an empty list, not for 404 or an error, and the rest of the nav stays', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { giftCards: true, events: true } })
    const answers: [string, Response][] = [
      ['empty list', json({ events: [] })],
      ['404, the location has no events feature', json({ error: 'not found' }, 404)],
      ['server error', json({ error: 'boom' }, 500)],
      ['unexpected answer', json({ items: [] })],
    ]
    for (const [label, answer] of answers) {
      const fetchMock = stubEvents(cfg, answer)
      vi.stubGlobal('fetch', fetchMock)
      const view = renderSite()
      await screen.findAllByRole('link', { name: 'Meny' })
      const header = screen.getByRole('banner', { hidden: true })
      const drawer = document.getElementById('mobile-drawer') as HTMLElement
      // frågan ställs, och svaret får tid att komma in
      await waitFor(() => expect(eventCalls(fetchMock)).toHaveLength(1), { timeout: 3000 })
      await new Promise((r) => setTimeout(r, 100))
      expect(within(header).queryByRole('link', { name: 'Evenemang', hidden: true }), label).not.toBeInTheDocument()
      expect(within(drawer).queryByRole('link', { name: 'Evenemang', hidden: true }), label).not.toBeInTheDocument()
      for (const name of ['Meny', 'Lunch buffe', 'Catering', 'Presentkort', 'Parkering']) {
        expect(await within(header).findByRole('link', { name, hidden: true }), label).toBeInTheDocument()
      }
      view.unmount()
      forgetEventsAnswers()
    }
  })

  it('does not ask about events when the plan has no events, and asks once per visit when it has', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const off = stubEvents(siteConfig({ features: { giftCards: true } }), json({ events: [EVENT] }))
    vi.stubGlobal('fetch', off)
    const first = renderSite()
    await screen.findAllByRole('link', { name: 'Meny' })
    await new Promise((r) => setTimeout(r, 100))
    expect(eventCalls(off)).toHaveLength(0)
    expect(within(screen.getByRole('banner', { hidden: true })).queryByRole('link', { name: 'Evenemang', hidden: true })).not.toBeInTheDocument()
    first.unmount()

    const on = stubEvents(siteConfig({ features: { events: true } }), json({ events: [EVENT] }))
    vi.stubGlobal('fetch', on)
    const second = renderSite()
    await screen.findAllByRole('link', { name: 'Meny' })
    expect(await within(screen.getByRole('banner', { hidden: true })).findByRole('link', { name: 'Evenemang', hidden: true })).toBeInTheDocument()
    second.unmount()
    // en ny header i samma besök frågar inte igen
    renderSite('/meny')
    await screen.findAllByRole('link', { name: 'Meny' })
    // Meny-sidan har egna rubrikband: headern hämtas på sin klass
    const siteHeader = document.querySelector('header.site-header') as HTMLElement
    expect(await within(siteHeader).findByRole('link', { name: 'Evenemang', hidden: true })).toBeInTheDocument()
    expect(eventCalls(on)).toHaveLength(1)
  })

  it('routes /ko whenever the plan has the queue: the SMS link works without sign-ups from the site', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', stubEvents(siteConfig({ features: { waitlist: true } }), json({ events: [] })))

    renderSite('/ko')

    expect(await screen.findByRole('heading', { name: 'Kö' }, { timeout: 5000 })).toBeInTheDocument()
  })

  it('has no Kö, no Drinkmeny, no Vår historia, no Kontakt and no "Mer" in the header nav, even when the plan has the queue on', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { giftCards: true, events: true, waitlist: true } })
    cfg.locations[0] = { ...cfg.locations[0], waitlist: { publicJoin: true } } as (typeof cfg.locations)[0]
    vi.stubGlobal('fetch', stubEvents(cfg, json({ events: [EVENT] })))

    renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    const header = screen.getByRole('banner', { hidden: true })
    const drawer = document.getElementById('mobile-drawer') as HTMLElement
    await within(header).findByRole('link', { name: 'Evenemang', hidden: true })
    // Drinkmeny finns under Meny, Vår historia och Kontakt i sidfoten (ägaren 2026-11-30 och 2026-12-15): inte i raden, inte i panelen
    for (const name of ['Kö', 'Drinkmeny', 'Vår historia', 'Kontakt']) {
      expect(within(header).queryByRole('link', { name, hidden: true })).not.toBeInTheDocument()
      expect(within(drawer).queryByRole('link', { name, hidden: true })).not.toBeInTheDocument()
    }
    expect(within(header).queryByRole('button', { name: 'Mer', hidden: true })).not.toBeInTheDocument()
    // det som är kvar finns i både raden och panelen
    for (const name of ['Meny', 'Lunch buffe', 'Catering', 'Presentkort', 'Evenemang', 'Parkering']) {
      expect(await within(header).findByRole('link', { name, hidden: true })).toBeInTheDocument()
      expect(within(drawer).getByRole('link', { name, hidden: true })).toBeInTheDocument()
    }
  })

  it('has no link to a menu page that is empty in Booqy: Lunch buffe in the header and the phone menu, Drinkmeny in the phone footer', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    // Lunchkategorin finns i Booqy men har inga rätter, och det finns inga drinkar alls (Varmrätter har en rätt)
    const empty = {
      items: [{ menuItemId: 'm1', name: 'Grillad lax', description: '', price: 245, category: 'mains', imageKey: null }],
      categories: [
        { categoryId: 'lunch', name: 'Dagens lunch Buffe' },
        { categoryId: 'mains', name: 'Varmrätter' },
        { categoryId: 'starters', name: 'Förrätter' },
      ],
    }
    const fetchMock = vi.fn(async (url: string) =>
      url.includes('/site-config') ? json(siteConfig()) : isMenu(url) ? json(empty) : json({ items: [] }),
    )
    vi.stubGlobal('fetch', fetchMock)

    // Kontakt hämtar ingen meny själv (startsidan gör det för Veckans erbjudande), så frågan räknas bara från headern och sidfoten
    renderSite('/kontakt')

    await screen.findAllByRole('link', { name: 'Meny' })
    // Kontakt har ett eget sidhuvud, så sajtens header hämtas på sin klass
    const header = document.querySelector('header.site-header') as HTMLElement
    const drawer = document.getElementById('mobile-drawer') as HTMLElement
    const footerNav = within(screen.getByRole('contentinfo')).getByRole('navigation', { name: 'Snabblänkar och öppettider' })
    // frågan ställs en gång (headern och sidfoten delar den), och svaret får tid att komma in
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => isMenu(String(u)))).toHaveLength(1), { timeout: 3000 })
    await new Promise((r) => setTimeout(r, 100))
    for (const name of ['Lunch buffe']) {
      expect(within(header).queryByRole('link', { name, hidden: true })).not.toBeInTheDocument()
      expect(within(drawer).queryByRole('link', { name, hidden: true })).not.toBeInTheDocument()
    }
    expect(within(footerNav).queryByRole('link', { name: 'Drinkmeny' })).not.toBeInTheDocument()
    // det som har något att visa, och det som inte hör till menyerna, är kvar
    for (const name of ['Meny', 'Catering', 'Parkering']) {
      expect(within(header).getByRole('link', { name, hidden: true })).toBeInTheDocument()
      expect(within(drawer).getByRole('link', { name, hidden: true })).toBeInTheDocument()
    }
    expect(within(footerNav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Meny', 'Vår historia', 'Parkering', 'Kontakt'])
  })

  it('keeps the page of an empty menu on its address, and shows its links when the menu cannot be fetched (nothing is known)', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    // 404: platsen har ingen meny, ett riktigt svar. Fel: går inte att veta, länkarna visas som förut.
    for (const [status, shown] of [[404, false], [500, true]] as const) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) =>
          url.includes('/site-config') ? json(siteConfig()) : isMenu(url) ? json({ error: 'x' }, status) : json({ items: [] }),
        ),
      )
      const view = renderSite()
      await screen.findAllByRole('link', { name: 'Meny' })
      const header = screen.getByRole('banner', { hidden: true })
      await new Promise((r) => setTimeout(r, 150))
      const link = within(header).queryByRole('link', { name: 'Lunch buffe', hidden: true })
      expect(Boolean(link), `status ${status}`).toBe(shown)
      view.unmount()
      forgetMenuPages()
    }

    // sidan själv är kvar för direktlänkar och säger att menyn läggs upp (bakgrunden frågar om reducerad rörelse; jsdom har ingen matchMedia)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : isMenu(url) ? json({ items: [], categories: [{ categoryId: 'lunch', name: 'Dagens lunch Buffe' }] }) : json({ items: [] }))),
    )
    renderSite('/dagens-lunch')
    expect(await screen.findByRole('heading', { level: 1, name: 'Lunch buffe' })).toBeInTheDocument()
    expect(await screen.findByText('Menyn läggs upp inom kort.')).toBeInTheDocument()
  })

  it('has a Catering link in the header that opens "Under utveckling" while the location has not switched catering on, header kept', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig({ features: { catering: true } })) : json({ items: [] }))))

    renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    const link = within(screen.getByRole('banner')).getByRole('link', { name: 'Catering', hidden: true })
    expect(link).toHaveAttribute('href', '/catering')

    await clickMenuLink('Catering')

    expect(await screen.findByRole('heading', { level: 1, name: 'Catering' })).toBeInTheDocument()
    expect(screen.getByText('Under utveckling')).toBeInTheDocument()
    // Headern och menyn finns kvar på sidan.
    expect(screen.getAllByRole('link', { name: 'Meny' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Catering', hidden: true }).length).toBeGreaterThan(0)
  })

  it("opens Anar's catering form (tick what you want) from the same button once the location has catering switched on", async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { catering: true } })
    cfg.locations[0] = { ...cfg.locations[0], catering: true }
    const settings = {
      enabled: true, minPortions: 10, maxPortions: 300, advanceDays: 5, pickup: true, delivery: true, deliveryArea: 'Linköping',
      maxDistanceKm: 25, priceWithinLimit: 395, priceBeyondLimit: 395, allowOutsideArea: false, terms: '', offerValidDays: 7, paymentTermsDays: 30,
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(cfg)
      if (url.includes('/catering/settings')) return json(settings)
      if (url.includes('/catering/menu')) return json({ dishes: [{ dishId: 'd1', name: 'Grillad lax', pricePerPortion: 245 }], packages: [] })
      if (url.includes('/catering/discount-tiers')) return json({ tiers: [] })
      if (url.endsWith('/menu')) {
        return json({ items: [{ menuItemId: 'm1', name: 'Grillad lax', description: '', price: 245, category: 'mains', imageKey: null }], categories: [{ categoryId: 'mains', name: 'Varmrätter' }] })
      }
      return json({ items: [] })
    }))

    renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    await clickMenuLink('Catering')

    // Cateringsidan hämtas i efterhand: när hela sviten körs parallellt räcker inte standardsekunden.
    expect(await screen.findByRole('heading', { level: 1, name: 'Räkna på catering' }, { timeout: 10_000 })).toBeInTheDocument()
    // Först vilka delar av menyn gästen vill ha, sedan rätterna att kryssa i (inte ett antal att skriva: mängden räknas ut åt gästen).
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Varmrätter' }))
    expect(await screen.findByRole('checkbox', { name: 'Grillad lax' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Portioner Grillad lax')).not.toBeInTheDocument()
    expect(screen.queryByText('Under utveckling')).not.toBeInTheDocument()
    // Headern finns kvar även här.
    expect(screen.getAllByRole('link', { name: 'Meny' }).length).toBeGreaterThan(0)
  })

  it('slides the header away while the phone menu is open, hides the sticky rows, and gives the menu its own close button', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : json({ items: [] }))))
    const user = userEvent.setup()
    renderSite()
    const html = document.documentElement
    const header = () => document.querySelector('header.site-header') as HTMLElement
    const drawerClose = () => within(document.getElementById('mobile-drawer') as HTMLElement).getByRole('button', { name: 'Stäng meny' })

    const burger = await screen.findByRole('button', { name: 'Öppna meny' })
    expect(html).not.toHaveClass('nav-open')
    expect(header()).not.toHaveClass('site-header--menu-open')

    await user.click(burger)
    expect(html).toHaveClass('nav-open')
    expect(header()).toHaveClass('site-header--menu-open')
    expect(header()).toHaveAttribute('inert')
    expect(drawerClose()).toHaveFocus() // fokus flyttas till menyns egen knapp

    await user.click(drawerClose())
    expect(html).not.toHaveClass('nav-open')
    expect(header()).not.toHaveClass('site-header--menu-open')
    expect(header()).not.toHaveAttribute('inert')
    expect(screen.getByRole('button', { name: 'Öppna meny' })).toHaveFocus() // och tillbaka när den stängs

    await user.click(screen.getByRole('button', { name: 'Öppna meny' }))
    expect(header()).toHaveClass('site-header--menu-open')
    await user.keyboard('{Escape}')
    expect(header()).not.toHaveClass('site-header--menu-open')
    expect(html).not.toHaveClass('nav-open')
  })

  it('has Vår historia and Kontakt in the footer, not in the header or the phone menu, and says who designed the site', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : json({ items: [] }))))

    renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Parkering', hidden: true })).toBeInTheDocument()
    expect(within(header).queryByRole('link', { name: 'Vår historia', hidden: true })).not.toBeInTheDocument()
    expect(within(header).queryByRole('link', { name: 'Kontakt', hidden: true })).not.toBeInTheDocument()
    const drawer = [...document.querySelectorAll('#mobile-drawer a')].map((a) => a.textContent)
    expect(drawer).toContain('Parkering')
    expect(drawer).not.toContain('Vår historia')
    expect(drawer).not.toContain('Kontakt')

    const footer = screen.getByRole('contentinfo')
    // Sidfoten har länkarna två gånger: på mobil i blocket överst (öppettider och länkar), på dator i raden längst ned.
    for (const [name, href] of [['Vår historia', '/historia'], ['Kontakt', '/kontakt']]) {
      const links = within(footer).getAllByRole('link', { name })
      expect(links.length).toBeGreaterThan(0)
      for (const link of links) expect(link).toHaveAttribute('href', href)
    }
    expect(within(footer).getByText(/Designat av/)).toHaveTextContent('Designat av IT Hjälparna Nordic AB')
    expect(within(footer).getByRole('link', { name: 'www.ithjalparna.se' })).toHaveAttribute('href', 'https://www.ithjalparna.se')
    expect(footer).not.toHaveTextContent('fullt utvecklad')
  })

  it('has the opening hours and then the page links inside the black footer, for phones', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : isMenu(url) ? json(MENU) : json({ items: [] }))))

    renderSite('/meny')

    await screen.findAllByRole('link', { name: 'Meny' })
    const footer = screen.getByRole('contentinfo')
    const nav = within(footer).getByRole('navigation', { name: 'Snabblänkar och öppettider' })
    // Drinkmeny har en länk när menyn har en drink (useMenuPages.js): den kommer när menyn är hämtad
    await within(nav).findByRole('link', { name: 'Drinkmeny' })
    // Först öppettiderna, sedan länkarna under dem. Utan avvikande dagar finns en enda lista: den står direkt, inget dragspel att öppna.
    expect([...nav.children].map((c) => c.className)).toEqual(['mobile-pre-footer-hours', 'mobile-pre-footer-links'])
    expect(within(nav).queryByRole('button', { name: 'ANAR Restaurang & Bar' })).not.toBeInTheDocument()
    expect(within(nav).getByRole('group', { name: 'ANAR Restaurang & Bar' })).toHaveTextContent('lördag')
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Meny', 'Drinkmeny', 'Vår historia', 'Parkering', 'Kontakt'])
  })

  it('opens Integritetspolicy, Cookies and Bokningsvillkor as pop-ups over the page, and keeps them as pages for direct links', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const cfg = siteConfig({ features: { reservations: true } })
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(cfg) : json({ items: [] }))))
    const user = userEvent.setup()
    const view = renderSite('/')
    const legal = within(await screen.findByRole('navigation', { name: 'Juridiskt' }))

    // Länken öppnar kitets sida i en ruta ovanpå, inte som en hel sida (ingen kitsida i flödet).
    await user.click(legal.getByRole('link', { name: 'Integritetspolicy' }))
    const privacy = await screen.findByRole('dialog', { name: 'Integritetspolicy' })
    expect(await within(privacy).findByRole('heading', { name: 'Personuppgiftsansvarig' })).toBeInTheDocument()
    expect(document.querySelector('main.kit-page')).toBeNull()
    await user.click(within(privacy).getByRole('button', { name: 'Stäng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(legal.getByRole('link', { name: 'Cookies' }))
    expect(await screen.findByRole('dialog', { name: 'Cookies' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stäng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(legal.getByRole('link', { name: 'Bokningsvillkor' }))
    expect(await screen.findByRole('dialog', { name: 'Bokningsvillkor' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stäng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // Ctrl-klick (ny flik) lämnas åt webbläsaren: ingen ruta.
    fireEvent.click(legal.getByRole('link', { name: 'Integritetspolicy' }), { ctrlKey: true })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    view.unmount()

    // Adressen är kvar som en hel sida för direktlänkar och mejl.
    renderSite('/integritetspolicy')
    expect(await screen.findByRole('heading', { level: 1, name: 'Integritetspolicy' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('puts "Drivs av Booqy" last in the panel with the booking flow, not in the footer', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/site-config') ? json(siteConfig()) : json({ items: [] }))))

    const { container } = renderSite()

    await screen.findAllByRole('link', { name: 'Meny' })
    const panel = container.querySelector('.kit-panel') as HTMLElement
    expect(panel.lastElementChild).toHaveTextContent('Drivs av')
    expect(within(panel).getByTitle('Booqy')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).not.toHaveTextContent('Drivs av')
    // Märket är en länk till booqy.se i en ny flik (gästen kan ha en bokning på gång i panelen), utan referrer och opener.
    const link = within(panel).getByRole('link', { name: 'Booqy' })
    expect(link).toHaveAttribute('href', 'https://booqy.se')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveAttribute('translate', 'no')
  })

  it("shows the dishes' photos from Booqy on the menu, and nothing for a dish without one", async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    configureSiteKit({ apiBaseUrl: 'https://api.test', menuImageBaseUrl: 'https://cdn.test' })
    const menu = {
      items: [
        { menuItemId: 'a', name: 'Burrata', description: 'Färsk ost.', price: 135, category: 'starters', imageKey: 'menu-images/burrata.jpg', imageFocus: { x: 30, y: 70 } },
        { menuItemId: 'b', name: 'Toast Skagen', description: 'Räkor.', price: 145, category: 'starters', imageKey: null },
      ],
      categories: [{ categoryId: 'starters', name: 'Förrätter' }],
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(siteConfig())
      if (url.includes('/menu')) return json(menu)
      return json({ items: [] })
    }))

    const { container } = renderSite('/meny')

    expect(await screen.findByText(/Toast Skagen/)).toBeInTheDocument()
    const photos = container.querySelectorAll<HTMLImageElement>('img.dish-photo')
    expect(photos).toHaveLength(1)
    expect(photos[0]).toHaveAttribute('src', 'https://cdn.test/menu-images/burrata.jpg')
    expect(photos[0].style.getPropertyValue('--dish-photo-position')).toBe('30% 70%')
  })

  it.each([
    ['/meny', 'Läsk', 'Kall och söt.', '25 kr'], // tillval utan pris ändrar inget: inget "från"
    ['/drinkmeny', 'Husets röda', 'Fylligt.', 'från 89 kr'],
    ['/dagens-lunch', 'Dagens fisk', 'Torsk.', 'från 135 kr'],
    ['/kolgrill', 'Kebabspett', 'Lamm.', 'från 195 kr'],
  ])('shows no options (tillval) on %s: name, description and the lowest price, but no list of sorts and no list of sizes', async (path, dish, description, price) => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const sorts = { name: 'Sort', required: true, maxChoices: 1, choices: [{ name: 'Fanta', price: 0 }, { name: 'Cola', price: 0 }] }
    const sizes = (extra: number) => ({ name: 'Storlek', required: true, maxChoices: 1, choices: [{ name: 'Liten', price: 0 }, { name: 'Stor', price: extra }] })
    const menu = {
      items: [
        // tillval utan pris: förut en rubrik med punktlista, utan beskrivningen
        { menuItemId: 'a', name: 'Läsk', description: 'Kall och söt.', price: 25, category: 'soft', imageKey: null, options: [sorts] },
        // tillval med pris: förut "89 / 359 kr"
        { menuItemId: 'b', name: 'Husets röda', description: 'Fylligt.', price: 89, category: 'wine', imageKey: null, options: [sizes(270)] },
        { menuItemId: 'c', name: 'Dagens fisk', description: 'Torsk.', price: 135, category: 'lunch', imageKey: null, options: [sizes(20)] },
        { menuItemId: 'd', name: 'Kebabspett', description: 'Lamm.', price: 195, category: 'grill', imageKey: null, options: [sizes(30)] },
      ],
      categories: [
        { categoryId: 'soft', name: 'Alkoholfritt' },
        { categoryId: 'wine', name: 'Rött vin' },
        { categoryId: 'lunch', name: 'Dagens lunch' },
        { categoryId: 'grill', name: 'Kolgrill' },
      ],
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(siteConfig())
      if (url.includes('/menu')) return json(menu)
      return json({ items: [] })
    }))
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))

    const { container } = renderSite(path)

    expect(await screen.findByText(dish)).toBeInTheDocument()
    // beskrivningen och det lägsta priset visas
    expect(container).toHaveTextContent(description)
    expect(container).toHaveTextContent(price)
    // inga tillval: ingen punktlista med sorter, inga storlekar, inget pris med snedstreck
    for (const option of ['Fanta', 'Cola', 'Liten', 'Stor']) expect(container).not.toHaveTextContent(option)
    expect(container.querySelector('.meny-bullets, .meny-sublist')).toBeNull()
    expect(container.textContent).not.toMatch(/\d+ \/ \d+ kr/)
  })

  it.each([
    ['/meny', 'Burrata', 'Innehåller: Mjölk, Gluten'],
    ['/dagens-lunch', 'Dagens fisk', 'Innehåller: Fisk, Soja'],
    ['/kolgrill', 'Kebabspett', 'Innehåller: Selleri'],
  ])("shows a dish's allergens from Booqy under it on %s, and nothing under a dish without any", async (path, dish, expected) => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const menu = {
      items: [
        { menuItemId: 'a', name: 'Burrata', description: 'Färsk ost.', price: 135, category: 'starters', imageKey: null, allergens: ['milk', 'gluten'] },
        { menuItemId: 'b', name: 'Toast Skagen', description: 'Räkor.', price: 145, category: 'starters', imageKey: null, allergens: [] },
        { menuItemId: 'c', name: 'Dagens fisk', description: 'Torsk.', price: 135, category: 'lunch', imageKey: null, allergens: ['fish', 'soy'] },
        { menuItemId: 'd', name: 'Dagens vegetariska', description: 'Halloumi.', price: 125, category: 'lunch', imageKey: null },
        { menuItemId: 'e', name: 'Kebabspett', description: 'Lamm.', price: 195, category: 'grill', imageKey: null, allergens: ['celery'] },
        { menuItemId: 'f', name: 'Kebab natur', description: 'Kyckling.', price: 185, category: 'grill', imageKey: null, allergens: [] },
      ],
      categories: [
        { categoryId: 'starters', name: 'Förrätter' },
        { categoryId: 'lunch', name: 'Dagens lunch' },
        { categoryId: 'grill', name: 'Kolgrill' },
      ],
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(siteConfig())
      if (url.includes('/menu')) return json(menu)
      return json({ items: [] })
    }))
    // Bakgrunden på Dagens lunch frågar om reducerad rörelse; jsdom har ingen matchMedia
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))

    const { container } = renderSite(path)

    expect(await screen.findByText(dish)).toBeInTheDocument()
    const lines = [...container.querySelectorAll('.menu-allergens')].map((p) => p.textContent)
    expect(lines).toEqual([expected])
  })

  it('names the lunch page Lunch buffe, says Tisdag-fredag kl 11-15, and no longer says that the price covers all dishes', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    const menu = {
      items: [
        { menuItemId: 'a', name: 'Dagens fisk', description: 'Torsk.', price: 135, category: 'lunch', imageKey: null },
        { menuItemId: 'b', name: 'Dagens kött', description: 'Lamm.', price: 135, category: 'lunch', imageKey: null },
      ],
      categories: [{ categoryId: 'lunch', name: 'Dagens lunch Buffe' }],
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/site-config')) return json(siteConfig())
      if (url.includes('/menu')) return json(menu)
      return json({ items: [] })
    }))
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))

    renderSite('/dagens-lunch')

    expect(await screen.findByRole('heading', { level: 1, name: 'Lunch buffe' })).toBeInTheDocument()
    expect(screen.getByText('Tisdag-fredag kl 11-15')).toBeInTheDocument()
    expect(screen.queryByText(/Vardagar/)).not.toBeInTheDocument()
    expect(await screen.findByText('Dagens fisk')).toBeInTheDocument()
    // priset visas som förut, men meningen om vad priset gäller är borta
    expect(screen.getByText('135 kr')).toBeInTheDocument()
    expect(screen.queryByText(/Gäller samtliga rätter/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Buffe' })).toBeInTheDocument()
  })

  it('an unknown or suspended restaurant shows a neutral page, nothing else', async () => {
    window.history.replaceState(null, '', '/?restaurang=nobody')
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'not found' }, 404)))

    renderSite()

    expect(await screen.findByRole('heading', { name: 'Sidan är inte tillgänglig' })).toBeInTheDocument()
  })

  it('a network error offers a retry instead of another restaurant', async () => {
    window.history.replaceState(null, '', '/?restaurang=testkrogen')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))

    renderSite()

    expect(await screen.findByRole('button', { name: 'Försök igen' }, { timeout: 5000 })).toBeInTheDocument()
  })
})
