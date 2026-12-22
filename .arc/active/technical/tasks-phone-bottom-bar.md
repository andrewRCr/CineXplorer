# Task List: Phone Bottom Bar

**PRD:** `prd-phone-bottom-bar.md`
**Created:** 2026-12-21
**Branch:** `technical/phone-bottom-bar`
**Base Branch:** `main`
**Status:** In Progress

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
- Change the wide bar, the wordmark's design, the notices' wording or their places in a wide window
- Add a page, an account menu item or a setting to keep the bar open

---

## Tasks

### **Phase 1:** The page measures its bars and shares one scroll rule

_Mode:_ `layer` — closes on the scroll rule, the filter bar's measured height and the page's scroll margins in place
under today's navigation, ready for the shell to use.

_Exit criterion:_ on Explore at 390px, the first film starts below the open advanced filters, a control reached by Tab
rests below the filter bar, and `filter-row.spec.ts`, `filter-drawer.spec.ts` and `back-to-results.spec.ts` pass.

- [ ] **1.1 One scroll rule folds and opens the filter bar — R14, R16, R17, R21, R31**

    **Goal:** The filter bar hides and returns by a rule any other part of the page can use, and no longer returns by
    itself when closing the filters shortens the page at its end.

    - [ ] **1.1.a Write tests for the rule in `frontend/src/hooks/__tests__/useFoldOnScroll.test.ts`**
        - Folds moving down at 200px or more; not above it
        - A turn counts after 15px back from the furthest point; under 15px changes nothing
        - Opens on a turn upward, and whenever the page is less than 200px from its top
        - Held, it stays open; once `open()` is called, by a press or as a hold ends, it folds only after 15px more
        - A move up that ends within 1px of the page's end isn't a turn, and the next scroll is measured from there; one
          that ends less than 200px from the top still opens
        - With `data-scroll-lock` on the body, a jump to the top and back changes nothing
        - Expect tests to FAIL initially

    - [ ] **1.1.b Change the filter bar's tests**
        - `CollapsibleSubNav.test.tsx`: motion of 240 ms `cubic-bezier(0.2, 0, 0, 1)`, and today's `-100%` in jsdom's
          1024px window
        - `BrowseControlsSection.test.tsx`: a list that closes leaves the row open for 15px more; keyboard focus that
          leaves the row doesn't add that wait, as today
        - `filter-row.spec.ts`: at 1280px, at the end of a list that still scrolls past 200px once shortened, closing
          the filters by a scroll down leaves the filter bar hidden; at 390px a hidden filter bar is wholly above the
          window; with reduced motion the bar hides, and the open filters close, with no animation
        - Expect tests to FAIL initially

    - [ ] **1.1.c Implement `useFoldOnScroll` in `frontend/src/hooks/useFoldOnScroll.ts`**
        - Move the rule out of `BrowseControlsSection`'s scroll effect; its shape is under Implementation Notes
        - Read the position once per scrolled frame, as today

    - [ ] **1.1.d Use it in `BrowseControlsSection`, and restyle `CollapsibleSubNav`'s motion - tests should now PASS**
        - `isRowHeld` stays the filter bar's hold; its `MutationObserver` calls `open()` as a list opens and as it
          closes
        - The advanced filters still close on a scroll down past 200px, held row or not (`onScrollDown`)
        - Back to top calls `open()`
        - Below `lg` the hidden position clears the top bar's height as well as the filter bar's own
        - With reduced motion nothing here animates: neither the bar's slide nor the open filters' own height and
          opacity, which move the page once its padding follows them (1.2)

    - [ ] **1.1.e Checks:** run `filter-row.spec.ts` and `filter-drawer.spec.ts`

- [ ] **1.2 The page's room for the filter bar is its measured height — R24, R31**

    **Goal:** The first film starts below the filters at every width, open or closed, and every row in view is drawn.

    **Note:** The pages for people also change `VirtualizedMovieGrid`. Look at `main` before starting: if they have
    merged, merge `main` and use their measurement of the grid's distance from the top.

    - [ ] **1.2.a Add the shell's context, holding the filter bar's height for now, and nothing setting it yet**
        - `frontend/src/components/layout/shell/`: `ShellProvider`, used by `BaseLayout` around the frame, and
          `useShell` (Implementation Notes)
        - The frame carries `--filter-bar-height`, `0px` while no filter bar is mounted

    - [ ] **1.2.b Write tests**
        - `CollapsibleSubNav.test.tsx`: `onHeightChange` reports the height with its border, on mount and on each change
        - A new `MovieCollectionLayout.test.tsx`: the top padding is the reported height, never less than
          `layout-subnav`; hiding the filter bar leaves it alone; leaving the page sets the shell's height back to zero
        - `VirtualizedMovieGrid.test.tsx`, inside a `ShellProvider`: after the filter bar's height changes and moves the
          grid down the page, a row the old measurement left out is drawn. `measuredCollectionGeometry` puts every
          element at the page's top today, so it learns to place the grid. The grid's own size stays the same: a resize
          would run today's observer and hide the fault
        - `phone-width.spec.ts`: at 390px, opened advanced filters end above the first film
        - Expect tests to FAIL initially

    - [ ] **1.2.c Measure and use the height - tests should now PASS**
        - `CollapsibleSubNav` measures its border box, first in a layout effect, so a list that restores its place finds
          the right room on its first frame, then with its `ResizeObserver`
        - `MovieCollectionLayout`'s padding follows it and loses its transition; the grid's measuring effect also runs
          when the height changes
        - Remove `subnav-advanced-drawer-height` from `foundations.ts` and its comment in `semantic-tokens.ts`

    - [ ] **1.2.d Checks:** run `phone-width.spec.ts`, and `back-to-results.spec.ts`, `refused-page-paging.spec.ts`,
      `card-sizes.spec.ts` and `filter-drawer.spec.ts`, which restore a place or depend on where rows sit

