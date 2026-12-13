/**
 * Låser sidan så att den inte rullar bakom en modal ruta, utan att sidan hoppar.
 *
 * Förut sattes `overflow: hidden` på <body>. På den här sajten är <html> det som rullar (`overflow-y: auto`) och <body> är lika
 * högt som fönstret (`height: 100%`) med innehållet utanför: en <body> med `overflow: hidden` blir då en egen låda som klipper
 * innehållet, <html> får bara fönstrets höjd att rulla och sidan hoppar till toppen. Efter stängningen låg gästen kvar där uppe.
 *
 * Här låses <html> i stället: ett element med `overflow: hidden` behåller sin rullning, så sidan står kvar där den var och är
 * på samma ställe när rutan stängs. `scrollbar-gutter: stable` håller plats för rullningslisten så att sidan bakom inte
 * flyttar sig i sidled när den försvinner. Står sidan ändå på ett annat ställe efteråt sätts den tillbaka.
 *
 * Flera lås på en gång (en ruta över en annan) räknas: sidan släpps först när den sista rutan stängs.
 */

let locks = 0
let saved: { y: number; overflow: string; gutter: string } | null = null

export function lockPageScroll(): () => void {
  const html = document.documentElement
  if (locks === 0) {
    saved = { y: window.scrollY, overflow: html.style.overflow, gutter: html.style.getPropertyValue('scrollbar-gutter') }
    html.style.overflow = 'hidden'
    html.style.setProperty('scrollbar-gutter', 'stable')
  }
  locks += 1

  let released = false
  return () => {
    if (released) return
    released = true
    locks -= 1
    if (locks > 0 || !saved) return
    const { y, overflow, gutter } = saved
    saved = null
    html.style.overflow = overflow
    if (gutter) html.style.setProperty('scrollbar-gutter', gutter)
    else html.style.removeProperty('scrollbar-gutter')
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' })
  }
}
