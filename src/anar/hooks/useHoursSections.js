import { useLocationInfo, useSite } from '@bookingsystemadvancedorg/site-kit';
import { restaurantRows } from '../data/openingHours';

/**
 * Listorna med öppettider, bara det som finns i Booqy: platsens veckotider som restaurangen har
 * skrivit in dem (data/openingHours.js) och de avvikande dagarna (stängt, andra tider, ingen
 * onlinebokning, de närmaste 60 dagarna). Inga egna tider: Booqy har inga separata lunch-,
 * middags- eller avhämtningstider.
 *
 * Antalet listor är ett: veckotiderna, eller två när det finns avvikande dagar. Innehållet
 * (OpeningHoursContent) och rutan (OpeningHoursModal) anpassar sig efter det antalet.
 */
export function useHoursSections() {
  const { location } = useSite();
  const { specialDays } = useLocationInfo();
  return [
    { id: 'restaurant', rows: restaurantRows(location.businessHours) },
    ...(specialDays.length
      ? [{ id: 'special', rows: specialDays.map((d) => ({ dayKey: d.date, label: d.label, hours: d.text })) }]
      : []),
  ];
}
