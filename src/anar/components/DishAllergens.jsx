import { allergenText } from '@bookingsystemadvancedorg/site-kit';

/**
 * Rättens allergener från Booqy (`allergens`, EU:s 14 allergener som koder), som en rad under
 * beskrivningen: "Innehåller: Fisk, Soja". Texterna är kitets (`allergenText`), samma som i
 * cateringformuläret. Saknar rätten allergener (eller har bara koder kitet inte känner) visas ingenting.
 *
 * Raden är en hel sats i en och samma textnod: den översätts som en helhet (se CLAUDE.md,
 * översättningsanteckningarna), och allergenerna ska läsas på gästens språk.
 */
export default function DishAllergens({ item, className = '' }) {
  const text = allergenText(item.allergens);
  if (!text) return null;
  return <p className={`menu-allergens ${className}`.trim()}>{text}</p>;
}
