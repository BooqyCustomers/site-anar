import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const info = vi.hoisted(() => ({ email: '', phone: '', address: '' }))

vi.mock('@bookingsystemadvancedorg/site-kit', () => ({
  Select: () => null,
  formatPhoneNational: (phone: string) => phone,
  phoneHref: (phone: string) => `tel:${phone}`,
  useLocationInfo: () => info,
}))
vi.mock('../components/OpeningHoursContent', () => ({ default: () => null }))

import KontaktPage from './KontaktPage'

describe('KontaktPage', () => {
  beforeEach(() => {
    Object.assign(info, { email: '', phone: '', address: '' })
    window.scrollTo = vi.fn()
  })

  it('shows the form when there is an email to send to', () => {
    info.email = 'info@example.se'
    const { container, queryByRole } = render(<KontaktPage />)
    expect(container.querySelector('form')).not.toBeNull()
    expect(queryByRole('status')).toBeNull()
  })

  it('asks the guest to call instead of opening a draft without a recipient', () => {
    info.phone = '0122-123 45'
    const { container, getByRole } = render(<KontaktPage />)
    expect(container.querySelector('form')).toBeNull()
    expect(container.querySelector('.kontakt-page-intro')).toBeNull()
    expect(getByRole('status').textContent).toBe('Ring oss på 0122-123 45.')
    expect(getByRole('status').querySelector('a')!.getAttribute('href')).toBe('tel:0122-123 45')
  })

  it('says that contact details are missing when there is no phone either', () => {
    const { container, getByRole } = render(<KontaktPage />)
    expect(container.querySelector('form')).toBeNull()
    expect(getByRole('status').textContent).toBe('Kontaktuppgifter saknas just nu.')
  })
})
