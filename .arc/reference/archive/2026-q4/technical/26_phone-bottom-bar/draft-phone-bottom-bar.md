# Draft: Phone Bottom Bar

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-15

**Purpose:** Replace the menu drawer on phones and tablets with a floating bottom bar of page icons that folds out of
the way while the page scrolls, and design the phone's top bar with it, leaving that bar to the wordmark, search, Log
and the account control. It revisits the phone shell that ADR-044 set, as ADR-048 and ADR-056 amended it.

---

## Problem / Motivation

Below 1024px, `NavBar` shows `PhoneNavBar` instead of `WideNavBar` (the `lg` breakpoint, in CSS). Its one 65px row holds
Open menu, the wordmark, Search films and the account control. The pages sit in `NavDrawer`, a drawer from the left:
Explore, and while signed in Watchlist, Library and History (`MainNavLinks`), under a "Log a film" button. Home has no
link of its own; the wordmark (`Wordmark`) goes there.

So on a phone each of the drawer's pages is two taps away, the drawer hides which page is current, and the wordmark sits
second in its row, after the menu button. Phone apps put their pages in a bar at the foot of the screen, in reach of a
thumb, with the current one marked: Material's navigation bar and Apple's tab bar, and among film trackers Letterboxd,
whose Android app replaced its drawer with a bottom bar in 2025. The site should feel at home on a phone by launch, and
a bar at the foot of the screen also frees the top bar's left end for the wordmark.

## Alternatives

**What the bar holds, signed in.** There are eight candidates for about five places: Home, Explore, Watchlist, Library,
History, search, Log and the account control. Material asks for three to five destinations and Apple for as few as the
site needs, and both keep actions out of the bar: Apple puts them in a toolbar, Material in a floating button above the
bar.

- **Five pages; search, Log and the account at the top (chosen).** Bar: Home, Explore, Watchlist, Library, History. Each
  of the five pages is one tap away, nothing moves into a menu, and the bar holds only pages. Log goes from two taps
  (the drawer, then its button) to one, at the top, as on the wide bar.
- **Log in the bar's centre, as Letterboxd does.** Bar: Home, Explore, Log, Watchlist, Library, with History in the
  account menu. Log is larger and in thumb reach, but History takes two taps, and an action sits among pages.
- **No Home link,** with Log in the centre: Explore, Watchlist, Log, Library, History. Keeps every personal page, but
  the wordmark becomes the only way Home.
- **One personal tab** gathering Watchlist, Library and History, as Letterboxd's and IMDb's Profile tabs do. It needs a
  page that doesn't exist; out of scope.
- **Search as a tab,** as Letterboxd, Trakt and IMDb's apps have it. `SearchResults` sends an empty query back Home, so
  a tab would need a search page of its own, and the top bar's search already opens the field in place (ADR-053's
  suggestions included). Rejected.

**Signed out.** `MainNavLinks` gives a signed-out visitor Explore alone.

- **The same five, the personal ones leading to sign-in (chosen).** `ProtectedRoute` already sends a signed-out visitor
  to sign-in with the page as its `next` (`loginPathFor`), so after signing in each comes back to the page it asked for,
  through registering or password recovery and back to sign-in too: `Login` passes the `next` on to them
  (`authPathFor`), and they pass it back (`Register` and `ForgotPassword`, through `loginPathFor`). The links mailed to
  verify an address or reset a password (`/login?verify=…` from `CustomAccountAdapter.get_email_confirmation_url`,
  `/login?reset=…` from `build_headless_frontend_urls`) don't carry it. The bar keeps its shape across sign-in, shows
  what an account adds, and follows Apple's advice not to hide tabs.
- **Home and Explore only:** below Material's three, and the bar changes shape at sign-in.
- **Home, Explore and Sign in in the bar,** with Sign in leaving the top bar: moves the link #292 gave room at the top
  bar's edge, and puts an action in the bar.

**Where the bar starts.**

- **Below 1024px, as the phone shell does now (chosen).** One switch point, and the drawer goes at every width. Portrait
  tablets get the bar, its width capped. It matches the film page redesign, whose controls take a button and pop-up
  below 1024px (a sheet below 768px, a menu from 768px).
- **Below 768px only,** the drawer staying from 768px to 1023px: two phone shells to keep.
- **Below 768px, with a side rail from 768px to 1023px,** Material's pattern for medium widths: a new component, and the
  wide bar still needs 1024px.

