import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  CODE_FIELD_ATTR,
  balanceField,
  getGiftCardCode,
  installBalanceBridge,
  installGiftCardBridge,
  setGiftCardCode,
  type GiftCardBridge,
} from './giftCard'

/** Samma form som kitets kundkorg (BestallPage): rabattkoden och raden om moms i första steget. */
function KitCart() {
  return (
    <aside className="order-cart">
      <form className="order-form">
        <div className="checkout-step">
          <p className="cart-note">Priserna inkluderar moms.</p>
          <div className="cart-code" />
        </div>
      </form>
    </aside>
  )
}

/** Samma form som kitets sista steg: en knapp som öppnar fältet (GiftCardField), fältet skriver in versaler. */
function KitLastStep() {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  return (
    <form className="checkout-form">
      <fieldset className="order-fields">
        <label className="booking-check">
          <input type="checkbox" aria-label="villkor" />
        </label>
        <div>
          {open ? (
            <label className="booking-field">
              <input aria-label="kod" value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} />
            </label>
          ) : (
            <span data-bq-theme="restaurant">
              <button type="button" onClick={() => setOpen(true)}>
                Har du ett presentkort?
              </button>
            </span>
          )}
        </div>
      </fieldset>
    </form>
  )
}

/** En ändring av texten som från tangentbordet: formateraren läser inputType. */
function type(el: HTMLElement, value: string, inputType = 'insertText') {
  fireEvent.input(el, { target: { value }, inputType })
}

let bridge: GiftCardBridge | null = null

beforeEach(() => setGiftCardCode(''))
afterEach(() => {
  bridge?.uninstall()
  bridge = null
})

describe('formatting in the fields', () => {
  function Early() {
    const [value, setValue] = useState('')
    return (
      <input
        aria-label="tidigt"
        {...{ [CODE_FIELD_ATTR]: '' }}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setGiftCardCode(e.target.value)
        }}
      />
    )
  }

  it('puts the dashes into our own field before the change handler reads it', () => {
    bridge = installGiftCardBridge()
    render(<Early />)
    const field = screen.getByLabelText('tidigt') as HTMLInputElement
    type(field, 'a')
    expect(field.value).toBe('A')
    type(field, 'ABCD')
    expect(field.value).toBe('ABCD-')
    type(field, 'ABCD-E')
    expect(field.value).toBe('ABCD-E')
    expect(getGiftCardCode()).toBe('ABCD-E')
  })

  it('lets a dash go when deleting, and takes a pasted code in any shape', () => {
    bridge = installGiftCardBridge()
    render(<Early />)
    const field = screen.getByLabelText('tidigt') as HTMLInputElement
    type(field, 'abcd')
    expect(field.value).toBe('ABCD-')
    type(field, 'ABCD', 'deleteContentBackward')
    expect(field.value).toBe('ABCD')
    type(field, 'abcd efgh ijkl mnop', 'insertFromPaste')
    expect(field.value).toBe('ABCD-EFGH-IJKL-MNOP')
    expect(getGiftCardCode()).toBe('ABCD-EFGH-IJKL-MNOP')
  })

  it('keeps the cursor where the guest was when something is inserted in the middle', () => {
    bridge = installGiftCardBridge()
    render(<Early />)
    const field = screen.getByLabelText('tidigt') as HTMLInputElement
    type(field, 'abcdefgh')
    field.value = 'ABZCD-EFGH'
    field.setSelectionRange(3, 3)
    fireEvent.input(field, { inputType: 'insertText' })
    expect(field.value).toBe('ABZC-DEFG-H')
    expect(field.selectionStart).toBe(3)
  })

  it('formats the kit\'s own field too and copies what is typed there to the box', () => {
    bridge = installGiftCardBridge()
    render(<KitLastStep />)
    fireEvent.click(screen.getByRole('button'))
    const field = screen.getByLabelText('kod') as HTMLInputElement
    type(field, 'qwertyui')
    expect(field.value).toBe('QWER-TYUI-')
    expect(getGiftCardCode()).toBe('QWER-TYUI-')
  })

  it('does not take another field in the same fieldset for the code field', () => {
    bridge = installGiftCardBridge()
    render(
      <form className="checkout-form">
        <fieldset className="order-fields">
          <input aria-label="anteckning" />
          <div>
            <label className="booking-field">
              <input aria-label="kod" />
            </label>
          </div>
        </fieldset>
      </form>,
    )
    const note = screen.getByLabelText('anteckning') as HTMLInputElement
    type(note, 'abcdefgh')
    expect(note.value).toBe('abcdefgh')
    const code = screen.getByLabelText('kod') as HTMLInputElement
    type(code, 'abcdefgh')
    expect(code.value).toBe('ABCD-EFGH-')
  })

  it('leaves every other field alone', () => {
    bridge = installGiftCardBridge()
    render(
      <>
        <input aria-label="namn" />
        <input type="checkbox" aria-label="ruta" />
        <form className="order-form">
          <input aria-label="rabatt" />
        </form>
      </>,
    )
    const name = screen.getByLabelText('namn') as HTMLInputElement
    type(name, 'abcdefgh')
    expect(name.value).toBe('abcdefgh')
    const discount = screen.getByLabelText('rabatt') as HTMLInputElement
    type(discount, 'abcdefgh')
    expect(discount.value).toBe('abcdefgh')
    expect(getGiftCardCode()).toBe('')
  })

  it('stops formatting when the bridge is removed', () => {
    bridge = installGiftCardBridge()
    render(<Early />)
    bridge.uninstall()
    bridge = null
    const field = screen.getByLabelText('tidigt') as HTMLInputElement
    type(field, 'abcdefgh')
    expect(field.value).toBe('abcdefgh')
  })
})

