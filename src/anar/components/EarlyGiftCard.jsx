import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useSite } from '@bookingsystemadvancedorg/site-kit';
import { useLanguage } from '../i18n/LanguageContext';
import {
  CODE_FIELD_ATTR,
  createBoxHost,
  getGiftCardCode,
  installGiftCardBridge,
  setGiftCardCode,
  subscribeGiftCardCode,
} from '../kitBridge/giftCard';

const SERVER_CODE = () => '';

/**
 * Presentkortet i kundkorgen, första steget i Beställ avhämtning (ägaren 2026-12-09). Kitet har fältet först i sista steget,
 * som en liten knapp; här står det öppet under rabattkoden, med bindestrecken som sätts in av sig själva efter var fjärde
 * tecken. Koden fylls i kitets eget fält när gästen kommer till betalningen (kitBridge/giftCard.ts, som också förklarar vad
 * som INTE går: att välja hur mycket av kortet som används, beställnings-API:t tar bara koden). Finns inte funktionen
 * presentkort i planen visas ingenting, som kitets eget fält.
 *
 * Rutan ritas in i kundkorgen med en portal, så den hamnar sist i kitets korg efter rabattkoden. Fältet ligger i kitets
 * formulär, så Enter får inte skicka det (det vore "Fortsätt" till kassan).
 */
export default function EarlyGiftCard() {
  const { config } = useSite();
  const on = Boolean(config.tenant.features.giftCards);
  const { t } = useLanguage();
  const [host] = useState(() => createBoxHost());
  const code = useSyncExternalStore(subscribeGiftCardCode, getGiftCardCode, SERVER_CODE);

  // Bryggan lägger rutan i korgen när korgen finns och tar bort den när steget byts; här ritas bara innehållet in i den.
  // När gästen lämnar sidan (efter en betald beställning, eller för att gå någon annanstans) glöms koden, som kitets eget
  // fält gör: annars stod ett förbrukat kort kvar i rutan vid nästa beställning i samma besök.
  useEffect(() => {
    if (!on) return undefined;
    const bridge = installGiftCardBridge(document, host);
    return () => {
      bridge.uninstall();
      setGiftCardCode('');
    };
  }, [on, host]);

  if (!on) return null;
  const marker = { [CODE_FIELD_ATTR]: '' };
  return createPortal(
    <>
      <label className="cart-gift-title" htmlFor="cart-gift-code">
        {t('gift.title')}
      </label>
      <div className="cart-code-row">
        <input
          id="cart-gift-code"
          {...marker}
          value={code}
          onChange={(event) => setGiftCardCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          dir="ltr"
          translate="no"
          aria-describedby="cart-gift-note"
        />
      </div>
      <p className="cart-note" id="cart-gift-note">
        {t('gift.note')}
      </p>
    </>,
    host,
  );
}
