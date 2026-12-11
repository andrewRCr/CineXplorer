# Task List: Movie Detail Redesign

**PRD:** `prd-movie-detail-redesign.md`
**Created:** 2026-12-10
**Branch:** `technical/movie-detail-redesign`
**Base Branch:** `main`
**Status:** In Progress

## Overview

**Purpose:** Give the film page a layout made for desktop and phone widths, with the film's still, one bar to mark it
from, and photos of its cast and crew that open each person's page on TMDB.

## Scope

### Will Do

- Take the film route out of the page container, and lay the page out in two arrangements split at `lg`
- Show the still through `HeroArtwork`, with image sources chosen by layout and density
- Replace the header, boxes and dividers with a title block, a facts list, and a tagline and overview
- Put `FilmPanel`'s controls in one bordered bar with "Review or log"
- Add the credit rules, the person link, the at-a-glance row, the director line, and the cast and crew rows
- Start each film's page afresh, at its top
- Add a full film to the browser tests' catalogue, four cases to `movie-detail.spec.ts`, and the film page to
  `phone-width.spec.ts` and `page-width.spec.ts`
- Update the privacy policy, write one ADR, and update the three accounts of browser coverage

### Won't Do

- Person pages, similar films, or a focus point per film
- Server changes: the payload already carries every field used here
- Changes to the log dialog, the rating sheet, the visitor's log, or which controls the bar holds
- See the PRD's Non-Goals for the full list

---

## Tasks

### **Phase 1:** The film page stands in its new frame

_Mode:_ `slice` — closes on a visitor seeing a film's still, facts, bar and people in the layout for their width, in a
browser.

- [x] **1.1 The back link is one link — R5, R25**

    **Goal:** The back link takes one Tab stop, is announced as a link, and leads where it does today.

    - [x] **1.1.a Change `BackToCollectionLink.test.tsx`**
        - "renders button inside link" became "is one link with no button inside it, reached by one press of Tab": a
          control rendered after the link takes the second press, since ESLint's `no-node-access` rules out reading
          `document.activeElement`. Against the old link both its halves failed: the button inside, and the second press
          landing on that button
        - The variant and arrow tests find the link by its role. The tests of destinations, labels and `restoreScroll`
          are unchanged

    - [x] **1.1.b Make it a `Button` with `asChild` around the router's `Link`, as `HomeHero` does**
        - `touchTarget` in `frontend/src/theme/touch-target.ts` sets `minW` and `minH` to `12` (48px) under Chakra's
          `lgDown` condition and under `(hover: none)`. Both set the same values, so neither's order in the stylesheet
          matters, and at `lg` with a mouse the recipe's size stands. The back link applies it through `css`
        - The `Link` keeps its inline `textDecoration: none`, which its test checks
        - The film page's six specs pass, four of them following the link

- [x] **1.2 The still's image can follow the film page's layout — R20**

    **Goal:** The film page can ask for the wide or the narrow rule, and Home's hero requests exactly what it does
    today.

    - [x] **1.2.a Write `HeroArtwork.test.tsx` in `components/movie/__tests__/`**
        - Home's sources, cropped and whole, pinned as they are: each failed against its own break, the height query
          dropped and the 2x choice dropped, restored after
        - Wide: one `source` for `original` at `(min-width: 80rem), (min-resolution: 2dppx)`, over `w1280` with no
          `srcSet`. Narrow: `w1280` alone, with no `source` and no `srcSet`
        - With the input declared and unused, the two film page cases failed on their sources

    - [x] **1.2.b Add the optional input `sources`, `"wide"` or `"narrow"`**
        - A lookup gives each rule's media query for `original`; left out, Home's rule stands, its cropped query and
          the image's 1x/2x `srcSet`
        - The tests pass with `FilmHero.test.tsx` unchanged

- [x] **1.3 The film route leaves the page container, and its three states share one frame — R1, R23**

    **Goal:** The film page can draw across the whole page, and a film that is loading, missing or failing looks the
    same as today, inside the page's margins.

    - [x] **1.3.a Write the tests**
        - `AppLayout.test.tsx` takes a route and an address apart: Home and `ROUTES.MOVIE_DETAIL` at `/movie/550` render
          outside the container, another route inside it
        - `MovieDetail.headings.test.tsx`: loading, error and not found each show the back link inside the page's
          container, with the spinner, the error's message and the not-found sentence. The new cases failed on their
          assertions before the build
        - `MovieDetail.test.tsx`'s filter-params test now waits for the film before taking the back link: the loading
          state's link is a different element from the loaded page's, so a link taken while loading leaves the page

    - [x] **1.3.b Match `ROUTES.MOVIE_DETAIL` in `AppLayout`, and write the states' component**
        - `DetailPageState` in `components/layout/` is a `Container` with `pageContainerProps` and `py={4}`, holding
          the back link and its content centered in the min height it is given (60vh for the spinner, 40vh for the
          messages, as before). The old `maxW="6xl"` wrapper went, so the states' back link has the page's edges
        - The loaded page sits in a `Container` of its own, its markup unchanged inside, until 1.4 arranges it
        - Built through the Codex `build` route; checked by its tests and the diff. The film page's six specs pass

