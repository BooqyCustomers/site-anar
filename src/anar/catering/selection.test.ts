import { describe, expect, it } from 'vitest'
import type { MenuCategoryEntry, PublicMenuItem, cateringApi } from '@bookingsystemadvancedorg/site-kit'
import { EMPTY_CHOICE, ESTIMATE_NOTE, EXTRA_PORTIONS, GROUPS, approxOre, buildUnits, quantities, roleOfCategory, selectionFields } from './selection'
import type { Choice } from './selection'

const category = (categoryId: string, name: string): MenuCategoryEntry => ({ categoryId, name })
const item = (menuItemId: string, name: string, cat: string, price: number, extra: Partial<PublicMenuItem> = {}): PublicMenuItem => ({
  menuItemId,
  name,
  description: '',
  price,
  category: cat,
  imageKey: null,
  ...extra,
})

const regular = {
  categories: [category('starters', 'Förrätter'), category('mains', 'Varmrätter'), category('desserts', 'Efterrätter'), category('drinks', 'Drycker'), category('c1', 'Dagens lunch'), category('x', 'Smått och gott')],
  items: [
    item('m1', 'Burrata', 'starters', 135, { imageKey: 'menu-images/b.jpg', imageFocus: { x: 30, y: 70 } }),
    item('m2', 'Toast Skagen', 'starters', 145),
    item('m3', 'Grillad lax', 'mains', 245),
    item('m4', 'Pannbiff med lök', 'mains', 215),
    item('m5', 'Kladdkaka', 'desserts', 95),
    item('m6', 'Äppelmust', 'drinks', 45),
    item('m7', 'Lättöl', 'drinks', 45),
    item('m8', 'Husets röda, glas', 'drinks', 115, { alcohol: true }),
    item('m9', 'Dagens fisk', 'c1', 135),
    item('m10', 'Mystisk rätt', 'x', 99),
  ],
}

const dish = (dishId: string, name: string, _price?: number): cateringApi.CateringDish => ({ dishId, name })
const cateringMenu: cateringApi.CateringMenu = {
  packages: [],
  dishes: [dish('d1', 'Burrata', 135), dish('d2', 'Toast Skagen', 145), dish('d3', 'Grillad lax', 245), dish('d4', 'Kladdkaka', 95), dish('d5', 'Äppelmust', 45), dish('d6', 'Lättöl', 45), dish('d7', 'Dagens fisk', 135), dish('d8', 'Finns inte i menyn', 50)],
}

// Om inget annat sägs vill gästen ha alla delar av menyn: testerna handlar då om själva valet.
const choose = (ids: string[], over: Partial<Choice> = {}): Choice => ({ ...EMPTY_CHOICE, wanted: new Set(GROUPS.map((g) => g.role)), picked: new Set(ids), ...over })

describe('roleOfCategory', () => {
  it('knows courses and drinks by the heading the restaurant gave the category', () => {
    expect(roleOfCategory('Förrätter')).toBe('starter')
    expect(roleOfCategory('Efterrätter')).toBe('dessert')
    expect(roleOfCategory('Desserter')).toBe('dessert')
    expect(roleOfCategory('Drycker')).toBe('drink')
    expect(roleOfCategory('Läsk')).toBe('drink')
    expect(roleOfCategory('Öl & vin')).toBe('drink')
    expect(roleOfCategory('Varmrätter')).toBe('main')
    expect(roleOfCategory('Dagens lunch')).toBe('main')
    expect(roleOfCategory('Kolgrill')).toBe('main')
  })

  it('does not take a word that merely contains vin or öl for a drink', () => {
    expect(roleOfCategory('Svin')).toBe('other')
    expect(roleOfCategory('Kötträtter')).toBe('other')
  })

  it('leaves what it cannot place as "other" (a group of its own that is counted like the rest) instead of guessing', () => {
    expect(roleOfCategory('')).toBe('other')
    expect(roleOfCategory('Smått och gott')).toBe('other')
    expect(roleOfCategory('Sidorätter')).toBe('other')
  })
})

