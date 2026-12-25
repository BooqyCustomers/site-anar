import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const glideTo = vi.fn((..._args: unknown[]) => Promise.resolve(true))
vi.mock('../lib/glide', () => ({ glideTo: (...args: unknown[]) => glideTo(...args) }))

import { GAP_PX, installHoldGlide, landingOffset } from './holdGlide'

/*
 * Bokningen som DOM: en panel med sidhuvud (rubrik och stegrad) och ett formulär. När bordet hålls ritar kitet "4 Dina uppgifter"
 * (och bordshållningen) och tar bort stegen 1 till 3; "Byt bord" gör tvärtom. Rullningen är lib/glide.ts, som här är utbytt så att
 * testet ser vart den skulle rulla.
 */

const HEADER_H = 70
let stop: (() => void) | null = null

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
/** Låter MutationObserver (en mikrouppgift) köra och bryggans egen timer (nästa tick) gå, i den ordningen. */
const settle = async () => {
  await Promise.resolve()
  await tick()
}

/** site-kit 0.15: rubriken har inget nummer, delen känns igen på sitt innehåll. */
const CONTENT: Record<number, string> = { 1: '<div class="party"></div>', 2: '<div class="booking-times"></div>', 4: '<input autocomplete="name">' }
function step(n: number, title: string) {
  return `<div class="booking-step"><h2 class="booking-step-title">${title}</h2>${CONTENT[n] ?? ''}</div>`
}

function page() {
  document.body.innerHTML = `
    <header class="site-header"></header>
    <div class="kit-panel">
      <section class="page-head"><h1>Boka bord</h1><div class="flow"></div></section>
      <form class="booking"><div class="booking-col">${step(1, 'Hur många och när?')}${step(2, 'Välj tid')}${step(3, 'Ert bord')}</div></form>
    </div>`
  const h1 = document.querySelector('h1') as HTMLElement
  const header = document.querySelector('.site-header') as HTMLElement
  vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ height: HEADER_H, top: 0, bottom: HEADER_H } as DOMRect)
  return { h1, header, form: document.querySelector('form.booking') as HTMLFormElement }
}

/** Rubrikens läge i dokumentet (px från sidans topp) och var sidan står just nu. */
function placeAt(h1: HTMLElement, absoluteTop: number, scrollY: number) {
  Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true })
  vi.spyOn(h1, 'getBoundingClientRect').mockReturnValue({ top: absoluteTop - scrollY } as DOMRect)
}

const hold = (form: HTMLElement) => {
  form.innerHTML = `<div class="booking-col"><div class="hold-banner"><button type="button">Byt bord</button></div>${step(4, 'Dina uppgifter')}</div>`
}
const release = (form: HTMLElement) => {
  form.innerHTML = `<div class="booking-col">${step(1, 'Hur många och när?')}${step(2, 'Välj tid')}${step(3, 'Ert bord')}</div>`
}

beforeEach(() => {
  glideTo.mockClear()
})
afterEach(() => {
  stop?.()
  stop = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
})

describe('landingOffset', () => {
  it('puts the heading under the header when the page rolls up (the header shows when scrolling up)', () => {
    expect(landingOffset(200, 1700, HEADER_H)).toBe(HEADER_H + GAP_PX)
  })

  it('puts the heading under the header when it lands near the top of the page (the header is always shown there)', () => {
    expect(landingOffset(60, 0, HEADER_H)).toBe(HEADER_H + GAP_PX)
    expect(landingOffset(86, 0, HEADER_H)).toBe(HEADER_H + GAP_PX) // landar på 78, under gränsen där headern gömmer sig
  })

  it('keeps it near the top edge when the page rolls down past that limit (the header hides)', () => {
    expect(landingOffset(900, 0, HEADER_H)).toBe(GAP_PX)
    expect(landingOffset(900, 880, HEADER_H)).toBe(GAP_PX)
    expect(landingOffset(150, 100, HEADER_H)).toBe(GAP_PX) // landar på 142: nedåt och förbi 80 px
  })

  it('does not count a roll of only a few pixels as a roll down (the header keeps its state)', () => {
    expect(landingOffset(300, 290, HEADER_H)).toBe(HEADER_H + GAP_PX) // landar på 292, 2 px från där sidan står
  })

  it('works without a header', () => {
    expect(landingOffset(900, 0, 0)).toBe(GAP_PX)
    expect(landingOffset(200, 1700, 0)).toBe(GAP_PX)
  })
})

