import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

const site = vi.hoisted(() => ({ features: { reservations: true } as Record<string, boolean> }))
vi.mock('@bookingsystemadvancedorg/site-kit', () => ({ useSite: () => ({ config: { tenant: { features: site.features } } }) }))
vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})

import NotFoundPage from './NotFoundPage'

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/finns-inte']}>
      <NotFoundPage />
    </MemoryRouter>,
  )

describe('NotFoundPage', () => {
  it('says the page does not exist, with a heading, and links home and to the menu', () => {
    site.features = { reservations: true }
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Sidan finns inte' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Till startsidan' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Meny' })).toHaveAttribute('href', '/meny')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
  })

  it('offers the booking (on the start page) only when the plan has reservations', () => {
    site.features = { reservations: false }
    renderPage()
    expect(screen.queryByRole('link', { name: 'Boka bord' })).toBeNull()
  })
})