describe('buildUnits', () => {
  it("uses the restaurant's catering menu and takes sort and photo from the regular dish with the same name", () => {
    const units = buildUnits(cateringMenu, regular)
    const byName = (n: string) => units.find((u) => u.name === n)!
    expect(byName('Burrata')).toMatchObject({ id: 'd:d1', kind: 'dish', role: 'starter', photo: { imageKey: 'menu-images/b.jpg', imageFocus: { x: 30, y: 70 } } })
    expect(byName('Grillad lax').role).toBe('main')
    expect(byName('Kladdkaka').role).toBe('dessert')
    expect(byName('Äppelmust').role).toBe('drink')
    expect(byName('Dagens fisk').role).toBe('main')
    // utan träff i vanliga menyn: "övrigt", inget foto
    expect(byName('Finns inte i menyn')).toMatchObject({ role: 'other', photo: undefined })
    expect(units.every((u) => u.kind === 'dish')).toBe(true)
  })

  it("takes the photo from the catering dish itself first, then from the regular dish with the same name", () => {
    const own = { imageKey: 'menu-images/catering.jpg', imageFocus: { x: 10, y: 20 } }
    const units = buildUnits(
      { packages: [], dishes: [{ ...dish('d1', 'Burrata'), ...own }, { ...dish('d8', 'Finns inte i menyn'), ...own }, { ...dish('d2', 'Toast Skagen'), imageKey: null }] },
      regular,
    )
    const byName = (n: string) => units.find((u) => u.name === n)!
    // eget foto vinner över vanliga menyns (b.jpg)
    expect(byName('Burrata').photo).toEqual({ imageKey: 'menu-images/catering.jpg', imageFocus: { x: 10, y: 20 } })
    // ingen träff i vanliga menyn: ändå ett foto, och rätten är "övrigt"
    expect(byName('Finns inte i menyn')).toMatchObject({ role: 'other', photo: { imageKey: 'menu-images/catering.jpg' } })
    // utan eget foto och utan foto i vanliga menyn: inget foto (och ingen tom ruta)
    expect(byName('Toast Skagen').photo).toBeUndefined()
  })

  it('goes by the standard category id even when the restaurant renamed the heading', () => {
    const renamed = { ...regular, categories: [category('starters', 'Smått'), ...regular.categories.slice(1)] }
    const units = buildUnits(cateringMenu, renamed)
    expect(units.find((u) => u.name === 'Burrata')!.role).toBe('starter')
  })

  it('makes every dish "other" when the regular menu could not be read, so nothing is placed in the wrong group', () => {
    const units = buildUnits(cateringMenu, { items: [], categories: [] })
    expect(units.every((u) => u.role === 'other')).toBe(true)
  })

  it('lists packages first, with the names of their dishes', () => {
    const units = buildUnits(
      { ...cateringMenu, packages: [{ packageId: 'p1', name: 'Buffé', dishIds: ['d1', 'd3', 'saknas'], minGuests: 20 }] },
      regular,
    )
    expect(units[0]).toMatchObject({ id: 'p:p1', kind: 'package', role: 'package', minGuests: 20, includes: ['Burrata', 'Grillad lax'] })
  })

  it('falls back on the regular menu without alcohol while the restaurant has no catering menu', () => {
    const units = buildUnits({ dishes: [], packages: [] }, regular)
    expect(units.every((u) => u.kind === 'menu')).toBe(true)
    expect(units.map((u) => u.name)).not.toContain('Husets röda, glas')
    expect(units.find((u) => u.name === 'Pannbiff med lök')).toMatchObject({ id: 'm:m4', role: 'main' })
  })
})

