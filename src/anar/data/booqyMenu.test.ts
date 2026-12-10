import { describe, expect, it } from 'vitest'
import { descriptionParts, isLunchCategory, lunchTitle, pageOfCategory, priceText, sectionsForPage, upperFirst, varietyList } from './booqyMenu'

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

  it('visar glas/flaska som två priser och sorter som lista', () => {
    const wine = item({ price: 89, options: [{ name: 'Storlek', required: true, maxChoices: 1, choices: [{ name: 'Glas', price: 0 }, { name: 'Flaska', price: 270 }] }] })
    expect(priceText(wine)).toBe('89 / 359 kr')
    const soda = item({ price: 25, options: [{ name: 'Sort', required: true, maxChoices: 1, choices: [{ name: 'Fanta', price: 0 }] }] })
    expect(priceText(soda)).toBe('25 kr')
    expect(varietyList(soda)).toEqual(['Fanta'])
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

  it('writes a category name with a capital first letter for display, and leaves the rest as the restaurant wrote it', () => {
    expect(upperFirst('veckans erbjudande')).toBe('Veckans erbjudande')
    expect(upperFirst('kebab')).toBe('Kebab')
    expect(upperFirst('Varmrätter')).toBe('Varmrätter')
    expect(upperFirst('ägg & bacon')).toBe('Ägg & bacon')
    expect(upperFirst('')).toBe('')
    expect(upperFirst(undefined)).toBe('')
  })
})