- [x] **1.4 The page has two arrangements, and its parts move between them — R2, R3, R25**

    **Goal:** The page is read and tabbed in the order it is seen at either width, and a visitor who turns a tablet or
    resizes a window loses nothing they were doing in the bar.

    - [x] **1.4.a Let tests change the width of a rendered page**
        - `mockViewport` in `tests/helpers/viewport.ts` returns `{ resize(width, height) }`. Each media query list keeps
          its own listeners, since Chakra's `useMediaQuery` gives one handler to several queries; `resize` tells those
          whose query changed, with the event's `media` and `matches`, inside `act`. `matches` is read live
        - A throwaway probe, deleted after, crossed `lg`, `md` and orientation both ways through `useBreakpointValue`
          and `useMediaQuery`. The 15 files that use the helper pass unchanged

    - [x] **1.4.b Write `MovieDetail.layout.test.tsx` in `pages/movie/__tests__/`**
        - The document's order at 1280px and at 800px (back link, poster, title block, then the overview and the bar in
          each width's order, companies, cast, crew, log), with one `h1` and one region "Your film". Both failed against
          the old page
        - Crossing `lg` each way, with the real `FilmPanel`, `FilmLog` and `EntryDialogHost`: focus on Watched; the
          locked-Watched note and the signed-out note; a keyboard rating waiting on the 500 ms timer saved once (fake
          timers); and the log dialog returning focus to the same "Review" button. With `FilmPanel` keyed by width, all
          ten failed, each on its own assertion, rerun independently of the build; the key was restored

    - [x] **1.4.c Build `FilmDetail` in `components/movie/detail/`, and leave `MovieDetail` the read and the states**
        - `wide` from `useBreakpointValue({ base: false, lg: true }, { ssr: false })`. The parts above the cast are
          children of one `Grid` at both widths; only the overview and the bar swap places, as a keyed pair
        - Wide: columns `220px` and `minmax(0, 1fr)`. The back link spans row 1, the right column's parts take a row
          each, and the template rows end in `1fr`. The poster and the companies share column 1's area from row 2 to
          the end, the companies pushed down by the poster's height (`WIDE_POSTER_HEIGHT`) and the column gap, so the
          right column's rows don't depend on the left's. Narrow: columns `92px` and `minmax(0, 1fr)`, the poster
          beside the title block and every other part across both
        - Cast, crew and the log follow the grid unchanged. The four dividers and their test went
        - Built through the Codex `build` route; checked by its tests, the break rerun and the diff. The film page's six
          specs pass

- [x] **1.5 Each film has a page of its own, opened at its top — R4, R22**

    **Goal:** Nothing a visitor did on one film's page, and no place they had scrolled to, shows on the next film's.

    - [x] **1.5.a Write `MovieDetail.change.test.tsx`**
        - `window.scrollTo` sets `window.scrollY` in each test, which reads `scrollY`. The page goes to its top on
          arrival, when the address changes to another film, and when Back leads to another film; a second address for
          the same film, and the film read again in place with a changed answer, leave it where it was
        - Back to a film already read, with a dialog open from the bar or from the log's Edit button, doesn't focus
          that film's "Review". The dialog closes with the change of address and is awaited out of the page before
          focus is read: asserting it gone at once failed about one run in three, during its exit animation
        - Before the build the arrival, change, Back and Edit cases failed. The other three each failed against its own
          break, rerun independently: the effect tied to the whole address, the effect tied to the film's data, and one
          page shared by both films (`key="page"`). After the wait was added, the four still failed against the
          pre-change page, the Edit case on its focus assertion; ten runs of the file pass

    - [x] **1.5.b Key `FilmDetail` by film, and set the position in `MovieDetail`**
        - `MovieDetail` renders `<FilmDetail key={movie.tmdb_id} />`, which replaces the `panel:` and `log:` keys.
          The "Review" button's ref lives in `FilmDetail`, so a page that has gone gives `FilmLog`'s `fallbackFocus`
          nothing
        - A `useLayoutEffect` in `MovieDetail` calls `window.scrollTo(0, 0)` and depends only on `Number(id)`
        - Built through the Codex `build` route; checked by its tests, the breaks rerun and the diff. The film page's six
          specs pass, `back-to-results.spec.ts` among them unchanged

- [x] **1.6 The still and the poster stand in both arrangements — R5, R6, R7, R21**

    **Goal:** A film's page opens on its still, and one without a still or a poster looks finished.

    - [x] **1.6.a Write the tests for what shows**
        - `FilmDetail.images.test.tsx` in `components/movie/detail/__tests__/`, through `MovieDetail`: the still's
          sources, crop (50% 28%), no mirroring and decorative alt in the wide layout, and the whole `w1280` still in the
          narrow one, each in the page before any load event; no still image for a film without `backdrop_path` or after
          its still fails; a still that failed for film A tried for film B, a film already read; the poster's `w342` and
          wide `srcSet`, its alt, and the placeholder named "Poster for {title}" with no `poster_path` or after a failure,
          at both widths
        - Before the build 11 of 15 failed; the no-still and alt cases held. The cross-film case failed with
          `FilmDetail`'s key removed. Five runs in a row pass

    - [x] **1.6.b Build the still's area and the poster**
        - `FilmDetailStill` draws the area: the band `clamp(300px, 23.4375vw, 440px)` tall when wide, 16:9 when narrow,
          `w="full"` (never `100vw`), with `Theme appearance="dark"` behind `HeroArtwork` and, when wide, the fade
          (`transparent 55%` to `background`) as a sibling outside that `Theme`
        - `FilmDetail` is a full-width box: the still, then one `Container` holding the back link on a `background`
          backing with the button's `md` radius (absolute over the band's top when wide with a still, in flow
          otherwise), then the grid's container, then the cast, crew and log's. The inner `maxW="6xl"` box went
        - Whether the still or the poster failed is page state. The poster is a 2:3 box (220px wide, 92px narrow) with
          `w342`, `w342 1x, w500 2x` when wide, and `PosterPlaceholder` named like the image; it overlaps the band by
          `WIDE_POSTER_OVERLAP` (132px), and the companies' offset subtracts it
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's six
          specs pass

