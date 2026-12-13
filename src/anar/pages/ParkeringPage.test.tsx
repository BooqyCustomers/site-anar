import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ address: 'Djurgårdsgatan 33, 582 29 Linköping', keep: [] as string[][] }))

vi.mock('@bookingsystemadvancedorg/site-kit', () => ({
  useLocationInfo: () => ({ address: state.address }),
  useKeepTerms: (terms: string[]) => {
    state.keep.push(terms)
  },
}))
vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})
// Kartan (Leaflet) hör inte till det här testet.
vi.mock('../components/ParkingMap', () => ({ default: () => <div data-testid="map" /> }))

import ParkeringPage from './ParkeringPage'
import { ANAR, PARKING_LOTS } from '../data/parkingData'

beforeEach(() => {
  state.keep = []
  window.scrollTo = vi.fn()
})

describe('ParkeringPage', () => {
  it("keeps the restaurant's address from Booqy out of machine translation, together with the parking lots", () => {
    render(<MemoryRouter><ParkeringPage /></MemoryRouter>)
    const keep = state.keep.at(-1)!
    expect(keep).toContain('Djurgårdsgatan 33, 582 29 Linköping')
    expect(keep).not.toContain(ANAR.address)
    for (const lot of PARKING_LOTS) {
      expect(keep).toContain(lot.name)
      expect(keep).toContain(lot.address)
    }
  })

  it('falls back to the address in parkingData.js when the location has none', () => {
    state.address = ''
    render(<MemoryRouter><ParkeringPage /></MemoryRouter>)
    expect(state.keep.at(-1)).toContain(ANAR.address)
    state.address = 'Djurgårdsgatan 33, 582 29 Linköping'
  })
})
