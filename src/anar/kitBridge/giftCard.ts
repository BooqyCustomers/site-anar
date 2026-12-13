import { caretInFormatted, formatGiftCardCode, isInsertion, significantBefore } from '../lib/giftCardCode'

/**
 * Temporary bridge: the gift card on Beställ avhämtning (owner 2026-12-09).
 *
 * site-kit draws the gift card in the LAST checkout step ("Godkänn och betala") as a small button, "Har du ett presentkort?",
 * between two tick boxes, and the field after it (`GiftCardField`, a fixed slot, `bestall.checkout.giftcard`: the kit has no
 * setting to move it, replace it or open it from the start). The owner wants it early and easy to see, and the code with the
 * dashes put in by itself. What this does:
 *
 * 1. A box with its own field in the cart (the first step), placed after the discount code (`placeBox`, the component
 *    `EarlyGiftCard` draws into it). The code lives in memory only (nothing in the browser's storage).
 * 2. When the guest reaches the last step the bridge opens the kit's own field and puts the code in it (`syncKitField`), so
 *    the kit sends it with the order as it always did (`giftCardCode`, the order API has nothing else). The kit's field stays
 *    and can be edited: a wrong code is reported there, at payment. What is typed there is copied back to the box.
 * 3. Both fields get the dashes after every fourth character (`onCodeInput`, one capture listener on the document that
 *    formats the text before the kit's or our own change handler reads it).
 * 4. The same dashes in the code field on the balance page, /presentkort/saldo (`installBalanceBridge`, owner 2026-12-09; the
 *    page for buying a gift card has no code field, it only links to this one). The kit's field has no id, class or
 *    placeholder, so the bridge finds the only text field in the page's form, marks it as a code field and gives it the
 *    format as a placeholder. The kit's button counts the characters without dashes and spaces (`Kod (16 tecken)`), so the
 *    dashes do not get in its way, and it sends the code as typed, with dashes, like the order does.
 *
 * NOT here: how much of the card to use. The order API takes only the code (`giftCardCode`); the backend uses what is on the
 * card, up to the order's total, and the guest cannot choose less. That needs a field from Booqy.
 *
 * Remove this module, `EarlyGiftCard.jsx`, `GiftCodeFormatting.jsx` and `early-gift-card.css` when site-kit opens the field in
 * an earlier step and formats the code itself.
 */

/** The code the guest has typed, in memory only. */
let code = ''
const listeners = new Set<() => void>()

export const getGiftCardCode = (): string => code
export function setGiftCardCode(next: string): void {
  if (next === code) return
  code = next
  listeners.forEach((listener) => listener())
}
export function subscribeGiftCardCode(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Marks a code field that is not the kit's field in the last step (our box in the cart, the field on the balance page). */
export const CODE_FIELD_ATTR = 'data-gift-code'
/** The form on the kit's pages for gift cards (the buy page and the balance page both have it). */
const GIFT_FORM = '.presentkort-page form'
/** The format shown in an empty field. */
export const CODE_PLACEHOLDER = 'XXXX-XXXX-XXXX-XXXX'
/**
 * The kit's field in the last step, found by where the kit draws it: `GiftCardField` is a `label.booking-field` with the input
 * in the slot's own `div`, a direct child of the fieldset. The other fields there are tick boxes, and a field the kit may
 * add later must not be taken for a code field, so this is narrower than "any text field in the fieldset".
 */
export const KIT_FIELD = '.checkout-form .order-fields > div > label.booking-field > input'
/** The kit's button that opens the field, found by where it is and not by its text (the kit translates the text). */
export const KIT_OPENER = '.checkout-form .order-fields span[data-bq-theme] > button'
/** Where the box goes: after the discount code, or after the line "Priserna inkluderar moms." when there is no discount code. */
const ANCHORS = ['.order-cart .checkout-step .cart-code', '.order-cart .checkout-step .cart-note']

function isCodeField(el: Element): el is HTMLInputElement {
  return el instanceof HTMLInputElement && (el.hasAttribute(CODE_FIELD_ATTR) || el.matches(KIT_FIELD))
}

/**
 * Sets the text of a field the way React cannot see it as "already that value": the setter on the prototype leaves React's
 * own record of the value alone, so the change event that follows is a real change for its `onChange`.
 */
function writeValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (setter) setter.call(input, value)
  else input.value = value
}

