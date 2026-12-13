import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COOKIE_CHOICE_KEY, clearCookieChoice, saveCookieChoice } from '../lib/cookieChoice'
import { getOfferSequence, resetOfferSequence } from '../lib/offerSequence'
import { installOfferToast } from './offerToast'

/*
 * Kitets OfferCard som DOM: <aside class="offer-card [offer-card--open]"> med en biljett, en stängknapp och (hopfälld, på telefon)
 * en flik som fäller ut kortet. Kitet själv (React) är inte med här: testet gör det kitet gör, att byta klass och ta bort kortet.
 * Gästen har svarat på cookie-frågan i alla tester utom de som handlar om den (meddelandet väntar på svaret).
 */

const html = document.documentElement
let stop: (() => void) | null = null

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function page() {
  document.body.innerHTML = `
    <div id="root">
      <div class="landing">
        <div class="landing-scrim"></div>
        <div class="landing-content">
          <header id="header"><a id="link" href="/meny">Meny</a></header>
          <main id="main"><section class="kit-panel"><button id="booking">Boka</button></section></main>
          <div id="weekly">Veckans erbjudande</div>
          <footer id="footer">Sidfot</footer>
        </div>
      </div>
    </div>`
  return document.querySelector('.landing-content') as HTMLElement
}

function card(parent: HTMLElement, { open = true }: { open?: boolean } = {}) {
  const aside = document.createElement('aside')
  aside.className = `offer-card${open ? ' offer-card--open' : ''}`
  aside.setAttribute('role', 'region')
  aside.innerHTML = open
    ? `<div class="offer-ticket"><div class="offer-stub"><span class="offer-stub-percent">10<small>%</small></span></div><div class="offer-body"><button class="offer-close" type="button">X</button><form><input id="email" /></form></div></div>`
    : `<div class="offer-peek"><button class="offer-peek-open" type="button">10 %</button><button class="offer-close offer-close--peek" type="button">X</button></div>`
  parent.appendChild(aside)
  return aside
}

beforeEach(() => {
  window.localStorage.clear()
  clearCookieChoice()
  saveCookieChoice('accepted')
})

afterEach(() => {
  stop?.()
  stop = null
  html.removeAttribute('style')
  html.removeAttribute('data-offer-wait')
  document.body.innerHTML = ''
  window.localStorage.clear()
  clearCookieChoice()
})

