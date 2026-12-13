import { useEffect, useId, useRef, useState } from 'react'
import type { InputHTMLAttributes, KeyboardEvent } from 'react'
import { MIN_QUERY_LENGTH, searchAddresses } from './addressSearch'
import type { AddressSuggestion } from './addressSearch'

/**
 * Gatuadressen i cateringformuläret med förslag medan gästen skriver (addressSearch.ts). Väljer gästen ett förslag fylls
 * gatan, postnumret och orten i åt hen. Fältet är en vanlig kombinationsruta (ARIA 1.2): piltangenterna flyttar i listan,
 * Enter väljer, Escape stänger, ett tryck på en rad väljer den. Inga förslag (för kort text, ingen träff, tjänsten går inte att
 * nå) är samma fält som förut.
 *
 * Listan ligger bredvid etiketten, inte i den: ett tryck inuti en etikett ger fokus till fältet och skulle stänga listan.
 */

const DEBOUNCE_MS = 350

export default function AddressField({
  label,
  value,
  near,
  inputProps,
  onType,
  onPick,
}: {
  label: string
  value: string
  /** Restaurangen: träffar nära den kommer först. */
  near: { lat: number; lon: number }
  /** id, aria-invalid och aria-describedby från formuläret. */
  inputProps: InputHTMLAttributes<HTMLInputElement>
  /** Gästen skriver (inte när ett förslag väljs). */
  onType: (value: string) => void
  onPick: (suggestion: AddressSuggestion) => void
}) {
  const listId = useId()
  const { lat, lon } = near
  const optionId = (i: number) => `${listId}-o${i}`
  // Det gästen skrivit sedan förra valet: förslag söks bara på det, aldrig på en adress som just fyllts i.
  const [typed, setTyped] = useState('')
  const [items, setItems] = useState<AddressSuggestion[]>([])
  const [active, setActive] = useState(-1)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const cache = useRef(new Map<string, AddressSuggestion[]>())

  const query = typed.trim()
  const searchable = query.length >= MIN_QUERY_LENGTH

  useEffect(() => {
    if (!searchable) return undefined
    const ctrl = new AbortController()
    const key = query.toLowerCase()
    // En paus efter sista tecknet: ett anrop per ord, inte per bokstav. Ett nytt tecken avbryter det gamla anropet.
    // Det som redan sökts finns i minnet och visas utan nytt anrop. Listan sätts alltid i svaret, aldrig direkt i effekten.
    const timer = window.setTimeout(
      () => {
        const cached = cache.current.get(key)
        ;(cached ? Promise.resolve(cached) : searchAddresses(query, { lat, lon }, ctrl.signal))
          .then((found) => {
            cache.current.set(key, found)
            setItems(found)
            setActive(-1)
          })
          .catch(() => {
            if (!ctrl.signal.aborted) setItems([])
          })
      },
      cache.current.has(key) ? 0 : DEBOUNCE_MS,
    )
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [query, searchable, lat, lon])

  // För kort text (eller efter ett val) visas inga förslag, även om de förra ligger kvar i minnet.
  const shown = searchable ? items : []
  const open = focused && !dismissed && shown.length > 0

  const pick = (suggestion: AddressSuggestion) => {
    onPick(suggestion)
    setTyped('')
    setItems([])
    setActive(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const n = shown.length
    if (e.key === 'ArrowDown' && n > 0) {
      e.preventDefault()
      setDismissed(false)
      setActive((i) => (open ? (i + 1) % n : 0))
    } else if (e.key === 'ArrowUp' && n > 0) {
      e.preventDefault()
      setDismissed(false)
      setActive((i) => (open ? (i <= 0 ? n - 1 : i - 1) : n - 1))
    } else if (e.key === 'Enter' && open && active >= 0) {
      // Enter väljer förslaget i stället för att skicka formuläret.
      e.preventDefault()
      pick(shown[active])
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      setDismissed(true)
    } else if (e.key === 'Tab') {
      setDismissed(true)
    }
  }

  return (
    <div className="address-field">
      <label className="booking-field">
        {label}
        <input
          {...inputProps}
          // "off": webbläsarens egen adresslista skulle annars ligga över vår.
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
          value={value}
          onChange={(e) => {
            onType(e.target.value)
            setTyped(e.target.value)
            setDismissed(false)
            setActive(-1)
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </label>
      {/* Adresser är namn: de översätts aldrig. Listan finns alltid i sidan (tom när den är stängd) så att aria-controls pekar rätt. */}
      <ul className="address-suggest" id={listId} role="listbox" aria-label="Adressförslag" translate="no" hidden={!open}>
        {open &&
          shown.map((s, i) => (
            <li
              key={s.key}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              className={`address-option${i === active ? ' is-active' : ''}`}
              // Fältet behåller fokus när en rad trycks på, så att listan inte stängs innan valet görs.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
            >
              <span className="address-main">{s.street}</span>
              <span className="address-sub">{s.postalCode ? `${s.postalCode} ${s.city}` : s.city}</span>
            </li>
          ))}
      </ul>
      <span className="sr-only" role="status">
        {open ? 'Adressförslag finns. Använd pil upp och pil ned, och Enter för att välja.' : ''}
      </span>
    </div>
  )
}
