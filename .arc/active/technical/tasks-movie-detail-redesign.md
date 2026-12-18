# Task List: Movie Detail Redesign

**PRD:** `prd-movie-detail-redesign.md`
**Created:** 2026-12-10
**Branch:** `technical/movie-detail-redesign`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-15

## Overview

**Purpose:** Give the film page a layout made for phone, tablet and desktop widths, with the film's still, one place to
mark it from, and photos of its cast and crew, each named in full.

## Scope

### Will Do

- Take the film route out of the page container, and lay the page out in three arrangements split at `md` and `lg`
- Show the still through `HeroArtwork`, with image sources chosen by layout and density
- Replace the header, boxes and dividers with a title block, a facts list, and a tagline and overview
- Give `FilmPanel`'s controls two forms: a panel under the poster on desktop, and a button with a pop-up below `lg`;
  the rating as stars at every width, cleared by a × on hover or focus with a mouse and by a second press on touch,
  with the film cards' outlined and filled icons for the marks
- Add the credit rules, the credit line, the credits band, the person's name as text, and the cast and crew rows
- Start each film's page afresh, at its top
- Add a full film to the browser tests' catalogue, four cases to `movie-detail.spec.ts`, and the film page to
  `phone-width.spec.ts` and `page-width.spec.ts`
- Update the privacy policy, write one ADR, and update the three accounts of browser coverage

### Won't Do

- Person pages, similar films, or a focus point per film
- Server changes: the payload already carries every field used here
- Changes to the log dialog, the visitor's log, or which controls the page holds
- The light mode's surfaces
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
        - Built through the Codex `build` route; checked by its tests, the breaks rerun and the diff. The film page's
          six specs pass, `back-to-results.spec.ts` among them unchanged

- [x] **1.6 The still and the poster stand in both arrangements — R5, R6, R7, R21**

    **Goal:** A film's page opens on its still, and one without a still or a poster looks finished.

    - [x] **1.6.a Write the tests for what shows**
        - `FilmDetail.images.test.tsx` in `components/movie/detail/__tests__/`, through `MovieDetail`: the still's
          sources, crop (50% 28%), no mirroring and decorative alt in the wide layout, and the whole `w1280` still in
          the narrow one, each in the page before any load event; no still image for a film without `backdrop_path` or
          after its still fails; a still that failed for film A tried for film B, a film already read; the poster's
          `w342` and wide `srcSet`, its alt, and the placeholder named "Poster for {title}" with no `poster_path` or
          after a failure, at both widths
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
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          six specs pass

- [x] **1.7 A browser shows the frame with a whole film — R26**

    **Goal:** The still's place, size and source, and the page's width, are proven where they are drawn.

    - [x] **1.7.a Add the full film and the stand-in images**
        - `fullMovieDetail(id)` in `frontend/e2e/catalogue.ts`, served by `catalogueResponse` for every film ID under
          the browse list's title for it: both artwork paths, a tagline, a 298-character overview (8 lines at 390px, 4
          at 800px, 3 at 1280px when probed), six genres, four languages, a one-word studio name, 20 cast and 12 crew
          across the five groups with three directors and three writers. `movieDetail` and its users are unchanged
        - Code review found the three directors and the three writers fitting one 1280px line together, where R26 asks
          for names too long to: before the change they measured 916 and 811px in its 949px. The third of each grew
          until neither fits, which made the third writer the longest crew name, the one the whole-name checks now read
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
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          six specs pass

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
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          six specs pass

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
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          six specs pass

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
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          six specs pass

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
        - `filmCredits(cast, crew)` returns `directors` and `writers` as `{ people, more }` (two shown), `stars`
          (three), `cast` (20, with the character or `null`) and `crew` (everyone in a group, placed by their first
          group, with `groups` in the table's order). Names are trimmed and blanks dropped before anything else, and
          each group keeps a person's first credit by TMDB ID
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
        - With `FilmDetail`'s key removed the cast row stayed at 742px; with no position set the cached film opened
          160px down. `firstBrowseFilm` in `frontend/e2e/browse-films.ts` takes the first browse film for both specs
        - Built through the Codex `build` route

    - [x] **4.5.b Open the film page in `phone-width.spec.ts`**
        - On both targets (the full film with `serveFilmImages` locally, the first browse film on staging): once the
          title and the bar show at 360px, each of the bar's buttons sits inside the bar, the page is no wider than its
          body, and the scan passes with no new baseline entry
        - It found the bar's three marks, a row that doesn't wrap, 356px wide in a bar 311px wide inside at a 345px
          body: "Watched" started at -5.5px and the page was 351px. Below `sm` the marks take `px="2"` in place of the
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
        - ADR-059 is the retried log's (`fix/retried-log`, open); `main` ends at 058 and no other branch, pushed or
          local, holds a later one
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

### **Phase 5:** The page takes the form settled on 2026-12-11

_Exit criterion:_ criteria 15 to 18, 22 and 23: the desktop, phone and tablet cases in `movie-detail.spec.ts` show the
three arrangements, the credits and both forms of the controls, `rating-selection.spec.ts` clears a rating by a × with
a mouse and by a second press on touch, and the scans pass at 390px and 800px.

- [x] **5.1 The back link shows its arrow alone below `lg` — R5**

    **Goal:** The back link covers less of the still on phones and tablets, and still says where it leads.

    **Search terms:** "Back to", `BackToCollectionLink`, and the back link's role and name in tests that find it as
    text.

    - [x] **5.1.a Change `BackToCollectionLink.test.tsx` and `MovieDetail.test.tsx`**
        - The link's accessible name is its full label ("Back to Results") for each destination; its visible text,
          inside the part that is hidden below `lg`, is the place without "Back to" ("Results"). Seen failing against
          today's link, whose visible text is the full label
        - `MovieDetail.test.tsx`'s route, loading and error cases, which find "Back to Results" as text, find the link
          by that accessible name
        - The search found no other caller reading the link's text: every other test and spec finds it by its name,
          which stays the full label. All five destination cases failed first, on the missing short label
    - [x] **5.1.b Build it in `BackToCollectionLink`**
        - `aria-label` with the full label; the short label in a part hidden below `lg`; below `lg` a round button with
          no inline padding. Destinations and `restoreScroll` are unchanged
        - The phone case in `movie-detail.spec.ts` measures it round and at least 48 by 48px; the film page's specs pass
        - One style gives `touchTarget`'s 48px and, below `lg`, no inline padding and a full radius. The place is the
          label less "Back to "; a custom label without it shows whole
        - The desktop case sees "Results"; the phone case sees it hidden and the link 48px square and round. With the
          label shown below `lg` the hidden check failed, and with the padding and radius kept the link measured 54px
          wide and the round check failed. Nine suites (155 tests), the type check and the film page's eight specs
          (28 tests) pass

- [x] **5.2 The marks and the rating take their new form — R22, § 7**

    **Goal:** A visitor sees at once which marks are on, and rates with the stars at any width.

    **Search terms:** "Rate", "Not rated", "Your rating", "Done", "Clear rating", the marks' current icons (`LuEye`,
    `LuHeart`, `LuLockKeyhole`, `RiPlayListAddLine`), and "Your film" where a check measures the bar's rows.

    - [x] **5.2.a Change `FilmPanel.test.tsx` and `FilmRating.test.tsx`**
        - Each mark's icon follows its state, outlined when off and filled when on, the lock for a locked Watched; a
          mark's `aria-pressed` is unchanged
        - The stars at 390px with no sheet and no "Rate"; "Your rating" the group's accessible name, with no visible
          label and no "Not rated"; a × named "Clear rating" after a rating, which clears it; the stars at half opacity
          signed out, a press showing the sign-in note. Each seen failing against today's controls
        - 14 assertions failed first: the old icons, "Rate" and no stars at 390px, the visible labels, full-opacity
          stars and no ×. The lock check passed already, and failed with the eye drawn in its place
    - [x] **5.2.b Build them in `FilmPanel` and `FilmRating`**
        - The Remix pairs R22 names, through one map of the three marks' icons in `frontend/src/components/movie/`
          (the film cards keep the same map on their branch; whichever merges second keeps one)
        - `FilmRating` draws its stars at every width: the sheet below `md`, its "Rate" button and "Not rated" go; the
          label is read but not shown; "Clear rating" becomes the × with `touchTarget`. Star sizes come from the
          caller
        - Until 5.4, the bar below `lg` holds the stars where "Rate" was, under the marks
        - The callers that press or measure what goes: `rating-selection.spec.ts`'s touch case rates with the stars in
          place of "Rate", and measures the × at least 48 by 48px after its rating; `movie-detail.spec.ts` drops its
          measure of "Rate" at 390px, whose case is signed out, measures the bar's rows with the stars where it used
          "Rate", and no longer expects the visible "Your rating" at 1280px with touch
        - `rating-selection.spec.ts` keeps its cancelled-touch and saved-rating checks across reloads, reading the
          stars' own state where it read "Not rated", the sheet's "Done" and the old rating display. The film page's
          specs pass
        - `markIcons.ts` is the film cards' file copied whole, so the two branches hold the same map. The radiogroup is
          named by `aria-label`, and its generated `aria-labelledby` is cleared since the label isn't drawn
        - The search found no other film-page caller; the other hits are the cards' icons and the library's "Done"
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. At 390px the
          stars fill the row, so "Review or log" takes the next: the spec's check that they share a row failed, and
          now checks that each starts below the marks; the build's tweak to squeeze the label beside the stars went.
          The film page's eight specs pass (27, then the three the fix touched, 12)
        - Measured at 1280px: with a mouse the 36px × fits beside the 160px stars, ending at the panel's inner edge, and
          the stars move 22px left when it appears; on a wide touch screen its 48px target wraps below the stars, at
          the left. A look question, raised with the Owner

