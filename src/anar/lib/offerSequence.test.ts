import { renderHook, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getOfferSequence,
  markWelcomeHandled,
  resetOfferSequence,
  setWelcomeOnScreen,
  subscribeOfferSequence,
  useOfferSequence,
} from './offerSequence'

beforeEach(() => resetOfferSequence())
afterEach(() => resetOfferSequence())

describe('offerSequence', () => {
  it('starts as a new visitor: nothing on screen, nothing handled', () => {
    expect(getOfferSequence()).toEqual({ onScreen: false, handled: false })
  })

  it('keeps what is on screen and what the guest is done with apart', () => {
    setWelcomeOnScreen(true)
    expect(getOfferSequence()).toEqual({ onScreen: true, handled: false })
    markWelcomeHandled()
    setWelcomeOnScreen(false)
    expect(getOfferSequence()).toEqual({ onScreen: false, handled: true })
  })

  it('tells listeners about a change, and only about a change', () => {
    const listener = vi.fn()
    const off = subscribeOfferSequence(listener)
    setWelcomeOnScreen(false) // samma som förut
    expect(listener).not.toHaveBeenCalled()
    setWelcomeOnScreen(true)
    expect(listener).toHaveBeenCalledTimes(1)
    markWelcomeHandled()
    markWelcomeHandled() // redan klart
    expect(listener).toHaveBeenCalledTimes(2)
    off()
    setWelcomeOnScreen(false)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('gives React a new snapshot only when something changed', () => {
    const { result } = renderHook(() => useOfferSequence())
    const first = result.current
    act(() => setWelcomeOnScreen(false))
    expect(result.current).toBe(first)
    act(() => setWelcomeOnScreen(true))
    expect(result.current).toEqual({ onScreen: true, handled: false })
    expect(result.current).not.toBe(first)
  })

  it('forgets everything on reset', () => {
    setWelcomeOnScreen(true)
    markWelcomeHandled()
    resetOfferSequence()
    expect(getOfferSequence()).toEqual({ onScreen: false, handled: false })
  })
})
