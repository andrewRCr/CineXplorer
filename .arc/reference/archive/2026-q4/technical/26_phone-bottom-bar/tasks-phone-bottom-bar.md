# Task List: Phone Bottom Bar

**PRD:** `prd-phone-bottom-bar.md`
**Created:** 2026-12-21
**Branch:** `technical/phone-bottom-bar`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-23

## Overview

**Purpose:** Below 1024px, put the site's five pages in a floating bar at the foot of the screen, with a restyled top
bar, both folding to one button as a phone's page scrolls down.

## Scope

### Will Do

- Share one scroll rule between the filter bar and the new shell, measure the filter bar's height, and give the page one
  scroll-margin rule
- Replace the drawer with the bottom bar, and put Log in the narrow top bar
- Fold the shell on phones, with nothing hidden left in reach and focus always somewhere visible
- Place the footer, notices and back to top around the bar
- Bring the browser specs, documents and ADRs up to date, and check the result on an iPhone and on Android's emulator

### Won't Do

- Lay Explore's filters out for a phone, or change the film page's layout
- Change the wide bar (except how its account menu closes), the wordmark's design, the notices' wording or their places
  in a wide window
- Add a page, an account menu item or a setting to keep the bar open

---

## Tasks

### **Phase 1:** The page measures its bars and shares one scroll rule

_Mode:_ `layer` — closes on the scroll rule, the filter bar's measured height and the page's scroll margins in place
under today's navigation, ready for the shell to use.

_Exit criterion:_ on Explore at 390px, the first film starts below the open advanced filters, a control reached by Tab
rests below the filter bar, and `filter-row.spec.ts`, `filter-drawer.spec.ts` and `back-to-results.spec.ts` pass.

- [x] **1.1 One scroll rule folds and opens the filter bar — R14, R16, R17, R21, R31**

    **Goal:** The filter bar hides and returns by a rule any other part of the page can use, and no longer returns by
    itself when closing the filters shortens the page at its end.

    - [x] **1.1.a Write tests for the rule in `frontend/src/hooks/__tests__/useFoldOnScroll.test.ts`**
        - 17 cases: folding at 200px, the 15px turn, the top 200px, a hold and what follows it, `open()`, a page that
          shortens at its end, a page a dialog holds still, and `enabled` turned off and on
        - Written as one batch with 1.1.b, since the rule is one implementation

    - [x] **1.1.b Change the filter bar's tests**
        - `CollapsibleSubNav.test.tsx`: the slide's property and curve. jsdom doesn't compute a transition's duration,
          so `filter-row.spec.ts` checks the 240 ms
        - `BrowseControlsSection.test.tsx`: a list that closes leaves the row for 15px more; keyboard focus that leaves
          the row doesn't add that wait
        - `filter-row.spec.ts`: at 1280px, closing the filters at the end of a list leaves the filter bar hidden; at
          390px a hidden filter bar is wholly above the window; with reduced motion the bar and its open filters go with
          no transition

    - [x] **1.1.c Implement `useFoldOnScroll` in `frontend/src/hooks/useFoldOnScroll.ts`**
        - The rule moved out of `BrowseControlsSection`'s scroll effect, with R16's and R17's additions; it reads the
          position once per scrolled frame, as before

    - [x] **1.1.d Use it in `BrowseControlsSection`, and restyle `CollapsibleSubNav`'s motion - tests should now PASS**
        - `isRowHeld` stays the filter bar's hold; the `MutationObserver` calls `open()` as a list opens and as it
          closes, and keyboard focus arriving in the row calls it too, as it brought the row back before
        - The advanced filters still close on a scroll down past 200px, held row or not; back to top calls `open()`
        - Below `lg` the hidden position clears the top bar's height as well as the filter bar's own
        - With reduced motion neither the slide nor the open filters' height and opacity animate

    - [x] **1.1.e Checks:** `filter-row.spec.ts` and `filter-drawer.spec.ts` pass in Chromium

- [x] **1.2 The page's room for the filter bar is its measured height — R24, R31**

    **Goal:** The first film starts below the filters at every width, open or closed, and every row in view is drawn.

    **Note:** The pages for people split Explore's grid into a shared `CardGrid`, built on their branch but not merged
    when this was done. This uses its measurement (the grid's place is read again as the page's height changes) and its
    copy of `measuredCollectionGeometry.ts`, so whichever merges second keeps the `CardGrid` version.

    - [x] **1.2.a Add the shell's context, holding the filter bar's height for now, and nothing setting it yet**
        - `ShellProvider` draws `BaseLayout`'s keyed frame, and `useShell` reads its state; without a provider it
          answers as a shell with no filter bar
        - The frame carries `--filter-bar-height`, `0px` while no filter bar is mounted

    - [x] **1.2.b Write tests**
        - `CollapsibleSubNav.test.tsx`: `onHeightChange` reports the height with its border on mount and on each change,
          then zero as it goes
        - `MovieCollectionLayout.test.tsx`: the top padding is the reported height, never less than `layout-subnav`;
          hiding the filter bar leaves it alone; leaving the page sets the shell's height back to zero
        - `VirtualizedMovieGrid.test.tsx`: after the page above the grid grows, a row the old measurement left out is
          drawn, with the grid's own size unchanged. It moves the page itself, so it needs no `ShellProvider`
        - `phone-width.spec.ts`: at 390px, the open advanced filters end above the first film

    - [x] **1.2.c Measure and use the height - tests should now PASS**
        - `CollapsibleSubNav` measures its border box in a layout effect, then with its `ResizeObserver`
        - `MovieCollectionLayout`'s padding takes the larger of `layout-subnav` and `--filter-bar-height`, with no
          transition of its own; the grid also measures its place when the page's height changes
        - `subnav-advanced-drawer-height` is gone from `foundations.ts` and from the comment in `semantic-tokens.ts`

    - [x] **1.2.d Checks:** `phone-width.spec.ts`, `back-to-results.spec.ts`, `refused-page-paging.spec.ts`,
      `card-sizes.spec.ts`, `filter-drawer.spec.ts` and `filter-row.spec.ts` pass in Chromium

