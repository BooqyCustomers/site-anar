import { useEffect, useMemo, useState } from 'react';
import { Select, formatPhoneNational, phoneHref, useLocationInfo } from '@bookingsystemadvancedorg/site-kit';
import OpeningHoursContent from '../components/OpeningHoursContent';
import { useLanguage } from '../i18n/LanguageContext';

const SUBJECT_OPTIONS = [
  { value: 'rekommendation' },
  { value: 'klagomal' },
  { value: 'forsaljare' },
  { value: 'ovrigt' },
];

export default function KontaktPage() {
  const { t } = useLanguage();
  // Meddelandet går till platsens e-post i Booqy (gästens e-postprogram öppnas).
  const { email: CONTACT_EMAIL, phone: CONTACT_PHONE, address: CONTACT_ADDRESS } = useLocationInfo();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const subjectLabel = useMemo(
    () => (subject ? t(`kontakt.subject.${subject}`) : ''),
    [subject, t]
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const label = subjectLabel || subject;
    const mailSubject = t('kontakt.mailSubject', { label });
    const mailBody = t('kontakt.mailBody', { name, email, label, message });
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
  }

  return (
    <main className="kontakt-page" id="kontakt">
      <div className="kontakt-page-panel">
        <header className="kontakt-page-header">
          <p className="kontakt-page-eyebrow">{t('kontakt.eyebrow')}</p>
          <h1 className="kontakt-page-title">{t('kontakt.h1')}</h1>
          {CONTACT_EMAIL && <p className="kontakt-page-intro">{t('kontakt.intro')}</p>}
        </header>

        {/* Uppgifterna överst (ägaren 2026-12-10): den som bara vill ringa eller hitta hit slipper skriva ett meddelande. Allt
            kommer från Booqy (useLocationInfo och platsens veckotider); namn, adress och nummer översätts inte. */}
        <section className="kontakt-info" aria-labelledby="kontakt-info-title">
          <h2 className="kontakt-info-title" id="kontakt-info-title">
            {t('kontakt.infoTitle')}
          </h2>
          <dl className="kontakt-info-list">
            {CONTACT_PHONE && (
              <div className="kontakt-info-row">
                <dt>{t('kontakt.phone')}</dt>
                <dd>
                  <a className="kontakt-info-link" href={phoneHref(CONTACT_PHONE)} translate="no">
                    {formatPhoneNational(CONTACT_PHONE)}
                  </a>
                </dd>
              </div>
            )}
            {CONTACT_EMAIL && (
              <div className="kontakt-info-row">
                <dt>{t('kontakt.email')}</dt>
                <dd>
                  <a className="kontakt-info-link" href={`mailto:${CONTACT_EMAIL}`} translate="no">
                    {CONTACT_EMAIL}
                  </a>
                </dd>
              </div>
            )}
            {CONTACT_ADDRESS && (
              <div className="kontakt-info-row">
                <dt>{t('kontakt.address')}</dt>
                <dd translate="no">{CONTACT_ADDRESS}</dd>
              </div>
            )}
          </dl>
          <h3 className="kontakt-info-subtitle">{t('hours.title')}</h3>
          <OpeningHoursContent className="kontakt-info-hours" staticSections />
        </section>

        {/* Utan e-postadress skulle utkastet sakna mottagare: visa telefonen i stället för formuläret. */}
        {!CONTACT_EMAIL && (
          <p className="notice" role="status">
            {CONTACT_PHONE ? (
              <>
                {t('kontakt.callUs')}{' '}
                <a className="kontakt-info-link" href={phoneHref(CONTACT_PHONE)} translate="no">
                  {formatPhoneNational(CONTACT_PHONE)}
                </a>
                .
              </>
            ) : (
              t('kontakt.noContact')
            )}
          </p>
        )}

        {CONTACT_EMAIL && (
          <form className="kontakt-form" onSubmit={handleSubmit} aria-label={t('kontakt.formTitle')}>
            <div className="kontakt-form-field">
              <label htmlFor="kontakt-name">{t('kontakt.name')}</label>
              <input
                id="kontakt-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="kontakt-form-input"
              />
            </div>

            <div className="kontakt-form-field">
              <label htmlFor="kontakt-email">{t('kontakt.email')}</label>
              <input
                id="kontakt-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="kontakt-form-input"
              />
            </div>

            <div className="kontakt-form-field">
              <label htmlFor="kontakt-subject" id="kontakt-subject-label">{t('kontakt.subject')}</label>
              <Select
                id="kontakt-subject"
                name="subject"
                required
                value={subject}
                onChange={setSubject}
                className="kontakt-form-select"
                placeholder={t('kontakt.subjectPlaceholder')}
                options={SUBJECT_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: t(`kontakt.subject.${opt.value}`),
                }))}
              />
            </div>

            <div className="kontakt-form-field">
              <label htmlFor="kontakt-message">{t('kontakt.message')}</label>
              <textarea
                id="kontakt-message"
                name="message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="kontakt-form-textarea"
              />
            </div>

            <button type="submit" className="kontakt-form-submit">
              {t('kontakt.send')}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