- [x] **1.7 A browser shows the frame with a whole film — R26**

    **Goal:** The still's place, size and source, and the page's width, are proven where they are drawn.

    - [x] **1.7.a Add the full film and the stand-in images**
        - `fullMovieDetail(id)` in `frontend/e2e/catalogue.ts`, served by `catalogueResponse` for every film ID under the
          browse list's title for it: both artwork paths, a tagline, a 298-character overview (8 lines at 390px, 4 at
          800px, 3 at 1280px when probed), six genres, four languages, a one-word studio name, 20 cast and 12 crew across
          the five groups with three directors and three writers. `movieDetail` and its users are unchanged
        - `serveFilmImages(page, { still })` in `frontend/e2e/film-images.ts` answers each TMDB size with an SVG in its
          own shape (the still 16:9) and can hold the still or fail it at every size, signalling when its request is
          intercepted and answered. The people row's three-line name and the photos' decoding are left to 4.3, when the
          page first shows them

    - [x] **1.7.b Add the desktop and phone cases to `movie-detail.spec.ts`, on the local target only**
        - Desktop, desktop with the still failed, and phone (390x844 at 3x by viewport and density), measured as listed:
          the held still's area, the still's edges and the page's width against the body, the band's growth, the
          wordmark's edge for the back link and the poster, the poster's width and overlap, the failed still's frame,
          and the phone's whole `w1280` still. The geometry checks are soft, so one failure doesn't hide another
        - Every measure failed against its own break, restored after: the image-sized area, a `100vw` still, a fixed
          band height, another content inset, another poster width and overlap, a kept band and overlap without a
          still, a cropped still the poster overlaps on the phone, and Home's sources
        - Built through the Codex `build` route. The film page's six specs pass (19 tests), with
          `search-suggestions.spec.ts` opening the full film without its images

    - [x] **1.7.c Look at real films at 1024, 1280, 1920 and 2560px, and at 390px, in both color modes**
        - On the browsable stack with TMDB's images: Fight Club, The Grand Budapest Hotel, Mad Max: Fury Road and Dr.
          Strangelove or: How I Learned to Stop Worrying and Love the Bomb, signed out
        - The frame holds as given: the crop at 50% and 28% keeps the faces in the band up to 2560px, the foot fades
          into the background in both modes, the poster overlaps it by 132px, and the back link's backing keeps it
          legible over light stills (Mad Max's sky in both modes, the Grand Budapest's wall). Narrow, the still shows
          whole with the back link on a row under it, and the long title wraps in full. No size the PRD gives needs
          changing
        - Open, for the PRD: the title is still section-sized (the heading recipe's `lg`, as before), which the PRD
          names among today's faults but gives no size for. It was compared at `2xl` narrow and `4xl` wide, and at
          `3xl` and `5xl`, with the size left unchanged until it is settled

### **Phase 2:** The page says what the film is

- [x] **2.1 The title block gives the film's facts in one line — R8**

    **Goal:** The year, runtime, certificate, genres and score are read at a glance, and a missing one leaves no trace.

    - [x] **2.1.a Write `FilmTitleBlock.test.tsx`**
        - The facts in order with `aria-hidden` bullets, the genres after the score in the narrow layout; each fact
          missing in turn and all but the score missing with no bullet left over; a runtime of 0 showing nothing; "Not
          yet rated"; genres as text; one `h1`. All 11 failed against a typed stub

    - [x] **2.1.b Build `FilmTitleBlock`**
        - Each fact, and each genre with its comma, is an inline-block unit (`maxW="full"`, `overflowWrap="anywhere"`),
          so the line wraps between units and breaks inside one only when it alone is wider than the line. Narrow, the
          genres are a block line after the score. "User Score:" went with the old row
        - In `FilmDetail` it replaces the title, genre tags, certificate and runtime row and score line; the full date,
          languages and "Directed by"/"Written by" lines stay under it until 2.2 and 4.4
        - The genre half of the tag test went
        - The phone case: the genres run onto a second line and stay inside the title block; with `nowrap` on the
          genre line it failed on the wrap, the containment and the page's width
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's six
          specs pass

    - [x] **2.1.c Set the title's size (the PRD's amendment of 2026-12-11)**
        - The title takes the heading recipe's `2xl` narrow and `4xl` wide, 24px and 36px, in place of its `lg`
          (18px): settled with the Owner after comparing it with 30px and 48px on real films
        - `movie-detail.spec.ts` checks the title is 36px in its desktop case and 24px in its phone case; both failed
          against the old size (18px)