- [x] **1.3 One rule keeps what is focused or scrolled to clear of the bars — R23, R30**

    **Goal:** No component sets its own margin for the bars, and controls on Explore stop below the filter bar.

    - [x] **1.3.a Change the browser checks**
        - `expectSettledBelowTheBar` (`settled-focus.ts`) takes the bars' foot from `--chakra-sizes-layout-navbar` and
          the filter bar's height where one is mounted (`barsFoot`), not from the header's box
        - `legal-pages.spec.ts` (`expectSectionBelowTopBar`): a heading rests at least 8px below the bar
        - `phone-width.spec.ts`: on Explore at 360×800, 390×680 and 800×680, Tab and Shift+Tab stop controls below the
          filter bar. Focus entering the top bar or the filter bar leaves the page where it is, and their controls have
          no scroll margin: Chromium doesn't scroll to a fixed control, so the position alone can't show the filter bar
          is left out
        - `library.spec.ts`: the options of an open "Sort by" list have no scroll margin, and its button has the page's
        - `rating-selection.spec.ts`' readings at 800×460, 844×390 and 800×300 take the token for the bar's foot

    - [x] **1.3.b Add the rule to `frontend/src/theme/scroll-margin.ts`, and use it on `BaseLayout`'s content and on
      `Footer` - checks should now PASS**
        - `clearOfTheBars` names every element inside: the top bar's height, `--filter-bar-height` and 8px at the top;
          8px at the foot
        - It leaves out the shell's parts drawn in the page (the filter bar and back to top, marked `data-shell`), and
          anything in a Chakra positioner or a tooltip's content, with what they hold
        - The margins it replaces are gone from `FilmDetail`, `MovieCard`, `FilmSection`, `WatchlistSection`,
          `SignedInHome`, `FilmPanel`'s button and wide tiles, `Watchlist`, `LibraryFilms` and `LegalDocument`; the tiles
          in `FilmPanel`'s pop-up keep `ringRoom`

    - [x] **1.3.c Checks:** `movie-detail`, `rating-selection`, `card-layout`, `card-title`, `home-watchlist`,
      `library`, `list-order`, `legal-pages` and `phone-width` pass in Chromium

### **Phase 2:** The five pages are one tap away in a floating bar

_Mode:_ `slice` — closes on a visitor moving between the five pages and logging a film from the two narrow bars, with
nothing they need left under either.

_Exit criterion:_ `phone-width.spec.ts`, `tracking-journey.spec.ts`, `film-picker.spec.ts` and `field-text.spec.ts` pass
in Chromium with the drawer gone.

- [x] **2.1 The frosted surface holds its contrast in every palette — R5, R6**

    **Goal:** One percentage point less opacity than any palette uses fails the contrast check.

    - [x] **2.1.a Write tests in `contrast-checks.test.ts`**
        - R6's pairs pass in all ten palettes and modes, over `#000000`, over `#ffffff` and on solid `layer-01`
        - Each `bar-surface` is its palette's own `layer-01`, and one point less opacity fails at least one pair, as
          five points do

    - [x] **2.1.b Add `bar-surface` to `UnifiedTheme` and the five adapters - tests should now PASS**
        - `color/bar-surface.ts` turns `layer-01` and R5's opacity for the mode into the `rgba()` that
          `resolveColorStack` reads
        - `contrast-checks.ts` declares R6's pairs, the current icon's over a `tertiary/14` layer; those of the solid
          form that `layer-01` already had stay where they were

    - [x] **2.1.c Add the surface as one shared style in `frontend/src/theme/bar-surface.ts`**
        - Solid `layer-01`, and `bar-surface` with `blur(18px) saturate(1.5)` only where `backdrop-filter` is supported
          and reduced transparency isn't asked for. The style engine adds the `-webkit-` form
        - `npm run verify-contrast` passes

- [x] **2.2 Narrow specs measure against the room the bars leave — R30**

    **Goal:** No spec passes by treating what the floating bar will cover as visible or pressable.

    **Note:** This comes before the bar, so no spec breaks as the bar lands. One helper in `frontend/e2e/phone-shell.ts`
    gives the page's room (`pageRoom`): from the foot of the top bar and any filter bar, by their heights, to the
    floating bar's top edge, or to the window's foot while there is no bar.

    - [x] **2.2.a The film page, notices and Log: `movie-detail`, `rating-selection`, `field-text`, `film-picker`,
      `tracking-journey`, and `phone-width`'s film page button**
        - `expectSettledBelowTheBar` takes both ends of the room from the helper, so `rating-selection` follows it
        - `movie-detail`: at 390×844 the "Mark, rate or log" button ends by 764px, in its own case with the film cut to
          one director. "Read more" and the crew list show whole in the room
        - `phone-width` and `tracking-journey`'s touch run scroll the film page's button into the room before they press
          it (`scrollIntoRoom`). `expectInsideViewport` keeps the window's edges
        - `field-text` and `film-picker`: nothing

    - [x] **2.2.b Cards and Home: `browse`, `card-menu-scroll`, `card-sizes`, `card-title`, `card-touch`,
      `home-watchlist` and `home-watchlist-panel`**
        - `card-menu-scroll`: the swipe below the open menu starts inside the room
        - `card-sizes`: Explore's first row shows whole between the bars at 390px
        - `card-touch`: presses by coordinates on the cards' own controls are checked against the room; its menus keep the
          window's edges
        - The others: nothing. Their window checks run in a wide window, or are of a pop-up or of what is drawn

    - [x] **2.2.c Lists and the rest: `legal-pages`, `library`, `list-order`, `page-width`, `search-suggestions` and
      `sign-in`**
        - `legal-pages`: at 360px part of the focused cookie table is in the room, which it is taller than
        - `sign-in`: the alert and the verification message below `lg` fit the room
        - The others: nothing

    - [x] **2.2.d Checks:** the 19 specs above pass in Chromium

- [x] **2.3 A floating bar holds the five pages — R1 to R4, R22, R23, R27, R28, R31**

    **Goal:** Each page is one tap from the bar, the current one is marked, and the page's last line and its focused
    controls come clear of it.

    - [x] **2.3.a Component tests, `frontend/src/components/layout/shell/__tests__/BottomBar.test.tsx`:** the five links
      in order, the same signed in, signed out and while sign-in is checked; the current mark on each page and all three
      release windows, and none elsewhere; a signed-out press leading to sign-in and back

    - [x] **2.3.b Browser checks:** `phone-width.spec.ts` has the links and their trips through sign-in, the footer's
      last line, Tab near each end of the page in three windows, a poster too tall for the room, small screens and large
      text, the pill's growth around 464px, and its surface with and without reduced transparency.
      `list-order.spec.ts` has the skip link under both bars

    - [x] **2.3.c `BottomBar`, a `nav` named "Main", after `Footer` in `BaseLayout`, in the box that hides it from `lg`**
        - It keeps its own list of pages, icons and matches, since `MainNavLinks` leaves the personal pages out for
          signed-out visitors
        - Six pixels inside the pill keep a focus ring whole. Where five 48px links don't fit, the pill reaches the
          screen's sides, then its links shrink
        - `layout-bottom-bar` and `layout-bottom-bar-clearance` place it. The footer's foot and the focus rule's foot
          margin take the clearance below `lg`
        - `z-index.ts` has a `bottom-bar` level of 8, between the footer and the filter bar, and `MovieListSkipLink`
          drops to `base`. `LayoutDebug` shows the level, the filter bar's 9 and the pill's two sizes

    - [x] **2.3.d Checks:** `phone-width`, `card-layout` and 2.2's specs pass in Chromium with the bar in place
