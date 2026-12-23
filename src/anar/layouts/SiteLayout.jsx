import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary, OfferCard, SkelCard, trackPage, useKeepTerms, useSite } from '@bookingsystemadvancedorg/site-kit';
import kebabPoster from '../images/kebab-poster.webp';
import kebabMp4 from '../images/kebab.mp4';
import kebabWebm from '../images/kebab.webm';
import bgHistoria from '../images/aboutus/bakgrund_bild.webp';
import bgKontakt from '../images/contact.webp';
import bgBestall from '../images/delivery/delivery_background-3840.webp';
import bgBestallSmall from '../images/delivery/delivery_background-1920.webp';
import { bgSet } from '../data/backgrounds';
import BackgroundLayers from '../components/BackgroundLayers';
import BackgroundVideo from '../components/BackgroundVideo';
import CookieBanner from '../components/CookieBanner';
import DrinkMenyBackground from '../components/DrinkMenyBackground';
import DagensLunchBackground from '../components/DagensLunchBackground';
import Header from '../components/Header';
import OrderBar from '../components/OrderBar';
import Footer from '../components/Footer';
import LegalPopups from '../components/LegalPopups';
import MobilePreFooterNav from '../components/MobilePreFooterNav';
import Seo from '../components/Seo';
import SkipLink from '../components/SkipLink';
import { useLanguage } from '../i18n/LanguageContext';
import { installBookingFlow } from '../kitBridge/bookingFlow';
import { installChipRail } from '../kitBridge/chipRail';
import { installConfirmBar } from '../kitBridge/confirmBar';
import { installHoldGlide } from '../kitBridge/holdGlide';
import { installLegalToc } from '../kitBridge/legalToc';
import { installOfferToast } from '../kitBridge/offerToast';
import { installPlanLabels } from '../kitBridge/planLabels';
import { installPlanLens } from '../kitBridge/planLens';
import { installPlanText } from '../kitBridge/planText';
import { installPlanZoom } from '../kitBridge/planZoom';
import { installTableMode } from '../kitBridge/tableMode';
import { installTableWarning } from '../kitBridge/tableWarning';

// Meny, Catering/Kolgrill och Parkering har en liggande och en stående version var (data/backgrounds.js). Kontakt, Vår
// historia och Beställ hem har en enda bild var, som täcker skärmen (cover). Startsidan har en video med en poster-bild
// (BackgroundVideo.jsx; var en GIF på 7,6 MB före 2026-12-10).
const BACKGROUND = {
  home: { video: { poster: kebabPoster, mp4: kebabMp4, webm: kebabWebm } },
  meny: { set: bgSet('anar') },
  kolgrill: { set: bgSet('kollgrill') },
  kontakt: { src: bgKontakt },
  parkering: { set: bgSet('parking') },
  historia: { src: bgHistoria },
  bestall: { src: bgBestall, small: bgBestallSmall },
};

export default function SiteLayout() {
  const { pathname } = useLocation();
  const { config, location } = useSite();
  const marketing = config.tenant.features.marketing;
  const { t } = useLanguage();
  // Anars namn översätts aldrig, inte heller i sidtitlar, kartan och beskrivningar.
  useKeepTerms([t('meta.brand'), 'ANAR', 'Anar']);
  // Rubriken över innehållsförteckningen på de juridiska sidorna (kitBridge/legalToc.ts). En ref så att bryggorna inte sätts upp
  // på nytt när `t` får en ny identitet; texten är svenska och kitet översätter den i sidan.
  const tocTitle = useRef(t('toc.title'));
  // Sajtens tillägg till bokningen (kitBridge): rullning mellan delarna, namn på dörrar och fönster från backenden, valet
  // "Automatiskt vald" eller "Välj bord själv", tydlig varning för bord som inte går att boka, ett förstoringsglas för
  // musen och zoomknappar för mobil. Dessutom mjuk rullning när man väljer kategori på Beställ avhämtning, och
  // Välkomsterbjudandet som ett meddelande nere till vänster, först efter cookie-svaret (offerToast.ts).
  useEffect(() => {
    const flow = installBookingFlow();
    const stops = [
      flow.stop,
      installPlanLabels(location.locationId),
      installTableMode(location.locationId, () => flow.advance('mode')),
      installTableWarning(),
      installPlanLens(),
      installPlanZoom(),
      installPlanText(),
      installChipRail(),
      installConfirmBar(),
      installHoldGlide(),
      installLegalToc(document, tocTitle.current),
      installOfferToast(),
    ];
    return () => stops.forEach((stop) => stop());
  }, [location.locationId]);
  // Besöksstatistik utan cookies, bara med marknadsföring i planen.
  useEffect(() => {
    if (marketing) trackPage(location.locationId, pathname);
  }, [marketing, location.locationId, pathname]);
  const isMeny = pathname === '/meny';
  const isDrinkMeny = pathname === '/drinkmeny';
  const isDagensLunch = pathname === '/dagens-lunch';
  const isKolgrill = pathname === '/kolgrill';
  const isHistoria = pathname === '/historia';
  const isParkering = pathname === '/parkering';
  const isKontakt = pathname === '/kontakt';
  const isBestall = pathname === '/bestall-hem';
  const isCatering = pathname === '/catering';
  const bgKey = isBestall
    ? 'bestall'
    : isKontakt
      ? 'kontakt'
      : isParkering
        ? 'parkering'
        : isHistoria
          ? 'historia'
          : isKolgrill || isCatering
            ? 'kolgrill'
            : isMeny
              ? 'meny'
              : 'home';

  const landingClass = [
    'landing',
    isMeny && 'landing--meny',
    isDrinkMeny && 'landing--drinkmeny',
    isDagensLunch && 'landing--dagenslunch',
    isKolgrill && 'landing--kolgrill',
    isHistoria && 'landing--historia',
    isParkering && 'landing--parkering',
    isKontakt && 'landing--kontakt',
    isBestall && 'landing--bestall',
    isCatering && 'landing--catering',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={landingClass}>
      <SkipLink />
      <Seo />
      {isDrinkMeny ? (
        <DrinkMenyBackground />
      ) : isDagensLunch ? (
        <DagensLunchBackground />
      ) : BACKGROUND[bgKey].video ? (
        <BackgroundVideo key={bgKey} {...BACKGROUND[bgKey].video} />
      ) : (
        <BackgroundLayers key={bgKey} {...BACKGROUND[bgKey]} />
      )}
      <div className="landing-scrim" aria-hidden="true" />

      <div className="landing-content">
        <CookieBanner />
        <Header />
        <OrderBar />
        <ErrorBoundary>
          <Suspense fallback={<SkelCard label="Hämtar sidan" />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
        {marketing && <OfferCard key={location.locationId} />}
        <Footer>
          <MobilePreFooterNav />
        </Footer>
        <LegalPopups />
      </div>
    </div>
  );
}
