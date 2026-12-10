import { readCookieChoice, subscribeCookieChoice } from '../lib/cookieChoice'
import { markWelcomeHandled, setWelcomeOnScreen } from '../lib/offerSequence'

/**
 * Välkomsterbjudandet ("20 % på din nästa beställning", kitets `OfferCard`) som ett meddelande nere till vänster (owner
 * 2026-12-10). Det ersätter rutan över hela skärmen från 2026-12-02: en liten ruta i hörnet, utan mörk bakgrund och utan att låsa
 * sidan, som gästen stänger med krysset och som då blir den lilla cirkeln med rabatten igen.
 *
 * Först efter cookie-svaret. Erbjudandet samlar in en e-postadress, så det kommer efter cookie-frågan (CookieBanner.jsx) och inte
 * ovanpå den: tills gästen har svarat Godkänn eller Avböj (lib/cookieChoice.ts, vilket svar som helst) göms kortet, cirkeln och
 * kitets flik (`data-offer-hold` på kortet, `data-offer-wait` på <html>, welcome-offer.css). Kitet gör sitt som vanligt (fördröjning,
 * rullning, sidor, hur ofta); kortet finns i sidan men syns inte, och visas i samma stund som gästen svarar. Gäster som svarat
 * tidigare (svaret gäller 12 månader) ser det som förut, när kitet visar det.
 *
 * Kitet ritar kortet nere i hörnet (`position: fixed`, inset-inline-end), och där la det sig över Veckans erbjudande, som ligger nere
 * till höger. Här står det nere till vänster, samma plats som cirkeln, så att de två meddelandena inte täcker varandra på en bred
 * skärm. Utseendet hänger på `data-offer-toast`, som sätts här (welcome-offer.css), inte på kitets klass. Det är inte en modal:
 * ingen dialogroll, inget `inert`, ingen låst sida, ingen bakgrund. Kortet är kitets `role="region"` med rubriken som namn.
 * Det tar inte fokus när det kommer (ett meddelande som dyker upp medan gästen läser ska inte flytta tangentbordet); det gör det
 * bara när gästen själv öppnat det från cirkeln, eftersom cirkeln då försvinner under fokus.
 *
 * På telefon visar kitet först en liten flik (`.offer-peek`) som gästen trycker på för att öppna kortet: den fälls ut direkt, en
 * gång, så att erbjudandet är samma ruta på alla skärmar. Fliken syns aldrig målad: den fälls ut innan webbläsaren ritar.
 *
 * Inte mitt i bokningen: har gästen börjat använda bokningen (ett tryck i bokningsrutan, som Veckans erbjudande stänger sig av, eller
 * tangentbordsfokus i den medan fokus är kvar där) göms erbjudandet (`data-offer-hold`) i stället för att visas, för att ett meddelande ovanpå bokningen
 * och bordsplanen vore i vägen (kitets eget hörnkort lade sig över bokningen, e2e-testerna för bokningen hittade det). Göms
 * kortet tar kitet inte bort det: byter gästen sida blir det kitets egen flik ("en gång per besök"), eller visas igen på nästa
 * sida, och då är gästen inte längre mitt i bokningen (bryggan glömmer det vid sidbyte).
 *
 * Stänger gästen meddelandet utan att ta koden (kryssknappen, eller Escape när fokus är i kortet) fälls det ihop till en cirkel med
 * rabatten ("20 %") nere till vänster (owner 2026-12-05), och ett tryck på cirkeln öppnar meddelandet igen. Kitet har ingen väg
 * tillbaka efter en stängning (det kommer ihåg "stängd" och visar inte kortet mer under besöket), så kitets stängning hindras
 * (klicket och Escape fångas i fångstfasen innan kitet ser dem): kitet tror att kortet fortfarande är öppet, och bryggan döljer
 * biljetten (`data-offer-collapsed`, welcome-offer.css) och lägger cirkeln (`.offer-bubble`) i kortet. Då hamnar inget nytt i
 * webbläsaren (ingen lagringsnyckel) och kitets logik för sidbyte gäller som förut: kortet lever kvar så länge kitet har det, och
 * gästen kan fortfarande ta koden. Byter gästen sida utan att ha rört formuläret gör kitet kortet till sin egen flik
 * (`.offer-tab`), som har samma utseende som cirkeln (welcome-offer.css); ett tryck på den öppnar meddelandet (flaggan nollas).
 * Har gästen tagit koden ("Koden är på väg!") stänger kryssknappen som förut, utan cirkel (kitet kommer ihåg att koden är tagen).
 * En ny omladdning av sidan visar meddelandet igen efter kitets fördröjning (kitet har inte fått veta att gästen stängde det).
 *
 * Meddelandet och cirkeln ligger över Veckans erbjudande eller cookie-rutan när de täcker hörnet nere till vänster (ett ark längst
 * ned på telefon): `--offer-bubble-lift`.
 *
 * Stegvis (owner 2026-12-10): cookie-rutan, sedan meddelandet, sedan Veckans erbjudande, aldrig två samtidigt. Bryggan berättar
 * för lib/offerSequence.ts när meddelandet syns (`onScreen`) och när gästen är klar med det (`handled`: krysset, eller beskedet
 * "Koden är på väg!" har stängts), och Veckans erbjudande (WeeklyOfferPopup.jsx) väntar på det. Beskedet "Koden är på väg!" stänger
 * kitet aldrig av sig självt, så bryggan stänger det efter `DONE_VISIBLE_MS` (kitets egen "Stäng"-knapp, så kitet minns att koden är
 * tagen) om inte tangentbordsfokus är där; annars skulle Veckans erbjudande aldrig komma efter en skickad e-post.
 *
 * Temporärt, som de andra bryggorna: när kitet har ett eget val för var kortet ligger och en hopfälld cirkel tas den här modulen
 * och welcome-offer.css bort. Kitet känns igen på klasserna `offer-card`, `offer-card--open`, `offer-card--done`,
 * `offer-peek-open`, `offer-stub-percent`, `offer-tab` och `offer-close`.
 */