- [ ] **1.3 One rule keeps what is focused or scrolled to clear of the bars — R23, R30**

    **Goal:** No component sets its own margin for the bars, and controls on Explore stop below the filter bar.

    - [ ] **1.3.a Change the browser checks**
        - `expectSettledBelowTheBar` (`settled-focus.ts`) takes the top bar's foot from `--chakra-sizes-layout-navbar`,
          not the header's box, and the filter bar's foot too where one is mounted
        - `legal-pages.spec.ts` (`expectSectionBelowTopBar`): a heading rests at least 8px below the bar
        - `phone-width.spec.ts`: on Explore at 360×800, 390×680 and 800×680, Tab and Shift+Tab stop controls below the
          filter bar, and focus entering the top bar or the filter bar leaves the page where it is
        - `library.spec.ts`: the options of an open "Sort by" list have no scroll margin, and its button has the page's
        - `rating-selection.spec.ts`' readings at 800×460, 844×390 and 800×300 take the token for the bar's foot
        - Expect the Explore, 8px and "Sort by" cases to FAIL initially

    - [ ] **1.3.b Add the rule to `frontend/src/theme/scroll-margin.ts`, and use it on `BaseLayout`'s content and on
      `Footer` - checks should now PASS**
        - It reaches every element inside (`& *`), since margins don't inherit: the top bar's height, 8px and
          `--filter-bar-height` at the top; 8px at the foot
        - Leave the shell out, so focus entering it never scrolls the page. The header is outside this content, but the
          filter bar and back to top are drawn inside it: the rule has to skip them and what they hold
        - Leave out every menu, list and tooltip attached to a control that the page draws inside itself, and what it
          holds: anything in a Chakra positioner, such as the "Sort by" list (`LibrarySortSelect`), and the error
          screen's tooltips (`ErrorBoundary`). The others are portalled. A layer that scrolls with the page takes the
          margin, as the sign-up page's error message does (`FloatingAlertContainer`), so its Dismiss button rests clear
          of the bar
        - In the same step, take out the margins it replaces, some of which would outrank it (Implementation Notes):
            - `clearOfTheBar` and `ringRoom` in `FilmDetail`, `MovieCard`, `FilmSection`, `WatchlistSection` and
              `SignedInHome`; `FilmPanel`'s button and its wide tiles, whose pop-up tiles keep `ringRoom`
            - `layout-navbar` margins in `Watchlist`, `LibraryFilms` and `LegalDocument`

    - [ ] **1.3.c Checks:** run the specs that measure where focus rests: `movie-detail`, `rating-selection`,
      `card-layout`, `card-title`, `home-watchlist`, `library`, `list-order`, `legal-pages` and `phone-width`

### **Phase 2:** The five pages are one tap away in a floating bar

_Mode:_ `slice` — closes on a visitor moving between the five pages and logging a film from the two narrow bars, with
nothing they need left under either.

_Exit criterion:_ `phone-width.spec.ts`, `tracking-journey.spec.ts`, `film-picker.spec.ts` and `field-text.spec.ts` pass
in Chromium with the drawer gone.

- [ ] **2.1 The frosted surface holds its contrast in every palette — R5, R6**

    **Goal:** One percentage point less opacity than any palette uses fails the contrast check.

    - [ ] **2.1.a Write tests in `contrast-checks.test.ts`**
        - R6's pairs pass in all ten palettes and modes, over `#000000`, over `#ffffff` and on solid `layer-01`
        - Taking 5 points off any one `bar-surface` value fails at least one pair. On today's palettes one point already
          does, in all ten
        - Expect tests to FAIL initially

    - [ ] **2.1.b Add `bar-surface` to `UnifiedTheme` and the five adapters - tests should now PASS**
        - An `rgba()` of the palette's own `layer-01` at R5's opacity for the mode; `resolveColorStack` reads that form
        - R6's pairs in `contrast-checks.ts`, the current icon's over a `tertiary/14` layer. The search field's border
          keeps its solid pair, already there

    - [ ] **2.1.c Add the surface as one shared style in `frontend/src/theme/bar-surface.ts`**
        - Solid `layer-01` by default; `bar-surface` with `blur(18px) saturate(1.5)` only where `backdrop-filter` is
          supported, its `-webkit-` form included, and reduced transparency isn't asked for. 2.3 and 2.4 check both
          forms as drawn
        - `npm run verify-contrast`