- [x] **5.3 The page takes three arrangements, with the band at every width — R2, R3, R5, R6, R20, R21, R22**

    **Goal:** A visitor on a phone, a tablet or a desktop sees the still's band with the poster over its foot, and each
    part of the page where R2 places it.

    **Search terms:** "Your film" and the tagline where a check measures position; the still's and the poster's
    sizes and sources (`currentSrc`, `w1280`, `original`, `w342`, `w500`); `FilmDetailStill`, `contained`, `wide`.

    - [x] **5.3.a Change `MovieDetail.layout.test.tsx` and `FilmDetail.images.test.tsx`**
        - With `mockViewport`, the document's order in each arrangement as R3 gives it, the controls rendered once;
          crossing `md` and `lg` in each direction keeps a focused "More on TMDB" and an opened overview
        - The still's sources by the wide rule from `md` and `w1280` below it; the poster's `w500` on 2x screens at
          every width. Each seen failing against today's two arrangements
        - Six assertions failed first: the genres after the score at 800px, no wide still source there, the controls
          before the overview at 390px and 800px, no poster `srcset` below `lg`, and a contained still at 390px. With
          the overview and the facts forced to remount, all eight crossing checks failed
    - [x] **5.3.b Build them in `FilmDetail` and `FilmDetailStill`**
        - The band at every width (180px, 260px, the desktop rule) with its fade; the poster at 124, 180 and 220px over
          its foot by 48, 108 and 132px; the phone's 16px between poster and title block
        - Tablet: two columns, the facts under the poster. Desktop: three columns, the title block spanning the middle
          and right, the facts in the right column level with the tagline, and the controls under the poster as R22's
          panel (`layer-01`, no border, the marks one row of icons over names, 32px stars, "Review or log" as wide as
          the panel). Below `lg` the controls keep today's bar, under the overview, until 5.4. Until then the panel and
          the bar are one element styled by width, so the crossing tests in `MovieDetail.layout.test.tsx` hold
        - One table gives each arrangement's band, poster, overlap, gap and still sources. Column 1's items span every
          row from the top with a computed margin, and the last row is `1fr`, so the poster's height never stretches
          the rows beside it: the parts keep one parent and one order at every width
    - [x] **5.3.c Change the browser cases**
        - `movie-detail.spec.ts`: the desktop case holds the three columns, the facts' top level with the tagline's
          and the panel under the poster; the phone case a 180px band with the body's edges, the `w1280` still and the
          124px poster over its foot; widened to 800px, a 260px band, the title still 24px, the 180px poster with the
          facts under it, and "Read more" still showing. The phone case's check that the bar ends above the tagline
          becomes the order R3 gives, the bar after the overview. Once the 800px layout settles, the phone case scans
          the page again
        - The full film's overview, measured first in the desktop case's middle column, takes no more than four lines
          there (R26); only if it takes more is it shortened, keeping it cut at 390px and 800px.
          `page-width.spec.ts` and `phone-width.spec.ts` pass with the film page's specs
        - The full film's overview fits four lines in the desktop case's middle column, so it is unchanged
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          eight specs pass (28 tests). The new browser checks were written with the layout, not run against the old one

- [x] **5.4 Below `lg` one button opens the controls — R3, R22**

    **Goal:** On a phone or a tablet the controls take one small row, show what the visitor has marked, and open where
    a thumb or a pointer expects them.

    **Search terms:** "Your film", "Watched", "Like", "Watchlist", "Review or log", "Your rating", `aria-pressed`,
    `fallbackFocus`, and every `resize` or `mockViewport` crossing.

    - [x] **5.4.a Write the button's and the pop-up's tests, in a new file beside `MovieDetail.layout.test.tsx`**
        - The button: its marks and stars, or "Mark, rate or log" (also signed out); its name in words; `aria-expanded`
        - A sheet below `md` and a menu from `md`, each a dialog named "Your film" with the title and year, the four
          tiles (Log named "Review or log"), the stars and the notes; focus on the first mark on opening; a mark keeping
          it open; Log closing it and opening the dialog; Escape closing it, returning focus to the button and saving a
          waiting keyboard rating
        - Each crossing from a state that exists at its starting width. With the pop-up open, crossing `md` in each
          direction and `lg` upward: it closes, a waiting rating is saved once, and focus moves as R3 gives it. Crossing
          `lg` downward from desktop: a rating waiting in the panel is saved once, a note open in it closes, and focus
          inside it moves to the button. Crossing `lg` upward from a tablet with focus on the closed button moves it to
          the panel's first mark. The layout test's "saves a pending keyboard rating once" and "keeps focus on Watched",
          and its other crossings between 800px and 1280px, become these cases
        - The log dialog, opened from the panel at 1280px, from the closed button's pop-up at 800px, and from the log's
          Edit button, then the window crossing `lg`: the dialog stays open, and closing it returns focus to its opener
          while that is on the page, and otherwise to the controls' place in the new arrangement. Opened from the
          navigation's "Log a film", it keeps the navigation's return, as `tracking-journey.spec.ts` checks
        - `fallbackFocus` is the panel's "Review or log" from `lg` and the button below it, and only for the film shown
        - Written against a typed, empty button, so each first run reaches an assertion
        - `MovieDetail.test.tsx` and `MovieDetail.change.test.tsx`, which press the controls on a page drawn at jsdom's
          default width, the phone arrangement, open the pop-up first or set a desktop width with `mockViewport`. The
          Back cases in `MovieDetail.change.test.tsx` check focus against the destination film's own button.
          `FilmPageWriteRefresh.test.tsx` mounts `FilmPanel` itself at 1280px and is unchanged
        - The checks that find the bar's region at a phone's or a tablet's width move to the new form: in
          `MovieDetail.layout.test.tsx`, the controls rendered once and in order as the closed button; in
          `movie-detail.spec.ts`'s phone case, the button's place and size, and, open, the tiles in one row with the
          stars under them
    - [x] **5.4.b Build the button and its pop-up**
        - Centred under the overview, 12px below it, with `touchTarget`. Chakra's `Drawer` (bottom) below `md` and
          `Popover` from `md` (`min(360px, 100vw - 16px)`), around `FilmPanel` in its pop-up form: the title and year,
          the four tiles in one row, 48px stars, the notes
        - `rating-selection.spec.ts`'s touch case rates in the pop-up; `tracking-journey.spec.ts`'s touch case opens it
          before pressing Watchlist, and again to read Watchlist on its return to the film, its rating staying in the
          log dialog; checks that read the rating or a mark after a reload open the pop-up first; and the journey closes
          the sheet before it opens the navigation menu, on both visits; `phone-width.spec.ts` checks the button at
          360px, and opens the pop-up to check the controls inside the window. The phone case measures the button and,
          open, each tile at least 48 by 48px, and on its 844px screen the button's foot on the first screen. The film
          page's specs pass
        - `MovieDetail.controls.test.tsx` holds 29 cases. Against a typed, empty button 26 failed and one passed; with
          the focus returns also broken, all 29 failed. The name gives one star in the singular ("rated ½ star")
        - `FilmPanel` reads the width itself and owns the form, the pop-up and the notes. A layout effect that sees the
          width's form change saves a waiting rating through the stars' own `flush` (handed up by a ref), reads whether
          focus is inside the controls, closes the notes and the pop-up, and only then swaps the form. The stars'
          unmount still discards. `FilmControlsPopup` draws the sheet or the menu only while open, with the shared
          button as the menu's trigger by id, so crossing `md` never remounts it. Log closes the pop-up without
          returning its focus and opens the log dialog in the same update. The dialog's return resolves the controls'
          place when it closes, through the ref `FilmDetail` also hands `FilmLog`
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The phone case's
          check that nothing stays hidden after the sheet first matched the people rows' own inert arrows; it now
          looks for the sheet's marks on `body` and its children. A deliberate break of the button's centring and one
          of the focus move on crossing each failed it. The film page's eight specs pass (27 plus the corrected case)

