# Task List: Film Cards

**PRD:** `prd-film-cards.md`
**Created:** 2026-12-11
**Branch:** `technical/film-cards`
**Base Branch:** `main`
**Status:** In Progress

## Overview

**Purpose:** Make every film card its poster and one thin line, with its title over the poster, controls that cover
less of it, one sizing rule for every list, and Home's watchlist led by the film's still.

## Scope

### Will Do

- Open a film's full title over its poster on hover or keyboard focus, with one timing shared by every card
- Draw each card as its poster and one 28px line: the year, one mark by precedence less what its list leaves out, and
  the score; print the title where there is no poster; show the Library's date only under its Last watched sort
- Size every card with one function, by row or grid, and drop Explore's and Search's second padding
- Redraw the controls: one hover bar with the list action in the corner, a quiet touch button and a menu that shows each
  mark once, one outlined-and-filled icon set, and a badge that becomes Next Up's number field
- Store each film's still, lead Home's watchlist with it behind a text panel, and move focus on Home when a film leaves
- Update the privacy policy, write the two ADRs, and correct every document that describes the old card

### Won't Do

- Arrange's rows, the pickers, dragging, or Favorites' numbers
- The film page's bar beyond its icons, or the app's other tooltips
- Remove `next_up_position` from the server
- See the PRD's Non-Goals for the full list

---

## Tasks

### **Phase 1:** A poster's title opens above it

_Mode:_ `slice` — closes, with Phase 2, on a card that is its poster and one line, its title a hover or a focus away. A
signed-in touch visitor finds the title in the card's menu only from 4.2; until then, on the film's page.

