# Task List: Page Loading and the Footer

**PRD:** `prd-loading-and-footer.md`
**Created:** 2026-12-28
**Branch:** `technical/loading-and-footer`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-29

## Overview

**Purpose:** Make every page open in one step, with nothing jumping or popping in, and give the site a small, finished
footer.

## Scope

### Will Do

- Put the footer on one line, or two short rows below `lg`, with quiet controls and TMDB's logo and notice
- Keep the back-to-top button clear of the footer at the end of Explore, and notices clear of it on every page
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

- [x] **1.1 The footer has its new rows, words and quiet controls — R35, R36, R37, R39, R40, R41**

    **Goal:** A visitor finds the same links, controls and TMDB notice in a footer less than half as tall.

    - [x] **1.1.a Bring the responsive finish in, and check these tasks against it**
        - `technical/responsive-finish` is merged in from its branch at `e6cea31d`, ahead of its own merge to `main`.
          The Implementation Notes say how its later changes come in
        - Its five commits since these tasks were written touch 13 files they name. No task is wrong for it, and every
          file and symbol named is still there. 2.3.a gains a helper, and 2.7.b a line on Home's large card, which now
          grows with its text
        - Neither small fix of the PRD's § 6 had merged, then or by the end, so 3.3 and 4.2 are built without them

    - [x] **1.1.b Write the component tests**
        - `Footer.test.tsx` covers the words, the two links, the notice, the logo as an unlinked image 12px tall, and the
          order Tab follows. `ThemeSelector.test.tsx` covers each palette's short name on the button, its full name for
          a screen reader and the full names in the menu. `App.test.tsx` finds the links by their new names

    - [x] **1.1.c Write `frontend/e2e/footer.spec.ts`, local only, and change the specs that name the footer's parts**
        - The rows either side of `lg`, the fit from 320px to 1920px and the 48px press areas run at 12, 16 and 24px
          text. The height in each palette and the edges against the page's run at 16px, the size criterion 17's limits
          are for
        - The five specs that find the footer's parts by name take its new words. `legal-pages.spec.ts` and
          `press-areas.spec.ts` no longer hide the debug links, which now fit a 320px window
        - `phone-fold.spec.ts` turns its phone in a window 300px tall instead of 340px: with the shorter footer, the
          empty History page no longer scrolled far enough to fold the bars

    - [x] **1.1.d Build the footer**
        - `Footer.tsx` has R35's rows: 61px tall at 1280px and 95px at 390px, in every palette. Its links and buttons keep
          their size and take a finger through `pressArea`, with room between them so that no two areas overlap
        - `Theme` gains `shortLabel`, given in each of the five palettes. `ThemeSelector.tsx` shows it, and is named by
          the full one
        - The palette button animates its colors alone. With the recipe's `all`, its text and padding took 0.2 s to change
          size at `lg`, and the controls wrapped onto a row of their own meanwhile
        - `ColorModeButton`'s look comes from the footer's props, and its box before it is ready takes the size it is
          given. The debug page's button is unchanged