- [x] **2.2 The facts list gives the rest, and ends with a link to TMDB — R9, R19, R25**

    **Goal:** Each fact about the film is on the page once, and a link that leaves the site says so before it is
    followed.

    - [x] **2.2.a Write `TmdbLink.test.tsx` and `FilmFacts.test.tsx`**
        - The link's address, new tab, `rel`, hidden mark, and a name of the visible text then `, opens TMDB in a new
          tab`. The list's labels singular and plural, three named and `+N`, blanks left out first, each fact missing
          with its label, only the link when all are missing, and the day unchanged behind UTC (it read June 19 for
          June 20 with `calendarDate` replaced by a UTC parse)
        - `MovieDetail.facts.test.tsx`: the runtime, the certificate, each language and each studio once in the page
        - `MovieDetail.layout.test.tsx`: the list in the companies' place at each width, and focus kept on "More on
          TMDB" across `lg` each way, which failed with the list keyed by width
        - 13 tests failed against typed empty components

    - [x] **2.2.b Build `TmdbLink` and `FilmFacts`**
        - `TmdbLink({ path, children, ...style })`: `target="_blank"`, `rel="noopener noreferrer"`, `LuExternalLink` as
          the `aria-hidden` mark, and the suffix `, opens TMDB in a new tab` as inline visually hidden text at font size
          0: positioned absolutely, Chromium put a space before its comma
        - `FilmFacts`: a `dl` of Released (`calendarDate`, "June 20, 1975"), Language(s) and Studio(s), values breaking
          inside long words, then "More on TMDB" with `touchTarget` and `minH="6"`
        - In `FilmDetail` the list takes the companies' slot (key `facts`); the date and languages lines under the title
          and the companies' section went, and `MovieDetail.styles.test.tsx` with its last test
        - The desktop case: "More on TMDB" at least 24px tall with a mouse; it measured 20px with `minH` removed
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's six
          specs pass

- [x] **2.3 The overview is cut at four lines, and opens — R10**

    **Goal:** Every film's page gives its overview the same room, and "Read more" shows exactly when there is more to
    read.

    - [x] **2.3.a Write `FilmOverview.test.tsx`**
        - No button when four lines hold the text; "Read more" then "Show less" with `aria-expanded` and `aria-controls`
          when they don't; judged again on a resize, cut or open, and on `document.fonts`' `loadingdone`, each supplied
          by the test. The tagline alone, the overview alone, and nothing drawn with neither
        - `MovieDetail.overview.test.tsx`: an overview opened on one film is cut on the next, a film already read (it
          stayed open with `FilmDetail`'s key removed); one opened narrow is still open after crossing to wide, where it
          fits, and back
        - `MovieDetail.layout.test.tsx` places the tagline and overview at each width by their text, the "Overview"
          heading having gone
        - 10 cases failed against a typed empty component

    - [x] **2.3.b Build `FilmOverview`**
        - The tagline (muted, italic) and the overview are one keyed part, left out of the grid when both are missing.
          The overview takes `lineClamp={4}` while closed; its `scrollHeight` is compared with four times its computed
          line height (rounded, since `scrollHeight` is whole pixels), on mount, on a `ResizeObserver` callback and on
          `loadingdone`. Whether it was opened is kept while the button is gone
        - "Read more" is a ghost button with `touchTarget`
        - The phone case: "Read more" at least 48px, nothing cut once opened, four lines again after "Show less", no
          button at 800px or 1280px. With the clamp kept on while open, the opened text was still cut by 96px
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's six
          specs pass

### **Phase 3:** One bar marks the film

- [x] **3.1 The controls sit in one bordered bar that ends in "Review or log" — R22, R25**

    **Goal:** The film page names its log action as the cards and the dialog do, and everything the controls do is
    unchanged.

    - [x] **3.1.a Change the tests that name the heading and the button**
        - `FilmPanel.test.tsx`: the region is named "Your film" and holds no heading; the dialog, sign-in, write
          refresh, deletion focus and focus across resize and Back find "Review or log". The signed-out, resolving and
          locked checks are unchanged
        - 11 failed first: the heading found, and no button by the new name

    - [x] **3.1.b Lay out the bar in `FilmPanel`**
        - A section named through `aria-label`, bordered in `border-subtle-01` with the `md` radius and `2` of padding.
          The marks are one group and the rating with "Review or log" another; the outer `Flex` stacks them below `lg`
          and sets them side by side from it, so nothing is rebuilt. The notes stay under the controls; `direction`
          went
        - The phone case: the two rows, and the bar above the tagline. With the groups forced into one row, the second
          row's top failed (679px against more than 719px) and the page scrolled sideways
        - `fix/retried-log` (PR #315) was still open: its `retried-log.spec.ts` presses "Review" by exact name on the
          film page, and takes the new name when the two meet
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's six
          specs pass

- [x] **3.2 Every control is large enough to touch — R22, § 7**

    **Goal:** A visitor using a finger can hit each control on the page, and a mouse user's bar stays the size of the
    app's other buttons.

    - [x] **3.2.a Add the measures to `movie-detail.spec.ts`**
        - The phone case measures the back link, "Read more", "More on TMDB", the three marks, "Review or log" and
          "Rate" at 48 by 48px or more. A new case at 1280px with `hasTouch`, its overview lengthened so "Read more"
          shows, measures those that show there (the stars replace "Rate"). The desktop case holds the marks and
          "Review or log" at the recipe's 40px with a mouse
        - The bar's buttons failed first, at 40px. With `touchTarget` emptied the back link, "Read more" and "More on
          TMDB" failed at both touch widths (40, 36 and 24px); applied at every width, the mouse measures failed at
          48px. "More on TMDB" also measured 24px under that break: its own `minH="6"` and the break's `minH` then sit
          at the same level and the prop wins, where `touchTarget` itself sets 48px under its conditions
        - "Full cast and crew" and the rows' arrows join in 4.3

    - [x] **3.2.b Give the bar's buttons `touchTarget`**
        - The three marks, "Review or log" and "Rate"; "Clear rating" only where `FilmRating` draws it inline in the bar
          (from `md`), not in the rating sheet. The stars are unchanged
        - By hand, signed in on The Lord of the Rings: The Return of the King, rated: "Clear rating" 112 by 48px and
          "Read more" 104 by 48px, at 800px with a mouse and at 1280px with touch input
        - Built through the Codex `build` route, which stopped on the explained "More on TMDB" reading; its unit
          checks and the film page's six specs (20 tests) were then run here and pass

### **Phase 4:** The page shows who made the film and who is in it

_Exit criterion:_ criteria 1 and 2: the desktop and phone cases in `movie-detail.spec.ts` show the whole film, its
still, facts, bar and people, at 1280px and 390px.

- [x] **4.1 One function decides who the page names — R11, R12, R15, R16**

    **Goal:** Every place that names a person agrees on who they are, in what order, and how many are left out.

    - [x] **4.1.a Write `filmCredits.test.ts`**
        - 11 tests: blank names out and names trimmed; repeats shown once at their first credit, in a group and in the
          cast; a blank or repeated director or writer taking neither a place nor a count; each job in its group and
          "Producer" nowhere; a "Screenplay" credit before a "Director" credit placing the person with the directors as
          `["Director", "Writer"]`; the limits, counts and empty lists; limits after repeats (stars A, B, C; the
          twentieth T)
        - All failed against a typed empty function; each limit and count was also seen to fail with its rule broken

    - [x] **4.1.b Write `filmCredits` in `components/movie/detail/`**
        - `filmCredits(cast, crew)` returns `directors` and `writers` as `{ people, more }` (two shown), `stars` (three),
          `cast` (20, with the character or `null`) and `crew` (everyone in a group, placed by their first group, with
          `groups` in the table's order). Names are trimmed and blanks dropped before anything else, and each group
          keeps a person's first credit by TMDB ID
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. No page reads it
          yet, so no spec runs

- [x] **4.2 Every person is drawn and linked one way — R14, R17, R18, R19**

    **Goal:** Person pages could replace TMDB's by changing one component, and a person without a photo looks as
    finished as one with it.

    - [x] **4.2.a Write `PersonLink.test.tsx` and `PersonCard.test.tsx`**
        - The link to `https://www.themoviedb.org/person/{id}` as `TmdbLink` draws it; the card's one link holding the
          `w185` photo (`alt=""`) and the name; the character or the groups under it, outside the link; no line for a
          blank, `null` or missing detail; initials for no photo and for a failed one, hidden: two words, one, more than
          two, "Émile Zola" as "ÉZ" and "Łukasz" as "Ł"
        - All 15 failed against typed empty components

    - [x] **4.2.b Build both**
        - `PersonLink({ person, children, ...style })` passes `/person/{id}` to `TmdbLink`, its content the name by
          default; no other code builds the address
        - `PersonCard({ person, detail })`: the photo or the initials (on `badge`/`on-badge`, from `Array.from` on the
          first and last words) in a round box of 80px below `md` and 96px from it, then the name, in one block link
          that wraps anywhere; the detail under it, muted, in full for a crew member's groups and at most two lines for
          a character
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. No page shows a
          card yet, so no spec runs