const CARD = 'aside.offer-card'
const OPEN = 'offer-card--open'
const DONE = 'offer-card--done'
const FOLDED = 'data-offer-collapsed'
const TOAST = 'data-offer-toast'
const HOLD = 'data-offer-hold'
const WAIT = 'data-offer-wait'
const BUBBLE = 'offer-bubble'
const LIFT = '--offer-bubble-lift'
/** Börjar Veckans erbjudande närmare vänsterkanten än så täcker det meddelandet och cirkeln (12 px från kanten, och luft). */
const BUBBLE_ZONE = 80
/** Det som kan ligga över hörnet nere till vänster: Veckans erbjudande och cookie-rutan (CookieBanner.jsx). */
const COVERS = '.weekly-offer, .cookie-banner'
/** Bokningsrutan (kitets flöde i Anars panel) och hållningsbannern: att gästen använt dem är att hen är mitt i bokningen. */
const BOOKING = '.kit-panel, .hold-banner'
/** Hur länge beskedet "Koden är på väg!" står kvar innan bryggan stänger det (tid att läsa tre rader). */
const DONE_VISIBLE_MS = 8000
/** Är tangentbordsfokus på beskedet vid den tiden väntar stängningen så här länge till. */
const DONE_RETRY_MS = 2000

/** Rabatten som siffror ("20") ur kortets stubb eller flik, så att cirkeln visar samma som kortet. */
function percentOf(card: HTMLElement): string | null {
  const text = card.querySelector('.offer-stub-percent, .offer-peek-percent')?.textContent ?? ''
  return text.match(/\d+(?:[.,]\d+)?/)?.[0] ?? null
}

function makeBubble(card: HTMLElement, onOpen: () => void): HTMLButtonElement {
  const percent = percentOf(card)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = BUBBLE
  // Kitets översättare tar aria-label på nya noder; siffran i cirkeln är skyddad.
  button.setAttribute('aria-label', percent ? `Öppna erbjudandet: ${percent} % rabatt` : 'Öppna erbjudandet')
  const label = document.createElement('span')
  label.setAttribute('aria-hidden', 'true')
  label.setAttribute('translate', 'no')
  label.textContent = percent ? `${percent} %` : '%'
  button.append(label)
  button.addEventListener('click', onOpen)
  return button
}

