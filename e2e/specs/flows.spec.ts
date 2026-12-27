import { expect, test, type Page, type Response } from '@playwright/test'
import { apiGet, guestPost, MARKER, TEST_NAME, testEmail, testPhone } from '../lib/api'
import { internalLinks, open, settle, sitePaths, watchErrors } from '../lib/pages'
import { CONFIGURED, NOT_CONFIGURED, SITE_URL, siteConfig } from '../lib/site'
import { site } from '../site.config'

/**
 * End-to-end flows on the deployed dev site, as a guest uses them: every
 * page, the header navigation, booking a table, ordering for pickup, the
 * contact and parking pages, the language switch and the manage-booking
 * page. Runs at 1440 (e2e-desktop) and on a 390 px touch phone (e2e-phone).
 *
 * In dev, a restaurant that has not entered its own data in Booqy Admin
 * shows example data (README, "Example data in dev"); a booking on the
 * example floor plan is never sent to Booqy. When the restaurant has a real
 * floor plan the booking is real: the test then cancels it at once.
 */

test.skip(!CONFIGURED, NOT_CONFIGURED)

const paths = CONFIGURED ? await sitePaths() : []
const cfg = CONFIGURED ? await siteConfig() : null
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768

for (const path of paths) {
  test(`page ${path} renders without errors`, async ({ page }) => {
    const errors = watchErrors(page)
    await open(page, path)
    await expect(page).toHaveTitle(/\S/)
    await expect(page.locator('main, [role="main"]').first()).toBeVisible()
    // An error the guest can't act on is never shown on a page load.
    await expect(page.getByText(/Booqys fel|Something went wrong|undefined|NaN|\[object Object\]/)).toHaveCount(0)
    expect(errors(), `errors on ${path}`).toEqual([])
  })
}