**How the bar looks.** Material's and Apple's guidelines label every item, though Material's navigation bar component
can hide the labels of items not selected. Icon-only bars are common in phone apps in this style, and leave the pill
short. Chosen: **icons alone**, each link named by its page (DEVELOPMENT-RULES' rule for icon-only controls), in a
**floating pill**, not a strip flush with the screen's foot.

- **Library's icon:** a stack, the Library as a collection (chosen). The eye is the Watched mark's icon on the film
  cards (`markIcons.ts`, which the film cards add), so as a place it reads as a control; a film strip says less.
- **Surface:** frosted, translucent with a backdrop blur (chosen); translucent with no blur; or solid. Blur is a
  standard CSS effect (`backdrop-filter`, in every major current browser, Chrome and Firefox on Android included, though
  not Opera Mini or KaiOS). In Safari 26, WebKit bug 319479 (open) reports Safari taking its toolbar's tint from the
  page when a blurred fixed bar sits at the screen's edge (its iPhone reproduction sets `viewport-fit=cover`, which the
  site doesn't), the bar itself drawing correctly; testers find Safari samples only elements within about 3px of the
  edge.

**While the page scrolls.**

- **Persistent:** always the full bar. Simplest, and covers the most content.
- **Hidden on scroll down, shown on scroll up,** as Material allows and as the Explore filter bar (`CollapsibleSubNav`)
  does: no navigation while hidden.
- **Folded to one button on scroll down (chosen),** as Apple's tab bar minimizes in iOS 26 and the Reddit app's bar
  does: it covers less of the page, and the full bar stays one press away. It needs a second state and a button to open
  it again; `useScrollState`, which the filter bar already uses, gives the scroll direction it needs.

**The top bar.** A strip matched to the pill's icons alone changed too little for the two bars to read as one shell.

- **A refined strip (chosen):** full width at today's 65px, frosted, with a quieter edge and round hit areas. Everything
  that measures from the bar's height stays put.
- **A floating pill like the bottom bar:** moves the edge the filter bar and the priority toasts measure from.
- **Today's strip:** solid, with a strong border; it doesn't read with the pill.

**The top bar while the page scrolls.**

- **It stays,** and the filter bar slides under it as now: the 65px strip stays on screen while results scroll.
- **It slides away as the bottom bar folds, the filter bar with it (chosen):** one rule moves all three, and the filter
  bar already behaves this way.
- **It slides away and the filter bar takes the top,** staying while results scroll: it depends on what the filter bar
  becomes on phones, so it is left to the responsive finish, which can pin it by changing the filter bar's hidden offset
  (D13).

**What folding hides.** Folded, the bar's links sit under its button, and the top bar and the filter bar are off screen.

- **Hidden from sight only:** they stay in the tab order and exposed to screen readers, and focus landing on one opens
  the shell. That needs the shell to know what moved focus or what was last pressed, which a page can't always see:
  Tab from the browser's own controls comes with no key press the page sees, a screen reader's cursor moves without
  moving focus, and Chakra's `Select` puts focus back on its trigger a frame after an outside tap, by then on a hidden
  control. Rejected.
- **Hidden in full, the folded button the way back (chosen):** they are `inert`, and focus inside them as the shell
  folds moves to the folded button first. Android's Material library hides its bottom bar this way, clearing focus from
  it and hiding it from TalkBack, and ARIA's disclosure pattern is a button that shows what it hides. The cost: while
  folded, a keyboard or screen-reader visitor presses the button, or scrolls up, to reach the pages or the top bar.
- **Only the pill folds, the top bar staying:** reverses the top bar sliding away, and leaves the pill and the filter
  bar with the same question.
- **Folding only for a touch scroll,** so keyboards, mice and screen readers never fold it: it needs to know what
  scrolled the page, and a tap that folds the shell can still leave focus on a hidden control for the keyboard next.
  Android's library stops hiding its bar while touch exploration is on, as it usually is with TalkBack, which a page
  can't detect.

**Log's icon.** The wide bar's plus reads as "add" and looked out of proportion beside the pill's icons. The pen every
"Review or log" control uses sits low beside search because of its underline. The pen alone (chosen) is a near-identical
pen without it, centred.

## Decisions

**D1. The bar holds Home, Explore, Watchlist, Library and History,** in that order, as links. The top bar holds the
wordmark at its left, then Search films, Log and the account control at its right, so signed out only Log goes and
search keeps its place. Signed in, Log is an icon button named "Log a film" that opens the shared dialog as the drawer's
button does now (`useLogDialog`, ADR-048); signed out it isn't there. Its icon is the pen alone (`LuPen`, drawn at
22px): a near-identical pen to the one every "Review or log" control uses (`LuPenLine`, in `MovieCardActions` and
`FilmPanel`), without the underline that, beside search, sets that icon's ink about 1px below the centre and its foot
about 2px short of the search icon's. The account control (`AccountControl`) keeps its menu, which holds Sign out alone,
as it is; on phones it takes the top bar's 48px target (D13): signed in, the round button that opens the menu, and
signed out, the Sign in link at the same height. _ADR: ADR-068._

**D2. Signed out, the bar is the same.** Watchlist, Library and History lead to sign-in and back through
`ProtectedRoute`, which all three sit under in `App.tsx`. The top bar holds the wordmark, Search films and Sign in,
which keeps its room at the edge (the `phone-width.spec.ts` check that its text ends at least 16px from the bar's right
edge stands). Log shows only while signed in, as now. The wide bar is unchanged: signed out, it still shows Explore
alone. _ADR: ADR-068._

