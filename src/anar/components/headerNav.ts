/**
 * Fördelar länkarna i headern mellan kolumnen till vänster om loggan och
 * kolumnen till höger.
 *
 * Bandet är ett rutnät med två lika breda kolumner runt loggan, och den
 * bredare kolumnen avgör när länkarna får plats på en rad (headerFit.ts). Med
 * alla länkar till vänster och bara Parkering till höger blir vänster kolumn
 * dubbelt så bred som den behöver vara: med Presentkort och Evenemang på
 * (dev-planen har båda) föll raden ihop till menyknappen upp till ca 1800 px.
 *
 * Höger kolumn bär dessutom Öppettider och språkväljaren, som väger ungefär
 * som två länkar, så de räknas med: vänster tar halva summan av länkarna och
 * dessa två, avrundat uppåt. Ordningen är oförändrad (vänster läses först),
 * så panelen på telefon, som listar vänster och sedan höger, är densamma.
 *
 * 4 länkar (Meny, Lunch buffe, Catering, Parkering):            3 + 1
 * 5 länkar (och Presentkort eller Evenemang):                    4 + 1
 * 6 länkar (och båda, så på dev-planen):                         4 + 2
 */
export const RIGHT_COLUMN_EXTRA_WEIGHT = 2

export function splitNav<T>(links: readonly T[]): { left: T[]; right: T[] } {
  const leftCount = Math.ceil((links.length + RIGHT_COLUMN_EXTRA_WEIGHT) / 2)
  return { left: links.slice(0, leftCount), right: links.slice(leftCount) }
}
