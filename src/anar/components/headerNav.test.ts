import { describe, expect, it } from 'vitest'
import { splitNav } from './headerNav'

const links = (n: number) => Array.from({ length: n }, (_, i) => `l${i + 1}`)

describe('splitNav', () => {
  it.each([
    [4, 3, 1],
    [5, 4, 1],
    [6, 4, 2],
    [7, 5, 2],
    [8, 5, 3],
  ])('%i links go %i left and %i right', (n, left, right) => {
    const split = splitNav(links(n))
    expect(split.left).toHaveLength(left)
    expect(split.right).toHaveLength(right)
  })

  it('keeps the order: left first, then right, nothing lost or repeated', () => {
    for (let n = 0; n <= 10; n++) {
      const all = links(n)
      const { left, right } = splitNav(all)
      expect([...left, ...right]).toEqual(all)
    }
  })

  it('never leaves the left column shorter than the right', () => {
    for (let n = 1; n <= 10; n++) {
      const { left, right } = splitNav(links(n))
      expect(left.length).toBeGreaterThanOrEqual(right.length)
    }
  })

  it('handles an empty list', () => {
    expect(splitNav([])).toEqual({ left: [], right: [] })
  })
})
