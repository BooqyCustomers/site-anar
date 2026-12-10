import { afterEach, describe, expect, it, vi } from 'vitest'
import { motionAllowed, reducedMotionQuery, saveDataOn } from './motionPreference'

const media = (matches: boolean) => vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'connection', { value: undefined, configurable: true })
})

describe('motionPreference', () => {
  it('lets the background move by default', () => {
    vi.stubGlobal('matchMedia', media(false))
    expect(saveDataOn()).toBe(false)
    expect(motionAllowed()).toBe(true)
  })

  it('does not move the background when the guest asked for less motion', () => {
    vi.stubGlobal('matchMedia', media(true))
    expect(reducedMotionQuery()?.matches).toBe(true)
    expect(motionAllowed()).toBe(false)
  })

  it('does not move the background when Save-Data is on, whatever the motion setting', () => {
    vi.stubGlobal('matchMedia', media(false))
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })
    expect(saveDataOn()).toBe(true)
    expect(motionAllowed()).toBe(false)
  })

  it('treats a browser without matchMedia as "motion is fine"', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(reducedMotionQuery()).toBeNull()
    expect(motionAllowed()).toBe(true)
  })
})