- [x] **4.3 The cast and the crew each have a row — R14, R15, R16, R19**

    **Goal:** A visitor can go through the film's people by arrow, swipe or Tab, and always sees whole names.

    - [x] **4.3.a Move `rowArrowProps` to `components/movie/sections/rowArrowProps.ts`**
        - Moved unchanged; `OrderedMovieRow` imports it. Its related tests (326) and `list-order.spec.ts` pass unchanged

    - [x] **4.3.b Write `peopleRowLayout.test.ts` and `PeopleRow.test.tsx`**
        - The layout across widths: from `md`, whole people of at least 112px filling the row; below it, people of at
          least 92px with part of the next in view. The row: a section named by its `h2`; arrows only from `md` and only
          on an edge with more, named for the row, moving by the number in view, instant under reduced motion; one Tab
          stop per person; nothing for a row with nobody
        - `MovieDetail.credits.test.tsx`: the cast row with "Full cast and crew", then the crew row, then the log, and
          both film links' addresses in full (it failed with another film's ID given to the facts). The layout test
          finds the rows by name and supplies credits, since an empty row is left out
        - 21 assertions or queries failed against typed stubs

    - [x] **4.3.c Build `peopleRowLayout` and `PeopleRow`, and put both rows on the page**
        - `peopleRowLayout(width, desktop)`, gap 16px: from `md` the count of at least 112px that fills the width; below
          it the most people of at least 92px that still leave 40% of the next in view
        - `PeopleRow({ title, label, people, action })` pages with `usePosterScroll` through a layout function kept per
          side of `md`, less the list's 8px side padding, which leaves room for a focused person's outline. Arrows from
          `md` with `rowArrowProps`, their `top` at the photos' centers. The list snaps each person to its start, hides
          its scrollbar and reveals a person on focus
        - `FilmDetail` calls `filmCredits` once: the cast row with each character and "Full cast and crew" (`TmdbLink`
          to `/movie/{id}/cast`, `touchTarget`, `minH="6"`), then the crew row with each person's groups. The old cast
          and crew sections went
        - The cases wait for a cast photo to decode. Added: the longest crew name on more than two lines with none of it
          cut at 1280px and 390px; the arrows' size at 800px; "Full cast and crew" among the touch targets and at least
          24px with a mouse; Tab past the last person in view bringing the next wholly into view; a partial scroll at
          390px settling on a person's edge, which settled 49px off it with snapping removed
        - The full film's first director became "Maximiliano Fernández de la Fuente Villalobos": its longest name before
          took two lines at both sizes, where the fixture needs one of more than two
        - `page-width.spec.ts` opens the film at 1280px on the local target: the cast list runs past its width with no
          scrollbar. With the hiding removed the list was 198px tall over a 183px inside
        - Built through the Codex `build` route, which stopped on the two-line name; the fixture, both breaks and the
          runs were finished here. The film page's six specs with `page-width.spec.ts` and `list-order.spec.ts` pass in
          one run (42 tests)