- [ ] **2.2 Narrow specs measure against the room the bars leave — R30**

    **Goal:** No spec passes by treating what the floating bar will cover as visible or pressable.

    **Note:** This comes before the bar, so no spec breaks as the bar lands. One helper in `frontend/e2e/phone-shell.ts`
    gives the page's room: from the top bar's height token to the floating bar's top edge, or to the window's foot while
    there is no bar. Specs pass with it now and are run again in 2.3.

    - [ ] **2.2.a The film page, notices and Log: `movie-detail`, `rating-selection`, `field-text`, `film-picker`,
      `tracking-journey`, and `phone-width`'s film page button**
        - Write the helper. `expectSettledBelowTheBar` uses it at the foot in a narrow window. In Firefox,
          `card-layout.spec.ts` keeps its allowance for a poster
        - `movie-detail.spec.ts`: at 390×844 the "Mark, rate or log" button ends by 764px, with the film cut to one
          director for that check only
        - `expectInsideViewport` keeps the window's edges, since it also checks the film controls sheet, which covers
          the bar, and the top bar. The film page's button gets its own check against the helper's room, scrolled to
          where it can be clear. `tracking-journey`'s touch run presses the same button

    - [ ] **2.2.b Cards and Home: `browse`, `card-menu-scroll`, `card-sizes`, `card-title`, `card-touch`,
      `home-watchlist` and `home-watchlist-panel`**
        - Read each for a check that one of the page's own controls clears the window's foot, or a press on one near it,
          and use the helper there. Menus, tooltips and other pop-ups can lie over the bar, so checks on them keep the
          window's edges, as for the long titles' menu in `card-touch` and tooltip in `card-title`

    - [ ] **2.2.c Lists and the rest: `legal-pages`, `library`, `list-order`, `page-width`, `search-suggestions` and
      `sign-in`**
        - As 2.2.b

    - [ ] **2.2.d Checks:** run the 19 specs above together in Chromium. List here what each needed, "nothing" included.
      A failure is fixed in the group its spec belongs to

- [ ] **2.3 A floating bar holds the five pages — R1 to R4, R22, R23, R27, R28, R31**

    **Goal:** Each page is one tap from the bar, the current one is marked, and the page's last line and its focused
    controls come clear of it.

    - [ ] **2.3.a Write component tests in `frontend/src/components/layout/shell/__tests__/BottomBar.test.tsx`**
        - Five links in order, named by page, the same signed in, signed out and while sign-in is being checked
        - `aria-current="page"` and the filled icon on the page's own link, all three release windows for Explore; none
          on a film's page or the search results
        - Signed out, a press on Watchlist, Library or History leads to sign-in with that page as the return page
        - Expect tests to FAIL initially

    - [ ] **2.3.b Write the browser checks, in `phone-width.spec.ts` but for one**
        - At 360×800, signed out and in: the links' size, names and current mark, and each opening its page. Signed out,
          the trip through sign-in and back for each of the three personal pages
        - The footer's last line clear of the bar at the page's end
        - At 360×800, 390×680 and 800×680, controls reached by Tab and Shift+Tab near each end of the page rest between
          the bars; in a short window, one too tall for the room is partly in it
        - At 320px, with 20px and 24px text, and at a 640px window, which is 200% zoom of 1280px, every link is on the
          screen and at least 24px
        - On either side of 464px, where the pill reaches 440px: its width, its place in the center and its links' equal
          widths
        - `list-order.spec.ts`: Next Up's skip link, focused and then scrolled up to the top bar, and down to the pill
          in a short window, is under both where they meet, by `paintsAt`
        - The bar is see-through, and solid with reduced transparency. Playwright's `emulateMedia` has no option for
          that, so set it through a DevTools session (`Emulation.setEmulatedMedia`)
        - Expect these to FAIL initially

    - [ ] **2.3.c Build `BottomBar`, a `nav` named "Main", after `Footer` in `BaseLayout`, and make room for it - tests
      should now PASS**
        - Its own list of pages, icons and matches: `MainNavLinks` leaves the personal pages out for signed-out visitors
        - `BaseLayout` wraps it in the box that hides it from `lg`, as `NavBar` does its rows
        - 2.1's surface with a `border-strong-01` border and a shadow; the current icon in `tertiary` on a `tertiary/14`
          tint as tall as its link and up to 56px wide, the others in `on-muted`
        - Six pixels inside the pill on every side of the links, so a focus ring (2px, 2px clear) shows whole
        - Where five 48px links don't fit, the pill reaches the screen's sides, then its links shrink, never below 24px
        - A `bottom-bar` level of 8 in `z-index.ts`: above the footer's 6, below the filter bar's 9. `LayoutDebug` reads
          fixed lists, so add to it this level, the filter bar's 9 (a constant in `CollapsibleSubNav`) and the pill's
          two sizes, and look at the order there
        - `MovieListSkipLink` drops from `docked` to `base`: at 10 it is drawn over both bars
        - It stays put as a field takes focus: nothing in it listens for the keyboard, and 4.2 looks at the result
        - Two size tokens beside `layout-navbar` in `semantic-tokens.ts`, `layout-bottom-bar` and
          `layout-bottom-bar-clearance` (Implementation Notes)
        - 12px from the screen's sides, never wider than 440px, and centered; the links share its width equally
        - `Footer` gains the bar's clearance at its foot below `lg`, inside its own surface
        - 1.3's rule gains the clearance at its foot below `lg`

    - [ ] **2.3.d Checks:** run `phone-width.spec.ts` and `card-layout.spec.ts`, and 2.2's specs again now that the bar
      covers the foot

