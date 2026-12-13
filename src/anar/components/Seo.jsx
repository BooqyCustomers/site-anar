import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';
import { useLanguage as useKitLanguage } from '@bookingsystemadvancedorg/site-kit';
import { defaultOgImage, siteOrigin } from '../config/site';
import { routeFor } from '../config/seoRoutes';

function ensureMeta(property, content) {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[property="${property}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function ensureMetaName(name, content) {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setRobots(noindex) {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector('meta[name="robots"][data-seo]');
  if (!noindex) {
    existing?.remove();
    return;
  }
  const el = existing ?? document.createElement('meta');
  el.setAttribute('name', 'robots');
  el.setAttribute('content', 'noindex');
  el.setAttribute('data-seo', '');
  if (!existing) document.head.appendChild(el);
}

const OG_LOCALES = { sv: 'sv_SE', en: 'en_GB', es: 'es_ES', ar: 'ar_AR', fa: 'fa_IR' };

/**
 * Uppdaterar titel, beskrivning, canonical och Open Graph/Twitter per rutt.
 */
export default function Seo() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const kitLang = useKitLanguage().lang;

  useEffect(() => {
    const route = routeFor(pathname);
    const title = t(route.titleKey);
    const description = t(route.descKey);
    const url = `${siteOrigin()}${route.prefix || route.notFound ? pathname : route.path}`;
    const ogImage = defaultOgImage();

    document.title = title;
    setRobots(Boolean(route.noindex));
    ensureMetaName('description', description);

    ensureMeta('og:type', 'website');
    ensureMeta('og:site_name', t('meta.brand'));
    ensureMeta('og:title', title);
    ensureMeta('og:description', description);
    ensureMeta('og:url', url);
    ensureMeta('og:image', ogImage);
    ensureMeta('og:locale', OG_LOCALES[kitLang] ?? 'sv_SE');

    ensureMetaName('twitter:card', 'summary_large_image');
    ensureMetaName('twitter:title', title);
    ensureMetaName('twitter:description', description);
    ensureMetaName('twitter:image', ogImage);
  }, [pathname, t, kitLang]);

  return null;
}