describe('the box in the cart', () => {
  it('goes after the discount code and follows the cart when the kit draws it again', async () => {
    bridge = installGiftCardBridge()
    expect(bridge.host.isConnected).toBe(false)
    const { rerender } = render(<KitCart />)
    await waitFor(() => expect(bridge!.host.isConnected).toBe(true))
    expect(bridge.host.previousElementSibling).toHaveClass('cart-code')
    expect(bridge.host).toHaveClass('cart-gift')

    // the kit draws another step: the box leaves with it, and comes back with the cart
    rerender(<div />)
    await waitFor(() => expect(bridge!.host.isConnected).toBe(false))
    rerender(<KitCart />)
    await waitFor(() => expect(bridge!.host.isConnected).toBe(true))
  })

  it('falls back to the line about VAT when the cart has no discount code', async () => {
    bridge = installGiftCardBridge()
    render(
      <aside className="order-cart">
        <div className="checkout-step">
          <p className="cart-note">Priserna inkluderar moms.</p>
        </div>
      </aside>,
    )
    await waitFor(() => expect(bridge!.host.isConnected).toBe(true))
    expect(bridge.host.previousElementSibling).toHaveClass('cart-note')
  })

  it('is removed from the page when the bridge is removed', async () => {
    bridge = installGiftCardBridge()
    render(<KitCart />)
    await waitFor(() => expect(bridge!.host.isConnected).toBe(true))
    bridge.uninstall()
    expect(bridge.host.isConnected).toBe(false)
    bridge = null
  })
})

describe('filling the kit\'s field in the last step', () => {
  it('opens the field and puts the code in it, and the kit takes it as typed', async () => {
    setGiftCardCode('ABCD-1234-EFGH-5678')
    bridge = installGiftCardBridge()
    render(<KitLastStep />)
    const field = (await screen.findByLabelText('kod')) as HTMLInputElement
    await waitFor(() => expect(field.value).toBe('ABCD-1234-EFGH-5678'))
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('does nothing when the guest has no code', async () => {
    bridge = installGiftCardBridge()
    render(<KitLastStep />)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60))
    })
    expect(screen.getByRole('button', { name: 'Har du ett presentkort?' })).toBeInTheDocument()
    expect(screen.queryByLabelText('kod')).toBeNull()
  })

  it('does not give the code back to a guest who emptied the field by hand', async () => {
    setGiftCardCode('ABCD-1234-EFGH-5678')
    bridge = installGiftCardBridge()
    render(<KitLastStep />)
    const field = (await screen.findByLabelText('kod')) as HTMLInputElement
    await waitFor(() => expect(field.value).toBe('ABCD-1234-EFGH-5678'))
    type(field, '', 'deleteContentBackward')
    expect(field.value).toBe('')
    expect(getGiftCardCode()).toBe('')
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60))
    })
    expect(field.value).toBe('')
  })

  it('empties a field the kit remembered when the guest took the code out of the box', async () => {
    // the kit still has an old code in its state (the field is open from the start), the box is empty
    function Remembers() {
      const [value, setValue] = useState('OLDC-ODE1-2345-6789')
      return (
        <form className="checkout-form">
          <fieldset className="order-fields">
            <div>
              <label className="booking-field">
                <input aria-label="kod" value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} />
              </label>
            </div>
          </fieldset>
        </form>
      )
    }
    bridge = installGiftCardBridge()
    render(<Remembers />)
    const field = screen.getByLabelText('kod') as HTMLInputElement
    await waitFor(() => expect(field.value).toBe(''))
  })
})