- [x] **4.4 The directors, writers and stars are named under the title — R12, R13**

    **Goal:** Whatever the names' lengths, a visitor learns at the top of the page who directed the film and, in the
    wide layout, who wrote it and who stars in it.

    - [x] **4.4.a Write `FilmGlance.test.tsx`, and finish the page's tests**
        - Labels singular and plural; each group missing; nothing with all three empty; counts for directors and writers
          only; the narrow line with "Directed by", two directors and the count, and none without a director
        - `MovieDetail.glance.test.tsx`: at 1280px and 390px every person in the row, the line and both people rows
          links to their TMDB page, and a film missing everything criterion 4 lists shows no empty label, stray
          separator or 0 (with an empty group and a bare "Directed by" put back, all four failed). The layout test
          holds the whole order at each width
        - A name in the wide row is a box of its own so it can be shortened, so its computed name is "Name , opens TMDB
          in a new tab"; the tests name that form exactly there and "Name, opens…" elsewhere
        - 12 failed against an empty component

    - [x] **4.4.b Build the row and the line**
        - `FilmGlance({ credits, wide })` after the title block. Wide: a `dl` of a group each for directors, writers and
          stars (label over names, names joined by commas, then "+N"). The row is a grid with one column per group of
          `minmax(<least>, max-content)`: the least is the label's width or 3ch and the mark for each name, with the
          separators and the count, so the columns grow to whole names in equal steps and only a group too long for its
          share is shortened, each name by its own ellipsis inside its link while the mark, separators and count keep
          their width. Narrow: "Directed by" and up to two directors with the count, wrapping. The old "Directed by" and
          "Written by" lines went
        - Built first as a shrinking flex row, which let a group shrink below its names' least and spill: at 1024px the
          full film's row ran 39px past its column, the last star past the row, and beside one very long director every
          short name was cut. A case at 1024px with the full film, then 1024px and 1280px with that director, holds the
          row and each group inside their width, every name inside the row and the names of a group that fits its share
          whole (at 1024px the stars outgrow an equal share and are shortened too). It failed on all of these against
          the flex row
        - The desktop case: the row one line, naming the full film's directors, writers and stars, part of each name and
          the whole of each count in view; it failed with the names allowed to wrap (48px at a 24px line) and with a
          count allowed to shrink (8.9px cut). The phone case: the director line under the genres
        - By hand at 1024px and 1280px with long names in every group: tabbing through the row shows each focused name's
          whole outline. A shortened name can end short of its mark, since an ellipsis cuts at a whole letter
        - Built through the Codex `build` route, which stopped on the spill; the grid, the fit case and the exact names
          were done here. The film page's six specs with `page-width.spec.ts` pass (24 tests)

- [x] **4.5 A browser shows a change of film, and the page at 360px — R4, R26**

    **Goal:** Moving from film to film never lands a visitor partway down a page, and the narrowest phone never scrolls
    sideways.

    - [x] **4.5.a Add the change-of-film case to `movie-detail.spec.ts`, at 1280px on the local target**
        - Movie 8 opened from scrolled Browse results opens at its top; after Movie 1 with the page and both rows
          scrolled (each checked away from its first person), Movie 8 chosen again from the suggestions, a film already
          read, opens at its top with both rows at their first person; Movie 8 chosen again from partway down its page
          changes the address and keeps the page within a pixel
        - With `FilmDetail`'s key removed the cast row stayed at 742px; with no position set the cached film opened 160px
          down. `firstBrowseFilm` in `frontend/e2e/browse-films.ts` takes the first browse film for both specs
        - Built through the Codex `build` route

    - [x] **4.5.b Open the film page in `phone-width.spec.ts`**
        - On both targets (the full film with `serveFilmImages` locally, the first browse film on staging): once the
          title and the bar show at 360px, each of the bar's buttons sits inside the bar, the page is no wider than its
          body, and the scan passes with no new baseline entry
        - It found the bar's three marks, a row that doesn't wrap, 356px wide in a bar 311px wide inside at a 345px body:
          "Watched" started at -5.5px and the page was 351px. Below `sm` the marks take `px="2"` in place of the
          recipe's padding, which keeps them on one row (19px to 327px inside a bar from 8px to 337px)
        - The film page's specs with `page-width.spec.ts` and `phone-width.spec.ts` pass in one run (28 tests)

    - [x] **4.5.c Look at the finished page with real films**
        - On the browsable stack at 390, 800, 1024, 1280, 1920 and 2560px in both color modes, signed out: Dune: Part
          Two, Seven Samurai and Nanook Taxi (no still). The page reads as designed at each width: the band or the whole
          still, the title line, the row under the title in one line, the cut overview, the bar, the facts and both
          people rows with photos or initials. The film without a still opens on the back link with nothing overlapping
          the poster
        - Full-page shots of Dune showed a "Next crew" arrow at 800, 1024, 1280 and 2560px, with five people and room
          to spare. Logged across 20 fresh loads in both modes, the arrow stays hidden; during a full-page capture the
          crew row briefly measures 16px wide and takes the phone layout, its arrows come back with that moment's
          edges, and 50ms later the row measures again and hides them. The shot catches that moment; the page in
          place doesn't show it
        - Nanook Taxi shows two "Edward Folger" crew cards: TMDB holds two people by that name (9219 directs and
          writes, 1879929 edits), and the row merges by person, not by name
        - Left as they are, for a later look: a person's mark can wrap onto a line of its own; names in the rows take
          the link style, underlined; the ghost "Read more" is inset from the overview by its padding; and "Your rating"
          wraps beside its stars at 1024px

