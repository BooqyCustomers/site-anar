import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { cateringApi, useKeepTerms } from '@bookingsystemadvancedorg/site-kit'
import DishPhotoZoom from '../components/DishPhotoZoom'
import { GROUPS } from './selection'
import type { Choice, Role, Unit } from './selection'

/**
 * Valet av rätter och drycker i två steg, så att gästen slipper scrolla genom hela menyn:
 *  1. Gästen väljer vilka delar av menyn hen vill ha (förrätt, varmrätt, efterrätt, dryck, ...).
 *  2. Rätterna i de delarna visas i flikar: en del åt gången, de andra är stängda.
 * Gästen kryssar bara i vad hen vill ha, i alla delar (också drycker och "Övrigt"):
 * mängden räknas ut åt hen (selection.ts) och visas aldrig, inte heller något pris per
 * portion. Rättens foto syns bredvid och går att förstora med ett tryck (DishPhotoZoom).
 */

function Tags({ allergens, dietary }: { allergens?: string[]; dietary?: string[] }) {
  if (!allergens?.length && !dietary?.length) return null
  return (
    <span className="dish-tags">
      {dietary?.map((d) => (
        <span className="dish-tag" key={d}>
          {cateringApi.DIETARY_LABEL[d] ?? d}
        </span>
      ))}
      {allergens?.length ? (
        <span className="dish-allergens">Innehåller {allergens.map((a) => cateringApi.ALLERGEN_LABEL[a] ?? a).join(', ')}</span>
      ) : null}
    </span>
  )
}

export default function MenuPicker({
  units,
  choice,
  onChange,
}: {
  units: readonly Unit[]
  choice: Choice
  onChange: (next: Choice) => void
}) {
  const uid = useId()
  // Vilken flik som är öppen. Ändras bara av gästens klick; om delen försvinner öppnas den första som finns kvar.
  const [active, setActive] = useState<Role | null>(null)
  // Rätternas namn översätts aldrig, inte heller i "Portioner Burrata".
  useKeepTerms(units.flatMap((u) => [u.name, ...(u.includes ?? [])]))

  const available = GROUPS.filter(({ role }) => units.some((u) => u.role === role))
  const wanted = available.filter(({ role }) => choice.wanted.has(role))
  const current: Role | null = wanted.find((g) => g.role === active)?.role ?? wanted[0]?.role ?? null

  const tabId = (role: Role) => `${uid}-tab-${role}`
  const panelId = (role: Role) => `${uid}-panel-${role}`
  const countOf = (role: Role) => units.filter((u) => u.role === role && choice.picked.has(u.id)).length

  const toggle = (id: string) => {
    const picked = new Set(choice.picked)
    if (picked.has(id)) picked.delete(id)
    else picked.add(id)
    onChange({ ...choice, picked })
  }
  // Väljs en del öppnas dess flik direkt, så att gästen ser rätterna utan att leta.
  const toggleWanted = (role: Role) => {
    const next = new Set(choice.wanted)
    if (next.has(role)) next.delete(role)
    else {
      next.add(role)
      setActive(role)
    }
    onChange({ ...choice, wanted: next })
  }

  // Piltangenter flyttar mellan flikarna (som i en vanlig flikrad); i höger-till-vänster-språk är pilarna spegelvända.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const step = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : e.key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0
    let target = -1
    if (step) target = (index + step + wanted.length) % wanted.length
    else if (e.key === 'Home') target = 0
    else if (e.key === 'End') target = wanted.length - 1
    if (target < 0) return
    e.preventDefault()
    const role = wanted[target].role
    setActive(role)
    document.getElementById(tabId(role))?.focus()
  }

  const renderList = (role: Role) => {
    const items = units.filter((u) => u.role === role).sort((a, b) => a.name.localeCompare(b.name, 'sv'))
    return (
      <>
        {/* Inget antal och inget pris per portion eller gäst på sidan (ägaren 2026-11-30 och 2026-12-02): bara den ungefärliga summan i kalkylen. */}
        {role === 'package' && <p className="cb-note">Gästerna delas på de paket du väljer, med fem portioner extra av varje när du väljer flera.</p>}
        {role === 'drink' && <p className="cb-note">Mängden dryck räknas ut åt dig, utifrån antalet gäster.</p>}
        {role === 'other' && <p className="cb-note">Mängden räknas ut åt dig, utifrån antalet gäster.</p>}
        <ul className="cb-list">
          {items.map((u) => {
            const picked = choice.picked.has(u.id)
            const base = `${uid}-${u.id.replace(/\W/g, '')}`
            return (
              <li className={`cb-row${picked ? ' is-picked' : ''}`} key={u.id}>
                <label className="cb-pick booking-check">
                  <input type="checkbox" checked={picked} onChange={() => toggle(u.id)} aria-labelledby={`${base}-n`} />
                  {u.photo && <DishPhotoZoom item={u.photo} name={u.name} describedBy={`${base}-n`} />}
                  <span className="cb-text">
                    <span className="cb-head">
                      <strong id={`${base}-n`} translate="no">{u.name}</strong>
                    </span>
                    {u.description && <span className="dish-desc">{u.description}</span>}
                    {u.includes && u.includes.length > 0 && <span className="dish-desc" translate="no">{u.includes.join(' · ')}</span>}
                    {u.minGuests ? <span className="dish-desc">{`Från ${u.minGuests} gäster`}</span> : null}
                    <Tags allergens={u.allergens} dietary={u.dietary} />
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      </>
    )
  }

  if (available.length === 0) return null

  return (
    <>
      <div className="cb-want" id="cb-want" role="group" aria-labelledby={`${uid}-want`}>
        <h3 className="cb-sub" id={`${uid}-want`}>
          Vad vill du ha?
        </h3>
        <p className="cb-note">Välj vilka delar av menyn du vill ha. Därefter visas rätterna.</p>
        <div className="cb-chips">
          {available.map(({ role, title }) => {
            const on = choice.wanted.has(role)
            return (
              <label className={`cb-chip${on ? ' is-on' : ''}`} key={role}>
                <input type="checkbox" checked={on} onChange={() => toggleWanted(role)} />
                <span>{title}</span>
              </label>
            )
          })}
        </div>
      </div>

      {wanted.length > 0 && (
        <div className="cb-browse" id="cb-browse">
          <div className="cb-tabs" role="tablist" aria-label="Delar av menyn">
            {wanted.map(({ role, title }, index) => {
              const n = countOf(role)
              const selected = role === current
              return (
                <button
                  type="button"
                  role="tab"
                  key={role}
                  id={tabId(role)}
                  className={`cb-tab${selected ? ' is-active' : ''}`}
                  aria-selected={selected}
                  aria-controls={panelId(role)}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(role)}
                  onKeyDown={(e) => onTabKey(e, index)}
                >
                  <span>{title}</span>
                  {n > 0 && (
                    <>
                      {' '}
                      <span className="sr-only">Valda:</span>
                      {' '}
                      <span className="cb-tab-count">{n}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
          {wanted.map(({ role }) => (
            <div className="cb-panel" role="tabpanel" id={panelId(role)} aria-labelledby={tabId(role)} hidden={role !== current} key={role}>
              {renderList(role)}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
