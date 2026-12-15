import { describe, expect, it } from 'vitest'
import {
  buildSections,
  categoryIntro,
  descriptionParts,
  hasPricedOptions,
  isLunchCategory,
  lunchTitle,
  pageOfCategory,
  pagesWithDishes,
  priceText,
  sectionsForPage,
  upperFirst,
} from './booqyMenu'

const item = (over: Record<string, unknown> = {}) => ({
  menuItemId: 'x',
  name: 'Rätt',
  description: '',
  price: 100,
  category: 'c',
  imageKey: null,
  ...over,
})

describe('booqyMenu', () => {
  it('lägger kategorierna på rätt sida efter namnet', () => {
    expect(pageOfCategory('Dagens lunch: Kabab')).toBe('dagens')
    expect(pageOfCategory('Kolgrill')).toBe('kolgrill')
    expect(pageOfCategory('Rött vin')).toBe('drink')
    expect(pageOfCategory('Öl & cider')).toBe('drink')
    expect(pageOfCategory('Shots')).toBe('drink')
    expect(pageOfCategory('Traditionella drycker')).toBe('meny')
    expect(pageOfCategory('Förrätter')).toBe('meny')
  })

  it('tar bort "Dagens lunch:" ur rubriken', () => {
    expect(lunchTitle('Dagens lunch: Klassiska varmrätter')).toBe('Klassiska varmrätter')
  })

  it('gör "Dagens lunch Buffe" och "Lunch buffe" till rubriken "Buffe" under sidans rubrik Lunch buffe', () => {
    expect(lunchTitle('Dagens lunch Buffe')).toBe('Buffe')
    expect(lunchTitle('Lunch buffe')).toBe('Buffe')
    expect(lunchTitle('lunch buffe')).toBe('Buffe')
  })

  it('låter ett namn som bara råkar börja på lunch vara som det är, och behåller namnet när inget blir kvar', () => {
    expect(lunchTitle('Lunchmeny')).toBe('Lunchmeny')
    expect(lunchTitle('Dagens lunch')).toBe('Dagens lunch')
    expect(lunchTitle('Lunch')).toBe('Lunch')
  })

  it('känner igen lunchkategorin under båda namnen, men inte andra kategorier', () => {
    expect(isLunchCategory('Dagens lunch Buffe')).toBe(true)
    expect(isLunchCategory('Lunch buffe')).toBe(true)
    expect(isLunchCategory('Dagens lunch: Kabab')).toBe(true)
    expect(isLunchCategory('Förrätter')).toBe(false)
    expect(isLunchCategory('veckans erbjudande')).toBe(false)
  })

  it('visar inga tillval på menyn: glas/flaska blir "från" det lägsta priset, och sorter utan pris ändrar inget', () => {
    const wine = item({ price: 89, options: [{ name: 'Storlek', required: true, maxChoices: 1, choices: [{ name: 'Glas', price: 0 }, { name: 'Flaska', price: 270 }] }] })
    expect(priceText(wine)).toBe('från 89 kr')
    expect(hasPricedOptions(wine)).toBe(true)
    const soda = item({ price: 25, options: [{ name: 'Sort', required: true, maxChoices: 1, choices: [{ name: 'Fanta', price: 0 }] }] })
    expect(priceText(soda)).toBe('25 kr')
    expect(hasPricedOptions(soda)).toBe(false)
  })

  it('tar det lägsta priset också när grundpriset är noll och tillvalen bär priset, och skriver ören med komma', () => {
    const sized = item({ price: 0, options: [{ name: 'Storlek', required: true, maxChoices: 1, choices: [{ name: 'Liten', price: 89 }, { name: 'Stor', price: 119 }] }] })
    expect(priceText(sized)).toBe('från 89 kr')
    expect(priceText(item({ price: 12.5 }))).toBe('12,50 kr')
  })

  it('ger ingen pristext för en rätt utan pris, och en rätt utan tillval visar bara sitt pris', () => {
    expect(priceText(item({ price: 0 }))).toBe('')
    expect(priceText(item({ price: 195 }))).toBe('195 kr')
    expect(priceText(item({ price: 195, options: [] }))).toBe('195 kr')
  })

  it('has no varietyList any more (the bullet list of options is gone from the menus)', async () => {
    const menu = await import('./booqyMenu')
    expect('varietyList' in menu).toBe(false)
    expect(categoryIntro('Rött vin')).toEqual([])
    expect(categoryIntro('Öl & cider')).toEqual(['Flaska 330 ml'])
  })

  it('gör sista raden i beskrivningen till en not', () => {
    expect(descriptionParts(item({ description: 'Text.\nNot.' }))).toEqual({ text: ['Text.'], note: 'Not.' })
    expect(descriptionParts(item({ description: 'Bara text.' }))).toEqual({ text: ['Bara text.'], note: null })
  })

  it('Drinkmeny visar Drycker och drinkkategorierna, Meny behåller Drycker', () => {
    const sec = (id: string, name: string) => ({ id, name, page: pageOfCategory(name), items: [item()] })
    const all = [sec('1', 'Förrätter'), sec('2', 'Drycker'), sec('3', 'Traditionella drycker'), sec('4', 'Rött vin'), sec('5', 'Kolgrill')]

    expect(sectionsForPage(all, 'drink').map((s: { name: string }) => s.name)).toEqual(['Drycker', 'Traditionella drycker', 'Rött vin'])
    expect(sectionsForPage(all, 'meny').map((s: { name: string }) => s.name)).toEqual(['Förrätter', 'Drycker', 'Traditionella drycker'])
  })

  describe('a category with no dishes is not there at all', () => {
    const categories = [
      { categoryId: 'lunch', name: 'Dagens lunch Buffe' },
      { categoryId: 'starters', name: 'Förrätter' },
      { categoryId: 'mains', name: 'Varmrätter' },
      { categoryId: 'drinks', name: 'Drycker' },
      { categoryId: 'wk', name: 'veckans erbjudande' },
    ]

    it('leaves out every category without a dish, so it is no choice in the pickers and has no heading', () => {
      const sections = buildSections([item({ menuItemId: 'a', category: 'mains' }), item({ menuItemId: 'b', category: 'drinks' })], categories)
      expect(sections.map((s: { name: string }) => s.name)).toEqual(['Varmrätter', 'Drycker'])
    })

    it('keeps dishes in a category that Booqy did not send, under "Övrigt"', () => {
      const sections = buildSections([item({ menuItemId: 'a', category: 'unknown' })], categories)
      expect(sections.map((s: { name: string }) => s.name)).toEqual(['Övrigt'])
    })

    it('says that a page has nothing to show when all its categories are empty', () => {
      // Lunchkategorin finns i Booqy men har inga rätter, och det finns inga drinkar: bara Meny har något
      const pages = pagesWithDishes(buildSections([item({ category: 'mains' })], categories))
      expect(pages).toEqual({ meny: true, drink: false, dagens: false, kolgrill: false })
    })

    it('has Lunch buffe when the lunch category has a dish, and Drinkmeny when there is a drink category or Drycker with a dish', () => {
      expect(pagesWithDishes(buildSections([item({ category: 'lunch' })], categories)).dagens).toBe(true)
      expect(pagesWithDishes(buildSections([item({ category: 'drinks' })], categories)).drink).toBe(true)
      const wine = [...categories, { categoryId: 'wine', name: 'Rött vin' }]
      expect(pagesWithDishes(buildSections([item({ category: 'wine' })], wine)).drink).toBe(true)
    })

    it('has nothing at all for a menu without dishes', () => {
      expect(pagesWithDishes(buildSections([], categories))).toEqual({ meny: false, drink: false, dagens: false, kolgrill: false })
    })
  })

  it('writes a category name with a capital first letter for display, and leaves the rest as the restaurant wrote it', () => {
    expect(upperFirst('veckans erbjudande')).toBe('Veckans erbjudande')
    expect(upperFirst('kebab')).toBe('Kebab')
    expect(upperFirst('Varmrätter')).toBe('Varmrätter')
    expect(upperFirst('ägg & bacon')).toBe('Ägg & bacon')
    expect(upperFirst('')).toBe('')
    expect(upperFirst(undefined)).toBe('')
  })
})
