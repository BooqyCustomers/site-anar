/**
 * Rullningen när bordet hålls ("Bekräfta bord") och när gästen byter bord (granskningen 2026-12-10, rättat efter att gästen
 * märkt det på telefon: efter "Bekräfta bord" stod sidan kvar nere vid "Fortsätt till kortgaranti" i stället för att börja
 * vid "Dina uppgifter").
 *
 * Kitet rullar själv, i två fall, till sidhuvudet (`section.page-head`, ref `headRef` i BokaBordPage.tsx) med sin `glideTo(...,
 * { block: 'start' })`: när bordet hålls (stegen 1 till 3 viks ihop och "Dina uppgifter" visas, då ska gästen se stegraden och
 * uppgifterna från början, inte sidfoten som sidan annars står kvar vid) och i "Byt bord" (tillbaka till början). Men bokningens
 * sidhuvud är `display: contents` sedan stegraden gjordes klistrad (booking-steps.css, punkt 9), och ett sådant element har ingen
 * ruta: dess mått är alla noll, så kitet räknar ut "rulla 16 px uppåt" och sidan blir stående där den var (mätt: 1730 till
 * 1713 px, "Dina uppgifter" 1168 px ovanför skärmen).
 *
 * Kitets rullning görs därför overksam (`scroll-margin-top: 0.001px` på sidhuvudet i booking-steps.css: kitet räknar då en
 * rullning på en tusendels pixel och rör inte sidan) och den här bryggan rullar i stället, till rubriken "Boka bord" överst i
 * panelen, så att rubriken, stegraden, bordshållningen och "Dina uppgifter" syns i sina naturliga lägen under varandra. Där
 * ligger stegraden ännu inte fast, så inget ligger bakom den klistrade raden eller bordshållningen.
 *
 * - Bara vid en förändring: bordet börjar hållas (steg 4 finns, och fanns inte förut), eller gästen tryckte på knappen i
 *   bordshållningen ("Byt bord") och steg 4 försvann. Att hållet går ut av sig självt flyttar inte sidan (kitet gör det inte).
 * - Headern gömmer sig när sidan rullar nedåt och visas när den rullar uppåt (useHideOnScroll), och en synlig header ligger över
 *   toppen av sidan. Rubriken läggs därför under headern när headern kommer att synas (rullning uppåt, eller målet nära sidans
 *   topp), annars nära överkanten.
 * - Samma motor som resten av bokningens rullning (lib/glide.ts): avbryts av gästens egen rullning, ingen animation med
 *   reducerad rörelse, startar i nästa tick.
 *
 * Tas bort, med regeln i booking-steps.css, när kitet rullar till ett element som har en ruta (eller sidhuvudet inte längre är
 * `display: contents`).
 */
import { glideTo } from '../lib/glide'
import { stepNumbered } from './bookingFlow'

/** Luft (px) mellan överkanten av rullningsytan, eller headern, och rubriken. */
export const GAP_PX = 8
/** Samma gränser som useHideOnScroll: under så här långt ner visas headern alltid, och en rörelse uppåt över gränsen visar den. */
const HIDE_AFTER_PX = 80
const SLACK_PX = 6
/** Så länge efter ett tryck på "Byt bord" räknas att steg 4 försvinner för att gästen bytte bord. */
const CHANGE_WINDOW_MS = 3000

const heldNow = (): boolean => stepNumbered('4') !== null

/** Rubriken "Boka bord" överst i panelen som har bokningen (sidhuvudet själv har ingen ruta). */
function panelTop(): HTMLElement | null {
  const panel = document.querySelector('form.booking')?.closest('.kit-panel')
  const head = panel?.querySelector<HTMLElement>(':scope > .page-head')
  return head?.querySelector<HTMLElement>(':scope > h1') ?? head ?? null
}

/**
 * Var rubriken ska hamna (px från fönstrets överkant) när rullningen är klar. Exporterad för testen.
 *
 * Headern gömmer sig när sidan rullar nedåt förbi `HIDE_AFTER_PX` och visas annars (useHideOnScroll). Landar rubriken nedanför
 * den gränsen efter en rullning nedåt är headern alltså gömd och rubriken kan ligga nära överkanten; i alla andra fall (rullning
 * uppåt, eller landning nära sidans topp) är headern synlig och rubriken läggs under den.
 */
export function landingOffset(absoluteTop: number, from: number, headerHeight: number): number {
  const landingIfHidden = absoluteTop - GAP_PX
  return landingIfHidden > HIDE_AFTER_PX && landingIfHidden > from + SLACK_PX ? GAP_PX : headerHeight + GAP_PX
}

export function installHoldGlide(): () => void {
  let held = heldNow()
  let changingUntil = 0
  let timer = 0

  const run = () => {
    timer = 0
    const target = panelTop()
    if (!target) return
    const header = document.querySelector<HTMLElement>('.site-header')
    const absoluteTop = target.getBoundingClientRect().top + window.scrollY
    const offset = landingOffset(absoluteTop, window.scrollY, header ? header.getBoundingClientRect().height : 0)
    void glideTo(target, { offset })
  }
  // Rullningen startar i nästa tick, som de andra: kitet hinner ritta klart (och flytta fokus) först.
  const schedule = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(run, 0)
  }

  const onClick = (event: MouseEvent) => {
    const target = event.target
    if (target instanceof Element && target.closest('.hold-banner button')) changingUntil = Date.now() + CHANGE_WINDOW_MS
  }
  const observer = new MutationObserver(() => {
    const now = heldNow()
    if (now === held) return
    held = now
    if (now) schedule()
    else if (Date.now() <= changingUntil) {
      changingUntil = 0
      schedule()
    }
  })
  document.addEventListener('click', onClick, true)
  observer.observe(document.body, { childList: true, subtree: true })

  return () => {
    document.removeEventListener('click', onClick, true)
    observer.disconnect()
    window.clearTimeout(timer)
  }
}
