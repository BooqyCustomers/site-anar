# Temporary bridge: the floor plan starts in 2D

site-kit (0.5.0 too) starts the floor plan in booking step 3 in 3D
(`useState('3d')` in `BokaBordPage.tsx`, no setting). Anar wants 2D first,
with 3D as a choice, so `floorView.ts` presses the kit's "2D" button the
first time a view toggle (`.floor-view-toggle`) is drawn, before the first
frame. The guest's own choice is remembered until the page reloads.
Installed in `src/main.tsx` (`installDefault2dView()`).

When the site bumps to a site-kit release with its own default view (or a
setting for it), delete this folder and the `installDefault2dView()` call in
`src/main.tsx`.

Anar's table colours are the `--seat-*` tokens in `src/anar/styles/kit.css`;
the table picker itself (breathing tables, pick effect, glide) is the kit's
since 0.4.0.

## Second bridge: names on doors and windows (`planLabels.ts`)

The layout API gives every door a `kind` ("entrance", "kitchen"), but site-kit
draws all doors alike and its types leave `kind` out. `planLabels.ts` fetches
the same layout (`layoutApi.getPublicActiveLayout`) and puts a small text on
each door and window in the 2D and 3D plan (Entré, Kök, Dörr, Fönster). It is
installed from `SiteLayout.jsx` with the location id, the styles are in
`src/anar/styles/plan-labels.css`, and the kit's translator translates the
text because it is real text in the page.

It matches by order (the N-th door in the page is the N-th door in the data)
and names nothing when the counts differ. When site-kit names doors and
windows itself, delete `planLabels.ts`, its test, `plan-labels.css` and the
`installPlanLabels` call in `SiteLayout.jsx`.

## Third to ninth bridge: the table choice, the magnifying lens, the zoom buttons, the booking sections, the warning and the plan text

Both work on booking step 3 ("Välj ert bord") and are installed together with
`planLabels.ts` from `SiteLayout.jsx`. `layoutData.ts` fetches the layout once
per location for all of them.

- `tableMode.ts` (+ `plan-mode.css`): two choices at the top of step 3,
  "Automatiskt vald" (first) and "Välj bord själv", none chosen at first. In the
  first the bridge presses one of the kit's table buttons (a single table with
  the fewest seats that fit, random among equals), and the plan and the list
  are hidden until the guest switches back. The plan stays visible before any
  choice (the shared e2e tests pick a table right after the time). It needs
  `.booking-step > .booking-step-fields` (site-kit 0.8), `.booking-table-list` and the `data-option` on its
  buttons.
- `planLens.ts` (+ `plan-lens.css`): a round lens that follows the mouse over the
  2D or 3D plan and shows a 2.2 times larger copy of it. Mouse only. It needs
  `.f3d-scene` and `.floor-svg-frame`.

- `planZoom.ts` (+ `plan-zoom.css`): "+" and "-" buttons on the plan for mobile
  (700 px and narrower, or a touch screen). 2D: the SVG gets bigger in a scroll
  box; 3D: the scene is scaled around the middle and an up and down drag moves
  it. It sets `--plan-zoom` and `data-plan-zoom` on `.floor-wrap`. It needs
  `.floor-wrap`, `.floor-svg-frame` and `.f3d-scene`.

When site-kit has its own "any table" choice, magnifier and zoom, delete the
modules, their tests, the CSS files and the calls in `SiteLayout.jsx`.

- `bookingFlow.ts`: the booking goes section by section. A click on a date or on
  plus and minus for the number of people rolls the page to "Välj tid", a click
  on a time rolls to "Välj ert bord", and "Välj bord själv" rolls to the plan.
  It uses `src/anar/lib/stepGuide.ts` (the same engine as the catering form).
  It finds the parts by what is in them (site-kit 0.15 has no number in the heading), and needs
  `form.booking`, `.date-tile`, `.party-btn` and `.booking-times`.
- `tableWarning.ts` (+ `plan-warning.css`): a table that cannot be booked gives
  an amber warning with a triangle and the line "Välj ett bord som lyser." after
  the kit's own reason (`p.table-info`), rolled into view if it is off screen.
- `planText.ts` (+ `plan-text.css`): readable table numbers and seats in the 2D plan, also for low vision. It measures the screen
  pixels per unit of each plan (`--plan-k` on the SVG) so that the CSS can give the text a minimum size on the screen (number
  15 px, seats 11 px) however small the plan is drawn. The CSS also covers the 3D labels. It needs `.floor-svg` and the
  kit's classes `.floor-svg-table-label`, `.floor-svg-table-seats` and `.f3d-table-label`.