describe('quantities', () => {
  const units = buildUnits(cateringMenu, regular)
  const id = (name: string) => units.find((u) => u.name === name)!.id

  it('adds five portions to each pick when the guests are split over several: 20 guests and two starters give 15 + 15, not 10 + 10', () => {
    expect(EXTRA_PORTIONS).toBe(5)
    const q = quantities(units, choose([id('Burrata'), id('Toast Skagen')]), 20)
    expect([q.get(id('Burrata')), q.get(id('Toast Skagen'))]).toEqual([15, 15])
  })

  it('a single pick in a group is not split and gets no extra: one portion per guest', () => {
    const q = quantities(units, choose([id('Burrata'), id('Grillad lax'), id('Kladdkaka')]), 30)
    expect(q.get(id('Burrata'))).toBe(30)
    expect(q.get(id('Grillad lax'))).toBe(30)
    expect(q.get(id('Kladdkaka'))).toBe(30)
  })

  it('splits the guests over the picks, then adds the extra to each: 30 guests and two starters give 20 + 20', () => {
    const q = quantities(units, choose([id('Burrata'), id('Toast Skagen'), id('Grillad lax'), id('Kladdkaka')]), 30)
    expect([q.get(id('Burrata')), q.get(id('Toast Skagen'))]).toEqual([20, 20])
    expect(q.get(id('Grillad lax'))).toBe(30)
  })

  it('gives the first dishes the rest of the split, and the extra on top of that', () => {
    const q = quantities(units, choose([id('Burrata'), id('Toast Skagen')]), 31)
    expect([q.get(id('Burrata')), q.get(id('Toast Skagen'))]).toEqual([21, 20])
  })

  it('works per group: two starters share the guests, the single main and dessert each get every guest', () => {
    const q = quantities(units, choose([id('Burrata'), id('Toast Skagen'), id('Grillad lax'), id('Kladdkaka')]), 20)
    expect([q.get(id('Burrata')), q.get(id('Toast Skagen'))]).toEqual([15, 15])
    expect(q.get(id('Grillad lax'))).toBe(20)
    expect(q.get(id('Kladdkaka'))).toBe(20)
  })

  it('never gives a dish more portions than there are guests', () => {
    const q = quantities(units, choose([id('Burrata'), id('Toast Skagen')]), 6)
    expect([q.get(id('Burrata')), q.get(id('Toast Skagen'))]).toEqual([6, 6])
    for (const guests of [1, 2, 5, 9, 10]) {
      const small = quantities(units, choose([id('Burrata'), id('Toast Skagen')]), guests)
      for (const v of small.values()) expect(v).toBeLessThanOrEqual(guests)
    }
  })

  it('gives each pick at least one portion when there are more picks than guests', () => {
    const q = quantities(units, choose([id('Burrata'), id('Toast Skagen')]), 1)
    expect([...q.values()]).toEqual([1, 1])
  })

  it('has no quantities before the number of guests is filled in, or for what is not picked', () => {
    expect(quantities(units, choose([id('Burrata')]), 0).size).toBe(0)
    expect(quantities(units, choose([]), 30).size).toBe(0)
  })

  it('drinks, one of each per guest: 30 cola and 30 fanta for 30 guests', () => {
    const q = quantities(units, choose([id('Äppelmust'), id('Lättöl')]), 30)
    expect([q.get(id('Äppelmust')), q.get(id('Lättöl'))]).toEqual([30, 30])
  })

  it('"other" is counted like the other groups: a single pick gets every guest, several share them with the extra', () => {
    expect(quantities(units, choose([id('Finns inte i menyn')]), 30).get(id('Finns inte i menyn'))).toBe(30)
    const withTwo = buildUnits({ ...cateringMenu, dishes: [...cateringMenu.dishes, dish('d9', 'Sidorätt två')] }, regular)
    const other = (name: string) => withTwo.find((u) => u.name === name)!.id
    const q = quantities(withTwo, choose([other('Finns inte i menyn'), other('Sidorätt två')]), 30)
    expect([q.get(other('Finns inte i menyn')), q.get(other('Sidorätt två'))]).toEqual([20, 20])
  })

  it('never takes a quantity from the guest: the only input is what is picked', () => {
    // Choice har bara delar och val: inget antal per dryck och inget antal per övrig rätt.
    expect(Object.keys(EMPTY_CHOICE).sort()).toEqual(['picked', 'wanted'])
  })

  it("counts only the parts of the menu the guest wants: a part that is not wanted is left out even if something is picked in it", () => {
    const picks = [id('Burrata'), id('Grillad lax'), id('Kladdkaka'), id('Äppelmust')]
    // bara varmrätt och dryck önskas: förrätten och efterrätten räknas inte
    const q = quantities(units, choose(picks, { wanted: new Set(['main', 'drink'] as const) }), 30)
    expect([...q.keys()].sort()).toEqual([id('Grillad lax'), id('Äppelmust')].sort())
    // inget önskat alls: ingen mängd, hur mycket som än är valt
    expect(quantities(units, choose(picks, { wanted: new Set() }), 30).size).toBe(0)
    // önskas delen igen är valet kvar
    expect(quantities(units, choose(picks), 30).size).toBe(4)
  })

  it('"other" only counts when that part is wanted', () => {
    const pick = [id('Finns inte i menyn')]
    expect(quantities(units, choose(pick, { wanted: new Set(['main'] as const) }), 30).size).toBe(0)
    expect(quantities(units, choose(pick, { wanted: new Set(['other'] as const) }), 30).size).toBe(1)
  })

  it('keeps every quantity within what the server accepts', () => {
    const q = quantities(units, choose([id('Äppelmust'), id('Burrata'), id('Toast Skagen')]), 9000)
    expect(Math.max(...q.values())).toBe(5000)
  })

  it('splits guests over picked packages like over dishes, with the same extra', () => {
    const withPackages = buildUnits({ ...cateringMenu, packages: [{ packageId: 'p1', name: 'A', dishIds: [] }, { packageId: 'p2', name: 'B', dishIds: [] }] }, regular)
    const q = quantities(withPackages, choose(['p:p1', 'p:p2']), 40)
    expect([q.get('p:p1'), q.get('p:p2')]).toEqual([25, 25])
    expect(quantities(withPackages, choose(['p:p1']), 40).get('p:p1')).toBe(40)
  })
})