- [ ] **2.4 The narrow top bar holds search, Log and the account, and the drawer goes — R3, R5, R7 to R11, R31**

    **Goal:** Signed in, Log is one tap from the top bar and takes focus back when its dialog closes.

    - [ ] **2.4.a Change the component tests**
        - `PhoneNavBar.test.tsx`: wordmark, Search films, Log and account signed in; no Log signed out or while the
          check runs; Close search returns focus to Search films
        - `NavBar.test.tsx`: Log's focus returns to whichever bar's Log shows after a resize, and to the search field
          while phone search is open
        - Delete `NavDrawer.test.tsx`, and the drawer's cases in the two files above
        - Expect tests to FAIL initially

    - [ ] **2.4.b Change the browser checks**
        - `phone-width.spec.ts`: the drawer's steps go; both bars fit signed out and in; Log opens the dialog and takes
          focus back, with the page scrolled too; opened at 1280px and closed at 360px, and the other way round, focus
          is on the Log that shows, or in the search field where phone search was left open; the top bar's controls at
          320px, at 20px and 24px text, and at a 640px window
        - The top bar is see-through, and solid with reduced transparency and while search is open
        - `field-text.spec.ts`, `film-picker.spec.ts` and `tracking-journey.spec.ts` use Log; the last's touch run
          navigates by the bar and expects focus back on Log
        - `search-suggestions.spec.ts` at 360×800: suggestions with titles long enough to wrap run past the bar's top
          edge, and `paintsAt` finds them on top where the two meet. The catalogue's own eight end well above it
        - Expect these to FAIL initially, all but the last, which today's layers may already pass

    - [ ] **2.4.c Rebuild the row, without the drawer's button - tests should now PASS**
        - `RiSearchLine`; Log as `LuPen` at 22px, named "Log a film", opening `useLogDialog("phone")`;
          `logFocusIds.phone` names the new button
        - The bar's own controls, Close search and the Sign in link included, are round-ended, at least 48px each way
          and never taller than the bar, with a highlight only on hover, press or focus. The search field keeps its own
          look, its 36px Search button included. "Sign in" ends at least 16px from the bar's edge
        - Below `lg`: 2.1's surface, a `border-subtle-01` edge and a softer shadow; solid while phone search is open.
          From `lg` the bar keeps today's look
        - Where the row would overflow, the wordmark's text drops out of sight and stays its name; then controls narrow,
          never below 24px. Letting the text wrap out of a one-line clip does this without a measured breakpoint

    - [ ] **2.4.d Remove `NavDrawer`, which nothing opens now, and `direction` and `onNavigate` from `MainNavLinks`**

    - [ ] **2.4.e Checks:** run the five specs of 2.4.b, the wide windows' cases in them unchanged

- [ ] **2.5 Notices and back to top sit clear of the open bar — R25, R26, R31**

    **Goal:** A notice covers neither bar unless the window leaves it no other place.

    - [ ] **2.5.a Change the component tests**
        - `noticePlacement.test.ts`: the pill counts at the top bar's rank. A notice gives up its gap before it covers
          either bar, covers one before both, and covers a bar before the button or the controls; a pop-up that holds
          the page makes both cost nothing
        - `BackToTopButton.test.tsx`: with `data-scroll-lock` on the body, a jump to the page's top and back, as an
          iPhone's dialogs make, neither hides the button nor changes what it reports, and a notice above it stays where
          it is
        - `BackToTopButton.test.tsx`: not shown below `lg` while the advanced filters are open; back as they close. It
          reports that it shows, and reports that it doesn't at the page's top, with the filters open below `lg`, and as
          its page closes
        - Expect tests to FAIL initially

    - [ ] **2.5.b Change the browser checks**
        - `rating-selection.spec.ts`: `noticeFootInset` and `givenUp` take the new values below `lg`, the pill included
        - `phone-width.spec.ts`: a routine notice, a priority notice and back to top where R25 and R26 put them; a
          notice still up as back to top goes moves down to the bar, and one still up as the window crosses 1024px,
          either way, takes the place for its new width. That one runs with no pop-up open and back to top not showing
          on either side, since a change in either would place the notice again by itself; at 390×664, opening the
          advanced filters takes back to top away, a press on Collapse closes them, and it returns
        - Expect these to FAIL initially

    - [ ] **2.5.c Implement - tests should now PASS**
        - `NoticeRoom` gains the pill's top edge, `null` in a wide window, and `noticeBottom` a place just above it
        - `Toaster` is mounted in `main.tsx`, outside the page frame, so the shell's context doesn't reach it. Its usual
          places are CSS lengths built on `layout-bottom-bar-clearance`, so nothing measured can go stale. Only beside
          the film page's pop-up does it read the bar's box, for the pill's top, each time the pop-up is measured, as it
          is on every resize. `BackToTopButton` reports whether it shows to a second store in `noticePlacement.ts`,
          beside the pop-up's and independent of it, and `Toaster` subscribes to that
        - `useScrollState`, which only back to top uses, skips the frames while `data-scroll-lock` is on the body, as
          `useFoldOnScroll` does
        - Below `lg` a routine notice sits 12px above the pill, or 12px above back to top while that shows
        - Back to top below `lg`: 48px square, 24px from the right, 12px above the pill
        - Wide places, and priority notices everywhere, stay as they are

    - [ ] **2.5.d Checks:** run `rating-selection.spec.ts` and `phone-width.spec.ts`

- [ ] **2.6 Check the two bars in a browser — R1 to R11, R22, R23, R25 to R28**

    **Goal:** From the two bars a visitor reaches every page, search, and the account or Sign in, and Log when signed in
    but not signed out; neither bar adds an accessibility failure.

    - Run the exit criterion's four specs in Chromium. Scan both bars with `scanPage`, signed in and out, in both color
      modes, with no new baseline entry
    - Record here what ran, on which commit, and the result

### **Phase 3:** The shell folds as a phone's page scrolls

_Mode:_ `slice` — closes on a phone's page scrolled with one button over it, and every way back tried by touch, keyboard
and script.

_Exit criterion:_ `phone-width.spec.ts`' folding cases pass in Chromium: folding and each way of opening, everything
that keeps the shell open, hidden controls out of reach, and the advanced filters closed without a filter changed.

