/** Anars fasta texter, på svenska. t() i LanguageContext.jsx slår upp nycklarna. */
export const STRINGS = {
  'hours.sections.special': 'Avvikande dagar',
  'menu.loading': 'Hämtar menyn',
  'menu.error': 'Menyn kunde inte hämtas just nu. Försök igen om en stund eller ring oss.',
  'menu.empty': 'Menyn läggs upp inom kort.',
  'menu.retry': 'Försök igen',
  'meta.brand': 'ANAR Restaurang & Bar',
  'pageTitle.home': 'ANAR Restaurang & Bar',
  'pageTitle.meny': 'Meny - ANAR Restaurang & Bar',
  'pageTitle.drinkmeny': 'Drinkmeny - ANAR Restaurang & Bar',
  'pageTitle.dagens': 'Lunch buffe - ANAR Restaurang & Bar',
  'pageTitle.kolgrill': 'Kolgrill - ANAR Restaurang & Bar',
  'pageTitle.historia': 'Vår historia - ANAR Restaurang & Bar',
  'pageTitle.parkering': 'Parkering - ANAR Restaurang & Bar',
  'pageTitle.kontakt': 'Kontakt - ANAR Restaurang & Bar',
  'pageTitle.bestall': 'Beställ hem - ANAR Restaurang & Bar',
  'pageTitle.catering': 'Catering - ANAR Restaurang & Bar',

  'meta.desc.home':
    'ANAR Restaurang & Bar i Linköping - persisk och afghansk mat, à la carte, kolgrill och drinkmeny. Boka bord och beställ hem.',
  'meta.desc.meny':
    'A la carte-meny med persiska och afghanska rätter. Se kategorier och priser på ANAR Restaurang & Bar, Linköping.',
  'meta.desc.drinkmeny': 'Cocktails, vin och öl. Drinkmeny på ANAR Restaurang & Bar i Linköping.',
  'meta.desc.dagens': 'Lunch buffe i Linköping, tisdag till fredag kl 11-15 på ANAR Restaurang & Bar.',
  'meta.desc.kolgrill': 'Kolgrill och grillrätter från ANAR Restaurang & Bar, Linköping.',
  'meta.desc.historia': 'Läs om ANAR Restaurang & Bar - vår historia och vision i Linköping.',
  'meta.desc.parkering': 'Parkering nära Anar på Djurgårdsgatan - karta och gångavstånd i Linköping.',
  'meta.desc.kontakt': 'Kontakta ANAR Restaurang & Bar - adress, telefon och öppettider i Linköping.',
  'meta.desc.bestall': 'Beställ hem via Uber Eats eller foodora från ANAR Restaurang & Bar, Linköping.',
  'meta.desc.catering': 'Catering från ANAR Restaurang & Bar i Linköping.',

  'nav.meny': 'Meny',
  'nav.drinkmeny': 'Drinkmeny',
  'nav.dagensLunch': 'Lunch buffe',
  'nav.catering': 'Catering',
  'nav.historia': 'Vår historia',
  'nav.parkering': 'Parkering',
  'nav.kontakt': 'Kontakt',
  'nav.presentkort': 'Presentkort',
  'nav.evenemang': 'Evenemang',

  'a11y.navLeft': 'Huvudmeny vänster',
  'a11y.navRight': 'Huvudmeny höger',
  'a11y.home': 'Anar - startsida',
  'a11y.mobileNav': 'Mobilmeny',
  'a11y.closeMenu': 'Stäng meny',
  'a11y.closeDialog': 'Stäng',
  'a11y.closeOffer': 'Stäng erbjudandet',
  'a11y.closeOpeningHours': 'Stäng öppettider',
  'a11y.openMenu': 'Öppna meny',
  'a11y.preFooterNav': 'Snabblänkar och öppettider',
  'a11y.footerPages': 'Mer om Anar',

  'hours.title': 'Öppettider',
  'hours.closed': 'Stängt',
  'hours.sections.restaurant': 'ANAR Restaurang & Bar',

  'days.saturday': 'lördag',
  'days.sunday': 'söndag',
  'days.monday': 'måndag',
  'days.tuesday': 'tisdag',
  'days.wednesday': 'onsdag',
  'days.thursday': 'torsdag',
  'days.friday': 'fredag',

  'orderBar.aria': 'Beställ och boka',
  'orderBar.book': 'Boka bord',
  'orderBar.order': 'Beställ mat',
  'orderBar.optionsAria': 'Hur vill du beställa?',
  'orderBar.optionPickup': 'Avhämtning',
  'orderBar.optionDelivery': 'Leverans',

  'footer.rights': 'Alla rättigheter förbehållna.',
  // Meningen före bolagsnamnet (Footer.jsx lägger till namnet, som aldrig översätts).
  'footer.credit': 'Designat av',

  'map.title': 'Hitta hit',
  'map.name': 'ANAR Restaurang & Bar',
  'map.iframeTitle': 'Karta: ANAR Restaurang & Bar',
  'map.navigate': 'Navigera hit',
  // Varje text är en enda mening i en enda textnod, så att översättaren tar den hel.
  'map.loadNote': 'Kartan hämtas från Google Maps. När du visar den kontaktar din webbläsare Google.',
  'map.load': 'Visa kartan',

  // Cookie-rutan (CookieBanner.jsx) och valet i Cookies-rutan (CookieChoiceNote.jsx). Varje text är en enda textnod.
  'cookie.title': 'Cookies',
  'cookie.text':
    'Webbplatsen sparar bara det som behövs för att boka och beställa. Kartan på startsidan kommer från Google Maps: godkänner du visas den direkt, och då kontaktar din webbläsare Google, som kan sätta egna cookies.',
  'cookie.more': 'Läs mer om cookies',
  'cookie.accept': 'Godkänn',
  'cookie.decline': 'Avböj',
  'cookie.note.title': 'Kartan från Google Maps',
  'cookie.note.text':
    'Ett undantag från texten nedan: kartan på startsidan kommer från Google Maps. Den hämtas bara om du godkänner här eller trycker på Visa kartan, och då kontaktar din webbläsare Google, som kan sätta egna cookies. Därför frågar webbplatsen om ditt samtycke till just kartan.',
  'cookie.note.accepted': 'Ditt val: godkänt.',
  'cookie.note.declined': 'Ditt val: avböjt.',
  'cookie.note.none': 'Du har inte valt än.',

  'reviews.title': 'Omdömen',
  'reviews.scoreGoogle': '4,6 av 5 på Google',
  'reviews.scoreFoodora': '4,5 av 5 på foodora',

  'guestReviews.aria': 'gästomdömen i stapel',

  'meny.heroTitle': 'Meny - a la carte',
  'meny.eyebrow': 'A la carte',
  'meny.lede': 'Välj kategori - endast det avsnittet visas. Priser enligt meny på plats.',
  'meny.filterLabel': 'Kategori',
  'meny.filterAria': 'Menykategorier',
  'meny.chooseCategory': 'Välj kategori',
  'meny.closeSheetAria': 'Stäng menyval',
  'meny.sheetTitle': 'Välj kategori',
  'meny.close': 'Stäng',

  'drink.heroTitle': 'Drinkmeny',
  'drink.eyebrow': 'Bar',
  'drink.lede': 'Välj kategori - priser enligt meny på plats.',
  'drink.filterAria': 'Drinkkategorier',
  'drink.closeSheetAria': 'Stäng kategorival',

  'dagens.title': 'Lunch buffe',
  'dagens.kicker': 'Dagens erbjudande',
  'dagens.hours': 'Tisdag-fredag kl 11-15',
  'dagens.included': 'Ingår dryck, kakor, te, kaffe och soppa.',
  'dagens.grillSub': 'Kolgrill',

  'kolgrill.kicker': 'Från glöden',
  'kolgrill.title': 'KABAB (kolgrill)',
  'kolgrill.lead': 'Tillagningstid för kabab kan ta upp ca 15 min.',
  'kolgrill.panelAria': 'Kabab från kolgrill',

  'historia.eyebrow': 'Om oss',
  'historia.h1': 'Vår historia',
  'historia.intro':
    'En berättelse om två människor, en dröm och en frukt som blev namnet på vår restaurang.',
  'historia.anar.h2': 'Anar - granatäpple',
  'historia.anar.p1':
    'Anar betyder granatäpple på persiska. Frukten står för oss som en symbol för färg, generositet och det som är gott att dela - precis som måltider runt ett bord.',
  'historia.anar.p2':
    'Vår inspiration kommer från den fantastiska frukten anar, eller granatäpple som vi säger här i Sverige.',
  'historia.vision.h2': 'Vår vision',
  'historia.vision.p1':
    'Vi kommer ursprungligen från Iran, och vår vision är att ge Sverige en genuin upplevelse av vårt älskade hemland - genom smaker, kryddor och gästfrihet som känns äkta och varm.',
  'historia.dream.h2': 'Från dröm till dörrarna på Djurgårdsgatan',
  'historia.dream.p1':
    'Bakom Anar står Mustafa Molaiy och Shima Mahdawy, som träffades i Finspång och länge sparat och planerat för att en dag få öppna en egen restaurang. Efter år av förberedelser - och utbildning i att driva restaurang i Sverige - blev visionen verklighet i en klassisk Linköpingslokal vid Djurgårdsgatan och Lasarettsgatan, där det tidigare legat en välkänd pizzeria. Lokalen har rustats upp och fått nytt liv som Anar.',
  'historia.dream.p2':
    'I köket och på golvet möts inspiration från Iran och Afghanistan: ris och saffran, kött och kyckling, bönor och örter - rätter som vi vill att ni ska känna skillnad på, både i smak och i hur de serveras.',
  'historia.dream.p3':
    'Mustafa och Shima beskriver själva hur det känns att gå från anställda till egna företagare: större ansvar, mer hjärta i varje dag, och en längtan efter att gästerna ska trivas och vilja komma tillbaka.',
  'historia.quote':
    'Att driva en egen restaurang har varit min dröm hela livet. Jag älskar mat och ägnar mig åt matlagning flera timmar om dagen.',
  'historia.quoteFooter': '- Shima Mahdawy, i intervju med Corren',
  'historia.media.h2': 'I media',
  'historia.media.alt':
    'Mustafa Molaiy och Shima Mahdawy vid restaurangentrén, som i Correns reportage inför öppning',
  'historia.media.link': 'Correns artikel',
  'historia.media.captionTail':
    ' inför öppning. Foto: Dennis Petersson / Östgöta Correspondenten',
  'historia.media.captionLead': 'Mustafa & Shima vid lokalen i samband med ',
  'historia.media.p1':
    'När vi öppnade skrev Östgöta Correspondenten om satsningen och lokalen - om drömmen, huset vid Trädgårdsföreningen och vägen hit.',
  'historia.media.readLink':
    'Läs artikeln: "Öppnar persisk restaurang i klassiska lokalen" (Corren)',

  'parkering.eyebrow': 'Hitta plats',
  'parkering.h1': 'Parkering',
  'parkering.introStart':
    'Parkeringsmöjligheter i närheten av Anar. Avstånden är ungefärliga promenadavstånd från restaurangen. På kartan: ',
  'parkering.introLogo': 'Anar-logotypen',
  'parkering.introEnd': ' markerar restaurangen, blå nål = parkering.',
  'parkering.mapH2': 'Karta',
  // En enda mening i en enda textnod: delas den kring ett namn översätts delarna var för sig, och dåligt.
  'parkering.mapNote': 'Alla parkeringar och Anar visas som punkter. Klicka på en punkt för detaljer.',
  'parkering.listH2': 'Platser och avstånd',
  'parkering.spaces': 'parkeringsplatser',
  'parkering.mapsLink': 'Visa på Google Maps',

  'kontakt.eyebrow': 'Hör av dig',
  'kontakt.h1': 'Kontakt',
  'kontakt.intro': 'Skicka ett meddelande till oss. Vi återkommer så snart vi kan.',
  'kontakt.name': 'Namn',
  'kontakt.email': 'E-post',
  'kontakt.subject': 'Ämne',
  'kontakt.subjectPlaceholder': 'Välj ämne',
  'kontakt.message': 'Meddelande',
  'kontakt.send': 'Skicka',
  'kontakt.subject.rekommendation': 'Rekommendation',
  'kontakt.subject.klagomal': 'Klagomål',
  'kontakt.subject.forsaljare': 'Försäljare',
  'kontakt.subject.ovrigt': 'Övrigt',
  'kontakt.mailSubject': 'Kontakt Anar - {label}',
  'kontakt.mailBody':
    'Namn: {name}\nE-post: {email}\nÄmne: {label}\n\n{message}',

  'bestall.eyebrow': 'Leverans',
  'bestall.h1': 'Beställ hem',
  'bestall.intro': 'Välj hur du vill beställa - vi finns på Uber Eats och foodora.',
  'bestall.viaWeb': 'Via webb',
  'bestall.openApp': 'Öppna i app',
  'catering.h1': 'Catering',
  'catering.status': 'Under utveckling',

  'gift.title': 'Har du ett presentkort?',
  'gift.note': 'Skriv koden här. Det som finns på kortet dras av när du betalar, resten betalar du med kort.',
};
