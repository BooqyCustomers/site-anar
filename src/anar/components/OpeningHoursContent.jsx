import { useId, useState } from 'react';
import { useHoursSections } from '../hooks/useHoursSections';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Tre lägen, och alla anpassar sig efter hur många listor det finns (useHoursSections: veckotiderna,
 * plus avvikande dagar när Booqy har några):
 *  - standard: en <details> per lista (den första öppen)
 *  - staticSections: alla listor synliga med rubrik (rutan på dator)
 *  - accordion: en rubrik per lista som öppnar den, och högst en öppen åt gången
 *    (öppettiderna längst ned på mobil)
 *
 * Finns det bara en lista (inga avvikande dagar) behövs ingen rubrik och inget dragspel: rubriken
 * "Öppettider" står redan ovanför, så tiderna visas direkt. Rotens `data-sections` är antalet listor,
 * för CSS:en (rutan på dator går från två kolumner till en).
 *
 * @param {{ className?: string, sectionIds?: string[] | null, allSectionsOpen?: boolean,
 *   staticSections?: boolean, accordion?: boolean }} props
 */
export default function OpeningHoursContent({
  className = '',
  sectionIds = null,
  allSectionsOpen = false,
  staticSections = false,
  accordion = false,
}) {
  const { t } = useLanguage();
  const all = useHoursSections();
  const baseId = useId();
  const [openId, setOpenId] = useState(null);

  const sections =
    sectionIds && sectionIds.length > 0
      ? sectionIds.map((id) => all.find((s) => s.id === id)).filter(Boolean)
      : all;
  const single = sections.length === 1;
  const rootProps = { 'data-sections': sections.length };

  const tableFor = (section) => (
    <table className="opening-hours-table" aria-label={t(`hours.sections.${section.id}`)}>
      <tbody>
        {section.rows.map((row) => (
          <tr key={`${section.id}-${row.dayKey}`}>
            <th scope="row">{row.label ?? t(`days.${row.dayKey}`)}</th>
            <td>{row.closed ? t('hours.closed') : <span dir="ltr">{row.hours}</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const rowsFor = (section) => (
    <dl className="opening-hours-acc-list">
      {section.rows.map((row) => (
        <div className="opening-hours-acc-row" key={`${section.id}-${row.dayKey}`}>
          <dt>{row.label ?? t(`days.${row.dayKey}`)}</dt>
          <dd>{row.closed ? t('hours.closed') : <span dir="ltr">{row.hours}</span>}</dd>
        </div>
      ))}
    </dl>
  );

  if (accordion) {
    return (
      <div className={`opening-hours opening-hours--accordion ${className}`.trim()} {...rootProps}>
        {sections.map((section) => {
          // En enda lista: inget dragspel, tiderna står direkt (rubriken "Öppettider" finns redan ovanför).
          if (single) {
            return (
              <div
                key={section.id}
                className="opening-hours-acc opening-hours-acc--plain"
                role="group"
                aria-label={t(`hours.sections.${section.id}`)}
              >
                {rowsFor(section)}
              </div>
            );
          }
          const open = openId === section.id;
          const buttonId = `${baseId}-${section.id}-button`;
          const panelId = `${baseId}-${section.id}-panel`;
          return (
            <div key={section.id} className={`opening-hours-acc${open ? ' is-open' : ''}`}>
              <h3 className="opening-hours-acc-heading">
                <button
                  type="button"
                  id={buttonId}
                  className="opening-hours-acc-button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenId(open ? null : section.id)}
                >
                  {t(`hours.sections.${section.id}`)}
                </button>
              </h3>
              <div className="opening-hours-acc-panel" id={panelId} role="region" aria-labelledby={buttonId}>
                <div className="opening-hours-acc-inner">{rowsFor(section)}</div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`opening-hours ${className}`.trim()} {...rootProps}>
      {sections.map((section, i) => {
        if (single) {
          return (
            <div key={section.id} className="opening-hours-section opening-hours-section--plain">
              {tableFor(section)}
            </div>
          );
        }
        return staticSections ? (
          <div
            key={section.id}
            className="opening-hours-section opening-hours-section--static"
          >
            <h3 className="opening-hours-section-title">
              {t(`hours.sections.${section.id}`)}
            </h3>
            {tableFor(section)}
          </div>
        ) : (
          <details
            key={section.id}
            className="opening-hours-section"
            open={allSectionsOpen || i === 0}
          >
            <summary className="opening-hours-summary">
              {t(`hours.sections.${section.id}`)}
            </summary>
            {tableFor(section)}
          </details>
        );
      })}
    </div>
  );
}
