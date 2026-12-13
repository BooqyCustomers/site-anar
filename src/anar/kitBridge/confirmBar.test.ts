import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installConfirmBar, summaryOf, tableName } from './confirmBar'

const flush = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

describe('the summary in the confirm bar', () => {
  it('cuts the number of seats off the table name', () => {
    expect(tableName('Bord 2 · 2 platser')).toBe('Bord 2')
    expect(tableName('Bord 4')).toBe('Bord 4')
    expect(tableName('')).toBe('')
  })

  it('joins the parts that exist, in order, and skips the empty ones', () => {
    expect(summaryOf(['09:00', ' 2  personer ', 'Bord 2'])).toBe('09:00 · 2 personer · Bord 2')
    expect(summaryOf(['09:00', undefined, ''])).toBe('09:00')
    expect(summaryOf([])).toBe('')
  })
})

/** Kitets steg 3 med en vald tid, ett sällskap, ett valt bord och "Bekräfta bord". */
function step3(): { real: HTMLButtonElement } {
  document.body.innerHTML = `
    <div class="party-stepper"><span class="combo">2 personer</span></div>
    <div class="booking-times"><button class="filter-pill active">09:00</button><button class="filter-pill">09:30</button></div>
    <div class="booking-table-list"><button class="filter-pill active" data-option="t1">Bord 2 · 2 platser</button></div>
    <div class="booking-confirm-tables"><p>Ditt val</p><button type="button" class="btn-primary">Bekräfta bord</button></div>`
  return { real: document.querySelector<HTMLButtonElement>('.booking-confirm-tables button')! }
}

let visible = false
let mobile = true
const observers: Array<{ cb: IntersectionObserverCallback; el: Element }> = []

beforeEach(() => {
  visible = false
  mobile = true
  observers.length = 0
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: mobile, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )
  class FakeObserver {
    cb: IntersectionObserverCallback
    constructor(cb: IntersectionObserverCallback) {
      this.cb = cb
    }
    observe(el: Element) {
      observers.push({ cb: this.cb, el })
      this.cb([{ isIntersecting: visible, intersectionRatio: visible ? 1 : 0, target: el } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
    }
    disconnect() {}
    unobserve() {}
    takeRecords() {
      return []
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  window.matchMedia = globalThis.matchMedia
  ;(window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeObserver
})

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('installConfirmBar', () => {
  it('shows nothing before a table is chosen (the kit has no confirm button yet)', async () => {
    document.body.innerHTML = '<div class="booking-times"><button class="filter-pill active">09:00</button></div>'
    const stop = installConfirmBar()
    await flush()
    expect(document.querySelector('.confirm-bar')).toBeNull()
    stop()
  })

  it('shows time, party and table with the label of the kit button, and presses the kit button when pressed', async () => {
    const { real } = step3()
    const click = vi.fn()
    real.addEventListener('click', click)
    const stop = installConfirmBar()
    await flush()
    const bar = document.querySelector<HTMLElement>('.confirm-bar')!
    expect(bar).not.toBeNull()
    expect(bar.hidden).toBe(false)
    expect(bar.querySelector('.confirm-bar-summary')?.textContent).toBe('09:00 · 2 personer · Bord 2')
    const button = bar.querySelector<HTMLButtonElement>('button')!
    expect(button.textContent).toBe('Bekräfta bord')
    // the kit's button is the one for keyboard and screen readers: no second one with the same name
    expect(button).toHaveAttribute('aria-hidden', 'true')
    expect(button.tabIndex).toBe(-1)
    expect(bar).toHaveAttribute('translate', 'no')
    button.click()
    expect(click).toHaveBeenCalledTimes(1)
    stop()
  })

  it('is hidden while the kit button is on screen, so the same action is not there twice', async () => {
    visible = true
    step3()
    const stop = installConfirmBar()
    await flush()
    expect(document.querySelector<HTMLElement>('.confirm-bar')!.hidden).toBe(true)
    stop()
  })

  it('is not drawn on a wide screen, and is removed when the table is gone', async () => {
    mobile = false
    step3()
    let stop = installConfirmBar()
    await flush()
    expect(document.querySelector('.confirm-bar')).toBeNull()
    stop()

    mobile = true
    step3()
    stop = installConfirmBar()
    await flush()
    expect(document.querySelector('.confirm-bar')).not.toBeNull()
    document.querySelector('.booking-confirm-tables')!.remove()
    await flush()
    expect(document.querySelector('.confirm-bar')).toBeNull()
    stop()
  })

  it('follows the kit button when it is disabled, and leaves nothing behind', async () => {
    const { real } = step3()
    const stop = installConfirmBar()
    await flush()
    real.disabled = true
    await flush()
    expect(document.querySelector<HTMLButtonElement>('.confirm-bar button')!.disabled).toBe(true)
    stop()
    expect(document.querySelector('.confirm-bar')).toBeNull()
  })
})
