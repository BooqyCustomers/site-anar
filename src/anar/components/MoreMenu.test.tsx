import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})

import MoreMenu from './MoreMenu'

const ITEMS = [
  { to: '/drinkmeny', key: 'nav.drinkmeny' },
  { to: '/historia', key: 'nav.historia' },
  { to: '/kontakt', key: 'nav.kontakt' },
]

const setup = () =>
  render(
    <MemoryRouter>
      <button type="button">utanför</button>
      <MoreMenu items={ITEMS} />
    </MemoryRouter>,
  )

describe('MoreMenu', () => {
  it('is a button with aria-expanded that opens a list of links, closed to begin with', async () => {
    const user = userEvent.setup()
    setup()
    const button = screen.getByRole('button', { name: 'Mer' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Kontakt' })).toBeNull()
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-controls', document.querySelector('.site-header-more-list')!.id)
    expect(screen.getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['/drinkmeny', '/historia', '/kontakt'])
  })

  it('closes with Escape and gives focus back to the button', async () => {
    const user = userEvent.setup()
    setup()
    const button = screen.getByRole('button', { name: 'Mer' })
    await user.click(button)
    await user.keyboard('{Escape}')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
  })

  it('closes on a press outside, when focus leaves the list, and when a link is used', async () => {
    const user = userEvent.setup()
    setup()
    const button = screen.getByRole('button', { name: 'Mer' })
    await user.click(button)
    await user.click(screen.getByRole('button', { name: 'utanför' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')

    await user.click(button)
    await user.tab() // first link
    await user.tab()
    await user.tab()
    await user.tab() // out of the list
    expect(button).toHaveAttribute('aria-expanded', 'false')

    await user.click(button)
    await user.click(screen.getByRole('link', { name: 'Kontakt' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })
})