describe('selectionFields', () => {
  const units = buildUnits(cateringMenu, regular)
  it("builds what the quote and the request take, with only the parts that have content, and nothing when nothing is chosen", () => {
    const qty = new Map([
      ['d:d1', 15],
      ['d:d5', 30],
    ])
    expect(selectionFields(units, qty, 30)).toEqual({
      guests: 30,
      dishes: [
        { dishId: 'd1', quantity: 15 },
        { dishId: 'd5', quantity: 30 },
      ],
    })
    expect(selectionFields(units, new Map(), 30)).toBeNull()
  })

  it('sends a regular-menu pick as items, and a package as packages', () => {
    const fallback = buildUnits({ dishes: [], packages: [] }, regular)
    expect(selectionFields(fallback, new Map([['m:m4', 12]]), 12)).toEqual({ guests: 12, items: [{ menuItemId: 'm4', quantity: 12 }] })
    const pk = buildUnits({ dishes: [], packages: [{ packageId: 'p1', name: 'A', dishIds: [] }] }, regular)
    expect(selectionFields(pk, new Map([['p:p1', 12]]), 12)).toEqual({ guests: 12, packages: [{ packageId: 'p1', quantity: 12 }] })
  })
})

describe('no prices, approxOre and the note', () => {
  const units = buildUnits(cateringMenu, regular)
  it('never carries a per-dish price (guests see totals only)', () => {
    expect(units.every((u) => !('price' in u))).toBe(true)
  })

  it('rounds to the nearest 100 kr and never shows a positive amount as 0 kr', () => {
    expect(approxOre(570000)).toBe(570000)
    expect(approxOre(574999)).toBe(570000)
    expect(approxOre(575000)).toBe(580000)
    expect(approxOre(4000)).toBe(10000)
    expect(approxOre(0)).toBe(0)
    expect(approxOre(-575000)).toBe(-580000)
  })

  it('has a note that says the amounts are an estimate made by the site, and it fits next to the guest text', () => {
    expect(ESTIMATE_NOTE).toContain('uppskattning')
    expect(ESTIMATE_NOTE).toContain('fem portioner extra')
    expect(ESTIMATE_NOTE.length).toBeLessThanOrEqual(200)
  })
})
