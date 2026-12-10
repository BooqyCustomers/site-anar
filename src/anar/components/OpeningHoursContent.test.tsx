import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WithSite, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import OpeningHoursContent from './OpeningHoursContent'
import OpeningHoursModal from './OpeningHoursModal'

type Hours = Record<string, { opensAt: string; closesAt: string }[]>
type SpecialDays = { date: string; kind: 'closed' | 'hours' | 'no_online'; intervals?: { opensAt: string; closesAt: string }[]; note?: string }[]

const split: Hours = {
  monday: [{ opensAt: '11:00', closesAt: '14:00' }, { opensAt: '17:00', closesAt: '22:00' }],
  tuesday: [{ opensAt: '11:00', closesAt: '14:30' }, { opensAt: '17:00', closesAt: '21:00' }],
  saturday: [{ opensAt: '12:00', closesAt: '23:00' }],
}

const soon = () => new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().slice(0, 10)
const oneSpecialDay = (): SpecialDays => [{ date: soon(), kind: 'closed', note: 'Privat sällskap' }]

function config(businessHours: Hours, extra: { specialDays?: SpecialDays; pickup?: boolean } = {}) {
  const cfg = siteConfig()
  cfg.locations[0] = {
    ...cfg.locations[0],
    businessHours,
    ...(extra.specialDays ? { specialDays: extra.specialDays } : {}),
    ...(extra.pickup ? { ordering: { pickup: true, prepMinutes: 20 } } : {}),
  } as (typeof cfg.locations)[0]
  return cfg
}

function renderHours(businessHours: Hours, extra: { specialDays?: SpecialDays; pickup?: boolean } = {}) {
  return render(
    <WithSite config={config(businessHours, extra)}>
      <OpeningHoursContent accordion />
    </WithSite>,
  )
}

/** Raderna i en lista som { dag: tider }: en enda lista är en grupp, flera är dragspelets rutor. */
const rowsOf = (name: string) => {
  const box = screen.queryByRole('group', { name }) ?? screen.getByRole('region', { name })
  return Object.fromEntries([...box.querySelectorAll('.opening-hours-acc-row')].map((r) => [r.querySelector('dt')!.textContent, r.querySelector('dd')!.textContent]))
}

const headings = () => screen.queryAllByRole('button').map((b) => b.textContent)