/** Kitets saldosida (SaldoPage): ett fält utan id, klass, typ och platshållare, i det enda formuläret. */
function KitBalancePage() {
  const [code, setCode] = useState('')
  return (
    <section className="presentkort-page">
      <form>
        <div className="booking-grid">
          <label className="booking-field">
            <span>Kod (16 tecken)</span>
            <input autoComplete="off" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
        </div>
        <button type="submit" disabled={code.replace(/[\s-]/g, '').length !== 16}>
          Visa saldo
        </button>
      </form>
    </section>
  )
}

/** Kitets köpsida: flera fält i formuläret, inget av dem är en kod. */
function KitBuyPage() {
  return (
    <section className="presentkort-page">
      <form>
        <label className="booking-field">
          <span>Din e-post</span>
          <input type="email" aria-label="e-post" />
        </label>
        <label className="booking-field">
          <span>Mottagarens namn</span>
          <input maxLength={80} aria-label="mottagare" />
        </label>
      </form>
    </section>
  )
}

describe('the balance page', () => {
  let uninstall: (() => void) | null = null
  afterEach(() => {
    uninstall?.()
    uninstall = null
  })

  it('finds the code field of the kit by being the only field in the form, and only then', () => {
    const { unmount } = render(<KitBalancePage />)
    expect(balanceField()).toBe(screen.getByLabelText('Kod (16 tecken)'))
    unmount()
    render(<KitBuyPage />)
    expect(balanceField()).toBeNull()
  })

  it('marks the field, shows the format and puts the dashes in as the guest types', async () => {
    render(<KitBalancePage />)
    uninstall = installBalanceBridge()
    const field = screen.getByLabelText('Kod (16 tecken)') as HTMLInputElement
    await waitFor(() => expect(field).toHaveAttribute('placeholder', 'XXXX-XXXX-XXXX-XXXX'))
    expect(field).toHaveAttribute(CODE_FIELD_ATTR)
    expect(field).toHaveAttribute('dir', 'ltr')

    type(field, 'abcd')
    expect(field.value).toBe('ABCD-')
    type(field, 'abcd1234efgh5678')
    expect(field.value).toBe('ABCD-1234-EFGH-5678')
    // the kit's button counts the characters without dashes, so it opens at 16
    expect(screen.getByRole('button', { name: 'Visa saldo' })).toBeEnabled()
    type(field, 'ABCD-1234-EFGH-567', 'deleteContentBackward')
    expect(screen.getByRole('button', { name: 'Visa saldo' })).toBeDisabled()
    // what is typed here is not the order's code
    expect(getGiftCardCode()).toBe('')
  })

  it('does not touch the fields of the buy page', async () => {
    render(<KitBuyPage />)
    uninstall = installBalanceBridge()
    await new Promise((resolve) => setTimeout(resolve, 60))
    const name = screen.getByLabelText('mottagare') as HTMLInputElement
    expect(name).not.toHaveAttribute('placeholder')
    expect(name).not.toHaveAttribute(CODE_FIELD_ATTR)
    type(name, 'abcdefgh')
    expect(name.value).toBe('abcdefgh')
  })

  it('stops formatting when it is removed', async () => {
    render(<KitBalancePage />)
    uninstall = installBalanceBridge()
    const field = screen.getByLabelText('Kod (16 tecken)') as HTMLInputElement
    await waitFor(() => expect(field).toHaveAttribute(CODE_FIELD_ATTR))
    uninstall()
    uninstall = null
    // the marker stays on the field, but nothing listens to it any more
    type(field, 'abcdefgh')
    expect(field.value).toBe('ABCDEFGH')
  })
})