- [x] **1.2 The footer's decision and rows are written down — R42**

    **Goal:** Someone changing the footer later can see what TMDB asks of it, and why its logo is no link.

    - [x] **1.2.a Write ADR-082, reading `Proposed`**
        - The one line, what TMDB's rules ask of its logo and notice, and why the logo leads nowhere (D9). ADR-052 still
          covers the two legal links

    - [x] **1.2.b Bring the documents up to date**
        - `strategy-layout-tokens.md` gives the footer's rows and heights beside its `footer-height` token, which only
          the layout debug page reads
        - `footer.spec.ts` is in the lists of browser specs in `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
          `strategy-testing-methodology.md`

- [x] **1.3 Check the footer at every width — R35, R36, R40** (`footer.spec.ts`)

    **Goal:** The phase's exit criterion is shown in a browser, on the code as it stands.

    - `footer.spec.ts` passes, 15 cases, with the eight specs run beside it. In all five palettes the footer is 61px tall
      at 1280px and 95.4px at 390px, of the 64px and 104px it may be. At 390px its first row has 8px to spare in Marquee,
      the longest name, and up to 22px in the others

- [x] **1.4 Back to top stands clear of the footer — R43** (added by the PRD amendment of 2026-12-29, after Phase 5)

    **Goal:** At the end of Explore a visitor can read and press everything in the footer, with the way back up beside it.

    - [x] **1.4.a Write the browser cases in `footer.spec.ts`**
        - Four cases at the end of Explore: a phone with its bars folded and open, 820px and 1280px. Each reads the
          footer, the button and a notice at one moment, at the page's end and 40px above it, then presses the footer's
          controls. On the code before this they fail by 63px to 175px. They pass in Chromium, WebKit and Firefox

    - [x] **1.4.b Build it**
        - `BackToTopButton.tsx` is sticky in Explore's own column and the last thing drawn in it, so the browser holds it
          at the window's foot and stops it 16px above the footer. Away from the footer it stands where it did, to the
          pixel, at five window sizes, and still moves with the fold
        - The button reports how far its top edge is from the window's foot, and `noticePlacement.ts` keeps that on the
          notices' own group as `--back-to-top-reach`. `toaster.tsx` places them above whichever is higher, that or the
          button's open place. It stood on the document until code review found that each scroll then restyled the
          whole page: 15.1 ms a frame at the end of Explore with the processor slowed four times, and 3.6 ms now
        - `phone-notices.spec.ts` read the usual places at the page's end, so that case now scrolls the footer out of view
          first. What it checks is unchanged

    - [x] **1.4.c Write it down**
        - ADR-082 gains the decision and ADR-068's status line names it. `strategy-layout-tokens.md` and
          `strategy-component-styling.md` say where the button and the notices stand at the page's end, and the lists of
          browser specs name the new cases

- [x] **1.5 Notices stand clear of the footer on every page — R43** (added by the PRD amendment of 2026-12-29, from code
  review)

    **Goal:** A notice never takes the footer's buttons from a visitor, whatever page they are at the end of.

    - [x] **1.5.a Write the tests**
        - `footer.spec.ts`: a notice at the end of the Library and of an Explore result with one film, at 390px and
          1280px, and of a Library of one film that fits its window, where each of the footer's controls can be pressed.
          Four of the five fail without the change. The other, Explore at 390px, scrolls far enough even with one film
          for back to top to show, and a notice was already clear of that (1.4)
        - A sixth case has a palette's longer name wrap the footer on a page that fits its window, where neither a scroll
          nor the page's height tells of it
        - The first five also read every frame as the notice goes: it stays in its place and takes no press meant for the
          footer

    - [x] **1.5.b Build it**
        - The footer reports how far it reaches up the window, as back to top does, and a notice keeps at least 12px from
          the higher of the two, where the window has room. Beside an open pop-up, the pop-up's own rule sets its place.
          Both report through `useReachForNotices` in `noticePlacement.ts`, and what they report stays on the notices' own
          group (1.4.b)
        - A scroll costs what it did, with the processor slowed four times: 4.3 ms a frame to style at the end of Explore
          with a notice up, against 3.4 ms before, and no more late frames. With no notice it is unchanged
        - A notice that leaves fades where it stands, even as another goes (`theme/recipes/toast.ts`). The library slid
          it down over the footer, inside an unseen layer that took presses well past it. The layer still catches a
          second press on the notice's buttons while the stack stays put. `notice-fit.spec.ts` reads the close button's
          in every frame, alone and as a newer notice goes. The whole stack can still move and take it along, at a
          page's end in a short window or beside an open pop-up

    - [x] **1.5.c Write it down**
        - ADR-082 holds the decision, and the two style strategies say where notices stand and how the footer tells them

### **Phase 2:** What every page shares

_Mode:_ `layer` — closes on the held area, the fade, the shared picture and the fonts in place under every page, ready
for the film page, Home and the bar to build on.

_Exit criterion:_ in `page-opening.spec.ts`, the footer stays out of view while each kind of page waits, on a press and
on a return, the bars stay the same elements between pages, and a return with nothing to read again shows without a
fade.

- [x] **2.1 Every fade and travel takes its time from one file, and less motion stops it — R25, R29, R40**

    **Goal:** One place sets how long anything new takes to appear, and a visitor who asks for less motion sees none of
    it.

    - [x] **2.1.a Start `frontend/e2e/page-opening.spec.ts`, local only, with its reduced-motion cases**
        - Three states, each with motion reduced and allowed: Explore's placeholder cards with their read held, the
          overlay as the bar mounts, and "Loading results..." after a search that found nothing. Each is read in the
          browser as it starts, so a short fade isn't missed
        - The spec allows 15 seconds for something to appear. The first page a run opens can take over five while the
          development server builds its code

    - [x] **2.1.b Write the times and the rules**
        - `theme/page-motion.ts` holds R25's three rows, for styles and `Element.animate` alike, and says whether less
          motion is asked for. The poster's curve is `shellMotion`'s own, now exported from `shell-motion.ts`
        - `theme/recipes/skeleton.ts` stops every placeholder's pulse with reduced motion on
        - `GridHeader`'s results text takes the page's fade, and drops it with reduced motion on
        - One rule in `index.html`'s styles ends the overlay at once with reduced motion on, for a screen reader too.
          Neither inline script changed

- [x] **2.2 A waiting page holds its height, and says so after a second — R1, R3, R4, R6, R39, R40, R41**

    **Goal:** On every page without placeholders the footer stays below the window while the page waits, and nothing is
    shown or said for the wait's first second, however many components it passes through.

    - [x] **2.2.a Write the wait's own tests**
        - `LoadingContent.test.tsx`, with a clock run by hand: the silent first second, the spinner and its words said
          once, one area giving way to another in a commit, a new wait after content or a new path, a provider's logo at
          once, and React's development remount

    - [x] **2.2.b Change the tests that expect a spinner or its words at once**
        - The seven component test files that did now wait out the second. `BaseLayout.test.tsx`'s Google and GitHub
          cases stay as they were
        - New cases cover a wait passed from `BaseLayout` to `Home` to `SignedInHome`, the area in the three redirects,
          and a film, a person and signed-in Home waiting offline, then showing once online
        - `PersonDetail.test.tsx` and `back-steps.spec.ts` find the spinner itself, which has no status now

    - [x] **2.2.c Build the held area and its clock, and use them wherever a page waits without placeholders**
        - `HeldPageArea.tsx` keeps `100svh` below the top bar. `usePageWait.ts` holds the one clock: an area joins as it
          mounts, and the wait ends when a finished commit leaves none joined, which it settles in a microtask after the
          commit's own effects
        - `LoadingContent` has one form and is what draws both. A person's page uses it below the Back link, as a film's
          did until 3.3, with a spinner alone and the words announced. Their errors keep `40vh`
        - The spinner keeps above the bottom bar, which on a phone held sideways would lie over the area's middle. On the
          way back from Google or GitHub the bar can cover part of it there, under the logo and words, which show. A
          person's stands below the Back link, so in a very short window the bar can cover it (R3)
        - The words on screen are ordinary text, so a screen reader can still find them. The live region alone speaks by
          itself. The spinner has one color everywhere; a film's and a person's had the text's
        - One rule in `index.html`'s styles hides the overlay from screen readers whenever it isn't on screen

    - [x] **2.2.d Add the waiting cases to `page-opening.spec.ts`**
        - `samplePageFrames` in `e2e/page-geometry.ts` records the footer's place and each named part's box in every
          frame. The five waits run at both sizes: the footer stays out of view, and what has shown stays in its place
        - The Back link is compared by its left, top and bottom edges, since a font that comes late changes its width (R8)
        - `scanPage` takes `{ waiting: true }`, which expects no level-one heading. Each wait is scanned with its spinner
          showing, and the overlay's status is absent from an ordinary visit

- [x] **2.3 The grids and History hold their height, and wait while offline — R1, R4, R5, R39, R40**

    **Goal:** A list that hasn't been answered shows its placeholders and never says it is empty, whatever holds the
    answer up.

    - [x] **2.3.a Write the tests**
        - Offline through TanStack Query's `onlineManager`, for Explore's grid, the Library's, the Watchlist's and
          History: the placeholders stay, no empty message or count of zero shows, and the films come once it is online
        - `LibraryFilms.test.tsx` and `Watchlist.test.tsx` also cover the pages' own "nothing here" view, which needs both
          of its lists to have answered

    - [x] **2.3.b Count a first read as waiting by its state**
        - `useInfiniteMovies` and `useLibraryGridRead` give `query.isPending` as `isLoading`, so the grids, their headings
          and the results text follow. `LibraryHistory` reads its own query the same way
        - An empty message shows only after a read that succeeded, for which `useInfiniteMovies` also gives `isSuccess`.
          `useEmptyFilmPage` asks that both counts be zero, where a missing one passed before
        - Each list's wrapper is at least `100svh` tall while it waits
        - `SequentialMovieGrid`, on a page only development builds have, takes the hook's change and nothing more

    - [x] **2.3.c Add the lists' cases to `page-opening.spec.ts`**
        - 2.2.d's check of the footer on the five lists at both sizes, each scanned with its placeholders showing. It
          passes in Chromium, WebKit and Firefox. Each list is held past its first second, and no frame has a
          spinner once the page's heading shows
        - Headings are compared by their left, top and bottom edges, as the Back link is (2.2.d). Next Up and Favorites
          push the grid's placeholders down as they come, which the PRD's § 6 allows
        - Explore, offline, asked for a sort it hasn't read: placeholders and no request, then one request and its films
          once it is back online

- [x] **2.4 A waiting page stands at its top, and a return finds its place once the content is in — R2, R40, R41**

    **Goal:** The footer is out of view on the way back too, and nobody loses their place.

    - [x] **2.4.a Change the tests**
        - `useScrollPersistence.test.tsx` and `LibraryScrollReturn.test.tsx`: a waiting return stands at 0, keeps the
          saved position, and goes to it when the results arrive. One whose results are there goes straight to it
        - `LibraryScrollReturn.test.tsx` holds back Next Up and then the grid itself, in React's strict mode, which
          found the lost row heights that 2.4.b fixes
        - `MovieDetail.landing.test.tsx`, `PersonDetail.landing.test.tsx` and `Home.test.tsx`: a waiting landing, a
          visitor who has moved the focus, and Home at its top on every visit

    - [x] **2.4.b Stand every wait at the top**
        - `scrollToPageTop` in `usePageWait.ts` goes to the top at once, before the frame is drawn, and only as a wait
          starts. A visitor who scrolls during the wait keeps their scroll as one area gives way to another, a sign-in
          provider's included
        - `useScrollPersistence` starts a waiting grid at 0, and `useDetailLanding` a waiting page with a landing.
          `Home.tsx` has no exception for the browser's Back
        - `VirtualizedMovieGrid` says whether its data is in, not whether its rows are measured, so a return with its
          films in the browser still starts at its place
        - `useMeasuredLibrary` no longer saves its row heights when it leaves while waiting. It had none then, and wrote
          over the ones the return needs
        - A list keeps its place when every row is as tall as its estimate. Its record of heights is empty then, and
          `canRestoreLibrary` took that for no place saved, as at 1280px in WebKit and Firefox

    - [x] **2.4.c Add the returns to `page-opening.spec.ts`**
        - The browser's Back to each page of 2.2.d and 2.3.c at both sizes, each held: the footer out of view, the page
          at its top and still, then its place where it keeps one
        - The site's own Back link to a held film, person, Explore and Watchlist, which land on the link or the scroll
          they left. The film and person cases read the link's place as they press it, since Playwright can scroll a
          link that is still settling before it presses

- [x] **2.5 A new page fades in, a return shows at once, and the bars never change — R26, R28, R29, R32, R39, R40**

    **Goal:** Going forward reads as one soft step and going back as none, with every link working from the first frame.

    - [x] **2.5.a Write the tests**
        - `BaseLayout.test.tsx` covers what a page change is (Explore's three windows count as one page, and so do a
          path with a trailing slash or other letter case), what a return is, the sign-in pages in both directions, a
          first load that had to wait, a page that opens itself, and reduced motion
        - Its case that keeps a layout's state between paths is unchanged

    - [x] **2.5.b Add the cases to `page-opening.spec.ts`, read with `document.getAnimations()` frame by frame**
        - Home, Explore, a film and Back on a phone: the bars and the footer are the same elements, never faded, and a
          link tapped during the fade opens its page
        - A person's details fade in under a Back link that stays as it was, with motion allowed and reduced
        - A return that reads Home again fades in what took the held area's place, and what takes a list's placeholders'
          place shows at once

    - [x] **2.5.c Build the fade**
        - `PageFade.tsx` is the page's wrapper, inside `main` and around the outlet. `BaseLayout` keeps the last page
          above the shell's `key`, so opening or leaving the sign-in pages fades too
        - The wait's clock (2.2) runs the fade as the last held area goes, before the frame is drawn. `HeldPageContent`
          narrows that to a part of the page, which `PersonPage` uses to leave its Back link out. That link fades in as
          the page opens instead (`ShownWhileWaiting`)
        - `useOpensPage` lets a page say it opens itself, for the film page (3.3)
        - `DetailPageState` is split into its frame and its notice, so a person's Back link is one element through every
          state

- [x] **2.6 One component draws a TMDB picture, and the poster card uses it — R30, R31, R39**

    **Goal:** A poster arrives in a box that was already there, and one seen before in this tab is simply there.

    - [x] **2.6.a Write the component's tests**
        - `TmdbPicture.test.tsx` covers the box before the picture, the fade, a picture already shown, the address the
          browser picked of several, a picture that had loaded before React added it, its alternative text while it
          loads, and a failure's fallback and report
        - `loadPicture` in `tests/helpers/picture.ts` reports a picture as loaded, since jsdom loads none
        - `card-layout.spec.ts` holds a real poster back: its box is there, and the picture fades in once, or shows at once
          with reduced motion on

    - [x] **2.6.b Build it, and use it in `MovieCard`**
        - `components/movie/TmdbPicture.tsx`: a `span` for the box, which its owner sizes and colors, and the image in it
          with today's sources and attributes. It remembers each address once shown, and starts afresh when given another
        - A picture is hidden by its opacity alone until it loads, then fades by `Element.animate` in `pictureFade`'s time
        - The card's zoom on hover is on the box, and `failedPosterPath` works as before

- [x] **2.7 The other twelve places draw their pictures through it — R30, R31, R39**

    **Goal:** No picture from TMDB anywhere on the site leaves a gap or pops in.

    - [x] **2.7.a Extend each place's tests**
        - Before its picture loads, each shows its box. After a failure, it shows what this table says:

          | Place | Box | After a failure |
          | --- | --- | --- |
          | `FilmDetail`'s poster, `PersonCard`, `PersonHeader` | `layer-02` | What it leaves today |
          | `HeroArtwork` on the film page and in Home's hero | Its dark background | What it leaves today |
          | `HeroArtwork` in `LargeFilmCard` | `layer-01` | What it leaves today |
          | `FilmPoster`, `MovieSuggestionRow`, `HistoryEntryRow`, `HistoryChangesRow`, `RecentlyWatched`, `OrderedListPickerRow`, `EntryForm` | `layer-02` | `PosterPlaceholder` |
          | `ArrangeMovieListDialog` | `layer-02` | The box alone |

        - A case in `page-opening.spec.ts` at `deviceScaleFactor: 2`: after a film opened from its address, which draws
          `w500`, its card's `w342` fades in once and is there at once the next time. It passes in all three browsers
        - `pictureBox` and `expectWaitingPicture` join `loadPicture` in `tests/helpers/picture.ts`. Tests that expect a
          picture to be visible report it as loaded first
        - `home-watchlist-fixture.ts` waits for the still's fade to end before it reads the still's pixels

    - [x] **2.7.b Move them over**
        - Each place keeps its size, corners, sources and alternative text, now on the picture's box. `EntryForm`'s box
          has the poster's 2:3, and `ArrangeMovieListDialog`'s title makes room for the box beside it
        - `HistoryEntryRow` and `RecentlyWatched` named a height that the theme doesn't have, so a row without a rating
          or a review grew as its poster came. Their boxes have the poster's 2:3 too
        - `HeroArtwork` always draws a `picture`, so an image isn't built again where its sources come and go.
          `TmdbPicture` takes an empty list of sources for that
        - A failed poster in a suggestion now shows the placeholder, whose lettering the accessibility scan read as text
          of the option that its name doesn't hold. `MovieSuggestionRow` draws the placeholder by reference, which also
          covers a film with no poster
        - No Chakra `Image` outside the component draws an address on `image.tmdb.org`

- [x] **2.8 Text shows from the first frame, in smaller font files — R7, R8, R40**

    **Goal:** Nobody waits for a font to read a page.

    - [x] **2.8.a Add the font case to `page-opening.spec.ts`**
        - With every font file held back, Home's headline is drawn in a stand-in font, and its lines change width as the
          site's own replaces it. It passes in Chromium, WebKit and Firefox
        - `legal-pages.spec.ts` holds WOFF2 files alone, and its two cases still find the fonts loading while they are held

    - [x] **2.8.b Make the six files**
        - Split as R7 says, and together they hold every character the three TTF files had, with the whole weight axis:

          | Font | Latin | Everything else |
          | --- | --- | --- |
          | Work Sans | 79,748 bytes | 68,468 bytes |
          | Work Sans italic | 75,200 bytes | 65,060 bytes |
          | Space Grotesk | 27,956 bytes | 29,248 bytes |

        - `SUBSETS.md` beside each licence gives the commands, which make the same files again byte for byte

    - [x] **2.8.c Name them in `App.css` and `index.html`**
        - Six `@font-face` rules with `font-display: swap`, and two `preload` links for the upright Latin files. The three
          TTF files are gone
        - In the built site, `index.html` and the stylesheet name the same two hashed files, and no file is requested more
          than once: Home asks for those two alone. The content policy is unchanged, and staging shows the fonts under it
          after the merge
        - The development server lets the browser keep the fonts, as the live site does (`vite.config.ts`). It had them
          checked again whenever a style was added, and with `swap` the text stood in its fallback meanwhile and moved
          the page. `tooltip.spec.ts` and `press-areas.spec.ts` each had a case that failed for it, on some machines
          alone

- [x] **2.9 How pages load is written down — R42**

    **Goal:** The next page someone adds waits, fades and draws its pictures as these do, without reading this code.

    - [x] **2.9.a Write ADR-081, reading `Proposed`, for all the PRD assigns to it (D1, D3 to D8 and D10)**
        - It is whole here, since those decisions are settled. A later phase that finds one wrong stops and amends the
          PRD
        - ADR-060's Status names it for the loading frame and the hero's still on a phone, and ADR-064's for the read
          limit and for when faces are looked for

    - [x] **2.9.b Bring the documents up to date**
        - `strategy-component-styling.md` gains "Building Pages That Load": how a page waits, how late content comes in,
          and TMDB's pictures
        - `page-opening.spec.ts` is in the lists of browser specs in `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
          `strategy-testing-methodology.md`

