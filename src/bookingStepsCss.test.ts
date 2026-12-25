// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./anar/styles/booking-steps.css', import.meta.url), 'utf8')

// Kitet rullar till bokningens sidhuvud (`headRef`) när bordet hålls och i "Byt bord". Sidhuvudet är `display: contents` (stegraden
// är klistrad, punkt 9) och har därför ingen ruta: utan den här marginalen räknar kitet "rulla 16 px uppåt" och rullningen i
// kitBridge/holdGlide.ts (rubriken överst) får kitets egen rullning i vägen. Se holdGlide.ts.
describe('the booking page head', () => {
  // regelns slut är en `}` först på en rad (kommentaren i regeln har egna klamrar)
  const rule = css.match(/\.kit-panel:has\(> form\.booking\) > \.page-head \{([\s\S]*?)\n\}/)

  it('is display: contents, so the step row can follow the whole form', () => {
    expect(rule).not.toBeNull()
    expect(rule![1]).toMatch(/display:\s*contents/)
  })

  it('has a scroll margin of a thousandth of a pixel, so the kit\'s own roll to it does not move the page', () => {
    expect(rule![1]).toMatch(/scroll-margin-top:\s*0\.001px/)
  })
})

// site-kit 0.15 lägger stegen i `.booking-col`: en regel för formulärets direkta barn når dem inte.
describe('the booking steps', () => {
  it('are reached wherever the kit puts them in the form', () => {
    expect(css).not.toMatch(/form\.booking > (\*|\.booking-step)/)
    expect(css).toMatch(/\.kit-panel:has\(> form\.booking\) \.booking-step,[\s\S]*?scroll-margin-top: calc\(var\(--booking-steps-h\)/)
  })
})

describe('a dish that cannot be ordered for pickup', () => {
  it('has its mark on a row of its own on a phone, not on top of the description', () => {
    const order = readFileSync(new URL('./anar/styles/order-chips.css', import.meta.url), 'utf8')
    const rule = order.match(/:has\(> \.dish-action \.order-no-pickup\) > \.dish-action \{([^}]*)\}/)
    expect(rule?.[1]).toMatch(/grid-row: 5/)
  })
})
