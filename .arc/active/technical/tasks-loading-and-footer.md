# Task List: Page Loading and the Footer

**PRD:** `prd-loading-and-footer.md`
**Created:** 2026-12-28
**Branch:** `technical/loading-and-footer`
**Base Branch:** `main`
**Status:** In Progress

## Overview

**Purpose:** Make every page open in one step, with nothing jumping or popping in, and give the site a small, finished
footer.

## Scope

### Will Do

- Put the footer on one line, or two short rows below `lg`, with quiet controls and TMDB's logo and notice
- Hold a waiting page at the window's height and at its top, empty for a second, offline included
- Fade a new page in, show a return at once, and draw every TMDB picture through one component
- Ship the three fonts as smaller files that never leave text invisible
- Open a film on the poster and title that were pressed, then bring in everything else together
- Ask for a film's details while a mouse or pen rests on its poster, under a limit of its own
- Show signed-out Home's words without waiting for its film, and settle the top bar once
- Write ADR-081 and ADR-082, three browser specs, and the strategies and references they change

### Won't Do

- Bring a visitor back to their place in Home on the browser's Back
- Keep TMDB's answers on the server, or ask early for people, pages or Home's rows
- Change what Home, Explore or the landing page show, or which films the hero lists
- Prevent the moves the PRD's § 6 lists
- Add an opening animation, an animation library or a different router

---

## Tasks

### **Phase 1:** The footer is one line

_Mode:_ `slice` — closes on the finished footer under today's pages, at every width and in every palette.

_Exit criterion:_ `footer.spec.ts` passes: one line at 1280px and two rows at 390px, within criterion 17's heights, with
nothing cut off from 320px to 1920px or from 12px to 24px text.

