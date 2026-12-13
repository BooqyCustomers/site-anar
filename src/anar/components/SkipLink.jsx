import { useLanguage } from '../i18n/LanguageContext';

/**
 * "Hoppa till innehållet": första länken i sidan (ägaren 2026-12-10), osynlig tills tangentbordet når den. Sidorna har olika
 * id på sin <main>, så länken tar sidans första <main>, ger den ett tabindex så att fokus kan flyttas dit och flyttar fokus
 * dit; nästa Tab hamnar då i innehållet och inte i headerns länkar.
 */
export default function SkipLink() {
  const { t } = useLanguage();
  const go = (event) => {
    const main = document.querySelector('main');
    if (!main) return;
    event.preventDefault();
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start' });
  };
  return (
    <a className="skip-link" href="#main" onClick={go}>
      {t('a11y.skip')}
    </a>
  );
}