test('every page the site links to is in the suite', async ({ page }) => {
  const seen = new Set<string>()
  for (const path of ['/', ...(site.contactPath ? [site.contactPath] : [])]) {
    await open(page, path)
    for (const link of await internalLinks(page)) seen.add(link)
  }
  const untested = [...seen].filter((p) => !paths.includes(p) && !/^\/(bokning|bestallning|catering)\//.test(p))
  expect(untested, 'linked pages missing from site.config.ts pages').toEqual([])
})

test('header navigation reaches every page', async ({ page }) => {
  await open(page, '/')
  const header = page.locator('header').first()
  const menuButton = header.getByRole('button', { name: /meny|menu/i }).first()
  // On a phone with a burger: the menu it opens (aria-controls); otherwise the header's links.
  const links = async () => {
    if (isPhone(page) && (await menuButton.isVisible())) {
      const drawer = await menuButton.getAttribute('aria-controls')
      if (drawer) {
        if ((await menuButton.getAttribute('aria-expanded')) !== 'true') await menuButton.click()
        return page.locator(`#${drawer} a[href^="/"]:visible`)
      }
    }
    return page.locator('header a[href^="/"]:visible')
  }
  const all = await links()
  const count = await all.count()
  expect(count, 'visible navigation links').toBeGreaterThan(1)
  const targets = new Set<string>()
  for (let i = 0; i < count; i++) targets.add((await all.nth(i).getAttribute('href')) ?? '/')
  for (const href of targets) {
    await (await links()).and(page.locator(`a[href="${href}"]`)).first().click()
    await expect(page).toHaveURL(new RegExp(`${href === '/' ? '/$' : href.replace(/[/]/g, '\\/')}$`))
    await expect(page.locator('h1').first()).toBeVisible()
    if (isPhone(page) && (await menuButton.isVisible())) {
      // The phone menu closes after a pick.
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    }
  }
})

/** A site with a cookie box: answer it (decline) as a guest would, so it does not lie over the flow's buttons. */
async function answerCookies(page: Page) {
  const decline = page.getByRole('region', { name: 'Cookies' }).getByRole('button', { name: 'Avböj' })
  if (await decline.isVisible()) await decline.click()
}

test('book a table end to end', async ({ page }) => {
  test.skip(!cfg?.tenant.features.reservations, 'bookings are not in the plan')
  const errors = watchErrors(page)
  // A real booking (the restaurant has a floor plan) is caught here and cancelled after.
  let real: { locationId: string; reservationId: string; token: string } | null = null
  page.on('response', async (res: Response) => {
    if (res.request().method() !== 'POST' || !/\/locations\/[^/]+\/reservations$/.test(new URL(res.url()).pathname) || !res.ok()) return
    const body = (await res.json().catch(() => null)) as { reservationId?: string; manageToken?: string } | null
    const locationId = new URL(res.url()).pathname.split('/').at(-2) ?? ''
    if (body?.reservationId && body.manageToken) real = { locationId, reservationId: body.reservationId, token: body.manageToken }
  })
  try {
    await open(page, '/boka-bord')
    await answerCookies(page)
    const main = page.locator('main')
    // Two or three days ahead, the latest time (clear of today's cut-offs). The phone and the
    // desktop run take different days: they run at the same time and a held table is taken.
    await main.getByRole('group', { name: /datum/i }).getByRole('button').nth((page.viewportSize()?.width ?? 1440) < 768 ? 3 : 2).click()
    const times = main.getByRole('group', { name: 'Välj tid' }).getByRole('button')
    await expect(times.first()).toBeVisible()
    await times.last().click()
    // A table is already suggested; the guest picks another free one (tapping the
    // suggested one again would clear it).
    // On narrow screens the list and plan open with "Välj bord själv".
    await expect(main.locator('.summary-kicker', { hasText: 'Ditt val' })).toBeVisible()
    const free = main.getByRole('group', { name: 'Lediga bord' }).getByRole('button')
    if (!(await free.first().isVisible())) await main.getByRole('button', { name: /Välj bord själv/ }).first().click()
    await expect(free.first()).toBeVisible()
    await free.and(page.locator(':not(.active)')).first().click()
    await main.getByRole('button', { name: /^Fortsätt med bord/ }).click()
    // The table is held while the guest fills in the form.
    await expect(main.getByRole('timer')).toBeVisible()
    await main.getByRole('textbox', { name: 'Namn' }).fill(TEST_NAME)
    await main.getByRole('textbox', { name: 'E-post' }).fill(testEmail('flow'))
    await main.getByRole('textbox', { name: 'Telefon' }).fill(testPhone())
    await main.getByRole('textbox', { name: /Meddelande/ }).fill(MARKER)
    // Without the terms the booking can't be sent. With a card guarantee the
    // button leads to the card step and there is one step more.
    const send = main.getByRole('button', { name: /^(Boka bordet|Fortsätt till kortgaranti)$/ })
    const card = (await send.textContent())?.includes('kortgaranti')
    const total = card ? 6 : 5
    await send.click()
    await expect(main.getByRole('list', { name: `Bokning: steg 4 av ${total}` })).toBeVisible()
    await expect(main.getByText(/måste godkänna|godkänn/i).first()).toBeVisible()
    await main.getByRole('checkbox', { name: /bokningsvillkoren/ }).check()
    await send.click()
    await expect(main.getByRole('list', { name: `Bokning: steg 5 av ${total}` })).toBeVisible({ timeout: 20_000 })
    if (card) {
      // Stripe's card form; no card is entered here (api.spec takes the card step through).
      await expect(main.getByRole('heading', { name: 'Kortgaranti' })).toBeVisible()
      await expect(page.locator('iframe[name^="__privateStripeFrame"]:visible').first()).toBeVisible({ timeout: 30_000 })
      await expect(main.getByRole('button', { name: 'Spara kortet och boka' })).toBeVisible()
    } else {
      await expect(main.getByText(/bokat|bokningen är|välkommen/i).first()).toBeVisible()
    }
    expect(errors()).toEqual([])
  } finally {
    const booking = real as { locationId: string; reservationId: string; token: string } | null
    if (booking) {
      const res = await guestPost(page, `/locations/${booking.locationId}/reservations/${booking.reservationId}/cancel`, undefined, {
        'X-Manage-Token': booking.token,
      })
      expect([200, 409], `cancel the test booking ${booking.reservationId}`).toContain(res.status())
    } else {
      test.info().annotations.push({ type: 'example data', description: 'booked on the dev example floor plan: nothing was sent to Booqy' })
    }
  }
})

test('order for pickup', async ({ page }) => {
  test.skip(!cfg?.tenant.features.ordering, 'ordering is not in the plan')
  const errors = watchErrors(page)
  await open(page, '/bestall')
  await answerCookies(page)
  const main = page.locator('main')
  await expect(main.getByRole('heading', { level: 1 })).toContainText(/Beställ/)
  const state = await apiGet(page.request, `/locations/${cfg!.locations[0].locationId}/ordering`)
  // Closed right now with later pickup times is still orderable ("Beställ nu och hämta från ...").
  const ordering = state.ok() ? ((await state.json()) as { open?: boolean; pickupTimes?: string[] }) : null
  if (!ordering?.open && !ordering?.pickupTimes?.length) {
    // Closed or not set up: the guest is told so, with a way to reach the restaurant.
    await expect(main.getByText(/stängt|inte|kunde inte|ring/i).first()).toBeVisible()
    test.info().annotations.push({ type: 'ordering closed', description: `ordering answers ${state.status()} (closed or not set up): the guest message is checked` })
  } else {
    // Add the first dish and go as far as the payment step (the unpaid order expires by itself).
    await main.getByRole('button', { name: /lägg (till|i)/i }).first().click()
    await main.getByRole('button', { name: /till kassan|gå vidare|fortsätt/i }).first().click()
    // site-kit 0.17 checkout: one step, "Dina uppgifter" (name, mobile, e-mail and
    // the order terms), then the "Betala" step with Stripe's card form.
    const step = (title: string) => expect(main.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible({ timeout: 30_000 })
    await step('Dina uppgifter')
    await main.getByRole('textbox', { name: /^Namn$/ }).fill(TEST_NAME)
    await main.getByRole('textbox', { name: /^Mobilnummer/ }).first().fill(testPhone())
    await main.getByRole('textbox', { name: /^E-post/ }).fill(testEmail('order-flow'))
    // The order terms are required: without them the guest stays on this step.
    const terms = main.getByRole('checkbox', { name: /inte kan ändras efter betalning/ })
    await expect(terms).toBeVisible()
    await expect(terms).not.toBeChecked()
    const toPayment = main.getByRole('button', { name: /^Till betalning/ })
    await toPayment.click()
    await expect(main.getByText('Godkänn villkoren för att gå vidare till betalning.')).toBeVisible()
    await step('Dina uppgifter')
    // The marketing box (wording from the API) is never pre-ticked (GDPR) and never ticked here.
    const marketing = main.locator('.consent-box input[type="checkbox"]')
    if (await marketing.count()) await expect(marketing).not.toBeChecked()
    await terms.check()
    await toPayment.click()
    // The payment step: never press its pay button. Stripe also adds hidden frames: the card form is the visible one.
    await step('Betala')
    const stripe = page.locator('iframe[name^="__privateStripeFrame"]:visible').first()
    await expect(stripe).toBeVisible({ timeout: 30_000 })
  }
  expect(errors()).toEqual([])
})

test('contact page', async ({ page }) => {
  test.skip(!site.contactPath, 'the site has no contact page')
  await open(page, site.contactPath!)
  const main = page.locator('main')
  const form = main.locator('form').first()
  if (await form.count()) {
    // Every field has a label; an empty form is not sent.
    const fields = form.locator('input:not([type=hidden]):not([type=checkbox]):not([aria-hidden="true"]), textarea')
    for (let i = 0; i < (await fields.count()); i++) {
      const id = await fields.nth(i).getAttribute('id')
      const labelled = (await fields.nth(i).getAttribute('aria-label')) || (id && (await page.locator(`label[for="${id}"]`).count()))
      expect(labelled, `field ${id} has a label`).toBeTruthy()
    }
    expect(await form.evaluate((f: HTMLFormElement) => f.checkValidity())).toBe(false)
  }
  // A way to reach the restaurant: phone, e-mail or the form.
  await expect(page.locator('a[href^="tel:"], a[href^="mailto:"], form').first()).toBeVisible()
})

test('parking page shows the map and the places', async ({ page }) => {
  test.skip(!site.parkingPath, 'the site has no parking page')
  const errors = watchErrors(page)
  await open(page, site.parkingPath!)
  await expect(page.locator('.leaflet-container, iframe[src*="map"], [aria-label*="karta" i]').first()).toBeVisible()
  await expect(page.locator('main li, main article').first()).toBeVisible()
  expect(errors()).toEqual([])
})

test('language switch', async ({ page }) => {
  test.skip(!site.language, 'the site has one language')
  const lang = site.language!
  await open(page, '/')
  const pick = async (option: string | RegExp) => {
    const menuButton = page.locator('header').getByRole('button', { name: /meny|menu|منو/i }).first()
    if (isPhone(page) && !(await page.locator(lang.trigger).isVisible()) && (await menuButton.isVisible())) await menuButton.click()
    await page.locator(lang.trigger).click()
    await page.getByRole('option', { name: option }).click()
  }
  await pick(lang.option)
  await expect(page.locator('html')).toHaveAttribute('lang', lang.expectLang)
  await expect(page.getByText(lang.expectText).first()).toBeAttached()
  // The choice survives a reload.
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', lang.expectLang)
  await pick(/Svenska/)
  await expect(page.locator('html')).toHaveAttribute('lang', /^sv/)
})

test('manage-booking page: broken and unknown links tell the guest what to do', async ({ page }) => {
  const errors = watchErrors(page)
  const loc = cfg!.locations[0].locationId
  await page.goto(`${SITE_URL}/bokning/${loc}/01aaaaaaaaaaaaaaaaaaaaaaaa`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/bokning/i)
  await expect(page.locator('main').getByText(/länken|bekräftelse/i).first()).toBeVisible()
  await page.goto(`${SITE_URL}/bokning/${loc}/01aaaaaaaaaaaaaaaaaaaaaaaa#${'x'.repeat(32)}`)
  await settle(page)
  await expect(page.locator('main').getByText(/hittades inte|länken|ring/i).first()).toBeVisible()
  expect(errors()).toEqual([])
})