- [x] **2.4 The narrow top bar holds search, Log and the account, and the drawer goes — R3, R5, R7 to R11, R31**

    **Goal:** Signed in, Log is one tap from the top bar and takes focus back when its dialog closes.

    - [x] **2.4.a Component tests:** `PhoneNavBar.test.tsx` has the row signed in, signed out and while sign-in is
      checked, and Close search's focus; `NavBar.test.tsx` has Log's focus after a resize, phone search included.
      `NavDrawer.test.tsx` and the drawer's cases are gone

    - [x] **2.4.b Browser checks**
        - `phone-width.spec.ts`: both bars signed out and in, Log's focus across 1024px, the controls' sizes on small
          screens and with large text, and the top bar's surface, solid while search is open
        - `field-text`, `film-picker` and `tracking-journey` use Log, and the last's touch run moves by the bottom bar
        - `search-suggestions`: suggestions long enough to reach the bottom bar are drawn over it

    - [x] **2.4.c The row: wordmark, Search films, Log and the account or Sign in**
        - `barControl.ts` holds the bar's round-ended controls, 48px each way and never taller than the bar
        - Below `lg` the bar is see-through with a `border-subtle-01` edge, and solid while phone search is open. From
          `lg` it is unchanged
        - Where the row would overflow, the wordmark's text wraps out of a one-line clip and stays its name, then the
          controls narrow, never below 24px. The search field sits in a box that can shrink, so Close search keeps its
          size
        - `useLogDialog` gives focus to the first that shows: the Log pressed, the other bar's, then the search field

    - [x] **2.4.d `NavDrawer` is gone, with `direction` and `onNavigate` from `MainNavLinks`**

    - [x] **2.4.e Checks:** the five specs of 2.4.b pass in Chromium, the wide windows' cases unchanged
- [x] **2.5 Notices and back to top sit clear of the open bar — R25, R26, R31**

    **Goal:** A notice covers neither bar unless the window leaves it no other place.

    - [x] **2.5.a Component tests:** `noticePlacement.test.ts` has the pill at the top bar's rank and the order in which
      a notice gives way; `BackToTopButton.test.tsx` has the held page's jump, the open filters, and what it reports

    - [x] **2.5.b Browser checks:** `rating-selection.spec.ts` counts the pill in `noticeFootInset` and `givenUp`;
      `phone-width.spec.ts` has a routine notice above the bar and above back to top, its moves as back to top goes and
      as the window crosses 1024px, a priority notice, and back to top around the advanced filters

    - [x] **2.5.c Implementation**
        - `NoticeRoom` has the pill's top edge, `null` in a wide window. `Toaster` reads it from the bar's box, by the
          `bottomBarId` that `useShell.ts` exports, only beside the film page's pop-up. Its usual places are CSS lengths
          built on the clearance token
        - `BackToTopButton` reports whether it shows to a second store in `noticePlacement.ts`. Below `lg` it is 48px
          square, 12px above the pill, and not shown while the advanced filters are open
        - `useScrollState` skips the frames while a dialog holds the page still

    - [x] **2.5.d Checks:** `rating-selection` and `phone-width` pass in Chromium

- [x] **2.6 Check the two bars in a browser — R1 to R11, R22, R23, R25 to R28**

    **Goal:** From the two bars a visitor reaches every page, search, and the account or Sign in, and Log when signed
    in but not signed out; neither bar adds an accessibility failure.

    - `phone-width`, `tracking-journey`, `film-picker` and `field-text` pass in Chromium on this task's commit: 37 of
      37
    - `phone-width` now scans both bars in both color modes, signed in and signed out. No baseline entry was added

### **Phase 3:** The shell folds as a phone's page scrolls

_Mode:_ `slice` — closes on a phone's page scrolled with one button over it, and every way back tried by touch, keyboard
and script.

_Exit criterion:_ `phone-width.spec.ts`' folding cases pass in Chromium: folding and each way of opening, everything
that keeps the shell open, hidden controls out of reach, and the advanced filters closed without a filter changed.

- [x] **3.1 Narrow specs open the shell before they use it — R30**

    **Goal:** No spec relies on a bar that a scroll has taken away.

    **Note:** This comes before the fold, so no spec breaks as the fold lands. `openShell` in `phone-shell.ts` brings
    the bars back as a visitor would: a press on the folded button where there is one, and nothing where there isn't.

    - [x] **3.1.a The film page, Log and the shell's own**
        - `tracking-journey`: its touch run opens the shell before each press on the bottom bar or Log
        - `phone-width`: the routine notice's case, which only a scroll down reaches, opens the shell before it
          measures the open places
        - `movie-detail`, `rating-selection`, `field-text` and `film-picker`: nothing. They use the bars near the
          page's top or in a tablet's window, and measure them by height

    - [x] **3.1.b Cards and Home**
        - `browse`: the 320px Search case places the page by the bar's height, not the header's measured box
        - `card-menu-scroll`, `card-sizes`, `card-title`, `card-touch`, `home-watchlist` and `home-watchlist-panel`:
          nothing

    - [x] **3.1.c Lists and the rest**
        - `sign-in`: the alert's room above it comes from the bar's height, not the header's measured box
        - `legal-pages`, `library`, `list-order`, `page-width` and `search-suggestions`: nothing

    - [x] **3.1.d Checks:** the 19 specs pass in Chromium with the shell folding, in four runs

- [x] **3.2 A scroll folds the bars to one button, and focus is never left on what it hides — R12 to R14, R18, R19,
  R21, R31**

    **Goal:** Wherever focus is as the shell folds or opens, it ends on something the visitor can see.

    - [x] **3.2.a Component tests, `frontend/src/components/layout/shell/__tests__/ShellProvider.test.tsx`:** the real
      top bar, filter bar and bottom bar together. Where the shell folds, what a fold puts out of reach, where focus
      goes each way, the folded button, and a window that changes size. `tests/helpers/viewport.ts` answers
      `min-height`

    - [x] **3.2.b Browser checks in `phone-width.spec.ts`:** folding and each way back at 360×800 and 844×390, none at
      800×1024, Tab and a script's `focus()` around the hidden parts, focus moving from each bar without a scroll, one
      motion for all of them and none with reduced motion, and the two changes of window

    - [x] **3.2.c The shell's state and the fold**
        - `ShellProvider` runs `useFoldOnScroll` on a phone. A fold and an opening each take two renders before the
          browser paints: in the first the button and the parts a fold hides can all take focus, which moves; the
          second hides the one or the others
        - `data-folds` marks what a fold hides. Every focus move passes `preventScroll`, and a press is remembered,
          since Safari doesn't focus a pressed button
        - On a phone the filter bar follows the shell, and elsewhere it keeps its own use of the hook
        - `shell-motion.ts` holds the one motion: 240 ms and the filter bar's curve, none with reduced motion. The top
          bar and filter bar go 8px further than their height, so their shadows go too
        - The folded button's icon fades in as the links fade out, so the page's icon isn't drawn twice

    - [x] **3.2.d Checks:** `phone-width` and 3.1's specs pass in Chromium