### **Phase 3:** A film opens on what was pressed

_Mode:_ `slice` — closes on a film opening from any link, or none, with what the link knew there at once.

_Exit criterion:_ in `page-opening.spec.ts`, a film pressed on a poster card shows its poster and title at once and
neither moves as the rest comes, in Chromium, Firefox and WebKit, and criterion 19's times hold.

- [x] **3.1 The film page's code comes with the app — R20, R41**

    **Goal:** The first film of a visit opens as fast as the next.

    - [x] **3.1.a Change the tests**
        - `page-titles.spec.ts`: its first test goes from a film to a person, whose page still loads its own code. Its
          film case holds only the details, and finds that a press asks for no script

    - [x] **3.1.b Import `MovieDetail` directly in `App.tsx`**
        - The built film page has no file of its own, and the code Home loads grows by 10 KB compressed, from 407 KB to
          418 KB. The PRD's trial measured 17 KB

- [x] **3.2 Every link to a film notes what it knows — R14, R39**

    **Goal:** Whatever a visitor presses to reach a film, the page can start from what they were looking at.

    - [x] **3.2.a Write the tests**
        - `filmOpeningNote.test.tsx` presses each link in R14's table by pointer and by Enter and reads the note it
          leaves, a known lack of a still and an unknown one included. It also covers a press for a new tab, the Back
          link, and a second press
        - `SearchField.choosing.test.tsx` covers a suggestion, and `Biography.test.tsx` that its links still record
          their step for Back
        - A card whose still changes draws again

    - [x] **3.2.b Make the note and give every link one**
        - `components/navigation/filmOpeningNote.ts` holds the last film pressed, in memory. `isSameTabPress.ts` is the
          one test for a press that stays in the tab, and `useBackStepLink` shares it
        - `SearchField.choose` makes the note as it navigates. A press on a suggestion with a modifier key still opens
          the film in this tab, as before
        - `MovieCard`'s comparison includes `backdrop_path`