- [ ] **3.1 Narrow specs open the shell before they use it — R30**

    **Goal:** No spec relies on a bar that a scroll has taken away.

    **Note:** This comes before the fold, so no spec breaks as the fold lands. One step in `phone-shell.ts` brings the
    bars back as a visitor would: a press on the folded button where there is one, and nothing where there isn't. Specs
    pass with it now and are run again in 3.2.

    - [ ] **3.1.a The film page, Log and the shell's own: `movie-detail`, `rating-selection`, `field-text`,
      `film-picker`, `tracking-journey` and `phone-width`**
        - Write the step. Read each spec for a use of the top bar, the filter row, the bottom bar's links or the
          header's measured box after a scroll past 200px, and use the step or the height token there.
          `tracking-journey`'s touch run navigates by the links throughout, after presses on the film's page too. In
          `phone-width`, that takes in the cases Phase 2 added: Log with the page scrolled, the bar's links, and back to
          top's and the notices' open places, which only a scroll down reaches

    - [ ] **3.1.b Cards and Home:** 2.2.b's specs, read as 3.1.a

    - [ ] **3.1.c Lists and the rest:** 2.2.c's specs, read as 3.1.a

    - [ ] **3.1.d Checks:** run the 19 specs above together in Chromium. List here what each needed, "nothing" included.
      A failure is fixed in the group its spec belongs to

- [ ] **3.2 A scroll folds the bars to one button, and focus is never left on what it hides — R12 to R14, R18, R19, R21,
  R31**

    **Goal:** Wherever focus is as the shell folds or opens, it ends on something the visitor can see.

    - [ ] **3.2.a Write component tests in `frontend/src/components/layout/shell/__tests__/ShellProvider.test.tsx`**
        - Render the shell's parts without the boxes that hide them from `lg` (Implementation Notes).
          `tests/helpers/viewport.ts` learns `min-height`: today it answers `false` to it, so a phone on its side can't
          be tested
        - Folds below 768px wide, and below 1024px wide when under 480px tall; not on a tablet or a wide window
        - Folded, the links, the top bar and the filter bar are `inert`; focus inside any of them is on the folded
          button before they are
        - The button is there only while folded, named "Show navigation", with `aria-expanded="false"` and the page's
          filled icon, or the neutral one; focus resting on it opens nothing
        - A press, by pointer, Enter or Space, opens the shell and focuses the page's own link, or Home's, following
          neither; a scroll that opens it does the same only if the button had focus
        - A window that becomes a tablet's opens the shell and moves the button's focus to a link; one that becomes a
          phone's starts open, a hidden filter bar included
        - Expect tests to FAIL initially

    - [ ] **3.2.b Write the browser checks in `phone-width.spec.ts`**
        - Folding at 360×800 and 844×390, not at 800×1024. The folded button is 12px from the screen's left in both, and
          the top bar is out of the window
        - Opening by a scroll up, the page's top and the button, each bringing the top bar back. After a press on the
          button, focus is on the page's own link, or Home's on a film's page
        - Tab passing over the hidden parts, a script's `focus()` on one leaving focus alone; focus in the filter row
          moving to the button; focus entering the top bar without the page scrolling; no animation with reduced motion
        - A window from 800×1024 to 800×390 with the filter bar away, and a folded one back to 800×1024, both end open
        - Expect these to FAIL initially

    - [ ] **3.2.c Give the shell its state and draw the fold - tests should now PASS**
        - `ShellProvider` runs `useFoldOnScroll` on a phone and gives `folded`, `phone` and `open()`
        - On a phone the filter bar and the top bar follow `folded`; elsewhere the filter bar keeps its own use of the
          hook, reset as the window becomes a phone's
        - Render the button, focus it, then set `inert`, all before the browser paints. Every one of these focus moves
          passes `preventScroll`
        - The pill's left end moves to 12px from the screen's left as it narrows to a circle of its own height, and its
          links fade; the top bar slides out of the window; the filter bar goes with it. All take the filter bar's 240
          ms and curve, and change at once with reduced motion

    - [ ] **3.2.d Checks:** run `phone-width.spec.ts`, and 3.1's specs again now that the shell folds

- [ ] **3.3 Search, the account menu and the filters' lists keep the shell open — R15, R16, R31**

    **Goal:** Nothing a visitor has open is taken away by a scroll, and closing it leaves its button in view.

    - [ ] **3.3.a Write component tests in `ShellProvider.test.tsx`**
        - Each of phone search, the account menu, Genre, Year, Sort, the Language list and the genre picker keeps it
          open. Nothing else marked `aria-expanded` does: not the Advanced filters button, nor anything in the wide
          bar's hidden row, its account button and its search field with suggestions left open included
        - The Language list and genre picker count only while the advanced filters are open
        - One that opens mid-fold opens the shell; once it closes, the shell folds after 15px more
        - All of this still holds for a filter bar that mounts later: Home, Explore, a film, then Explore again without
          a reload. A page left with a list open holds nothing
        - The account menu still holds once its button has been replaced: after phone search opens and closes, and after
          sign-in resolves
        - Keyboard focus in the filter row holds nothing on a phone
        - Expect tests to FAIL initially

    - [ ] **3.3.b Write the browser checks in `phone-width.spec.ts`**
        - Each of the seven keeps the shell open through a scroll; a control one of them returns focus to late, after a
          fold, doesn't take it
        - Suggestions left open in a wide window that then becomes a phone's don't stop a fold
        - Expect these to FAIL initially

    - [ ] **3.3.c Read what is open - tests should now PASS**
        - The filter bar registers its element with the shell as it mounts, and leaves as it unmounts (Implementation
          Notes). The shell observes `aria-expanded` there and across the narrow row, and looks the seven up by name
          each time. `PhoneNavBar` tells the shell when its search is open
        - Back to top calls the shell's `open()` before the page starts to move

    - [ ] **3.3.d Checks:** run `phone-width.spec.ts` and `filter-row.spec.ts`

