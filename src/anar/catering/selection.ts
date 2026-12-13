import type { MenuCategoryEntry, PublicMenuItem, cateringApi } from '@bookingsystemadvancedorg/site-kit'

/**
 * Cateringvalet: gästen kryssar i rätter och drycker, och mängden per rätt
 * räknas ut åt dem (visas inte, ägaren 2026-12-02: gästen väljer aldrig antal).
 * Här finns bara logiken, utan React, så att den går att testa för sig.
 * CateringBuilder.tsx ritar och skickar.
 */

/** Vilken sorts rätt: styr hur mängden räknas ut. */
export type Role = 'starter' | 'main' | 'dessert' | 'drink' | 'package' | 'other'

/** Något gästen kan välja: en cateringrätt, ett paket eller (innan cateringmenyn är upplagd) en rätt ur vanliga menyn. */
export interface Unit {
  /** Nyckel i valet: d:<dishId>, m:<menuItemId> eller p:<packageId>. */
  id: string
  kind: 'dish' | 'menu' | 'package'
  name: string
  description?: string
  role: Role
  allergens?: string[]
  dietary?: string[]
  /** Paketets rätter, för visning. */
  includes?: string[]
  minGuests?: number
  /** Rättens foto: cateringrättens eget, annars vanliga menyns rätt med samma namn. */
  photo?: { imageKey: string | null; imageFocus?: { x: number; y: number } | null }
}

export interface Choice {
  /**
   * Vilka delar av menyn gästen vill ha (förrätt, varmrätt, efterrätt, dryck, ...).
   * Bara rätter i dessa delar räknas med och visas: tas en del bort ligger gästens val
   * i den kvar, och kommer tillbaka om delen väljs igen.
   */
  wanted: ReadonlySet<Role>
  /** Det gästen kryssat: paket, förrätter, varmrätter, efterrätter, drycker och övrigt. Inget antal anges. */
  picked: ReadonlySet<string>
}

export const EMPTY_CHOICE: Choice = { wanted: new Set(), picked: new Set() }

/** Servern tar högst så här många av en rätt (samma gräns som kitets antalsfält). */
export const MAX_QUANTITY = 5000

/** Standardkategorierna i Booqy: id:t följer med även om restaurangen döper om rubriken. */
const ROLE_OF_CATEGORY_ID: Record<string, Role> = {
  starters: 'starter',
  mains: 'main',
  desserts: 'dessert',
  drinks: 'drink',
}

/**
 * Vilken sorts rätt en kategori är, av rubriken restaurangen gett den.
 * Cateringmenyn i Booqy har inga kategorier, så de hämtas från vanliga menyn.
 * Det som inte känns igen blir "övrigt", en egen grupp som räknas som de andra
 * (en portion per gäst, delad på valen): hellre det än en gissning om sorten.
 */
