/**
 * Får bakgrunden röra sig? Nej när gästen har bett om mindre rörelse (prefers-reduced-motion) eller slagit på Spara data
 * (Save-Data: navigator.connection.saveData, som mobilwebbläsare har ett läge för); då visas bara posterbilden. Läses när
 * sidan ritas första gången och följer sedan ändringar av rörelseinställningen medan sidan är öppen.
 */
type SaveDataConnection = { saveData?: boolean }

export function saveDataOn(): boolean {
  if (typeof navigator === 'undefined') return false
  const connection = (navigator as Navigator & { connection?: SaveDataConnection }).connection
  return connection?.saveData === true
}

export function reducedMotionQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia('(prefers-reduced-motion: reduce)')
}

export function motionAllowed(): boolean {
  if (saveDataOn()) return false
  return !(reducedMotionQuery()?.matches ?? false)
}
