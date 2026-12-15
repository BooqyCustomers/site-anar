import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ScrollToTop } from './shared/ScrollToTop'
import { SiteProvider, configureSiteKit } from '@bookingsystemadvancedorg/site-kit'
import outfitUrl from '@fontsource/outfit/files/outfit-latin-500-normal.woff2?url'
import App from './App'
import { Canonical } from './shared/Canonical'
import { installDefault2dView } from './anar/kitBridge/floorView'
import { registerCookieChoiceInKitList } from './anar/lib/cookieChoiceList'
import '@fontsource/outfit/300.css'
import '@fontsource/outfit/400.css'
import '@fontsource/outfit/500.css'
import '@fontsource/outfit/600.css'
// Välkomsterbjudandets ruta (welcome-offer.css) har sin egen font
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import '@fontsource/plus-jakarta-sans/800.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/500-italic.css'
// Persiska och arabiska (typography.css): bara den arabiska delen, som hämtas först när en sida på de språken visas
import '@fontsource/vazirmatn/arabic-400.css'
import '@fontsource/vazirmatn/arabic-500.css'
import '@fontsource/vazirmatn/arabic-600.css'
import '@fontsource/vazirmatn/arabic-700.css'
import '@bookingsystemadvancedorg/site-kit/styles.css'
import './anar/styles/index.css'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined

// Planritningen börjar i 2D, 3D är ett val (kitet startar i 3D, src/anar/kitBridge/README.md).
installDefault2dView()

// Cookie-rutans svar och Googles karta står i kitets lista över det som sparas, som Cookies-sidan ritar.
registerCookieChoiceInKitList()

configureSiteKit({
  apiBaseUrl,
  devTenantSlug: import.meta.env.VITE_DEV_TENANT_SLUG as string | undefined,
  menuImageBaseUrl: import.meta.env.VITE_MENU_IMAGE_BASE_URL as string | undefined,
  // Stripes kortfält ritas i Outfit, som resten av sajten (kitets förval är Archivo och Martian Mono).
  paymentFonts: { sans: outfitUrl, sansFamily: 'Outfit' },
})

// Exempeldata medan restaurangen inte har lagt in sitt i Booqy: bara i
// dev-bygget (vite.config.ts). I prod är villkoret en konstant och modulen
// kommer inte med i bygget (src/devPlaceholders/bundle.test.ts).
const ready: Promise<unknown> =
  import.meta.env.VITE_BOOQY_PLACEHOLDERS === 'true'
    ? import('./devPlaceholders').then((m) => m.startPlaceholders(apiBaseUrl))
    : Promise.resolve()

void ready
  .catch(() => undefined)
  .then(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <BrowserRouter>
          <ScrollToTop />
          <Canonical origin={import.meta.env.VITE_CANONICAL_ORIGIN as string | undefined} />
          <SiteProvider>
            <App />
          </SiteProvider>
        </BrowserRouter>
      </StrictMode>,
    ),
  )