export function roleOfCategory(name: string): Role {
  const n = name.toLowerCase()
  if (/förrätt/.test(n)) return 'starter'
  if (/efterrätt|dessert/.test(n)) return 'dessert'
  // öl och vin som hela ord, så att t.ex. "Svin" inte räknas som dryck
  if (/dryck|drink|läsk|cocktail|(^|[^\p{L}])(öl|vin)($|[^\p{L}])/u.test(n)) return 'drink'
  if (/sido|tillbehör|tillval/.test(n)) return 'other'
  if (/varmrätt|huvudrätt|klassisk|helgens|dagens|lunch|kabab|kebab|kolgrill|grillrätt|meny/.test(n)) return 'main'
  return 'other'
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Det gästen kan välja bland. Har restaurangen en cateringmeny (rätter och/eller
 * paket) används den, med sort och foto från vanliga menyns rätt med samma
 * namn. Annars används vanliga menyn (utan alkohol), som i kitets eget formulär.
 */
export function buildUnits(
  menu: cateringApi.CateringMenu,
  regular: { items: PublicMenuItem[]; categories: MenuCategoryEntry[] },
): Unit[] {
  const categoryName = new Map(regular.categories.map((c) => [c.categoryId, c.name]))
  const roleOf = (i: PublicMenuItem): Role =>
    ROLE_OF_CATEGORY_ID[i.category] ?? roleOfCategory(categoryName.get(i.category) ?? '')
  const byName = new Map(regular.items.map((i) => [norm(i.name), i]))
  const photoOf = (i: { imageKey?: string | null; imageFocus?: { x: number; y: number } | null } | undefined): Unit['photo'] =>
    i?.imageKey ? { imageKey: i.imageKey, imageFocus: i.imageFocus ?? null } : undefined

  const units: Unit[] = []
  const dishName = new Map(menu.dishes.map((d) => [d.dishId, d.name]))

  for (const p of menu.packages) {
    units.push({
      id: `p:${p.packageId}`,
      kind: 'package',
      name: p.name,
      description: p.description,
      role: 'package',
      minGuests: p.minGuests,
      includes: p.dishIds.map((id) => dishName.get(id)).filter((n): n is string => Boolean(n)),
    })
  }

  if (menu.dishes.length > 0 || menu.packages.length > 0) {
    for (const d of menu.dishes) {
      const match = byName.get(norm(d.name))
      units.push({
        id: `d:${d.dishId}`,
        kind: 'dish',
        name: d.name,
        description: d.description,
        role: match ? roleOf(match) : 'other',
        allergens: d.allergens,
        dietary: d.dietary,
        // Cateringrättens eget foto först (Booqy ger det i cateringmenyn), annars vanliga menyns rätt med samma namn.
        photo: photoOf(d) ?? photoOf(match),
      })
    }
  } else {
    for (const i of regular.items.filter((it) => !it.alcohol)) {
      units.push({
        id: `m:${i.menuItemId}`,
        kind: 'menu',
        name: i.name,
        description: i.description,
        role: roleOf(i),
        allergens: i.allergens,
        photo: photoOf(i),
      })
    }
  }
  return units
}

/** Grupperna i den ordning de visas, med rubriker som på Anars menysidor. */
export const GROUPS: { role: Role; title: string }[] = [
  { role: 'package', title: 'Paket' },
  { role: 'starter', title: 'Förrätter' },
  { role: 'main', title: 'Varmrätter' },
  { role: 'dessert', title: 'Efterrätter' },
  { role: 'drink', title: 'Drycker' },
  { role: 'other', title: 'Övrigt' },
]

/**
 * Så många portioner extra får varje val när gästerna delas på flera val i en
 * grupp (ägaren 2026-11-30): 20 gäster och två förrätter blir 15 + 15 i stället
 * för 10 + 10, så att det räcker även när gästerna väljer olika. Ett enda val i
 * gruppen delas inte och får ingen extra: det är en portion per gäst.
 */
export const EXTRA_PORTIONS = 5

/**
 * Mängden per vald enhet, utan att gästen anger något. Paket, förrätt, varmrätt,
 * efterrätt och övrigt: en portion per gäst och grupp. Väljs ett enda i gruppen
 * får det alla gäster. Väljs flera delas gästerna på dem (blir det rest får de
 * första en extra) och varje val får dessutom EXTRA_PORTIONS, dock aldrig fler än
 * antalet gäster (ingen rätt behöver fler portioner än det finns gäster).
 * Drycker: en av varje vald dryck per gäst. Enheter utan mängd utelämnas.
 */
export function quantities(units: readonly Unit[], choice: Choice, guests: number): Map<string, number> {
  const out = new Map<string, number>()
  if (!(guests > 0)) return out

  // En del av menyn som gästen inte vill ha räknas inte med, även om något är valt i den.
  const wants = (role: Role) => choice.wanted.has(role)

  for (const role of ['package', 'starter', 'main', 'dessert', 'other'] as const) {
    if (!wants(role)) continue
    const picked = units.filter((u) => u.role === role && choice.picked.has(u.id))
    const n = picked.length
    if (n === 0) continue
    if (n === 1) {
      out.set(picked[0].id, Math.min(MAX_QUANTITY, guests))
      continue
    }
    // Fler val än gäster: en portion vardera hellre än att ett valt val försvinner ur kalkylen.
    const base = Math.max(1, Math.floor(guests / n))
    const rest = guests >= n ? guests % n : 0
    picked.forEach((u, i) => out.set(u.id, Math.min(MAX_QUANTITY, guests, base + (i < rest ? 1 : 0) + EXTRA_PORTIONS)))
  }
  for (const u of wants('drink') ? units.filter((x) => x.role === 'drink' && choice.picked.has(x.id)) : []) {
    out.set(u.id, Math.min(MAX_QUANTITY, guests))
  }
  return out
}

/** Valet i den form kitets /catering/quote och /catering/requests tar emot (bara de delar som har innehåll). */
export function selectionFields(
  units: readonly Unit[],
  qty: ReadonlyMap<string, number>,
  guests: number,
): Pick<cateringApi.QuoteInput, 'guests' | 'packages' | 'dishes' | 'items'> | null {
  const packages: NonNullable<cateringApi.QuoteInput['packages']> = []
  const dishes: NonNullable<cateringApi.QuoteInput['dishes']> = []
  const items: NonNullable<cateringApi.QuoteInput['items']> = []
  for (const u of units) {
    const quantity = qty.get(u.id)
    if (!quantity) continue
    const ref = u.id.slice(2)
    if (u.kind === 'package') packages.push({ packageId: ref, quantity })
    else if (u.kind === 'dish') dishes.push({ dishId: ref, quantity })
    else items.push({ menuItemId: ref, quantity })
  }
  if (packages.length + dishes.length + items.length === 0) return null
  return {
    guests,
    ...(packages.length ? { packages } : {}),
    ...(dishes.length ? { dishes } : {}),
    ...(items.length ? { items } : {}),
  }
}

/**
 * Avrundat till närmaste 100 kr (öre in och ut): kalkylen visar en ungefärlig
 * siffra, inte det som räknats ut per rätt. Ett belopp över noll blir aldrig 0 kr.
 */
export const approxOre = (ore: number): number =>
  ore > 0 ? Math.max(10000, Math.round(ore / 10000) * 10000) : ore < 0 ? -approxOre(-ore) : 0

/** Följer med förfrågan: mängderna är sajtens uppskattning, inte något gästen valt, så att restaurangen inte tror det. */
export const ESTIMATE_NOTE =
  'Antal portioner per rätt är en uppskattning som sajten räknat ut: gästerna delas på de valda rätterna i varje grupp med fem portioner extra per rätt när det är flera, och drycker räknas en per gäst.'