## Tenth bridge: the category rail on Beställ avhämtning (`chipRail.ts`)

- `chipRail.ts` (+ `order-chips.css`): the kit draws the categories as anchor links (`.chip-rail a.chip[href="#bestall-..."]`), so a
  click jumped hundreds of pixels in one frame. A plain click is now taken over and the page glides to the section with the site's
  own smooth scroll (`lib/glide.ts`, new `offset` option): the section lands just under the sticky rail, counted from the rail as it
  is (one or two rows high, header shown or hidden). The kit's own `onClick` (the active category) still runs, and `useHideOnScroll`
  keeps the header still during the glide. Ctrl, Cmd, Shift, Alt and the middle button go to the browser. On a desktop with a mouse
  (1001 px and up) the CSS also wraps the rail instead of clipping the last category, and gives the last section a minimum height so
  it can reach the rail (otherwise the page ended first and the category was never marked). It needs `.chip-rail`, `a.chip` and
  the sections' ids from the links. Remove it if the kit scrolls smoothly itself.

## Eleventh bridge: the welcome offer as a message at the bottom left (`offerToast.ts`)

- `offerToast.ts` (+ `welcome-offer.css`, which also gives the message the look of a light paper ticket with the font Plus Jakarta Sans, 2026-12-05):
  the kit's `OfferCard` ("20 % på din nästa beställning") is a corner card at the bottom right, and there it lay on top of "Veckans erbjudande".
  From 2026-12-02 to 2026-12-10 it was a box over the whole screen (a modal); from 2026-12-10 it is a message at the bottom LEFT (same
  place as the circle), not a modal: no dialog role, no `inert`, no locked page, no dark background. The kit's own logic is untouched: when
  it shows, on which pages, how often, what is remembered about the guest closing it (in the tab, not a cookie) and the counting of views.
  The look hangs on `data-offer-toast`, set by the bridge when the card is open and shown.
- AFTER THE COOKIE ANSWER: the offer collects an e-mail address, so it waits for the guest's answer to the cookie box (`lib/cookieChoice.ts`,
  either Godkänn or Avböj): until then the card is hidden with `data-offer-hold` (`display: none`) and the kit's own tab `.offer-tab` with
  `data-offer-wait` on `<html>`. The kit does its normal timing; the message appears the moment the guest answers (the bridge subscribes with
  `subscribeCookieChoice`). If the guest answered with a button in the cookie box the focus goes to the message (the button goes with the box);
  it never takes focus at any other time, except when the guest opened it from the circle.
- On a phone the kit first shows a small tab (`.offer-peek`); it is opened at once, once, before it is painted. NOT while the guest is in the
  middle of the booking (a press in `.kit-panel` or `.hold-banner`, which lasts until the page changes, or keyboard focus in it, which lasts only
  while the focus stays there): then the card is hidden with `data-offer-hold` at once (the kit keeps it and turns it into its own tab or shows
  it again when the guest changes page, which the bridge notices and forgets the booking), because a message over the screen while a table is
  held (with a clock) is in the way, and so was the kit's corner card or tab (the shared e2e `home` spec found it covering the table picker).
  It needs `aside.offer-card`, `offer-card--open`, `.offer-peek-open` and `.offer-close`. Remove it, with the CSS, when the kit has a choice for
  where the card is and a collapsed state.
- When the guest closes the message without taking the code (the cross, or Escape when the focus is in it) it folds into a round button with the
  percent at the bottom left (`.offer-bubble`, owner 2026-12-05), and a press on it opens the message again (the focus follows: to the circle
  when the cross had it, to the card when the circle is pressed). The kit has no way back after its own close (it remembers "closed" in the tab
  and never shows the card again), so the bridge stops the kit's close (a capture-phase click on `.offer-close` and a capture-phase Escape on
  `window`): the kit still thinks the card is open, the bridge hides the ticket (`data-offer-collapsed`) and puts the circle in the card.
  Nothing is stored in the browser. After the code is taken (`offer-card--done`) the cross and Escape go to the kit as before, and no circle
  follows. The kit's own tab `.offer-tab` (a page change without touching the form) has the same look and place; the bridge keeps the card
  folded when the kit draws it again. `--offer-bubble-lift` on `<html>` lifts the message and the circle above Veckans erbjudande or the
  cookie box when they cover the corner (a phone); the message is then at most as high as the screen allows (at least 16 rem, it scrolls
  inside). Needs `offer-card--done`, `.offer-stub-percent` and `.offer-tab` as well. A proper fix is a collapsed state (or a controlled
  `open`) in the kit's `OfferCard`; then remove this part.
