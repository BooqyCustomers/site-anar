import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSite } from '@bookingsystemadvancedorg/site-kit';
import logoImg from '../images/logo.webp';
import MoreMenu from './MoreMenu';
import OpeningHoursDropdown from './OpeningHoursDropdown';
import OpeningHoursModal from './OpeningHoursModal';
import LanguageSwitcher from './LanguageSwitcher';
import { useLanguage } from '../i18n/LanguageContext';
import useHideOnScroll from '../hooks/useHideOnScroll';
import useHasEvents from '../hooks/useHasEvents';
import { useHeaderFit } from './headerFit';
import { splitNav } from './headerNav';

// Drinkmeny ligger inte i navet (ägaren 2026-11-30: drinkarna finns redan under Meny); sidan finns kvar på /drinkmeny.
// Kö ligger inte heller i navet (ägaren 2026-11-30); sidan /ko finns kvar i App.tsx.
const BASE_NAV = [
  { key: 'nav.meny', to: '/meny' },
  { key: 'nav.dagensLunch', to: '/dagens-lunch' },
  { key: 'nav.catering', to: '/catering' },
];

const LAST_NAV = [{ key: 'nav.parkering', to: '/parkering' }];

// Drinkmeny, Vår historia och Kontakt (ägaren 2026-12-10, de låg tidigare bara i sidfoten och Drinkmeny under Meny): under
// "Mer" i raden på dator (MoreMenu.jsx), och som egna länkar i sidomenyn på telefon och surfplatta. Sidfoten har kvar sina.
const MORE_NAV = [
  { key: 'nav.drinkmeny', to: '/drinkmeny' },
  { key: 'nav.historia', to: '/historia' },
  { key: 'nav.kontakt', to: '/kontakt' },
];