**D3. The bar shows below the theme's `lg` breakpoint, and `NavDrawer` goes.** `lg` is 64rem, 1024px at the default text
size, and the same switch `NavBar` uses, so the two bars change over together at any text size. From `lg` the wide bar
is unchanged. At tablet widths the pill keeps a maximum width, centred. _ADR: ADR-068._

**D4. The bar is a floating pill of icons.** A rounded capsule 60px tall, 12px in from the screen's sides and lifted
12px off its foot; on tablets its width is capped and it is centred. Its surface is frosted: the top bar's colour
(`layer-01`) over an 18px backdrop blur, at 72% opacity or the lowest above it that passes the contrast checks, with a
`border-strong-01` border and a shadow. The checks hold each icon to 3:1 against what sits directly behind it, the
current page's icon against its tinted pill as drawn and the others against the surface, the focus ring to 3:1 against
the surface, and in the top bar the search field's border to 3:1 against the bar's solid form (D13), with the surface
laid over black, over white and in its solid form, in every palette and mode (Primer's light focus ring measures 2.46:1
at 72% over black). Where the browser lacks `backdrop-filter`, or the visitor asks for reduced transparency
(`prefers-reduced-transparency`, which Chrome and Edge report today), it is solid. Each link is an icon alone from the
Remix set the film marks use, at least 48px square (`touchTarget`, set in rem, so it grows with the browser's text
size), outlined, and filled for the current page, whose link also carries `aria-current="page"` and a tinted pill in the
accent colour behind its icon: a house for Home (`RiHome5Line`), a compass for Explore (`RiCompass3Line`), the bookmark
the film cards give the Watchlist mark (`RiBookmarkLine` in `markIcons.ts`), a stack for the Library (`RiStackLine`) and
a clock turning back for History (`RiHistoryLine`), each with its `Fill` form. The pill's height follows that target,
and its links share its width equally; where five 48px links don't fit, as at a large text size or with Safari's page
zoom, the pill first drops its side insets, then its links narrow, never below 24px (WCAG 2.5.8), overriding
`touchTarget`'s minimum width. _ADR: ADR-068._

**D5. The bar folds on scroll down, and the shell folds and opens as one.**

- **One state** drives the bottom bar, the top bar (D13) and, on the catalog's pages, the filter bar, on a phone: below
  the theme's `md` breakpoint (48rem, 768px at the default text size), or below `lg` and under 30rem tall (480px,
  Android's compact window height), as a phone on its side is. On a tablet the two bars stay open, since folded, the
  bar's button would sit mid-screen at the pill's left end; there and on wide screens the filter bar keeps its own rule
  and its hidden state, as now: it slides under the top bar once the page scrolls down past 200px, marked `aria-hidden`
  (§ Scope Boundary).
