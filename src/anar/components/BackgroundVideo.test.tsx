import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BackgroundVideo from './BackgroundVideo'

const props = { poster: '/poster.webp', webm: '/v.webm', mp4: '/v.mp4' }

function media(matches: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    matches,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  }
  vi.stubGlobal('matchMedia', vi.fn(() => query))
  return {
    set(next: boolean) {
      query.matches = next
      listeners.forEach((cb) => cb())
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'connection', { value: undefined, configurable: true })
})

describe('BackgroundVideo', () => {
  it('always has the poster picture, and the video (mp4 then webm, muted, looping, inline, hidden from readers) once the page has loaded', () => {
    media(false)
    const { container } = render(<BackgroundVideo {...props} />)
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('src', '/poster.webp')
    expect(img).toHaveAttribute('width', '832')
    expect(img).toHaveAttribute('alt', '')
    const video = container.querySelector('video')!
    expect(video).not.toBeNull()
    expect(video.muted).toBe(true)
    expect(video.loop).toBe(true)
    expect(video).toHaveAttribute('playsinline')
    expect(video).toHaveAttribute('aria-hidden', 'true')
    expect(video.tabIndex).toBe(-1)
    expect([...video.querySelectorAll('source')].map((s) => s.getAttribute('type'))).toEqual(['video/mp4', 'video/webm'])
  })

  it('shows only the poster when the guest wants less motion', () => {
    media(true)
    const { container } = render(<BackgroundVideo {...props} />)
    expect(container.querySelector('video')).toBeNull()
    expect(container.querySelector('img')).not.toBeNull()
  })

  it('shows only the poster when Save-Data is on', () => {
    media(false)
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })
    const { container } = render(<BackgroundVideo {...props} />)
    expect(container.querySelector('video')).toBeNull()
  })

  it('follows the motion setting while the page is open', () => {
    const query = media(false)
    const { container } = render(<BackgroundVideo {...props} />)
    expect(container.querySelector('video')).not.toBeNull()
    act(() => query.set(true))
    expect(container.querySelector('video')).toBeNull()
    act(() => query.set(false))
    expect(container.querySelector('video')).not.toBeNull()
  })

  it('waits for the load event before the video is added, so it does not compete with the page', () => {
    media(false)
    Object.defineProperty(document, 'readyState', { value: 'loading', configurable: true })
    const { container } = render(<BackgroundVideo {...props} />)
    expect(container.querySelector('video')).toBeNull()
    Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true })
    act(() => {
      window.dispatchEvent(new Event('load'))
    })
    expect(container.querySelector('video')).not.toBeNull()
  })
})
