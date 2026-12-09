/**
 * Presentkortskoden har 16 tecken och skrivs XXXX-XXXX-XXXX-XXXX. Gästen ska slippa skriva bindestrecken: de sätts in av sig
 * själva efter var fjärde tecken (ägaren 2026-12-09). Kitets egen sida för saldo tar bort mellanslag och bindestreck och kräver
 * 16 tecken, så det som räknas som en del av koden är allt utom mellanslag och bindestreck (också de långa varianterna som
 * följer med när en kod klistras in från ett mejl eller ett dokument).
 */

export const GIFT_CODE_LENGTH = 16
export const GIFT_CODE_GROUP = 4

/** Mellanslag och alla slags streck: inget av det är en del av koden. */
const SEPARATORS = /[\s\u2010-\u2015\u2212-]/g

/** Bara tecknen i koden, med stora bokstäver, högst 16. */
export function giftCodeCharacters(raw: string): string {
  return raw.replace(SEPARATORS, '').toUpperCase().slice(0, GIFT_CODE_LENGTH)
}

/**
 * Koden med bindestreck efter var fjärde tecken: "abcdefgh" blir "ABCD-EFGH". `closeGroup` sätter strecket direkt efter ett
 * fullt block ("ABCD" blir "ABCD-"), så det syns så fort gästen skrivit det fjärde tecknet; vid radering ska det vara av,
 * annars går strecket aldrig att ta bort (Backspace på "ABCD-" skulle sätta tillbaka det).
 */
export function formatGiftCardCode(raw: string, closeGroup = false): string {
  const chars = giftCodeCharacters(raw)
  const groups: string[] = []
  for (let i = 0; i < chars.length; i += GIFT_CODE_GROUP) groups.push(chars.slice(i, i + GIFT_CODE_GROUP))
  const joined = groups.join('-')
  const lastGroupFull = chars.length > 0 && chars.length % GIFT_CODE_GROUP === 0 && chars.length < GIFT_CODE_LENGTH
  return closeGroup && lastGroupFull ? `${joined}-` : joined
}

/** Var markören ska stå i den formaterade texten: efter det `significant`:e tecknet i koden (strecken räknas inte). */
export function caretInFormatted(formatted: string, significant: number, skipDash: boolean): number {
  let seen = 0
  let i = 0
  while (i < formatted.length && seen < significant) {
    if (formatted[i] !== '-') seen += 1
    i += 1
  }
  if (skipDash && formatted[i] === '-') i += 1
  return i
}

/** Hur många tecken av koden som står före markören i den text gästen just ändrade. */
export function significantBefore(raw: string, caret: number): number {
  return raw.slice(0, caret).replace(SEPARATORS, '').length
}

/** Gäller ändringen att skriva (eller klistra in)? Annars raderas något och strecket ska inte sättas tillbaka. */
export function isInsertion(inputType: string | undefined): boolean {
  return !inputType || inputType.startsWith('insert') || inputType === 'historyUndo' || inputType === 'historyRedo'
}