- **It folds** when the page scrolls down past 200px, by the filter bar's rule in `BrowseControlsSection`
  (`useScrollState`, with its 15px of damping), except while something opened from the shell is open, such as search,
  the account menu, the filter bar's Genre, Year and Sort lists, or the advanced filters' Language list and genre
  picker. The shell's state is new, so each comes to tell it when it opens and closes: today search's state sits in
  `PhoneNavBar`; the account menu (`AccountControl`'s `Menu.Root`) and the lists, each a `Select.Root` (Genre and Year
  in `ConnectedDropdowns`, Sort in `SortDropdown`, Language in `AdvancedFiltersPanel`), keep theirs inside Chakra; and
  the genre picker reports its own (`GenrePopover`'s `onOpenChange`). The advanced filters themselves don't keep it
  open: folding closes them, as it does now (`BrowseControlsSection`), and drops every edit in them not yet applied,
  valid or not, before focus leaves them: after a fold nothing is applied, the shell stays folded, and when the panel
  opens again its fields show what they showed before the edit. Applying an edit could reopen the panel
  (`useMovieCollectionState` opens it when an advanced filter changes) and sends the list back to its top
  (`useScrollPersistence`), which opens the shell; and a field losing focus to the folded button would otherwise clamp
  an unfinished value and apply it (`YearSelector` and `RatingSelector`: "20" becomes 1900, "11" becomes 10). Separate
  work gives the panel the discard a fold calls (§ Scope Boundary). Log needn't keep it open: it is a modal dialog, and
  Chakra's dialogs stop the page scrolling while they are open (`preventScroll`).
- **It opens** on scroll up, at the page's top, and on a press of the folded button. Opened by a press, it stays open
  until the page next scrolls down: `useScrollState` keeps its downward direction once scrolling stops, so the press
  outranks it until the page moves again. When something that kept it open closes, it likewise stays open until the page
  next scrolls down, so wherever search (D10), the account menu, a list or the picker puts focus back as it closes, its
  button or trigger still shows. Chakra's lists, picker and menu put none back when the press that closed them landed on
  another control, such as a rating field, and the account control's button becomes the Sign in link at sign-out. With
  reduced motion, all three change at once rather than animating.
- **The page moving itself** in answer to the shell or a dialog isn't a scroll. When folding closes the advanced
  filters, the page's top padding shrinks with them (`MovieCollectionLayout`, D13), and at the end of a short result set
  the browser pulls the shorter page up; on iPhones, Chakra's dialogs pin the page while they are open and scroll it
  back to where it was as they close (`@zag-js/remove-scroll`). The shell keeps its state through both, as
  `BrowseControlsSection`'s `forceExpand` holds the filter bar open while the back-to-top button scrolls, so a fold
  stands and Log closing returns focus to a Log button still showing (D9). On `main` the first already brings the filter
  bar back at the end of a short result set. Other scrolls the app's own code makes, such as restoring a list's place
  (`useScrollPersistence`), a skip link or an anchor, fold and open the shell as the visitor's own do.
- **Hidden means hidden.** From the moment they start to hide, the folded bar's links, the slid-away top bar and, on the
  catalog's pages, the slid-away filter bar are `inert`: out of the tab order, out of a pointer's reach and hidden from
  assistive technology. They lose it as they start to show. If focus is inside any of them as the shell folds, it moves
  to the folded button first and they hide after, so focus is never left on a hidden control, and is never in the
  advanced filters as folding closes them. Nothing hidden can take focus, whatever tries to move it there, a component
  returning focus late included, so the shell never needs to know what moved focus or what scrolled the page. While it
  is folded, a keyboard or screen-reader visitor reaches the pages, search, Log, the account control and the filters by
  pressing the folded button or by scrolling up.
- **Folded,** the bar is one round button at the pill's left end, showing the current page's filled icon, or a neutral
  icon (`RiApps2Line`) on a page the bar doesn't hold, such as a film page or search results. It is a button named "Show
  navigation", since it brings back the top bar and the filter bar as well as the pages, with `aria-expanded="false"`,
  in the tab order while the bar is folded. Focus resting on it doesn't open the shell; pressing it, by pointer, Enter
  or Space, opens the shell and moves focus to the current page's link, or to the first link on a page the bar doesn't
  hold, and the button goes. Whenever the shell opens while the button has focus, by a press or by the page scrolling
  up, focus moves the same way before the button goes. A press follows no link.
- **There is no setting to keep it open.** The full bar is never more than one press away, and a stored preference would
  add a browser-storage key the privacy policy would have to describe. The screen-reader hand check can reopen this
  (§ Unknowns and Assumptions).

_ADR: ADR-068._

**D6. What sits at the screen's foot.**

- **The bar** is fixed, above the page and under every dialog, sheet and menu. Its distance from the screen's foot adds
  `env(safe-area-inset-bottom)`, so it clears an iPhone's home indicator and Chrome's edge-to-edge gesture area on
  Android. The viewport's `viewport-fit` stays as it is: `cover` would make the top bar and both sides take insets too.
- **The page's foot** keeps room for the open bar below `lg`, the distance from the screen's foot to the bar's top (its
  60px, its 12px lift and the safe-area inset), so the footer's last line scrolls clear of it, and a scroll margin at
  the foot of everything outside the bars, that distance plus 8px for a focus ring, keeps a control reached by Tab, or a
  scroll target, clear of it with its ring wherever the room between the bars holds it, and never entirely hidden where
  they leave room too small for it, within D13's bound for the open filters (D13; WCAG 2.4.11; W3C's technique C43 does
  the same with scroll padding, which D13 rules out).
- **Routine toasts** sit just above the open bar below `lg`, not a footer's height up (`bottomOffset` in `toaster.tsx`),
  and while the back-to-top button shows, above where it stands with the bar open, whether the bar is open or folded:
  the higher of the two wins. Beside an open pop-up on the film page, its sheet or its menu, the film page redesign
  places them itself (`setNoticeObstacle` and `noticeBottom` in `noticePlacement.ts`): by its own order of what they
  give up first where the window can't keep them clear of everything (its D32). Below `lg` the open bar joins that order
  at the top bar's rank: a toast gives up its gap before it covers either bar, and covers a bar before what opened the
  pop-up or the pop-up's controls. Behind a pop-up that holds the page, as the sheet's backdrop does, both bars are out
  of reach already and cost them nothing, as the redesign has it for the top bar. The rest of the order stands as the
  redesign merges it. The bars stay under dialogs and their backdrops, as the top bar does today (`zIndex` `navbar`).
  From `lg` they stay where they are.