- [x] **4.6 The privacy policy names the photos — R24**

    **Goal:** The policy says everything a visitor's browser loads from TMDB.

    - [x] 4.6.a The sentence on TMDB's image servers in `PrivacyPolicy` now reads "Your browser loads posters, backdrops
      and photos of the cast and crew directly from TMDB's image servers". The effective date already reads December
      10, 2026; it becomes the date this merges, if that differs
    - [x] 4.6.b The rest of the policy (the saved film details hold no photos), the terms ("posters and other images
      belong to their owners") and Home's signed-out disclosure ("Film data from TMDB") stand as written.
      `legal-pages.spec.ts` and `page-width.spec.ts` pass (23 tests)

- [x] **4.7 The decisions and the new browser coverage are on record — R27**

    **Goal:** A reader learns why the page is laid out as it is, and what its browser tests prove, without this plan.

    - [x] **4.7.a Write the ADR, reading `Proposed`, with the next free number**
        - `adr-060-lay-out-the-film-page-around-a-still-an-at-a-glance-row-and-people-rows.md`, reading `Proposed`: the
          band and the whole still on phones, the default crop, one split at `lg`, the facts under the poster, the
          at-a-glance row and the people rows, one rule for the credits, the bar's place, the links to TMDB through
          one component, the still's image by layout and density, the route outside the container, "Review or log",
          the overview's four lines and the states' one frame, each with the alternatives weighed. Its text stands
          without planning history
        - ADR-059 is the retried log's (`fix/retried-log`, open); `main` ends at 058 and no other branch, pushed or local,
          holds a later one
        - `check-adr-records.mjs` reads commits and refuses a new record that reads `Proposed`, so it doesn't run here.
          It runs before the merge, once the accepted record is committed (`archive-completed.md` § 8)

    - [x] **4.7.b Update the three accounts of browser coverage**
        - `TECHNICAL-OVERVIEW.md` § End-to-End Testing (Coverage and Targets), `QUICK-REFERENCE.md`'s paragraph on the
          Chromium specs and `strategy-testing-methodology.md` § E2E Test Coordination name the film page's cases, what
          each checks, and which skip staging; checked against the specs, and markdownlint passes on the three
        - Written through the Codex `write` route. Its first run stopped, rightly, on the brief's claim that both
          people rows' snapping is checked at 390px (only the cast row's is); the corrected brief ran clean
        - `TECHNICAL-OVERVIEW.md` § End-to-End Testing, `QUICK-REFERENCE.md`'s paragraph on the Chromium specs, and
          `strategy-testing-methodology.md` § E2E Test Coordination: the film page's four cases, the full film and its
          stand-in images, what skips staging, the film page in `phone-width.spec.ts`, and the film case in
          `page-width.spec.ts`, which alone in that spec skips staging

### **Phase 5:** Verification

- [ ] **5.1 Verify the work** (load `archive-completed.md` § 1: criteria validation and verification review, for criteria
  1 to 13)

- [ ] **5.2 Prove criterion 14 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** The page is shown to work with real films, real images and the deployed Content Security Policy, with the
    evidence recorded beside the criterion.

## Implementation Notes

- **Start from `main` as it is then.** It already changes `PrivacyPolicy.tsx` and adds `frontend/src/theme/`'s
  `touch-field-text.ts`, which 1.1's `touch-target.ts` sits beside
- **Work in progress elsewhere:**
    - `fix/retried-log` changes `PrivacyPolicy.tsx` and adds `retried-log.spec.ts`, which clicks "Review" on the film
      page. Once it merges, that spec joins 3.1's renames and checks
    - The film cards' redesign, whose design is approved on `technical/film-cards`, draws the tracking marks from one
      icon set everywhere, the bar included. The bar takes the shared controls as they stand, and whichever lands
      second adapts. It also draws Home's large card through `HeroArtwork` with its own rule for the still's sources:
      whichever lands second adds its rule to `sources` as another value, not a second input
    - Run `node scripts/worktree.mjs overlap` on the shared files before the build and before the merge
- **On the day of the merge,** set the privacy policy's effective date to that day, before the last CI run
- **"The film page's specs"** are the six that open it: `movie-detail`, `back-to-results`, `search-suggestions`,
  `tracking-journey`, `rating-selection` and `library`. `page-width` joins in 4.3, `phone-width` in 4.5, and
  `retried-log` once it merges. Every task that changes the page runs them all, one run at a time in a checkout
- **New page tests go in new files.** `MovieDetail.test.tsx` is 918 lines, past the size at which the testing strategy
  splits a file
- **A test must be able to fail for what it checks:**
    - A new module's or input's first run reaches an assertion. The step that writes its tests adds the module, or
      declares the input, in a typed, empty form, since a missing import or a type error proves nothing
    - When a test passes before its code exists, as one that something doesn't change often does, it is seen to fail
      against a narrow break of what it protects, restored after
- **The crossing tests can fail in jsdom.** With the real `FilmPanel` and `EntryDialogHost`, focus, an open note, a
  waiting rating and the dialog's return all hold when the bar moves, in both directions, and each is lost when it is
  rebuilt
- **jsdom has no layout and applies no media queries.** It can check order, names, sources and state. Sizes, overlap,
  cut text and touch targets are checked in the browser