- [x] **5.5 The director is under the title, and the writers and stars between rules — R8, R12, R13**

    **Goal:** Whatever the names' lengths, a visitor reads every name shown whole, and learns at the top of the page
    who directed the film.

    **Search terms:** "Director", "Directed by", "Writer", "Written by", "Stars", "Starring", `dl`, `dt`,
    `definition`, `FilmGlance`.

    - [x] **5.5.a Change `FilmGlance.test.tsx` and `MovieDetail.glance.test.tsx`**
        - The credit line under the title, before the title line, at every width: "Directed by", two directors and the
          count, none without a director; "Written and directed by" when the film's directors and writers are the same
          people, at most two, decided from the credits before any fitting, so the label holds at every width
        - From `md` the band: "Written by" with two writers and the count, left out when merged; "Starring" with three
          stars, never counted; each line left out when empty, the band when both are; none on phones
        - `MovieDetail.layout.test.tsx`'s order check finds the credit line, the title line and the band, at every
          width, where it found the "Director" term and the "Directed by" line
        - Seen failing against today's row and line
        - 17 of 27 failed first. `FilmCreditLines.test.tsx` replaces `FilmGlance.test.tsx`
    - [x] **5.5.b Build the credit line and the band**
        - From `md`, each line one line of whole names: whether a name fits is measured with the label, separators and
          count; names that don't fit join the count (writers, directors) or are left out (stars); the first stays, and
          when the label, it and any count don't fit, the line wraps between words. On phones the credit line wraps
          between names. Rules in `border-subtle-01` above and below the band. The at-a-glance row and its shortening go
        - The desktop case: the credit line and each band line one line of whole names, none cut. The phone case: the
          credit line under the title and no band. Widened to 800px, the writers' line leaves out a writer it names at
          1280px, counts them, and names them again when widened back. Measure the full film's writers at 800px first;
          only if none is left out, give the full film a writer whose name forces it, and rerun the cases that share it
          (criterion 8's longest name, the touch-desktop case, and 1280px's "Read more")
        - A case at 800px serves the full film with one person as its only director and writer, whose name fits the
          credit line alone but not after "Written and directed by"; the case measures both widths first, so it fails
          under a rule that only wraps a name too wide on its own. The credit line reads "Written and directed by",
          keeps the name whole and wraps between words, and the band has no writers' line
        - A second case at 800px makes two different people the full film's only directors and writers, each credited as
          both, the second too long to fit, so the credit line reads "Written and directed by" and the second becomes
          "+1". The first name is short enough that the label and it fit without the count and not with it, both widths
          measured first; the line keeps the name and wraps
        - `movie-detail.spec.ts`'s checks of the at-a-glance row (its groups, links and fit, at 1280px and 1024px)
          become the credit line's and the band's, keeping their width and whole-name checks; the phone case's director
          under the genres becomes the credit line under the title. The film page's specs pass
        - `FilmCreditLines.tsx` draws the credit line and the band. Each line from `md` fits by measuring its own
          `scrollWidth`, dropping one name at a time, and starts again from all names when its width changes or the
          fonts finish loading. The merged rule (`directorsAndWritersMatch` in `filmCredits.ts`) compares ids, before
          any fitting. The band is a section named "Film credits", which the tests use to find it
        - The full film's writers already leave one out at 800px and name both at 1280px, so the catalogue is unchanged
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. Four browser
          cases first missed the count: Playwright's text regex doesn't trim the count's leading space, so the pattern
          now allows it. A deliberate break of the count failed three cases, and one of the wrap failed the label case.
          The film page's eight specs pass (31 tests)

- [x] **5.6 Names are text, and the people rows take focus — R14, R18, R19**

    **Goal:** No name leads off the site, and a keyboard still scrolls each people row.

    **Search terms:** "opens TMDB", "/person/", `PersonLink`, `PersonCard`, the people rows' `link` locators, and
    `expectWholeCrewName`.

    - [x] **5.6.a Change `PersonLink.test.tsx`, `PersonCard.test.tsx`, `PeopleRow.test.tsx` and
      `MovieDetail.credits.test.tsx`**
        - A person's name as text with no link, mark or Tab stop, in the card, the credit line and the band; "More on
          TMDB" and "Full cast and crew" unchanged; each row's list focusable and named by its heading (jsdom can't
          scroll, so the browser checks the arrow keys). Seen failing against today's links
    - [x] **5.6.b Build it**
        - `PersonLink` becomes the one component that shows a person's name (renamed for what it does), with no
          address; `PersonCard` draws photo and name with no link; the list in `PeopleRow` takes `tabIndex={0}` and
          `aria-labelledby` its heading, and the reveal on a person's focus goes. The axe scans pass
        - The desktop case focuses each people row's list and presses the right arrow key: each list scrolls further.
          `movie-detail.spec.ts`'s check of a crew member's whole name finds the name as text, so its range and
          clipping checks (criterion 8) still run, and so does every check that finds a person by their link: the credit
          line, the band and the rows
        - 25 of 41 failed first, across the six changed files. `PersonName` (renamed from `PersonLink`, its test too)
          draws every person as a span; the rows' lists took the theme's inside focus ring, which code review later
          replaced with the ring token's 2px ring outside them. The merged-credit count case
          takes a slightly longer surname, since the names lost their mark's width
        - Built through the Codex `build` route; checked by its tests, its runs' records and the diff. The film page's
          eight specs pass (31 tests). With the list's tab stop removed, axe's `scrollable-region-focusable` failed
          three cases; with the arrow keys blocked, the desktop case failed on "ArrowRight scrolls the Cast list"

- [x] **5.7 A phone's people rows hold three people and part of a fourth — R14**

    **Goal:** The cast and crew photos on a phone sit as close as desktop's.

    **Search terms:** `peopleRowLayout`, the rows' gap and share of the next person, and counts of cards in view.

    - [x] **5.7.a Change `peopleRowLayout.test.ts`**
        - Below `md`: 8px between people and about a third of the next shown, three people and part of a fourth at
          360, 390 and 430px, each at least 92px. From `md`: unchanged. Seen failing against today's 16px and 0.4
        - 10 of 18 failed first, on the gap, the count at 360px and the narrowest row, once a `peopleRowGap` returning
          today's 16px let every case reach its assertions
    - [x] **5.7.b Build it in `peopleRowLayout` and `PeopleRow`**
        - The gap and the share of the next person by arrangement; the list's gap follows. The phone case at 390px and
          `phone-width.spec.ts` at 360px, on the full film and so on the local target only, count three whole people and
          part of a fourth in the cast row, measured in the browser, since the row's own padding and the page's leave
          the layout less than the window's width. The film page's specs pass
        - `peopleRowGap` gives 16px from `md` and 8px below, and the row's inline padding is half of it, so a phone's
          row is 24px less than its window. `expectThreePeopleAndPart` (in `e2e/people-rows.ts`) counts the cast row
          at its start. The 360px count runs as a phone (`isMobile`): a desktop window keeps the page's 15px scrollbar
          gutter (`App.css`), which leaves room for two people at 92px, while a phone's scrollbar overlays the page
        - Built here, not delegated. With today's layout put back, both browser counts failed; the film page's eight
          specs pass (32 tests)

