import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})

import CookieBanner from './CookieBanner'
import CookieChoiceNote from './CookieChoiceNote'
import { COOKIE_CHOICE_KEY, clearCookieChoice, readCookieChoice, saveCookieChoice } from '../lib/cookieChoice'

beforeEach(() => {
  window.localStorage.clear()
  clearCookieChoice()
})

describe('CookieBanner', () => {
  it('asks until the guest has answered, says what the question is about and links to the Cookies text', () => {
    render(<CookieBanner />)
    const box = screen.getByRole('region', { name: 'Cookies' })
    expect(box).toHaveTextContent(/Google Maps/)
    expect(box).toHaveTextContent(/kontaktar din webbläsare Google/)
    expect(screen.getByRole('link', { name: 'Läs mer om cookies' })).toHaveAttribute('href', '/cookies')
    expect(screen.getByRole('button', { name: 'Godkänn' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Avböj' })).toBeInTheDocument()
    // inget sparas innan gästen svarat, och rutan tar inte fokus
    expect(window.localStorage.getItem(COOKIE_CHOICE_KEY)).toBeNull()
    expect(document.body).toHaveFocus()
  })

  it('remembers Godkänn and goes away', async () => {
    const user = userEvent.setup()
    render(<CookieBanner />)
    await user.click(screen.getByRole('button', { name: 'Godkänn' }))
    expect(readCookieChoice()).toBe('accepted')
    expect(screen.queryByRole('region', { name: 'Cookies' })).not.toBeInTheDocument()
  })

  it('remembers Avböj and goes away', async () => {
    const user = userEvent.setup()
    render(<CookieBanner />)
    await user.click(screen.getByRole('button', { name: 'Avböj' }))
    expect(readCookieChoice()).toBe('declined')
    expect(screen.queryByRole('region', { name: 'Cookies' })).not.toBeInTheDocument()
  })

  it('does not ask again when the guest has answered before', () => {
    saveCookieChoice('declined')
    render(<CookieBanner />)
    expect(screen.queryByRole('region', { name: 'Cookies' })).not.toBeInTheDocument()
  })
})

describe('CookieChoiceNote (in the Cookies pop-up)', () => {
  it('says that the map is the exception and that no answer has been given yet', () => {
    render(<CookieChoiceNote />)
    expect(screen.getByRole('heading', { name: 'Kartan från Google Maps' })).toBeInTheDocument()
    expect(screen.getByText(/Ett undantag från texten nedan/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Du har inte valt än.')
    expect(screen.getByRole('button', { name: 'Godkänn' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Avböj' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('lets the guest change the answer as easily as it was given', async () => {
    const user = userEvent.setup()
    saveCookieChoice('accepted')
    render(<CookieChoiceNote />)
    expect(screen.getByRole('status')).toHaveTextContent('Ditt val: godkänt.')
    expect(screen.getByRole('button', { name: 'Godkänn' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Avböj' }))
    expect(readCookieChoice()).toBe('declined')
    expect(screen.getByRole('status')).toHaveTextContent('Ditt val: avböjt.')
    expect(screen.getByRole('button', { name: 'Avböj' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Godkänn' })).toHaveAttribute('aria-pressed', 'false')
  })
})