export default function Header() {
  const { t } = useLanguage();
  const { config, location } = useSite();
  const { features } = config.tenant;
  // Boka bord och Beställ mat i menyn på telefon och surfplatta (som knapparna i OrderBar.jsx, samma villkor):
  // Boka bord när planen har bokning. Beställ mat är en enda länk till avhämtningen när planen har den, annars till
  // Beställ hem; på beställningssidan väljer man sedan mellan Avhämtning och Leverans (OrderBar.jsx).
  const canPickup = Boolean(features.ordering && location.ordering?.pickup);
  const ACTIONS = [
    ...(features.reservations ? [{ key: 'orderBar.book', to: '/' }] : []),
    { key: 'orderBar.order', to: canPickup ? '/bestall' : '/bestall-hem' },
  ];
  // Funktioner från planen: visas bara när restaurangen har dem. Evenemang visas dessutom bara när det finns något på
  // evenemang (ägaren 2026-12-02, useHasEvents.js): utan evenemang är länken borta, och den kommer när de läggs upp.
  const hasEvents = useHasEvents(Boolean(features.events), location.locationId);
  const NAV = [
    ...BASE_NAV,
    ...(features.giftCards ? [{ key: 'nav.presentkort', to: '/presentkort' }] : []),
    ...(hasEvents ? [{ key: 'nav.evenemang', to: '/evenemang' }] : []),
    ...LAST_NAV,
  ];
  // Jämnt fördelade kring loggan (headerNav.ts): den bredare kolumnen avgör när raden får plats.
  const { left: LEFT_NAV, right: RIGHT_NAV } = splitNav(NAV);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoursModalOpen, setHoursModalOpen] = useState(false);
  const menuBtnRef = useRef(null);
  const closeBtnRef = useRef(null);
  const openingHoursDesktopRef = useRef(null);
  const prevMenuOpen = useRef(false);
  const fitRef = useRef(1);
  const headerRef = useRef(null);
  const probeRef = useRef(null);
  const brandRef = useRef(null);
  const leftListRef = useRef(null);
  const rightListRef = useRef(null);
  const endRef = useRef(null);
  const langRef = useRef(null);
  const drawerRef = useRef(null);
  // Länkarna på en rad när de får plats (mätt, headerFit.ts), annars i panelen bakom menyknappen.
  const fit = useHeaderFit(
    {
      header: headerRef,
      probe: probeRef,
      brand: brandRef,
      leftList: leftListRef,
      rightList: rightListRef,
      end: endRef,
      tools: langRef,
    },
    menuOpen,
    // Länkarna får plats i raden igen: panelen har ingen menyknapp längre, så den stängs.
    (next) => {
      if (next === 0) setMenuOpen(false);
    },
  );
  const linksInRow = fit === 0;
  // Gömd när man scrollar nedåt, synlig när man scrollar uppåt; alltid synlig medan en meny är öppen.
  const { hidden, stuck } = useHideOnScroll(headerRef, { paused: menuOpen || hoursModalOpen });

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // header.css göms de klistrade raderna i sidan medan menyn är öppen.
    document.documentElement.classList.add('nav-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      document.documentElement.classList.remove('nav-open');
    };
  }, [menuOpen]);

  // Headerns höjd till CSS (--header-h): kalkylbrickan och andra klistrade delar lägger sig under den,
  // eller högst upp när den är gömd.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;
    const root = document.documentElement;
    const set = () => root.style.setProperty('--header-h', `${hidden ? 0 : el.offsetHeight}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--header-h');
    };
  }, [hidden]);

  useEffect(() => {
    fitRef.current = fit;
  }, [fit]);

  // Menyn öppen: fokus till menyns egen stängknapp (menyknappen i headern är då gömd). Stängd: tillbaka till menyknappen.
  useEffect(() => {
    if (menuOpen) {
      closeBtnRef.current?.focus({ preventScroll: true });
    } else if (prevMenuOpen.current) {
      // Menyknappen finns inte när länkarna står i raden: då den första länken.
      if (fitRef.current === 0) headerRef.current?.querySelector('.site-header-nav a')?.focus({ preventScroll: true });
      else menuBtnRef.current?.focus();
    }
    prevMenuOpen.current = menuOpen;
  }, [menuOpen]);

  // Tab stannar i den öppna panelen: stängknappen, länkarna och Öppettider, runt igen.
  const trapTab = (e) => {
    if (!menuOpen || e.key !== 'Tab') return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    const items = [...drawer.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    if (items.length === 0) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const next = i === -1 ? 0 : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length;
    items[next].focus();
  };

  return (
    <>
      {/* Medan sidomenyn är öppen åker hela headern uppåt (och går inte att tabba in i); menyn har egen stängknapp. */}
      <header
        ref={headerRef}
        inert={menuOpen}
        data-fit={fit}
        className={`site-header${stuck ? ' site-header--stuck' : ''}${hidden ? ' site-header--hidden' : ''}${menuOpen ? ' site-header--menu-open' : ''}`}
      >
        {/* Osynligt mått för headerFit.ts: bandets sidomarginal och kolumnavstånd när länkarna står i raden. */}
        <span className="site-header-probe" ref={probeRef} aria-hidden="true" />
        <div className="site-header-gutter" aria-hidden="true" />

        <nav
          className={`site-header-nav site-header-nav--left${linksInRow ? '' : ' site-header-off'}`}
          aria-label={t('a11y.navLeft')}
          aria-hidden={linksInRow ? undefined : true}
          inert={!linksInRow}
        >
          <ul ref={leftListRef}>
            {LEFT_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{t(item.key)}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <Link ref={brandRef} className="site-header-brand" to="/" aria-label={t('a11y.home')} onClick={closeMenu}>
          <img src={logoImg} alt="" width={88} height={88} />
        </Link>

        {/* Höger kolumn: länkarna, sedan språkväljaren längst till höger (och på telefon menyknappen). */}
        <div className="site-header-end" ref={endRef}>
          <nav
            className={`site-header-nav site-header-nav--right${linksInRow ? '' : ' site-header-off'}`}
            aria-label={t('a11y.navRight')}
            aria-hidden={linksInRow ? undefined : true}
            inert={!linksInRow}
          >
            <ul ref={rightListRef}>
              {RIGHT_NAV.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{t(item.key)}</Link>
                </li>
              ))}
              <li>
                <MoreMenu items={MORE_NAV} />
              </li>
              <li>
                <OpeningHoursDropdown
                  ref={openingHoursDesktopRef}
                  open={hoursModalOpen}
                  onOpenChange={setHoursModalOpen}
                />
              </li>
            </ul>
          </nav>

          <div className="site-header-tools">
            <LanguageSwitcher ref={langRef} />
            <button
              ref={menuBtnRef}
              type="button"
              className={`site-header-burger${menuOpen ? ' site-header-burger--open' : ''}`}
              aria-hidden={linksInRow ? true : undefined}
              inert={linksInRow}
              aria-label={menuOpen ? t('a11y.closeMenu') : t('a11y.openMenu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-drawer"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span className="site-header-burger-line" aria-hidden="true" />
              <span className="site-header-burger-line" aria-hidden="true" />
              <span className="site-header-burger-line" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div
        className={`mobile-drawer-backdrop${menuOpen ? ' mobile-drawer-backdrop--visible' : ''}`}
        aria-hidden="true"
        onClick={closeMenu}
      />

      <aside
        id="mobile-drawer"
        ref={drawerRef}
        onKeyDown={trapTab}
        className={`mobile-drawer${menuOpen ? ' mobile-drawer--open' : ''}`}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        <button
          ref={closeBtnRef}
          type="button"
          className="mobile-drawer-close"
          aria-label={t('a11y.closeMenu')}
          onClick={closeMenu}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <nav aria-label={t('a11y.mobileNav')}>
          {/* Först det man gör (boka, beställa), en tunn linje, sedan sidorna. */}
          <ul className="mobile-drawer-list mobile-drawer-list--actions">
            {ACTIONS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={closeMenu}>
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mobile-drawer-list">
            {LEFT_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={closeMenu}>
                  {t(item.key)}
                </Link>
              </li>
            ))}
            {RIGHT_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={closeMenu}>
                  {t(item.key)}
                </Link>
              </li>
            ))}
            {MORE_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={closeMenu}>
                  {t(item.key)}
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="mobile-drawer-hours-trigger"
                onClick={() => {
                  closeMenu();
                  setHoursModalOpen(true);
                }}
              >
                {t('hours.title')}
              </button>
            </li>
          </ul>
        </nav>
      </aside>

      <OpeningHoursModal
        open={hoursModalOpen}
        onClose={() => setHoursModalOpen(false)}
        desktopTriggerContainerRef={openingHoursDesktopRef}
      />
    </>
  );
}