- [x] **5.8 The amended decisions and the browser coverage are on record — R27**

    **Goal:** A reader learns why the page takes its three arrangements and its controls' two forms, without this plan.

    - [x] **5.8.a Rewrite ADR-060, still reading `Proposed`**
        - Renamed "Lay out the film page around a still, a credit line and people rows" (file and title), with the PRD's
          amended decisions: the band at every width, three arrangements, the facts' column, the credit line and band
          with whole names, the controls' panel and button with their pop-up and its forms, the stars at every width,
          names as text until person pages. Its text stands without planning history
        - ADR-048's status adds "Superseded in part by ADR-060 (the film page's panel in view when signed out)", and
          ADR-060's context cites it: below `lg` the controls are behind the button, which signed-out visitors still
          see
    - [x] **5.8.b Update the three accounts of browser coverage**
        - `TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` where they describe the
          film page's cases: the tablet width, the pop-up, the rows without links. markdownlint passes
        - Written through the Codex `write` route; checked by its report, a search of the ADR for planning vocabulary,
          and markdownlint on the five files (exit 0). ADR-060's Status reads "Proposed; Supersedes ADR-048 in part (the
          film page's panel in view when signed out)", and ADR-048's names ADR-060 in turn

- [x] **5.9 The pop-up's tiles and year follow the study — R22, D31**

    **Goal:** The open controls look as the study drew them: four tiles of one width, Log among them as an equal, and
    the year set back from the title.

    **Search terms:** "Log", "Review or log", the pop-up's title and year, the tiles' widths and variants in
    `FilmPanel`, and the phone case's checks of the open sheet.

    - [x] **5.9.a Change the phone case in `movie-detail.spec.ts`**
        - With the sheet open at 390px: the four tiles share one width (within 1px) and fill the sheet's row, measured
          against the heading's width; Log's background matches Like's; the year's color differs from the title's.
          Seen failing against the old tiles, with these four checks the case's only failures: widths 35px apart, the
          row 76px short, Log transparent, the year the title's color
    - [x] **5.9.b Build them in `FilmPanel` and `FilmControlsPopup`**
        - As the study drew them: below `lg` the tiles sit in a grid of four `minmax(0, 1fr)` columns, gap 8px (4px
          from `md`); each tile, Log included, is `subtle` with `px` 1, `py` 2, a 4px gap, `xs` labels and 20px icons;
          the title is semibold and the year `on-muted` at normal weight. The panel from `lg` is unchanged. Unit tests
          that find Log by its name still pass. The film page's specs pass
        - All in `FilmPanel` (the pop-up's heading is drawn there; `FilmControlsPopup` needed no change): one `tile`
          style set for the pop-up form spread on the marks and Log, the row a `Grid` below `lg` and the flex row it
          was from `lg`. Type check exit 0; the tracking and film page unit tests pass (14 files, 174 tests); the film
          page's eight specs pass (32 tests)

- [x] **5.10 A rating clears by a × with a mouse and by a second press on touch — R22, D30**

    **Goal:** Clearing a rating never moves the stars, and a touch screen shows no × at all.

    **Search terms:** "Clear rating", `LuX`, "Rating cleared", `onPointerValue`, `HalfStarRatingItem`, `discard`,
    `reversed`, `mockMovieSave`, the ×'s `touchTarget`; `rating-selection.spec.ts` (its "touch rating" run measures
    the × after the half-star save); `FilmRating.test.tsx`'s clear cases ("zero" and "Clear" clear the rating, and the
    three reversal cases). `MovieDetail.controls.test.tsx` has no clear case yet: 5.10.a adds them.

    - [x] **5.10.a Change `FilmRating.test.tsx` and `MovieDetail.controls.test.tsx`**
        - With a mouse (`mockViewport` with touch false): "Clear rating" only while there is a rating, and pressing it
          saves no rating once
        - With touch (touch true), the stars given real bounds by a stubbed `getBoundingClientRect` so presses land
          on a half: no "Clear rating" in the sheet at 390px or the panel at 1280px; a second press on the rated half
          or whole star sends one save, of no rating; the three reversal cases run for the second press too, with
          `reversed` true and false; a press on another value still saves it
        - A click with `detail` 0 on the checked star clears a whole-star rating and moves 3½ to 4, fresh and after a
          touch move over another half; with a star focused by the first positional press before the touch move, the
          stars' fill (`data-highlighted`, `data-half`) shows the saved value at each step of 3½ → 4 → cleared, seen
          failing with the touch-move guard taken out
        - A keyboard rating waiting to save (at 499ms), then a press that clears, and again a press with no position
          that moves it to another whole star: advancing past the timer, closing and crossing a breakpoint send only
          the press's own save. The keyboard taking the stars to zero still clears
        - Seen failing against today's ×
        - Built through the Codex build route. Every new case failed first: 17 unit failures before the build (the ×
          found on touch, a second press saving 7 or 8 instead of no rating, the waiting keyboard rating landing
          after the press); the fill case failed again with the touch-move guard taken out, and the third reversal
          case, which passed already, failed with the differing press blocked
    - [x] **5.10.b Build it in `FilmRating`**
        - The × positioned just past the stars' right end, out of their flow, so the stars stay centred on their own;
          `2xs` from `lg` and 48px below it through `touchTarget`; on the page while rated, hidden until the rating's
          area is hovered or holds focus by a style that keeps it in the Tab order and the accessibility tree; not
          rendered where `hover: none`
        - On touch, `FilmRating`'s `onClickCapture` on each star, which `HalfStarRatingItem` runs first, resolves the
          press: the half by `clientX` when it has a position, the whole star when it has none (`detail` 0 or no
          width). Either way it first discards a waiting keyboard rating; when the press equals the value the stars
          show, it saves no rating, and when it has no position and differs, it saves the whole star. It prevents the
          default
          and stops the event, so neither `HalfStarRatingItem` nor the rating group saves after it. A press with a
          position that differs goes on to `HalfStarRatingItem` as today. On touch, a touch moving over the stars
          doesn't set the rating group's hover value, so the fill never shows a value held over from it; a hovering
          mouse and a waiting keyboard rating still preview. `HalfStarRatingItem` and the log dialog are unchanged
        - `rating-selection.spec.ts`: a touch run at 1280px joins the one at 390px, finding the stars in the pop-up or
          the panel by width. Each touch run finds no × where it measured one; after the half-star save it taps the
          same half again and counts one save, of no rating, then reloads, waits for a visible and enabled group, and
          finds no star checked; it does the same for a whole star; at 390px, with the sheet open, it finds the
          "Rating cleared" status inside the notice region's live region. The 1280px touch run also rates 3½, then 4,
          then clears with a second press, finds Undo on the notice, presses it, waits for its save to succeed, and
          finds 4 checked and shown, and again after a reload. The
          mouse run at 1280px finds the × 24px inside the panel's box, the stars' box unchanged by its arrival, and the
          × hidden until the rating is hovered. Every mouse run, at 1280px (the panel), 360px (the sheet) and 800px
          (the menu), starts with focus outside the rating and no hover over it, tabs to the ×, finds it shown with a
          focus outline, and clears once with Enter; at 360px and 800px it also finds the × 48px inside the pop-up's
          box. If the open sheet hides the notice from the
          accessibility tree, stop and raise it. The film page's specs pass
        - `FilmRating` reads hover capability as `MovieCardActions` does, and grew by 27 lines: one `onClickCapture`
          resolves a repeated or positionless press after `discard()`, an `onPointerMoveCapture` stops touch moves
          before the rating group sees them, and the × is absolutely placed past the stars and revealed by
          `:hover`/`:focus-within`. The spec's six new cases all failed first (the × present on touch; opacity 1 at
          rest; the stars moving from 62px to 40px and the × 36px with a mouse). With the sheet open, the notice is
          found by role in its live region, so the sheet doesn't hide it. Full frontend unit suite 193 files, 4389
          tests; the film page's eight specs 36 tests
    - [x] **5.10.c Bring ADR-060 and the coverage accounts along**
        - ADR-060's rating paragraph says how a rating is cleared and why (D30). Where `TECHNICAL-OVERVIEW.md`,
          `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` describe `rating-selection.spec.ts`, they name the
          new runs and the clearing. markdownlint passes
        - ADR-060 gains a paragraph on clearing; markdownlint exit 0 on the four documents