- **The back-to-top button** (`BackToTopButton`, fixed 24px from the corner on the catalog's pages) sits above the open
  bar below `lg`, and drops to sit level with the folded bar at the screen's right, as iOS puts an accessory beside its
  folded tab bar, moving as the bar folds and opens. The bar's state reaches it as shared state or as a custom property
  on the document; which is tactical.
- The toasts and the page's room keep to the open bar's height while it is folded, so they don't jump.

_ADR: ADR-068 records where the bar sits and what clears it; the offsets are `none` (tactical)._

**D7. The bar stays put while a visitor types.** On iPhones and on Android's default viewport it stays behind the
on-screen keyboard; a field's focus neither moves nor hides it, and it folds and opens by D5's rules as at any other
time. A hand check on an iPhone confirms it. _ADR: `none` (meets none of the criteria)._

**D8. The bar is a navigation landmark after the footer.** It is a `nav` named "Main", as `MainNavLinks` is in the wide
bar (only one of them shows at a width), placed after the footer so its order matches where it sits. Its links are
links, not an ARIA tab list. _ADR: ADR-068._

**D9. Log returns focus to its own button.** After Log closes, focus goes back to the top bar's Log button, as it goes
to the wide bar's: `logFocusIds.phone` names the new button, and `useLogDialog`'s choice between the two buttons after a
resize stands. If neither button shows when Log closes, as after a resize while phone search is open, focus goes to the
search field, or to the folded button while the shell is folded. The film page redesign's PRD
(`prd-movie-detail-redesign.md`) names the drawer's Open menu as that target; whichever of the two lands second takes
the new button. _ADR: ADR-068._

**D10. Search is unchanged, and its list sits over the bar.** Search films opens the field in the top bar in place of
its other controls, and closing it in place returns focus to the button (`PhoneNavBar`; ADR-044, ADR-053). Submitted
from a sign-in page, it lands on the results with focus on the page's body, since `BaseLayout` rebuilds the shell
between the sign-in pages and the app's (its `auth` and `app` keys), as on `main`. Its suggestions list (`SearchField`)
can reach the bar: its height follows its results, capped at the visible screen's foot. So the bar stacks under the top
bar and anything that opens from it, and over the page. _ADR: ADR-068 restates the phone row's in-place search, which
ADR-044 set and ADR-068 supersedes in part; ADR-053 covers the suggestions; the stacking is `none` (tactical)._

**D11. The bar shows on the sign-in pages too.** Sign-in, register and forgot password share the shell's top bar
(`BaseLayout`); the bar gives them a way back to Home or Explore. _ADR: ADR-068._

**D12. The phone's tests and documents follow the bar.** `phone-width.spec.ts` checks at 360×800 that the bar and the
top bar fit, the links signed out and in, folding and opening, the top bar sliding away and back, Log, search and the
account menu. The specs that open the drawer to reach Log (`field-text.spec.ts`, `film-picker.spec.ts`,
`tracking-journey.spec.ts`) use the top bar's Log, and `tracking-journey.spec.ts`'s touch run navigates by the bar and
expects focus back on the Log button rather than Open menu. The drawer's component tests (`NavDrawer.test.tsx`, and the
drawer's parts of `PhoneNavBar.test.tsx` and `NavBar.test.tsx`) go or change with it, and `CollapsibleSubNav.test.tsx`
follows the filter bar's new hidden offset and its `inert` on phones. The documents that describe the drawer or the
phone menu change with it: the layout tokens strategy's account of the phone row, the testing strategy's list of smoke
specs, `TECHNICAL-OVERVIEW.md` and `plan-user-movie-data-features.md`. The shell's state gets component tests for what
keeps it open, the page moving itself, the folded button's press and focus, and the hidden parts carrying `inert`. jsdom
doesn't apply `inert` to focus, so `phone-width.spec.ts` checks in Chromium that Tab skips the hidden parts, that focus
inside them moves to the folded button as the shell folds, that a control hidden by the fold can't take focus, even from
a component returning focus to it late, that at the end of a short result set a fold with the advanced filters open
stands and the film grid shows every row in view, that a fold during an edit not yet applied, valid or not, in a year or
a rating field leaves the filters as they were and the shell folded past the edit's 500ms wait, with the fields showing
what they showed before the edit when the panel opens again, and that Tab and Shift+Tab bring a control in the page that
fits between the bars clear of both with its focus ring, and in a short window leave one too tall for the room between
the bars partly in that room, naming no edge, where the room is more than the ring's 8px at each edge (D13), while focus
entering the top bar leaves the page where it is. Below `lg`, every check that a control in the page can be seen or
reached measures against the open bars, below the top bar's foot and above the bottom bar's top, not against the
window's edges or flush with the top bar. The known ones: the film page redesign's `rating-selection.spec.ts` expects
notices just above the open bar, not a footer's height up; its `keepFocusInView.test.ts` covers the scroll margin at
both edges; its `movie-detail.spec.ts` checks at 390×680 and 800×680 and its first-screen check at 390×844 (the redesign
PRD's criterion 16), and its `phone-width.spec.ts` check of the film's controls button at 360×800, end the control above
the open bar; and `legal-pages.spec.ts` expects a section's heading 8px below the top bar, the focus ring's room. The
PRD's task list sweeps the specs for the rest on `main`, once the redesign and the film cards have merged. The colour
tokens strategy's 48px minimum (§ Interactive Element Sizing) takes the bars' exceptions: narrower links and controls on
a full row (D4, D13), and the top bar's controls no taller than its 65px (D13). _ADR: ADR-068 (ADR-044 set the phone
spec's contents)._

**D13. The phone's top bar is designed with the bottom bar, and slides away as it folds.** Below `lg` it stays a
full-width strip at today's 65px (`layout-navbar`), so what measures from that height keeps its place: the filter bar's
top (`CollapsibleSubNav`), the priority toasts' top offset (`topOffset` in `toaster.tsx`, which leaves them over the
filter bar's row on the catalog's pages, as on `main`) and the debug pages' readouts (`LayoutDebug`, `ThemeDebug`). It
takes the pill's surface (frosted, with the same solid fallback and contrast checks; solid while search is open, since
the search field's `border-strong-01` border, its only edge against the bar, measures 3.02:1 on the solid bar in light
Carbon and 2.42:1 at 90% over black), a `border-subtle-01` edge in place of `border-strong-01`, Remix's search icon
(`RiSearchLine`) as the pill's icons are, and round controls at least 48px square (`touchTarget`), the account control's
included, so the two bars read as one shell. The bar stays 65px at every text size, so its controls never grow taller
than it, overriding `touchTarget`'s minimum height. Where the row would overflow, at a large text size or with Safari's
page zoom, the wordmark (`Wordmark`) shows its mark alone and keeps "CineXplorer" as its name; if the row still
overflows, its controls narrow as the pill's links do, never below 24px, overriding `touchTarget`'s minimum width. The
top bar slides up out of view and back by D5's state, `inert` while hidden and moving at once with reduced motion (D5).
At every width everything outside the bars takes a scroll margin at its top of the top bar's height plus 8px for a focus
ring (`spacing-2`, the room the redesign's `clearOfTheBar` gives), so a control in the page reached by Tab, or a scroll
target, lands clear of the bar with its ring. It is a margin on the page's content rather than a scroll padding on the
document because the top bar is sticky (`NavBar`): sitting inside the area a document's scroll padding keeps clear, its
own controls would scroll the page whenever focus entered them, as search opening and closing (`SearchField`'s
`autoFocus`, `PhoneNavBar`'s focus call) and Shift+Tab do (in Chromium, from 1500px to 1116px). The margin replaces the
`scrollMarginTop` that `WatchlistPool`, `LibraryFilms` and `LegalHeading` set on their skip and anchor targets, and the
film page redesign's `FilmPanel` on its controls (`clearOfTheBar`). The redesign's `keepFocusInView`, which keeps a
control that just took focus in the window while its controls change form, reads the control's scroll margin at both
edges (D6) in place of its top one and the window's foot, so a control behind either bar counts as out of view. On the
catalog's pages the top margin adds the filter bar's height as drawn, its 1px border included, which `CollapsibleSubNav`
measures and reports (`onHeightChange`, whose content-box height leaves the border out today), since its advanced
filters wrap taller on a phone than the 200px the layout tokens estimate for them (`subnav-advanced-drawer-height`); the
page's top padding (`MovieCollectionLayout`) takes the same measured height in place of those tokens, so at the page's
top the first results start below the open filters too, and the estimate's token goes. The film grid re-measures its
distance from the page's top whenever that padding changes (`VirtualizedMovieGrid`'s `scrollMargin`, which the film
cards measure only when the grid's own root resizes), since a measured height can move the grid further than the one row
its virtualizer renders beyond the screen. The margins clear both bars wherever the room between them holds the control.
Where the room is there but too small for the control, a control reached by Tab is never entirely hidden (WCAG 2.4.11),
and nothing more is added for it: which part shows is the browser's. That happens with a film's poster link on Explore
on a phone on its side, with the advanced filters open on a phone (§ Unknowns and Assumptions), and with large text or
zoom. Where the open advanced filters leave no more room between the bars than the focus ring's 8px at each edge, as on
a short screen, a control reached by Tab behind them can be entirely hidden, as it is on `main` today; that state is the
filters' responsive finish's (§ Scope Boundary). On the catalog's pages the filter bar hides with the top bar by D5's
state, its hidden position clearing the top bar's height as well as its own. That changes the filter bar's hidden
offset, and on a phone its hidden state from `aria-hidden` to D5's `inert`; a phone filter bar that the responsive
finish designs could stay pinned at the screen's top instead, by changing that offset and leaving it out of the shell's
`inert`. Scroll margin can't bring the filter bar's own controls into view, since it is fixed: on a phone, hidden, they
can't take focus (D5); on tablets and wide screens, where it slides away on its own, keeping its hidden controls out of
reach is separate work (§ Scope Boundary). A blurred bar at the screen's top edge can lead Safari to take the page's
colour for its status-bar area (WebKit bug 319479, reproduced with `viewport-fit=cover`, which the site doesn't set):
the iPhone check compares a blurred and a solid top bar with the site's own viewport, and if the tint shows, the top
bar's surface is solid on Safari. The wide bar keeps its look. _ADR: ADR-068._

**ADR-068**, new, supersedes in part ADR-044 (the phone row, the drawer and the phone spec's drawer checks, and on
phones its accent underline for the current link and its rule that Home has no navigation entry of its own), ADR-048
(the phone drawer's "Log a film") and ADR-056 (the phone menu's links).

**Boundary.** One work unit: one concern, the phone shell, its two bars designed as one. A forecast of about 3,000–4,000
changed lines, from the parts and not measured (folding, the top bar's restyle and slide-away, the shell's shared state,
the contrast checks and their tests included), is far below the size marks. The toasts' wording and Explore's filters on
phones stay in the responsive finish, and the wordmark and logo in their own work (§ Scope Boundary).

**Success signal.** On a 360×800 phone, signed in or out, each of the five pages is one tap from the open bar when
nothing covers it (signed out, the personal pages lead to sign-in and back), and a press and a tap from the folded bar,
with the current page marked when the bar holds it. Signed in, Log is one tap from the top bar's usual row. Scrolling
down folds the bar and slides the top bar away wherever focus is, unless search, the account menu or a list or picker
from the filter bar is open; scrolling up, reaching the top or a press of the folded button brings them back. While they
are folded, Tab and a screen reader can't reach what they hide, and focus that was inside them as they folded is on the
folded button. The footer's last line and the back-to-top button are never left under either bar or the filter bar, nor
is a control reached by Tab where the room between them holds it, and one too tall for that room is never entirely
hidden where the bars leave more than the ring's 8px at each edge (D13); routine toasts sit above the open bar and the
back-to-top button wherever the window holds them, save beside a film pop-up in a window too short to clear both (D6);
priority toasts keep their place under the top bar, as on `main` (D13); focus entering the top bar never moves the page;
and the drawer is gone. `phone-width.spec.ts` checks it in Chromium, and a hand check on an iPhone and an Android phone
covers Safari's and Chrome's toolbars and keyboards, VoiceOver and TalkBack, Log closing with the page scrolled down,
and the places that move focus without scrolling (`preventScroll`) near either bar.

**Resolved and open.** Every decision above is settled, D5's model for what folding hides included, and nothing is open
for design. The hand checks (§ Unknowns and Assumptions) can reopen one, a setting to keep the bars open, and can call
in one fallback named there, the filter bar's fields keeping the shell open; the film page's first screen, checked once
the redesign has merged, may leave the PRD a layout to settle. Next: the PRD.

## Unknowns and Assumptions

- **Safari 26.** WebKit has open reports of fixed elements sitting below the visible area or leaving gaps as Safari's
  toolbar changes, of Safari tinting its toolbar from fixed elements near the screen's edge. A report of blur stalling
  Safari 26 (WebKit bug 316769, fixed as a duplicate of bug 315118) concerned radii near 200px; 8px and 64px drew
  quickly. A pill lifted 12px off the edge should not set the tint; that is unverified. The iPhone hand check covers the
  toolbar's states, the keyboard and scrolling a long page.
- **Assumed:** without `viewport-fit=cover`, Safari keeps the page clear of the home indicator, and the inset adds
  little or nothing there; Chrome's inset applies once its toolbar retracts.
- **Icons alone** assume the five icons read as different places. They were chosen by eye from mock-ups; no visitor has
  tried them.
- **The frosted surface** varies with what scrolls behind it; D4's checks over black and over white bound it (WCAG
  1.4.11), and the hand check looks at it over a bright and a dark poster.
- **Screen readers and folding:** folded, the bar's links and the slid-away bars are `inert`, so VoiceOver and TalkBack
  reach them through Show navigation or by scrolling up. A screen reader's cursor can rest on a link without focus
  moving there, so a scroll can fold the shell from under it. Android's Material library stops hiding its bottom bar
  while touch exploration is on (`HideViewOnScrollBehavior`), as it usually is with TalkBack; a page can't tell a screen
  reader is running. The hand check, with VoiceOver on an iPhone and TalkBack on an Android phone, notes where the
  cursor goes when the shell folds from under it and whether folding gets in the way of reaching the pages; if it does,
  that reopens D5's decision against a setting to keep the bars open.
- **Scrolls the visitor doesn't make** fold the shell like any other: a browser scrolling a tapped field clear of the
  on-screen keyboard, past 200px, would fold it, moving focus out of a field in the advanced filters and closing the
  keyboard. The filter bar sits at the screen's top, so its fields should already be clear; that is unverified, and the
  iPhone and Android hand checks type in the advanced filters' year and rating fields with the page scrolled. If it
  happens, a field in the filter bar keeps the shell open while it has focus, though on Android hiding the keyboard
  keeps focus in the field, which would hold the open filters on screen until a tap elsewhere.
- **Scroll margin in Safari:** Chromium brings a control reached by Tab that fits between the bars clear of both by the
  content's scroll margin (D6, D13); whether Safari uses scroll margin when focus moves is unverified, and the hand
  check tabs past both bars in Safari with a keyboard.
- **The film page's first screen:** the redesign's controls button, which its first-screen check lets end at the
  window's foot, has to end above the open bar on a 390×844 phone; whether the page as built fits it is checked on
  `main` once the redesign has merged, and if it doesn't, the PRD settles what gives.
- **Large text and zoom:** D4 and D13 say how the bars give way when their targets don't fit; verification checks them
  at 320px wide, at 20px and 24px text sizes, at 200% zoom and with Safari's page zoom.
- **Blur's cost:** Firefox on Android has had slow scrolling with blurred fixed bars (Mozilla bug 1732817, reported 2021
  to 2024); the hand check scrolls a long page on an Android phone.
- **Short landscape phones** carry both bars; on scroll down the fold and the top bar's sliding away give most of the
  room back.
- **Explore's open advanced filters on a phone** take most of the screen. Held upright at 360×800 they leave less room
  between the filter bar and the open bar than a film's poster link needs (246px at 360px wide on the film cards'
  branch, by `cardLayout` and `MovieCard`; the whole card is 274px), so a control reached by Tab there is partly under
  one of them, never entirely hidden (D13), until the visitor scrolls, which folds the shell and closes the filters
  (D5); on `main` the link doesn't fit under the open filters either. A fold frees the room, since it closes the filters
  and slides the bars away, but the shell folds on a scroll, not on focus (D5). They open by themselves when a visitor
  arrives with an advanced filter in the address (`useMovieCollectionState`), unless the visitor closed them for the
  same filters earlier in the session (`advancedPanelOverride`). On a short landscape screen they can be taller than the
  screen: the fixed filter bar (`CollapsibleSubNav`, with no scroll area of its own) clips their last rows and the
  Collapse button, and the page's top padding (`MovieCollectionLayout`, by the tokens' estimate on `main`, by the
  measured height under D13) puts the results below the screen, and a control reached by Tab behind them can be entirely
  hidden (D13); all of this happens on `main` today. Fitting the filters to a phone is the responsive finish's.
