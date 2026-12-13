import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markWelcomeHandled, resetOfferSequence, setWelcomeOnScreen } from '../lib/offerSequence'
import useWelcomeOfferInTheWay, { forgetOfferAnswers } from './useWelcomeOfferInTheWay'

/*
 * Kitet (useSite, isApiConfigured, getOffer) är utbytt; `offerAllowedOn` är kitets riktiga, så att reglerna för vilka sidor
 * erbjudandet visas på är de som gäller. Tiden är falsk, så att väntan (3 s på svaret, fördröjning + 5 s på kortet) går att prova.
 */

const site = { marketing: true }
const getOffer = vi.fn()

vi.mock('@bookingsystemadvancedorg/site-kit', async (importOriginal) => {
  const real = await importOriginal<typeof import('@bookingsystemadvancedorg/site-kit')>()
  return {
    ...real,
    isApiConfigured: () => true,
    useSite: () => ({ config: { tenant: { features: { marketing: site.marketing } } }, location: { locationId: 'loc-1' } }),
    offerApi: { ...real.offerApi, getOffer: (id: string) => getOffer(id) },
  }
})

const OFFER = {
  percent: 20,
  minOrderOre: 10000,
  validDays: 30,
  headline: '20 % på din nästa beställning',
  text: 'Rabatt.',
  buttonLabel: 'Skicka min rabattkod',
  imageUrl: null,
  dishName: null,
  delaySeconds: 5,
  scrollPercent: 25,
  pages: 'menu' as const,
  frequency: 'page' as const,
  showOnMobile: true,
}

function inTheWay(path = '/') {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  return renderHook(() => useWelcomeOfferInTheWay(), { wrapper })
}

const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  forgetOfferAnswers()
  resetOfferSequence()
  window.sessionStorage.clear()
  site.marketing = true
  getOffer.mockReset()
  getOffer.mockResolvedValue(OFFER)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
  resetOfferSequence()
})

describe('useWelcomeOfferInTheWay', () => {
  it('is in the way while the question about the offer is on its way, and while an offer is expected, until the guest is done with it', async () => {
    const { result } = inTheWay()
    expect(result.current).toBe(true) // frågan är på väg
    await settle()
    expect(result.current).toBe(true) // erbjudandet kommer efter sin fördröjning
    expect(getOffer).toHaveBeenCalledWith('loc-1')

    act(() => markWelcomeHandled())
    expect(result.current).toBe(false)
  })

  it('is not in the way when the restaurant has no offer (the answer is null, as in production today)', async () => {
    getOffer.mockResolvedValue(null)
    const { result } = inTheWay()
    await settle()
    expect(result.current).toBe(false)
  })

  it('is not in the way when the plan has no marketing: nothing is asked', async () => {
    site.marketing = false
    const { result } = inTheWay()
    expect(result.current).toBe(false)
    await settle()
    expect(getOffer).not.toHaveBeenCalled()
  })

  it('is not in the way when the question fails or never gets an answer', async () => {
    getOffer.mockRejectedValue(new Error('offline'))
    const failed = inTheWay()
    await settle()
    expect(failed.result.current).toBe(false)
    failed.unmount()

    forgetOfferAnswers()
    getOffer.mockReturnValue(new Promise(() => undefined))
    const hanging = inTheWay()
    await settle()
    expect(hanging.result.current).toBe(true)
    await act(async () => void (await vi.advanceTimersByTimeAsync(3000)))
    expect(hanging.result.current).toBe(false)
  })

  it('is not in the way on a page the kit does not show the offer on', async () => {
    getOffer.mockResolvedValue({ ...OFFER, pages: 'menu' })
    const { result } = inTheWay('/catering')
    await settle()
    expect(result.current).toBe(false)
  })

  it('is not in the way when the kit remembers that the guest closed or took the offer in this tab', async () => {
    for (const value of ['closed', 'claimed']) {
      forgetOfferAnswers()
      window.sessionStorage.setItem('offer-card', value)
      const { result, unmount } = inTheWay()
      await settle()
      expect(result.current).toBe(false)
      unmount()
    }
  })

  it('is not in the way on a phone when the offer is switched off for phones', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width: 640px'), media: query, addEventListener() {}, removeEventListener() {} }))
    getOffer.mockResolvedValue({ ...OFFER, showOnMobile: false })
    const { result } = inTheWay()
    await settle()
    expect(result.current).toBe(false)
  })

  it('is in the way on a phone when the offer is on for phones', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width: 640px'), media: query, addEventListener() {}, removeEventListener() {} }))
    const { result } = inTheWay()
    await settle()
    expect(result.current).toBe(true)
  })

  it('is in the way for as long as the message is on screen, also when the guest has been done with it before (it was opened again)', async () => {
    getOffer.mockResolvedValue(null)
    const { result } = inTheWay()
    await settle()
    expect(result.current).toBe(false)

    act(() => setWelcomeOnScreen(true))
    expect(result.current).toBe(true)
    act(() => {
      markWelcomeHandled()
      setWelcomeOnScreen(false)
    })
    expect(result.current).toBe(false)
    act(() => setWelcomeOnScreen(true))
    expect(result.current).toBe(true)
  })

  it('lets the weekly offer through if the kit never shows its card (the delay and five seconds have passed), and never gets stuck', async () => {
    const { result } = inTheWay()
    await settle()
    expect(result.current).toBe(true)

    await act(async () => void (await vi.advanceTimersByTimeAsync(5000 + 4900)))
    expect(result.current).toBe(true)
    await act(async () => void (await vi.advanceTimersByTimeAsync(200)))
    expect(result.current).toBe(false)
  })

  it('asks once per visit: a second mount uses the answer in memory', async () => {
    const first = inTheWay()
    await settle()
    first.unmount()
    const second = inTheWay()
    expect(getOffer).toHaveBeenCalledTimes(1)
    expect(second.result.current).toBe(true) // erbjudandet väntar fortfarande, och svaret fanns redan
  })
})
