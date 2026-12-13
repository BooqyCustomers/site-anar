import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const glideTo = vi.fn(() => Promise.resolve(true))
vi.mock('../lib/glide', () => ({ glideTo: (...args: unknown[]) => glideTo(...(args as [])) }))

import { RAIL_GAP_PX, installChipRail } from './chipRail'

let stop: () => void

/** En kategorirad med tre kategorier och deras sektioner, som kitets Beställ avhämtning. */
function page(railTop = '145px', railHeight = 59) {
  document.body.innerHTML = `
    <nav class="chip-rail" style="position: sticky; top: ${railTop}">
      <a class="chip" href="#bestall-starters">Förrätter</a>
      <a class="chip" href="#bestall-mains">Varmrätter</a>
      <a class="chip" href="#bestall-x%C3%A5">Åäö</a>
    </nav>
    <section id="bestall-starters"></section>
    <section id="bestall-mains"></section>
    <section id="bestall-xå"></section>
    <a id="elsewhere" href="#bestall-mains">Hoppa</a>`
  const rail = document.querySelector('.chip-rail') as HTMLElement
  Object.defineProperty(rail, 'offsetHeight', { value: railHeight, configurable: true })
  return {
    link: (text: string) => [...document.querySelectorAll('.chip')].find((a) => a.textContent === text) as HTMLElement,
    section: (id: string) => document.getElementById(id) as HTMLElement,
  }
}

const click = (el: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  el.dispatchEvent(event)
  return event
}

beforeEach(() => {
  vi.useFakeTimers()
  glideTo.mockClear()
  stop = installChipRail()
})

afterEach(() => {
  stop()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('installChipRail', () => {
  it('glides to the section instead of letting the browser jump, and the section lands just under the sticky rail', () => {
    const { link, section } = page('145px', 59)
    const event = click(link('Varmrätter'))
    expect(event.defaultPrevented).toBe(true)
    vi.runAllTimers()
    expect(glideTo).toHaveBeenCalledOnce()
    expect(glideTo).toHaveBeenCalledWith(section('bestall-mains'), { offset: 145 + 59 + RAIL_GAP_PX })
  })

  it('counts a rail that is two rows high, and a header that is hidden (the rail sticks at the top)', () => {
    const { link, section } = page('0px', 104)
    click(link('Förrätter'))
    vi.runAllTimers()
    expect(glideTo).toHaveBeenCalledWith(section('bestall-starters'), { offset: 104 + RAIL_GAP_PX })
  })

  it('starts the glide in the next tick, so the key press of Enter on the link does not stop it', () => {
    const { link } = page()
    click(link('Förrätter'))
    expect(glideTo).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(glideTo).toHaveBeenCalledOnce()
  })

  it('finds a section whose id is percent-encoded in the link', () => {
    const { link, section } = page()
    click(link('Åäö'))
    vi.runAllTimers()
    expect(glideTo.mock.calls[0]).toEqual([section('bestall-xå'), expect.any(Object)])
  })

  it('leaves clicks with a modifier key or the middle button to the browser', () => {
    const { link } = page()
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      expect(click(link('Förrätter'), init).defaultPrevented, JSON.stringify(init)).toBe(false)
    }
    vi.runAllTimers()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('ignores anchor links outside the category rail, and links to a section that does not exist', () => {
    page()
    expect(click(document.getElementById('elsewhere')!).defaultPrevented).toBe(false)
    document.querySelector('.chip-rail')!.innerHTML = '<a class="chip" href="#finns-inte">Saknas</a>'
    expect(click(document.querySelector('.chip')!).defaultPrevented).toBe(false)
    vi.runAllTimers()
    expect(glideTo).not.toHaveBeenCalled()
  })

  it('stops listening when it is removed', () => {
    const { link } = page()
    stop()
    expect(click(link('Förrätter')).defaultPrevented).toBe(false)
    stop = installChipRail()
  })
})