- [ ] **3.4 A fold closes the advanced filters without applying an edit — R17, R18, R20, R31**

    **Goal:** Scrolling away mid-edit changes no filter, and the shell stays folded afterwards.

    - [ ] **3.4.a Write component tests**
        - The order: edits dropped, focus on the folded button, filters closed, filter bar hidden
        - With a year or rating edit pending, valid or not, a fold leaves the address alone past 500 ms, and the fields
          show their earlier values, not empty ones, when the filters open again
        - The links are `inert` while the open filters reach below the pill's top edge on a phone, and return as the
          filters start to close or the window grows. On a tablet they never are
        - Expect tests to FAIL initially

    - [ ] **3.4.b Write the browser checks in `phone-width.spec.ts`**
        - At the end of a list, a fold with the filters open stays folded and every row in view is drawn. With reduced
          motion the bars, the filters and the films are all in their final places at once
        - An edit in a year field and in a rating field, one valid and one not: past 500 ms the shell is still folded,
          the address is the same and no film request carries a changed filter. The catalogue answers alike whatever the
          filters, so its films would show nothing. Opened again, the filters show the values from before the edit. Each
          field starts with a value already applied and different from the edit, since an empty one can't tell a
          restored field from a cleared one
        - At 375×553 with the filters opened by the address, Shift+Tab from the page's start passes over the links, and
          closing the filters by their button brings them back; at 390×664 the links take focus with the filters open
        - Expect these to FAIL initially

    - [ ] **3.4.c Implement - tests should now PASS**
        - The filter bar's registration gains how to drop the filters' edits and how to close them; the shell calls
          these in R20's order from the hook's `onFold`
        - Whether the links are covered comes from the top bar's height, `filterBarHeight` and the bar's own top edge,
          read again when the filter bar's height or the window changes

    - [ ] **3.4.d Checks:** run `phone-width.spec.ts`, and `filter-drawer.spec.ts` and `filter-row.spec.ts`, since the
      panel's close now has two callers

- [ ] **3.5 Back to top, Log and notices behave around a folded shell — R10, R25, R26, R31**

    **Goal:** Folding leaves nothing hanging where the pill was, and Log's focus always has somewhere to go.

    - [ ] **3.5.a Write component tests**
        - Folded, back to top follows the shell, with the fold's motion and timing
        - A routine notice, a priority one and one beside the film page's menu don't move with a fold
        - Log closing while the shell is folded focuses the folded button. `useLogDialog` asks today whether a button
          has a box, and an `inert` one still has, so "shows" now also means outside `[inert]`
        - Expect tests to FAIL initially

    - [ ] **3.5.b Write the browser checks in `phone-width.spec.ts`**
        - 2.5.b's places again with the shell folded, back to top centered on the folded button's line; a press on back
          to top opens the shell
        - Expect these to FAIL initially

    - [ ] **3.5.c Implement - tests should now PASS**

    - [ ] **3.5.d Checks:** run `phone-width.spec.ts`, `rating-selection.spec.ts` and `tracking-journey.spec.ts`

- [ ] **3.6 ADR-068 records the shell — R32**

    **Goal:** A later reader finds why the shell is built this way without the planning documents.

    - Write "Navigate phones and tablets from a bottom bar that folds" from `adr-template.md`, reading `Proposed`. The
      number is reserved. Cover D1 to D10, D13, D16, D17, D19, D20's covered links, D23 and D24, and what D26 has the
      phone spec cover
    - Status lines: ADR-044 (the narrow row's contents, the drawer and its spec checks, the accent underline in narrow
      windows, Home having no entry), ADR-048 (the drawer's "Log a film") and ADR-056 (the phone menu's links) are each
      superseded in part by ADR-068

- [ ] **3.7 The documents describe the new shell — R32**

    **Goal:** No current document outside the ADRs and the archive still describes the drawer or the phone menu.

    - `strategy-layout-tokens.md`: the phone row and its state, both examples that show it, the pill's two size tokens,
      the layers, the removed estimate
    - `strategy-color-tokens.md`: `bar-surface`, its token counts, and the bars' exceptions to the 48px minimum
    - `strategy-component-styling.md`: when to use `bar-surface`, beside the other surfaces, and its solid form
    - `strategy-testing-methodology.md`, `QUICK-REFERENCE.md` and `TECHNICAL-OVERVIEW.md`: what the phone spec covers,
      where notices belong in `rating-selection.spec.ts`, the token count and the phone menu's links
    - `plan-user-movie-data-features.md`: History's links
    - The comments that describe the old shell: `BackToTopButton`, `CollapsibleSubNav`, `z-index.ts`, `toaster.tsx`
    - Search the current documents for "drawer", "phone menu", "Open menu" and "subnav-advanced", and read each match

- [ ] **3.8 Check the folding shell in a browser — R12 to R21, R24 to R26, R29**

    **Goal:** Every behavior R29 lists has a passing case, and the shell adds no accessibility failure open or folded.

    - Run all of `phone-width.spec.ts` in Chromium, with scans of the shell open and folded and no new baseline entry.
      Compare its cases with R29's list line by line; one that is missing is written before this closes
    - Record here what ran, on which commit, and the result

### **Phase 4:** The shell works on real phones

_Mode:_ `slice` — closes on the bars used in Safari on an iPhone and in Chrome on Android's emulator, by touch, by
keyboard and by screen reader.

