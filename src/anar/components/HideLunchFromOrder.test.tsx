import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const menu = vi.hoisted(() => ({ categories: [] as { categoryId: string; name: string }[], loading: false }))
vi.mock('@bookingsystemadvancedorg/site-kit', () => ({ useMenuList: () => ({ categories: menu.categories, loading: menu.loading }) }))

import HideLunchFromOrder from './HideLunchFromOrder'
import { GIVE_UP_MS, PENDING_CSS, hidingCss } from '../lib/orderCategoryCss'

/** Samma form som kitets beställsida (BestallPage): knappar i .chip-rail och en section per kategori i .order-menu. */
function KitOrderMenu({ ids }: { ids: string[] }) {
  return (
    <div className="order-menu">
      <nav className="chip-rail">
        {ids.map((id) => (
          <a key={id} className="chip" href={`#bestall-${id}`}>
            {id}
          </a>
        ))}
      </nav>
      {ids.map((id) => (
        <section key={id} id={`bestall-${id}`} className="menu-section" data-category={id} aria-label={id}>
          <h2 className="menu-section-title">{id}</h2>
        </section>
      ))}
    </div>
  )
}

const shown = (el: Element | null) => getComputedStyle(el as Element).display !== 'none'

describe('HideLunchFromOrder', () => {
  beforeEach(() => {
    menu.categories = []
    menu.loading = false
  })

  it('builds one rule per category for the section and the chip, matched on the id', () => {
    expect(hidingCss(['c354f28e1da'])).toBe(
      '.order-menu section.menu-section[data-category="c354f28e1da"],.order-menu .chip-rail a[href="#bestall-c354f28e1da"]{display:none !important}',
    )
    expect(hidingCss([])).toBe('')
    expect(hidingCss(['a', 'b']).split('\n')).toHaveLength(2)
  })

  it('protects quotes and backslashes in an id so the rule cannot break out of the selector', () => {
    const css = hidingCss(['x"],body{display:none}/*', 'a\\b'])
    expect(css).toContain('data-category="x\\"],body{display:none}/*"')
    expect(css).toContain('data-category="a\\\\b"')
  })

  it('hides the lunch section and its chip on the order page, and nothing else', () => {
    menu.categories = [
      { categoryId: 'c354f28e1da', name: 'Dagens lunch Buffe' },
      { categoryId: 'starters', name: 'Förrätter' },
      { categoryId: 'mains', name: 'Varmrätter' },
    ]
    const { container } = render(
      <>
        <KitOrderMenu ids={['c354f28e1da', 'starters', 'mains']} />
        <HideLunchFromOrder />
      </>,
    )
    expect(container.querySelector('style[data-order-without-lunch]')).toBeInTheDocument()
    expect(shown(container.querySelector('section[data-category="c354f28e1da"]'))).toBe(false)
    expect(shown(container.querySelector('a[href="#bestall-c354f28e1da"]'))).toBe(false)
    for (const id of ['starters', 'mains']) {
      expect(shown(container.querySelector(`section[data-category="${id}"]`))).toBe(true)
      expect(shown(container.querySelector(`a[href="#bestall-${id}"]`))).toBe(true)
    }
  })

  it('knows the lunch category under both names, and any other lunch category', () => {
    menu.categories = [
      { categoryId: 'a', name: 'Lunch buffe' },
      { categoryId: 'b', name: 'Dagens lunch: Kabab' },
      { categoryId: 'c', name: 'Förrätter' },
    ]
    const { container } = render(<HideLunchFromOrder />)
    const css = container.querySelector('style')?.textContent ?? ''
    expect(css).toContain('data-category="a"')
    expect(css).toContain('data-category="b"')
    expect(css).not.toContain('data-category="c"')
  })

  it('renders nothing when the menu has no lunch category', () => {
    menu.categories = [{ categoryId: 'starters', name: 'Förrätter' }]
    const { container } = render(<HideLunchFromOrder />)
    expect(container).toBeEmptyDOMElement()
  })

  it('keeps the menu of the kit invisible but in place while our own menu answer is on its way, so the lunch section is never seen and then removed', () => {
    menu.loading = true
    const { container } = render(
      <>
        <KitOrderMenu ids={['lunch', 'starters']} />
        <HideLunchFromOrder />
      </>,
    )
    const style = container.querySelector('style[data-order-without-lunch]')
    expect(style?.textContent).toBe(PENDING_CSS)
    expect(style).toHaveAttribute('data-order-without-lunch', 'pending')
    // `visibility` leaves the box where it is: nothing moves when the lunch section is hidden later
    expect(PENDING_CSS).toContain('visibility:hidden')
    expect(PENDING_CSS).not.toMatch(/display\s*:/)
  })

  it('swaps the waiting rule for the hiding rule as soon as the answer is in', () => {
    menu.loading = true
    menu.categories = [{ categoryId: 'lunch', name: 'Dagens lunch Buffe' }]
    const { container, rerender } = render(<HideLunchFromOrder />)
    expect(container.querySelector('style')?.textContent).toBe(PENDING_CSS)
    menu.loading = false
    rerender(<HideLunchFromOrder />)
    const css = container.querySelector('style')?.textContent ?? ''
    expect(css).toContain('data-category="lunch"')
    expect(css).not.toContain('visibility')
  })

  it('lets the menu show even if the answer never comes', () => {
    vi.useFakeTimers()
    try {
      menu.loading = true
      const { container } = render(<HideLunchFromOrder />)
      expect(container.querySelector('style')?.textContent).toBe(PENDING_CSS)
      act(() => {
        vi.advanceTimersByTime(GIVE_UP_MS + 10)
      })
      expect(container.querySelector('style')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