- **Wait for fonts before measuring text** in a browser case: the app's fonts load after the first text is drawn

## Success Criteria

### Implemented

- [ ] 1. **Desktop.** In `movie-detail.spec.ts` at 1280px, once the still, the poster and a photo have decoded: the
  still's edges are the page body's, the poster overlaps its foot, the at-a-glance row is one line and names the
  fixture's directors, writers and stars, "Read more" doesn't show, and the page is no wider than its body. The band is
  300px tall there, 375px at 1600px and 440px at 2560px. (R1, R2, R5, R10, R12, R26)
- [ ] 2. **Phone.** In `movie-detail.spec.ts` at 390px on a 3x screen, once the same images have decoded: the still is
  whole, has the page body's edges and is the `w1280` image by its `currentSrc`; nothing overlaps it; the director sits
  under the genres; the genres run onto a second line and stay inside the title block; the action bar comes before the
  tagline; each control § 7 lists that shows at this width is at least 48px wide and 48px tall; and the page is no wider
  than its body. "Read more" shows, and goes when the same loaded page is widened to 800px, where the people rows'
  arrows are measured the same way. `phone-width.spec.ts` shows the page no wider than its body at 360px. At 1280px with
  touch input, the controls § 7 lists that show there are also at least 48px wide and 48px tall. (R1, R2, R6, R8, R10,
  R13, R20, R22, R26, § 7)
- [ ] 3. **Order.** Tests show the document's order at each width as R3 gives it, with one `h1` and one action bar.
  Crossing `lg` in each direction keeps focus on a focused "More on TMDB", and an overview opened in the narrow layout
  is still open on the return to it. (R2, R3, R8)
- [ ] 4. **What's missing.** Component tests show the page for a film with no still, a still that fails, no poster, a
  poster that fails, no tagline, no overview, no cast, no crew, and no date, runtime, certificate, genres, languages or
  studios: no empty label, stray bullet, printed 0 or gap where each would be. (R7 to R10, R12 to R14, R21)
- [ ] 5. **Facts once.** A test shows the runtime, the certificate, each language and each studio once in the page, with
  three languages and three studios named and the rest counted. (R8, R9)
- [ ] 6. **Credits.** Tests of the credit function show a blank name left out; a person repeated in a group shown once;
  a blank or repeated director taking neither a place nor a count; each job name in R11 in its group; a person in two
  groups joined and placed by R11's table, even when the payload gives the later group first; three stars with no count;
  and 20 cast. (R11, R12, R15, R16)
- [ ] 7. **People links.** Tests show every person in both rows, the at-a-glance row and the director line linking to
  their TMDB address, and R19's two film links to theirs, each in a new tab with its `rel` and an accessible name that
  says so; and one Tab stop for each person in a row, and for the back link. (R5, R18, R19)
- [ ] 8. **Rows.** Tests show arrows only on edges with more, from `md` up only; each arrow moving by the number in
  view; and initials for a person with no photo and for one whose photo fails. The desktop and phone cases show the
  fixture's longest name on more than two lines in the crew row, with none of it cut. Next Up's and Favorites' own tests
  pass unchanged. (R14, R17)
- [ ] 9. **Overview and a change of film.** Tests show "Read more" only when the text is cut, its two states, and the
  text cut again for the next film; a still that failed for one film is tried for the next. In `movie-detail.spec.ts` at
  1280px, a film opened from partway down the results opens at its top. Then, with the page scrolled down and both
  people rows scrolled, choosing a film already read from the search suggestions opens it at its top, with both rows at
  their first person. Choosing the film already shown, from partway down its page, changes the address and leaves the
  page where it is. `back-to-results.spec.ts` passes unchanged. (R4, R10)
- [ ] 10. **The bar.** Tests show "Review or log" opening the dialog for this film, the region's name with no visible
  heading, the signed-out and locked notes, and focus returning to the button after the only entry is deleted. Crossing
  `lg` in each direction keeps focus on a focused mark, keeps an open note, saves once a keyboard rating that was still
  waiting to save, and leaves an open dialog returning focus to the bar's button. Going Back to a film already read,
  with a dialog open from the bar or from the log's Edit button, doesn't focus that film's button.
  `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass. (R3, R22)
- [ ] 11. **Image sources.** Tests show the wide layout's sources as R20 gives them, and Home's hero with the sources it
  has today. (R20)
- [ ] 12. **Keyboard and accessibility.** The scans in `movie-detail.spec.ts`, in both color modes, and in
  `phone-width.spec.ts` pass with no new baseline entry. Checked by hand at 1024px and 1280px with the fixture's long
  names: tabbing through the at-a-glance row shows each name's whole focus outline. Checked by hand at 800px, and at
  1280px with touch input, signed in on a rated film with a long overview: "Clear rating" and "Read more" are each at
  least 48px wide and 48px tall. (R12, R19, § 7)
- [ ] 13. **The policy and the documents.** The privacy policy names cast and crew photos. The new ADR is among the
  numbered ADRs. `TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` describe the new
  browser coverage. (R24, R27)

### Proven live

- [ ] 14. **On staging after the merge,** three real films (one recent, one older, and one with no still) are opened at
  a desktop and a phone width. Every image the film has loads from TMDB, with nothing blocked by the Content Security
  Policy, and a person's link, "More on TMDB" and "Full cast and crew" each open the right page. The first two show
  their still. The third has no area for one: the back link is on a row of its own and the poster overlaps nothing. The
  privacy policy there gives the date of the merge. (R5 to R7, R18 to R21, R24)