_Exit criterion:_ every line of R33's two lists has a recorded result, and anything § 6 says a result changes is
settled.

- [ ] **4.1 A phone can open this branch's build — R33**

    **Goal:** The iPhone and the emulator load the branch with real posters, without holding staging.

    - [ ] **4.1.a Publish this worktree's browsable stack on the host's private network, at its IP address**
        - Use an uncommitted Compose override and a copy of the Caddyfile: the published port, and that address in Caddy
          with a certificate Caddy issues for it (`tls internal`, `default_sni`). The development certificate names only
          host names, so it can't serve here; leave its other use, between Caddy and the backend, as it is. Each device
          accepts Caddy's
        - Every origin that names `localhost` takes the address: `FRONTEND_URL`, `CSRF_TRUSTED_ORIGINS`,
          `CORS_ALLOWED_ORIGINS`, `VITE_BASE_URL` and `VITE_BASE_API_URL`
        - `DJANGO_ALLOWED_HOSTS` replaces the default hosts, so it repeats them (`_development_hosts` in `settings.py`)
          and adds the bare address. Without `localhost` the backend's health check fails and Caddy never starts
        - A host name would be refused: Vite's development server answers IP addresses and `localhost` names unless told
          otherwise

    - [ ] **4.1.b Set up Android's emulator on the development machine, without a screen**
        - Installing Android's tools there needs the Owner's yes first. Use a Google Play image. The agent taps, types
          and scrolls through `adb`, and reads the result from screenshots and recordings
        - Before the rest, try the emulator, Chrome and TalkBack. TalkBack may have to come from the Play Store, which
          takes the Owner's sign-in. If one of them won't work there, use the Owner's laptop, by the Owner's hand

    - [ ] **4.1.c Write R33's two lists out as a table to fill in**
        - Name the two filter fields, and each place that moves focus with `preventScroll`. Search the source for those
          again then. Today they are `FilmPanel`, `PeopleRow` (an arrow that goes out of reach), `AdvancedFiltersPanel`
          (Collapse), `OrderedMovieRow`, `OrderedListPicker`, `MovieListSkipLink`, `useMovieListVisibility` (a row that
          moves), `LegalDocument`, `FilmPageContent` and `HalfStarRatingItem` (a star pressed), and the shell's own

- [ ] **4.2 Check the shell on an iPhone and on Android's emulator — R33**

    **Goal:** What only a phone can show is known before the merge, and the questions § 6 leaves open have answers.

    - [ ] **4.2.a The Owner goes through the iPhone's list,** with VoiceOver and a keyboard too. Record each result here

    - [ ] **4.2.b The agent goes through Android's list on the emulator,** and records TalkBack as the shell folds. If
      4.1.b fell back to the Owner's laptop, the Owner goes through the list there from steps the agent writes, judging
      TalkBack on the spot, and the agent records the results. Record each result here

    - [ ] **4.2.c The Owner judges from the recording whether folding gets in TalkBack's way,** unless 4.2.b settled it
      on the laptop

    - [ ] **4.2.d Settle what the results change**
        - Four can change the work (§ 6): folding in a screen reader's way, a tapped filter field folding the shell,
          Safari matching only a solid top bar, and Safari leaving a control behind a bar. The first reopens D9, so it
          goes to the PRD as an amendment. The others have their remedy in § 6; each lands as a revision of the task it
          corrects

    - [ ] **4.2.e Take the override and the emulator down, and start the stack again as it was**

### **Phase 5:** Verification

- [ ] **5.1 Verify the work** (load `archive-completed.md` § 1; criterion 17 is proven after the merge)

    - ADR-068 is set `Accepted` with its date
    - `list-order.spec.ts`, `card-layout.spec.ts`, `card-touch.spec.ts` and `card-placeholder.spec.ts` run once each in
      WebKit and Firefox, as `strategy-testing-methodology.md` asks before a merge
    - `node scripts/worktree.mjs overlap` runs before the merge on
      `frontend/src/components/movie/collection/VirtualizedMovieGrid.tsx`,
      `frontend/src/components/movie/collection/MovieCollectionLayout.tsx`,
      `frontend/src/components/layout/CollapsibleSubNav.tsx` and `frontend/src/components/layout/BaseLayout.tsx`

- [ ] **5.2 Prove criterion 17 on staging** (after the merge; load `archive-completed.md` § 9)

## Implementation Notes

**Interfaces the tasks share.** The names can change as the code is written; what each side can rely on can't.

- **`useFoldOnScroll({ enabled, isHeld, onScrollDown, onFold })`** returns `{ folded, open }`. `isHeld()` is read in the
  frame that would fold. `onScrollDown` runs in each frame that moves down past 200px once the direction is down, held
  or not, as the filters' close does today, and serves tablets and wide screens; `onFold` runs only as it folds.
  `open()` opens at once and measures the next 15px from where the page is, so calling it while open is how a closing
  list restarts the count (1.1, 3.2 to 3.4)
- **`useShell()`** gives `filterBarHeight` and its setter from 1.2, and `folded`, `phone`, `open()`, the filter bar's
  registration and phone search's from Phase 3. Without a provider it answers as an open shell with no filter bar, so
  components still render alone in tests. The provider sits inside `BaseLayout`'s keyed frame, so moving between the
  sign-in pages and the rest starts it open
- **The filter bar registers with the shell.** The frame outlives the pages inside it, and only the catalog's pages have
  a filter bar, so the shell can't look for one once. As it mounts, the filter bar hands over its element (3.3), and how
  to drop the filters' edits and close them (3.4). As it unmounts, its height returns to zero, the shell stops observing
  it, and whatever it held open no longer counts