describe('Opening hours with one list (no special days)', () => {
  it('shows the times straight away: no heading to press and no accordion', () => {
    renderHours(split)
    expect(headings()).toEqual([])
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'ANAR Restaurang & Bar' })).toBeInTheDocument()
    expect(rowsOf('ANAR Restaurang & Bar')).toMatchObject({ lördag: '12-23' })
  })

  it('tells the content that there is one list, for the styles', () => {
    const { container } = renderHours(split)
    expect(container.querySelector('.opening-hours')).toHaveAttribute('data-sections', '1')
  })

  it("takes every time from Booqy's opening hours, as the restaurant entered them", () => {
    renderHours(split)
    expect(rowsOf('ANAR Restaurang & Bar')).toMatchObject({ lördag: '12-23', måndag: '11-14, 17-22', tisdag: '11-14:30, 17-21', söndag: 'Stängt' })
  })

  it("shows only what Booqy has: no lunch, dinner or pickup list of the site's own, even when pickup is on", () => {
    renderHours(split, { pickup: true })
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual(['ANAR Restaurang & Bar'])
    for (const name of ['Lunch', 'Middag', 'Avhämtning']) {
      expect(screen.queryByRole('group', { name })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('does not cut a long opening range in two: 12:00-23:00 stays 12-23', () => {
    renderHours({ saturday: [{ opensAt: '12:00', closesAt: '23:00' }] })
    expect(rowsOf('ANAR Restaurang & Bar').lördag).toBe('12-23')
  })

  it('lists the days Monday to Sunday, one row per day', () => {
    renderHours(split)
    expect(Object.keys(rowsOf('ANAR Restaurang & Bar'))).toEqual(['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'])
  })
})

describe('Opening hours with special days (two lists)', () => {
  it("shows the restaurant's own list as a heading, closed to begin with, and the special days as another", () => {
    renderHours(split, { specialDays: oneSpecialDay() })
    expect(headings()).toEqual(['ANAR Restaurang & Bar', 'Avvikande dagar'])
    expect(screen.getByRole('button', { name: 'ANAR Restaurang & Bar' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })

  it('tells the content that there are two lists, for the styles', () => {
    const { container } = renderHours(split, { specialDays: oneSpecialDay() })
    expect(container.querySelector('.opening-hours')).toHaveAttribute('data-sections', '2')
  })

  it("lists Booqy's special days as their own list, and opens one list at a time", async () => {
    const user = userEvent.setup()
    renderHours(split, { specialDays: oneSpecialDay() })

    const week = screen.getByRole('button', { name: 'ANAR Restaurang & Bar' })
    const special = screen.getByRole('button', { name: 'Avvikande dagar' })

    await user.click(week)
    expect(week).toHaveAttribute('aria-expanded', 'true')
    expect(special).toHaveAttribute('aria-expanded', 'false')

    await user.click(special)
    expect(week).toHaveAttribute('aria-expanded', 'false')
    expect(special).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: 'Avvikande dagar' })).toHaveTextContent('Privat sällskap')

    await user.click(special)
    expect(screen.getAllByRole('button').filter((b) => b.getAttribute('aria-expanded') === 'true')).toHaveLength(0)
  })

  it('points each heading at its list, so a screen reader reads them together', () => {
    renderHours(split, { specialDays: oneSpecialDay() })
    const button = screen.getByRole('button', { name: 'ANAR Restaurang & Bar' })
    expect(document.getElementById(button.getAttribute('aria-controls')!)).toBe(screen.getByRole('region', { name: 'ANAR Restaurang & Bar' }))
  })

  it('goes back to one plain list when the special days are gone', () => {
    const view = renderHours(split, { specialDays: oneSpecialDay() })
    expect(headings()).toHaveLength(2)
    view.rerender(
      <WithSite config={config(split)}>
        <OpeningHoursContent accordion />
      </WithSite>,
    )
    expect(headings()).toEqual([])
    expect(screen.getByRole('group', { name: 'ANAR Restaurang & Bar' })).toBeInTheDocument()
  })
})

describe('Opening hours in the pop-up on a desktop (all lists visible)', () => {
  const renderStatic = (extra: { specialDays?: SpecialDays } = {}) =>
    render(
      <WithSite config={config(split, extra)}>
        <OpeningHoursContent staticSections className="opening-hours--header-modal" />
      </WithSite>,
    )

  it('has no heading over a single list: "Öppettider" at the top of the pop-up is the heading', () => {
    renderStatic()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'ANAR Restaurang & Bar' })).toHaveTextContent('11-14, 17-22')
  })

  it('has a heading over each list when there are special days', () => {
    renderStatic({ specialDays: oneSpecialDay() })
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['ANAR Restaurang & Bar', 'Avvikande dagar'])
    expect(screen.getByRole('table', { name: 'Avvikande dagar' })).toHaveTextContent('Privat sällskap')
    expect(screen.getAllByRole('table')).toHaveLength(2)
  })
})

describe('The opening hours pop-up follows the number of lists', () => {
  const renderModal = (extra: { specialDays?: SpecialDays } = {}) =>
    render(
      <WithSite config={config(split, extra)}>
        <OpeningHoursModal open onClose={() => {}} desktopTriggerContainerRef={{ current: null }} />
      </WithSite>,
    )

  it('is a narrow single column with one list', () => {
    renderModal()
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveClass('opening-hours-modal-panel--single')
    expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Öppettider')
    expect(dialog.querySelector('.opening-hours')).toHaveAttribute('data-sections', '1')
  })

  it('keeps the wide two-column pop-up when there are special days', () => {
    renderModal({ specialDays: oneSpecialDay() })
    const dialog = screen.getByRole('dialog')
    expect(dialog).not.toHaveClass('opening-hours-modal-panel--single')
    expect(dialog.querySelector('.opening-hours')).toHaveAttribute('data-sections', '2')
  })
})