- [x] **3.3 The film page opens on the note, and everything else comes in one fade — R15, R16, R18, R39, R40, R41**

    **Goal:** The page a visitor sees first is already the page they asked for, and it changes once.

    - [x] **3.3.a Write the component tests**
        - `MovieDetail.loading.test.tsx`: the page a note opens and what the details add to it, the details already in
          the browser, a read that fails and is tried again, a failed refresh, and a tab's title with and without a note
        - `FilmDetail.images.test.tsx`: the still's room while the details are held, for a film with a still and one
          known to have none
        - Component tests that went on from the film's heading wait for its details

    - [x] **3.3.b Add the film's cases to `page-opening.spec.ts`**
        - From a poster card at both sizes, the Back link, poster and title hold their place in every frame and
          everything else arrives in one fade. A late still fades by itself without moving the page, the bars or the
          footer
        - The other links in R14's table, an address, and the two taps 60 ms after the title shows
        - `e2e/film-ready.ts` waits for the film's own controls, which only the details bring. Every spec that opens a
          film and then scans, measures or reloads uses it

    - [x] **3.3.c Draw the film page from what is known so far**
        - `MovieDetail` is keyed by the address's ID and draws one `FilmDetail` before and after the details. The parts
          that need them (`FilmPanel`, `FilmLog`, the credits, facts and people) come with them
        - The still downloads unseen and shows once its aim is known. `TmdbPicture`'s `reveal` says whether it waits,
          comes in with the page, or fades by itself
        - The page opens itself. What pages share for that is in `components/layout/usePageFade.ts`
        - With no title to show, its spinner stands in the middle of the room between the bars. With one, it stands under
          the title, or above it in a window with too little height for that. R15 states where it can still be behind the
          bottom bar. A round of the page's color behind it keeps it in sight on the still's dark room
        - The note is read once as the page opens and goes when the details are in. A failed refresh leaves the film on
          screen, and an answer that TMDB has no such film still shows "Film not found"

- [x] **3.4 The details win over the note — R16, R17, R39**

    **Goal:** A stored card that is out of date corrects itself without a flash or a blank.

    - [x] **3.4.a Write the tests**
        - `MovieDetail.loading.test.tsx`: a title, poster and still that differ from the note's, the hero's short title
          among them, and details already in the browser whose new poster is held and then fails
        - `FilmDetail.images.test.tsx`: the still's room as it is gained, lost or never needed, and a shown still kept
          through a slow and a failed refresh
        - `TmdbPicture.test.tsx`: a shown picture through a failed replacement, then a good one
        - A case in `page-opening.spec.ts` keeps the pressed poster in every frame until its replacement covers it, with
          motion and without

    - [x] **3.4.b Build it**
        - `TmdbPicture`'s `keepPrevious` leaves the shown picture in place until the next one has loaded and faded in
          over it. The film page's poster and still use it, each picture with its own framing
        - A page that opens with the details in hand starts from the note's `w342` if this tab has shown it.
          `components/movie/shownPictures.ts` holds what the tab has shown

- [x] **3.5 A film's larger poster lies over the card's — R19, R39**

    **Goal:** On a dense screen the pressed poster never goes blank while its larger copy loads.

    - [x] **3.5.a Write the tests**
        - `FilmDetail.images.test.tsx`: from a card, the release calendar and a `w92` row whose `w342` this tab has
          shown, the `w342` shows at once and stays until the `w500` covers it. From a row whose `w342` it hasn't shown,
          the plain box stays until the film's own poster loads, or the placeholder shows if that fails
        - `TmdbPicture.test.tsx`: the picture's name goes to the larger copy, and back to the smaller one if the larger
          fails

    - [x] **3.5.b Give the shared picture a smaller copy to lie on**
        - The `w342` takes the place 3.4 gave a corrected poster, under the picture that is loading, and only if this
          tab has shown that address. Below 2× density `w342` alone is requested
        - A poster this tab has shown doesn't fade with the page
        - A case in `page-opening.spec.ts` at `deviceScaleFactor: 2` finds the poster in every frame from the press

- [x] **3.6 The pressed poster travels to its place — R27, R29, R40**

    **Goal:** The eye can follow the poster from the card to the page.

    - [x] **3.6.a Add the cases to `page-opening.spec.ts`**
        - From a poster card by mouse, touch and Enter: the page's own poster starts at the card's place and size and
          ends at its own, unfaded, while the title fades in. Details that arrive on the way neither restart nor stop it
        - From each other kind of link, from a card whose poster hasn't loaded, on a return and with reduced motion,
          nothing travels
        - At 390×844 with the bars folded, the poster passes under the top bar, and both bars start within a frame of it
          and have come the same share of their way at the same moment
        - The cases stop the poster and the bars partway and measure them there, so they don't depend on how many frames
          a browser draws
        - At 390px and 700px wide, a poster cut off by the end of its row on Home never makes the page wider than the
          window on its way

    - [x] **3.6.b Move the page's poster with `Element.animate`**
        - A press on a card notes the place of its poster's box, if the picture has loaded. The film page takes the
          place once, in a way that survives development's second run of each effect, and moves its own poster from
          there in 240 ms (`pageMotion.posterTravel`)
        - The page opens the folded bars in the same step, so they slide back in with the poster
        - On its way the poster takes no presses. Where the browser holds the details already, the film's credits are there
          for it to cross
        - The film page clips what passes the window's sides, where a poster cut off by its row's end starts