- ONE AT A TIME (owner 2026-12-10, "stegvis"): first the cookie box, then the welcome offer, and when the guest has typed in an e-mail
  address or pressed the cross, "Veckans erbjudande" (`WeeklyOfferPopup.jsx`); no two of them are on screen together (the circle is a small
  button and does not count). The bridge tells `lib/offerSequence.ts` when the message is on screen (`onScreen`: shown, not held back, not
  folded) and when the guest is done with it (`handled`: the cross or Escape, or "Koden är på väg!" has been closed). The hook
  `hooks/useWelcomeOfferInTheWay.ts` says whether the welcome offer is in the way of Veckans erbjudande: it asks `GET /m/offer` itself, with the
  kit's own `offerApi.getOffer` and `offerApi.offerAllowedOn` (so the rules for which pages cannot drift), and the offer is expected when the
  restaurant has one, the page is allowed, the phone is allowed (`showOnMobile`) and the kit does not remember "closed" or "claimed" in the tab
  (`sessionStorage` `offer-card`, the kit's `OFFER_CARD_KEY` is not exported). No offer (`{"offer": null}`, production today) means Veckans
  erbjudande shows as before. It can never get stuck: the answer is waited for at most 3 s (an error or a slow answer is "no offer"), and if the
  kit has not shown its card within its delay plus 5 s Veckans erbjudande is let through; if the card shows anyway later, Veckans erbjudande hides
  while it is on screen and comes back 1.2 s after it is closed. "Koden är på väg!" is never closed by the kit itself, so the bridge presses the
  kit's own "Stäng" (`.offer-link-btn`, so the kit remembers that the code is taken) 8 s after it shows, unless keyboard focus is inside it (then it
  tries again every 2 s); the pointer is deliberately NOT a reason to wait: it stays over the card after the guest pressed "Skicka", and the
  confirmation then stayed for ever (found in a real browser).

## Twelfth bridge: rolling after the hold, and back after "Byt bord" (`holdGlide.ts`)

- `holdGlide.ts` (+ one rule in `booking-steps.css`): when a table is held the kit folds steps 1 to 3 and rolls to its page head (`headRef`,
  `glideTo(headRef, { block: 'start' })`), and "Byt bord" does the same back. The booking's `.page-head` is `display: contents` since the step
  row was made sticky (audit 2026-12-10, item 9), and an element with no box has all-zero measures, so the kit computed "roll 16 px up" and the
  page stayed where it was, at the bottom of the form ("Fortsätt till kortgaranti"), with "Dina uppgifter" far above the screen (measured at
  390 px: scrollY 1730 to 1713, found by the owner on a phone).
- The kit's roll is made a no-op: `scroll-margin-top: 0.001px` on `.kit-panel:has(> form.booking) > .page-head` (the kit takes 16 px when the
  margin is 0, and a thousandth of a pixel is below its 1 px limit, so it resolves at once and still moves focus to the "Dina uppgifter"
  heading). `src/bookingStepsCss.test.ts` guards the rule. The bridge rolls to the heading "Boka bord" at the top of the panel with `lib/glide.ts`
  (starts in the next tick, stops when the guest scrolls, no animation with reduced motion), so the heading, the step row, the hold banner and
  "Dina uppgifter" show under each other in their natural places (the row is not stuck there, so nothing hides behind it or the sticky banner).
- Only on a change: step 4 appears (the table starts to be held), or the guest pressed the button in `.hold-banner` within the last 3 s and step 4
  went away. A hold that runs out moves nothing (the kit does not either). `landingOffset` puts the heading under the header when the header is
  shown at the landing (rolling up, or landing within 80 px of the top) and near the top edge when it hides (rolling down): the same limits as
  `useHideOnScroll`. It needs `form.booking`, `.kit-panel`, `.page-head > h1`, `.booking-step` with the name field (`autocomplete="name"`) and `.hold-banner button`.
  Remove it, with the rule, when the kit rolls to an element that has a box.
