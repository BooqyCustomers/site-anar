import { BooqyWordmark } from '../../shared/BooqyWordmark';

/**
 * "Drivs av Booqy" längst ned i panelen med kitets flöden (boka bord, beställ avhämtning,
 * catering m.fl.), eftersom det är Booqy som driver just de delarna. Inte i sidfoten.
 *
 * Märket "Booqy" är en länk till booqy.se (owner 2026-12-06). Den öppnas i en ny flik: panelen kan ha ett halvfärdigt
 * formulär eller en bokning på gång, och gästen ska inte tappa den.
 */
export default function PoweredByBooqy() {
  return (
    <p className="kit-panel-credit">
      Drivs av{' '}
      <a className="kit-panel-booqy-link" href="https://booqy.se" target="_blank" rel="noopener noreferrer" translate="no">
        <BooqyWordmark className="kit-panel-booqy" />
      </a>
    </p>
  );
}
