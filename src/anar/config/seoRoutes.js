// Exakta adresser först, sedan adresser som börjar så (gästens egna sidor har id i adressen). Varje sida har en egen titel
// och beskrivning (ägaren 2026-12-10: kitets sidor delade tidigare titel med startsidan). `noindex` för sidor som bara är till
// för en gäst (länkar i sms och mejl) och för felsidan.
const ROUTES = [
  { path: '/', titleKey: 'pageTitle.home', descKey: 'meta.desc.home' },
  { path: '/meny', titleKey: 'pageTitle.meny', descKey: 'meta.desc.meny' },
  { path: '/drinkmeny', titleKey: 'pageTitle.drinkmeny', descKey: 'meta.desc.drinkmeny' },
  { path: '/dagens-lunch', titleKey: 'pageTitle.dagens', descKey: 'meta.desc.dagens' },
  { path: '/kolgrill', titleKey: 'pageTitle.kolgrill', descKey: 'meta.desc.kolgrill' },
  { path: '/historia', titleKey: 'pageTitle.historia', descKey: 'meta.desc.historia' },
  { path: '/parkering', titleKey: 'pageTitle.parkering', descKey: 'meta.desc.parkering' },
  { path: '/kontakt', titleKey: 'pageTitle.kontakt', descKey: 'meta.desc.kontakt' },
  { path: '/bestall-hem', titleKey: 'pageTitle.bestall', descKey: 'meta.desc.bestall' },
  { path: '/catering', titleKey: 'pageTitle.catering', descKey: 'meta.desc.catering' },
  { path: '/boka-bord', titleKey: 'pageTitle.boka', descKey: 'meta.desc.boka' },
  { path: '/bestall', titleKey: 'pageTitle.bestallAvhamtning', descKey: 'meta.desc.bestallAvhamtning' },
  { path: '/presentkort', titleKey: 'pageTitle.presentkort', descKey: 'meta.desc.presentkort' },
  { path: '/presentkort/saldo', titleKey: 'pageTitle.presentkortSaldo', descKey: 'meta.desc.presentkortSaldo' },
  { path: '/integritetspolicy', titleKey: 'pageTitle.integritet', descKey: 'meta.desc.integritet' },
  { path: '/cookies', titleKey: 'pageTitle.cookies', descKey: 'meta.desc.cookies' },
  { path: '/bokningsvillkor', titleKey: 'pageTitle.villkor', descKey: 'meta.desc.villkor' },
  { path: '/ko', titleKey: 'pageTitle.ko', descKey: 'meta.desc.ko' },
  { path: '/evenemang', titleKey: 'pageTitle.evenemang', descKey: 'meta.desc.evenemang' },
  { path: '/biljett', titleKey: 'pageTitle.biljett', descKey: 'meta.desc.biljett' },
  { path: '/bestallning/', prefix: true, noindex: true, titleKey: 'pageTitle.orderStatus', descKey: 'meta.desc.orderStatus' },
  { path: '/bokning/', prefix: true, noindex: true, titleKey: 'pageTitle.bokning', descKey: 'meta.desc.bokning' },
  { path: '/catering/', prefix: true, noindex: true, titleKey: 'pageTitle.cateringRequest', descKey: 'meta.desc.cateringRequest' },
  { path: '/evenemang/', prefix: true, titleKey: 'pageTitle.evenemang', descKey: 'meta.desc.evenemang' },
  { path: '/biljett/', prefix: true, noindex: true, titleKey: 'pageTitle.biljett', descKey: 'meta.desc.biljett' },
];

const NOT_FOUND = { notFound: true, noindex: true, titleKey: 'pageTitle.notFound', descKey: 'meta.desc.notFound' };

/** Rutten för en adress: exakt träff, annars en adress som börjar så, annars felsidan (App.tsx visar den för okända adresser). */
export function routeFor(pathname) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (
    ROUTES.find((r) => !r.prefix && r.path === clean) ??
    ROUTES.find((r) => r.prefix && clean.startsWith(r.path)) ??
    NOT_FOUND
  );
}
