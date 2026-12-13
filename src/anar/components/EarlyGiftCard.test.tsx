import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const site = vi.hoisted(() => ({ features: { giftCards: true } as Record<string, boolean> }))
vi.mock('@bookingsystemadvancedorg/site-kit', () => ({ useSite: () => ({ config: { tenant: { features: site.features } } }) }))

import EarlyGiftCard from './EarlyGiftCard'
import { getGiftCardCode, setGiftCardCode } from '../kitBridge/giftCard'

/** Kitets kundkorg och dess sista steg i samma form som i BestallPage, i ett och samma träd för testet. */
function KitCart({ step }: { step: 'cart' | 'last' }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  if (step === 'last') {
    return (
      <form className="checkout-form">
        <fieldset className="order-fields">
          <div>
            {open ? (
              <label className="booking-field">
                <input aria-label="kitets kod" value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} />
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
  return (
    <aside className="order-cart">
      <form className="order-form" onSubmit={(e) => e.preventDefault()}>
        <div className="checkout-step">
          <p className="cart-note">Priserna inkluderar moms.</p>
          <div className="cart-code">
            <button type="button" className="link-button">
              Har du en rabattkod?
            </button>
          </div>
        </div>
      </form>
    </aside>
  )
}

beforeEach(() => {
  site.features = { giftCards: true }
  setGiftCardCode('')
})

describe('EarlyGiftCard', () => {
  it('shows an open field in the cart, under the discount code, with a label and the note', async () => {
    render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    const field = (await screen.findByLabelText('Har du ett presentkort?')) as HTMLInputElement
    expect(field).toHaveAttribute('placeholder', 'XXXX-XXXX-XXXX-XXXX')
    expect(field).toHaveAttribute('autocomplete', 'off')
    expect(field).toHaveAttribute('dir', 'ltr')
    // after the discount code, inside the kit's cart step
    const box = field.closest('.cart-gift')!
    expect(box.previousElementSibling).toHaveClass('cart-code')
    expect(field).toHaveAccessibleDescription(/Det som finns på kortet dras av/)
  })

  it('puts the dashes in as the guest types and keeps the code for the last step', async () => {
    const user = userEvent.setup()
    render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    const field = (await screen.findByLabelText('Har du ett presentkort?')) as HTMLInputElement
    await user.type(field, 'abcd')
    expect(field.value).toBe('ABCD-')
    await user.type(field, 'efgh1234ijkl')
    expect(field.value).toBe('ABCD-EFGH-1234-IJKL')
    expect(getGiftCardCode()).toBe('ABCD-EFGH-1234-IJKL')
    // deleting does not put a dash back (user-event keeps its own cursor, so the delete is sent as the browser sends it)
    fireEvent.input(field, { target: { value: 'ABCD-EFGH-1234-' }, inputType: 'deleteContentBackward' })
    expect(field.value).toBe('ABCD-EFGH-1234')
  })

  it('does not send the cart form when Enter is pressed in the field', async () => {
    const user = userEvent.setup()
    const submit = vi.fn((e: Event) => e.preventDefault())
    document.addEventListener('submit', submit)
    render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    const field = await screen.findByLabelText('Har du ett presentkort?')
    await user.type(field, 'abcd{Enter}')
    expect(submit).not.toHaveBeenCalled()
    document.removeEventListener('submit', submit)
  })

  it('fills the kit\'s own field in the last step with the code from the cart', async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    const field = (await screen.findByLabelText('Har du ett presentkort?')) as HTMLInputElement
    await user.type(field, 'abcd1234efgh5678')
    rerender(
      <>
        <KitCart step="last" />
        <EarlyGiftCard />
      </>,
    )
    const kit = (await screen.findByLabelText('kitets kod')) as HTMLInputElement
    await waitFor(() => expect(kit.value).toBe('ABCD-1234-EFGH-5678'))
    // the box is only in the cart
    expect(screen.queryByLabelText('Har du ett presentkort?')).toBeNull()
  })

  it('shows nothing when the plan has no gift cards', async () => {
    site.features = { giftCards: false }
    render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(screen.queryByLabelText('Har du ett presentkort?')).toBeNull()
    expect(document.querySelector('.cart-gift')).toBeNull()
  })

  it('forgets the code when the guest leaves the page, so a used card is not there at the next order', async () => {
    const user = userEvent.setup()
    const first = render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    await user.type(await screen.findByLabelText('Har du ett presentkort?'), 'abcd1234efgh5678')
    expect(getGiftCardCode()).toBe('ABCD-1234-EFGH-5678')
    first.unmount()
    expect(getGiftCardCode()).toBe('')
    render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    expect(((await screen.findByLabelText('Har du ett presentkort?')) as HTMLInputElement).value).toBe('')
  })

  it('leaves nothing behind when it goes away', async () => {
    const { unmount } = render(
      <>
        <KitCart step="cart" />
        <EarlyGiftCard />
      </>,
    )
    await screen.findByLabelText('Har du ett presentkort?')
    unmount()
    expect(document.querySelector('.cart-gift')).toBeNull()
  })
})