- [ ] **1.1 The footer has its new rows, words and quiet controls — R35, R36, R37, R39, R40, R41**

    **Goal:** A visitor finds the same links, controls and TMDB notice in a footer less than half as tall.

    - [x] **1.1.a Bring the responsive finish in, and check these tasks against it**
        - `technical/responsive-finish` is merged in from its branch at `e6cea31d`, ahead of its own merge to `main`.
          The Implementation Notes say how its later changes come in
        - Its five commits since these tasks were written touch 13 files they name. No task is wrong for it, and every
          file and symbol named is still there. 2.3.a gains a helper, and 2.7.b a line on Home's large card, which now
          grows with its text
        - Neither small fix of the PRD's § 6 has merged, so 3.3 and 4.2 say what to do unless they come in first

    - [ ] **1.1.b Write the component tests**
        - `Footer.test.tsx`: the year and the name; "Privacy" and "Terms" to `ROUTES.PRIVACY` and `ROUTES.TERMS`; no
          "All rights reserved"; the notice word for word; the logo as an image that is no link, 12px tall at full
          strength; and Tab through the two links, the palette and the mode in that order
        - `ThemeSelector.test.tsx`: each palette's button shows its short name and is named by the full one, and the
          menu lists the full names
        - `App.test.tsx` finds the footer's links by their new names
        - Expect tests to FAIL initially

    - [ ] **1.1.c Write `frontend/e2e/footer.spec.ts`, local only, and change the specs that name the footer's parts**
        - The rows, which change at `lg`: at 12, 16 and 24px text through `atTextSizes` (`e2e/text-size.ts`), one pixel
          either side of the breakpoint
        - The content's left and right edges against the page's, at 390px, 1280px and 1920px
        - Fit from 320px to 1920px and from 12px to 24px text: nothing leaves the window, overlaps or is cut
        - The height in each of the five palettes, at most 64px at 1280px and 104px at 390px, without the bottom bar's
          room and the debug links, which this development stack draws
        - Every press area 48px each way on touch, with none overlapping, and an axe scan in both color modes
        - The specs that find the footer's parts by name take its new words: `legal-pages.spec.ts`,
          `phone-notices.spec.ts`, `phone-width.spec.ts`, `press-areas.spec.ts` and `text-size.spec.ts`. They expect a
          logo 12px tall that is no link. "Privacy Policy" on sign-up and on signed-out Home keeps its words
        - Expect tests to FAIL initially

    - [ ] **1.1.d Build the footer**
        - `Footer.tsx`: R35's table, in R36's text sizes and `on-muted`. Below `lg` the controls sit on the first row
          and TMDB's part on the second. The order in the page is the order Tab follows: links, then palette, then mode
        - A short name joins `label` on `Theme` (`theme/types.ts`) and in each of `theme/color/definitions.ts`'s five
          palettes
        - `ThemeSelector.tsx` and `ColorModeButton` lose their boxes and keep their focus rings. The debug page draws a
          `ColorModeButton` too, so its look comes from the footer's props, not from the component's default
        - The logo is 12px tall at full strength. The debug links keep a row of their own that wraps, and the landmark
          keeps its name
        - The two boxes the controls draw before they are ready (`ClientOnly`'s `fallback`) take the new sizes, so the
          footer doesn't change height on a first load
        - Run 1.1.c's specs with `page-width.spec.ts`, which measures the footer's edge, and `background.spec.ts`, which
          presses the palette and mode buttons
        - Tests should now PASS

- [ ] **1.2 The footer's decision and rows are written down — R42**

    **Goal:** Someone changing the footer later can see what TMDB asks of it, and why its logo is no link.

    - [ ] **1.2.a Write ADR-082, reading `Proposed`**
        - The one line, what TMDB's rules ask of its logo and notice, and why the logo leads nowhere (D9). ADR-052 still
          covers the two legal links

    - [ ] **1.2.b Bring the documents up to date**
        - `strategy-layout-tokens.md` gives the footer's rows and heights beside its `footer-height` token, which only
          the layout debug page reads
        - `footer.spec.ts` joins the lists of browser specs in `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
          `strategy-testing-methodology.md`

- [ ] **1.3 Check the footer at every width — R35, R36, R40** (`footer.spec.ts`)

    **Goal:** The phase's exit criterion is shown in a browser, on the code as it stands.

    - Run `footer.spec.ts` and record the height at 1280px and 390px in each palette

### **Phase 2:** What every page shares

_Mode:_ `layer` — closes on the held area, the fade, the shared picture and the fonts in place under every page, ready
for the film page, Home and the bar to build on.

_Exit criterion:_ in `page-opening.spec.ts`, the footer stays out of view while each kind of page waits, on a press and
on a return, the bars stay the same elements between pages, and a return with nothing to read again shows without a
fade.

- [ ] **2.1 Every fade and travel takes its time from one file, and less motion stops it — R25, R29, R40**

    **Goal:** One place sets how long anything new takes to appear, and a visitor who asks for less motion sees none of
    it.

    - [ ] **2.1.a Start `frontend/e2e/page-opening.spec.ts`, local only, with its reduced-motion cases**
        - Explore's placeholder cards, with their read held, run no animation
        - The overlay, on a load with `oauth_in_progress` in the session's storage, goes at once when the bar mounts,
          for a screen reader too
        - On Search, after words that find nothing, the next words' "Loading results..." shows at once
        - With motion allowed, the placeholders, the overlay and the results text still move
        - Expect the reduced-motion cases to FAIL initially

    - [ ] **2.1.b Write the times and the rules**
        - A file beside `theme/shell-motion.ts`, such as `theme/page-motion.ts`, holds R25's three rows. Styles and
          `Element.animate` both read them, and the poster's curve is `shellMotion`'s own
        - A `Skeleton` recipe in `theme/recipes/` stops the pulse with reduced motion on
        - `GridHeader`'s results text drops its opacity transition with reduced motion on
        - With reduced motion on, one rule in `index.html`'s styles drops the overlay's `.fade-out` transition and hides
          it from screen readers at once. Neither inline script changes (Implementation Notes)
        - Tests should now PASS

- [ ] **2.2 A waiting page holds its height, and says so after a second — R1, R3, R4, R6, R39, R40, R41**

    **Goal:** On every page without placeholders the footer stays below the window while the page waits, and nothing is
    shown or said for the wait's first second, however many components it passes through.

    - [ ] **2.2.a Write the wait's own tests**
        - With a clock run by hand: nothing for the first second, then the spinner and its words, said once through the
          live region (`LiveAnnouncer`)
        - One loading component giving way to another in the same commit keeps the time, and a spinner already showing
          stays without being announced again
        - Content, an error or a change of the address's path ends the wait, and the next one starts afresh
        - A provider's logo and message show at once
        - Expect tests to FAIL initially

    - [ ] **2.2.b Change the tests that expect a spinner or its words at once**
        - `ProtectedRoute.test.tsx`, `Home.test.tsx`, `BaseLayout.test.tsx`, `App.test.tsx`, `App.page-titles.test.tsx`,
          `MovieDetail.headings.test.tsx` and `PersonDetail.test.tsx`. `BaseLayout.test.tsx`'s Google and GitHub cases
          stay as they are
        - New cases: a wait passed from `BaseLayout`'s fallback to `Home` to `SignedInHome`, and a held area in place of
          the three redirects that draw nothing: `FeaturedRedirect`, a blank search in `SearchResults`, and
          `ProtectedRoute` as it sends a signed-out visitor to sign in
        - Offline, through TanStack Query's `onlineManager`: a film, a person and signed-in Home wait like any other
          page, with no error, and show once it is online. They already wait by state, so these may pass on today's code
          but for the height and the second
        - `PersonDetail.test.tsx` and `back-steps.spec.ts` find the spinner itself, since it loses its status
        - Expect tests to FAIL initially

    - [ ] **2.2.c Build the held area and its clock, and use them wherever a page waits without placeholders**
        - The contract is under "The wait" in the Implementation Notes. `LoadingContent` is its first user and needs
          only one form, so its `mode` goes
        - `MovieDetail` and `PersonPage` wait in it through `DetailPageState`, with the Back link above and a spinner
          without words, for which "Loading film" and "Loading person" are announced. Their errors keep today's `40vh`.
          The film page keeps this until 3.3
        - `BaseLayout`, `Home`, `SignedInHome`, `ProtectedRoute`, `Login` and `App`'s own fallback, and the three
          redirects
        - `index.html`: one rule hides `#preload-overlay` from screen readers unless it is `.visible` or `.fade-out`
        - Tests should now PASS

    - [ ] **2.2.d Add the waiting cases to `page-opening.spec.ts`**
        - At 1280×800 and 390×844, with each answer held: from the new page's first frame until it is ready, the footer
          stays out of view on Home signed out and signed in, a film, a person, and the way from the Watchlist to sign
          in
        - Below the top bar, what has shown stays in its place while the page waits, frame by frame, and as it becomes
          ready in the cases the PRD's § 6 names. The bar's own parts still move until 5.5, which checks them
        - The accessibility tree holds no loading status on an ordinary visit, and with reduced motion on the spinner
          still turns
        - `scanPage` in `e2e/axe.ts` waits for one level-one heading, which these waits don't have. It gains a form for
          a waiting page, which expects none and keeps the landmark, the settled motion and the baseline checks. Each
          wait is scanned through it with its spinner showing
        - Run it with `back-steps.spec.ts`, `page-titles.spec.ts` and `sign-in.spec.ts`

- [ ] **2.3 The grids and History hold their height, and wait while offline — R1, R4, R5, R39, R40**

    **Goal:** A list that hasn't been answered shows its placeholders and never says it is empty, whatever holds the
    answer up.

    - [ ] **2.3.a Write the tests**
        - Offline through TanStack Query's `onlineManager`, for Explore's grid, the Library's, the Watchlist's and
          History: the placeholders stay, no empty message or count of zero shows, and the films come once it is online
        - Online and waiting: today's placeholders (`expectLoadingCards` in `tests/helpers/library.tsx`), headings and
          statuses, with no spinner
        - Files: `VirtualizedMovieGrid.test.tsx`, `LibraryGrid.test.tsx`, `LibraryHistory.test.tsx`,
          `LibraryFilms.test.tsx` and `Watchlist.test.tsx`
        - Expect the offline cases to FAIL initially

    - [ ] **2.3.b Count a first read as waiting by its state**
        - `useInfiniteMovies` and `useLibraryGridRead` give `query.isPending` under the name their callers already read,
          `isLoading`, so the grids, their headings and `useResultsText` follow. `LibraryHistory` reads its own query
        - An empty message shows only after a read that succeeded: `LibraryGrid` already asks that, and
          `VirtualizedMovieGrid` and `LibraryHistory` don't yet
        - A read that is switched off is pending too. The Library's, the Watchlist's and History's are off only while no
          one is signed in, and `ProtectedRoute` keeps those pages from drawing then
        - Each list's wrapper is at least `100svh` tall while it waits. History's five placeholders come to about 460px
        - `SequentialMovieGrid`, on a page only development builds have, reads `useInfiniteMovies` too. It takes that
          change and nothing more
        - Tests should now PASS

    - [ ] **2.3.c Add the lists' cases to `page-opening.spec.ts`**
        - 2.2.d's check of the footer on Explore, Search, the Watchlist, the Library and History. These have their
          heading and their own statuses while they wait, so each takes the ordinary `scanPage`, with its placeholders
          showing
        - With all of a page's reads held, what has shown below the top bar stays in its place. Favorites or Next Up
          (`OrderedMovieListSection`), when it comes before the grid, pushes the placeholders of `LibraryGrid` down as
          today. The PRD's § 6 allows that
        - Explore, offline, asked for a sort it hasn't read: placeholders, then films once it is back online
        - Run it with `browse.spec.ts`, `library.spec.ts` and `card-placeholder.spec.ts`

- [ ] **2.4 A waiting page stands at its top, and a return finds its place once the content is in — R2, R40, R41**

    **Goal:** The footer is out of view on the way back too, and nobody loses their place.

    - [ ] **2.4.a Change the tests**
        - `useScrollPersistence.test.tsx`: a waiting return starts at 0, keeps the saved position untouched, and goes to
          it when the results arrive. One whose results are already there goes straight to it, as today
        - `LibraryScrollReturn.test.tsx`: the same through `useMeasuredLibrary`
        - `MovieDetail.landing.test.tsx` and `PersonDetail.landing.test.tsx`: a waiting page with a landing stands at
          its top, then lands. A visitor who moved the focus meanwhile stays where they are
        - `Home.test.tsx`: Home opens at its top on the browser's Back too, and a press of its own link still isn't a
          visit
        - Expect tests to FAIL initially

    - [ ] **2.4.b Stand every wait at the top**
        - The held area scrolls to the top as its wait starts. Without that, the browser clamps the last page's scroll
          to the new page's end, and the footer shows
        - `useScrollPersistence` gives `initialOffset` 0 while it waits, in place of the end of the placeholders.
          `returnPending()` already keeps the saved position from being overwritten
        - `useDetailLanding` goes to the top while its page is pending with a landing, and not when the data is there
        - `Home.tsx` drops its exception for `NavigationType.Pop`
        - Tests should now PASS

    - [ ] **2.4.c Add the returns to `page-opening.spec.ts`**
        - Back from far down another page to each page of 2.2.d and 2.3.c, with its read held: the footer out of view,
          the page at its top and still below the top bar while it waits, then its place where it keeps one. R2's limit,
          a return far down Explore or Search after the browser has lost the list, is left out
        - Run it with `back-to-results.spec.ts`, `back-steps.spec.ts` and `phone-fold.spec.ts`

- [ ] **2.5 A new page fades in, a return shows at once, and the bars never change — R26, R28, R29, R32, R39, R40**

    **Goal:** Going forward reads as one soft step and going back as none, with every link working from the first frame.

    - [ ] **2.5.a Write the tests**
        - What a page change is: a new path, with Explore's three windows as one page (`catalogWindow`). A filter, a
          sort, a new search on the same page and the replacement that clears a return's state are none
        - What a return is: `NavigationType.Pop`, or state holding `restoreScroll: true` or a landing (`readBackState`).
          The Back links push a new entry, so the navigation's type alone misses them
        - `BaseLayout.test.tsx`'s case that keeps a layout's state between paths stays as it is
        - Expect the new tests to FAIL initially

    - [ ] **2.5.b Add the cases to `page-opening.spec.ts`, read with `document.getAnimations()` frame by frame**
        - Home, a film, Explore and Back: the top bar, the bottom bar and the footer are the same elements, never faded,
          and the bars stay in place, a phone's fold aside
        - A press fades the new page once. A return with nothing to read shows it with no animation, and one that must
          read again fades in what took the held area's place. Placeholders give way with no fade
        - A link pressed during the fade opens its page, and nothing runs with reduced motion on
        - Expect tests to FAIL initially

    - [ ] **2.5.c Build the fade**
        - The contract is under "The fade" in the Implementation Notes. `BaseLayout` holds the page's wrapper, inside
          `main` and around the outlet, which stays the same element from page to page
        - `BaseLayout` remembers the last path itself. Opening or leaving the sign-in pages gives `ShellProvider` a new
          key, which rebuilds everything under it, the wrapper included, and that change of page fades too
        - Content that takes a held area's place fades by itself, so a person's Back link stays as it was
        - Run `page-opening.spec.ts` with `phone-bottom-bar.spec.ts` and `axe-motion.spec.ts`
        - Tests should now PASS

- [ ] **2.6 One component draws a TMDB picture, and the poster card uses it — R30, R31, R39**

    **Goal:** A poster arrives in a box that was already there, and one seen before in this tab is simply there.

    - [ ] **2.6.a Write the component's tests**
        - The box in its color before the picture loads, the picture shown once it has, and one this tab has already
          shown there at once
        - With two sources, the one the browser drew is the one remembered: a `w500` drawn on a dense screen doesn't
          make `w342` count as shown, or the other way round
        - A picture that has downloaded without being shown still fades when it is
        - Its alternative text can be found while it loads
        - A picture that fails leaves what its owner gives it, and tells its owner
        - `MovieCard.test.tsx` keeps its cases for the poster's address, alternative text, `loading` and `draggable`.
          The one that expects the poster to be visible reports it as loaded first, since jsdom loads no picture
        - Expect tests to FAIL initially

    - [ ] **2.6.b Build it, and use it in `MovieCard`**
        - The contract is under "The picture" in the Implementation Notes. The card's box is `layer-02`, the color
          `GridSkeletonLoader` draws, so nothing changes as one takes the other's place
        - The card's zoom on hover sits on the box around the picture and stays there
        - Run `card-layout.spec.ts`, `card-placeholder.spec.ts` and `card-title.spec.ts`
        - Tests should now PASS

- [ ] **2.7 The other twelve places draw their pictures through it — R30, R31, R39**

    **Goal:** No picture from TMDB anywhere on the site leaves a gap or pops in.

    - [ ] **2.7.a Extend each place's tests**
        - Before its picture loads, each shows its box. After a failure, it shows what this table says:

          | Place | Box | After a failure |
          | --- | --- | --- |
          | `FilmDetail`'s poster, `PersonCard`, `PersonHeader` | `layer-02` | What it leaves today |
          | `HeroArtwork` on the film page and in Home's hero | Its dark background | What it leaves today |
          | `HeroArtwork` in `LargeFilmCard` | `layer-01` | What it leaves today |
          | `FilmPoster`, `MovieSuggestionRow`, `HistoryEntryRow`, `HistoryChangesRow`, `RecentlyWatched`, `OrderedListPickerRow`, `EntryForm` | `layer-02` | `PosterPlaceholder` |
          | `ArrangeMovieListDialog` | `layer-02` | The box alone |

        - A case in `page-opening.spec.ts` at `deviceScaleFactor: 2`: after a film opened from its address, which draws
          `w500`, its card's `w342` fades in once and is there at once the next time
        - `MoviePicker.test.tsx`, `MovieSuggestionRow.test.tsx` and `PersonCard.test.tsx` expect a picture to be
          visible. Each reports it as loaded first
        - Expect tests to FAIL initially

    - [ ] **2.7.b Move them over**
        - `ArrangeMovieListDialog` styles its title by the picture before it (`"img + &"`), so that rule takes the new
          element. `EntryForm`'s picture sets a width and no height, so its box needs the poster's 2:3
        - `PersonCard`'s picture is round. The suggestions' rows and `PersonCard` hold their pictures inside a `span` or
          a link, so the box must be an element those allow. `FilmDetail` and `HeroArtwork` keep their `picture` and its
          sources
        - `LargeFilmCard` is as tall as its text needs, so the picture's box stays out of its layout, as `HeroArtwork`
          is today
        - Afterwards a search for `image.tmdb.org` finds no Chakra `Image` outside the component
        - Run `movie-detail.spec.ts`, `still-placement.spec.ts`, `person-page.spec.ts`, `home-watchlist.spec.ts`,
          `list-order.spec.ts`, `search-suggestions.spec.ts` and `page-opening.spec.ts`
        - Tests should now PASS

- [ ] **2.8 Text shows from the first frame, in smaller font files — R7, R8, R40**

    **Goal:** Nobody waits for a font to read a page.

    - [ ] **2.8.a Add the font case to `page-opening.spec.ts`**
        - With every font file held back, Home's headline shows in a stand-in font, and the site's own replaces it when
          released
        - `legal-pages.spec.ts` holds the fonts back by their `.ttf` ending in its two cases for a section's address. It
          takes either format until 2.8.c, so it goes on holding them
        - Expect the new case to FAIL initially

    - [ ] **2.8.b Make the six files**
        - WOFF2, split by `unicode-range` as R7 says, with each font's weight axis kept, beside each font's `OFL.txt`
        - A note beside each font's licence gives the command. The tool runs once from a throwaway environment and joins
          no requirements file

    - [ ] **2.8.c Name them in `App.css` and `index.html`**
        - The three TTF files `App.css` names go in the same step as their addresses, and `legal-pages.spec.ts` then
          holds WOFF2 alone
        - Six `@font-face` rules with `font-display: swap`. Two `preload` links for the upright Latin files, with
          `crossorigin`, without which the browser fetches each twice
        - Build the site and compare `dist/index.html` with the built stylesheet: both name the same two hashed files.
          Vite does rewrite a font's `preload` link to the hashed address
        - Served from that build, each file is requested once. The site's content policy needs no change (R8), and
          neither `stack-check` nor a local build sends one, so the fonts first load under it on staging, after the
          merge
        - Run `page-opening.spec.ts` and `legal-pages.spec.ts`
        - Tests should now PASS

- [ ] **2.9 How pages load is written down — R42**

    **Goal:** The next page someone adds waits, fades and draws its pictures as these do, without reading this code.

    - [ ] **2.9.a Write ADR-081, reading `Proposed`, for all the PRD assigns to it (D1, D3 to D8 and D10)**
        - It is whole here, since those decisions are settled. A later phase that finds one wrong stops and amends the
          PRD
        - ADR-060's Status names it for the loading frame and the hero's sources on a phone, and ADR-064's for the read
          limit and for when faces are looked for

    - [ ] **2.9.b Bring the documents up to date**
        - `strategy-component-styling.md`: how a page waits, how what is late comes in, and the one component for TMDB's
          pictures
        - `page-opening.spec.ts` joins the lists of browser specs, as 1.2.b's did

### **Phase 3:** A film opens on what was pressed

_Mode:_ `slice` — closes on a film opening from any link, or none, with what the link knew there at once.

_Exit criterion:_ in `page-opening.spec.ts`, a film pressed on a poster card shows its poster and title at once and
neither moves as the rest comes, in Chromium, Firefox and WebKit, and criterion 19's times hold.

- [ ] **3.1 The film page's code comes with the app — R20, R41**

    **Goal:** The first film of a visit opens as fast as the next.

    - [ ] **3.1.a Change the tests**
        - `page-titles.spec.ts`: its first test holds back a page that still loads its own code, such as a person's, and
          its film case holds only the details
        - The film case also checks that a press asks for none of the page's code
        - Expect that case to FAIL initially

    - [ ] **3.1.b Import `MovieDetail` directly in `App.tsx`**
        - Build the site: the film page has no file of its own left, and the code Home loads grows by about 17 KB
          compressed, as the PRD measured
        - Tests should now PASS

- [ ] **3.2 Every link to a film notes what it knows — R14, R39**

    **Goal:** Whatever a visitor presses to reach a film, the page can start from what they were looking at.

    - [ ] **3.2.a Write the tests**
        - Each link in R14's table, by pointer and by Enter, and what its note holds: `MovieCard`, `LargeFilmCard`,
          `ReleaseCalendar`, a film in `Biography`, `SearchField`'s suggestions, `HistoryEntryRow`, `HistoryChangesRow`,
          `RecentlyWatched` and `HeroCredit`
        - A link that knows its film has no still says so, and one that doesn't know says nothing
        - No note from a press that opens a new tab or window, or from the Back link. A second press replaces the first
        - A biography's link still records its step for Back
        - A card whose still changes draws again
        - Expect tests to FAIL initially

    - [ ] **3.2.b Make the note and give every link one**
        - The contract is under "The note" in the Implementation Notes. `useBackStepLink` already tells a press that
          stays in the tab from one that doesn't, so both share that test
        - `SearchField.choose` navigates by itself, so it makes the note there. `FilmTitle` in `Biography.tsx` is given
          an ID and a title today, and `biographyLinks` has the whole film
        - `MovieCard`'s comparison gains `backdrop_path`
        - Tests should now PASS

- [ ] **3.3 The film page opens on the note, and everything else comes in one fade — R15, R16, R18, R39, R40, R41**

    **Goal:** The page a visitor sees first is already the page they asked for, and it changes once.

    - [ ] **3.3.a Write the component tests**
        - With the details held: the Back link, the poster and the title, the title in the tab, room for the still, and
          no controls, text or log. After a second, "Loading film" in the text's place, said once
        - Details already in the browser: the page whole from the start
        - A film known to have no still opens in that layout. From an address there is no title, and the tab says "Film"
        - A failed read shows today's error page, and "Try again" goes back to the note's page and then the film. A film
          TMDB doesn't have shows "Film not found"
        - The Back link keeps its focus as the details come (`MovieDetail.loading.test.tsx`), and a failed refresh
          leaves the film on screen
        - `MovieDetail.headings.test.tsx`: a heading while it loads when there is a note, and none from an address
        - Expect tests to FAIL initially

    - [ ] **3.3.b Add the film's cases to `page-opening.spec.ts`**
        - From a poster card at both sizes, details held then released: the title and poster there from the first frame,
          the same elements and in the same place after, and one fade for everything else. The film has a still and the
          card matches its details
        - The still held back until after the text fades in by itself. The page, the bars and the footer don't move
        - Links of each kind in R14's table, and an address, with a scan by axe once the film is ready
        - A film's heading no longer means its page is ready. One shared step in `e2e/` waits for something only the
          details bring, such as the film's controls. Every spec that opens a film from a link and then scans, measures
          or reloads uses it: `movie-detail.spec.ts` and `back-to-results.spec.ts` do so today, and a search for the
          others comes first. Component tests that go on from the heading wait the same way
        - `page-titles.spec.ts`'s film case reads its title from the note
        - Sixty milliseconds after the title shows, a tap at the place a link has then: once on the page, once on the
          bottom bar sliding back in. Each opens its page
        - Expect tests to FAIL initially

    - [ ] **3.3.c Draw the film page from what is known so far**
        - `FilmDetail` takes a film that may be only the note, or nothing but its ID. The Back link, the poster's box
          and the title are the same elements before and after, so `MovieDetail` draws one page for both and keys it by
          the address's ID
        - The still downloads unseen with the sources it will have, and shows once `backdrop_aim` is known. One that has
          loaded by then comes in with the text and has no fade of its own
        - The page opens itself, without 2.5's wrapper (see "The fade"), and holds R1's height until the details are in
        - `FilmPanel`, `FilmLog`, the credits, the facts and the people need the details, so none is drawn before
        - The page reads the note as it opens, even with the details already in hand, since the note knows which poster
          the card showed. It goes once the details are in, and stays through a failed read
        - If the fix for a failed refresh hasn't merged, an error page still shows only where today's does
        - Run `movie-detail.spec.ts`, `back-steps.spec.ts`, `page-titles.spec.ts` and each spec 3.3.b changed
        - Tests should now PASS

- [ ] **3.4 The details win over the note — R16, R17, R39**

    **Goal:** A stored card that is out of date corrects itself without a flash or a blank.

    - [ ] **3.4.a Write the tests**
        - Details with another title, poster or still than the note's: the title changes with them, and each picture
          only once the new one has loaded
        - The same for a poster when the details are already in the browser as the page opens, with the new one held and
          then failing: the card's poster is there from the first frame and stays
        - A film whose card had no still gains the band, and one opened with room for a still that has none settles into
          that layout
        - A note's still that fails keeps its room until the details are in, and then the band goes, as ADR-060 says
        - A film opened by the hero's short title takes its full one
        - Expect tests to FAIL initially

    - [ ] **3.4.b Build it**
        - The shared picture, given a new address, keeps the last one until the new one has loaded. The film page is its
          only user that needs that
        - A page that opens with the details in hand has no last one, so it starts from the note's `w342` if this tab
          has shown it
        - Tests should now PASS

- [ ] **3.5 A film's larger poster lies over the card's — R19, R39**

    **Goal:** On a dense screen the pressed poster never goes blank while its larger copy loads.

    - [ ] **3.5.a Write the tests**
        - From 2× density, opened from a card or the release calendar: its `w342` shows at once and the `w500` fades in
          on it. A `w500` that fails leaves the `w342`, or the placeholder where there was none
        - Opened from a `w92` row in a tab that hasn't shown the film's `w342`, the plain box stays until the film
          page's own poster loads. A `w342` the tab has shown is there at once
        - Below 2×, `w342` alone is requested. `FilmDetail.images.test.tsx` holds today's cases
        - Expect tests to FAIL initially

    - [ ] **3.5.b Give the shared picture a smaller copy to lie on**
        - Only when this tab has shown that copy, by its own address, so nothing is downloaded for it
        - A case in `page-opening.spec.ts` at `deviceScaleFactor: 2` shows the poster in every frame
        - Tests should now PASS

- [ ] **3.6 The pressed poster travels to its place — R27, R29, R40**

    **Goal:** The eye can follow the poster from the card to the page.

    - [ ] **3.6.a Add the cases to `page-opening.spec.ts`**
        - From a poster card by mouse, touch and Enter: the page's own poster starts at the card's place and size and
          ends at its own, unfaded, while the rest fades. Details released during the travel don't restart or stop it
        - From each other kind of link, from a card whose poster hasn't loaded, on a return and with reduced motion:
          nothing travels
        - It passes under the bars, and at 390×844, with the bars folded, moves as they slide back in
        - Expect tests to FAIL initially

    - [ ] **3.6.b Move the page's poster with `Element.animate`**
        - `MovieCard` keeps its poster's place at the press, with the note, if the picture has loaded. The film page
          takes it once. The place is the poster's box, not its picture, which a pointer on the card enlarges
        - Measure the end place with `window.scrollY` added: the poster's effect runs before the page has gone to its
          top
        - Development runs each effect twice, and `stack-check`'s specs run on that build, so taking the place must
          survive a second run
        - Tests should now PASS

- [ ] **3.7 Check a film opens on what was pressed — R15, R20, R26, R27** (`page-opening.spec.ts` in three browsers,
  criterion 19's times)

    **Goal:** The phase's exit criterion is shown on the code as it stands.

    - Run `page-opening.spec.ts` in Chromium, then with `--browser=webkit`, then with `--browser=firefox`, one at a time
    - Run its two tap cases with `--repeat-each=20` in each browser, for criterion 11
    - Measure criterion 19 on a production build with staging's data, as the Implementation Notes say, and record the
      medians

### **Phase 4:** A resting pointer asks for a film early

_Mode:_ `slice` — closes on a film's text there almost with the press, at no cost to any press.

_Exit criterion:_ `film-early.spec.ts` passes, and criterion 20's time holds.

- [ ] **4.1 The server counts early requests apart — R22, R38**

    **Goal:** However many films a pointer rests on, a visitor's 60 presses a minute are untouched.

    - [ ] **4.1.a Write the tests in `test_catalog_limits.py`**
        - By account and by address: the 31st early request in a minute is refused with no request to TMDB, and an
          ordinary read is still answered. Thirty early requests leave all 60 ordinary ones, and 60 ordinary ones leave
          all 30 early ones
        - An early answer is the ordinary one in every other way
        - Expect tests to FAIL initially

    - [ ] **4.1.b Add `early` to `get_movie_detail`**
        - A query parameter, false by default, that picks a second `MovieReadThrottle` with its own counter's name and
          `limit=30`
        - Its description in the API's schema says what it is for
        - Tests should now PASS

    - [ ] **4.1.c Generate the schema and the frontend's types again**
        - `npm run generate-types` in `frontend/`, which writes `openapi.json` and `src/types/api.ts`

- [ ] **4.2 A marked request fails in silence — R23, R39**

    **Goal:** Nothing a visitor didn't ask for can interrupt them, sign them out or reload their page.

    - [ ] **4.2.a Write the tests**
        - In `apiClient.test.ts` and its neighbors, for a marked request: a 503 shows no notice; an expired password
          sign-in means it isn't sent, and a 401 renews nothing and leads nowhere; a 412 rejects without a reload
        - It still carries `X-Shown-User`, and the same requests unmarked behave as today
        - `httpService.test.ts`: `get` passes its parameters and options on
        - Expect tests to FAIL initially

    - [ ] **4.2.b Add the mark**
        - One field on `AxiosRequestConfig` in `apiClient.ts`, read by both interceptors. `HttpService.get` takes
          `ReadOptions`, which gains the field, and parameters
        - An unmarked 412 leaves its promise unanswered on purpose. A marked one must reject, or the early request would
          never end and no other could start
        - If the fix for asking a failing server again has merged, the mark sits beside it. Neither depends on the other
        - Tests should now PASS

- [ ] **4.3 A press takes an early request over — R21, R24, R39**

    **Goal:** A visitor who presses during an early request gets their film, however that request ends.

    - [ ] **4.3.a Write the tests**
        - A success, a 429 and a 503, each before, during and after the press: the film opens every time. One in hand is
          used, one on its way is waited for, and one that failed first is asked for again by the page
        - One that fails while the page waits runs again at once, unmarked, with the usual notices and all of the usual
          retries. With no page waiting it isn't tried again
        - A page that mounts, leaves and mounts again while the early request is on its way, as React's development
          build does to every page, sends no second request before the first is answered. If that one fails, the
          unmarked one follows its failure
        - A change of user clears it, before and during a press
        - It isn't sent for a film the browser holds, while another is on its way, while a password sign-in needs
          renewing, while the browser is offline, or when `isSignInShown` says no
        - The offline case goes on to a press, then back online, then a 429 and a 503: the page makes one request and
          three, as usual. That nothing is sent while offline proves nothing by itself, since the query library would
          hold it
        - Expect tests to FAIL initially

    - [ ] **4.3.b Write the early request, its key and rules beside `movieDetailQuery`**
        - The contract is under "The early request" in the Implementation Notes
        - It runs under `movieDetailQuery`'s own key. At each attempt it looks for a page watching that query: with one,
          it reads unmarked and as an ordinary request. Sharing the key alone fails, since the page is given the failure
        - The early attempt never reads the `signal` the query offers. Once a request has been sent, the query library
          cancels it when its last watcher leaves if the signal was read, and lets it run on otherwise. A change of user
          drops its answer either way. The attempt handed to a page reads it, as `movieDetailQuery` does
        - Offline is read from TanStack Query's `onlineManager`. A request made then would wait for the connection, and
          by that time a page's own first failure would be taken for the early one's and tried once too often
        - Its retry rule refuses while no page waits, then allows one retry at once as the hand-over, then follows the
          usual rule in `queryClient.ts` with that first one not counted
        - Tests should now PASS

- [ ] **4.4 A poster asks once a mouse or pen has rested on it — R21, R39, R40, R42**

    **Goal:** Resting asks once, and passing over, touching or scrolling asks for nothing.

    - [ ] **4.4.a Write the tests**
        - `MovieCardTitle.test.tsx`: 80 ms after a real move, once for each rest; none on touch, on keyboard focus or
          under a pointer lying still as the page scrolls
        - A pointer that has come to rest on another poster while a request is on its way asks for that one when it ends
        - `frontend/e2e/film-early.spec.ts`, local only: R40's five cases, with the refused one changing nothing on
          screen. The press during a request checks the order the server sees: one marked request, its failure, then the
          unmarked one
        - Expect tests to FAIL initially

    - [ ] **4.4.b Ask from `MovieCardTitle`**
        - `pointerMoved` in `pointerRest.ts` already tells a move from a page that slid under the pointer. The title's
          own wait is shared between cards and can be zero, so this needs a timer of its own, stopped by leaving, a
          scroll or a press
        - `film-early.spec.ts` joins the lists of browser specs, as 1.2.b's did
        - Run `card-title.spec.ts` and `tooltip.spec.ts`
        - Tests should now PASS

- [ ] **4.5 Check a rested poster opens almost with the press — R21, R40** (`film-early.spec.ts`, criterion 20's times)

    **Goal:** The phase's exit criterion is shown on the code as it stands.

    - Run `film-early.spec.ts`, then measure criterion 20 as 3.7 did, and record the median and that each film's early
      request was sent and brought its text

### **Phase 5:** Home and the bar settle once

_Mode:_ `slice` — closes on a first load of Home, signed in and signed out, on which nothing moves once shown.

_Exit criterion:_ in `page-opening.spec.ts`, Home's words show with its film held back and no part of the top bar moves
once shown, and criterion 18's layout shift holds.

- [ ] **5.1 Home's film is asked for as the app starts — R9, R39**

    **Goal:** The hero's film is on its way before anyone knows who is visiting.

    - [ ] **5.1.a Write the tests**
        - At `/` with no sign-in marker: one request for the featured film, sent before the sign-in check answers, and
          none from `HomeHero` afterwards if it succeeded or is still on its way, one that mounts twice meanwhile
          included. If it failed, `HomeHero` asks again as it opens, which is how the hero recovers. With a marker, or
          at another address: none
        - Expect tests to FAIL initially

    - [ ] **5.1.b Ask for it at the app's start**
        - `prefetchQuery` where the app starts, on the client the app uses, with `featuredFilmQuery()`'s options and
          key, which `HomeHero` reads when its address names no film. Its read is its own, since `featuredFilmQuery`'s
          takes the query's `signal` and this one mustn't (4.3 says why)
        - Home's own code is already requested on the first render, before the sign-in is known
        - Tests should now PASS

- [ ] **5.2 The hero's words wait for nothing, and its still brings its credit — R10, R11, R39, R40**

    **Goal:** A signed-out visitor can read and press before the picture comes, and nothing moves when it does.

    - [ ] **5.2.a Write the tests**
        - `FilmHero.test.tsx`: with the film held, the headline, text and buttons; with the still held, no credit to see
          or reach; then both together. A still that fails leaves the hero as today
        - `HomeHero.test.tsx` finds the credit, its link or its directors straight after the film's answer in four
          cases, and jsdom never loads a picture. Each of the four reports the still as loaded first, and checks what it
          checks today
        - The credit's room is 7rem on a phone and 8rem on a tablet
        - `page-opening.spec.ts`: signed out at both sizes, with the film held, then with Home's code answered last and
          with the sign-in answered last. The headline and buttons never move
        - The words already wait for no film. Expect the credit's cases to FAIL initially

    - [ ] **5.2.b Fade the credit with the loaded still**
        - The shared picture tells `FilmHero` when the still shows, through `HeroArtwork`. Both take R25's 400 ms, and
          neither fades when this tab has shown the still already
        - Tests should now PASS

- [ ] **5.3 A phone gets the hero's lighter still — R12, R39**

    **Goal:** A phone downloads one still of a few hundred kilobytes at most, at any density.

    - [ ] **5.3.a Write the tests**
        - `HeroArtwork.test.tsx`: Home's image offers `w1280` and the original by width, with the `sizes` below, and its
          source for tall windows starts at 48rem. The large card and the film page keep today's rules
        - `page-opening.spec.ts`, in Chromium and in WebKit, counts the stills requested: `w1280` alone at 390px and
          `deviceScaleFactor: 3`, and again at 6, and the original alone at 820px and `deviceScaleFactor: 2`
        - Expect tests to FAIL initially

    - [ ] **5.3.b Let Home's image choose by width as well as density**
        - Its `sizes` is `(min-width: 48rem) 1280px, 64px`, and its `srcSet` names `w1280` as `1280w` and the original
          as `2560w`. From 48rem those come to 1× and 2×, which is today's rule. Below it `w1280` comes to 20×, enough
          for any phone, zoomed in too
        - The original's source for tall windows (`HOME_CROPPED_MEDIA`) starts at 48rem, or a phone at least 987px tall
          would take it
        - No source is added for phones. WebKit starts an image's own download as React makes it, before it has its
          sources, so an image that names one file under a source that names another downloads both
        - Tests should now PASS

- [ ] **5.4 Signed-in Home arrives whole — R13, R39, R40**

    **Goal:** What signed-in Home first shows is settled, on a first visit and after a mark.

    - [ ] **5.4.a Write the tests**
        - `Home.test.tsx`: either list held keeps the held area, then the page comes at once with its rows' placeholders
        - `page-opening.spec.ts`: back on Home after marking a film, it waits and fades in; with neither list being
          read, it shows at once with no held area drawn for a frame
        - Expect any case 2.2 and 2.5 don't already carry to FAIL initially

    - [ ] **5.4.b Close what is left in `SignedInHome.tsx`**
        - It chooses its set while drawing, so a return with nothing to read should need nothing. If every case passes
          on the code of Phase 2, record that and change nothing

- [ ] **5.5 The top bar shows its parts once, in their places — R33, R34, R39, R40, R41**

    **Goal:** Nobody reaches for search or Log and finds it has moved.

    - [ ] **5.5.a Measure on staging how long search will be missing**
        - Signed in, with the browser specs' staging account, on a wide window: from the bar's first frame to the
          sign-in known with its name. It only reads the site, so it needs no hold on staging
        - Record it here. R33 holds whatever it shows, since a second is the most search can be missing

    - [ ] **5.5.b Write the tests**
        - `WideNavBar.test.tsx`, `NavBar.test.tsx` and `PhoneNavBar.test.tsx` draw the bar without `ShellProvider`,
          which holds the wait. The cases below draw it inside one. Without one the bar counts as settled, so the tests
          that draw it alone keep what they expect
        - With the sign-in held: the site's name, and Explore in the wide bar (the phone's top bar has no page links),
          and no search, Log or account for the keyboard or a screen reader. Then all of them at once, with the name
          when signed in
        - With a stored sign-in and its answer held: the wide bar's links to the Watchlist, the Library and History are
          there from the start, and the rest wait for the name
        - After a second: what today's bar shows while it waits. "Search again" before that puts the visitor in the
          search inside the press (`ShellProvider.test.tsx`)
        - That file's phone search case presses search as soon as the bar is drawn. It waits for "Sign in" first
        - Signing in or out later changes the parts at once, with no new wait
        - `BottomBar.test.tsx` renders the account control beside the bottom bar. The bar itself shows the same five
          pages in every state, so a case there changes only if that control does
        - `page-opening.spec.ts`: each part's place frame by frame, signed in and out, wide and narrow
        - Expect tests to FAIL initially

    - [ ] **5.5.c Build the bar's wait**
        - The contract is under "The bar's wait" in the Implementation Notes. `status` reads "authenticated" from a
          stored token before the visitor's name is in, so it can't stand for a known sign-in. The wide bar's links to
          the Watchlist, the Library and History go on following it, as today: they stand to the right of Explore and
          move nothing
        - The phone's bar keeps the room for search and the account. `openSearch` grows its field from the search
          button's place, which must be there to measure when "Search again" ends the wait
        - Run `phone-top-bar.spec.ts`, `phone-width.spec.ts`, `search-suggestions.spec.ts` and `sign-in.spec.ts`
        - Tests should now PASS

- [ ] **5.6 Check nothing moves on a first load or a return — R1, R2, R11, R13, R15, R33** (`page-opening.spec.ts`,
  criterion 18's layout shift)

    **Goal:** The phase's exit criterion is shown on the finished pages.

    - Run `page-opening.spec.ts` in Chromium, then once each in WebKit and Firefox, since Phases 4 and 5 added to it and
      to the pages it opens
    - Measure criterion 18 on a production build with staging's data: every case it names, at both sizes, and record
      each
    - Measure criteria 19 and 20 again if a file they rest on has changed since 3.7 and 4.5

### **Phase 6:** Verification

- [ ] **6.1 Verify the work** (load `archive-completed.md` § 1; criterion 21 is proven after the merge)

- [ ] **6.2 Prove criterion 21 on staging** (after the merge; load `archive-completed.md` § 9)

## Implementation Notes

**What these tasks were written against.** The code of `technical/responsive-finish` at `7fceb551`, checked again at
`e6cea31d` (1.1.a). It holds `main` as of 2026-12-26. `main` has since gained #405, which changes `index.html`'s color
script, its hash in `Caddyfile.prod` and what the site saves of its background. No task here builds on those. File names
are given short where only one file has the name.

**What waits for what.** The build starts on the responsive finish's branch, before that merges. Its fixes come in by
merging it again at each phase's start, and before a task touches a file it has just changed. The pull request waits
until the finish is in `main`, and `main` is merged in then. Phases run in order. Within Phase 2, 2.2 to 2.5 build on
each other in order, 2.7 needs 2.6, and 2.8 needs nothing but 2.1's spec. 4.1 and 4.2 need nothing from Phase 3, but 4.3
to 4.5 are proven on the page 3.3 builds. Explore's filters are built at the same time, and this work goes first in the
files both change. They rely on two things staying so: `useInfiniteMovies` keeps the name `isLoading` for a first read
still waiting, with an empty message only after a read that succeeded (2.3), and `useScrollPersistence` still saves
`window.scrollY` in `handleScroll` (2.4). The wording of sign-up, sign-in and password reset changes in `Login.tsx` and
`Register.tsx` once the finish has merged, so 2.2 reads `Login` again first. Before touching a file another branch also
changes, run `node scripts/worktree.mjs overlap`.

**Interfaces the tasks share.** The names can change as the code is written; what each side can rely on can't.

- **The wait** (2.2; used by 2.3 to 2.5, 3.3 and 5.4) is one held area and one clock in the app's memory. The area is at
  least `100svh` tall, stands at the top as its wait starts, and can keep something above it, such as a Back link. It
  joins the clock when it mounts and leaves when it goes. The clock ends when a finished commit leaves no area joined,
  not the moment one leaves, since one area gives way to another within a commit. A new path starts it afresh. After a
  second it says so to the area showing then, whose words are announced once for the whole wait. The film page joins the
  clock without drawing the area, since it has more to keep on screen (3.3). Lists with placeholders take the height and
  the top, and don't join the clock
- **The fade** (2.5; used by 3.3, 3.6 and 5.4) runs through `Element.animate` with 2.1's times, so nothing stays on the
  element afterwards, and doesn't run with reduced motion on. On a page change that isn't a return it plays on the
  page's wrapper, unless the page says it opens itself. The film page does, since a poster that travels can't sit inside
  something that fades: it fades each of its parts but that poster. A child's layout effects run before the wrapper's,
  so the page can say so in time
- **The picture** (2.6; used by 2.7, 3.4, 3.5 and 5.2) draws its own box around the image, with the size and corners the
  image has today, and takes its sources, its box's color and what to leave on a failure. It tells its owner when it
  shows and when it fails. It remembers in memory each address drawn in this tab. With one source, that is the address
  it was given. With several, it is the one the browser picked (`currentSrc`), since a dense screen can draw another. A
  picture with several that is added again knows its pick a microtask later in Chromium, Firefox and WebKit, before the
  first frame is drawn, though in Firefox not at once. That doesn't hold for one that loads lazily, but each of those
  has one source. An empty pick counts as not shown. In jsdom it is always empty, so component tests with several
  sources set it themselves. A picture that has only downloaded unseen isn't remembered until it shows. While it loads
  it is hidden by its opacity alone, so its alternative text stays there for screen readers and tests
- **The note** (3.2; used by 3.3 to 3.6) holds the last film pressed: its ID and title, and its poster and still, where
  `null` says the film has none and a missing one says the link doesn't know. A poster card adds where its poster stood
  (3.6). It is read by the film's ID as the page opens, whether or not the details are in hand, and goes when they are
  in
- **The mark** (4.2; used by 4.3) is one field on a request's config that means nobody is waiting for it. Any check
  `apiClient` gains later reads it too
- **The early request** (4.3; used by 4.4) is told when a pointer has rested on a film's poster and when it has left. It
  decides whether to ask, keeps one request on its way at most, and when that ends asks for the poster the pointer is on
  by then, if it is another
- **The bar's wait** (5.5) belongs to `ShellProvider`, since both bars are drawn at once with one hidden. It ends for
  good when the sign-in is known (the session read has answered or failed, with the visitor's name if signed in), after
  a second, or on "Search again". It never comes back while the provider lives, and a provider made when the sign-in is
  already known, as after the sign-in pages, has none. Without a provider, `useShell`'s own values say the wait is over

**`index.html` has two inline scripts, named by their hashes in `Caddyfile.prod`.** 2.1, 2.2 and 2.8 change its styles
and links only.

**What the specs run on.** `stack-check` serves Vite's development build, where React mounts each component twice and
code comes as separate modules. A query watched by one page alone loses its watcher for a moment there, which cancels a
request whose `signal` was read (4.3, 5.1). Component tests mount once unless a test asks for `StrictMode`. A case about
built files (criterion 4) and every measured time or shift (criteria 18 to 20) needs the production build.

**Measuring.** The scripts stay with this work's own files and aren't committed; its session notes say where. Build with
`npm run build`, and serve `dist/` from this machine with its API and sign-in requests passed on to staging. Two things
to know:

- Until this work is on staging, its server ignores `early`, so early requests there count with presses. Keep a run
  under 60 film pages a minute
- Each film timed is one its tab hasn't read. Signed-in cases use the browser specs' staging account

**Staging.** Criterion 21 reads staging's request log by a command on its server, after the merge. That needs a hold on
staging, declared before it starts.

**One Playwright run at a time in this checkout.** The three browsers in 3.7 and 5.6 run one after the other: two at
once write to the same results folder and both fail.

**Tests these tasks don't name.** Pictures, credits and the bar's parts will show later than they do now, so a test that
looks at once can fail without being named here. It waits for what it needs, or reports the picture as loaded. What it
checks is never loosened or dropped.

**Fades and scans.** A scan of a finished page can run between a film's title and its text, since `scanWhenSettled`
waits only for motion that ends. So a case that opens a film from a link waits for 3.3's "film is ready" step first. A
page that is scanned while it waits takes 2.2's form of `scanPage` if it has no heading yet, such as a person, Home or
a film opened from an address. The lists, and a film opened from a note, have theirs and take the ordinary one.

## Success Criteria

Times are medians of at least four films or loads. "At both sizes" is 1280×800 and 390×844. What "nothing moves" covers
is in § 6.

### Implemented

- [ ] 1. **The footer stays away.** At both sizes, with each answer held back, the footer is out of view from the new
   page's first frame until that page is ready, on Home signed out and signed in, a film, a person, Explore, Search, the
   Watchlist, the Library and History. The same holds for a signed-out visitor sent from the Watchlist to sign in, and
   on Back to each of those pages from far down another, but for R2's limit. (R1, R2, R4, R13)
- [ ] 2. **A wait is quiet, then said.** On each page in R4 that has a spinner, none shows in the first second of its
   wait, and after it the spinner shows and the site's live region says once what is loading, however many loading
   components the wait passes through. On an ordinary visit a screen reader can't find the overlay's status. The way
   back from Google or GitHub still shows its logo at once. (R3, R6)
- [ ] 3. **Offline waits.** With the browser offline before the first read, History, Explore, the Watchlist and the
   Library keep their placeholders and say nothing is empty, and fill in once it is back online. (R5)
- [ ] 4. **Text is never invisible.** The built page preloads two WOFF2 files under the addresses its stylesheet uses,
   each is requested once, and with both held back the text shows in a stand-in font. (R7, R8)
- [ ] 5. **Home starts together.** On a first load of `/` with no sign-in marker, Home's film and Home's code are
   requested before the sign-in check answers. With the film held back, the headline and buttons show once that check
   has answered and Home's code is in, tried with each of the two last. At 390px and 3× density the hero loads `w1280`
   alone. (R9, R10, R12)
- [ ] 6. **A film opens on what was pressed.** From each kind of link in R14's table, with the details held back, the
   title shows at once on the page and in the tab. From a poster card or the calendar whose poster has loaded, so does
   the poster, and from the rest R19 says what stands in its place. When the details come, everything else fades in
   together, and neither the poster nor the title moves in the case § 6 names, the poster's own way there aside (R27).
   (R14, R15, R19)
- [ ] 7. **The details win, and a failure is plain.** A title, poster or still that differs from the note's is replaced
   once the details are in. A film with no still settles into that layout. A failed first read shows today's error page,
   and "Try again" opens the film. One that finds no such film shows "Film not found". (R16 to R18)
- [ ] 8. **Asking early never costs a press.** With an account's 30 early requests spent, a pressed film opens. A press
   during an early request that then fails opens its film. No early request shows a notice, renews a sign-in, leaves the
   page or reloads it. A pointer left on a poster asks once, and one passing over asks for nothing. (R21 to R24)
- [ ] 9. **Nothing moves between pages.** Through Home, a film, Explore and Back, the top bar, the bottom bar and the
   footer stay the same elements, unfaded, and the bars stay in the same place, a phone's fold aside. A return to a page
   with nothing to read again shows it with no animation, at the place R2 gives it. Signed-in Home, returned to after a
   film is marked, waits and then fades in. (R2, R13, R28, R32)
- [ ] 10. **The bar settles once.** On a first load, signed in and signed out, no part of the top bar moves once shown
    when the sign-in is known within a second. With the sign-in held back, search shows after a second. "Search again"
    before that puts the visitor in the search at once. (R33)
- [ ] 11. **A press is never lost.** A link tapped 60 ms after a film's title shows, at a phone's size, opens its page
    20 times in 20 on the page and 20 in 20 on a bottom bar still sliding in, in Chromium, Firefox and WebKit. (R26,
    R27)
- [ ] 12. **Less motion means none.** With reduced motion on, no page, poster or picture is animated, no placeholder
    pulses, and a spinner still turns. (R29)
- [ ] 13. **No picture pops.** Every place in R31 shows its box until its picture has loaded, then the picture fades in.
    One already shown in the tab appears at once. One that fails leaves what R30 says, and a film's larger poster that
    fails leaves the smaller one if it was there. (R19, R30, R31)
- [ ] 14. **Accessibility scans.** The browser specs' scans pass on the new states, with no new baseline entry.
- [ ] 15. **The footer says what it must.** It holds the year and the site's name, Privacy, Terms, TMDB's logo and its
    notice word for word, and the two controls. Tab reaches them in the order they stand. The palette button shows its
    short name and is named by the full one. (R35 to R37)
- [ ] 16. **Documents.** ADR-081 and ADR-082 are accepted, the status lines of ADR-060 and ADR-064 name what ADR-081
    replaces, and R42's documents describe what is built.
- [ ] 17. **The footer's height,** measured without the bottom bar's room and the debug links, is at most 64px at 1280px
    and 104px at 390px in every palette, and nothing in it is cut off from 320px to 1920px wide or from 12px to 24px
    browser text. (R35, R36)

### Proven before merge

Measured on a production build of the branch, served on this work's own machine with staging's data behind it. Each film
timed is one its tab hasn't read yet, so no answer comes from the browser's own copy:

- [ ] 18. **Layout shift** is under 0.02 at both sizes, on the cases § 6 names, opening Home and opening a film. It is
    also under 0.02 on Back, from far down another page, to every page criterion 1 names, each when it has to be read
    again, but for R2's limit. It adds up every shift the browser reports, those just after a press included, which the
    usual score leaves out. It runs from the press, the Back or the page load until the page has its content, or its
    error, and every picture then in view has shown or failed. (R1, R2, R11, R13, R15)
- [ ] 19. **A film's poster and title** show within 0.2 s of the press on a fast line and 0.3 s on the slow one, from a
    card whose poster has loaded, the first film of a visit included. (R15, R20)
- [ ] 20. **A film's whole text** shows within 0.2 s of the press on a fast line, in a wide window, after the pointer
    has rested on its poster for 0.3 s. Each film's early request is seen to be sent and to bring that text. (R21)

### Proven live

- [ ] 21. **On staging after the merge,** the measurements of criteria 18 to 20 hold with the same scripts, on a wide
    window and a phone's. Read frame by frame, the footer is never in view between the new page's first frame and that
    page being ready, on criterion 18's openings and returns, but for R2's limit. A film opened from a card in the
    Watchlist, signed in, opens the same way. The request log shows early requests marked and none refused in ordinary
    browsing. (R1, R15, R21, R22)