- [x] **1.1 Tests pin the title's timing and closes — R8, R9, R34, R36**

    **Goal:** Every timing and close R8 and R9 set fails a test before the code exists, and the tests can be reviewed
    before the code is written.

    - [x] **1.1.a Component tests in `components/movie/__tests__/MovieCardTitle.test.tsx`**
        - 30 cases drive `MovieCard` under fake timers (`setTimeout` and `Date`, with `jest` stubbed so Testing Library
          sees the fake clock): the first wait, at once on the next poster and after a control's name, warm half a
          second off the cards and cold after a second, a removed card counting as the pointer leaving; keyboard focus,
          a `posterOnly` card made whole by focus, touch, and a `posterOnly` poster under the pointer while a control's
          name shows; the open title's side, arrow and 12px text, staying open under the pointer, each close R8 lists
          and the newest tooltip winning; the scroll cases of the page and of a row; the other tooltips' size and timing
        - jsdom never ends a tooltip's fade-out, so the tests count a tooltip as shown by its `data-state`
        - 26 failed before the code existed, on the missing title. Four passed incidentally: the other tooltips' size
          and timing (shown failing with the shared tooltip style's text at `xs`, then restored), and the touch and two
          scroll-cancel cases, whose failing evidence 1.2 takes against its own code

    - [x] **1.1.b `e2e/card-title.spec.ts`, local target only, its lists stubbed as `card-layout.spec.ts` does**
        - 11 tests on Explore and Next Up: the hover wait and the at-once cases, the title kept on blur until Escape and
          given way to the next poster's, the Tab scrolls of Explore's page and of Next Up's row, slow crossings with
          the title above and flipped below, the 200 ms fades under both motion settings, and a long title at 320px;
          each scans what it reaches
        - Written by a headless Codex build (gpt-6.2-sol) from this task's case list, and checked against it
        - `stack-check` run `a8cd9d09`: all 11 failed on the missing title tooltip

- [x] **1.2 The poster opens the film's full title above it — R8, R9**

    **Goal:** A pointer or keyboard visitor reads any film's full title over its poster with R8's closes and R9's
    timing, and a touch never opens it.

    - [x] **1.2.a Share the title's timing across the cards**
        - `components/movie/cardTitleTiming.ts` keeps one state for every card: warm once a title or a card control's
          name has shown, cold again a second after the pointer has left every card and title. Each card, and each open
          title, reports the pointer entering and leaving it, and one removed with the pointer on it leaves as it
          unmounts. Titles read their `openDelay` from it (1,500 ms cold, 0 warm) through `useSyncExternalStore`;
          `MovieCardActions`' tooltips report showing through `onOpenChange`

    - [x] **1.2.b The poster's link is the trigger of a `Tooltip` that holds the title**
        - `MovieCardTitle` draws the poster's link inside `Tooltip` on every card from its first draw: `interactive`,
          `closeOnScroll` off, `top` placement that flips, an 8px gap; 12px text and a 200 ms fade of opacity alone
          (`fade-in`, `fade-out`) through `contentProps`, and a transparent band on the side facing the poster, the gap
          and half the arrow tall, that takes the pointer
        - The card controls `open`. Its link records what last reached it, focus or the pointer, and so what each open
          it accepts came from. An open asked for on focus while the card draws only its poster opens the title once
          the card is whole, and lapses if focus leaves first; a `posterOnly` link prevents its pointer events'
          defaults, so the library doesn't see the pointer until the card is whole
        - Blur: the link's handler, which runs before the library's, keeps the title while the pointer is on it and
          focus went to something with no tooltip. The tests found a second case: focus moving from one open title to
          another poster closed both, since the first title's controlled close cleared the library's shared record of
          the open tooltip just before the second opened, which the second read as a reason to close. A blur to another
          tooltip's trigger is now left to the newer tooltip's opening to close, and a timeout after the event closes
          the title if nothing opened
        - Scroll: a capture listener on the window, while the pointer is on the poster or the title is open, closes a
          title the pointer opened, and marks one still waiting so the card refuses the library's next open request;
          the library's own closes clear the mark
        - Read from `@zag-js/tooltip` 1.47's machine and connect, and from Ark's `asChild`, which runs the child's
          handlers ahead of the trigger's
        - Failing evidence for the cases that passed before the code: a card opening on any focus fails the touch case
          (now a full tap, which focuses the link; a held touch never did), and a scroll that doesn't mark the wait
          fails both scroll-cancel cases

    - [x] **1.2.c Take the title from under the poster**
        - The two-line title link, its truncation check and its hand-built tooltip are gone. The poster's link and the
          `article` keep the film's name; the block under the poster keeps the year, score, eye and stars until 2.2
        - A headless Codex build (gpt-6.2-sol) moved 15 test files and four specs (`tracking-journey`,
          `back-to-results`, `card-layout`, `list-order`) onto the `article` or the poster's link, and the title cases
          in `MovieCard.test.tsx` and `MovieCardControls.test.tsx` onto what is true now; no case was deleted. Its
          Playwright-style `exact` option on Testing Library's role queries failed type-check and was removed

    - [x] **1.2.d Checks**
        - Related tests: 36 files, 548 tests, `FilmPageRendering.test.tsx`'s 100-card draw (no tooltip portal) and
          `OrderedMovieRendering.test.tsx`'s draw counts among them; the full frontend suite (4,249) in the build's
          run; lint, format and type-check
        - `stack-check` run `f01b5bc2`: `card-title`, `card-layout`, `tracking-journey`, `list-order` and `browse`, 36
          passed

### **Phase 2:** A card is its poster and one line

_Exit criterion:_ in Chromium, `card-layout.spec.ts`'s check of the line at 138px, `card-title.spec.ts`,
`library.spec.ts`'s date check and `tracking-journey.spec.ts` pass.

- [x] **2.1 A card has one mark, by precedence, less what its list leaves out — R4, R5, R36**

    **Goal:** The mark a card shows is a pure function of the film's state and its list, pinned by tests before any
    card draws it.

    - [x] **2.1.a Tests in `components/movie/__tests__/cardMark.test.ts`**
        - R4's order over every state the database allows; R5's table, each list's left-out mark giving way to the next
          that is true or to none; the bookmark on an unrated film wanted again in the Library and in Favorites (liked,
          as every favorite is); no state and no visitor, no mark
        - 14 of 15 failed over a stub returning no mark; the no-mark case, which the stub met, fails against a
          `cardMark` that always returns the eye

    - [x] **2.1.b `cardMark(state, leftOut)` in `components/movie/cardMark.ts`**
        - Returns `{ kind: "rated", rating }`, `liked`, `watched`, `watchlist` or `null`; `LIST_LEAVES_OUT` names each
          list's left-out marks (`nextUp`, `watchlist`, `homeWatchlist`, `library`, `favorites`), which 2.2's lists pass

- [x] **2.2 A card is its poster and a line with the year, its mark and the score — R1 to R5, R11, R32, R33**

    **Goal:** Every card is its width × 1.5 + 28px tall, and at 138px its year, mark and score fit on one line, apart.

    - [x] **2.2.a Change the tests**
        - A headless Codex build (gpt-6.2-sol) changed nine test files and four specs to one contract for the redrawn
          card, written into its brief: `MovieCard.test.tsx` (the year in 13px `on-muted` or a dash named "Year
          unknown", the score without outline or chip, one mark between, none signed out, no surface or accent line),
          `MovieUserScore.test.tsx`'s compact cases, the lists' marks in `LibraryFilms`, `LibraryFavorites`,
          `Watchlist`, `WatchlistSection`, `PosterRowSection` and `tracking-journey.test.tsx`, and
          `VirtualizedMovieGrid.test.tsx`'s 335px row pitch
        - `card-layout.spec.ts`: signed in, the known and unknown years served from the Watchlist (Explore drops a film
          with no date), at 194px and 138px; and a new hover test on a decoded `w342` stand-in. `tracking-journey`
          (194 × 319px, stars alone), `list-order` (the Library's heart), and `back-to-results`, whose two positions now
          come from the drawn rows and the loading grid's measured limit (`catalogue.ts` holds the first response while
          it measures)
        - Red: vitest 39 of 180 failed on the behaviour; `stack-check` run `31b20b27`: six failed (the dash, the 8px
          corner, the heart, 419px against 319px), `back-to-results` passing on its derived positions

    - [x] **2.2.b Redraw the card**
        - A second build, briefed with the same contract. `MovieCard` is a plain `article`: no surface, shadow or accent
          line. The poster frame has 8px corners and clips; on the card's hover the image's wrapper scales 1.05 under
          `_motionSafe`, and a frame pseudo-element draws the 2px `tertiary` outline. The line is a three-column grid
          (`max-content 1fr max-content`), 8px over a 20px line: the year or the "Year unknown" dash, the mark centered
          in the free column, the score; the free column's space gives way first
        - `markIcons.ts` holds the outlined and filled Remix pairs; `RatingStars` gains a 12px `xs` size;
          `MovieUserScore`'s compact presentation keeps the dot and number with no outline, padding or chip.
          `CARD_TEXT_HEIGHT` is 28; `MovieCardContainer` and its three uses go
        - `leftOutMarks` reaches the card from `OrderedMovieRow` (Next Up or Favorites), `LibraryGrid` (set by the
          Watchlist and Library pages) and `PosterScroller` (Home's watchlist); the card's `memo` compares it

    - [x] **2.2.c Checks**
        - The settled tests untouched by the build (their last write precedes its start); related tests 48 files, 700
          passed; the full suite (4,274) in the build's run; lint, format and type-check
        - `stack-check` run `db30b3ed`: `list-order`, `back-to-results` and `browse` passed; two spec locators were
          wrong, not the card. `card-layout` sought the score as "10.0", but its chip reads "TMDB Rating: 10.0" with
          the label visually hidden; `tracking-journey` counted every `img` in the card, the controls' icons among them,
          for "stars alone", and now checks no other mark is named. Run `dc337b28`: both passed (6 of 6)

- [x] **2.3 A film with no poster shows its title — R6**

    **Goal:** A card whose film has no poster, or whose poster fails, prints the title, and a new path on the same card
    tries again.

    - [x] **2.3.a Tests in `MovieCard.test.tsx`**
        - No poster (`null` and `""`) and a poster that fails: the title wrapped and centered on the placeholder's
          `badge` field in `on-badge`; after a failure, the same mounted card rerendered with only `poster_path` changed
          loads the new image; an untitled `PosterPlaceholder` keeps "No Image"
        - Red run `cee8fd96`: the four new cases failed (no title text; the old source kept). The "No Image" check, met
          by today's placeholder, fails against one that always prints a title

    - [x] **2.3.b Implement**
        - A headless Codex build (gpt-6.2-sol) wrote 2.3.a and this. `PosterPlaceholder` takes an optional `title`,
          printed through a `foreignObject` that wraps and centers it, and named by it; untitled, it keeps "No Image".
          `MovieCard` remembers the path that failed, and its `memo` comparison gains `poster_path`

    - [x] **2.3.c Checks**
        - Related tests (881) and type-check in the build's runs; lint and format. The build found no spec locator that
          a printed title would match twice: film lookups go by role and name, and title text only inside tooltips
        - `stack-check` run `84c0af1e`: `card-layout`, `tracking-journey`, `list-order` and `browse`, 26 passed

- [x] **2.4 The Library's date shows alone, only under Last watched — R7, R33**

    **Goal:** Under the Last watched sort, a Library card at its narrowest shows its date inside the card; under any
    other sort the Library's cards match every other card.

    - [x] **2.4.a Change the tests**
        - `LibraryFilms.test.tsx`: under either direction of Last watched, the date alone, named "Last watched Nov 14,
          2026", 12px `on-muted` without wrapping, and the line's slot on every card, dated or not; under the title
          sort, no line and no slot. Red run `9fe89592`: those three cases failed
        - `library.spec.ts`: at 320px, sorted by Last watched, the dated card's date alone inside its cell, with its
          name, a slot in every cell, and each row holding its slots clear of the next row; switched to the title sort,
          no slot. Red run `ac9f0e6d`, on the old `LibraryFilms`: no date alone

    - [x] **2.4.b Pass `cellFooter` from `LibraryFilms` only under the `watched` sort, with the date alone**
        - A headless Codex build (gpt-6.2-sol) wrote 2.4.a and this. The date is a span of role `group` named "Last
          watched {date}", so the label reaches assistive technology without widening the line. `LibraryGrid` already
          reserves its slot on every card whenever `cellFooter` is given, so it is unchanged
        - Related tests (211) and type-check in the build's runs; lint and format. `stack-check` run `094e7fc1`:
          `library.spec.ts`, 2 passed

- [x] **2.5 Check the card in a browser — R3, R7, R8, R9, R32, R33, R34**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - `card-layout.spec.ts`, `card-title.spec.ts`, `library.spec.ts` and `tracking-journey.spec.ts` through
      `stack-check`
    - First run `2d7e05a8`: 18 passed, and `card-title.spec.ts`' "the title stays open crossing at bottom" failed,
      intermittently (1 in 6 repeated, 4 in 12 with its timing logged). The work stopped, and revision task 2.6 fixed it
    - After 2.6, run `0cc92e8f`: 19 passed

- [x] **2.6 Revision: a scroll-cancelled title waits again from the pointer's next move, and the crossing spec waits
  for its own scroll — R9**

    **Goal:** A title whose wait a scroll cancelled opens after a new wait from the pointer's next move, as the
    library's own would, and the bottom crossing passes every run.

    - The spec scrolled its poster to the top and moved the pointer onto it at once. In every failing run the scroll's
      event, which the browser sends a frame later, arrived after the pointer reached the poster, so the card cancelled
      the title's wait (R9) and the single move never opened it; in every passing run the scroll's event came first
    - The card refused the library's open request after a scroll, and the library then waits for the pointer to leave
      before asking again, where its own scroll handling returns the tooltip to closed and its next move starts a new
      wait. R9 asks for the library's behavior

    - [x] **2.6.a Change the tests in `MovieCardTitle.test.tsx`**
        - After a scroll cancels the wait, the pointer's next move starts a new one: after the library's request was
          refused, and from a move before it would have come; a scroll during the card's wait cancels that one too; with
          another tooltip showing, the move opens the title at once, and leaving and returning still opens it. These
          replace "keeps a refused title shut while the pointer stays"
        - Red run `57db57f7`: all four failed, the title never opening; each earlier "not yet" held

    - [x] **2.6.b The card runs the new wait itself, at the shared delay, and refuses the library's requests meanwhile**
        - `MovieCardTitle` marks a wait a scroll cancels, refuses the library's pointer requests while marked, and on
          the pointer's next move starts its own wait at `cardTitleOpenDelay()`, the shared delay read outside a render
          (`cardTitleTiming`); a scroll stops that wait, and the pointer leaving or an accepted open clears the mark
        - A close from the library while marked, as another tooltip opens, stops the card's wait but keeps the mark:
          first written to clear it, the at-once case failed, since the library had closed the stuck wait as the second
          title opened
        - Green: 33 of 33; related tests 36 files, 565 passed; lint, format and type-check

    - [x] **2.6.c `card-title.spec.ts` waits for its scroll's event before moving the pointer**
        - `stack-check` run `973d8d43`, both crossings 15 times each on the runner that had failed the bottom one: 30
          passed

### **Phase 3:** Every list sizes its cards by one rule

_Mode:_ `replication` — closes on every list taking its card width from one function: Home's rows and the personal
pages first, then Explore and Search.

_Exit criterion:_ `card-sizes.spec.ts`, `back-to-results.spec.ts` and `tracking-journey.spec.ts` pass in Chromium, and
a search of `frontend/src` for `CARD_WIDTH`, `libraryColumnCount`, `orderedMovieRowLayout`, `posterRowLayout` and
`calculateColumnCount` finds nothing.

- [x] **3.1 One function gives a card's width by its arrangement — R17 to R20**

    **Goal:** Every size in R20's table, and R18's and R19's edge cases, come from one tested function.

    - [x] **3.1.a Write tests in `components/movie/__tests__/cardLayout.test.ts`**
        - R20's table, given as space (the window less `pageContainerProps`' padding, within its 1440px): grids at eight
          windows from 320px to 1920px, rows from `md` at four, narrow rows below `md` at three, and the 15px scrollbar
          at 1280px for both; each grid and row filling its space 16px apart, and each narrow row's cards, gaps and
          quarter card filling it
        - 768px of grid space holds four 180px cards; a row in 138px of space has one card alone, and in 120px one 138px
          card, narrow or not; no card under 138px across the widths
        - The old modules' inputs the table doesn't reach, with R19's results: 316px, 300px and 280px of narrow row
          space hold one card and a quarter (240, 227.2 and 211.2px), and a grid in no space has one 138px card
        - Red run `611e7018`: all 28 failed against a stub

    - [x] **3.1.b Implement `cardLayout` in `components/movie/cardLayout.ts`**
        - `cardLayout(space, "row" | "grid", { narrow })` takes the count nearest the target (194 for a row, 160 for a
          grid) that keeps every card at 138px or more, and the cards fill the space. A narrow row takes the grid's
          count and a quarter of one more, fewer where that falls under 138px, and the one card alone where even one
          and a quarter don't fit. Below 138px of space the one card keeps 138px
        - It returns `{ count, cardWidth, stride }`, the shape `usePosterScroll` takes; the old modules go in 3.2 and 3.3
        - Green run `b1edf3b1`: 28 passed; lint, format and type-check

- [x] **3.2 Home's rows and the personal pages take their widths from it — R18, R19, R20, R22, R24**

    **Goal:** Next Up, Favorites, Home's rows and the Library's and Watchlist's grids show R20's sizes, 16px apart
    across and, in a grid, 20px down.

    - [x] **3.2.a Change the tests**
        - A headless Codex build (gpt-6.2-sol) changed the scroll and stride arithmetic in `OrderedMovieRow`,
          `PosterScroller`, `WatchlistPlace` and `FilmPagePicker`'s tests, the row offsets with a 20px gap in
          `LibraryGrid` and `LibraryScrollReturn`'s, the loading blocks in `PosterRowSection` and `WatchlistSection`'s,
          and added `OrderedMovieRow`'s rows in 138px and 120px of space from `md`. The three old modules' tests went
        - Red run `a7509d58`: 36 failed across eight files; the two minimum-width cases, passing on the old code, were
          shown failing without its small-width fallback. `library.spec.ts`' 320px case measures a 144px card, two to a
          row, with 20px to the next row

    - [x] **3.2.b Use the function in every row and personal grid**
        - `usePosterScroll` takes a `(width) => CardLayout`. `OrderedMovieRow`, `PosterRowSection` and
          `WatchlistSection` pass `useRowCardLayout()`'s row layout, narrow below `md`. `PosterScroller`'s loading
          blocks are a card's width, 2:3 plus the 28px line, and its gap is `GAP`
        - `LibraryGrid` takes its columns from the grid layout and its first row height from the card width, plus the
          date slot when it has one; `ROW_GAP` (20px) joins `gridConstants`. `posterRowLayout.ts`,
          `orderedMovieRowLayout.ts` and `libraryGrid.ts` went
        - After the build, the three copies of the breakpoint-aware row layout became `useRowCardLayout`

    - [x] **3.2.c Checks**
        - Related tests: 37 files, 598 passed; the full suite (4,297) in the build's run; lint, format and type-check
        - `stack-check` run `9a0c11d1`: `list-order`, `card-title` and `card-layout` passed; `library.spec.ts` found one
          289px card at 320px. `App.css` keeps a scrollbar's gutter (`scrollbar-gutter: stable`) even where headless
          Chromium hides the scrollbar, so the page had 289px, and two cards would fall under 138px. A phone's scrollbar
          overlays the page, as R20's table assumes, so the 320px case now takes the gutter away. Run `67a32a3d`: 2
          passed

- [x] **3.3 Explore and Search take their widths from it, and their rows follow the width — R18, R21 to R24, R33, R34**

    **Goal:** Explore and Search show the same cards as every grid, two across on a 390px phone, and after a resize or
    a return every row is where it is drawn.

    - [x] **3.3.a Change the tests, and write `e2e/card-sizes.spec.ts`**
        - A headless Codex build (gpt-6.2-sol). `VirtualizedMovieGrid.test.tsx`: columns and row distance from the
          function, the partial last row at the left, and after a resize that keeps the count the rows move and the
          total height follows. `SequentialMovieGrid.test.tsx`: its columns, card width, gaps and last row as styles
        - `card-sizes.spec.ts`, signed in with its lists stubbed: two cards wholly inside a 390px window on Explore, the
          Library and the Watchlist; at 1280px Explore's and the Library's cards the same, seven across, at the
          function's width for the grid's measured width; after a resize that keeps the count, rows one card and 20px
          apart and the grid's height matching. `tracking-journey.spec.ts` takes its width from the measured grid
        - Red: unit run `fe7b5dc8`, six failed; `stack-check` run `8533af80` on the old source, all three `card-sizes`
          cases and the three `tracking-journey` modes failed (one 194px card at 390px, five columns at 1280px)

    - [x] **3.3.b Use the function in the catalog grids**
        - `VirtualizedMovieGrid` and `SequentialMovieGrid` take the count and width from `cardLayout` for the measured
          container, 16px across and `ROW_GAP` down, the last row at the left; the row height is computed from the
          width, and the virtualizer measures again on every width change and waits for the first width before
          restoring a return. `GridSkeletonLoader` takes the same columns. `MovieCollectionLayout`'s side padding
          went; its 1400px limit never binds inside the page's 1376px. `CARD_WIDTH` and `calculateColumnCount` went
        - After the build, the three grids' measuring became one `useMeasuredWidth` hook

    - [x] **3.3.c Checks**
        - Related tests: 37 files, 601 passed; the full suite (4,300) in the build's run, whose first try hit the
          inbox's known `MovieDetail.test.tsx` flake ("expected 1 to be 2" on the cached detail's second list read),
          passing alone and on the rerun; lint, format and type-check
        - `stack-check` run `7b930e91`: `card-sizes`, `back-to-results` and `tracking-journey` passed; `browse.spec.ts`
          failed 4 of 4 repeated. Its next page loads on the first scroll (shown with the page's state logged), but the
          spec wheeled on until the response landed and then searched only downward for the new page's first film,
          which the denser grid places higher than the five-column one did. It now stops at the request and scrolls
          up when the film is above: run `a6672a86`, 4 of 4 passed

- [x] **3.4 Check the sizes in a browser — R20, R21, R23, R33, R34**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - A search of `frontend/src` for `CARD_WIDTH`, `libraryColumnCount`, `orderedMovieRowLayout`, `posterRowLayout`
      and `calculateColumnCount` as whole words finds nothing
    - `stack-check` run `52573ee1`: `card-sizes.spec.ts`, `back-to-results.spec.ts`, `tracking-journey.spec.ts`,
      `list-order.spec.ts` and `library.spec.ts`, 29 passed

### **Phase 4:** A card's controls cover less of its poster

_Mode:_ `slice` — closes on marks set, a film added to Next Up and taken out, and its place typed, by mouse, keyboard
and touch.

_Exit criterion:_ `card-layout.spec.ts`'s control and touch-target checks, `list-order.spec.ts` and
`tracking-journey.spec.ts` pass in Chromium.

- [x] **4.1 The hover bar is one row, with the list action in the poster's corner — R11, R12, R33**

    **Goal:** A pointer visitor sets marks from one bar at the poster's foot and adds or removes a film from a corner
    button, and a film added from the Watchlist's grid joins the end of Next Up.

    - [x] **4.1.a Change the tests**
        - A headless Codex build (gpt-6.2-sol). `MovieCardControls.test.tsx`: the bar's four controls in one row, each
          mark outlined off and filled on, Log's pen, the lock; the 28px corner button, 6px in, on the bar's surface,
          named as today, showing with the bar. `WatchlistCardActions.test.tsx`: joins at the end by click, Enter and
          Space, a failed join's retry, and focus handed on as the reads settle; the save body has no
          `next_up_position`. `WatchlistSection.test.tsx`: a join at the end from the corner's plus changes Home's lead
          from an empty Next Up, its first read held. `FilmPageRendering.test.tsx`: no pool fields
        - `card-layout.spec.ts`: only the Next Up film has a field, and the corner button's size, inset, surface and
          separation on hover and focus. `list-order.spec.ts`: both films join from the corner's plus, in order, and
          leave from its X
        - Red run `d4d2545d`: 18 failed. The lock, already drawn, was shown failing with the unlocked icon in its place
          (run `30525d97`)

    - [x] **4.1.b Implement in `MovieCardActions`**
        - The bar is one solid row of Watched, Like, Watchlist and Review or log, the marks from `markIcons`; the list
          action is a corner button on the bar's surface, both shown together on hover or focus. The grid's
          `MoviePlaceInput`, the add button's press and focus tracking, `hasPendingNumberedJoin` and the client's
          `next_up_position` went; the server keeps the field

    - [x] **4.1.c Checks**
        - Related tests: 1,285 passed; the full suite (4,291); lint, format and type-check, in the build's runs and
          lint and format again after
        - `stack-check` run `0dc45a2b`: `card-layout.spec.ts`, `list-order.spec.ts` and `tracking-journey.spec.ts`, 25
          passed

- [ ] **4.2 A quiet touch button opens a menu that shows each mark once — R10, R11, R13 to R15, R32, R33**

    **Goal:** A signed-in touch visitor opens a menu from a 28px round button, reads the film's title and year in it,
    sets several marks without it closing, and every target answers in 48px by 48px.

    - [ ] **4.2.a Change the tests**
        - `contrast-checks.test.ts`: the registered pair, `on-backdrop` on `backdrop` laid over a fixed white, not a
          palette token or `on-backdrop` itself, at 3:1 or more in every palette and mode. `contrast.ts`'s tests: an
          `rgba` color resolves, laid over what lies beneath it, and a literal color serves as the bottom layer
        - `MovieCardControls.test.tsx`: the button is 28px and round, 6px in, three dots in `on-backdrop` on `backdrop`,
          and answers in 48px. The menu: the title and year; Watched, Like, Watchlist and Log in one row, each an icon
          over its name, Log's its pen; then the list action. The marks are `menuitemcheckbox` items, walked by arrow
          keys in reading order; a mark fills and the menu stays open; Log and the list action close it; Log is named
          "Review or log"; the lock's reason shows only once Watched is pressed
        - Focus (R15): a mark that takes its film out of the list closes the menu with its card, and focus moves as
          today. The personal pages' focus tests pass with the menu open between marks: search the tests for `Actions
          for` (`WatchlistCardActions.test.tsx`, `LibraryFavorites.test.tsx`, `LibraryGrid.test.tsx` among them)
        - `card-layout.spec.ts` (R32): by touch, the button and every item of the open menu (the marks, Log and the list
          action) answer in at least 48px by 48px: a tap near each edge of that square reaches the control, not what
          lies beneath. `tracking-journey.spec.ts` (R33): the marks and Log by touch, the menu staying open between
          marks
        - Expect tests to FAIL initially

    - [ ] **4.2.b Implement**
        - `on-backdrop`, white in every palette, in the semantic color types and each palette adapter, with its pair in
          `contrast-checks.ts`. `resolveColorStack` reads hex colors only, and every palette's `backdrop` is `rgba(0, 0,
          0, 0.7)`: it learns to read an `rgba` color and to take a literal color as a layer, so the pair lays
          `backdrop` over a fixed white and resolves in the test and in `verify-contrast` alike
        - The button in `MovieCardActions`: 28px, round, three dots, its touch area 48px square from the corner
        - The menu as R14 sets it; marks don't close it

    - [ ] **4.2.c Run the related tests and `verify-contrast`, and `card-layout.spec.ts` and `tracking-journey.spec.ts`
      through `stack-check` - should now PASS**

- [ ] **4.3 Next Up's number is a badge that becomes its field — R15, R16, R32, R33**

    **Goal:** Next Up's cards show their place in a small badge, and pressing it, by pointer, touch or keyboard, opens
    today's field within the same event with its number selected.

    - [ ] **4.3.a Change the tests**
        - The badge: a button named "Place of {title} in Next Up: {place}", 24px tall and at least 24px wide, in
          `primary` and `on-primary`. A press puts `MoviePlaceInput` in its place, focused within the press's event with
          its number selected. Enter or leaving moves the film; a number past the end puts it last; anything else, or
          Escape, changes nothing. The badge returns, with focus unless the visitor moved on, after each way out: Enter
          with the same number or with one that isn't a number, Escape before or after typing, and leaving for another
          control. By touch, the badge and the open field each answer in 48px
        - Tests that read a row card's field read its badge, and open it to type: search the tests for `Place of`
          (`OrderedMovieRow.test.tsx`, `OrderedMovieRendering.test.tsx`, `WatchlistPlace.test.tsx`,
          `WatchlistArrange.test.tsx`, `FilmPageRendering.test.tsx`, `FilmPagePicker.test.tsx` and
          `WatchlistCardScope.test.tsx` among them). Arrange's fields stay
        - Focus restores to a badge by its kind: `describeMovieListControl` knows it
        - `list-order.spec.ts` (R33): Next Up's order reads from its badges and Arrange's from its fields; a typed
          number moves a film and Enter returns focus to its badge; a visitor who moved on keeps the focus and the view
          they moved to. Its field text-size check opens the field first. `card-layout.spec.ts` (R32): the badge, the
          list action and the bar each stay at least 24px, inside the poster and apart, on hover and on focus; by touch,
          the badge and the open field each answer in at least 48px by 48px, a tap near each edge of that square
          reaching them and not the poster's link; one tap on the badge focuses the field within the tap's event, its
          number selected, as `list-order.spec.ts` checks the add field
        - Expect tests to FAIL initially

    - [ ] **4.3.b Implement**
        - A badge in `OrderedMovie`'s `posterControl`, 6px in from the top left, its number 13px semibold with tabular
          figures. The press handler swaps in the field and focuses it synchronously, so a phone opens its keypad in the
          same tap
        - `MoviePlaceInput` tells its owner when editing ends, moved or not, since `onPlace` fires only when the place
          changes; Arrange's fields, which stay open, ignore it
        - `movieListFocus`'s control selectors gain the badge. `OrderedMovie`'s reveal after a typed move checks that
          its field still has focus; once Enter returns focus to the badge, it checks the badge, as
          `list-order.spec.ts`'s long Enter move shows

    - [ ] **4.3.c Run the related tests, and `list-order.spec.ts` and `card-layout.spec.ts` through `stack-check` -
      should now PASS**

- [ ] **4.4 Check the controls in a browser — R12 to R16, R32, R33**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - Run `card-layout.spec.ts`, `list-order.spec.ts` and `tracking-journey.spec.ts` through `stack-check`, one run at a
      time
    - A failure stops the work under the Quality Gate Failure Protocol; its fix is a revision task, never made here

### **Phase 5:** Home's watchlist leads with the film's still

_Mode:_ `slice` — closes on Home leading with a stored still behind its panel, focus following a film that leaves, and
the documents describing the new card.

_Exit criterion:_ `home-watchlist.spec.ts` and `list-order.spec.ts` pass in Chromium, and the server's tests show the
still stored and listed.

- [ ] **5.1 The server stores each film's still, and lists carry it — R30, R37**

    **Goal:** A stored film gains its still's path from its next successful read, bounded as the poster's is, and every
    list of films carries it to the browser.

    - [ ] **5.1.a Write tests**
        - `core/tests/integration/test_models.py`, beside the card migration's test: the new migration adds a nullable
          `backdrop_path` to existing films, and reverses
        - `movie/tests/unit/test_movie_card_mapping.py`: `movie_card_fields` fills `backdrop_path`, or leaves it `None`
          when TMDB has none; its boundary cases gain the field (255 characters accepted, 256 an upstream error)
        - Each writer stores it: `get_or_fetch_card`'s first save, `get_movie_by_id`'s read of a stored film, and
          `refresh_movie_cards`, which passes over a film whose path is too long
        - Both list builders return it: `UserMovieDataService.get_library` and `create_movie_base_from_tmdb`
        - The existing matrices over `title` and `poster_path` gain `backdrop_path`:
          `movie/tests/integration/test_stored_movie_detail.py` (256 characters are a 502 for a stored film and a 200
          for one not stored, nothing written; 255 are stored) and
          `user_movie_data/tests/integration/test_save_service.py`'s first save of an unstorable card, which writes
          nothing
        - Expect tests to FAIL initially

    - [ ] **5.1.b Implement**
        - `Movie.backdrop_path`, a `CharField` of 255, null and blank, with its migration; `movie_card_fields` checks it
          beside `poster_path`. `MovieListItemSchema` gains it, which `MovieDetailSchema` already declares;
          `get_library` and `create_movie_base_from_tmdb` fill it
        - Regenerate the schema and types (`npm run generate-types --prefix frontend`)

    - [ ] **5.1.c Run the `core`, `movie` and `user_movie_data` tests, `makemigrations --check`, ruff and pyright -
      should now PASS**

- [ ] **5.2 `HeroArtwork` takes the large card's image sources — R28**

    **Goal:** The large card's still is TMDB's `w1280`, the original only in the wide layout on a screen of 2x or more,
    and Home's hero keeps the sources it has today.

    - [ ] **5.2.a Write tests in `HeroArtwork.test.tsx`, the redesign's if it has merged**
        - `"card"`: `w1280`, and the original only in the wide layout at 2x or more; left out, today's sources
        - Expect tests to FAIL initially

    - [ ] **5.2.b Implement by what `main` holds - tests should now PASS**
        - With the redesign's `sources` (`"wide" | "narrow"`) on `main`, add `"card"` to it. Without it, introduce
          `sources` with the same name and shape, holding `"card"`, or bring in the redesign's version. The change that
          merges second joins the two unions

- [ ] **5.3 The large card is the film's still behind a text panel — R25 to R29, R33, R35, R36**

    **Goal:** Home's watchlist leads with the first film's still behind a panel that names it, keeps its place while the
    still loads and when it fails, and gives way to an ordinary card when the film has none, as a browser shows with a
    stand-in still.

    - [ ] **5.3.a Change the tests, and write `e2e/home-watchlist.spec.ts`**
        - `LargeFilmCard.test.tsx`: one link to the film. The label reads "Next up on your watchlist" for a Next Up film
          and "On your watchlist" otherwise; then the title, one facts line (year, runtime, genres) without what the
          film lacks, and at most two lines of the overview. A long title takes the overview's lines, all of them if it
          needs them, and is never cut; one too long even for the whole panel is cut at the panel's top, the card
          keeping its height and the link the whole title as its name. Text only in `foreground` and `on-muted`
        - The panel's text: `foreground` and `on-muted` on `background` at 90%, over black and over white, at 4.5:1 or
          more in every palette and mode
        - A film with no stored still leads the row as an ordinary card. Until its still loads, and after it fails, the
          card keeps its height, panel and link over `layer-01`; after a failure a new path for the same film, nothing
          else changed, and the next film's still each load on that same card
        - `WatchlistSection.test.tsx` and `Home.test.tsx` read the lead from the large card's link, or the row's first
          card when that film has no still. `list-order.spec.ts` (R33): Home shows the saved order as ordinary cards
        - `home-watchlist.spec.ts`, local target (R35): it serves a stand-in still (`serveFilmImages` in
          `film-images.ts` if the redesign has merged, otherwise as `servePosters` serves posters) and supplies Home's
          watchlist itself, since the seeded films have no still. Held back, the still leaves the card's field, panel
          and link in place. Once it has decoded, by its `currentSrc`: `w1280` at 1280px on a 1x screen and at 390px on
          a 3x screen, and the original at 1280px on a 2x screen. The label is right and the panel's title whole. At
          390px a title that fits only by taking the overview's lines shows whole over fewer of them, and one of about
          200 characters is cut at the panel's top, the card still 260px tall and its link named in full
        - Expect tests to FAIL initially

    - [ ] **5.3.b Implement**
        - `LargeFilmCard`: 320px tall wide and 260px narrow; `HeroArtwork` with `sources="card"` at its default place; a
          panel in `FilmHero`'s `textPanel` style at the left, 24px above the foot and at most 500px wide, or full width
          along the foot when narrow. A title too long for the whole panel is cut at the panel's top
        - `WatchlistSection` leads with it only when the first film has a `backdrop_path`, and remembers a failure for
          that path only

    - [ ] **5.3.c Run the related tests, and `home-watchlist.spec.ts` and `list-order.spec.ts` through `stack-check` -
      should now PASS**

- [ ] **5.4 Focus on Home follows a film that leaves its watchlist — R15**

    **Goal:** When the film that had focus, or that opened a dialog, leaves Home's watchlist, focus goes where the
    personal pages would send it, and a visitor who has moved on keeps their place.

    - [ ] **5.4.a Write tests in `WatchlistSection.test.tsx`**
        - After a mark, and after Log with the list refreshing before and after the dialog closes: focus to the same
          control on the next film or the one before; to the large card's link when that film now leads; to the first
          film's link when none of those shown remain; to Home's main heading when the section goes
        - A late refresh leaves focus where the visitor moved it, on the same film in another section too
        - A film moving between the row and the large card takes focus to its link in its new place, once any dialog has
          closed, including one that moves while its Log dialog is open
        - Expect tests to FAIL initially

    - [ ] **5.4.b Implement in `WatchlistSection` - tests should now PASS**
        - Build on the personal pages' pieces in `movieListFocus` (`neighborAfterRemoval`, `describeMovieListControl`,
          `matchingMovieListControl`), not a second scheme. Home's `h1` takes focus through `tabIndex={-1}`
        - Log's dialog restores focus itself (`EntryDialogHost`) and tells the list nothing when it closes. So Home's
          cards pass Log a `returnFocus` that resolves Home's target as the dialog closes, with `preferReturnFocus`
          (`EntryDialogOptions`): the card's own control while it remains, otherwise the target a refresh during the
          dialog chose. `MovieCardActions` takes that resolver from its list through `PosterScroller`. A refresh after
          the close finds focus on that control or the page, and `WatchlistSection` moves it as after a mark
        - The retried log's change (#315) reworks Log's save in `EntryForm` and `useMovieEntries`; build on its version
          if it has merged

- [ ] **5.5 The large card's crop is looked at over real stills — R28**

    **Goal:** The still's default place (50% across, 28% down) is kept only after a look at real stills, wide and
    narrow.

    - On the worktree's browsable stack, which loads TMDB's images: add about a dozen films with stills to the
      watchlist, whose first save stores the still, then bring each to the head of Next Up in turn and shoot Home's
      large card at 1280px and 390px for review. Home shows only the leading film's still
    - Record the outcome here: the crop is kept, or the work stops for a PRD amendment

- [ ] **5.6 The film page's bar shows the new icons — R11**

    **Goal:** `FilmPanel`'s three marks use the outlined and filled pairs and stay in one row inside its bar on a 360px
    phone.

    - `FilmPanel` takes `markIcons` as `main` holds it when this task starts: the redesign's bar if it has merged,
      today's otherwise. `FilmPanel.test.tsx` shows each pair on and off, the lock and Log's pen
    - The same-row check (R11) lands with whichever of the two merges second. If the redesign is on `main` when this
      task starts, or reaches it before this work merges (merge `main` then, on approval, into the open pull request if
      there is one), add to its `phone-width.spec.ts` 360px check that Watched, Like and Watchlist share one row (one
      top), since it checks only that each control ends inside the bar, and run it through `stack-check`. If this work
      merges first, its close report hands that assertion to the redesign, to add when it reconciles, as the PRD's § 6
      has the second change reconcile the policy and the ADR numbers

- [ ] **5.7 The privacy policy lists the still — R31**

    **Goal:** The policy's list of film details saved from TMDB names the still, and its effective date is the merge's.

    - `PrivacyPolicy`'s list gains the still, and `PrivacyPolicy.test.tsx` reads it. The effective date is set to the
      merge's date before merging; if another change to the policy merged first (the redesign's, or the retried log's),
      this change reconciles the list and the date

- [ ] **5.8 The two ADRs record the decisions, and the documents follow — R38**

    **Goal:** Two ADRs record D1 to D24 reading `Proposed`, and no strategy, reference document, theme comment or
    development page still describes the old card.

    - ADR A, "Show films as posters with one line under them", records D1 to D20 and supersedes in part ADR-042, ADR-050
      and ADR-056 as the PRD's § 8 says; ADR-048 stands at a new height. ADR B, "Lead Home's watchlist with the film's
      still", records D21 to D24, supersedes in part ADR-046 and extends ADR-026. Each takes the next free number on
      `main` and the open branches when written (061 and 062 as of 2026-12-11); the close report names them
    - `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and `strategy-testing-methodology.md` describe
      `card-layout.spec.ts`'s new measures and the three new specs; `strategy-color-tokens.md` lists `on-backdrop`
    - R38's search of the strategies, reference documents, theme comments and development page, for "movie card" and the
      score's chip wording; R38 names what it finds today. The film page's score stays as it is
    - The superseded ADRs' Status lines change when these two are accepted, at verification. Markdown lint passes

- [ ] **5.9 Check Home and the journey in a browser — R15, R25 to R29, R33, R35**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - Run `home-watchlist.spec.ts`, `list-order.spec.ts` and `legal-pages.spec.ts` through `stack-check`, one run at a
      time, and the server's tests 5.1 names
    - A failure stops the work under the Quality Gate Failure Protocol; its fix is a revision task, never made here

### **Phase 6:** Verification

- [ ] **6.1 Verify the work** (load `archive-completed.md` § 1, for criteria 1 to 16. Criterion 1's runs of
  `card-layout.spec.ts` in WebKit and in Firefox go one at a time. Criterion 8's 360px check, with the same-row
  assertion, runs on a tree holding both: this branch if the redesign has merged, or else a temporary merge of the two;
  its run is recorded beside the criterion)

- [ ] **6.2 Prove criterion 17 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** The cards, Home's still and the privacy policy are shown working on staging with real films and images,
    with the evidence recorded beside the criterion.

## Implementation Notes

- **Merge `main` before Phase 1, once approved.** This branch forks from `0d954555`. `main` adds lowercase code comments
  (keep the style), `pageContainerProps`' `8xl` width (R20 holds at 1440px), and the phone's field text size in the
  input recipe, no longer in `MoviePlaceInput`
- **The film page's redesign** (`technical/movie-detail-redesign`) builds beside this work, and neither waits. Shared:
  `HeroArtwork` (5.2), `FilmPanel` (5.6), `OrderedMovieRow`, whose arrows it moves to `rowArrowProps` (3.2),
  `usePosterScroll`, whose people rows pass their own layout (3.1), `PrivacyPolicy` (5.7) and the three accounts of
  browser coverage (5.8). Its `film-images.ts` stands in for stills (5.3). Check what `main` holds when each of those
  tasks starts, and run `node scripts/worktree.mjs overlap` on those files before the build and before the merge.
  `overlap` lists only what isn't on `main` yet, so before asking to merge, also check `main` itself for the redesign:
  if it landed while the pull request was open, 5.6's same-row assertion joins the pull request and runs. Check again
  right before the merge itself, after approval: a redesign merged in between holds the merge for that assertion, its
  run and a new ask
- **The retried log** (#315) also changes `PrivacyPolicy` (5.7), Log's save (5.4) and
  `tests/integration/tracking-journey.test.tsx` (2.2), and takes ADR-059
- **Library behavior is read from source.** Every round of the PRD's review found the tooltip's behavior assumed from
  its settings. Read the machine before relying on a close, and test the close in a browser
- **Spec changes ride the task that breaks them.** Where a spec changes twice (`tracking-journey.spec.ts`' size in 2.2
  and 3.3; `card-layout.spec.ts`'s controls in 4.1 to 4.3), the task names the state in between
- **Browser runs** go through `arc-offload node scripts/stack-check.mjs e2e <specs>`, one Playwright run at a time per
  checkout (a WebKit run in Playwright's container and a routed `stack-check` from one checkout both fail). WebKit and
  Firefox: `--browser=webkit` or `--browser=firefox` straight after `e2e`
- **Synthetic geometry** in `tests/helpers/` (`measuredCollectionGeometry.ts`, `list-geometry.ts`, `drag-geometry.ts`)
  supplies sizes to jsdom; change it only where a test's arithmetic depends on a real card size
- **New specs** scan what they reach with `scanPage`, as the others do (criterion 15)
- **Code comments** say what the code does: no requirement numbers, task numbers or process names

## Success Criteria

### Implemented

- [ ] 1. **The line.** In `card-layout.spec.ts` at 138px, a card with a four-digit year, five stars and a 10.0 score,
  and one with no year, keep the year, the mark and the score inside the line and apart, and each card is its width ×
  1.5 + 28px tall: signed in, in Chromium, and once each in WebKit and Firefox. (R1, R3, R32)
- [ ] 2. **Two across on a phone, one space for every page.** At 390px, Explore shows two cards across, both wholly
  inside the window, and every grid on the personal pages shows two. At 1280px, Explore's cards are as wide as the
  Library's grid cards, seven across, at the width the shared function gives for the page's content width. (R18 to
  R21, R34)
- [ ] 3. **One rule.** Tests of the shared function give every size in R20's table, for 768px of space four 180px grid
  cards, for 138px of row space one card alone, and for 120px one 138px card. Explore, Search, the Library, the
  Watchlist, Next Up, Favorites and Home's rows all take their widths from it; no other function sets a card's width.
  (R18 to R20, R24)
- [ ] 4. **Resizing.** After a resize that keeps the number across, Explore's rows are one card and one gap apart and
  the grid's height matches; `back-to-results.spec.ts` restores a position within the first response and past it.
  (R23, R33)
- [ ] 5. **Marks.** Tests show R4's order, each list leaving out its marks with a filter on, the bookmark on an unrated
  film wanted again in the Library and in Favorites, and a signed-out card with none. `list-order.spec.ts` shows a heart
  on the Library's liked film; `tracking-journey.spec.ts` shows a rated film's stars alone. (R4, R5, R33)
- [ ] 6. **The title.** In the browser check, a title opens above its poster after 1.5 seconds on hover, at once on the
  next poster, at once after a control's name and on keyboard focus; it stays open with the pointer on it as focus moves
  to something with no tooltip, gives way to the next poster's title when focus moves there, the first gone by the end
  of its fade, and closes on Escape. A pointer that spends more than 150 ms between leaving a poster and reaching its
  title keeps the title open. A Tab that scrolls Explore's page, and the first Tab onto a Next Up card out of view,
  leave the title open once the scrolling stops. Component tests show the wait back after a second off the cards, and a
  title opened by the pointer closing on scroll, after a keyboard visit too. (R8, R9)
- [ ] 7. **No poster.** Tests show the title on the placeholder for a film with no poster and for one whose poster
  fails, a new path for the same film, and nothing else changed, loading on the same card after a failure, and "No
  Image" kept elsewhere. (R6)
- [ ] 8. **Controls.** Tests show the three icon pairs (Watched, Like, Watchlist) on and off, the lock in Watched's
  place when it is locked, and Log's icon, in the hover controls, the touch menu and `FilmPanel`; the list action in the
  corner; no number field on a Watchlist grid card; a film added there joining the end of Next Up; the touch menu's
  row, staying open after a mark and closing after Log and the list action; and the lock's reason shown only once
  Watched is pressed. Once both this work and the film page's redesign are in, the redesign's 360px check
  (`phone-width.spec.ts`) passes with the new icons in `FilmPanel`. (R11 to R14)
- [ ] 9. **Touch targets.** In `card-layout.spec.ts`, the touch button, the badge, the open field and each item of the
  open menu answer in at least 48px by 48px, and the hover controls stay at least 24px, inside the poster and apart.
  (R12 to R14, R16, R32)
- [ ] 10. **Next Up's number.** By pointer, keyboard and touch, pressing a badge opens the field within the press's own
  event with its number selected; typing a place and Enter moves the film and returns focus to its badge; Escape
  changes nothing; a visitor who tabs on keeps their place. (R16, R33)
- [ ] 11. **Focus when a film leaves.** Tests show Home moving focus to the next card, to the large card's link, to the
  first film's link when none of those shown remain, and to its heading, after a mark and after Log in both orders of
  close and refresh, following a film that moves between the row and the large card, with focus or while its Log
  dialog is open, and leaving it where a visitor moved it. The personal pages' focus tests pass, with the menu now
  staying open. (R15)
- [ ] 12. **Home's large card.** In a browser spec with a stand-in still, the card shows the still behind its panel
  with the right label and the panel's title uncut. By its `currentSrc`, the still is the `w1280` image at 1280px on a
  1x screen and at 390px on a 3x screen, and the original at 1280px on a 2x screen. At 390px a title that fits only by
  taking the overview's lines shows whole. Component tests show Home's hero with the sources it has today, the ordinary
  card for a film with no still, the plain field for a still that fails, and after a failure a new path for the same
  film, with nothing else changed, and the next film's still, each loading on that same card. (R25 to R29, R35)
- [ ] 13. **The stored still.** Server tests show the migration, the 255-character bound, each writer storing
  `backdrop_path`, and both list builders returning it; the generated types carry it. (R30, R37)
- [ ] 14. **The Library's date.** In `library.spec.ts`, under the Last watched sort, a narrow card shows the date alone
  inside the card with "Last watched" in its accessible name; under another sort no card has the line. (R7, R33)
- [ ] 15. **Accessibility.** The browser specs' scans pass with no new baseline entry, in both color modes where they
  run both. A component test holds the large card's panel text at 4.5:1 or more over black and over white in every
  palette. (R26, § 6, § 7)
- [ ] 16. **Documents.** The two ADRs are among the numbered ADRs; the privacy policy lists the still with a new
  effective date; the three accounts of browser coverage describe the new checks; the color token strategy lists
  `on-backdrop`; and R38's search of the strategies, the reference documents, the theme's comments and its development
  page finds no passage still describing the old card's score, links or surface. (R31, R38)

### Proven live

- [ ] 17. **On staging after the merge,** at 1280px and on a phone: Explore, the Watchlist and the Library show the
  card sizes in R20; Home's watchlist leads with the still of a real film known to have one on TMDB, after that film
  has been opened or refreshed and Home is reloaded; a poster's title opens on hover at 1280px; and on the phone, the
  touch menu shows the film's title and year. The privacy policy there gives the date of the merge. (R20, R25 to R31)
