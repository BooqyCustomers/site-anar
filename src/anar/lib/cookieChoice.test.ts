import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_REGISTRY } from '@bookingsystemadvancedorg/site-kit'
import { COOKIE_CHOICE_KEY, clearCookieChoice, readCookieChoice, saveCookieChoice, useCookieChoice } from './cookieChoice'
import { COOKIE_CHOICE_ENTRIES, registerCookieChoiceInKitList } from './cookieChoiceList'

const DAY = 24 * 60 * 60 * 1000

beforeEach(() => {
  window.localStorage.clear()
  clearCookieChoice()
})
afterEach(() => vi.restoreAllMocks())

describe('cookie choice', () => {
  it('is unanswered to begin with', () => {
    expect(readCookieChoice()).toBeNull()
  })

  it('remembers Godkänn and Avböj in the browser, with the time of the answer and nothing else', () => {
    saveCookieChoice('accepted')
    expect(readCookieChoice()).toBe('accepted')
    const saved = JSON.parse(window.localStorage.getItem(COOKIE_CHOICE_KEY)!)
    expect(Object.keys(saved).sort()).toEqual(['at', 'choice'])
    saveCookieChoice('declined')
    expect(readCookieChoice()).toBe('declined')
  })

  it('asks again after 12 months, not before', () => {
    saveCookieChoice('accepted')
    const at = JSON.parse(window.localStorage.getItem(COOKIE_CHOICE_KEY)!).at as number
    expect(readCookieChoice(at + 364 * DAY)).toBe('accepted')
    expect(readCookieChoice(at + 366 * DAY)).toBeNull()
  })

  it('treats an answer from the future, a broken value or an unknown choice as no answer', () => {
    window.localStorage.setItem(COOKIE_CHOICE_KEY, JSON.stringify({ choice: 'accepted', at: Date.now() + 30 * DAY }))
    expect(readCookieChoice()).toBeNull()
    window.localStorage.setItem(COOKIE_CHOICE_KEY, '{not json')
    expect(readCookieChoice()).toBeNull()
    window.localStorage.setItem(COOKIE_CHOICE_KEY, JSON.stringify({ choice: 'maybe', at: Date.now() }))
    expect(readCookieChoice()).toBeNull()
  })

  it('removes the answer when it is cleared', () => {
    saveCookieChoice('accepted')
    clearCookieChoice()
    expect(readCookieChoice()).toBeNull()
    expect(window.localStorage.getItem(COOKIE_CHOICE_KEY)).toBeNull()
  })

  it('keeps the answer for as long as the page is open when the browser will not store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    saveCookieChoice('declined')
    expect(readCookieChoice()).toBe('declined')
    clearCookieChoice()
    expect(readCookieChoice()).toBeNull()
  })

  it('redraws what uses it when the answer changes, here and in another tab', () => {
    const { result } = renderHook(() => useCookieChoice())
    expect(result.current).toBeNull()
    act(() => saveCookieChoice('accepted'))
    expect(result.current).toBe('accepted')

    act(() => {
      window.localStorage.setItem(COOKIE_CHOICE_KEY, JSON.stringify({ choice: 'declined', at: Date.now() }))
      window.dispatchEvent(new StorageEvent('storage', { key: COOKIE_CHOICE_KEY }))
    })
    expect(result.current).toBe('declined')
    act(() => clearCookieChoice())
    expect(result.current).toBeNull()
  })
})

describe('the kit list of what is stored', () => {
  it('gets the answer and the Google map added once, so that the Cookies page shows them', () => {
    registerCookieChoiceInKitList()
    registerCookieChoiceInKitList()
    for (const entry of COOKIE_CHOICE_ENTRIES) {
      expect(STORAGE_REGISTRY.filter((e) => e.name === entry.name)).toHaveLength(1)
    }
    expect(STORAGE_REGISTRY.find((e) => e.name === COOKIE_CHOICE_KEY)).toMatchObject({ kind: 'localStorage', lifetime: '12 månader' })
    expect(STORAGE_REGISTRY.find((e) => e.name === 'Google Maps')).toMatchObject({ setBy: expect.stringContaining('Google') })
  })
})
