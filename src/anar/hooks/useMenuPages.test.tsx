import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureSiteKit } from '@bookingsystemadvancedorg/site-kit'
import { json } from '@bookingsystemadvancedorg/site-kit/testing'
import useMenuPages, { forgetMenuPages } from './useMenuPages'

const LOC = 'loc-1'
const CATEGORIES = [
  { categoryId: 'lunch', name: 'Dagens lunch Buffe' },
  { categoryId: 'mains', name: 'Varmrätter' },
  { categoryId: 'drinks', name: 'Drycker' },
]
const dish = (id: string, category: string, extra: Record<string, unknown> = {}) => ({
  menuItemId: id,
  name: id,
  description: '',
  price: 100,
  category,
  imageKey: null,
  ...extra,
})
const NONE = { meny: false, drink: false, dagens: false, kolgrill: false }
const ALL = { meny: true, drink: true, dagens: true, kolgrill: true }

const answer = (response: () => Response) => {
  const fetchMock = vi.fn(async () => response())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  forgetMenuPages()
  configureSiteKit({ apiBaseUrl: 'https://api.test' })
})
afterEach(() => {
  vi.unstubAllGlobals()
  forgetMenuPages()
})

describe('useMenuPages', () => {
  it('shows no page while the answer is on its way, and then the pages that have a dish', async () => {
    answer(() => json({ items: [dish('a', 'mains'), dish('b', 'drinks')], categories: CATEGORIES }))
    const { result } = renderHook(() => useMenuPages(LOC))
    expect(result.current).toEqual(NONE)
    await waitFor(() => expect(result.current).toEqual({ meny: true, drink: true, dagens: false, kolgrill: false }))
  })

  it('has the lunch page when a lunch dish exists, and not when the lunch category is empty', async () => {
    answer(() => json({ items: [dish('a', 'lunch')], categories: CATEGORIES }))
    const first = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(first.result.current.dagens).toBe(true))
    first.unmount()

    forgetMenuPages()
    answer(() => json({ items: [dish('a', 'mains')], categories: CATEGORIES }))
    const second = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(second.result.current.meny).toBe(true))
    expect(second.result.current.dagens).toBe(false)
  })

  it('does not count a dish that is switched off (active: false) as something to show', async () => {
    answer(() => json({ items: [dish('a', 'lunch', { active: false })], categories: CATEGORIES }))
    const { result } = renderHook(() => useMenuPages(LOC))
    await new Promise((r) => setTimeout(r, 50))
    expect(result.current).toEqual(NONE)
  })

  it('has no pages for a location with no menu (404), which is a real answer', async () => {
    const fetchMock = answer(() => json({ error: 'not found' }, 404))
    const first = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    await new Promise((r) => setTimeout(r, 50))
    expect(first.result.current).toEqual(NONE)
    first.unmount()

    // kom ihåg: en ny header i samma besök frågar inte igen
    const second = renderHook(() => useMenuPages(LOC))
    expect(second.result.current).toEqual(NONE)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows every page when nothing is known (an error), and asks again next time', async () => {
    const fetchMock = answer(() => json({ error: 'boom' }, 500))
    const first = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(first.result.current).toEqual(ALL))
    first.unmount()

    fetchMock.mockImplementation(async () => json({ items: [dish('a', 'mains')], categories: CATEGORIES }))
    const second = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(second.result.current).toEqual({ meny: true, drink: false, dagens: false, kolgrill: false }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('asks once for two users at the same time (the header and the footer)', async () => {
    const fetchMock = answer(() => json({ items: [dish('a', 'lunch')], categories: CATEGORIES }))
    const header = renderHook(() => useMenuPages(LOC))
    const footer = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(header.result.current.dagens).toBe(true))
    await waitFor(() => expect(footer.result.current.dagens).toBe(true))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('uses the kit\'s standard categories when Booqy sends none', async () => {
    answer(() => json({ items: [dish('a', 'starters')] }))
    const { result } = renderHook(() => useMenuPages(LOC))
    await waitFor(() => expect(result.current.meny).toBe(true))
  })
})