- [x] **3.7 Check a film opens on what was pressed — R15, R20, R26, R27** (`page-opening.spec.ts` in three browsers,
  criterion 19's times)

    **Goal:** The phase's exit criterion is shown on the code as it stands.

    - `page-opening.spec.ts` passes in Chromium, WebKit and Firefox, 90 cases in each
    - Its two tap cases pass 20 times each in all three
    - Criterion 19, on a production build with staging's data, each film the first of its visit, medians of six. The
      poster and title are there 37 ms after the press at 1280px and 44 ms at 390px on the fast line, and 37 ms and 45
      ms on the slow one. The poster is whole at once, and the title's fade ends at 230 to 260 ms

### **Phase 4:** A resting pointer asks for a film early

_Mode:_ `slice` — closes on a film's text there almost with the press, at no cost to any press.

_Exit criterion:_ `film-early.spec.ts` passes, and criterion 22's times hold.

- [x] **4.1 The server counts early requests apart — R22, R38**

    **Goal:** However many films a pointer rests on, a visitor's 60 presses a minute are untouched.

    - [x] **4.1.a Write the tests in `test_catalog_limits.py`**
        - By account and by address: the 31st early request in a minute is refused with no request to TMDB while an
          ordinary read is still answered, and neither kind uses up the other's limit
        - An early answer is the ordinary one in every other way

    - [x] **4.1.b Add `early` to `get_movie_detail`**
        - A query parameter, false by default, that picks a second `MovieReadThrottle` of 30 a minute with its own
          counter. The API's schema says what it is for

    - [x] **4.1.c Generate the schema and the frontend's types again**
        - `openapi.json` and `src/types/api.ts` gain the parameter

- [x] **4.2 A marked request fails in silence — R23, R39**

    **Goal:** Nothing a visitor didn't ask for can interrupt them, sign them out or reload their page.

    - [x] **4.2.a Write the tests**
        - In `apiClient.test.ts` and its neighbors, for a marked request: a 503, a 429 and a lost connection show no
          notice; an expired password sign-in means it isn't sent; a 401 renews nothing and leads nowhere; a 412 rejects
          without a reload. It still carries `X-Shown-User`, and unmarked requests behave as before
        - `httpService.test.ts`: `get` passes its parameters and options on

    - [x] **4.2.b Add the mark**
        - `noOneWaiting` on `AxiosRequestConfig` in `apiClient.ts`, read by both interceptors. `HttpService.get` takes
          parameters and `ReadOptions`, which carries the mark
        - A marked 412 rejects, where an unmarked one leaves its promise unanswered on purpose

- [x] **4.3 A press takes an early request over — R21, R24, R39**

    **Goal:** A visitor who presses during an early request gets their film, however that request ends.

    - [x] **4.3.a Write the tests**
        - `earlyMovieDetail.test.tsx`: a success, a 429 and a 503, each before, during and after the press, and the film
          opens every time. A failure while the page waits runs again at once, unmarked, with the usual notices and all
          of the usual retries. With no page waiting it isn't tried again
        - A page that mounts, leaves and mounts again while the early request is on its way sends no second one before
          the first is answered
        - A change of user drops the answer, before and during a press
        - It isn't sent for a film the browser holds, while another is on its way, while a password sign-in needs
          renewing, offline, or when `isSignInShown` says no. After a rest while offline, a press still gets its usual
          number of tries
        - The remount case starts with the sign-in known. The remount would otherwise cancel that read, and the
          connection it leaves can fail the next test's request

    - [x] **4.3.b Write the early request, its key and rules beside `movieDetailQuery`**
        - `lib/earlyMovieDetail.ts` is told of a rest and of its end, and keeps one early request at a time. It runs
          under `movieDetailQuery`'s own key, and each attempt looks for a page watching that query: with one, it reads
          as an ordinary request
        - The early attempt leaves the query's `signal` alone, so development's remount can't cancel it. The attempt
          handed to a page reads it, as `movieDetailQuery` does
        - Its retry rule refuses while no page waits, allows one retry at once as the hand-over, then follows
          `queryClient.ts`'s rule with that first failure not counted
        - A failure that no page saw leaves nothing behind, so the next press starts afresh

- [x] **4.4 A poster asks once a mouse or pen has rested on it — R21, R39, R40, R42**

    **Goal:** Resting asks once, and passing over, touching or scrolling asks for nothing.

    - [x] **4.4.a Write the tests**
        - `MovieCardTitle.test.tsx`: 80 ms after a real move, once for each rest, for a mouse and a pen. None on touch,
          on keyboard focus, over the card's controls or text, or for a rest ended early by leaving, a scroll, a press
          or the card going
        - A pointer that has come to rest on another poster while a request is on its way asks for that one when it
          ends, and for nothing if it has left
        - `frontend/e2e/film-early.spec.ts`, local only: one request for a rest, none for a poster passed over, one at a
          time, a press during a request, and a refused one that changes nothing on screen. The press during a request
          checks the order the server sees: one marked request, its failure, then the unmarked one

    - [x] **4.4.b Ask from `MovieCardTitle`**
        - A timer of its own beside the title's wait, started by `pointerMoved` with no button held, and stopped by
          leaving, a scroll anywhere or a press
        - `film-early.spec.ts` is in the lists of browser specs in `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
          `strategy-testing-methodology.md`

- [x] **4.5 Check a rested poster opens almost with the press — R21, R40**
  (`film-early.spec.ts`, criterion 22's times)

    **Goal:** The phase's exit criterion is shown on the code as it stands.

    - `film-early.spec.ts` passes in Chromium, WebKit and Firefox
    - Criterion 22, measured as 3.7 was on the fast line at 1280px, medians of six films. From the press to the film's
      text, for a film TMDB has just answered: 83 ms after a 0.3 s rest and 210 ms with none. For films it hadn't: 603
      ms and 537 ms after the rest, over two sets, and 776 ms with none
    - Each rested film's only request was the early one, which brought its text

### **Phase 5:** Home and the bar settle once

_Mode:_ `slice` — closes on a first load of Home, signed in and signed out, on which nothing moves once shown.

_Exit criterion:_ in `page-opening.spec.ts`, Home's words show with its film held back and no part of the top bar moves
once shown, and criterion 23's layout shift holds.

- [x] **5.1 Home's film is asked for as the app starts — R9, R39**

    **Goal:** The hero's film is on its way before anyone knows who is visiting.

    - [x] **5.1.a Write the tests**
        - One request goes out before the sign-in check answers, and the hero sends none of its own while that one is on
          its way or has succeeded, though it mounts twice. After a failure the hero asks again as it opens. None goes
          out with a sign-in marker in either storage, at another address, or for a film the address names
        - `page-opening.spec.ts` sees the request while the session's answer is held

    - [x] **5.1.b Ask for it at the app's start**
        - `prefetchHomeFilm` runs in `main.tsx` before the first render. `featuredFilmQuery` takes `cancelOnUnmount`,
          and this read turns it off, so the query's `signal` is never read and the hero mounting twice doesn't cancel
          it
        - `featuredFilmIdFrom` reads the film a development address can name, for the start and the hero alike

- [x] **5.2 The hero's words wait for nothing, and its still brings its credit — R10, R11, R39, R40**

    **Goal:** A signed-out visitor can read and press before the picture comes, and nothing moves when it does.

    - [x] **5.2.a Write the tests**
        - `FilmHero.test.tsx`: the words with the film held, no credit to see or reach with the still held, then both
          together. A still that fails leaves the hero as it was, and the next film's still brings its own credit. A
          credit once shown stays through every change of the window's shape
        - `HomeHero.test.tsx` reports the still as loaded first wherever it looks for the credit, and checks what it did
          before
        - `page-opening.spec.ts`: at both sizes the headline and buttons never move, with the film, Home's code or the
          sign-in answered last. The credit has its room at each text size, and neither it nor the still fades with
          reduced motion on or on a return

    - [x] **5.2.b Fade the credit with the loaded still**
        - `TmdbPicture` tells its owner when a picture shows and whether it fades. `HeroArtwork` passes that on, and
          `FilmHero` shows the credit in the same frame, over the same 400 ms
        - The credit's room is 7rem on a phone and 8rem on a tablet

- [x] **5.3 A phone gets the hero's lighter still — R12, R39**

    **Goal:** A phone downloads one still of a few hundred kilobytes at most, at any density.

    - [x] **5.3.a Write the tests**
        - `HeroArtwork.test.tsx`: Home's image offers `w1280` and the original by width, with its `sizes`, and its
          source for tall windows starts at 48rem. The large card and the film page keep their rules
        - `page-opening.spec.ts` lists every still requested: `w1280` alone at 390px, at 3× and at 6×, and the original
          alone at 820px and 2×

    - [x] **5.3.b Let Home's image choose by width as well as density**
        - Its `sizes` is `(min-width: 48rem) 1280px, 64px`, and its `srcSet` names `w1280` as `1280w` and the original
          as `2560w`. From 48rem those come to 1× and 2×, as before. Below it `w1280` comes to 20×, enough for any
          phone, zoomed in too
        - The original's source for tall windows (`HOME_CROPPED_MEDIA`) starts at 48rem, or a phone at least 987px tall
          would take it
        - No source is added for phones. WebKit starts an image's own download as React makes it, before it has its
          sources, so an image that names one file under a source that names another downloads both

- [x] **5.4 Signed-in Home arrives whole — R13, R39, R40**

    **Goal:** What signed-in Home first shows is settled, on a first visit and after a mark.

    - [x] **5.4.a Write the tests**
        - `Home.test.tsx`: with the session or either list held, no heading and no row shows. Then the page comes at
          once, with both rows' placeholders
        - `page-opening.spec.ts`: after a film is marked, Home waits and fades in, on Back and by the Home link. With
          neither list being read it shows at once, with no held area drawn for a frame. On a first visit both rows'
          placeholders are in the first frame, and the rows keep their places as each fills
        - Every case passed on the code as it was. Each was seen to fail with the behavior it covers taken out

    - [x] **5.4.b Close what is left in `SignedInHome.tsx`**
        - Nothing was left, so it is unchanged

- [x] **5.5 The top bar shows its parts once, in their places — R33, R34, R39, R40, R41**

    **Goal:** Nobody reaches for search or Log and finds it has moved.

    - [x] **5.5.a Measure on staging how long search will be missing**
        - Signed in at 1280px, medians of eight loads: the name is in 0.13 s after the bar's first frame, and 0.28 s
          after it when the stored sign-in has to be renewed first

    - [x] **5.5.b Write the tests**
        - `ShellProvider.test.tsx` draws both bars inside the provider: what is there and what is out of reach while the
          sign-in is held, with and without a stored one, then all of it at once, by the name's arrival, by the second's
          end or by "Search again", which puts the visitor in the search inside the press. Reading the session again,
          signing in and signing out keep the same search field
        - `page-opening.spec.ts` reads each part's place frame by frame, signed in and out, at 1280px and 390px, and
          past the second. The page helper that samples frames now reports the first drawn one, so an answer can be let
          go in it
        - The bar's own tests draw it without a provider and are unchanged. `App.test.tsx` waits for the search field

    - [x] **5.5.c Build the bar's wait**
        - `ShellProvider` holds it, and `useShell` gives it as `isTopBarWaiting`. It ends as "The bar's wait" in the
          Implementation Notes says
        - The wide bar leaves out search, Log and the account until then. The phone's bar hides search and the account
          in their places, and leaves out Log. Their buttons animate their colors alone, since with the recipe's `all`
          they would come out of hiding a moment late
        - The search box keeps the 10.5rem the responsive finish gave it

- [x] **5.6 Check nothing moves on a first load or a return — R1, R2, R11, R13, R15, R33** (`page-opening.spec.ts`,
  criterion 23's layout shift)

    **Goal:** The phase's exit criterion is shown on the finished pages.

    - `page-opening.spec.ts` passes in Chromium, 113 cases, and in WebKit and Firefox, 110 each. The three they skip set
      the browser's own text size, which only Chromium can
    - Criterion 23, on a production build with staging's data, signed in and out. At 1280px every case it names is 0. At
      390px opening Home is 0, as is Back to the sign-in page a visitor was sent to. Opening each of four films, and
      Back to every other page, is at most 0.0074, which is the bottom bar sliding back in
    - The account's lists are nearly empty, so its Library, Favorites, Next Up, recent viewings and History were stood in
      for with real films. The first run gave the recent viewings at an address the app doesn't ask, so Home was measured
      without "Recently watched". These figures are from a second run, on the build with 1.4's change, which stops if
      either of Home's lists is missing. A visitor's sign-in was stood in for too
    - The account's own History, two films long, is shorter than the window. Back to it is 0.0093 at 1280px and
      0.08 at 390px, of which the footer is 0.0728: it comes up in the same frame as the page's content, as R1 asks. The
      criterion leaves that out, and what is left is 0 at 1280px and 0.0072 at 390px
    - Criteria 19 and 22 again, since the shared picture and the queries had changed. Medians of six films, each the
      first of its visit:

      | From the press | Fast, 1280px | Fast, 390px | Slow, 1280px | Slow, 390px |
      | --- | --- | --- | --- | --- |
      | The poster and title are there | 36 ms | 42 ms | 34 ms | 39 ms |
      | The title's fade ends | 239 ms | 233 ms | 247 ms | 233 ms |

      | From the press to the text, fast, 1280px | After a 0.3 s rest | With no rest |
      | --- | --- | --- |
      | A film TMDB has just answered | 74 ms | 217 ms |
      | A film nothing had asked for | 548 ms | 900 ms |

    - Each rested film's only request was the early one, which brought its text

### **Phase 6:** Verification

- [x] **6.1 Verify the work** (load `archive-completed.md` § 1; criterion 21 is proven after the merge)

    - The evidence stands under each of the Success Criteria. Every one that can be proven before the merge is met

    - [x] **6.1.a Make the tap cases show that the motion was still running** (from the independent review)
        - `tapAfterFilmTitle` gives whether the title or the bar was still moving as the finger came down, and the two
          cases in `page-opening.spec.ts` count only such a tap. They could pass before with a tap that came after the
          bar had stopped
        - A late tap has to open its page too, and another is then tried, up to three. With every tap made late, both
          cases fail

- [x] **6.2 Prove criterion 21 on staging** (after the merge; load `archive-completed.md` § 9)
    - Measured on staging at `40e2bc7b`, with the evidence under criterion 21
    - Staging's browser smoke failed on one check after that deploy, Back to top's name in `tooltip.spec.ts`. It pointed
      at the button before more films had moved the footer, and the button above it, away. The site is as designed, and
      the check is corrected in a pull request of its own

## Implementation Notes

**What this was built on.** The tasks were written against `technical/responsive-finish` at `7fceb551`, and the build
started on that branch before it merged, with its later changes merged in as they came. `main` holds the finish now and
is merged in here. `useInfiniteMovies` keeps the name `isLoading` for a first read still waiting (2.3), and
`useScrollPersistence` still saves `window.scrollY` in `handleScroll` (2.4), since Explore's filters rely on both. File
names are given short where only one file has the name.

**Interfaces the tasks share,** and what each side can rely on:

- **The wait** (2.2; used by 2.3 to 2.5, 3.3 and 5.4) is one held area and one clock in the app's memory. The area is at
  least `100svh` tall, stands at the top as its wait starts, and can keep something above it, such as a Back link. It
  joins the clock when it mounts and leaves when it goes. The clock ends when a finished commit leaves no area joined,
  not the moment one leaves, since one area gives way to another within a commit. A new path starts it afresh. After a
  second it says so to the area showing then, whose words are announced once for the whole wait. The film page joins the
  clock without drawing the area, since it has more to keep on screen (3.3). Lists with placeholders take the height and
  the top, and don't join the clock. Where one area gives way to a narrower one, as a person's code does to that page's
  Back link and area, what shows around the new area fades in then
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
  a second, or on "Search again". It never comes back while the provider lives, which is the whole visit: the sign-in
  pages draw the bars afresh below it. Without a provider, `useShell`'s own values say the wait is over

**`index.html` has two inline scripts, named by their hashes in `Caddyfile.prod`.** 2.1, 2.2 and 2.8 change its styles
and links only.

**What the specs run on.** `stack-check` serves Vite's development build, where React mounts each component twice and
code comes as separate modules. A query watched by one page alone loses its watcher for a moment there, which cancels a
request whose `signal` was read (4.3, 5.1). Component tests mount once unless a test asks for `StrictMode`. A case about
built files (criterion 4) and every measured time or shift (criteria 19, 22 and 23) needs the production build.

**Measuring.** The scripts stay with this work's own files and aren't committed; its session notes say where. Build with
`npm run build`, and serve `dist/` from this machine with its API and sign-in requests passed on to staging. Two things
to know:

- Until this work is on staging, its server ignores `early`, so early requests there count with presses. Keep a run
  under 60 film pages a minute
- Each film timed is one its tab hasn't read. Signed-in cases use the browser specs' staging account

**Staging.** Criterion 21 reads staging's request log by a command on its server, after the merge. That needs a hold on
staging, declared before it starts.

**One Playwright run at a time in a checkout.** Two at once write to the same results folder and both fail.

**Fades and scans.** A scan of a finished page can run between a film's title and its text, since `scanWhenSettled`
waits only for motion that ends. So a case that opens a film from a link waits for 3.3's "film is ready" step first. A
page that is scanned while it waits takes 2.2's form of `scanPage` if it has no heading yet, such as a person, Home or
a film opened from an address. The lists, and a film opened from a note, have theirs and take the ordinary one.

## Success Criteria

Times are medians of at least four films or loads. "At both sizes" is 1280×800 and 390×844. What "nothing moves" covers
is in § 6.

### Implemented

- [x] 1. **The footer stays away.** At both sizes, with each answer held back, the footer is out of view from the new
   page's first frame until that page is ready, on Home signed out and signed in, a film, a person, Explore, Search, the
   Watchlist, the Library and History. The same holds for a signed-out visitor sent from the Watchlist to sign in, and
   on Back to each of those pages from far down another, but for R2's limit. (R1, R2, R4, R13)
    - _Met:_ `page-opening.spec.ts`, "the waiting page", "waiting lists" and "returning": ten pages at both sizes, on
      the way in and on Back, with the footer's place read in every frame.
- [x] 2. **A wait is quiet, then said.** On each page in R4 that has a spinner, none shows in the first second of its
   wait, and after it the spinner shows and the site's live region says once what is loading, however many loading
   components the wait passes through. On an ordinary visit a screen reader can't find the overlay's status. The way
   back from Google or GitHub still shows its logo at once. (R3, R6)
    - _Met:_ `LoadingContent.test.tsx` (nothing for a second, then shown and said once across handovers, and the
      provider's logo at once), with the quiet waits in `MovieDetail.headings.test.tsx` and `PersonDetail.test.tsx`.
      `page-opening.spec.ts` finds no loading status in the unused overlay, and keeps the spinner of Home, a person and
      a film, opened from an address or a card, between the bars on a phone held sideways and on a narrow one under a
      long title, and in sight on what is behind it.
- [x] 3. **Offline waits.** With the browser offline before the first read, History, Explore, the Watchlist and the
   Library keep their placeholders and say nothing is empty, and fill in once it is back online. (R5)
    - _Met:_ The offline cases of `LibraryHistory.test.tsx`, `VirtualizedMovieGrid.test.tsx`, `Watchlist.test.tsx` and
      `LibraryFilms.test.tsx`, and Explore's in `page-opening.spec.ts`.
- [x] 4. **Text is never invisible.** The built page preloads two WOFF2 files under the addresses its stylesheet uses,
   each is requested once, and with both held back the text shows in a stand-in font. (R7, R8)
    - _Met:_ Read from the production build: both preloaded files are named by its stylesheet and asked for once each,
      and with both held back the headline shows in a system font, at full strength.
- [x] 5. **Home starts together.** On a first load of `/` with no sign-in marker, Home's film and Home's code are
   requested before the sign-in check answers. With the film held back, the headline and buttons show once that check
   has answered and Home's code is in, tried with each of the two last. At 390px and 3× density the hero loads `w1280`
   alone. (R9, R10, R12)
    - _Met:_ `page-opening.spec.ts`: Home's film is asked for while the session is held, "the opening Home hero" with
      the film, the code and the session each last at both sizes, and `w1280` alone at 390px and 3x.
- [x] 6. **A film opens on what was pressed.** From each kind of link in R14's table, with the details held back, the
   title shows at once on the page and in the tab. From a poster card or the calendar whose poster has loaded, so does
   the poster, and from the rest R19 says what stands in its place. When the details come, everything else fades in
   together, and neither the poster nor the title moves in the case § 6 names, the poster's own way there aside (R27).
   (R14, R15, R19)
    - _Met:_ `page-opening.spec.ts`, "opening from a film link" for each kind of link, page and tab, and "opening a
      film" at both sizes for the fade and what stays still. `MovieDetail.loading.test.tsx` covers what stands in for a
      missing poster. One case is left as it is: a film opened from its address, and picked again in search while it
      loads, still waits for its title.
- [x] 7. **The details win, and a failure is plain.** A title, poster or still that differs from the note's is replaced
   once the details are in. A film with no still settles into that layout. A failed first read shows today's error page,
   and "Try again" opens the film. One that finds no such film shows "Film not found". (R16 to R18)
    - _Met:_ `MovieDetail.loading.test.tsx` (the full title and new pictures, the error page, "Try again", "Film not
      found") and `FilmDetail.images.test.tsx` (the still's room settling either way).
- [x] 8. **Asking early never costs a press.** With an account's 30 early requests spent, a pressed film opens. A press
   during an early request that then fails opens its film. No early request shows a notice, renews a sign-in, leaves the
   page or reloads it. A pointer left on a poster asks once, and one passing over asks for nothing. (R21 to R24)
    - _Met:_ `test_catalog_limits.py` (the 31st early read refused while a press is answered, each count leaving the
      other whole), `film-early.spec.ts`, `earlyMovieDetail.test.tsx`, and the cases with nobody waiting in
      `apiClient.test.ts` and `apiClient.expired-token.test.ts`.
- [x] 9. **Nothing moves between pages.** Through Home, a film, Explore and Back, the top bar, the bottom bar and the
   footer stay the same elements, unfaded, and the bars stay in the same place, a phone's fold aside. A return to a page
   with nothing to read again shows it with no animation, at the place R2 gives it. Signed-in Home, returned to after a
   film is marked, waits and then fades in. (R2, R13, R28, R32)
    - _Met:_ `page-opening.spec.ts`, "Home, Explore and a film share a still shell on opening and return", the returns
      to a saved place, signed-in Home's returns with and without a film marked, and a poster that its row cuts off,
      which would widen the page and lift the bottom bar for a moment.
- [x] 10. **The bar settles once.** On a first load, signed in and signed out, no part of the top bar moves once shown
    when the sign-in is known within a second. With the sign-in held back, search shows after a second. "Search again"
    before that puts the visitor in the search at once. (R33)
    - _Met:_ `page-opening.spec.ts`, "the top bar", both ways at both sizes and with the sign-in held past a second.
      `ShellProvider.test.tsx` covers "Search again" during the wait.
- [x] 11. **A press is never lost.** A link tapped 60 ms after a film's title shows, at a phone's size, opens its page
    20 times in 20 on the page and 20 in 20 on a bottom bar still sliding in, in Chromium, Firefox and WebKit. (R26,
    R27)
    - _Met:_ `page-opening.spec.ts`, "tapping a film while its title fades in", run with `--repeat-each=20` in
      Chromium, WebKit and Firefox: 20 of 20 on the page, on the bottom bar and on a credit under the poster on its
      way, in each. A tap counts only if the title was still fading, the bar still sliding or the poster over the
      credit as it landed. A late one is tried again, and has to open its page too.
- [x] 12. **Less motion means none.** With reduced motion on, no page, poster or picture is animated, no placeholder
    pulses, and a spinner still turns. (R29)
    - _Met:_ `page-opening.spec.ts`'s reduced-motion cases for pages, posters, pictures, placeholders and the overlay,
      with the spinner's own turning checked in them.
- [x] 13. **No picture pops.** Every place in R31 shows its box until its picture has loaded, then the picture fades in.
    One already shown in the tab appears at once. One that fails leaves what R30 says, and a film's larger poster that
    fails leaves the smaller one if it was there. (R19, R30, R31)
    - _Met:_ `TmdbPicture.test.tsx` for the box, the fade, a picture already shown and a failure. All 13 places in R31
      draw through it. `page-opening.spec.ts` keeps the smaller poster under the larger in every frame, and measures the
      boxes of films watched with no rating or review, whose rows are shorter than a poster. One case is left as it is:
      a zoom or a sharper screen can call for the larger poster later, and if that fails then, both go.
- [x] 14. **Accessibility scans.** The browser specs' scans pass on the new states, with no new baseline entry.
    - _Met:_ The full browser run's scans pass, and the branch adds no entry to the baseline.
- [x] 15. **The footer says what it must.** It holds the year and the site's name, Privacy, Terms, TMDB's logo and its
    notice word for word, and the two controls. Tab reaches them in the order they stand. The palette button shows its
    short name and is named by the full one. (R35 to R37)
    - _Met:_ `Footer.test.tsx` and `ThemeSelector.test.tsx`.
- [x] 16. **Documents.** ADR-081 and ADR-082 are accepted, the status lines of ADR-060 and ADR-064 name what ADR-081
    replaces, and R42's documents describe what is built.
    - _Met:_ Both are accepted. The status lines of ADR-060, ADR-064 and ADR-068 name what changed, the two styling
      strategies describe the wait, the fade, the pictures and the footer, and all three lists name the three new specs.
- [x] 17. **The footer's height,** measured without the bottom bar's room and the debug links, is at most 64px at 1280px
    and 104px at 390px in every palette, and nothing in it is cut off from 320px to 1920px wide or from 12px to 24px
    browser text. (R35, R36)
    - _Met:_ `footer.spec.ts`: 61px at 1280px and 95.4px at 390px in all five palettes, and the fit from 320px to 1920px
      at 12, 16 and 24px text.
- [x] 24. **Back to top stays off the footer.** At the end of Explore, at 390px, 820px and 1280px wide, and with a
    phone's bars open and folded, the button lies over no part of the footer and each of the footer's controls can be
    pressed. A notice showing there covers neither the button nor any of the footer's controls. (R43)
    - _Met:_ `footer.spec.ts`, "back to top and a notice leave the footer clear at the end of Explore", in Chromium,
      WebKit and Firefox. All four cases fail without the change.
- [~] 25. _Replaced by criterion 26 (PRD amendment of 2026-12-30)._ **Notices stay off the footer.** At the end of the
    Library, and of an Explore result too short for the back-to-top button, at 390px and 1280px wide, a routine notice
    covers none of the footer's controls. (R43)
- [x] 26. **Notices stay off the footer.** At the end of the Library and of a one-film Explore result, at 390px and
    1280px wide, a routine notice covers none of the footer's controls. (R43)
    - _Met:_ `footer.spec.ts`, "a notice leaves the footer clear", at the end of the Library and of a one-film Explore
      result, in Chromium, WebKit and Firefox. The Library's two cases and Explore's at 1280px fail without the change.
      Explore's at 390px, where back to top shows too, was already clear of the footer. The same cases read every frame
      as the notice leaves.

### Proven before merge

Measured on a production build of the branch, served on this work's own machine with staging's data behind it. Each film
timed is one its tab hasn't read yet, so no answer comes from the browser's own copy:

- [~] 18. _Replaced by criterion 23 (PRD amendment of 2026-12-29)._ **Layout shift** is under 0.02 at both sizes, on the
    cases § 6 names, opening Home and opening a film. It is also under 0.02 on Back, from far down another page, to
    every page criterion 1 names, each when it has to be read again, but for R2's limit. It adds up every shift the
    browser reports, those just after a press included, which the usual score leaves out. It runs from the press, the
    Back or the page load until the page has its content, or its error, and every picture then in view has shown or
    failed. (R1, R2, R11, R13, R15)
- [x] 19. **A film's poster and title** show within 0.2 s of the press on a fast line and 0.3 s on the slow one, from a
    card whose poster has loaded, the first film of a visit included. (R15, R20)
    - _Met:_ 34 ms and 43 ms on the fast line, 36 ms and 43 ms on the slow one, wide window then phone. Medians of six
      films, each the first of its visit.
- [~] 20. _Replaced by criterion 22 (PRD amendment of 2026-12-28)._ **A film's whole text** shows within 0.2 s of the
    press on a fast line, in a wide window, after the pointer has rested on its poster for 0.3 s. Each film's early
    request is seen to be sent and to bring that text. (R21)
- [x] 22. **A film's whole text,** on a fast line in a wide window, after the pointer has rested on its poster for
    0.3 s, shows within 0.2 s of the press for a film TMDB has answered recently, and sooner than with no rest for any
    other. Each film's early request is seen to be sent and to bring that text. (R21)
    - _Met:_ 74 ms after the rest for a film TMDB had just answered. For films nothing had asked for, 363 ms against 849
      ms with no rest. Medians of six. Each rested film's only request was the early one.
- [x] 23. **Layout shift** is under 0.02 at both sizes, on the cases § 6 names, opening Home and opening a film. It is
    also under 0.02 on Back, from far down another page, to every page criterion 1 names, each when it has to be read
    again, but for R2's limit. On a page that turns out shorter than the window, the footer's arrival with the page's
    content isn't counted, since R1 asks for it. It adds up every other shift the browser reports, those just after a
    press included, which the usual score leaves out. It runs from the press, the Back or the page load until the page
    has its content, or its error, and every picture then in view has shown or failed. (R1, R2, R11, R13, R15)
    - _Met:_ 0 at 1280px on every case, and at most 0.0074 at 390px, where the bottom bar slides back in, signed in and
      out. A sign-in and the visitor's lists were stood in for. Back to a History of two films leaves 0 and 0.0072 once
      the footer's arrival is taken off. The browser had not reported a move in what first came in with the page's
      fade while that fade ran, so it was measured again with every picture half a second late and films watched with no
      rating: at most 0.0075, and 0 on opening Home, which had been 0.0152 before those films' posters kept their room.

### Proven live

- [x] 21. **On staging after the merge,** the measurements of criteria 18 to 20 hold with the same scripts, on a wide
    window and a phone's. Read frame by frame, the footer is never in view between the new page's first frame and that
    page being ready, on criterion 18's openings and returns, but for R2's limit. A film opened from a card in the
    Watchlist, signed in, opens the same way. The request log shows early requests marked and none refused in ordinary
    browsing. (R1, R15, R21, R22)
    - _Met:_ on staging at `40e2bc7b`, signed out and with a sign-in and lists stood in for. Nothing shifts at 1280px,
      and at most 0.0075 at 390px; the site before this work gave up to 0.59. The footer is in view in no waiting frame
      of any opening or return, where before it was on all six openings read.
    - Poster and title come 46 ms after the press at 1280px and 55 ms at 390px, and 38 and 46 ms on the slow line. After
      a 0.3 s rest, the whole text comes in 94 ms for a film TMDB had just answered. For others it takes 373 ms, against
      737 ms with no rest. Each rested film's only request was the early one.
    - Really signed in, with five films in the Watchlist: poster and title come 32 and 43 ms after the press. Opening a
      film shifts at most 0.0075, and the footer is in view in no frame of the film's page, at either size. That list is
      shorter than a wide window, so the footer comes in with it, which criterion 23 doesn't count.
    - The request log since the deploy has 35 early film requests, each marked and answered 200. Two minutes of ordinary
      browsing made 21 of them, as the browser counted.