- [x] **5.11 The panel's marks are tiles, as the study drew them — R22, D31**

    **Goal:** On desktop the three marks share the panel's row equally, each its icon over a small label with room on
    every side, as the pop-up's tiles are.

    - [x] **5.11.a Change the desktop case in `movie-detail.spec.ts`**
        - At 1280px with a mouse: the three marks share a row and one width (within 1px), and fill the panel's row,
          measured against "Review or log"; each mark's icon sits at least 4px inside its top and its name at least
          4px inside its foot. "Review or log" stays 40px tall, the check it shared with the marks before
        - Seen failing against the old marks, with these the case's only failures: widths 35px apart, the row 2px
          short, each icon 0.25px inside its top and each name 1.75px inside its foot
    - [x] **5.11.b Give the panel's marks the pop-up's tile style in `FilmPanel`**
        - The row is a grid of three `minmax(0, 1fr)` columns from `lg` and four below, gap 4px from `md`; one `tile`
          style (now holding the column direction and line height too) goes on the marks at every width and on Log
          only in the pop-up, so the pop-up is unchanged. The panel's marks are about 65px wide and 55px tall, with
          `xs` labels and 20px icons; the study's are about 62px tall
        - Type check exit 0; the unit tests related to `FilmPanel` pass (18 files, 236 tests); the film page's eight
          specs pass (36 tests)

### **Phase 6:** Verification

- [x] **6.1 Verify the work** (load `archive-completed.md` § 1: criteria validation and verification review, for
  criteria 4 to 6, 8, 9, 11, 13, 15 to 18, 22 and 23)
    - Each criterion is marked under Success Criteria with its evidence; 21 is proven on staging in 6.5. The full run
      at `b4e87f5f` passed: frontend unit tests (193 files, 4398 tests, arc-offload run `ea8e631e`), ESLint
      (`9509305d`), the type check (`da70c2bf`), contrast (`a6a4dbd7`), markdown lint, ruff, pyright, the browser
      suite (103 passed, 1 skipped: the policy check that runs only against a deployed site; `2f3b9f46`) and the
      backend suite (2092 passed)
    - The first walk found 16 and 22 unmet, closed by 6.2; one independent review of the whole unit, closed by 6.3;
      and one fix check of 6.3's fixes, closed by 6.4
    - By hand, with the sheet open at 390px: the notice's Undo was reachable by touch, not by keyboard, and covered
      the sheet's tiles; 6.2 lifts notices above the sheet, and Escape, Alt+T and Tab reach Undo
    - By hand, the back link at 1280px signed in: drawn as a pill in 2 of 5 full-page screenshots, never in 20 viewport
      captures, its computed style correct throughout; the cause was not found, and it is captured for later

- [x] **6.2 Close what verification found — R22, D32; criteria 16 and 22**

    **Goal:** The notices clear the open sheet's controls, and the page's specs check what criteria 16 and 22 name.

    - [x] **6.2.a Add the checks**
        - `rating-selection.spec.ts`, the touch run at 390px: with the sheet open, the "Rating cleared" notice's foot
          comes to rest at or above the sheet's top, polled while it slides in. Seen failing against the old placement,
          its foot at 820px over the sheet, and again with the old offset put back
        - `movie-detail.spec.ts`, the phone case: at 390px the tagline above the overview and the facts list below the
          controls' button; widened to 800px the credits band shown (a soft check) and the button under the overview;
          the menu opened at 800px and checked as the sheet is, by one `expectPopUpTiles` helper for both: four tiles
          in a row of one width filling it, Log drawn as the marks are, the year muted. These held already; three runs
          against narrow breaks, restored after, saw each fail: the tagline after the overview, the facts in the
          overview's row, the button in the title's row on tablets, the band left out below `lg`, the pop-up's columns
          as wide as their labels or two to a row, Log's fill and the year's tone
    - [x] **6.2.b Lift the notices above the open sheet**
        - `FilmControlsPopup`'s sheet sets `--open-sheet-height` on the document from a `ResizeObserver` while open
          and removes it when it closes; `toaster.tsx` exports the property's name, and the default toaster's foot
          offset is the larger of the footer's height and the sheet's, plus its gap. By hand at 390px the notice comes
          to rest 16px above the sheet, its Undo takes a tap without closing the sheet, and from the keyboard Escape,
          Alt+T and Tab reach it; the property reads the sheet's 182px while it is open and is gone after Escape
        - Code review found a notice from the tablet's menu over its stars, then in short windows over its button,
          and R22 and D32 were amended: the open pop-up now reports its place, the menu measured with its button
          and again as it is placed, and the default toaster sets its foot from it with its notices' stacked height,
          on a side where they fit clear of the pop-up and the bar, the roomier when both do; where neither does,
          they give up their usual foot, their gap, the bar and the button in turn, and cover the menu only where no
          place beside it holds them, as little as they can
        - The three accounts of browser coverage name the new tablet checks and the panel's mark tiles
        - Type check exit 0; the unit tests related to the change pass (110 files, 1523 tests); the film page's eight
          specs pass (36 tests); markdownlint passes on the changed documents

- [x] **6.3 Close what the independent review found — R1, R5, R10, R12, R22, § 7; criteria 4, 15 to 18 and 22**

    **Goal:** Long words and blank texts keep the page's width and rows, and each clause the review found checked at one
    width, form or direction only is checked where the criterion names it, by a check seen failing against a break.

    - [x] **6.3.a The texts: tests first**
        - A browser case at 390px: a tagline of one unbroken 66-character word leaves the page no wider than its body,
          and a tagline and overview of spaces leave the same space above the controls' button as none: a browser
          case, since jsdom can't measure the gap. Against the old code both failed; a long word in the overview
          already wrapped, so only the tagline changed
        - `FilmOverview`'s tagline wraps anywhere, as the title and names do; `FilmDetail` trims the tagline and the
          overview before deciding what shows
    - [x] **6.3.b The checks**
        - `movie-detail.spec.ts`: the credit line under the title at 1280px; the sheet's five stars, and both rows'
          arrows each way at 1280px with touch, among the touch targets, the arrows by one helper shared with 800px;
          at 800px, widened from the phone, the writers' line naming one writer and counting two, and the back link
          keeping its full name with its label hidden; the sheet on the window's foot and as wide as it, and the menu
          against its button and narrower than the window
        - `rating-selection.spec.ts`: a touch clear's save held while no star is checked or filled, at 390px and
          1280px; at 1280px the pointer leaves the stars before the reload, Tab reaches "Clear rating" before any
          hover, and hover is checked after
        - Unit tests: the overview opened at 390px still open on the return from 1280px; Tab through the whole page at
          390, 800 and 1280px never stopping on a credited name or anything around one; the marks' icons at 1280px
          as at 390px; the stars dimmed in the open sheet and menu when signed out
        - Seen failing against breaks, each restored after: in one unit run, the overview remounted on crossing `md`,
          a Tab stop on each credited name, the panel's icons always outlined, and the pop-up's stars undimmed; in
          browser runs, the credit line above the title, 32px sheet stars, small arrows, the back link's label from
          `md`, a clear shown only once its save returns, and on desktop "Clear rating" shown on Tab only after a
          hover (run `d15bd00a`); the sheet at the window's top and the menu drawn as a sheet (`cf1223bd`); a band
          that can't fit its names when it first shows, which the 1280px writers' case also caught (`ce095002`); a
          sheet 300px wide, and the link renamed at tablet widths only, under which the hidden label alone still
          passed (`5a40a3e5`)
        - The menu's tile checks from 6.2 failed once on clean code, by 1.9px: they measured the menu while its opening
          animation scaled it. A probe read the menu 348px wide during it and 360px at rest, and the sheet's foot at
          995px while it slid in and 844px at rest. Both openings now wait for their finite animations to settle
          before measuring; the phone and tablet case then passed eight runs of eight (`ac05b56a`), where it had
          failed three of five
        - The three accounts of browser coverage name the new checks
        - ESLint and the type check pass; the unit tests related to the change pass (17 files, 212 tests); the film
          page's eight specs pass (37 tests, run `53181be5`); markdownlint passes on the changed documents

