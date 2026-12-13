import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})

import SkipLink from './SkipLink'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('SkipLink', () => {
  it('is the first thing the keyboard reaches and says what it does', async () => {
    const user = userEvent.setup()
    render(
      <>
        <SkipLink />
        <button type="button">Header</button>
        <main id="whatever">Innehåll</main>
      </>,
    )
    await user.tab()
    expect(screen.getByRole('link', { name: 'Hoppa till innehållet' })).toHaveFocus()
  })

  it('moves focus to the main of the page, whatever its id, so the next Tab is in the content', async () => {
    const user = userEvent.setup()
    Element.prototype.scrollIntoView = vi.fn()
    render(
      <>
        <SkipLink />
        <button type="button">Header</button>
        <main id="meny-main">
          <a href="/x">Första länken i innehållet</a>
        </main>
      </>,
    )
    await user.tab()
    await user.keyboard('{Enter}')
    const main = document.querySelector('main')!
    expect(main).toHaveFocus()
    expect(main).toHaveAttribute('tabindex', '-1')
    await user.tab()
    expect(screen.getByRole('link', { name: 'Första länken i innehållet' })).toHaveFocus()
  })

  it('does nothing (the browser follows the link) on a page with no main', async () => {
    const user = userEvent.setup()
    render(<SkipLink />)
    await user.click(screen.getByRole('link'))
    expect(document.querySelector('main')).toBeNull()
  })
})
