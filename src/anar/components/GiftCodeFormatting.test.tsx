import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import GiftCodeFormatting from './GiftCodeFormatting'

function Page() {
  return (
    <section className="presentkort-page">
      <form>
        <label>
          Kod
          <input autoComplete="off" />
        </label>
      </form>
      <GiftCodeFormatting />
    </section>
  )
}

describe('GiftCodeFormatting', () => {
  it('draws nothing but formats the code field of the balance page while the page is open', async () => {
    const { unmount } = render(<Page />)
    const field = screen.getByLabelText('Kod') as HTMLInputElement
    await waitFor(() => expect(field).toHaveAttribute('placeholder', 'XXXX-XXXX-XXXX-XXXX'))
    fireEvent.input(field, { target: { value: 'abcd' }, inputType: 'insertText' })
    expect(field.value).toBe('ABCD-')
    unmount()
    // the page is gone, so the listener is too
    const stray = document.createElement('input')
    stray.setAttribute('data-gift-code', '')
    document.body.append(stray)
    fireEvent.input(stray, { target: { value: 'abcdefgh' }, inputType: 'insertText' })
    expect(stray.value).toBe('abcdefgh')
    stray.remove()
  })
})