- [x] **6.4 Close what the fix check found — R8, R13, R22; criteria 15, 16 and 22**

    **Goal:** The desktop credit line, the writers' return to desktop and the pop-ups' place across the window are
    checked as the requirements place them, and the film page's specs find by role, label or text what they found by
    CSS or XPath.

    - [x] `movie-detail.spec.ts`: at 1280px the credit line ends above the year; the phone case widens on to 1280px and
      finds both writers named again; the sheet starts at the window's left edge, and the menu sits under its button,
      across its middle, 360px wide (or the window less 16px) and inside the window. Seen failing against breaks, each
      restored after: the credit line below the year, the sheet 75px off the left edge and the menu to the button's
      right (run `b64e111f`); the menu 300px wide and moved 250px right (`8446701a`); one writer at desktop widths
      (`56eeeff8`)
    - [x] The CSS and XPath lookups replaced: the title block by its heading, which shares its left, right and top
      edges, so the blank-row gap is measured from the heading in both loads; the pop-up's title by its text; the
      facts list by the bounds of its terms and definitions; the notice region's live setting read from it; the held
      stars' fill read from each star; the merged credit found on the page and checked absent from the band. A probe at
      390, 800 and 1280px measured the new lookups' edges against the old ones'. Seen failing in their new form: the
      blank-row gap against untrimmed texts and the held stars' fill against stars left filled (`c1c02623`,
      `7214633a`). The closed sheet's scroll-lock check, a CSS read of the page's body, is gone: the button found by
      its role and focused, and the page scrolling, check it. A page left hidden after the sheet closed failed at that
      focus (`b484ca54`); a scroll lock left on passed a programmatic scroll (`ac7450a6`), so the page is now scrolled
      by the wheel, which failed against it (`6f352056`). The decorative still is still found by its source in the
      image fixture module, which the rule exempts
    - [x] Two DOM queries inside `evaluate()` from earlier tasks, found in the same sweep, replaced: the credit
      line's clipping is read from its label, names and count found by text, a clip inside a wrapper also crossing
      the line's edges, which the line already checks; the merged credit's measure clones the name found by text
      instead of climbing from it to its line. The clipping check failed against a name clipped to 40px (`8a4642a5`);
      the measure matched the old one exactly in both merged cases (`44234bea`). The panel mark's icon was still found
      inside the mark, being decorative and hidden from assistive technology; code review later replaced that with a
      range over the mark's contents, which reads the same room
    - [x] The three accounts of browser coverage name the new checks
    - [x] ESLint and markdownlint pass; the film page's eight specs pass (37 tests, run `6b42d5db`); on the final
      files, the type check (`46b3c7a6`), the two changed specs (17 tests, `2b4b02af`; the film page spec again after
      the two DOM queries, 11 tests, `fed2f85f`) and the case that scrolls by wheel four times over (`abcc89ce`)

