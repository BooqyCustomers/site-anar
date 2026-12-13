import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WithSite, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import MenuPicker from './MenuPicker'
import { EMPTY_CHOICE, GROUPS, buildUnits } from './selection'

const menu = {
  packages: [{ packageId: 'p1', name: 'Testpaket tre rätter', description: 'För hela sällskapet.', dishIds: ['d1', 'd2'], minGuests: 15 }],
  dishes: [
    { dishId: 'd1', name: 'Burrata', pricePerPortion: 135 },
    { dishId: 'd2', name: 'Grillad lax', pricePerPortion: 245 },
  ],
}
const regular = {
  categories: [{ categoryId: 'starters', name: 'Förrätter' }, { categoryId: 'mains', name: 'Varmrätter' }],
  items: [
    { menuItemId: 'm1', name: 'Burrata', description: '', price: 135, category: 'starters', imageKey: null },
    { menuItemId: 'm2', name: 'Grillad lax', description: '', price: 245, category: 'mains', imageKey: null },
  ],
}

function renderPicker() {
  const units = buildUnits(menu as never, regular as never)
  return render(
    <WithSite config={siteConfig()}>
      <MenuPicker
        units={units}
        choice={{ ...EMPTY_CHOICE, wanted: new Set(GROUPS.map((g) => g.role)), picked: new Set(['p:p1', 'd:d1']) }}
        onChange={() => {}}
      />
    </WithSite>,
  )
}

describe('MenuPicker', () => {
  it('shows no price per portion or per guest, only the dishes and what is in a package', () => {
    renderPicker()
    // alla flikarnas innehåll finns i sidan, de som inte är öppna är bara dolda
    const text = (document.body.textContent ?? '').replace(/\s+/g, ' ')
    expect(text).toContain('Testpaket tre rätter')
    expect(text).not.toMatch(/pris per/i)
    expect(text).not.toMatch(/per portion|per gäst|\/port/i)
    expect(text).not.toMatch(/\d\s?kr\b|:-/)
  })

  it('explains the package split in plain words with the five extra portions, and without a price', () => {
    renderPicker()
    expect(screen.getByText('Gästerna delas på de paket du väljer, med fem portioner extra av varje när du väljer flera.')).toBeInTheDocument()
  })

  it('has no quantity to fill in or choose, not for drinks or "Övrigt" either: everything is ticked', () => {
    const units = buildUnits(
      { ...menu, dishes: [...menu.dishes, { dishId: 'd5', name: 'Äppelmust' }, { dishId: 'd9', name: 'Havets rätter' }] } as never,
      { ...regular, categories: [...regular.categories, { categoryId: 'drinks', name: 'Drycker' }], items: [...regular.items, { menuItemId: 'm5', name: 'Äppelmust', description: '', price: 45, category: 'drinks', imageKey: null }] } as never,
    )
    const { container } = render(
      <WithSite config={siteConfig()}>
        <MenuPicker units={units} choice={{ ...EMPTY_CHOICE, wanted: new Set(GROUPS.map((g) => g.role)), picked: new Set(['d:d5', 'd:d9']) }} onChange={() => {}} />
      </WithSite>,
    )
    expect(container.querySelectorAll('input[type="number"], input[type="radio"]')).toHaveLength(0)
    expect(screen.getByRole('checkbox', { name: 'Havets rätter', hidden: true })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Äppelmust', hidden: true })).toBeChecked()
    expect((document.body.textContent ?? '')).not.toMatch(/× \d|Antal Äppelmust|Portioner/)
  })
})
