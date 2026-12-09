import { useEffect, useState } from 'react';
import { useMenuList } from '@bookingsystemadvancedorg/site-kit';
import { isLunchCategory } from '../data/booqyMenu';
import { GIVE_UP_MS, hidingCss, PENDING_CSS } from '../lib/orderCategoryCss';

/**
 * Lunch buffe (kategorin "Dagens lunch Buffe" i Booqy) står på sin egen sida och går inte att beställa för avhämtning,
 * så den ska inte vara med bland kategorierna på /bestall. Kitets beställsida kan inte filtrera sin meny (OrderFlow har
 * inga egenskaper), därför döljs sektionen och knappen med CSS (lib/orderCategoryCss.js). Kategorin står kvar i Booqy och
 * på lunchsidan. Bryggan är tillfällig: den ska bort när Booqy har ett eget val per kategori för vad som går att beställa.
 *
 * Kitet och den här komponenten hämtar menyn var för sig, och kitets sektioner hann synas några millisekunder innan vår
 * dölj-regel kom (726 mot 738 ms, uppmätt): lunchsektionen målades och försvann, och allt under den hoppade (CLS 0,15 på
 * 390 px, gränsen är 0,1; e2e `ux` /bestall Core Web Vitals). Därför hålls kitets meny osynlig, men kvar i layouten
 * (`visibility`), tills vårt svar är framme; sedan gäller dölj-regeln redan när menyn visas. Ett fel i vårt anrop eller
 * en timer (GIVE_UP_MS) släpper menyn, så den aldrig blir kvar osynlig.
 */
export default function HideLunchFromOrder() {
  const { categories, loading } = useMenuList();
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setGaveUp(true), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, []);

  if (loading && !gaveUp) return <style data-order-without-lunch="pending">{PENDING_CSS}</style>;
  const css = hidingCss(categories.filter((c) => isLunchCategory(c.name)).map((c) => c.categoryId));
  return css ? <style data-order-without-lunch="">{css}</style> : null;
}