describe('installOfferToast', () => {
  it('does nothing while there is no offer card', async () => {
    page()
    stop = installOfferToast()
    await tick()
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(html.style.overflow).toBe('')
    expect(html).not.toHaveAttribute('data-offer-wait')
  })

  it('shows the open card as a message, not a dialog: no role change, nothing inert, the page not locked, the focus left alone', async () => {
    const content = page()
    const booking = document.getElementById('booking') as HTMLButtonElement
    booking.focus()
    stop = installOfferToast()
    const aside = card(content)
    await tick()

    expect(aside).toHaveAttribute('data-offer-toast') // utseendet i welcome-offer.css hänger på den
    expect(aside).toHaveAttribute('role', 'region')
    expect(aside).not.toHaveAttribute('aria-modal')
    expect(aside).not.toHaveAttribute('data-offer-hold')
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(html.style.overflow).toBe('')
    expect(document.activeElement).toBe(booking) // ett meddelande flyttar inte tangentbordet
  })

  it('does not treat a press on the card itself as anything', async () => {
    const content = page()
    stop = installOfferToast()
    const aside = card(content)
    await tick()

    aside.click()
    aside.querySelector<HTMLElement>('.offer-body')!.click()
    aside.querySelector<HTMLInputElement>('#email')!.click()
    await tick()
    expect(aside).not.toHaveAttribute('data-offer-collapsed')
    expect(aside).toHaveAttribute('data-offer-toast')
  })

  it('opens the collapsed tab (the phone) once, so the offer is the same message on every screen', async () => {
    const content = page()
    stop = installOfferToast()
    const aside = card(content, { open: false })
    const peekOpen = aside.querySelector<HTMLButtonElement>('.offer-peek-open')!
    const onOpen = vi.fn(() => aside.classList.add('offer-card--open')) // kitet fäller ut kortet
    peekOpen.addEventListener('click', onOpen)
    await tick()

    expect(onOpen).toHaveBeenCalledTimes(1)
    await tick()
    expect(aside).toHaveAttribute('data-offer-toast')

    // gästen (eller kitet) fäller ihop det igen: det fälls inte ut på nytt av oss
    aside.classList.remove('offer-card--open')
    await tick()
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(aside).not.toHaveAttribute('data-offer-toast')
  })

  it('takes the attribute away when the kit takes the card away, and does not touch where the focus is', async () => {
    const content = page()
    const booking = document.getElementById('booking') as HTMLButtonElement
    booking.focus()
    stop = installOfferToast()
    const aside = card(content)
    await tick()

    aside.remove()
    await tick()
    expect(aside).not.toHaveAttribute('data-offer-toast')
    expect(document.activeElement).toBe(booking)
  })

  it('stops cleanly: no attribute, no circle, no lift, no wait mark left behind', async () => {
    const content = page()
    stop = installOfferToast()
    const aside = card(content)
    await tick()
    expect(aside).toHaveAttribute('data-offer-toast')

    stop()
    stop = null
    expect(aside).not.toHaveAttribute('data-offer-toast')
    expect(aside).not.toHaveAttribute('data-offer-hold')
    expect(html).not.toHaveAttribute('data-offer-wait')
    expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
    expect(aside).toHaveAttribute('role', 'region')
  })

  describe('until the guest has answered the cookie question', () => {
    beforeEach(() => {
      window.localStorage.clear()
      clearCookieChoice()
    })

    it('holds the message back, and the kit tab with it, and does not open the phone tab either', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content, { open: false })
      const onOpen = vi.fn()
      aside.querySelector('.offer-peek-open')!.addEventListener('click', onOpen)
      await tick()

      expect(aside).toHaveAttribute('data-offer-hold') // display: none i CSS
      expect(aside).not.toHaveAttribute('data-offer-toast')
      expect(html).toHaveAttribute('data-offer-wait') // kitets egen flik ligger utanför kortet och göms av den
      expect(onOpen).not.toHaveBeenCalled()
    })

    it('holds an already open card back as well', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()

      expect(aside).toHaveAttribute('data-offer-hold')
      expect(aside).not.toHaveAttribute('data-offer-toast')
      expect(html).toHaveAttribute('data-offer-wait')
    })

    for (const choice of ['accepted', 'declined'] as const) {
      it(`shows the message the moment the guest answers ${choice === 'accepted' ? 'Godkänn' : 'Avböj'}: either answer counts`, async () => {
        const content = page()
        stop = installOfferToast()
        const aside = card(content)
        await tick()
        expect(aside).toHaveAttribute('data-offer-hold')

        saveCookieChoice(choice)
        // inget DOM-event behövs: bryggan lyssnar på svaret
        expect(aside).not.toHaveAttribute('data-offer-hold')
        expect(aside).toHaveAttribute('data-offer-toast')
        expect(html).not.toHaveAttribute('data-offer-wait')
      })
    }

    it('opens the phone tab once the guest has answered, not before', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content, { open: false })
      const onOpen = vi.fn(() => aside.classList.add('offer-card--open'))
      aside.querySelector('.offer-peek-open')!.addEventListener('click', onOpen)
      await tick()
      expect(onOpen).not.toHaveBeenCalled()

      saveCookieChoice('declined')
      await tick()
      expect(onOpen).toHaveBeenCalledTimes(1)
      expect(aside).toHaveAttribute('data-offer-toast')
    })

    it('follows an answer given in another tab', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      expect(aside).toHaveAttribute('data-offer-hold')

      window.localStorage.setItem(COOKIE_CHOICE_KEY, JSON.stringify({ choice: 'accepted', at: Date.now() }))
      window.dispatchEvent(new StorageEvent('storage', { key: COOKIE_CHOICE_KEY }))
      expect(aside).toHaveAttribute('data-offer-toast')
    })

    it('goes back to waiting when the answer is cleared (the guest changes it in the Cookies box)', async () => {
      const content = page()
      saveCookieChoice('accepted')
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      expect(aside).toHaveAttribute('data-offer-toast')

      clearCookieChoice()
      expect(aside).toHaveAttribute('data-offer-hold')
      expect(aside).not.toHaveAttribute('data-offer-toast')
    })

    function cookieBox(content: HTMLElement) {
      const box = document.createElement('section')
      box.className = 'cookie-banner'
      box.innerHTML = '<button id="accept" type="button">Godkänn</button>'
      content.prepend(box)
      return box.querySelector<HTMLButtonElement>('#accept')!
    }

    it('moves the focus to the message when the guest answers with a button in the cookie box (the button goes with the box)', async () => {
      const content = page()
      const accept = cookieBox(content)
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      accept.focus()
      expect(document.activeElement).toBe(accept)

      saveCookieChoice('accepted')
      expect(aside).toHaveAttribute('data-offer-toast')
      expect(document.activeElement).toBe(aside)
    })

    it('does not move the focus when the guest answered with the focus somewhere else, or when the message comes later', async () => {
      const content = page()
      cookieBox(content)
      const booking = document.getElementById('booking') as HTMLButtonElement
      stop = installOfferToast()
      booking.focus()
      saveCookieChoice('declined') // svaret kom utifrån (en annan flik, eller en länk i Cookies-rutan)
      const aside = card(content) // kitet ritar kortet efteråt
      await tick()

      expect(aside).toHaveAttribute('data-offer-toast')
      expect(document.activeElement).toBe(booking)
    })

    it('hides the circle too: a folded card stays in the page but is held back', async () => {
      const content = page()
      saveCookieChoice('accepted')
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()
      expect(aside).toHaveAttribute('data-offer-collapsed')

      clearCookieChoice()
      expect(aside).toHaveAttribute('data-offer-hold') // cirkeln ligger i kortet
      expect(aside).toHaveAttribute('data-offer-collapsed')
    })
  })

  describe('when the guest is in the middle of the booking', () => {
    it('holds the offer back (hidden for the guest) instead of showing a message over the booking', async () => {
      const content = page()
      stop = installOfferToast()
      // gästen tryckte i bokningen innan erbjudandet kom
      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      const aside = card(content)
      await tick()

      expect(aside).toHaveAttribute('data-offer-hold')
      expect(aside).toHaveAttribute('role', 'region')
      expect(aside).not.toHaveAttribute('data-offer-toast')
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    })

    it('does not open the collapsed tab either, and keyboard focus in the booking counts as well', async () => {
      const content = page()
      stop = installOfferToast()
      const booking = document.getElementById('booking') as HTMLButtonElement
      // :focus-visible finns inte i jsdom: tangentbordsfokus efterliknas
      vi.spyOn(booking, 'matches').mockImplementation((selector: string) => selector === ':focus-visible')
      booking.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      const aside = card(content, { open: false })
      const onOpen = vi.fn()
      aside.querySelector('.offer-peek-open')!.addEventListener('click', onOpen)
      await tick()

      expect(onOpen).not.toHaveBeenCalled()
      expect(aside).toHaveAttribute('data-offer-hold')
    })

    it('holds the message at once when the guest presses in the booking, without waiting for another change in the page', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      expect(aside).toHaveAttribute('data-offer-toast')

      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(aside).toHaveAttribute('data-offer-hold') // inget await: samma stund
      expect(aside).not.toHaveAttribute('data-offer-toast')
    })

    it('holds the message only while the keyboard focus stays in the booking: tabbing past it lets the message back', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      const booking = document.getElementById('booking') as HTMLButtonElement
      await tick()
      vi.spyOn(booking, 'matches').mockImplementation((selector: string) => selector === ':focus-visible')

      booking.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      expect(aside).toHaveAttribute('data-offer-hold')

      // fokus går vidare till något utanför bokningen (kartan, kryssknappen i meddelandet ...)
      booking.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.getElementById('footer') }))
      expect(aside).not.toHaveAttribute('data-offer-hold')
      expect(aside).toHaveAttribute('data-offer-toast')
    })

    it('keeps holding the message while the focus moves between controls inside the booking', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      const booking = document.getElementById('booking') as HTMLButtonElement
      const second = document.createElement('button')
      document.querySelector('.kit-panel')!.appendChild(second)
      await tick()
      vi.spyOn(booking, 'matches').mockImplementation((selector: string) => selector === ':focus-visible')

      booking.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      booking.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: second }))
      expect(aside).toHaveAttribute('data-offer-hold')
    })

    it('does not let go of a press: after the guest pressed in the booking the message stays held, also when the focus leaves', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      const booking = document.getElementById('booking') as HTMLButtonElement
      await tick()
      vi.spyOn(booking, 'matches').mockImplementation((selector: string) => selector === ':focus-visible')

      booking.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      booking.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      booking.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.getElementById('footer') }))
      expect(aside).toHaveAttribute('data-offer-hold')
    })

    it('does not count a press inside the offer itself, or elsewhere on the page', async () => {
      const content = page()
      stop = installOfferToast()
      document.getElementById('footer')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      const aside = card(content)
      await tick()
      expect(aside).toHaveAttribute('data-offer-toast')
      expect(aside).not.toHaveAttribute('data-offer-hold')
    })

    it('forgets that the guest was in the booking when the page changes: the next page gets the message', async () => {
      const content = page()
      window.history.replaceState(null, '', '/')
      stop = installOfferToast()
      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      const first = card(content)
      await tick()
      expect(first).toHaveAttribute('data-offer-hold')

      // gästen byter sida: kitet har ritat om kortet på nästa sida
      first.remove()
      window.history.replaceState(null, '', '/meny')
      const next = card(content)
      await tick()
      expect(next).not.toHaveAttribute('data-offer-hold')
      expect(next).toHaveAttribute('data-offer-toast')
      window.history.replaceState(null, '', '/')
    })
  })

  describe('when the guest closes the message without taking the code', () => {
    const bubbleOf = (aside: Element) => aside.querySelector<HTMLButtonElement>(':scope > .offer-bubble')

    it('folds it into a circle with the percent instead of letting the kit close it', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)

      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      expect(kitClose).not.toHaveBeenCalled() // kitet får inte veta, annars minns det "stängd" och visar inget mer
      expect(aside).toHaveAttribute('data-offer-collapsed')
      expect(aside).toHaveAttribute('role', 'region')
      expect(aside).not.toHaveAttribute('data-offer-toast')
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
      const bubble = bubbleOf(aside)!
      expect(bubble).not.toBeNull()
      expect(bubble.textContent).toBe('10 %')
      expect(bubble.querySelector('span')).toHaveAttribute('translate', 'no')
      expect(bubble).toHaveAttribute('aria-label', 'Öppna erbjudandet: 10 % rabatt')
      expect(bubble.type).toBe('button')
    })

    it('folds it when Escape is pressed in the message (the kit does not see the key)', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      aside.tabIndex = -1
      aside.focus()
      const kitKey = vi.fn()
      window.addEventListener('keydown', kitKey) // kitets egen Escape-lyssnare (bubbelfasen på window)

      aside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await tick()
      expect(kitKey).not.toHaveBeenCalled()
      expect(aside).toHaveAttribute('data-offer-collapsed')
      window.removeEventListener('keydown', kitKey)
    })

    it('does not fold on Escape when the focus is outside the message (a pop-up opened from the page, for example)', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      const outside = document.createElement('button')
      document.body.appendChild(outside)
      outside.focus()
      const kitKey = vi.fn()
      window.addEventListener('keydown', kitKey)
      outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(kitKey).toHaveBeenCalledTimes(1)
      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      window.removeEventListener('keydown', kitKey)
    })

    it('opens the message again when the circle is pressed: the focus goes to the card, there is no circle, nothing is inert', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      bubbleOf(aside)!.focus()
      bubbleOf(aside)!.click()
      await tick()

      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      expect(aside).toHaveAttribute('data-offer-toast')
      expect(aside).toHaveAttribute('role', 'region')
      expect(document.activeElement).toBe(aside) // cirkeln, som hade fokus, försvann
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
      expect(html.style.overflow).toBe('')
      expect(bubbleOf(aside)).toBeNull()
    })

    it('moves the focus to the circle when the cross had it, and leaves it where it was when the guest was elsewhere', async () => {
      const content = page()
      const booking = document.getElementById('booking') as HTMLButtonElement
      stop = installOfferToast()
      const aside = card(content)
      await tick()

      // gästen var i bokningen och tryckte på krysset med musen utan att fokus flyttade
      booking.focus()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()
      expect(document.activeElement).toBe(booking)

      // andra varvet: cirkeln öppnar meddelandet, och krysset (som har fokus, t.ex. med tangentbordet) stänger det igen: till cirkeln
      bubbleOf(aside)!.click()
      await tick()
      const close = aside.querySelector<HTMLButtonElement>('.offer-close')!
      close.focus()
      close.click()
      await tick()
      expect(document.activeElement).toBe(bubbleOf(aside))
    })

    it('does not fold once the code is taken: the kit closes the card as before and remembers that the code is taken', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)
      aside.classList.add('offer-card--done') // "Koden är på väg!"
      await tick()

      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      expect(kitClose).toHaveBeenCalledTimes(1)
      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      expect(bubbleOf(aside)).toBeNull()

      aside.tabIndex = -1
      aside.focus()
      const kitKey = vi.fn()
      window.addEventListener('keydown', kitKey)
      aside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(kitKey).toHaveBeenCalledTimes(1) // Escape går också till kitet
      window.removeEventListener('keydown', kitKey)
    })

    it('keeps the card folded when the kit draws it again (another page and back), so the message does not open by itself', async () => {
      const content = page()
      stop = installOfferToast()
      const first = card(content)
      await tick()
      first.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      first.remove() // gästen gick till en sida utan erbjudande
      await tick()
      const next = card(content) // och kom tillbaka: kitet ritar kortet öppet igen (gästen hade rört formuläret)
      await tick()

      expect(next).toHaveAttribute('data-offer-collapsed')
      expect(next).not.toHaveAttribute('data-offer-toast')
      expect(bubbleOf(next)).not.toBeNull()
    })

    it("opens the message when the kit's own tab is pressed: it is not folded again", async () => {
      const content = page()
      stop = installOfferToast()
      const first = card(content)
      await tick()
      first.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      // gästen bytte sida utan att ha rört formuläret: kitet gör kortet till sin flik
      first.remove()
      const tab = document.createElement('button')
      tab.className = 'offer-tab'
      tab.type = 'button'
      content.appendChild(tab)
      await tick()
      tab.addEventListener('click', () => {
        // kitet byter fliken mot ett öppet kort
        tab.remove()
        card(content)
      })
      tab.click()
      await tick()

      const next = document.querySelector<HTMLElement>('aside.offer-card')!
      expect(next).not.toHaveAttribute('data-offer-collapsed')
      expect(next).toHaveAttribute('data-offer-toast')
      expect(bubbleOf(next)).toBeNull()
    })

    it('hides the circle together with the card while the guest is in the middle of the booking', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await tick()
      aside.classList.add('x') // kitet rör kortet: bryggan synkar
      await tick()
      expect(aside).toHaveAttribute('data-offer-hold') // display: none i CSS: cirkeln ligger i kortet
      expect(aside).toHaveAttribute('data-offer-collapsed')
    })

    describe('Veckans erbjudande and the cookie box in the corner', () => {
      function weekly(content: HTMLElement, left: number) {
        const el = document.createElement('aside')
        el.className = 'weekly-offer'
        el.style.bottom = '12px'
        Object.defineProperty(el, 'offsetHeight', { value: 200 })
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left, top: 0, right: left + 300, bottom: 0, width: 300, height: 200, x: left, y: 0, toJSON: () => ({}) })
        content.appendChild(el)
        return el
      }

      it('lifts the message above a sheet that covers the left corner (a phone) and drops it when the sheet goes', async () => {
        const content = page()
        stop = installOfferToast()
        card(content)
        await tick()
        const sheet = weekly(content, 12)
        document.body.appendChild(document.createElement('div')) // en ändring i sidan: bryggan synkar
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('212px') // arkets höjd och dess avstånd till kanten

        sheet.remove()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('lifts the circle above a sheet that covers the left corner too, and drops it when the sheet goes', async () => {
        const content = page()
        stop = installOfferToast()
        const aside = card(content)
        await tick()
        const sheet = weekly(content, 12)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('212px')

        sheet.remove()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('lifts the circle above the cookie box too, which is a sheet along the bottom on a phone, and drops it when the guest has answered', async () => {
        const content = page()
        stop = installOfferToast()
        const aside = card(content)
        await tick()
        const box = document.createElement('section')
        box.className = 'cookie-banner'
        box.style.bottom = '13px'
        Object.defineProperty(box, 'offsetHeight', { value: 220 })
        vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ left: 13, top: 0, right: 377, bottom: 0, width: 364, height: 220, x: 13, y: 0, toJSON: () => ({}) })
        content.appendChild(box)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('233px')

        box.remove()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('leaves the circle where the cookie box is in the right corner (a desktop)', async () => {
        const content = page()
        stop = installOfferToast()
        const aside = card(content)
        await tick()
        const box = document.createElement('section')
        box.className = 'cookie-banner'
        box.style.bottom = '26px'
        Object.defineProperty(box, 'offsetHeight', { value: 158 })
        vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ left: 958, top: 0, right: 1400, bottom: 0, width: 442, height: 158, x: 958, y: 0, toJSON: () => ({}) })
        content.appendChild(box)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('leaves the message and the circle where they are when the pop-up is in the right corner (a desktop)', async () => {
        const content = page()
        stop = installOfferToast()
        const aside = card(content)
        await tick()
        weekly(content, 1100)
        document.body.appendChild(document.createElement('div'))
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })
    })

    it('stops cleanly: no circle, no fold mark, no lift left behind', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await tick()
      {
        const el = document.createElement('aside')
        el.className = 'weekly-offer'
        el.style.bottom = '12px'
        Object.defineProperty(el, 'offsetHeight', { value: 200 })
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 12, top: 0, right: 312, bottom: 0, width: 300, height: 200, x: 12, y: 0, toJSON: () => ({}) })
        content.appendChild(el)
      }
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()
      expect(bubbleOf(aside)).not.toBeNull()

      stop()
      stop = null
      expect(bubbleOf(aside)).toBeNull()
      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      // och kitets stängning är inte längre hindrad
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      expect(kitClose).toHaveBeenCalledTimes(1)
    })
  })

  // Stegvis (owner 2026-12-10): cookie-rutan, sedan meddelandet, sedan Veckans erbjudande. Bryggan berättar för lib/offerSequence.ts
  // när meddelandet syns och när gästen är klar med det; Veckans erbjudande (WeeklyOfferPopup.test.tsx) väntar på det.
  describe('the order of things: it tells the sequence when the message is on screen and when the guest is done with it', () => {
    /** Kitet stänger kortet som det gör efter "Stäng": kortet tas bort. */
    function withDone(content: HTMLElement) {
      const aside = card(content)
      const close = vi.fn(() => aside.remove())
      const body = aside.querySelector('.offer-body')!
      body.innerHTML = `<button class="offer-close" type="button">X</button><div class="offer-done" role="status"><h2>Koden är på väg!</h2><button class="offer-link-btn" type="button">Stäng</button></div>`
      body.querySelector('.offer-close')!.addEventListener('click', close)
      body.querySelector('.offer-link-btn')!.addEventListener('click', close)
      return { aside, close }
    }

    beforeEach(() => {
      resetOfferSequence()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })
    afterEach(() => {
      vi.useRealTimers()
      resetOfferSequence()
    })

    it('is not on screen before the kit has drawn the card, and is on screen once the message shows', async () => {
      const content = page()
      stop = installOfferToast()
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: false, handled: false })

      card(content)
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: true, handled: false })
    })

    it('is not on screen while the cookie box has not been answered, and is when it is', async () => {
      clearCookieChoice()
      const content = page()
      stop = installOfferToast()
      card(content)
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence().onScreen).toBe(false)

      saveCookieChoice('declined')
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence().onScreen).toBe(true)
    })

    it('is not on screen while the guest is in the middle of the booking', async () => {
      const content = page()
      stop = installOfferToast()
      card(content)
      await vi.advanceTimersByTimeAsync(0)
      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence().onScreen).toBe(false)
    })

    it('counts the guest as done when the message is closed with the cross, and the circle does not count as on screen', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await vi.advanceTimersByTimeAsync(0)

      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: false, handled: true })

      // Cirkeln öppnar meddelandet igen: det syns, och gästen är fortfarande klar med det (det är hens val att öppna det)
      aside.querySelector<HTMLButtonElement>(':scope > .offer-bubble')!.click()
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: true, handled: true })
    })

    it('counts Escape in the message like the cross', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await vi.advanceTimersByTimeAsync(0)
      aside.tabIndex = -1
      aside.focus()
      aside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: false, handled: true })
    })

    it('does not count a message that only goes away with the kit (another page) as handled', async () => {
      const content = page()
      stop = installOfferToast()
      const aside = card(content)
      await vi.advanceTimersByTimeAsync(0)
      aside.remove()
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: false, handled: false })
    })

    it('closes "Koden är på väg!" by itself after a while, with the kit\'s own button, and then the guest is done', async () => {
      const content = page()
      stop = installOfferToast()
      const { aside, close } = withDone(content)
      aside.classList.add('offer-card--done')
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence()).toEqual({ onScreen: true, handled: false }) // beskedet syns, Veckans erbjudande väntar

      await vi.advanceTimersByTimeAsync(7900)
      expect(close).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(200)
      expect(close).toHaveBeenCalledTimes(1)
      expect(aside.isConnected).toBe(false) // kitet stängde kortet
      expect(getOfferSequence()).toEqual({ onScreen: false, handled: true })
    })

    it('does not close "Koden är på väg!" while the guest has the focus in it, and closes it when the guest has left', async () => {
      const content = page()
      stop = installOfferToast()
      const { aside, close } = withDone(content)
      aside.classList.add('offer-card--done')
      await vi.advanceTimersByTimeAsync(0)
      const button = aside.querySelector<HTMLButtonElement>('.offer-link-btn')!
      button.focus()

      await vi.advanceTimersByTimeAsync(8000)
      await vi.advanceTimersByTimeAsync(2000)
      await vi.advanceTimersByTimeAsync(2000)
      expect(close).not.toHaveBeenCalled()
      expect(getOfferSequence()).toEqual({ onScreen: true, handled: false })

      button.blur()
      await vi.advanceTimersByTimeAsync(2000)
      expect(close).toHaveBeenCalledTimes(1)
      expect(getOfferSequence().handled).toBe(true)
    })

    it('counts the guest as done when "Koden är på väg!" is closed by hand, and does not close it a second time afterwards', async () => {
      const content = page()
      stop = installOfferToast()
      const { aside, close } = withDone(content)
      aside.classList.add('offer-card--done')
      await vi.advanceTimersByTimeAsync(0)

      aside.querySelector<HTMLButtonElement>('.offer-link-btn')!.click()
      await vi.advanceTimersByTimeAsync(0)
      expect(close).toHaveBeenCalledTimes(1)
      expect(getOfferSequence()).toEqual({ onScreen: false, handled: true })

      await vi.advanceTimersByTimeAsync(20000)
      expect(close).toHaveBeenCalledTimes(1)
    })

    it('does not run the closing timer while "Koden är på väg!" is held back (the booking)', async () => {
      const content = page()
      stop = installOfferToast()
      const { aside, close } = withDone(content)
      aside.classList.add('offer-card--done')
      await vi.advanceTimersByTimeAsync(0)
      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await vi.advanceTimersByTimeAsync(20000)
      expect(close).not.toHaveBeenCalled()
      expect(getOfferSequence().onScreen).toBe(false)
    })

    it('is not on screen any more once the bridge is stopped', async () => {
      const content = page()
      stop = installOfferToast()
      card(content)
      await vi.advanceTimersByTimeAsync(0)
      expect(getOfferSequence().onScreen).toBe(true)
      stop()
      stop = null
      expect(getOfferSequence().onScreen).toBe(false)
    })
  })
})
