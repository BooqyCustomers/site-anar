import { useEffect } from 'react';
import { installBalanceBridge } from '../kitBridge/giftCard';

/**
 * Presentkortskoden på saldosidan (/presentkort/saldo) får bindestrecken av sig själv, som fältet i kundkorgen (ägaren
 * 2026-12-09, se kitBridge/giftCard.ts). Ritar ingenting; hänger på sidan så länge den är öppen.
 */
export default function GiftCodeFormatting() {
  useEffect(() => installBalanceBridge(), []);
  return null;
}
