import { afterEach, describe, expect, it, vi } from 'vitest'
import { ENDPOINT, MAX_SUGGESTIONS, MIN_QUERY_LENGTH, searchAddresses, toSuggestions } from './addressSearch'

const house = (over: Record<string, unknown> = {}) => ({
  properties: { type: 'house', street: 'Storgatan', housenumber: '10', postcode: '582 23', city: 'Linköping', countrycode: 'SE', ...over },
})
const street = (over: Record<string, unknown> = {}) => ({
  properties: { type: 'street', name: 'Drottninggatan', postcode: '111 51', city: 'Stockholm', countrycode: 'SE', ...over },
})

describe('toSuggestions', () => {
  it('makes a house address of street, number, postcode and city', () => {
    expect(toSuggestions([house()])).toEqual([
      { key: 'h|storgatan 10|582 23|linköping', kind: 'house', street: 'Storgatan 10', postalCode: '582 23', city: 'Linköping', label: 'Storgatan 10, 582 23 Linköping' },
    ])
  })

  it('writes the postcode with a space, and leaves out one that is not a Swedish postcode', () => {
    expect(toSuggestions([house({ postcode: '58223' })])[0].postalCode).toBe('582 23')
    expect(toSuggestions([house({ postcode: '582 23;582 24' })])[0]).toMatchObject({ postalCode: '', label: 'Storgatan 10, Linköping' })
    expect(toSuggestions([house({ postcode: undefined })])[0].postalCode).toBe('')
  })

  it('makes a street (no number) of the street name and the city, never with a postcode: a street can have several', () => {
    expect(toSuggestions([street()])).toEqual([
      { key: 's|drottninggatan|stockholm', kind: 'street', street: 'Drottninggatan', postalCode: '', city: 'Stockholm', label: 'Drottninggatan, Stockholm' },
    ])
  })

  it('takes only Swedish addresses with a city, and houses with a street and a number', () => {
    const out = toSuggestions([
      house({ countrycode: 'NO' }),
      house({ city: undefined }),
      house({ housenumber: undefined }),
      house({ street: undefined }),
      { properties: { type: 'city', name: 'Linköping', countrycode: 'SE', city: 'Linköping' } },
      { properties: undefined },
      house({ housenumber: '12' }),
    ])
    expect(out.map((s) => s.label)).toEqual(['Storgatan 12, 582 23 Linköping'])
  })

  it('falls back on the locality or district when the city is missing', () => {
    expect(toSuggestions([house({ city: undefined, locality: 'Gullringen' })])[0].city).toBe('Gullringen')
    expect(toSuggestions([house({ city: undefined, district: 'Innerstaden' })])[0].city).toBe('Innerstaden')
  })

  it('lists the same address once (several shops at one number are one address)', () => {
    expect(toSuggestions([house(), house({ name: 'Aya Sushi' }), house({ name: 'Riddaren' }), street(), street({ postcode: '111 57' })])).toHaveLength(2)
  })
})

describe('searchAddresses', () => {
  afterEach(() => vi.unstubAllGlobals())
  const stubFetch = (features: unknown[], ok = true, status = 200) => {
    const fetchMock = vi.fn(async () => ({ ok, status, json: async () => ({ features }) }))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }
  const near = { lat: 58.404871, lon: 15.6169385 }

  it('asks for Swedish houses and streets near the restaurant, and sends nothing but what the guest typed', async () => {
    const fetchMock = stubFetch([house()])
    const controller = new AbortController()
    const found = await searchAddresses('  Storgatan 10 ', near, controller.signal)
    expect(found.map((s) => s.label)).toEqual(['Storgatan 10, 582 23 Linköping'])

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(typeof url).toBe('string')
    expect(url.startsWith(`${ENDPOINT}?`)).toBe(true)
    const params = new URL(url).searchParams
    expect(params.get('q')).toBe('Storgatan 10')
    expect(params.getAll('layer')).toEqual(['house', 'street'])
    expect(params.get('lat')).toBe('58.404871')
    expect(params.get('lon')).toBe('15.6169385')
    expect([...params.keys()].sort()).toEqual(['bbox', 'lang', 'lat', 'layer', 'layer', 'limit', 'location_bias_scale', 'lon', 'q'])
    // ingen referer, inga kakor, och anropet går att avbryta
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal })
  })

  it('does not ask at all for a text that is too short', async () => {
    const fetchMock = stubFetch([house()])
    expect(await searchAddresses('St', near)).toEqual([])
    expect(await searchAddresses('   ', near)).toEqual([])
    expect(MIN_QUERY_LENGTH).toBe(3)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows at most a few suggestions', async () => {
    stubFetch(Array.from({ length: 12 }, (_, i) => house({ housenumber: String(i + 1) })))
    expect(await searchAddresses('Storgatan', near)).toHaveLength(MAX_SUGGESTIONS)
  })

  it('throws when the service answers with an error, so that the caller can show nothing', async () => {
    stubFetch([], false, 429)
    await expect(searchAddresses('Storgatan', near)).rejects.toThrow('429')
  })
})