describe('installHoldGlide', () => {
  it('rolls to the heading at the top of the panel when the table starts to be held, in the next tick', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 1700) // gästen står nere vid "Bekräfta bord"
    stop = installHoldGlide()
    hold(form)
    await Promise.resolve()
    expect(glideTo).not.toHaveBeenCalled() // inte i samma stund som kitet ritar om

    await settle()
    expect(glideTo).toHaveBeenCalledTimes(1)
    expect(glideTo).toHaveBeenCalledWith(h1, { offset: HEADER_H + GAP_PX })
  })

  it('keeps the heading near the top edge when the page has to roll down to it', async () => {
    const { h1, form } = page()
    placeAt(h1, 900, 0)
    stop = installHoldGlide()
    hold(form)
    await settle()
    expect(glideTo).toHaveBeenCalledWith(h1, { offset: GAP_PX })
  })

  it('does nothing when the table is already held at the start (only a change moves the page)', async () => {
    const { h1, form } = page()
    hold(form)
    placeAt(h1, 200, 1700)
    stop = installHoldGlide()
    form.appendChild(document.createElement('p'))
    await settle()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('does not roll again for the other changes while the table is held (the clock ticks every second)', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 1700)
    stop = installHoldGlide()
    hold(form)
    await settle()
    expect(glideTo).toHaveBeenCalledTimes(1)

    for (let i = 0; i < 3; i++) {
      form.querySelector('.hold-banner')!.append(document.createElement('span'))
      await settle()
    }
    expect(glideTo).toHaveBeenCalledTimes(1)
  })

  it('rolls back to the heading when the guest presses the button in the hold banner and the steps come back', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 400)
    hold(form)
    stop = installHoldGlide()

    form.querySelector<HTMLButtonElement>('.hold-banner button')!.click()
    release(form)
    await settle()
    expect(glideTo).toHaveBeenCalledTimes(1)
    expect(glideTo.mock.calls[0][0]).toBe(h1)
  })

  it('does not move the page when the hold simply runs out (the kit does not either)', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 400)
    hold(form)
    stop = installHoldGlide()
    release(form)
    await settle()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('does not count a press on the button that was long ago as the cause of a later change', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 400)
    hold(form)
    stop = installHoldGlide()
    const now = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    form.querySelector<HTMLButtonElement>('.hold-banner button')!.click()
    clock.mockReturnValue(now + 10_000)
    release(form)
    await settle()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('does nothing, and does not fail, when the panel has no heading', async () => {
    const { form } = page()
    document.querySelector('.page-head')!.remove()
    stop = installHoldGlide()
    hold(form)
    await settle()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('rolls to the page head itself when the heading is missing from it', async () => {
    const { form } = page()
    document.querySelector('h1')!.remove()
    const head = document.querySelector('.page-head') as HTMLElement
    vi.spyOn(head, 'getBoundingClientRect').mockReturnValue({ top: 0 } as DOMRect)
    stop = installHoldGlide()
    hold(form)
    await settle()
    expect(glideTo).toHaveBeenCalledTimes(1)
    expect(glideTo.mock.calls[0][0]).toBe(head)
  })

  it('stops cleanly: later changes roll nothing', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 1700)
    stop = installHoldGlide()
    stop()
    stop = null
    hold(form)
    await settle()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('cancels a pending roll when it is stopped before it starts', async () => {
    const { h1, form } = page()
    placeAt(h1, 200, 1700)
    stop = installHoldGlide()
    hold(form)
    await Promise.resolve()
    stop()
    stop = null
    await settle()
    expect(glideTo).not.toHaveBeenCalled()
  })
})