- [x] **3.3 Search, the account menu and the filters' lists keep the shell open — R15, R16, R31**

    **Goal:** Nothing a visitor has open is taken away by a scroll, and closing it leaves its button in view.

    - [x] **3.3.a Component tests in `ShellProvider.test.tsx`:** each of the seven holds the shell, and for 15px more
      once it closes; the Advanced filters button, a list in closed filters, the wide bar's hidden row and keyboard
      focus don't. A filter bar that mounts later, a page left with a list open, and an account button that was
      replaced

    - [x] **3.3.b Browser checks in `phone-width.spec.ts`:** each of the seven through a scroll, focus given back
      after a fold, and suggestions left open in a wide window

    - [x] **3.3.c What is open**
        - `holds.ts` names the filter bar's lists and the account button, and finds them anew at each read
        - The filter bar and the narrow row hand the shell their elements, and the shell observes `aria-expanded` in
          both. `PhoneNavBar` tells it about search
        - Back to top calls the shell's `open()` before the page starts to move

    - [x] **3.3.d Checks:** `phone-width` and `filter-row` pass in Chromium

- [x] **3.4 A fold closes the advanced filters without applying an edit — R17, R18, R20, R31**

    **Goal:** Scrolling away mid-edit changes no filter, and the shell stays folded afterwards.

    - [x] **3.4.a Component tests in `ShellProvider.test.tsx`:** the order of a fold, year and rating edits, valid and
      not, changing nothing past 500 ms, and the links under open filters on a phone, a taller phone and a tablet

    - [x] **3.4.b Browser checks in `phone-width.spec.ts`:** a fold at the end of a list with the filters open, with
      and without reduced motion; an edit in each kind of field; and at 375×553 and 390×664 the links under the
      filters

    - [x] **3.4.c Implementation**
        - The filter bar's registration carries how to drop edits and how to close the filters. The shell drops the
          edits in `onFold`, moves focus, closes the filters, then hides the bar
        - The links are covered when `filterBarHeight` is more than the room between the top bar's height token and
          the pill's top edge, read again as either or the window changes. `bottomBarPlace.ts` reads that edge for the
          shell and the notices, and `tokenPixels` is shared by both

    - [x] **3.4.d Checks:** `phone-width`, `filter-drawer` and `filter-row` pass in Chromium

- [x] **3.5 Back to top, Log and notices behave around a folded shell — R10, R25, R26, R31**

    **Goal:** Folding leaves nothing hanging where the pill was, and Log's focus always has somewhere to go.

    - [x] **3.5.a Component tests in `ShellProvider.test.tsx`:** back to top opens the bars without waiting for the
      page to move, and Log gives focus to the folded button. What a fold leaves still or moves is drawn, so the
      browser checks have it

    - [x] **3.5.b Browser checks in `phone-width.spec.ts`:** a routine and a priority notice stay as the bars fold and
      open, and back to top drops to the folded button's line with the fold's motion, and opens the bars when pressed

    - [x] **3.5.c Implementation**
        - Below `lg` back to top follows the shell, centered on the folded button
        - Notices need no change: their places are built on the open bar's tokens
        - `useLogDialog` passes over a control inside `[inert]`, and tries the folded button last

    - [x] **3.5.d Checks:** `phone-width`, `rating-selection` and `tracking-journey` pass in Chromium

- [x] **3.6 ADR-068 records the shell — R32**

    **Goal:** A later reader finds why the shell is built this way without the planning documents.

    - `adr-068-navigate-phones-and-tablets-from-a-bottom-bar-that-folds.md`, reading `Proposed`
    - ADR-044, ADR-048 and ADR-056 each say what ADR-068 supersedes in them

