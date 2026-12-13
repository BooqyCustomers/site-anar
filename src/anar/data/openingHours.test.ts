import { describe, expect, it } from 'vitest'
import { restaurantRows } from './openingHours'

const hours = {
  monday: [{ opensAt: '17:00', closesAt: '22:00' }, { opensAt: '11:00', closesAt: '14:00' }],
  tuesday: [{ opensAt: '11:00', closesAt: '14:30' }, { opensAt: '17:00', closesAt: '21:00' }],
  saturday: [{ opensAt: '12:00', closesAt: '23:00' }],
  sunday: [{ opensAt: '18:00', closesAt: '02:00' }],
}

describe('opening hours from Booqy', () => {
  it('does not depend on the order Booqy sends the ranges in', () => {
    expect(restaurantRows(hours).find((r) => r.dayKey === 'monday')?.hours).toBe('11-14, 17-22')
  })

  it('makes one row per weekday, Monday first and Sunday last, with closed days marked', () => {
    const rows = restaurantRows(hours)
    expect(rows.map((r) => r.dayKey)).toEqual(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])
    expect(rows.find((r) => r.dayKey === 'saturday')).toEqual({ dayKey: 'saturday', hours: '12-23' })
    expect(rows.find((r) => r.dayKey === 'wednesday')).toEqual({ dayKey: 'wednesday', closed: true })
  })

  it('writes the ranges as entered: a range past midnight and a long range stay whole', () => {
    const rows = restaurantRows(hours)
    expect(rows.find((r) => r.dayKey === 'sunday')?.hours).toBe('18-02')
    expect(rows.find((r) => r.dayKey === 'saturday')?.hours).toBe('12-23')
  })

  it('has no open day when the restaurant has entered no hours', () => {
    expect(restaurantRows(undefined).every((r) => r.closed)).toBe(true)
  })
})
