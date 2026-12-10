import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * "Mer" i headern på dator (ägaren 2026-12-10): Drinkmeny, Vår historia och Kontakt som en liten lista under en knapp, så att
 * raden med länkar inte blir för bred (Header.jsx, headerFit.ts mäter knappen som en av länkarna). På telefon och surfplatta
 * står samma tre länkar i sidomenyn. Det är en knapp med aria-expanded och en lista med länkar, inte en ARIA-meny: Escape
 * stänger och ger fokus tillbaka till knappen, ett klick utanför och att fokus lämnar listan stänger den också.
 */
export default function MoreMenu({ items }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div
      className="site-header-dropdown site-header-more"
      ref={rootRef}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="site-header-dropdown-trigger"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        {t('nav.more')}
        <span className={`site-header-dropdown-chevron${open ? ' site-header-dropdown-chevron--open' : ''}`} aria-hidden />
      </button>
      <ul className="site-header-more-list" id={listId} hidden={!open}>
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} onClick={() => setOpen(false)}>
              {t(item.key)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