- **Signed-out visitors** pressing a personal link land on sign-in with no word about what the page holds, and lose the
  page if they follow a mailed verification or reset link on the way. Assumed acceptable; the sign-in page and the
  mailed links are unchanged.

## Scope Boundary (Won't Do)

- **The toasts' wording and length,** where they sit from `lg`, and reaching a toast's action from inside a dialog: the
  responsive finish, or their own capture. This work sets only their bottom edge below `lg`.
- **Explore's filters on phones and the phone polish pass:** the responsive finish, the open advanced panel's height on
  a phone included, with a control reached by Tab behind open filters that leave no more room between the bars than the
  focus ring's allowances (D13). This work moves only where the filter bar rests when the top bar hides, and the scroll
  rule they share (D13). Keeping the filter bar's focused controls in view is separate work. Its first part has landed
  on `main`: the closed advanced filters are `inert` (`CollapsibleSubNav`'s drawer), which takes them out of the tab
  order and releases a field focused in them when they close, and their own Collapse button, pressed with focus in the
  panel, returns focus to the Advanced filters button (`AdvancedFiltersPanel`'s `collapseFromPanel`); a close the page
  makes, as on a fold, moves no focus of its own. Its second part, on tablets and wide screens, where the filter bar
  slides away on its own with no folded button to bring it back, makes the slid-away quick row `inert` as this work
  makes the whole hidden filter bar on phones, and settles what focus in the row keeps it showing. A close the page
  makes around a focused year or rating field has also landed: it drops that field's unapplied edit and shows again what
  the field showed before it, in place of `YearSelector`'s and `RatingSelector`'s clamp. Further separate work, expected
  to land first, keeps a typed filter value from being cancelled by a re-render and gives the panel one discard, which
  cancels every field's pending edit and resets every field's text to what it showed before the edit, for the page's own
  close and for this work's fold to call before focus leaves the panel (D5).
- **The wide bar** from `lg`, including its signed-out links and its Log button's plus; carrying the phone shell's look
  to it is later work if wanted.
- **The wordmark and logo** (`Wordmark.tsx` and its image): the site's mark, in both bars and beyond, is its own design
  work. The phone's top bar keeps today's mark and takes the new one when it lands.
- **No new pages:** no personal hub, no search page.
- **A full-screen or modal search on phones:** a design of its own; search stays as ADR-053 set it.
- **No edge-to-edge layout** (`viewport-fit=cover`), and no setting to keep the bar open.
- **The account menu's items:** Sign out alone, since the placeholder Profile and Settings pages were removed; unchanged
  here.
- **Animating search's opening and closing on phones:** its own capture. This work leaves the search row's behaviour as
  it is.
- **The return page through the mailed verification and reset links,** which don't carry it: unchanged here.
- **A later page,** such as person pages, reaches the bar only through its own design.

**Shared with work in flight.** The film page redesign changes `toaster.tsx` (placing notices beside an open pop-up
through `noticePlacement.ts`), `phone-width.spec.ts` and `tracking-journey.spec.ts`, adds `touch-target.ts` (48px
targets below `lg`, which the top bar's buttons and the bar's links use) and `keepFocusInView`, gives `FilmPanel`'s
controls their `clearOfTheBar` scroll margin, and names the drawer's Open menu as Log's focus target. The film cards
change `tracking-journey.spec.ts` and give `VirtualizedMovieGrid` its measured `scrollMargin`. Both merge before this
work's PRD is written, so the PRD and its task list read them on `main`. The closed advanced filters' `inert`, now on
`main`, changed `CollapsibleSubNav`, which the quick row's separate part changes again, and the page's close around a
focused field, also on `main`, changed `YearSelector` and `RatingSelector`, which the separate work on the panel's
discard changes again; this work's changes to the filter bar's hidden offset and its hidden state on phones are made
over whichever has landed.