- **What holds the shell is named, not found.** It reads R15's seven and nothing else: phone search as `PhoneNavBar`
  reports it, the narrow row's account button, and the filter bar's five inside the registered element. It observes the
  narrow row, which stays, and never a button: phone search takes the account button away and brings back a new one, and
  so does sign-in resolving. Each read finds the buttons there are
- **Back to top reports whether it shows** to a store in `noticePlacement.ts`, and clears it as it hides or unmounts
  (2.5). `Toaster` is the one reader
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
  just short of 200px meets the fold first. It doesn't hold the shell, and its focus is in the menu, outside what a fold
  hides

**Running the checks**

- In each task the browser checks are written before the code they cover, the sub-task that lands the code ends with
  them passing, and the last sub-task runs the wider set. A case that passes before its code is written is shown to fail
  first, by taking out the narrow part it covers and putting it back
- `phone-width.spec.ts` also runs on staging: a case that needs the test catalogue skips it, as its cast row does. Put
  shared steps in `frontend/e2e/phone-shell.ts`
- Run one Playwright run at a time in this checkout, through `arc-offload node scripts/stack-check.mjs e2e <specs>`.
  WebKit and Firefox take `--browser=` straight after `e2e`
- Each new spec case scans what it reaches with `scanPage`
- Comments, test names and documents outside `.arc/` say what the code does: no requirement, decision or task numbers

---

## Success Criteria

### Implemented

- [ ] 1. **One tap to each page.** At 360×800, signed in and signed out, each of the five links is on the screen, at
  least 48px by 48px, and opens its page, or signed out, sign-in and then that page for the personal ones. The page's
  own link has `aria-current="page"`, and none has it on a film's page. (R1 to R4)
- [ ] 2. **The drawer is gone.** No Open menu button at any width, and no `NavDrawer` in the code. From 1024px the wide
  bar's specs pass unchanged. (R3)
- [ ] 3. **Log.** Signed in, one press on the top bar's Log opens the dialog, and closing it returns focus there, with
  the page scrolled too. Signed out there is no Log. (R7, R10)
- [ ] 4. **Folding.** At 360×800, a scroll down past 200px folds the shell to one button wherever focus is; a scroll up
  of 15px, the page's top, back to top and a press on the button each open it. Each thing R15 lists keeps it open. It
  folds at 844×390 and not at 800×1024. (R12 to R16)
- [ ] 5. **Nothing hidden is reachable.** While folded, Tab from the page reaches no control of the pill's links, the
  top bar or the filter bar, and a script's `focus()` on one leaves focus where it was. Focus inside them moves to the
  folded button as they hide. After the button is pressed, focus is on the current page's link, or Home's. At 375×553,
  with the advanced filters open over the pill, its links can't take focus. (R18, R19)
- [ ] 6. **The state holds.** A fold at the end of a list with the advanced filters open stays folded, with every row in
  view drawn. Component tests show a held page's jump and return changing nothing. (R17, R24)
- [ ] 7. **Unapplied edits.** A fold during an edit in a year or a rating field, valid or not, changes neither the
  address nor the results, and the fields show their earlier values when reopened. (R20)
- [ ] 8. **Clear of the bars.** At 390×680 and 800×680, controls reached by Tab and Shift+Tab, one near each end of the
  page included, rest between the open bars with their rings, in Chromium. On Explore they rest below the filter bar as
  well. A control taller than the room is partly in it. Focus entering the top bar leaves the page where it is. (R23)
- [ ] 9. **The page's foot and the first film.** The footer's last line can be scrolled above the pill. With the
  advanced filters open at 390px wide, the first film starts below them. (R22, R24)
- [ ] 10. **Notices and back to top.** At 360×800 a routine notice ends 12px above the open pill, or above the
  back-to-top button while that shows. `rating-selection.spec.ts` finds no better place for a notice beside the pop-up
  with both bars counted. Folded, the back-to-top button is level with the folded button, and with the advanced filters
  open it isn't shown. (R25, R26)
- [ ] 11. **Contrast.** The contrast check passes R6's pairs over black, over white and solid, in all ten palettes and
  modes, and fails if any `bar-surface` value is lowered by 5 points. (R5, R6)
- [ ] 12. **Large text and small screens.** At 320px wide, at 20px and 24px default text, and at 200% zoom of a 1280px
  window, neither bar runs off the screen, and every control on them is at least 24px by 24px and named. (R4, R9)
- [ ] 13. **Fallbacks.** With reduced motion the shell changes with no animation. With reduced transparency, or while
  phone search is open, the bar concerned is solid. (R5, R21)
- [ ] 14. **Accessibility scans.** The browser specs' scans pass, open and folded, with no new baseline entry.
- [ ] 15. **Documents.** ADR-068 is accepted, and the status lines of ADR-044, ADR-048 and ADR-056 name what it
  replaces. A search of the current strategies and reference documents finds no passage still describing the drawer or
  the phone menu. It leaves out the ADRs and the archive, which keep their text. (R32)
- [ ] 16. **The hand check.** R33's list is done on an iPhone and on Android's emulator, each result is recorded, and
  anything § 6 says it changes is settled. (R33)

### Proven live

- [ ] 17. **On staging after the merge,** on a phone: the bar opens each page; the shell folds and comes back on Explore
  with real posters behind it; Log opens and closes; and on a real film's page a short scroll brings "Mark, rate or log"
  clear of the open bar. (R1, R7, R14)