export function installOfferToast(): () => void {
  const root = document.documentElement
  // Kortet har fällts ut en gång av oss; gästen kan sedan själv välja något annat (kitet har ingen väg tillbaka till fliken).
  const expanded = new WeakSet<Element>()
  // Kortet som just nu visas som meddelande.
  let shown: HTMLElement | null = null
  // Gästen har tryckt i bokningen på den här sidan: erbjudandet göms då tills hen byter sida.
  let pressed = false
  // Tangentbordsfokus är i bokningen just nu: erbjudandet göms medan fokus är kvar där, men inte när det bara passerar (meddelandet
  // ligger sist i sidan, så den som tabbar dit passerar bokningen på vägen).
  let focusInside = false
  // Gästen har stängt meddelandet utan att ta koden: det är en cirkel tills hen trycker på den (eller på kitets flik). Flaggan lever
  // kvar när kitet tar bort kortet och ritar det igen (en annan sida, tillbaka), så att meddelandet inte öppnas av sig själv igen.
  let folded = false
  // Gästen öppnade meddelandet från cirkeln: fokus går till kortet när det visas (cirkeln, som hade fokus, försvinner då).
  let focusWhenShown = false
  // Har gästen svarat på cookie-frågan? Läses här och när svaret ändras, inte vid varje ändring i sidan.
  let answered = readCookieChoice() !== null
  let path = window.location.pathname
  let coverWatch: ResizeObserver | null = null
  // Gästen har skickat sin e-post (kortet har visat "Koden är på väg!"): när kortet sedan är borta är hen klar med erbjudandet.
  let claimed = false
  let doneTimer = 0

  // Meddelandet, cirkeln och kitets flik ligger över det som täcker hörnet nere till vänster: Veckans erbjudande eller cookie-rutan,
  // som på telefon är ett ark längst ned (på en bred skärm ligger de till höger respektive i mitten eller till höger). Måttet
  // skrivs på <html>, eftersom fliken ligger utanför kortet.
  const updateLift = () => {
    let lift = 0
    if (document.querySelector(`.${BUBBLE}, .offer-tab, [${TOAST}]`)) {
      for (const cover of document.querySelectorAll<HTMLElement>(COVERS)) {
        coverWatch?.observe(cover)
        if (cover.getBoundingClientRect().left < BUBBLE_ZONE) lift = Math.max(lift, cover.offsetHeight + (parseFloat(getComputedStyle(cover).bottom) || 0))
      }
    }
    if (lift > 0) root.style.setProperty(LIFT, `${Math.round(lift)}px`)
    else root.style.removeProperty(LIFT)
  }
  if (typeof ResizeObserver !== 'undefined') coverWatch = new ResizeObserver(updateLift)

  const sync = () => {
    if (window.location.pathname !== path) {
      path = window.location.pathname
      pressed = false
      focusInside = false
    }
    const busy = pressed || focusInside
    // Tills gästen har svarat på cookie-frågan syns varken meddelandet, cirkeln eller kitets flik.
    const waiting = !answered
    root.toggleAttribute(WAIT, waiting)
    const card = document.querySelector<HTMLElement>(CARD)
    // Hopfälld: bara när koden inte är tagen (då stänger kitet kortet som förut).
    const isFolded = card !== null && folded && !card.classList.contains(DONE)
    let bubble: HTMLButtonElement | null = null
    if (card) {
      card.toggleAttribute(HOLD, busy || waiting)
      card.toggleAttribute(FOLDED, isFolded)
      bubble = card.querySelector<HTMLButtonElement>(`:scope > .${BUBBLE}`)
      if (isFolded && !bubble) {
        bubble = makeBubble(card, unfold)
        card.append(bubble)
      } else if (!isFolded && bubble) {
        bubble.remove()
        bubble = null
      }
    }
    const usable = card && !busy && !waiting && !isFolded ? card : null
    if (usable && !usable.classList.contains(OPEN) && !expanded.has(usable)) {
      expanded.add(usable)
      usable.querySelector<HTMLButtonElement>('.offer-peek-open')?.click()
    }
    const current = usable && usable.classList.contains(OPEN) ? usable : null
    if (shown && shown !== current) {
      shown.removeAttribute(TOAST)
      shown = null
    }
    if (current) {
      current.setAttribute(TOAST, '')
      shown = current
      if (focusWhenShown) {
        focusWhenShown = false
        current.tabIndex = -1
        current.focus({ preventScroll: true })
      }
    }
    updateLift()

    setWelcomeOnScreen(current !== null)
    const done = card?.classList.contains(DONE) ?? false
    if (done) claimed = true
    else if (claimed) {
      // Kitet har stängt kortet efter att koden tagits: gästen är klar med erbjudandet.
      claimed = false
      markWelcomeHandled()
    }
    if (done && current && !doneTimer) doneTimer = window.setTimeout(closeDone, DONE_VISIBLE_MS)
    else if ((!done || !current) && doneTimer) {
      window.clearTimeout(doneTimer)
      doneTimer = 0
    }
  }

  /**
   * Beskedet "Koden är på väg!" har stått en stund: stäng det med kitets egen knapp, om inte tangentbordet är i det (gästen har
   * själv tabbat dit). Musen räknas inte: den ligger kvar över kortet efter klicket på "Skicka", så ett väntande på att musen
   * lämnar kortet hade lämnat beskedet kvar och Veckans erbjudande aldrig kommit (provat i en riktig webbläsare).
   */
  function closeDone() {
    doneTimer = 0
    const card = shown
    if (!card || !card.classList.contains(DONE)) return
    if (card.contains(document.activeElement)) {
      doneTimer = window.setTimeout(closeDone, DONE_RETRY_MS)
      return
    }
    card.querySelector<HTMLButtonElement>('.offer-link-btn, .offer-close')?.click()
  }

  /** Gästen stänger meddelandet utan att ta koden: hopfälld till cirkeln. Hade fokus legat i kortet går det till cirkeln. */
  function fold() {
    const hadFocus = shown !== null && shown.contains(document.activeElement)
    folded = true
    markWelcomeHandled()
    sync()
    if (hadFocus) document.querySelector<HTMLButtonElement>(`${CARD} > .${BUBBLE}`)?.focus({ preventScroll: true })
  }
  /** Ett tryck på cirkeln: meddelandet öppnas igen. */
  function unfold() {
    folded = false
    focusWhenShown = true
    sync()
  }

  const inBooking = (target: EventTarget | null) => target instanceof Element && target.closest(BOOKING) !== null
  // Gömningen gäller i samma stund (inte först vid nästa ändring i sidan).
  const onPointerDown = (event: PointerEvent) => {
    if (!inBooking(event.target) || pressed) return
    pressed = true
    sync()
  }
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target
    if (!inBooking(target) || !(target instanceof Element) || focusInside) return
    try {
      if (target.matches(':focus-visible')) {
        focusInside = true
        sync()
      }
    } catch {
      // En webbläsare utan :focus-visible: bara tryck räknas.
    }
  }
  const onFocusOut = (event: FocusEvent) => {
    if (!focusInside || inBooking(event.relatedTarget)) return
    focusInside = false
    sync()
  }

  // Kryssknappen hindras innan kitet ser klicket, så att kitet inte stänger kortet. Efter att koden tagits (offer-card--done)
  // går klicket vidare: kitet stänger då kortet och minns att koden är tagen.
  const onClick = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest('.offer-tab')) {
      // Kitets egen flik öppnar meddelandet igen (kitet ritar ett nytt kort): det ska inte fällas ihop på en gång.
      folded = false
      return
    }
    const button = target.closest('.offer-close')
    const card = button?.closest(CARD)
    if (!button || !card || card.classList.contains(DONE)) return
    event.preventDefault()
    event.stopPropagation()
    fold()
  }
  // Escape i kortet fungerar som kryssknappen. Kitet lyssnar på window i bubbelfasen, så fångstfasen på window kommer före den.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    const card = shown
    if (!card || card.classList.contains(DONE) || !card.contains(document.activeElement)) return
    event.stopPropagation()
    fold()
  }
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', onFocusOut)
  document.addEventListener('click', onClick, true)
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('resize', updateLift)
  // Cookie-svaret (här, eller i en annan flik): meddelandet visas i samma stund. Svarade gästen med en knapp i cookie-rutan ligger
  // fokus där och försvinner med rutan: det går då till meddelandet, så att tangentbordet och skärmläsaren inte tappar var de är
  // (meddelandet ligger annars sist i sidan, långt från där gästen var). Bara vid själva svaret, inte när meddelandet kommer senare.
  const unsubscribe = subscribeCookieChoice(() => {
    answered = readCookieChoice() !== null
    focusWhenShown = answered && document.activeElement instanceof Element && document.activeElement.closest('.cookie-banner') !== null
    sync()
    focusWhenShown = false
  })

  // Kortet kommer och går (kitet ritar det efter en stund) och byter klass när det fälls ut: båda syns här.
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  sync()

  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('focusout', onFocusOut)
    document.removeEventListener('click', onClick, true)
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('resize', updateLift)
    unsubscribe()
    observer.disconnect()
    coverWatch?.disconnect()
    window.clearTimeout(doneTimer)
    setWelcomeOnScreen(false)
    shown = null
    root.style.removeProperty(LIFT)
    root.removeAttribute(WAIT)
    for (const card of document.querySelectorAll<HTMLElement>(CARD)) {
      card.removeAttribute(TOAST)
      card.removeAttribute(FOLDED)
      card.removeAttribute(HOLD)
      card.querySelector(`:scope > .${BUBBLE}`)?.remove()
    }
  }
}