- [x] **6.5 Prove criterion 21 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** The page is shown to work with real films, real images and the deployed Content Security Policy, with the
    evidence recorded beside the criterion.

    - [x] Merge `c2b793e4` (PR #338) passed `main`'s CI, deployed staging and passed its staging smoke in run
      50347127476
    - [x] Signed out in Chromium at 390, 800 and 1440px on staging: Dune: Part Three (2026, TMDB 1170608), Seven
      Samurai (1954, 346) and Nanook Taxi (1977, 473367, no still). Every image the film has came from TMDB's image
      host, 25, 27 and 2 at each width, one response each and every one a 200, with no failed request and no Content
      Security Policy violation or console report; the page's other images are the app's inline logos
    - [x] Dune and Seven Samurai show their still in the band under the bar, 180, 260 and 338px tall at the three
      widths. Nanook Taxi has no area for one: its back link sits on a row of its own (81 to 129px at 390px) above the
      poster (from 145px), and at nine points across the poster the topmost element is the poster
    - [x] "More on TMDB" and "Full cast and crew" opened the film's TMDB page and its cast page in a new tab at every
      width, each titled with the film's name and year
    - [x] The privacy policy there reads "Effective: December 18, 2026", the day of the merge

## Implementation Notes

- **Start from `main` as it is then.** It already changes `PrivacyPolicy.tsx` and adds `frontend/src/theme/`'s
  `touch-field-text.ts`, which 1.1's `touch-target.ts` sits beside
- **Work in progress elsewhere:**
    - `main` was merged in again at `2274ae2e`, on the Owner's yes. Its `retried-log.spec.ts` (PR #315) and
      `entry-like.spec.ts` press the film page's button at 1280px, and took 3.1's rename "Review or log" in the merge;
      both branches change `PrivacyPolicy.tsx`, which keeps both changes, dated the merge day
    - The film cards' redesign on `technical/film-cards`, being built, keeps the three marks' icon pairs in
      `frontend/src/components/movie/markIcons.ts` and hasn't touched `FilmPanel`. 5.2 uses the same pairs; whichever
      lands second keeps one map. It also draws Home's large card through `HeroArtwork` with its own rule for the
      still's sources: whichever lands second adds its rule to `sources` as another value, not a second input
    - Run `node scripts/worktree.mjs overlap` on the shared files before the build and before the merge
- **On the day of the merge,** set the privacy policy's effective date to that day, before the last CI run
- **Callers follow their markup.** Before a task changes code, it searches the unit tests (`frontend/src/` and
  `frontend/tests/`) and the browser specs and their helpers (`frontend/e2e/`) for its search terms: the names, texts
  and locators of what it removes, renames or moves. Every hit is updated in that task to check the same thing on the
  new page, or removed with its reason in the task's record. The callers a task names are those known when it was
  planned; the search finds the rest
- **"The film page's specs"** are the eight that open it: `movie-detail`, `back-to-results`, `search-suggestions`,
  `tracking-journey`, `rating-selection`, `library`, `page-width` and `phone-width`, and since `main`'s merge at
  `2274ae2e`, `retried-log` and `entry-like`. Every task that changes the page runs them all, one run at a time in a
  checkout
- **The design studies** for the amendment named "three arrangements" were throwaway changes, never committed; Phase 5
  builds from the PRD, not from them
- **New page tests go in new files.** `MovieDetail.test.tsx` is 918 lines, past the size at which the testing strategy
  splits a file
- **A test must be able to fail for what it checks:**
    - A new module's or input's first run reaches an assertion. The step that writes its tests adds the module, or
      declares the input, in a typed, empty form, since a missing import or a type error proves nothing
    - When a test passes before its code exists, as one that something doesn't change often does, it is seen to fail
      against a narrow break of what it protects, restored after
- **The crossing tests can fail in jsdom.** With the real `FilmPanel` and `EntryDialogHost`, the parts that move keep
  focus and an opened overview across `md` and `lg`, in both directions. The controls, rebuilt at `lg` from 5.4, save a
  waiting rating once, close an open note, move focus and keep the dialog's return as R3 gives it; each is lost when
  the rebuild isn't handled
- **jsdom has no layout and applies no media queries.** It can check order, names, sources and state. Sizes, overlap,
  cut text and touch targets are checked in the browser
- **Wait for fonts before measuring text** in a browser case: the app's fonts load after the first text is drawn

## Success Criteria

### Implemented

- [~] 1. **Desktop.** In `movie-detail.spec.ts` at 1280px, once the still, the poster and a photo have decoded: the
  still's edges are the page body's, the poster overlaps its foot, the at-a-glance row is one line and names the
  fixture's directors, writers and stars, "Read more" doesn't show, and the page is no wider than its body. The band is
  300px tall there, 375px at 1600px and 440px at 2560px. (R1, R2, R5, R10, R12, R26) _Replaced by 15 (amendment of
  2026-12-11, three arrangements)._
- [~] 2. **Phone.** In `movie-detail.spec.ts` at 390px on a 3x screen, once the same images have decoded: the still is
  whole, has the page body's edges and is the `w1280` image by its `currentSrc`; nothing overlaps it; the director sits
  under the genres; the genres run onto a second line and stay inside the title block; the action bar comes before the
  tagline; each control § 7 lists that shows at this width is at least 48px wide and 48px tall; and the page is no wider
  than its body. "Read more" shows, and goes when the same loaded page is widened to 800px, where the people rows'
  arrows are measured the same way. `phone-width.spec.ts` shows the page no wider than its body at 360px. At 1280px with
  touch input, the controls § 7 lists that show there are also at least 48px wide and 48px tall. (R1, R2, R6, R8, R10,
  R13, R20, R22, R26, § 7) _Replaced by 16 (amendment of 2026-12-11, three arrangements)._
- [~] 3. **Order.** Tests show the document's order at each width as R3 gives it, with one `h1` and one action bar.
  Crossing `lg` in each direction keeps focus on a focused "More on TMDB", and an overview opened in the narrow layout
  is still open on the return to it. (R2, R3, R8) _Replaced by 17 (amendment of 2026-12-11, three arrangements)._
- [x] 4. **What's missing.** Component tests show the page for a film with no still, a still that fails, no poster, a
  poster that fails, no tagline, no overview, no cast, no crew, and no date, runtime, certificate, genres, languages or
  studios: no empty label, stray bullet, printed 0 or gap where each would be. (R7 to R10, R12 to R14, R21) _Met:
  `MovieDetail.glance.test`, every part absent at each width; `FilmDetail.images.test`, stills and posters absent or
  failing; `FilmOverview.test`, `FilmTitleBlock.test`, `FilmFacts.test`, `FilmCreditLines.test` and `PeopleRow.test`,
  each part left out; blank texts take no row in `movie-detail.spec.ts`'s phone case._
- [x] 5. **Facts once.** A test shows the runtime, the certificate, each language and each studio once in the page, with
  three languages and three studios named and the rest counted. (R8, R9) _Met: `MovieDetail.facts.test` and
  `FilmFacts.test`._
- [x] 6. **Credits.** Tests of the credit function show a blank name left out; a person repeated in a group shown once;
  a blank or repeated director taking neither a place nor a count; each job name in R11 in its group; a person in two
  groups joined and placed by R11's table, even when the payload gives the later group first; three stars with no count;
  and 20 cast. (R11, R12, R15, R16) _Met: `filmCredits.test`._
- [~] 7. **People links.** Tests show every person in both rows, the at-a-glance row and the director line linking to
  their TMDB address, and R19's two film links to theirs, each in a new tab with its `rel` and an accessible name that
  says so; and one Tab stop for each person in a row, and for the back link. (R5, R18, R19) _Replaced by 18
  (amendment of 2026-12-11, three arrangements)._
- [x] 8. **Rows.** Tests show arrows only on edges with more, from `md` up only; each arrow moving by the number in
  view; and initials for a person with no photo and for one whose photo fails. The desktop and phone cases show the
  fixture's longest name on more than two lines in the crew row, with none of it cut. Next Up's and Favorites' own tests
  pass unchanged. (R14, R17) _Met: `PeopleRow.test` and `PersonCard.test`; the crew row's longest name in
  `movie-detail.spec.ts`'s desktop and phone cases; Next Up's and Favorites' tests unchanged and passing._
- [x] 9. **Overview and a change of film.** Tests show "Read more" only when the text is cut, its two states, and the
  text cut again for the next film; a still that failed for one film is tried for the next. In `movie-detail.spec.ts` at
  1280px, a film opened from partway down the results opens at its top. Then, with the page scrolled down and both
  people rows scrolled, choosing a film already read from the search suggestions opens it at its top, with both rows at
  their first person. Choosing the film already shown, from partway down its page, changes the address and leaves the
  page where it is. `back-to-results.spec.ts` passes unchanged. (R4, R10) _Met: `FilmOverview.test` and
  `MovieDetail.overview.test`; `FilmDetail.images.test`, a failed still tried for the next film;
  `MovieDetail.change.test`; `movie-detail.spec.ts`'s film navigation case; `back-to-results.spec.ts` unchanged and
  passing._
- [~] 10. **The bar.** Tests show "Review or log" opening the dialog for this film, the region's name with no visible
  heading, the signed-out and locked notes, and focus returning to the button after the only entry is deleted. Crossing
  `lg` in each direction keeps focus on a focused mark, keeps an open note, saves once a keyboard rating that was still
  waiting to save, and leaves an open dialog returning focus to the bar's button. Going Back to a film already read,
  with a dialog open from the bar or from the log's Edit button, doesn't focus that film's button.
  `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass. (R3, R22) _Replaced by 19 (amendment of 2026-12-11,
  three arrangements)._
- [x] 11. **Image sources.** Tests show the wide layout's sources as R20 gives them, and Home's hero with the sources it
  has today. (R20) _Met: `HeroArtwork.test` and `FilmDetail.images.test`._
- [~] 12. **Keyboard and accessibility.** The scans in `movie-detail.spec.ts`, in both color modes, and in
  `phone-width.spec.ts` pass with no new baseline entry. Checked by hand at 1024px and 1280px with the fixture's long
  names: tabbing through the at-a-glance row shows each name's whole focus outline. Checked by hand at 800px, and at
  1280px with touch input, signed in on a rated film with a long overview: "Clear rating" and "Read more" are each at
  least 48px wide and 48px tall. (R12, R19, § 7) _Replaced by 20 (amendment of 2026-12-11, three arrangements)._
- [x] 13. **The policy and the documents.** The privacy policy names cast and crew photos. The new ADR is among the
  numbered ADRs. `TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` describe the new
  browser coverage. (R24, R27) _Met: the privacy policy names photos of the cast and crew; ADR-060 is among the ADRs;
  the three documents describe the browser coverage, through task 6.4._
- [x] 15. **Desktop.** In `movie-detail.spec.ts` at 1280px, once the still, the poster and a photo have decoded: the
  still's edges are the page body's, and the poster overlaps its foot; the credit line sits under the title; the band's
  "Written by" and "Starring" lines are each one line of whole names, naming the fixture's writers and stars as many as
  fit; the controls' panel sits under the poster, the overview in the middle column and the facts list in the right, its
  top level with the tagline's; "Read more" doesn't show; and the page is no wider than its body. The band is 300px tall
  there, 375px at 1600px and 440px at 2560px. (R1, R2, R5, R10, R12, R13, R22, R26) _Met: `movie-detail.spec.ts`'s
  desktop case, the credit line ending above the year since task 6.4._
- [x] 16. **Phone and tablet.** In `movie-detail.spec.ts` at 390px on a 3x screen, once the same images have decoded:
  the band is 180px tall with the page body's edges, and its still is the `w1280` image by its `currentSrc`; the poster,
  124px wide, overlaps its foot beside the title block; the credit line sits under the title and there is no credits
  band; the title is 24px; the genres run onto a second line and stay inside the title block; the tagline, the overview,
  the controls' button and the facts list follow in that order, and on a screen 844px tall the button's foot is on the
  first screen; the cast row shows three people and part of a fourth; each control § 7 lists that shows at this width is
  at least 48px wide and 48px tall; and the page is no wider than its body. "Read more" shows. Widened to 800px, the
  same loaded page takes the tablet arrangement: a 260px band, the title still 24px, the poster 180px wide with the
  facts list under it, the credits band, and the button under the overview; "Read more" still shows; the writers' line
  leaves out a writer that it names at 1280px, counting them, and names them again when the window is widened back; and
  the people rows' arrows are measured as the controls were. `phone-width.spec.ts` shows the page no wider than its body
  at 360px, and on the full film the cast row showing three whole people and part of a fourth. At 1280px with touch
  input, the controls § 7 lists that show there are also at least 48px wide and 48px tall. (R1, R2, R5, R8, R10, R12 to
  R14, R20, R22, R26, § 7) _Met: `movie-detail.spec.ts`'s phone case through 800px and back to 1280px (tasks 6.2 to 6.4)
  and its wide touch case, and `phone-width.spec.ts`._
- [x] 17. **Order.** Tests show the document's order in each of the three arrangements as R3 gives it, with one `h1` and
  the controls rendered once. Crossing `md` and `lg` in each direction keeps focus on a focused "More on TMDB", and an
  overview opened on a phone is still open on the return to it. (R2, R3, R8) _Met: `MovieDetail.layout.test`, the order
  at each width and, resized across `md` and `lg`, focus on More on TMDB and an opened overview; `FilmTitleBlock.test`,
  the only `h1`; `MovieDetail.overview.test`, the overview kept open from 800px and 390px since task 6.3._
- [x] 18. **People as text.** Tests show no person as a link or a Tab stop, in either row, the credit line or the band,
  and R19's two film links to their TMDB addresses, each in a new tab with its `rel` and an accessible name that says
  so; one Tab stop for the back link, named by its full label at every width while it shows the arrow alone below `lg`;
  and each people row's list taking focus by its heading's name. In `movie-detail.spec.ts` at 1280px, each people row's
  list, focused, scrolls further on a press of the right arrow key. (R5, R14, R18, R19) _Met: `PersonName.test`,
  `PeopleRow.test`, `TmdbLink.test`, `MovieDetail.credits.test`, `BackToCollectionLink.test` and
  `MovieDetail.glance.test`, Tab passing no credited name since task 6.3; the rows' arrow keys in
  `movie-detail.spec.ts`._
- [~] 19. **The controls.** Tests show:
    - From `lg`, the panel: the region "Your film" with no visible heading, the three marks with their outlined and
      filled icons, the stars, and "Review or log" opening the dialog for this film.
    - Below `lg`, the button: its marks and stars or "Mark, rate or log", its name in words and `aria-expanded`; a sheet
      below `md` and a menu from `md`, each a dialog named "Your film" holding the title and year, the four tiles and
      the stars; focus on the first mark when it opens; a mark keeping it open; Log closing it and opening the dialog;
      and Escape closing it and returning focus to the button.
    - At both, × clearing a rating; the stars dimmed when signed out, and the sign-in note on a press; the locked note;
      and focus returning to the controls' place after the only entry is deleted.
    - With the pop-up open, crossing `md` in each direction and `lg` upward closes it, saves once a keyboard rating that
      was still waiting to save, and moves focus as R3 gives it; crossing `lg` downward from desktop does the same for a
      rating waiting in the panel, a note open in it and focus inside it; and crossing `lg` upward from a tablet moves
      focus on the closed button to the panel's first mark. With the log dialog open from the controls or the log's Edit
      button, from either side of `lg`, crossing it leaves the dialog open, and closing it returns focus as R3 gives it.
      Going Back to a film already read, with a dialog open from the controls or from the log's Edit button, doesn't
      focus that film's controls.
    - `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass, their touch cases opening the pop-up. (R3, R22)
      _Replaced by 22 (amendment of 2026-12-14, clearing a rating)._
- [~] 20. **Keyboard and accessibility.** The scans pass with no new baseline entry: in `movie-detail.spec.ts`, the
  desktop case's at 1280px in both color modes, and the phone case's at 390px and again at 800px in the color mode the
  page opens in; and `phone-width.spec.ts`'s at 360px, in that mode too. Checked by hand, signed in on a rated film with
  a long overview: at 800px the controls' button, "Read more", and "Clear rating" in the open pop-up; at 1280px with
  touch input the panel's marks, "Review or log", "Clear rating" and "Read more"; each at least 48px wide and 48px tall.
  (R14, R19, R22, § 7) _Replaced by 23 (amendment of 2026-12-14, clearing a rating)._
- [x] 22. **The controls.** Tests show:
    - From `lg`, the panel: the region "Your film" with no visible heading, the three marks with their outlined and
      filled icons, the stars, and "Review or log" opening the dialog for this film.
    - Below `lg`, the button: its marks and stars or "Mark, rate or log", its name in words and `aria-expanded`; a sheet
      below `md` and a menu from `md`, each a dialog named "Your film" holding the title and its muted year, the four
      tiles one width each with Log drawn as the marks are, and the stars; focus on the first mark when it opens; a mark
      keeping it open; Log closing it and opening the dialog; and Escape closing it and returning focus to the button.
    - Clearing a rating. With a mouse, "Clear rating" is there only while there is a rating; the stars' box doesn't move
      when it appears; it shows on hover, and in each form on Tab before any hover, with a visible focus outline, and
      Enter on it clears; it is 24px inside the panel's box at 1280px, and 48px inside the pop-up's box in the sheet at
      360px and the menu at 800px. With touch input, in the sheet at 390px and in the panel at 1280px, there is no
      "Clear rating", and a second press on the rated half or whole star sends one save, of no rating; the stars show it
      at once, and after a reload no star is checked. A first rating cleared at once is taken back; a replacement rating
      cleared shows "Rating cleared" with Undo, which restores it; with the sheet open the notice stays exposed in its
      live region. A press with no position on the checked star clears a whole-star rating and moves 3½ up to 4, after
      an earlier touch on the stars too. A keyboard rating waiting to save when a press clears is never saved. A press
      on another value still saves it, and the keyboard taking the stars to zero clears.
    - At both, the stars dimmed when signed out, and the sign-in note on a press; the locked note; and focus returning
      to the controls' place after the only entry is deleted.
    - With the pop-up open, crossing `md` in each direction and `lg` upward closes it, saves once a keyboard rating that
      was still waiting to save, and moves focus as R3 gives it; crossing `lg` downward from desktop does the same for a
      rating waiting in the panel, a note open in it and focus inside it; and crossing `lg` upward from a tablet moves
      focus on the closed button to the panel's first mark. With the log dialog open from the controls or the log's Edit
      button, from either side of `lg`, crossing it leaves the dialog open, and closing it returns focus as R3 gives it.
      Going Back to a film already read, with a dialog open from the controls or from the log's Edit button, doesn't
      focus that film's controls.
    - `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass, their touch cases opening the pop-up below `lg`.
      (R3, R22) _Met: `FilmPanel.test`, `FilmRating.test` and `MovieDetail.controls.test`; `movie-detail.spec.ts`'s
      sheet and menu, placed and tiled (tasks 6.2 to 6.4); `rating-selection.spec.ts`, the clear shown while its save is
      held and Tab before hover since task 6.3; and `tracking-journey.spec.ts`._
- [x] 23. **Keyboard and accessibility.** The scans pass with no new baseline entry: in `movie-detail.spec.ts`, the
  desktop case's at 1280px in both color modes, and the phone case's at 390px and again at 800px in the color mode
  the page opens in; and `phone-width.spec.ts`'s at 360px, in that mode too. Checked by hand, signed in on a rated
  film with a long overview: at 800px with touch input the controls' button, "Read more", and the open pop-up's
  tiles; at 1280px with touch input the panel's marks, "Review or log" and "Read more"; each at least 48px wide and
  48px tall. (R14, R19, R22, § 7) _Met: the scans pass with `axe-baseline.ts` unchanged. Measured with touch emulation
  at the verified head, not on a device: at 800px the controls' button 167×48, "Read more" 104×48 and the pop-up's tiles
  79×57; at 1280px the panel's marks 65×57, "Review or log" 204×48 and "Read more" 104×48._

### Proven live

- [~] 14. **On staging after the merge,** three real films (one recent, one older, and one with no still) are opened at
  a desktop and a phone width. Every image the film has loads from TMDB, with nothing blocked by the Content Security
  Policy, and a person's link, "More on TMDB" and "Full cast and crew" each open the right page. The first two show
  their still. The third has no area for one: the back link is on a row of its own and the poster overlaps nothing. The
  privacy policy there gives the date of the merge. (R5 to R7, R18 to R21, R24) _Replaced by 21 (amendment of
  2026-12-11, three arrangements)._
- [x] 21. **On staging after the merge,** three real films (one recent, one older, and one with no still) are opened at
  a desktop, a tablet and a phone width. Every image the film has loads from TMDB, with nothing blocked by the Content
  Security Policy, and "More on TMDB" and "Full cast and crew" each open the right page. The first two show their still
  in the band. The third has no area for one: the back link is on a row of its own and the poster overlaps nothing. The
  privacy policy there gives the date of the merge. (R5, R7, R19 to R21, R24) _Met: 6.5, after merge
  `c2b793e4` deployed in run 50347127476; Dune: Part Three, Seven Samurai and Nanook Taxi at 390, 800 and 1440px._