/** Formats the text of a code field as it is typed, pasted or deleted, and keeps the cursor where the guest was. */
export function onCodeInput(event: Event): void {
  const el = event.target
  if (!(el instanceof Element) || !isCodeField(el)) return
  const raw = el.value
  const insertion = isInsertion((event as InputEvent).inputType)
  const formatted = formatGiftCardCode(raw, insertion)
  if (formatted !== raw) {
    const before = significantBefore(raw, el.selectionStart ?? raw.length)
    writeValue(el, formatted)
    const caret = caretInFormatted(formatted, before, insertion)
    try {
      el.setSelectionRange(caret, caret)
    } catch {
      // a field type without a cursor: nothing to place
    }
  }
  // What is typed in the kit's field is copied to the box, so both always show the same code.
  if (el.matches(KIT_FIELD)) setGiftCardCode(el.value)
}

/**
 * Puts the guest's code in the kit's field when the last step is drawn: opens the field first when the kit shows only its
 * button. Each field the kit draws is handled once, so a guest who empties it by hand does not get the code back.
 */
export function createKitSync(doc: Document = document): () => void {
  const filled = new WeakSet<Element>()
  const pressed = new WeakSet<Element>()
  return () => {
    const input = doc.querySelector<HTMLInputElement>(KIT_FIELD)
    if (input) {
      if (filled.has(input)) return
      filled.add(input)
      const want = getGiftCardCode()
      if (input.value !== want) {
        writeValue(input, want)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      return
    }
    const opener = doc.querySelector<HTMLButtonElement>(KIT_OPENER)
    if (opener && getGiftCardCode() && !pressed.has(opener)) {
      pressed.add(opener)
      opener.click()
    }
  }
}

/** Keeps the box's place in the cart: the cart is drawn again by the kit when the step changes or the cart changes. */
function placeBox(host: HTMLElement, doc: Document): void {
  let anchor: Element | null = null
  for (const selector of ANCHORS) {
    anchor = doc.querySelector(selector)
    if (anchor) break
  }
  if (!anchor) {
    if (host.isConnected) host.remove()
    return
  }
  if (host.previousElementSibling !== anchor) anchor.after(host)
}

export interface GiftCardBridge {
  /** The element in the cart that the box is drawn into (out of the page while the cart is not shown). */
  host: HTMLElement
  uninstall: () => void
}

/** An element for the box, to be drawn into with a portal; the bridge puts it in the cart and takes it out again. */
export function createBoxHost(doc: Document = document): HTMLElement {
  const host = doc.createElement('div')
  host.className = 'cart-gift'
  return host
}

/** Installs the three parts above. Used while the order page is open and the plan has gift cards. */
export function installGiftCardBridge(doc: Document = document, host: HTMLElement = createBoxHost(doc)): GiftCardBridge {
  const sync = createKitSync(doc)
  let frame = 0
  const run = () => {
    frame = 0
    placeBox(host, doc)
    sync()
  }
  const observer = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(run)
  })
  doc.addEventListener('input', onCodeInput, true)
  observer.observe(doc.body, { childList: true, subtree: true })
  run()
  return {
    host,
    uninstall() {
      doc.removeEventListener('input', onCodeInput, true)
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
      host.remove()
    },
  }
}

/**
 * The kit's code field on /presentkort/saldo, found by being the ONLY field in the form of that page (the kit gives it no id,
 * class, type or placeholder). The buy page's form has several fields, so nothing on it is ever taken for a code field.
 */
export function balanceField(doc: Document = document): HTMLInputElement | null {
  const fields = doc.querySelectorAll(`${GIFT_FORM} input, ${GIFT_FORM} textarea, ${GIFT_FORM} select`)
  const only = fields.length === 1 ? fields[0] : null
  return only instanceof HTMLInputElement && (only.type === 'text' || only.type === '') ? only : null
}

/**
 * The code field on the balance page: marks it (so the formatter knows it), shows the format as a placeholder, and reads the
 * code left to right in every language. Only while the balance page is open (the component `GiftCodeFormatting`), so no other
 * field in the site is touched. The kit draws the page when its code has loaded, so the field is looked for as the page
 * changes.
 */
export function installBalanceBridge(doc: Document = document): () => void {
  const done = new WeakSet<Element>()
  let frame = 0
  const run = () => {
    frame = 0
    const input = balanceField(doc)
    if (!input || done.has(input)) return
    done.add(input)
    input.setAttribute(CODE_FIELD_ATTR, '')
    if (!input.placeholder) input.placeholder = CODE_PLACEHOLDER
    input.setAttribute('dir', 'ltr')
    input.setAttribute('autocapitalize', 'characters')
    input.setAttribute('spellcheck', 'false')
    input.setAttribute('translate', 'no')
  }
  const observer = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(run)
  })
  doc.addEventListener('input', onCodeInput, true)
  observer.observe(doc.body, { childList: true, subtree: true })
  run()
  return () => {
    doc.removeEventListener('input', onCodeInput, true)
    observer.disconnect()
    if (frame) cancelAnimationFrame(frame)
  }
}