- [x] **3.7 The documents describe the new shell — R32**

    **Goal:** No current document outside the ADRs and the archive still describes the drawer or the phone menu.

    - `strategy-layout-tokens.md`, `strategy-color-tokens.md`, `strategy-component-styling.md`,
      `strategy-testing-methodology.md`, `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
      `plan-user-movie-data-features.md`. The token count is now 71, seven of them optional, counted from `types.ts`
    - Comments in `BackToTopButton`, `CollapsibleSubNav`, `z-index.ts` and `toaster.tsx`
    - A search for "drawer", "phone menu", "Open menu" and "subnav-advanced" finds only the advanced filters' drawer,
      the film page's and cards' menus, and Chakra's own drawer

- [x] **3.8 Check the folding shell in a browser — R12 to R21, R24 to R26, R29**

    **Goal:** Every behavior R29 lists has a passing case, and the shell adds no accessibility failure open or folded.

    - R29's list was read against the cases line by line, and each line has one. The scan in both color modes, signed
      in and signed out, now takes in the folded shell. No baseline entry was added
    - All 48 cases of `phone-width.spec.ts` pass in Chromium on this commit's code, as do the 52 of
      `tracking-journey`, `rating-selection`, `filter-row`, `filter-drawer` and `field-text`

- [x] **3.9 Home opens at its top on each visit — R34**

    **Goal:** A visitor who comes to Home, by the bar or from sign-in, starts at its top with the bars open.

    - [x] **3.9.a Tests:** `Home.test.tsx` has a new visit, a press of Home's own link while on it, and the browser's
      Back. `phone-width.spec.ts` has Home reached from a scrolled sign-in page and from a scrolled film's page, at
      360×640, watched for a second as its films load. The top bar's sizes are measured straight after a sign-in again

    - [x] **3.9.b `Home` scrolls to its top as it mounts, unless the browser's Back or Forward brought it**

    - [x] **3.9.c Checks:** `phone-width`, `sign-in`, `home-watchlist` and `home-watchlist-panel` pass in Chromium. The
      new case fails without the change, where Home is found 167px down

### **Phase 4:** The shell works on real phones

_Mode:_ `slice` — closes on the bars used in Safari on an iPhone and in Chrome on Android's emulator, by touch, by
keyboard and by screen reader.

_Exit criterion:_ every line of R33's two lists has a recorded result, and anything § 6 says a result changes is
settled.

- [x] **4.1 A phone can open this branch's build — R33**

    **Goal:** The iPhone and the emulator load the branch with real posters, without holding staging.

    - [x] **4.1.a This worktree's browsable stack answers on the host's private network, at its IP address**
        - An uncommitted Compose override and Caddyfile copy publish it there on a port of its own, with a certificate
          Caddy issues for the address. Every origin that names `localhost` takes the address, and
          `DJANGO_ALLOWED_HOSTS` repeats the default hosts beside it
        - The page, its scripts, the API and the sign-in check answered there, with TMDB's films

    - [x] **4.1.b Android's emulator runs on the development machine, without a screen**
        - A Google Play image of Android 17 with Chrome 149. TalkBack came with it, so the Play Store and a sign-in
          weren't needed
        - `adb` taps and types, and the emulator's control port sends the two-finger scrolls TalkBack takes. The phone
          trusts the build's certificate, without which Chrome never hides its toolbar

    - [x] **4.1.c R33's two lists, as a table to fill in**
        - The two kinds of filter field are the advanced filters' release years and rating range
        - The places that move focus with `preventScroll` were searched for again. The last two arrive with `main`

    | Check                                                                              | iPhone    | Android   |
    | ---------------------------------------------------------------------------------- | --------- | --------- |
    | Both bars as the browser's toolbars come and go                                    | passes    | passes    |
    | Both bars over a bright poster and over a dark one                                 | passes    | not asked |
    | The status area's color, with the top bar blurred and then solid (search open)     | note 4    | not asked |
    | The keyboard in a year field, with the page scrolled                               | passes    | passes    |
    | The keyboard in a rating field, with the page scrolled                             | note 3    | passes    |
    | The gesture area at the screen's foot                                              | not asked | passes    |
    | Log closing with the page scrolled: the page's place, and focus on Log             | passes    | passes    |
    | Page zoom, and a long page's scrolling                                             | passes    | not asked |
    | Screen reader: where its cursor goes as the shell folds under it                   | note 5    | note 1    |
    | Screen reader: whether folding gets in the way of reaching the pages               | passes    | note 2    |
    | Keyboard: Tab past both bars                                                       | dropped   | not asked |
    | Focus move: the shell folds with focus in a bar, and the folded button is pressed  | passes    | passes    |
    | Focus move: a star is pressed in the rating                                        | passes    | passes    |
    | Focus move: the film page's pop-up opens, and the window turns with focus in it    | passes    | passes    |
    | Focus move: a people row's arrow goes out of reach                                 | passes    | passes    |
    | Focus move: Collapse closes the advanced filters                                   | passes    | passes    |
    | Focus move: Next Up's skip link                                                    | dropped   | passes    |
    | Focus move: an ordered list's add field opens, and a film is chosen in it          | passes    | passes    |
    | Focus move: an ordered list's place field opens and closes, and its row moves      | passes    | passes    |
    | Focus move: a personal page's last film goes, and its heading takes focus          | passes    | passes    |
    | Focus move: a legal page's section link, and arriving at the page                  | passes    | passes    |
    | Focus move: a film section's Retry goes, and its heading takes focus (with `main`) | not asked | passes    |
    | Focus move: a film row's arrow goes out of reach (with `main`)                     | not asked | passes    |

    - **Android, in general:** a tapped filter field doesn't fold the shell, since Chrome moves its view and not the
      page. The people row and Next Up have arrows only with the phone turned
    - **iPhone, in general:** "dropped" marks a row that needs a keyboard, which isn't to hand (PRD amendment). The rows
      checked while Safari drew the bars solid, or that note 3 cut short, were gone through again. The two rows marked
      "(with `main`)" came after its check, and are accepted without one (PRD amendment)
    - **Note 1:** with TalkBack's cursor on one of the bar's links, a two-finger scroll that folds the shell drops the
      cursor to the whole page. The next swipes read the page from its start, and the one that reaches its heading
      scrolls it back to the top. With the cursor on a film, folding changes nothing
    - **Note 2:** a touch finds "Show navigation, button", a double tap opens the bars with the cursor on the current
      page's link, and a swipe and a double tap open the next page
    - **Note 3:** at first a tap in a year or rating field moved the page and closed the filters, from the page's top too.
      With 4.2.d's remedy Safari still moves the page, 232px from its top for a year field, and the bars and the filters
      stay. As a typed value applies, the list changes and the page goes to its top, as it did before this work. That is
      captured with the phone layout of the filters
    - **Note 4:** Safari matches the status area to the solid bar exactly. While the bar is see-through the two differ
      slightly, since the area takes one flat color. With 4.2.d's remedy they match at the page's top, and the Owner
      accepts the difference while it is scrolled
    - **Note 5:** VoiceOver's outline goes from the screen as the page scrolls, which the Owner accepts. The folded button,
      its press and the way on to the next page all work

- [x] **4.2 Check the shell on an iPhone and on Android's emulator — R33**

    **Goal:** What only a phone can show is known before the merge, and the questions § 6 leaves open have answers.

    - [x] **4.2.a The Owner went through the iPhone's list,** with VoiceOver too, in three looks. The results are in 4.1.c's
      table

    - [x] **4.2.b Android's list, on the emulator, with TalkBack recorded as the shell folds**
        - The last two rows ran once `main` was merged in

    - [x] **4.2.c Folding doesn't get in TalkBack's way enough to reopen D9**
        - The Owner accepted the recording as it is. The page can't tell where TalkBack's cursor is, and losing it takes
          a scroll with the cursor left on the bar

    - [x] **4.2.d Settle what the results change**
        - Four can change the work (§ 6): folding in a screen reader's way, a tapped filter field folding the shell,
          Safari matching only a solid top bar, and Safari leaving a control behind a bar. The first reopens D9, so it
          goes to the PRD as an amendment. The others have their remedy in § 6; each lands as a revision of the task it
          corrects
        - [x] **Filter fields:** a year or rating field keeps the shell open while it has focus, and for 15px more once
          focus leaves (PRD amendment; criteria 19 and 20)
        - [x] **The bars' surface in Safari:** both were solid there. The style asked for "not reduced transparency", and
          Safari doesn't know the setting, so the query never matched. It now asks for reduced transparency instead.
          The see-through case runs in WebKit too, where it fails without the change
        - [x] **Close search flashed as it appeared:** it was the element Search had been, still in its pressed tint
        - [x] **The bars fold sooner:** 64px down a phone's page in place of 200px, tried on the iPhone first (PRD
          amendment; criteria 21 and 22). The filter bar on tablets and wide screens keeps 200px
            - Two specs met the bars folded: `phone-width` opens them before it presses Log, and `list-order` checks its
              skip link in a tablet's window, whose bars stay
        - [x] **The top bar is solid at the page's top,** so Safari's status area matches it there (PRD amendment;
          criterion 24). `useIsPageAtTop` reads the page's place, and keeps its answer while a dialog holds the page
        - [x] **A scroll closes the account menu,** and so does a finger's tap outside it, which does nothing else (PRD
          amendment; criterion 25). It revises 3.3, where the menu held the shell open. The shell still waits for the
          menu to close, so its button is in view as it takes focus back
            - `CloseMenuOnTapOutside` is shared with the film card's menu, whose own change is a separate pull request
              that adds the same file
        - [x] **Two specs that failed now and then:** `filter-row` scrolled before the page knew its window was a phone's.
          In `phone-width`, a click that Log's fading backdrop blocked was tried again by Playwright, which scrolled the
          page to its top first. Each fails every time with its cause forced, and passes every time with the fix
        - [x] **Two of `phone-width`'s cases failed in WebKit:** one took a scrollbar's width for granted at 20px text.
          The other focused a control on a bar still sliding in, which WebKit scrolls the page to reach. With the bars
          given time to settle it passes 12 times in 12, against 2 in 12
        - The film card's touch menu, which the check found wanting too, and Home's watchlist growing under a visitor's
          finger predate this work, so each has its own pull request. The card menu's has merged, and `main` with it is
          in this branch

    - [x] **4.2.e Take the override and the emulator down, and start the stack again as it was**

### **Phase 5:** Verification

- [x] **5.1 Verify the work** (evidence is with each Success Criterion; criterion 22 is proven after the merge)

    - ADR-068 is set `Accepted` with its date
    - `list-order.spec.ts`, `card-layout.spec.ts`, `card-touch.spec.ts` and `card-placeholder.spec.ts` run once each in
      WebKit and Firefox, as `strategy-testing-methodology.md` asks before a merge
    - The phone shell's six specs (`phone-*.spec.ts`) run once each in WebKit and Firefox too, on the final code
    - `node scripts/worktree.mjs overlap` runs before the merge on
      `frontend/src/components/movie/collection/VirtualizedMovieGrid.tsx`,
      `frontend/src/components/movie/collection/MovieCollectionLayout.tsx`,
      `frontend/src/components/layout/CollapsibleSubNav.tsx` and `frontend/src/components/layout/BaseLayout.tsx`

    - [x] **5.1.R What the full run and the independent check found**
        - **Filters open behind folded bars (criterion 5):** Back to Results from a film left folded brought a filtered
          list back with its filters open and the shell still folded. Show navigation then drew them over the page, and
          in a short window focus was lost. The shell now closes filters that come open while it is folded, unless the
          page starts at its top, which opens the shell
        - **Home's check on real films (criterion 18):** it opened a film only the test catalogue has. It takes one from
          Explore now, and the phone specs pass on TMDB's films
        - **Firefox:** seven of the phone specs' cases failed there. Six allow for R23's limit, as R30 asks, and one
          leaves out a Tab route Firefox doesn't have
        - **Five checks tightened:** the footer's last line, the first film under fully open filters, every row after a
          fold at a list's end, the search field's size on small screens, and a typed filter still waiting as the
          shell folds. Each fails with its own fault put in
        - **Five timing gaps in the phone specs, from the check of these fixes and the run in all three browsers:** each
          check now waits for what it reads. One was a press on the bar in the moment before sign-out's reload,
          which is lost, as on `main`

    - [x] **5.1.a Fit the person pages from `main` to the bars**
        - `PersonPage` gives up its own scroll margins for the page's one rule (R23), as the film page did, and Explore's
          grid is `main`'s shared `CardGrid`, which measures again when content above it moves, as R24 needs
        - No page is current in the bar on a person's page, and controls near each end of one rest between the bars
        - "Back" lands clear of the open bars on a poster pressed at the window's edge while they were folded, which
          `back-steps.spec.ts` now checks. Its case for a phone turned on its side counts the bottom bar's room too

    - [x] **5.1.b What the code review found** (PRD amendment of 2026-12-23)
        - **A page let go somewhere else (R17):** `pageHold.ts` tells the fold rule, the top bar's surface and back to top
          when a dialog lets the page go, and each looks at the page's place again
        - **Room for back to top (R23):** the frame carries `--back-to-top-room`, which the page's scroll margins add
          while the button shows in a narrow window
        - **Covered links (R18):** the pill's links are `inert` behind open filters in every narrow window
        - **Large text and short windows (R4, R8, R11, R25):** links no taller than they are wide, top bar controls 4px
          clear of its edges, a search field that stays in the bar, and notices that stay whole in the window
        - **Contrast (R5, R6):** each pair passes by the exact sum and with each blend rounded down. GitLab Pajamas light
          goes to 89% and Material Design 3 light to 83%
        - **The account button** is named "Account" while the profile loads, and Log's pen has no size of its own (R7)
        - **Tests:** the pending-edit tests keep the filters in the address, as the page does, and replace a value
          without emptying the field first. One waits for a film only the test catalogue has, and now skips other
          targets. Three checks were tightened, and the narrow specs' lookups moved to `phone-shell.ts` and
          `page-geometry.ts`, where a bar that is missing fails the check
        - **Records:** ADR-068 names the ADRs it replaces in part; `on-tertiary` is a required color, as the contrast
          check already had it
    - [x] **5.1.c What the check of those fixes found** (PRD amendment of 2026-12-23, the second)
        - **Short windows (R23):** the room for back to top gives way before a control's own room between the bars
          (`scroll-margin.ts`)
        - **More notices than fit (R25):** the newest stays whole, at every width (`toaster.tsx`)
        - **Tests:** the check of the bars' motion notes each bar's own movement as it starts, so one that jumps fails
          it, and a slow machine can't look too late
        - **Two tests that could fail on a slow machine:** back to top's is one test for each window, and the bar's
          sign-out waits for the reloaded page's notice, since the live region still holds the last one's words
        - **The PRD** gives the pill's height at large text and the two limits that hold in a wide window too

- [x] **5.2 Prove criterion 22 on staging** (after the merge; load `archive-completed.md` § 9)
    - Checked on an iPhone, all of it met. The two light palettes the code review made more solid look right too
    - The staging smoke test failed one new check, of the footer's last line above the bar. The check was at fault,
      not the page: the site's font came just after its one scroll and wrapped the last paragraph again. It now waits
      for the font, and finds the line by its place (#382)
    - The next smoke run failed an older check: the filters' tests read the film list more often than staging allows
      in a minute, and a refused list sends Explore to its top. They now reuse a list the run has read (#384)
    - A third run hung at a sign-in: refused as the sixth in a minute, it waited as designed, and its second try got no
      answer, very likely sent just as the idle connection closed. That can happen anywhere on the site and is kept as
      its own work. Most of the bars' specs now skip staging, since they check layout and focus, which a deploy doesn't
      change (#386), and the smoke test passes

## Implementation Notes

**Interfaces the tasks share.** The names can change as the code is written; what each side can rely on can't.

- **`useFoldOnScroll({ enabled, threshold, isHeld, onScrollDown, onFold })`** returns `{ folded, open }`. `isHeld()` is
  read in the frame that would fold. `onScrollDown` runs in each frame that moves down past `threshold` once the
  direction is down, held or not, as the filters' close does today, and serves tablets and wide screens; `onFold` runs
  only as it folds. `open()` opens at once and measures the next 15px from where the page is, so calling it while open
  is how a closing list restarts the count (1.1, 3.2 to 3.4)
- **`useShell()`** gives `filterBarHeight` and its setter from 1.2, and `folded`, `phone`, `open()`, the filter bar's
  registration and phone search's from Phase 3. Without a provider it answers as an open shell with no filter bar, so
  components still render alone in tests. The provider sits inside `BaseLayout`'s keyed frame, so moving between the
  sign-in pages and the rest starts it open
- **The filter bar registers with the shell.** The frame outlives the pages inside it, and only the catalog's pages have
  a filter bar, so the shell can't look for one once. As it mounts, the filter bar hands over its element (3.3), and how
  to drop the filters' edits and close them (3.4). As it unmounts, its height returns to zero, the shell stops observing
  it, and whatever it held open no longer counts
- **What holds the shell is named, not found.** It reads what R15 names and nothing else: phone search as `PhoneNavBar`
  reports it, the filter bar's five lists and a year or rating field with focus, inside the registered element, and the
  narrow row's account button, only until a scroll has closed its menu. It observes the narrow row, which stays, and
  never a button: phone search takes the account button away and brings back a new one, and so does sign-in resolving.
  Each read finds the buttons there are
- **Back to top reports whether it shows** to a store in `noticePlacement.ts`, and clears it as it hides or unmounts
  (2.5). `Toaster` reads it, and the frame, for the page's scroll margins (5.1.b)
- **Two size tokens place the pill,** as ADR-007 has it for layout: `layout-bottom-bar`, its height (`3rem` and 12px),
  and `layout-bottom-bar-clearance`, that with its 12px lift and `env(safe-area-inset-bottom)`, 72px at the default text
  size. The bar, the footer, the scroll margins, the notices and back to top all use them, and no component repeats the
  sum
- **The pill's top edge, in pixels,** is read from the `nav`'s own box. The folded button has the pill's height and
  foot, so the edge is the same folded, open and between. The clearance token gives a script a `calc()` to work out, not
  a length. The specs read the box too
- **Narrow** is Chakra's `lgDown`. **Phone** needs three queries, `(min-width: 64rem)`, `(min-width: 48rem)` and
  `(min-height: 30rem)`, read with `{ ssr: false }` as `FilmHero` does

**Pitfalls**

- **jsdom applies media queries at a fixed 1024×768,** whatever `mockViewport` or `innerWidth` say, so in component
  tests a narrow part inside its `lg` box is hidden and can't be found by role. Keep the show/hide style on the box that
  mounts a part, never on the part, and render parts without it. `matchMedia` in script follows `mockViewport`. A style
  that differs below `lg` or with reduced motion, and focus across the whole frame, are checked in a browser
- **`YearSelector` and `RatingSelector` apply a corrected value on blur** unless `discardUnappliedEdits` ran first. Its
  flag is set at once, so dropping edits before focus moves is enough
- **A `scrollMarginTop` left on a component can win over the page's rule.** One set on the element itself ties with it,
  so style order decides. One set through a selector such as `& :is(a, button, input)`, as in `FilmDetail`, `MovieCard`
  and `WatchlistSection`, outranks it always. Take every one out (1.3.b)
- **A see-through bar is a containing block** for fixed descendants. The suggestions are absolute and the menus are
  portalled, so nothing moves today; keep it so
- **A film card's touch menu can be open as the shell folds.** `CloseMenuOnScroll` closes it after 8px, but one opened
  just short of where the bars fold meets the fold first. It doesn't hold the shell, and its focus is in the menu,
  outside what a fold hides

- **The palette files run outside Vite too.** `verify-theme-contrast.ts` loads `frontend/src/theme/color/`, where `@/`
  isn't resolved, so what those files import from each other stays relative

**Running the checks**

- In each task the browser checks are written before the code they cover, the sub-task that lands the code ends with
  them passing, and the last sub-task runs the wider set. A case that passes before its code is written is shown to fail
  first, by taking out the narrow part it covers and putting it back
- Staging runs three of the shell's checks: `phone-width.spec.ts`' film page at 360px, and the two tagged `@staging`
  (5.2). Put shared steps in `frontend/e2e/phone-shell.ts`
- After Phase 4 the phone shell's cases were split by what they check, with nothing dropped: `phone-width`,
  `phone-top-bar`, `phone-bottom-bar`, `phone-notices`, `phone-fold` and `phone-fold-holds`. The tasks above name
  `phone-width.spec.ts` for all six
- Run one Playwright run at a time in this checkout, through `arc-offload node scripts/stack-check.mjs e2e <specs>`.
  WebKit and Firefox take `--browser=` straight after `e2e`
- Each new spec case scans what it reaches with `scanPage`
- Comments, test names and documents outside `.arc/` say what the code does: no requirement, decision or task numbers

---

## Success Criteria

### Implemented

- [x] 1. **One tap to each page.** At 360×800, signed in and signed out, each of the five links is on the screen, at
  least 48px by 48px, and opens its page, or signed out, sign-in and then that page for the personal ones. The page's
  own link has `aria-current="page"`, and none has it on a film's page. (R1 to R4)
  _Met: `phone-bottom-bar.spec.ts`, signed in and by way of sign-in; the size, the current mark and a film's page
  included._
- [~] 2. _Replaced by criterion 26 (PRD amendment of 2026-12-22, independent review)._ **The drawer is gone.** No Open
  menu button at any width, and no `NavDrawer` in the code. From 1024px the wide bar's specs pass unchanged. (R3)
- [x] 3. **Log.** Signed in, one press on the top bar's Log opens the dialog, and closing it returns focus there, with
  the page scrolled too. Signed out there is no Log. (R7, R10)
  _Met: `phone-top-bar.spec.ts`, from a scrolled page too, and with no Log signed out._
- [~] 4. _Replaced by criterion 19 (PRD amendment of 2026-12-22, filter fields)._ **Folding.** At 360×800, a scroll down
  past 200px folds the shell to one button wherever focus is; a scroll up of 15px, the page's top, back to top and a
  press on the button each open it. Each thing R15 lists keeps it open. It folds at 844×390 and not at 800×1024. (R12 to
  R16)
- [x] 5. **Nothing hidden is reachable.** While folded, Tab from the page reaches no control of the pill's links, the
  top bar or the filter bar, and a script's `focus()` on one leaves focus where it was. Focus inside them moves to the
  folded button as they hide. After the button is pressed, focus is on the current page's link, or Home's. At 375×553,
  with the advanced filters open over the pill, its links can't take focus. (R18, R19)
  _Met: `phone-fold.spec.ts`: hidden controls refuse focus, focus moves to the button and on to the link, and open
  filters at 375×553; 5.1.R's fix covers filters that a page brings open._
- [x] 6. **The state holds.** A fold at the end of a list with the advanced filters open stays folded, with every row in
  view drawn. Component tests show a held page's jump and return changing nothing. (R17, R24)
  _Met: `phone-fold.spec.ts` at the list's real end; `useFoldOnScroll.test.ts` for the held page._
- [~] 7. _Replaced by criterion 20 (PRD amendment of 2026-12-22, filter fields)._ **Unapplied edits.** A fold during an
  edit in a year or a rating field, valid or not, changes neither the address nor the results, and the fields show their
  earlier values when reopened. (R20)
- [x] 8. **Clear of the bars.** At 390×680 and 800×680, controls reached by Tab and Shift+Tab, one near each end of the
  page included, rest between the open bars with their rings, in Chromium. On Explore they rest below the filter bar as
  well. A control taller than the room is partly in it. Focus entering the top bar leaves the page where it is. (R23)
  _Met: `phone-width.spec.ts` at both sizes by Tab and Shift+Tab, and a poster at 844×390._
- [x] 9. **The page's foot and the first film.** The footer's last line can be scrolled above the pill. With the
  advanced filters open at 390px wide, the first film starts below them. (R22, R24)
  _Met: `phone-width.spec.ts`, to the footer's real last line and under fully open filters._
- [x] 10. **Notices and back to top.** At 360×800 a routine notice ends 12px above the open pill, or above the
  back-to-top button while that shows. `rating-selection.spec.ts` finds no better place for a notice beside the pop-up
  with both bars counted. Folded, the back-to-top button is level with the folded button, and with the advanced filters
  open it isn't shown. (R25, R26)
  _Met: `phone-notices.spec.ts` and `rating-selection.spec.ts`._
- [x] 11. **Contrast.** The contrast check passes R6's pairs over black, over white and solid, in all ten palettes and
  modes, and fails if any `bar-surface` value is lowered by 5 points. (R5, R6)
  _Met: the contrast check, and `contrast-checks.test.ts` with every value lowered._
- [x] 12. **Large text and small screens.** At 320px wide, at 20px and 24px default text, and at 200% zoom of a 1280px
  window, neither bar runs off the screen, and every control on them is at least 24px by 24px and named. (R4, R9)
  _Met: `phone-bottom-bar.spec.ts` and `phone-top-bar.spec.ts` at 320px with 16, 20 and 24px text, and at 640×400,
  which is what a 1280px window gives a page at 200%. Each control's focus ring is checked there too._
- [x] 13. **Fallbacks.** With reduced motion the shell changes with no animation. With reduced transparency, or while
  phone search is open, the bar concerned is solid. (R5, R21)
  _Met: `phone-fold.spec.ts` for motion, `phone-bottom-bar.spec.ts` for the solid bars._
- [x] 14. **Accessibility scans.** The browser specs' scans pass, open and folded, with no new baseline entry.
  _Met: the browser specs' scans, open and folded, in both modes; the baseline is unchanged._
- [x] 15. **Documents.** ADR-068 is accepted, and the status lines of ADR-044, ADR-048 and ADR-056 name what it
  replaces. A search of the current strategies and reference documents finds no passage still describing the drawer or
  the phone menu. It leaves out the ADRs and the archive, which keep their text. (R32)
  _Met: ADR-068 is accepted, ADR-044, ADR-048 and ADR-056 name it, and the search finds nothing._
- [~] 16. _Replaced by criterion 23 (PRD amendment of 2026-12-22, no keyboard)._ **The hand check.** R33's list is done
  on an iPhone and on Android's emulator, each result is recorded, and anything § 6 says it changes is settled. (R33)
- [x] 18. **Home opens at its top.** At 360×640, after signing in from a sign-in page scrolled down, and after a press
  of the bar's Home link on a film's page scrolled down, Home is at its top with the bars open, and stays there as its
  films load. (R34)
  _Met: `phone-bottom-bar.spec.ts` reads every frame from Home's first; it passes on TMDB's films too._

- [~] 19. _Replaced by criterion 21 (PRD amendment of 2026-12-22, folding sooner)._ **Folding, with a filter field
  held.** At 360×800, a scroll down past 200px folds the shell to one button wherever focus is, but for a year or a
  rating field, which keeps it and the filters open until focus leaves. A scroll up of 15px, the page's top, back to top
  and a press on the button each open it. Each thing R15 lists keeps it open. It folds at 844×390 and not at 800×1024.
  (R12 to R16)
- [x] 20. **Unapplied edits.** Component tests show that a fold just after focus leaves a year or a rating field, before
  its edit is applied, changes neither the address nor the results, and the field shows its earlier value when reopened.
  (R20)
  _Met: `ShellProvider.test.tsx`, for a year and a rating, with the filters kept in the address._
- [x] 21. **Folding, sooner.** At 360×800, a scroll down past 64px folds the shell to one button wherever focus is, but
  for a year or a rating field, which keeps it and the filters open until focus leaves. A scroll up of 15px, the page's
  top, back to top and a press on the button each open it. Each thing R15 lists keeps it open. It folds at 844×390 and
  not at 800×1024, where the filter bar alone still hides, past 200px. (R12 to R16)
  _Met: `phone-fold.spec.ts` and `phone-fold-holds.spec.ts` at the three sizes; `useFoldOnScroll.test.ts` for 15px,
  64px and 200px._
- [x] 23. **The hand check, with no keyboard on the iPhone.** R33's list is done on an iPhone, by touch and with
  VoiceOver, and on Android's emulator, each result is recorded, and anything § 6 says it changes is settled. (R33)
  _Met: Phase 4's table has a result, or the amendment that drops it, for every line._
- [x] 24. **The top bar at the page's top.** At 360×800 the top bar is solid at the page's top, see-through once the page
  has scrolled, and solid again back at the top. The bottom bar is see-through throughout. (R5)
  _Met: `phone-bottom-bar.spec.ts`._
- [x] 25. **The account menu.** At 360×800 a scroll closes the open account menu, focus returns to its button, and the
  bars stay for 15px more. A finger's tap outside it closes it and follows no link under the finger. (R15, R16)
  _Met: `phone-fold-holds.spec.ts` for the scroll; `AccountControl.test.tsx` for the tap outside, tried in Chromium at
  360×800 as well._
- [x] 26. **The drawer is gone, and the wide bar kept.** No Open menu button at any width, and no `NavDrawer` in the
  code. From 1024px the wide bar's specs pass, changed only to wait until the account menu has opened before they press
  in it. (R3, R15)
  _Met: a search of the code; from 1024px the specs differ from `main`'s only in the wait for the menu._

### Proven live

- [~] 17. _Replaced by criterion 22 (PRD amendment of 2026-12-22, folding sooner)._ **On staging after the merge,** on a
  phone: the bar opens each page; the shell folds and comes back on Explore with real posters behind it; Log opens and
  closes; and on a real film's page a short scroll brings "Mark, rate or log" clear of the open bar. (R1, R7, R14)
- [x] 22. **On staging after the merge, folding sooner,** on a phone: the bar opens each page; the shell folds and comes
  back on Explore with real posters behind it; Log opens and closes; and on a real film's page a short scroll brings
  "Mark, rate or log" clear of the bar, open or folded. (R1, R7, R14)
  _Met: on staging at `252545d3`, 2026-12-23, on an iPhone, signed in._
