# Task List: Film Cards

**PRD:** `prd-film-cards.md`
**Created:** 2026-12-11
**Branch:** `technical/film-cards`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-21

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
- The film page's bar, its icons included, or the app's other tooltips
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

- [x] **4.2 A quiet touch button opens a menu that shows each mark once — R10, R11, R13 to R15, R32, R33**

    **Goal:** A signed-in touch visitor opens a menu from a 28px round button, reads the film's title and year in it,
    sets several marks without it closing, and every target answers in 48px by 48px.

    - [x] **4.2.a Change the tests**
        - A headless Codex build (gpt-6.2-sol). `contrast.test.ts`: an `rgba` color blends over the layer beneath it,
          and a literal color serves as the bottom layer. `contrast-checks.test.ts`: `on-backdrop` on `backdrop` over a
          fixed white, registered and at 3:1 or more in all ten palettes and modes
        - `MovieCardControls.test.tsx`: the round 28px button in a 48px corner target, its dots and surface; the menu's
          title and year, the row of icons over names, then the list action; arrow keys in reading order; each mark
          filling with the menu open; Log ("Review or log") closing it; the lock's reason only once Watched is pressed.
          The personal pages' focus tests (`WatchlistCardActions`, `LibraryFavorites`, `LibraryGrid`, `FilmPagePicker`)
          with the menu open between marks and the list action last
        - `card-layout.spec.ts`: by touch, the button and each menu item answer in at least 48px, taps near all four
          edges reaching them. `tracking-journey.spec.ts`: Watched, Like and Watchlist in one opening of the menu, then
          Log closing it
        - Red run `bfc66a12`: 16 failed. Three focus cases changed for the list action's new place were shown failing
          against the old menu (run `56576f3d`)

    - [x] **4.2.b Implement**
        - `on-backdrop`, white, in the color types and the five palette adapters, with its pair in
          `contrast-checks.ts`; `resolveColorStack` reads `rgba` colors, compositing them over the layers beneath, and
          takes a literal color as a layer
        - The trigger is a transparent 48px square at the poster's corner holding a 28px round `backdrop` dot in
          `on-backdrop`, 6px in. The menu holds the title and year, Watched, Like, Watchlist and Log in one row (the
          marks `menuitemcheckbox` items from `markIcons`, kept open on select), the lock's reason in a status line once
          Watched is pressed, then the list action

    - [x] **4.2.c Checks**
        - Related tests: 3,645 passed; the full suite (4,298); `verify-contrast` (1,518 pairs); lint, format and
          type-check, in the build's runs, and lint, format and `verify-contrast` again after
        - `stack-check` run `41d6230d`: `card-layout.spec.ts` and `tracking-journey.spec.ts`, 7 passed

- [x] **4.3 Next Up's number is a badge that becomes its field — R15, R16, R32, R33**

    **Goal:** Next Up's cards show their place in a small badge, and pressing it, by pointer, touch or keyboard, opens
    today's field within the same event with its number selected.

    - [x] **4.3.a Change the tests**
        - A headless Codex build (gpt-6.2-sol). `OrderedMovieRow.test.tsx`: the badge's name, size and colors; the field
          focused with its number selected within a pointer press, a touch, Enter and Space; 48px touch targets for the
          badge and the open field; focus restored to a badge by its kind. `WatchlistPlace.test.tsx`: each way out
          (Enter moving, past the end, the same number, an empty field, zero, a negative, a fraction, a word, Escape
          before and after typing, leaving for another control), where focus goes, and a refused move. The other tests
          that read a row card's field read its badge and open it to type; Arrange's fields stay
        - `list-order.spec.ts`: Next Up's order from its badges and Arrange's from its fields; Enter returns focus to
          the moved film's badge; a visitor who moved on keeps the focus and view. `card-layout.spec.ts`: the badge, the
          list action and the bar inside the poster and apart on hover and focus; the 48px touch edges; one tap
          focusing the field with its number selected
        - Red run `4ad30483`: 42 failed; two Arrange blur cases moved to the badge were shown failing against the old
          code (run `779f04fa`)

    - [x] **4.3.b Implement**
        - `OrderedMovie`'s `posterControl` is a badge button (24px tall, `primary` on `on-primary`, its number 13px
          semibold in tabular figures) that a press swaps for `MoviePlaceInput` under `flushSync` and focuses at once.
          `MoviePlaceInput` gains `onEditEnd`, which the badge uses to return, taking focus back only when nothing else
          holds it; Arrange's fields don't pass it. The card's poster control sits 6px in, its children 48px square on
          a device without hover
        - `movieListFocus`' control selectors gain the badge; the reveal after a typed move accepts focus on the field
          or on the badge it returned to

    - [x] **4.3.c Checks**
        - Related tests: 36 files, 580 passed; the full suite (4,310) twice; lint, format and type-check, in the build's
          runs, and lint and format again after
        - `stack-check` run `07693225`: `list-order.spec.ts` and `card-layout.spec.ts`, 24 passed

- [x] **4.4 Check the controls in a browser — R12 to R16, R32, R33**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - `stack-check` run `f384adef`: `card-layout.spec.ts`, `list-order.spec.ts` and `tracking-journey.spec.ts`, 27
      passed

### **Phase 5:** Home's watchlist leads with the film's still

_Mode:_ `slice` — closes on Home leading with a stored still behind its panel, focus following a film that leaves, and
the documents describing the new card.

_Exit criterion:_ `home-watchlist.spec.ts` and `list-order.spec.ts` pass in Chromium, and the server's tests show the
still stored and listed.

- [x] **5.1 The server stores each film's still, and lists carry it — R30, R37**

    **Goal:** A stored film gains its still's path from its next successful read, bounded as the poster's is, and every
    list of films carries it to the browser.

    - [x] **5.1.a Write tests**
        - A headless Codex build (gpt-6.2-sol). The migration adds a nullable `backdrop_path` to an existing film and
          reverses; `movie_card_fields` fills it or leaves it `None`, 255 characters accepted and 256 an upstream error;
          the first save, a stored film's detail read and `refresh_movie_cards` (passing over a film whose path is too
          long) store it; `get_library` and `create_movie_base_from_tmdb` return it; the stored-detail matrix (256 a 502
          for a stored film and a 200 for one not stored, nothing written; 255 stored) and the first save of an
          unstorable card, which writes nothing
        - Red: `stack-check` backend run `3f489a6f`, all 15 new cases failed

    - [x] **5.1.b Implement**
        - `Movie.backdrop_path` (`CharField` 255, null and blank) and migration `0011_movie_backdrop_path`; the shared
          card mapping validates it beside `poster_path`, so all three writers store it; `MovieListItemSchema` carries
          it, and the library and TMDB list builders fill it. The watchlist endpoint's expected response gains `null`
          for a film without a still. Schema and types regenerated

    - [x] **5.1.c Checks**
        - `stack-check` backend run `84db086a`: `core`, `movie` and `user_movie_data`, 1,758 passed;
          `makemigrations --check` in the worktree's container (the host venv lacks `libpq`), no changes; ruff, ruff
          format and pyright; the frontend's type-check on the regenerated types

- [x] **5.2 `HeroArtwork` takes the large card's image sources — R28**

    **Goal:** The large card's still is TMDB's `w1280`, the original only in the wide layout on a screen of 2x or more,
    and Home's hero keeps the sources it has today.

    - [x] **5.2.a Write tests in `HeroArtwork.test.tsx`**
        - `main` doesn't hold the redesign, so the file is new: `"card"` gives `w1280` with no `srcset` and one source,
          the original, from `lg` (`64em`, the card's wide layout) at 2x or more; left out, a cropped hero keeps its
          large-window source and its 1x and 2x `srcset`, and a contained one only the `srcset`
        - Red run `bd7603bf`: the `"card"` case failed on the `srcset`. The two cases left out, met by today's code,
          each failed with its rule removed (runs `b742745f` and `25690fb6`)

    - [x] **5.2.b Implement**
        - `HeroArtwork` takes `sources?: "card"` with an `ORIGINAL_MEDIA` map, the redesign's name and shape, so the
          change that merges second joins the two unions. Green run `f9fb0625`; related tests 11 files, 127 passed;
          lint, format and type-check

- [x] **5.3 The large card is the film's still behind a text panel — R25 to R29, R33, R35, R36**

    **Goal:** Home's watchlist leads with the first film's still behind a panel that names it, keeps its place while the
    still loads and when it fails, and gives way to an ordinary card when the film has none, as a browser shows with a
    stand-in still.

    - [x] **5.3.a Change the tests, and write `e2e/home-watchlist.spec.ts`**
        - A headless Codex build (gpt-6.2-sol). `LargeFilmCard.test.tsx`: one link, both labels, the facts line without
          missing facts, text in `foreground` and `on-muted`, and a title too long for the panel kept whole in the link's
          name. `contrast-checks.test.ts`: `foreground` and `on-muted` on `background` at 90% over black and over white,
          at 4.5:1 in all ten palettes and modes. `WatchlistSection.test.tsx` and `Home.test.tsx`: the lead read from
          the large card's link, or the row's first card for a film with no still; the field held while the still loads
          and after it fails; a new path and the next film loading on the same card. `list-order.spec.ts`: Home's saved
          order as ordinary cards
        - `home-watchlist.spec.ts`: a gated stand-in still and a supplied watchlist; the field, panel and link held
          until the still decodes; `currentSrc` `w1280` at 1280px 1x and 390px 3x and the original at 1280px 2x; both
          labels; at 390px a title over fewer overview lines, and a 197-character one cut at the panel's top in a 260px
          card, its link's name keeping all of it
        - Red: unit run `830122ea`, 20 failed; `stack-check` run `9f12d8c9` on the old source, the four
          `home-watchlist` cases and `list-order`'s Home order failed

    - [x] **5.3.b Implement**
        - `LargeFilmCard`: one link over `layer-01`, 260px narrow and 320px from `lg`, `HeroArtwork` with
          `sources="card"`, and a panel on `background` at 90% (the hero's `textPanel` style), at the left 24px above the
          foot and at most 500px wide, or full width along the foot; the label, the title (never cut, taking the
          overview's lines), the facts line and two overview lines. `WatchlistSection` leads with it only when the first
          film has a `backdrop_path`, and remembers a failed path only. The four panel pairs join `contrast-checks.ts`
        - The build named the link by its title alone; the browser's accessibility scan failed it
          (`label-content-name-mismatch`: a control's visible text belongs in its name). The link takes its name from its
          content, as before, which keeps the whole title, and the tests check that the name holds the whole title.
          The spec's line counter counted Chromium's two rects for one overview line as two lines; it counts distinct
          lines

    - [x] **5.3.c Checks**
        - Related tests: 1,655 passed in the build, 107 after the fix; the full suite (4,320); `verify-contrast`; lint,
          format and type-check
        - `stack-check` run `62b48004`: `list-order` passed, `home-watchlist` failed for the two causes above, each shown
          in the browser (the line boxes logged in a throwaway copy). Run `331f7c79`: `home-watchlist.spec.ts` and
          `list-order.spec.ts`, 23 passed

- [x] **5.4 Focus on Home follows a film that leaves its watchlist — R15**

    **Goal:** When the film that had focus, or that opened a dialog, leaves Home's watchlist, focus goes where the
    personal pages would send it, and a visitor who has moved on keeps their place.

    - [x] **5.4.a Write tests in `WatchlistSection.test.tsx`**
        - A headless Codex build (gpt-6.2-sol). 25 cases: after a mark, and after Log with the list refreshing before
          and after the dialog closes, focus goes to the same control on the next film or the one before, to the large
          card's link when that film now leads, to the first film's link (in the row or the large card) when none of
          those shown remain, and to Home's main heading when the section goes; a removed film's touch menu closes onto
          the next film's menu button; Log's target follows the order just before the film left; a film moving between
          the row and the large card takes focus to its link, with focus or while its Log dialog is open; a late refresh
          leaves focus on another control, or on the same film in another section
        - Red run `2dcb232b`: 23 failed on today's code. The two late-refresh cases passed there, and failed with the new
          code's guard for focus elsewhere removed (run `8f5601b6`)

    - [x] **5.4.b Implement in `WatchlistSection` - tests should now PASS**
        - `WatchlistSection` keeps the films' order and which one leads, and tracks the focused film's control through
          `describeMovieListControl`. After a change it moves focus by `neighborAfterRemoval` and
          `matchingMovieListControl`, or to the film's link when it moved between the row and the large card, only while
          focus is on that control or on the page. Home's `h1` takes `tabIndex={-1}` in both of Home's forms
        - Log: `PosterScroller` passes its list's resolver to `MovieCardActions` through a context. The card's Log
          (button or touch menu) gives the dialog a `returnFocus` with `preferReturnFocus`: the card's own control while
          it remains, otherwise the target a refresh during the dialog chose. Elsewhere Log returns focus as before
        - The retried log's change (#315) was already in this branch, from `main` before the build, so Log's save is
          its

    - [x] **5.4.c Checks**
        - Related tests 607 passed; the full suite (4,345); type-check, lint and format
        - `stack-check` run `47056b35`: `home-watchlist.spec.ts` and `list-order.spec.ts`, 23 passed

- [x] **5.5 The large card's crop is looked at over real stills — R28**

    **Goal:** The still's default place (50% across, 28% down) is kept only after a look at real stills, wide and
    narrow.

    - On the worktree's browsable stack, twelve films with stills went to the watchlist and Next Up through the save,
      which stored each still: 2001: A Space Odyssey, The Matrix, Inception, Interstellar, The Godfather, Pulp Fiction,
      Parasite, Blade Runner 2049, Mad Max: Fury Road, Spirited Away, The Fellowship of the Ring and Dune. Each was moved
      to Next Up's head in turn, and Home's large card shot at 1280px on a 1x screen and 390px on a 3x one
    - The crop is kept (Owner). At 390px the still fills the card's height, so only its place across applies. Separate
      work is to aim each still at its faces once this work has merged
    - The panel covered too much at both widths: its top sat 25% to 37% of the way down the card, measured in the page.
      The PRD's amendment of 2026-12-14 drops the overview and fits the panel to its title (5.9), after a look at
      variants of the panel over five of the twelve

- [~] **5.6 The film page's bar shows the new icons — R11**

    **Goal:** `FilmPanel`'s three marks use the outlined and filled pairs and stay in one row inside its bar on a 360px
    phone.

    - Dropped by the PRD's amendment of 2026-12-14: the film page's redesign, which is reworking that bar, takes the new
      icon pairs into `FilmPanel` itself (Owner, 2026-12-11). This work leaves `FilmPanel` alone, and criterion 8 gives
      way to 18, without it

- [x] **5.7 The privacy policy lists the still — R31**

    **Goal:** The policy's list of film details saved from TMDB names the still, and its effective date is the merge's.

    - `PrivacyPolicy`'s list gains the still, and `PrivacyPolicy.test.tsx` reads it. The effective date is set to the
      merge's date before merging; if another change to the policy merged first (the redesign's, or the retried log's),
      this change reconciles the list and the date
    - The list names it "backdrop", the word the policy already uses for these images where it describes TMDB's image
      servers. A new case in `PrivacyPolicy.test.tsx` reads the whole list: red run `ebe64cf1` (1 failed), then related
      tests 80 passed (run `52a0a08c`), lint and format
    - The retried log's change to the policy was already in this branch; the redesign's hasn't merged. The backup
      retention change's (#322) came in with `main`, merging cleanly beside the backdrop, and set the effective date to
      December 15, 2026; this change's own date is set at its merge

- [x] **5.8 The two ADRs record the decisions, and the documents follow — R38**

    **Goal:** Two ADRs record D1 to D24, D28 and D29 reading `Proposed`, and no strategy, reference document, theme
    comment or development page still describes the old card.

    - ADR A, "Show films as posters with one line under them", records D1 to D20 and supersedes in part ADR-042, ADR-050
      and ADR-056 as the PRD's § 8 says; ADR-048 stands at a new height. ADR B, "Lead Home's watchlist with the film's
      still", records D21 to D24, D28 and D29, supersedes in part ADR-046 and extends ADR-026. Each took the next free
      number on `main` and the open branches when written: 061 and 062
    - `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and `strategy-testing-methodology.md` describe
      `card-layout.spec.ts`'s new measures and the three new specs; `strategy-color-tokens.md` lists `on-backdrop`
    - R38's search of the strategies, reference documents, theme comments and development page, for "movie card" and the
      score's chip wording; R38 names what it finds today. The film page's score stays as it is
    - The superseded ADRs' Status lines changed when these two were accepted, at verification (6.1)
    - A headless Codex build (gpt-6.2-sol) wrote ADR-061, "Show Films as Posters with One Line Under Them", and ADR-062,
      "Lead Home's Watchlist with the Film's Still", both `Proposed`, and the documents. Every passage R38 names was
      there and changed: the color token strategy's score rows, decision flow and example, with `on-backdrop` and its
      pair (about 8.5:1 over white); the component styling strategy's decision tree, badge table, `Badge` notes, Movie
      Ratings section and its layer and drag examples, now a content card and an Arrange row; the data quality note;
      the testing strategy's note on the card's links; the comments in `badge.ts`, `types.ts` and `extensions.ts`; and
      the development page's two score captions and its layer example, now "Content card"
    - Left as they are: the testing strategy's fixtures covering "all score badge variants", which describes the
      fixtures; a design research note's hover ideas, a record of its time; and the score component's internal "chip",
      which names both of its forms
    - On review, a lost phrase in the testing strategy and in a gold comment came back, a removed ADR mention in
      `badge.ts` was restored, and one two-sentence comment took its capital and periods
    - Type-check (run `c01f9200`); related tests 3,689 passed (run `611c8924`); lint, format and Markdown lint

- [x] **5.9 The large card's panel fits its title — R25 to R27, R35**

    **Goal:** The panel holds the label, the title and one line of facts with at most two whole genres, no overview, and
    is no wider than its title needs in the wide layout, as a browser shows.

    - [x] **5.9.a Change the tests**
        - `LargeFilmCard.test.tsx`: the labels "Next up" and "Latest addition"; no overview; the facts line with the
          year, the runtime and at most two genres in TMDB's order, a missing fact left out, and no line when none shows
        - `WatchlistSection.test.tsx` and `Home.test.tsx`: the new labels
        - `home-watchlist.spec.ts`: at 1280px, for a title on one line, one that wraps, and one whose balanced lines
          change once the panel narrows (such as "The Two Towers — A Night at the Opera"), the panel is as wide as the
          widest of the title's lines as they wrap in the full 500px (measured in the spec as a reference), the label,
          and the year with the runtime, plus its 48px of side padding, within a pixel; a title whose balanced lines
          would gain a line in the narrowed panel keeps the panel at 500px and shows whole; on one card, a short title
          followed by a long one, and the reverse, ends with the panel a fresh card gives it; 16px above and below the
          text; the title's `text-wrap` is `balance`; no overview. A genre that fits shows, one that doesn't is absent
          and none is cut, a first genre too wide for a film with no year or runtime leaves no facts line, and the
          link's name holds only the genres shown. At 390px the panel runs the card's width with 12px above and below.
          At 1280px and at 390px, for the longest title that fits and the first that doesn't, one of them short with
          long words, the label and the facts line show whole inside the panel's padding, and the title that doesn't fit
          loses only its top lines, its link's name whole; at 1280px a film with no facts line holds one line more. A
          title's lines count as shown only inside the title's own box (the spec's `textLines` checks the card's edge
          today)
        - A headless Codex build (gpt-6.2-sol) wrote the tests and the card. Red: the unit cases 9 failed on today's card
          (run `3539b10c`); the browser's 12 new cases failed on it (run `7a86672b`)
        - The title that gains a line: six copies of "ルパン三世 七人の侍", the case the review raised, gains one only in
          some systems' Japanese fonts: on this work's own machine, not on the runners or in CI, and no title of 2,500
          in the app's own font gains one on either. A test style stands in (Owner, 2026-12-15): in that case, the
          title's letters widen by 2px once its box is narrower than the full panel's. Without the card's recount the
          panel stays at 425px (run `fde691fb`). A component test covers the same branch: it fails without the recount
          (run `9bd73319`)
        - The spec's line helpers join the boxes Chromium splits a line into, such as where the font changes, so they
          count lines, not boxes

    - [x] **5.9.b Implement in `LargeFilmCard` - tests should now PASS**
        - The overview goes; the labels follow R27 and the padding R25; the title takes `text-wrap: balance`, in its own
          box between the label and the facts line, which clips a title too long for the card at its top (its text
          aligned to the box's foot) while the label, the facts line and the padding stay. The facts line holds the year
          and the runtime, then the genres, at most two, taken in order with their separators while the line fits the
          panel's width less its padding, stopping at the first that doesn't fit; those left out aren't rendered. With
          no year or runtime and a first genre too wide, the line is left out
        - In the wide layout the card lays the title out in the full 500px, measures its lines (their client rects), and
          sets the panel's width from the widest of them, the label, and the year with the runtime; it then counts the
          title's lines once in the narrowed panel, and if balancing there added one, sets the panel back to 500px; then
          it fits the genres to the width set. It does this after layout, and again whenever the title, the label or the
          facts change, the card's width changes, or the fonts load, never because the title balanced again. The narrow
          layout keeps the card's width; the genres are fitted in both
        - The title's lines are measured by their client rects, joined by line. The width is the widest line, the label
          or the year with the runtime, plus the padding, rounded up; the recount removes it. The facts are measured in
          a hidden span in the label's type

    - [x] **5.9.c Checks, and a look**
        - Related tests 137 passed (run `1e94a710`); type-check (run `d81bfc44`), lint and format. `stack-check` run
          `754a5af9`: `home-watchlist.spec.ts` and `list-order.spec.ts`, 31 passed; the fallback case again after its
          last change, passed (run `fdc25ed2`)
        - The five films of the panel's variants, shot on the browsable stack at 1280px and 390px: the wide panel fits
          each title, with two genres for The Godfather, one for Pulp Fiction and Spirited Away, none for Dune, and The
          Fellowship of the Ring on two balanced lines; on a phone each shows two. Approved (Owner, 2026-12-15)

- [x] **5.10 Check Home and the journey in a browser — R15, R25 to R29, R33, R35**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - `stack-check` run `6ab6df2c`: `home-watchlist.spec.ts`, `list-order.spec.ts` and `legal-pages.spec.ts`, 51 passed
      in Chromium; backend run `ace490a8`: `core`, `movie` and `user_movie_data`, 1,758 passed. Both on `47040160` with
      the documents of `5d1b5467`

### **Phase 6:** Verification

- [x] **6.1 Verify the work** (criteria 1 to 16, 18 and 19; 8 and 12 were replaced)

    - Each criterion's evidence sits under it in Success Criteria: all met, 8 and 12 replaced by 18 and 19, and 17
      left for staging after the merge (6.2). The verification review ran its two passes and three fix checks, which
      6.1.b to 6.1.h answered; pass 2's findings under a changed browser text size wait in the inbox as app-wide. The
      full runs `17d01f4a` and `752e4b43` predate 6.1.b to 6.1.g: after them the full frontend suite passed
      (`6b33d6fa`, 4,572 tests) and `card-layout.spec.ts` passed in WebKit and in Firefox (`f5120181`, `23c55757`); the
      full Chromium run goes again at the merge with `main`

    - [x] **6.1.a Make the touch-target checks answer in WebKit and Firefox**
        - The verification run found `card-layout.spec.ts`' touch-target tests failing every time outside Chromium
          (10 of 10 each): in WebKit, no tap on the touch menu button clicked; in Firefox, taps on the focused place
          field's lower edge reached the page with no event. Both came from the browsers, not the card
        - Firefox: its own touch selection handles under the field's selected text take the taps (three of seven taps
          delivered nothing with them on, all six clicked with them off). The spec turns them off at its top
        - WebKit: Playwright's WebKit fires no click after a tap whose `pointerdown` was cancelled, shown on a bare
          page. The menu trigger cancels every `pointerdown` and opens on click, so no menu opens by tap there; iOS
          dispatches that click (WebKit bug 195839), and the Owner's iPhone opens the card's menu on staging, whose
          `main` uses the same trigger. The menu test skips in WebKit (Owner, 2026-12-15); the place test runs there
        - The testing strategy's `card-layout.spec.ts` paragraph names the Firefox setting and the WebKit skip
        - `stack-check` runs `4e3aa182` (WebKit: 4 passed, the menu test skipped), `13f0007e` (Firefox: 5 passed),
          `0dde4cac` (Chromium: 5 passed); the Firefox fix first held for 20 of 20 repeats (`81e425a0`). Lint, format,
          type-check and markdown lint
    - [x] **6.1.b Fix what the verification review found in the cards and Next Up's focus**
        - A title closing under the pointer (on Escape, a scroll or a poster-only card) left the shared timing warm
          for good: the card counts its open title as part of itself, and a title taken away fires no pointer leave,
          so the 1.5-second wait never came back. A title closing with the pointer on it now gives up its own hold
          and its card's, the card takes its hold back when the pointer reaches the poster, and a fading title holds
          no pointer. `MovieCardTitle.test.tsx` and `card-title.spec.ts` show the wait back after Escape
        - Clearing that stale state exposed a race in the keyboard handover between titles: the first title closing
          in the render that opens the next let the library close the next one too (Explore signed in, focus moved
          forward by script: 5 of 5 on the committed code, `d2425824`). The first title's own close now waits for that
          render, and the library's handover closes it first; `card-title.spec.ts`' blur test covers it (Owner,
          2026-12-15)
        - Removing a Next Up film with its place field open sent focus to the next film's poster: the focus record
          counts the field and the badge as one control (`movieListFocus.ts`). `FilmPagePicker.test.tsx` covers the
          open field beside the focused badge
        - A title over 130 characters steps the placeholder's text from `5xl` to `4xl`. Measured in Chromium, a
          255-character mixed-case title fills 152% of the poster's height at `5xl` and 85% at `4xl`, and one of 130
          fills 84% at `5xl`; an all-caps title that long would still overflow (106%). At 138px the smaller size
          renders at about 10px. `card-layout.spec.ts` checks the 255-character title inside a 138px placeholder
        - The card re-renders when a film's title, date, score or vote count changes, so a refresh's corrections reach
          a card kept by its film; `MovieCard.test.tsx` covers it
        - Each new test failed first: components `5db6a779`, browser `1d34c6bf`, the handover 8 of 8 (`594baf5f`).
          After: related component tests (59 files, 949 passed, `fea78ea4`; the title's 613 after the handover,
          `d5d97aa8`), the handover and Escape tests 24 of 24 over eight repeats (`8df97b7e`), the five affected specs
          in Chromium, 52 passed (`943a35a4`); lint, format and type-check
    - [x] **6.1.c Tighten the checks the verification review found thin**
        - `card-sizes.spec.ts` at 1280px: both grids span the page's content width, the page beside the room kept for
          a scrollbar less 32px a side, and the cards take the width `cardLayout` gives it; the check had compared
          only the two grids. Headless Chromium's root `clientWidth` counts the kept room, so the check reads the
          root's box
        - `MovieCard.test.tsx`: after a failed poster, the new path's image loads and stays in place of the
          placeholder
        - `home-watchlist.spec.ts`: once the still decodes, it covers the card at full opacity, with the panel at its
          own middle and the still at the card's top right, at each width and density
        - Each failed against a reconstruction, since removed: the page's padding at 48px a side (`d2425824`), the
          still at half height and transparent (`1d34c6bf`), a card remembering a failure for every path (`26dda797`;
          the card has no load handler, so no narrower break fails only the load step). After: the five affected
          specs in Chromium, 52 passed (`943a35a4`)
    - [x] **6.1.d Fix what the fix check found in the hover wait and the placeholder**
        - The card took its hold on the shared timing from React's pointer events, which count its portaled title as
          inside it, so a title gone from under the pointer never released the card. Moving onto a title as Escape
          closed it left the wait off, a path 6.1.b's fix missed; and that fix, releasing the card's hold as a title
          closed, let the timing cool while the pointer went straight from the title to the card's year. The card now
          takes its hold from the page's own pointer events, which count the title as outside it, and 6.1.b's
          card-hold plumbing is gone. `card-title.spec.ts` covers both paths, each failed on `af76235a` (`cb9eab97`).
          A scroll closing the title under the pointer kept the wait in every version tried, so that probe isn't kept
        - The placeholder's title takes the largest of `5xl` to `xl` at which it fits, measured as it draws and again
          as fonts load, in place of the step at 130 characters. `card-layout.spec.ts` checks six titles at 138px: the
          255-character mixed-case one, long words, an all-caps subtitle, 128 characters of wide words, 255 wide glyphs
          and 255 Japanese characters; three overflowed on `af76235a` (`cb9eab97`). First tried by hand: every shape fit
          at 36, 30 or 24px but the wide glyphs, which need 20px (`ea11a9a4`)
        - After: related component tests, 59 files, 952 passed (`b84516a0`); the five affected specs in Chromium, 54
          passed (`970fee7a`); lint, format and type-check
    - [x] **6.1.e Tighten the refresh test and the still's check**
        - `MovieCard.test.tsx`: one refresh case each for the title, date, score and vote count, the count crossing
          ten; each failed with only its own comparison removed (`cec41fbe`, `e5f538f6`, `7ab737ff`, `34f55142`)
        - `home-watchlist.spec.ts`: a screenshot pixel at the card's top right, beside the panel, shows the gray
          stand-in; with the still letterboxed (`object-fit: contain`) it failed at each width and density
          (`858a12f6`)
        - After: the five affected specs in Chromium, 54 passed (`970fee7a`)

    - [x] **6.1.f Fit the placeholder's title at larger default text**
        - The placeholder's sizes follow the browser's default text, so at a larger setting a long title could overflow
          even `xl`, and the poster's frame cut it off. Past the last size the title now shrinks a tenth at a time until
          it fits; at the usual default every title keeps the size it had
        - `card-layout.spec.ts` checks the six titles at 16px and at 32px default text, twice the usual; at 32px five
          overflowed on `eea0b2a8` (`4f106b4b`), and the 24px default the review tried overflowed the widest letters
        - After: related component tests, 59 files, 952 passed (`7e2fe5a6`); `card-layout.spec.ts` in Chromium, 7
          passed (`d46a2d3a`); lint, format and type-check

    - [x] **6.1.g Fix what pass 2 found in the title and the placeholder**
        - A title too tall for the room above and below its poster, such as a 255-character title in capitals in a
          460px-high window, opened partly past the window's top. It may now slide over its poster (`overlap`).
          `card-title.spec.ts` checks it shows whole there; it failed on `8e309424`, 69% in view (`ae53a0ed`)
        - A placeholder title long enough to fill the poster ran under the badge and the touch menu button in its top
          corners. Bands above and below the title (`paddingBlock`) keep the corners clear at the narrowest card and
          the title centered. `card-layout.spec.ts` checks no letter lies under a painted control on a signed-in touch
          Next Up card and a Watchlist card; it failed on `8e309424` (`ae53a0ed`). The 32px placeholder test's comment
          no longer states a text-size rule
        - Pass 2's findings that need a changed browser default text size are deferred as app-wide, to an inbox entry
          that starts from prior practice; the privacy policy's date waits for the merge, as before
        - After: related component tests, 59 files, 952 passed (`3cff5ef0`); `card-title.spec.ts` and
          `card-layout.spec.ts` in Chromium, 23 passed (`83c21b9c`); lint, format and type-check

    - [x] **6.1.h Record the title's slide over its poster, and the checks the accounts left out**
        - The fix check of 6.1.g found R8 and ADR-061 silent on the title sliding over its poster, and the three
          accounts of browser coverage silent on the placeholder's fit and clearance checks and the short-window title
          check. R8 now says a title with no room above or below its poster slides over it and shows whole, covering
          part of the film and the controls under it while open; the amendment of 2026-12-16 and D33 record it, and
          ADR-061's decision, alternatives and consequences carry it. The quick reference, the technical overview and
          the testing strategy describe the three checks
        - Two findings stand as accepted (Owner, 2026-12-16). In a window 340px high the slid title covers the hover
          bar, so a press on Review or log reaches the title until Escape closes it (`6439a864`), while Tab from the
          poster reaches the badge, the list action and each of the bar's controls, none under the title, and Enter
          opens Review or log (`1495dd3e`); R8 now says so. The placeholder's bands clear the corner controls at rest,
          but the open place field and the hover zoom cover a few letters while in use, when the title is in the
          field's name and the hover title
        - Markdown lint

- [x] **6.2 Prove criterion 17 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** The cards, Home's still and the privacy policy are shown working on staging with real films and images,
    with the evidence recorded beside the criterion.

    - [x] Merge `8c433578` (PR #345) passed `main`'s CI, deployed staging and passed its staging smoke in run 50849316582
    - [x] Signed out in Chromium on staging: Explore shows seven cards of 158px at 1280px, where a scrollbar takes 15px,
      and two of 179px at 390px, each its width × 1.5 + 28px tall, 16px apart and wholly in the window. The title "Dune:
      Part Three" opened above its poster on hover, after the wait. Every image requested from TMDB came back a 200, and
      the one error answer was the session check's 401, as for any signed-out visitor
    - [x] Signed in, by the Owner: the Library's and the Watchlist's grids are seven across at the window width that
      gives Explore seven, and two across on an iPhone 16. Once its page had been opened and Home reloaded, 2001: A Space
      Odyssey led Home's watchlist with its still. On the phone, the touch menu shows the film's title and year, and a
      Next Up number's field opens and stays in view
    - [x] The privacy policy there reads "Effective: December 21, 2026", the day of the merge, and lists the backdrop
    - Found on the phone and captured for later: a card keeps its hover outline after a tap, a Next Up badge keeps its
      focus ring after its number is typed, and an open touch menu follows its card over the page as it scrolls

- [x] **6.3 Fix what the code review's first pass found**

    - The review ran in three parts and a seam on the Owner's choice; with the author check it found 28, of which the
      Owner approved 18 fixes, 9 deferrals and 1 rejection (2026-12-16), then moved the catalog grid's deferral to a
      fix once it showed at the usual text size. The deferrals are the text-size inbox entry's and the privacy
      policy's date, set at the merge. Built in three batches on separate files, the grid after them
    - **The title.** Its bridge toward the poster read an arrow size defined only on the arrow, so it covered 8px of a
      12px gap, and a pointer resting 2px from the poster lost the title. The title now defines the size its bridge
      and arrow share. Keyboard focus arriving while a hovered title waits to close keeps it open, and Escape still
      closes it, as does focus moving on. `card-title.spec.ts` rests the pointer 2px outside both poster edges past
      the close delay, and `MovieCardTitle.test.tsx` covers the handoff; each failed first (`533e8e86`, `c07c0e95`)
    - **The touch menu.** Its always-present status region was a child a menu may not own (axe
      `aria-required-children`); the lock's reason now goes to the app's announcer, and the menu keeps the visible
      reason as Watched's description. With a long title the menu now fits a 320px window, where it ran 8px past.
      `card-layout.spec.ts` scans the open menu before and after a press on a locked Watched and opens the long-title
      menu at 320px; both failed first (`f157e665`). WebKit skips the new menu test for the menu's existing reason
    - **Rows and Home.** Next Up's, Favorites' and Home's rows keep 4px around their cards for the poster's focus ring,
      with card widths and snap positions unchanged (`list-order.spec.ts`, `home-watchlist.spec.ts`; failed first,
      `ec2c7a9a`). In a row narrower than a card, Next disables at the arrow's last stop (`PosterScroller.test.tsx`;
      failed first, `8bdf4430`). Home's large card re-measures on any change of its size: after a resize across 1024px
      that kept its width, it kept the other layout's panel and genres in WebKit and Firefox (`0d8c080f`, `2d7b0cc9`),
      while Chromium happened to re-measure and passed; `LargeFilmCard.test.tsx` narrows the panel under a card of one
      width and fails on the old card (`246930cb`)
    - **The catalog grid.** Explore's, its release windows' and Search's grid now knows how far down the page it
      starts, as the Library's does, so a row stays drawn while any of it shows. At 320px a long query wraps Search's
      heading over several lines, and the first row's cards were gone while up to 43px of it still showed.
      `browse.spec.ts` leaves 8px of that row below the bar; it failed first (`333073a6`), and skips staging,
      since it serves its own results
    - **Tests.** The new specs' page queries moved into one helper, `e2e/page-geometry.ts`, with checked boxes, and the
      testing strategy names it beside the fixture helpers; the
      corner-control check finds each control by name; the signed-out mark test waits for the signed-out state; the
      dated Library check scans the page and skips staging; the controls' fixtures are records the server can hold;
      the Home watchlist's focus and dialog tests moved to `WatchlistSection.focus.test.tsx`; new cross-directory
      imports use `@/`. The card lost a leftover shadow setting and its comment says where the title opens. The three
      accounts of browser coverage describe the new checks
    - After: the full frontend suite (`141ea4c7`, 4,575 passed) and type-check (`d7b7d6dc`); in Chromium
      `card-title`, `card-layout`, `card-sizes`, `library`, `back-to-results`, `home-watchlist`, `list-order` and
      `tracking-journey` specs, 69 passed (`13ceeddf`); `card-layout.spec.ts` in WebKit, 7 passed and 2 skipped
      (`cd956c07`), and in Firefox, 9 passed (`d3d79bcf`); the large card's resize tests in WebKit and Firefox
      (`52306122`, `7c235c09`); the large card's and the title's component tests (`b584cab4`); the rows' focus ring
      and arrow tests in WebKit and Firefox, 3 passed each (`2d76c50f`, `8d527f40`); `phone-width.spec.ts` and
      `page-width.spec.ts`, with Home's row adding no sideways scroll at 320px and 390px (`73237b1a`); lint, format and
      markdown lint. Then, for the grid: its related component tests (`42ea65be`, 114 passed), type-check
      (`64ad5030`), and the `browse`, `back-to-results`, `card-sizes` and `phone-width` specs in Chromium
      (`747652e0`, 9 passed). Last, on the whole change: the full frontend suite (`85197cc1`, 4,577 passed),
      the full Chromium run (`b9dddb89`, 143 passed; the content security policy's direct-open check skips locally,
      as before), and `browse.spec.ts` with the Search check's staging skip (`5164a620`)

- [x] **6.4 Fix what the code review's fix check found**

    - The fix check of 6.3 found five minor; the Owner approved four fixes and one in part (2026-12-16). The rest of
      that one, the measuring in the specs that reads elements found by role, stays: the testing strategy allows it
    - **The title.** Keyboard focus that reached a poster while the pointer was on it or on its title lost the title
      once the pointer left, and a title keyboard focus opened closed once the pointer crossed its poster and left.
      Keyboard focus now keeps the title once the pointer is off both, whichever came first. The library's leave
      handlers run after the card's and start the close, so the card hands over once they have. `card-title.spec.ts`
      checks both orders, closing on blur and on Escape, and the pointer crossing a keyboard-opened title's poster;
      each failed first (`86414c41`, `1247d7ad`). A further step guards the handover: with the poster still focused,
      the pointer moving onto Watched opens its tooltip, the title closes and stays shut, and Watched is on top; it
      passed before the change too (probe `06478738`)
    - **The PRD.** § 6 says the large card's panel measures again when the card's size changes, not its width, with a
      dated amendment line
    - **Tests.** The three `.and()` lookups became reads of a found element's focus or hover, and the helper's
      `hovered` went; the badge test's read of the focused field at the tap moved into `page-geometry.ts`;
      `paintedBoxes` leaves out what is drawn at no opacity (a fully transparent control now gives no box). The
      placeholder's text-size checks moved from `card-layout.spec.ts` to `card-placeholder.spec.ts`, and the large
      card's panel checks from `home-watchlist.spec.ts` to `home-watchlist-panel.spec.ts`, with their shared setup in
      `home-watchlist-fixture.ts` and `placeholder-titles.ts`; every case kept, each spec under 400 lines but
      `card-layout.spec.ts` (714). The three accounts of browser coverage name the new specs and the title checks. The
      four test files already past 800 lines on `main` are captured in the inbox
    - After: the title's related component tests (`9435c3bf`, 620 passed); type-check (`6deaf9ff`); in Chromium the
      `card-title`, `card-layout`, `card-placeholder`, `card-sizes`, `home-watchlist`, `home-watchlist-panel`,
      `library` and `browse` specs, 50 passed with a probe of the transparent control (`afbbdbfe`); `card-layout` and
      `card-placeholder` in WebKit, 7 passed and 2 skipped for the menu's existing reason (`b2739f27`), and in Firefox,
      9 passed (`c48aa49a`); lint, format and markdown lint. Then on the whole tree: type-check (`505c5e6a`), the full
      frontend suite (`7304c20e`, 4,577 passed), the four title tests in WebKit and Firefox (`ac23e580`, `eae625a5`, 4
      passed each), and the full Chromium run (`b92383e9`): 146 passed, the content security policy's local skip, and
      one failure, `list-order.spec.ts`' "shows actions on Tab and keeps them visible after removing with Enter",
      whose sign-in got its token but showed no account button within 5 seconds, before the test reached a card; that
      spec alone passed, 20 of 20 (`393236a3`). Load is suspected and the cause unproven; it is captured in the inbox

- [x] **6.5 Fix what the code review's second fix check found**

    - The second fix check of 6.4 found two minor; the Owner approved both fixes (2026-12-17)
    - **The PRD.** R8 said a title closes 150 ms after the pointer leaves, with no exception for keyboard focus, which
      the card has kept since 6.3. R8 now states the exception, D34 records it with no ADR (a close rule inside D5's
      tooltip), and a dated line joins the Amendments; the readiness check over the amendment found it ready
    - **Tests.** Four reads in the specs reached past the element they were called on: the page's width
      (`card-sizes.spec.ts`), its scroll extent (`back-to-results.spec.ts`, twice), the grid above a card
      (`tracking-journey.spec.ts`) and the tooltip a fade test listened for (`card-title.spec.ts`). They go through
      `page-geometry.ts` (`pageWidth`, `scrollExtent`, `tooltipFades` and `ancestor`), as does a third scroll-extent
      read in `back-to-results.spec.ts` that predates this work; the testing strategy's account of the helper names them
    - After: type-check (`28a08a48`); the `card-title`, `card-sizes`, `back-to-results` and `tracking-journey` specs in
      Chromium, 27 passed (`3611a5db`); lint, format and markdown lint

- [x] **6.6 Fix what the code review's second pass found**

    - The second pass found 3 major and 13 minor; the Owner approved 12 fixes, one accepted limit and two errands for
      `main`'s test data and Explore's paging (2026-12-17)
    - **The title.** A poster or a card's control that comes under a resting pointer, as the page or a row scrolls or as
      a title over it closes, opens nothing until the pointer moves: `pointerRest.ts` notes where the pointer last
      moved, and an event there is prevented before the tooltip library reads it. The pointer coming back to a title
      keyboard focus holds leaves it the keyboard's, so a scroll keeps it open. Four browser steps (a crossing then a
      scroll, Tab scrolling a poster under a resting mouse, Escape over the overlap, a scroll bringing controls under a
      resting pointer) each failed before the fix (`62c81d74`, `775a6ba3`), each on a title lost or reopened; no run saw
      a name open under a resting pointer. With the poster fix alone the control step still fails: the keyboard's title
      is gone by the time the scroll settles, with no name showing (`99bcffbb`, `1a85c8cc`, sampled in `e7351a03`);
      controls crossing under the pointer mid-scroll are the suspected cause. The title's component tests now move
      each hover to a new spot, as a real pointer does: 19 failed while every hover landed where the last one had
    - **Home.** Focus lost with a film when the section can't load the list goes to its Retry, after a mark and after
      Log (component tests, failing first in `c92a44f7`). Log's returned focus is scrolled into view in the row; a
      browser step for each order of refresh and close, the refresh-first order failing first (`15318741`) and the
      other a guard written after the fix
    - **Checks.** The signed-out title journeys get no personal records (the branch's other specs give them none). The
      contrast check judges a foreground painted over its backing, with a fully transparent case that failed first.
      The refresh tests for a like, a rating and an entry start watched and change only their field, each failing with
      the card's comparison for it removed (`c92a44f7`). `paintedBoxes` leaves out hidden and empty elements: a probe,
      not kept, failed on `display: none` first (`15318741`) and passed both hidden cases after (`404ddbd1`). The
      Browse journey scrolls on until its card is mounted
    - **Code.** The place field's unranked mode and its third argument, left from the removed numbered join, are gone
    - **Documents.** The component styling strategy documents `on-backdrop` with its backing. The PRD's R9 (D35) and
      R15 (D36) gain the resting-pointer and Retry rules, and R8 states the longest titles' limit (D37), each with a
      dated amendment; the readiness check over them found them ready, and a sweep of R8, R9, the title test list and
      criteria 6 and 11 found nothing the rules contradict. The testing strategy, QUICK-REFERENCE and
      TECHNICAL-OVERVIEW name the new steps
    - After: lint (`8e8af576`), format (`c80d0588`), type-check (`9c67ee30`), the full frontend suite, 4,580 passed
      (`aaa1e2fd`); the `card-title`, `card-layout`, `card-placeholder`, `home-watchlist`, `home-watchlist-panel`,
      `browse` and `list-order` specs in Chromium, 71 passed (`363fdc32`); the new title and Home steps in WebKit and
      Firefox, 6 passed each (`58b84f10`, `bd5e3668`); the control step again after its name check became a single
      read (`2be283c2`)

- [x] **6.7 Fix what the fix check of 6.6 found**

    - The fix check found five minor; the Owner approved four fixes and declined one, the scroll position read in the
      title steps, which the lookup rule's approved narrowing allows (2026-12-17)
    - **The title.** A resting pointer that a scroll brings onto a poster whose title keyboard focus holds open reaches
      the tooltip library again, which cancels the close it started as the pointer left the title; 6.6's rule had
      closed that title. A browser step failed first (`a8bcff4c`)
    - **Home's step.** While Log is open, its dialog hides the page from the default lookup, so the refresh-first order
      now checks the card's removal through lookups that include hidden elements, and the close-first order checks
      focus is back on the opener before the refresh lands. The refresh-first order fails without the scroll into view
      (`4fcaef05`)
    - **The contrast check.** A missing backing is named before the foreground painted over it; a test failed first
      (`e78a6ce8`)
    - **The PRD.** Goal 2 and R8's first bullet name the longest titles' limit, and its amendment line says so
    - After: lint (`cc15d968`), format (`4a6671a4`), type-check (`2b1a44ba`), the tests related to the changed files,
      2,357 passed (`5bff01db`); the `card-title` and `home-watchlist` specs in Chromium, 30 passed (`6b671173`); the
      new steps in WebKit and Firefox, 3 passed each (`5139ba0e`, `e552e1b6`)

- [x] **6.8 Rework how a card's title opens and closes**

    - Pass 3 found the title again (P3-1 to P3-3, two major). The Owner approved the rework, with one Escape closing a
      title and cancelling a Next Up edit, and then moved that Escape into the field (2026-12-17)
    - **The title.** The card alone opens and closes its title. `MovieCardTitle` sets the tooltip against its link
      (`Tooltip`'s new `detached`, with the library's ids naming the link) and drives it from what the poster and the
      title receive; the library places and draws it and keeps one tooltip at a time. What holds an open title is read
      at each event: keyboard focus on the poster, otherwise the pointer on the poster or the title. A scroll closes a
      title only the pointer holds, so Tab onto a poster whose title is open under the pointer keeps it (P3-3). The
      150 ms close, Escape, a press or Enter, a drag's cancel, another tooltip opening and focus leaving close it as
      before. The app's other tooltips no longer shorten a title's first wait
    - **Moves.** Only a `pointermove` away from where the pointer was last seen counts, and where it is first seen
      arriving is its starting point (`pointerRest.ts`), so a mouse parked before the page loaded opens nothing as Tab
      scrolls another poster under it (P3-2). The cards' control names keep the same rule. Without the starting point,
      WebKit lost the keyboard's title after the Tab's scroll (`973371b7`), and recording from the app's start instead
      changed nothing (`8fedc3b1`). A component test of a pointer first seen on a poster fails without it (`a66d6258`)
    - **Escape.** `MoviePlaceInput` takes Escape on the document while it has focus, so a title or a control's name
      open over the page no longer stops it first: one press closes the tooltip and cancels the edit (P3-1). Arrange
      stays open on an Escape that drops a typed number in either listener order, since the field prevents the key and
      the dialog closes only on one not prevented
    - Four browser steps failed first (`7927a966`): a mouse resting since the page loaded, Tab reaching a poster open
      under the pointer, and one Escape under the card's title and under its control's name; the first also guards
      that nothing opens in the 2 seconds after load. Firefox scrolls no part-shown poster into view as it takes focus
      (`cbcf2f2a`), so there the second checks the title without the scroll. Every existing title unit test and step
      stayed as the contract. On the first
      draft two unit tests and the blur step failed (`59de0253`, `3f03828f`): focus moving to another poster, which no
      longer carries the library's trigger, and a press's focus counted as the keyboard's
    - **Tests' pointer.** A test's hover reaches a card in one event, where a real pointer is seen before it moves
      there: the title spec moves the mouse once after each page loads (not in the parked step), and the title unit
      tests' hovers, and one in `FilmPageRendering.test.tsx`, arrive and then move. The test of a pointer first seen
      has its own file (`MovieCardTitle.arrival.test.tsx`), since the record lasts the page. `useCardTitleOpenDelay`,
      left unused, is gone
    - **Documents.** R8 and R9 rewritten: the card alone, a scroll by what holds the title, only moves count, and the
      app's other tooltips no longer shorten the wait. R16's one Escape, D38 and a dated amendment; the readiness check
      over them found them ready. The technical notes name `Tooltip`'s new prop. The testing strategy, QUICK-REFERENCE
      and TECHNICAL-OVERVIEW name the new steps
    - **Firefox.** "Next Up keeps its title on Tab scroll" tabs until the first poster holds focus, since Firefox stops
      first on the row's scroll container (`78c4c25d`); it failed so at `481f9ae3` too (`0a63eee8`) and passes now
      (`5cf68f58`, and Chromium `a7008f6f`). "Explore waits again after the pointer moves onto a title Escape is
      closing" timed out in 2 of 5 full Firefox runs (`0a63eee8` at `481f9ae3`, `5cf68f58`), its closing title gone
      before the read, and passed 12 of 12 alone (`05f8988e`, `b9b6845e`); the cause is unproven, and finding it is an
      inbox errand (the Owner, 2026-12-17)
    - After: lint (`6ea96d81`), format (`3e561576`), type-check (`e66dc931`), the tests related to the changed files,
      667 passed (`0e3aaf5f`), and the first-seen test (`99161508`); all of `card-title` in Chromium and WebKit, 28
      passed each (`ee90af4b`, `310f9918`), the Tab step again with its scroll check gated (`40b05772`, `5c6eeb98`), and
      the `card-layout`, `card-placeholder`, `home-watchlist`, `home-watchlist-panel`, `browse` and `list-order` specs
      in Chromium, 48 passed (`37dd6660`). In Firefox, 27 of 28, the Escape step above timing out (`5cf68f58`)

- [x] **6.9 Fix the rest of what the code review's third pass found**

    - The Owner approved five fixes from pass 3 (P3-4, P3-5, P3-7, P3-8, P3-9); P3-6 and P3-10 joined the
      catalogue-fixtures errand (2026-12-17)
    - **The place field.** A tap on the number of a Next Up card the row's edge cuts opens its field and brings the card
      whole into the row through the row's own reveal, the field keeping focus and its selected number (P3-4). A 360px
      touch step, finding the cut card as each engine lays out the row, fails without it in Chromium and in WebKit,
      where the reviewer saw the field cut (`51ec9772`, `d042ea69`)
    - **Favorites' numbers.** The checks that Favorites and the other lists show no place look for the number badge as
      well as the field (P3-5); a badge planted on Favorites and on every card failed them (`c9bc263e`)
    - **Home's focus.** Home's links and buttons, and a film section's Retry, stop the sticky header's height short of
      the top whenever one scrolls into view (`scrollMarginTop` from the `layout-navbar` size), so focus Home moves or
      returns after a lost lead or a failed read shows clear of the header (P3-7); a film that keeps focus while a
      refresh moves it along the row comes back into the row's view (P3-8). Steps for a lost lead behind Log, a lost
      lead with the focused film, a failed read behind Log and a reorder after Log closed all fail without these
      changes (`f42ec5e3`). The steps wait for the refresh's result, and their routes answer only the watchlist's own
      read. Revealing the control Home moves focus to was tried and dropped: the steps pass without it in all three
      engines (`d07b2848`, `fb1fa7dc`, `b432a640`), since focus scrolls with the margin itself
    - **The row's resize.** The offset is read before the new card width lands, since the browser clamps it to the content
      as it resizes (P3-9). The resize test's stand-in now clamps as a browser does and failed first (`96898b9c`); the
      reviewer's probe ends on the last page with Next disabled (`5cf36fcd`). That held only for some widths: a wider
      row can clamp the offset before the hook hears of the resize, and Task 6.10 keeps the last page there too
    - **Documents.** R15 gains the Home rule, with D39 and a dated amendment, and R32 and R34 name the new steps; the
      readiness check found the amendment ready. The technical notes name `FilmSection`'s Retry. The testing strategy,
      QUICK-REFERENCE and TECHNICAL-OVERVIEW name the new steps
    - After: lint (`afddab6a`), format (`7ccb950c`), type-check (`07515d1a`), the tests related to the changed files,
      403 passed (`acfdded7`); `card-layout` and `home-watchlist` in Chromium, 18 passed (`999c3794`), WebKit, 16 passed
      with its two touch-menu skips (`fa2e6499`), and Firefox, 18 passed (`49d34d8b`), then `home-watchlist` again after
      its last edit, 6 passed in each (`fe85a5f9`, `b740fcb7`, `845fef78`); `home-watchlist-panel` in Chromium, 11
      passed (`254c834a`). A Home step that runs long has met the login rate limit, which the shared sign-in waits out
      (`e11dabde`, `878bb11c`); earlier in the task, before its last edits to Home and these two specs, the
      `card-title`, `card-placeholder`, `browse` and `list-order` specs in Chromium passed with the rest, 80 in all
      (`49ab36da`)

- [x] **6.10 Fix what the fix check and the amendments' review found**

    - The fix check, round 1 since pass 3, and the review of D38 and D39 found 1 major and 7 minor (F1 to F8); the
      Owner approved fixing all eight (2026-12-18), then chose keyboard focus only for F2's heading
    - **A hover's wait (F1, major).** A title or a control's name that shows ends the wait running under any other
      poster (`trackCardTitleWait` in the cards' shared timing), so a hover begun before a Tab no longer replaces the
      keyboard's title when its wait ends; the pointer opens that title by moving again. The rework had brought it in:
      before it, the keyboard's title stayed (`53a239ea`). A component test failed first (`61460a9d`, again without the
      fix `6bb172e9`). A control's name waiting under the pointer was already ended by the library; a test keeps it so
    - **Home's heading (F2).** The main heading a return hides shows over the page's top while keyboard focus is on it
      (`:focus-visible`), as a skip link does, its ring drawn inside it since it sits at the header's foot; a click that
      takes the last film leaves it hidden. Browser steps failed first: the keyboard case (`ff0520bb`) and the mouse
      case, which showed it 32px tall (`d01fd7f3`). The greeting's step passes before and after. Scroll margins on the
      headings were tried and dropped: the steps pass without them, a short window and a scrolled page included
      (`798aa1e9`)
    - **The row's last page (F3).** A row that stood at its last stop with films before it realigns to the new last
      stop as it resizes, since a wider row can clamp the offset against the old cards first. The stand-in test at
      345px to 459px and 600px to 316px, and a browser step at 376px to 490px, failed first (`61460a9d`, `b9595e9c`,
      `b9de65f8`); 316px to 600px, 459px to 345px and the browser's 490px to 376px passed before as after
    - **A change of lead (F4).** A focused film that stays is brought back into view when the large card comes or goes,
      as when the first film gains its still, not only when its place in the list changes. A browser step failed first
      (`ff0520bb`)
    - **The spec's size (F6).** `card-layout.spec.ts`'s touch group moved whole to `card-touch.spec.ts` (401 and 353
      lines), its shared sign-in, Watchlist fixtures and visible-box helper to `watchlist-cards-fixture.ts`
    - **Documents (F5, F7, F8).** Criterion 6 gives way to 20, by what holds a title, in both copies; criterion 9's Met
      line names the touch spec; D38 names the closes the library still asks for; R32 names the touch spec and a row
      narrower than a card; R8, R15, D39, R34 and R36 carry F1 to F4; the shared-code list names `SignedInHome`; a dated
      amendment. The readiness check found it ready: no design left open once the Owner chose keyboard focus, the new
      steps as its signal, no inbox entry naming this work unrouted, and D38 and D39 keep ADR `none` with ADR-046's
      heading still hidden at rest. The testing strategy, QUICK-REFERENCE and TECHNICAL-OVERVIEW name the new spec and
      steps
    - After: lint (`69242f40`), format (`dd3a9275`), type-check (`5b5ba092`), the tests related to the changed files,
      628 passed (`0057c81e`); `home-watchlist`, `home-watchlist-panel`, `list-order`, `search-suggestions` and
      `phone-width` in Chromium, 56 passed (`4532efed`); `home-watchlist` and `list-order` in WebKit, 36 passed
      (`6a22654c`), and in Firefox, 33 passed with `list-order`'s three touch-screen skips (`cb90c15d`). Earlier in the
      task, before its last edits to Home's heading, the Home spec and the two component tests: `card-layout`,
      `card-touch`, `card-title`, `card-placeholder`, `home-watchlist-panel` and `browse` in Chromium (`97ab6b63`), and
      `card-layout`, `card-touch` and `card-title` in WebKit (`1e914311`) and Firefox (`e3723ab7`)

- [x] **6.11 Fix what the second fix check found**

    - The fix check of Task 6.10, round 2 since pass 3, and of the amendments' folds found six minor points (G1 to G6);
      the Owner approved fixing five and rejecting one (2026-12-18). Pass 4 reviews this task with the whole branch
    - **The row's last page (G2).** The row also realigns when a resize changes how many cards fit and not their width,
      as from three 168px cards at 594px to two at 410px, where it stayed a card short of its last page. The stand-in
      test at those widths failed first (`b14ef9b9`) and passes (`c45d3ce1`)
    - **Documents.** D39 and the code comment say Home's hidden heading covers the page's top without pushing the
      content down, and D39 that a scrolled page scrolls up to it (G1); criterion 9 names the spec each of its checks is
      in, criterion 10's Met line the spec that checks the one-tap focus now, and TECHNICAL-OVERVIEW counts seven card
      and watchlist specs (G3); R32 says no spec covers a row narrower than a card, which no page from 320px makes (G4);
      the replacement criteria's headings name criterion 6 (G6). The three accounts of browser coverage say keyboard
      focus shows the heading and the row keeps its last page as the window widens or narrows
    - After: lint (`ed1029e9`), format (`1545e8d8`), type-check (`e52f271a`), the tests related to the changed files,
      407 passed (`a618c477`), and `home-watchlist`, `list-order` and `card-sizes` in Chromium, 39 passed (`74f77b38`).
      WebKit and Firefox run once `main` is merged in

- [x] **6.12 Show the whole focus ring on Home**

    - `main`'s film page brought shared scroll margins that leave room for a control's focus ring
      (`theme/scroll-margin.ts`). Home's watchlist and a film section's Retry stopped at the header's edge, which hid part
      of the ring; the Owner approved taking the shared margins (2026-12-18). Pass 4 reviews this task with the whole
      branch
    - Both take the top and the bottom margin, as the film page does. `home-watchlist.spec.ts`'s focus steps now check
      that the control and its ring settle whole, below the header and above the window's foot, within the pixel that
      scrolling rounds to. Four of the five failed on the old margin (`f22f78ad`)
    - D39 names the shared margins, with a dated amendment
    - After: lint (`61a323a1`), format (`9c48d48e`), type-check (`f4d4cfbe`), the tests related to the changed files,
      165 passed (`0a79c3e8`), and `home-watchlist`, `home-watchlist-panel` and `background` in Chromium, 37 passed
      (`47a7e594`). With `main` merged in and this change: `card-layout`, `card-touch`, `card-placeholder`, `card-title`,
      `home-watchlist` and `list-order` in WebKit, 72 passed and 2 skipped (`3b4bf7ab`), and in Firefox, 71 passed and 3
      skipped (`4d085bdd`)

- [x] **6.13 Fix what the review's last pass found**

    - Pass 4 found eleven points on the whole branch, the merge included; the Owner approved fixing five here, deferring
      four and leaving two as they are (2026-12-18)
    - **A title during a press (P4-2).** No title opens while a mouse button is held down, the Owner's rule, and any
      button going down ends a wait. In a window short enough for a title to overlap its poster, a title that came back
      during a press could take the click. R8 and D38 say so
    - **Controls behind the header (P4-3).** A card's link and controls take the shared scroll margins, so the badge and
      the list action come clear of the sticky header as Tab reaches them, in the row and the grids (D40). From twelve
      starting offsets they did in Chromium (`59f8d9cb`) and in Firefox (`46ee8e78`), where the closest overlapped the
      ring by a pixel. Firefox leaves a focused poster where it is while much of it shows, at least 200px in each case;
      R12, D40 and R32 say so, and no script moves it
    - **A press on a second badge (P4-4).** With a mouse the badge opens its field as the button goes down, since ending
      the first edit moves the pressed badge before a click; touch, pen and keyboard still open it on the click. The open
      field keeps its new number selected (R16). Without the reselect two of its tests fail (`a643b88e`, `af1b19cc`)
    - **The badge's ring (P4-5).** A halo of the page's color behind it, as the film page's back link has (R16)
    - **Home's heading (P4-6).** The greeting and the hidden heading take the same margins, so a page scrolled only a
      little still shows them (D39)
    - Every new test failed first (`7fe200c2`, `972eb075`, `6c114dfd`), and each of the Tab test's five stops without the
      margins (`ab36f8a3`). The two checks of a long title in a short window now center the poster themselves
      (`centerInWindow`), since `scrollIntoView` counts the new margins
    - In the component test two films' moves, milliseconds apart, could reach the server in either order; the test waits
      for the first. Suspected cause: with no CSRF cookie there, each write fetches its own. Moves queue per film, as on
      `main`, so their order across films was never promised
    - After: lint (`8f348819`), format (`4a5a677b`), type-check (`24dbc2f7`), the frontend suite, 4,886 passed
      (`4b27b058`), and every browser spec in Chromium, 237 passed and 1 skipped (`3ace05ec`); then, with the Tab test's
      last corrections, `card-layout` in Chromium, Firefox and WebKit, 7 passed in each (`439c3cf8`, `39de2052`,
      `bfd0766c`). `card-layout`, `card-touch`, `card-title`, `home-watchlist` and `list-order` ran in WebKit, 75 passed
      and 2 skipped (`5d99ebbf`), and in Firefox, 72 passed and 3 skipped (`39462289`); the one that failed in WebKit and
      the three in Firefox were the Tab test and the two short-window checks, corrected since and passing in both
    - **Not green:** in Firefox, `card-title`'s "Explore waits again after the pointer moves onto a title Escape is
      closing" timed out in two of the day's three runs (`5f206320`, `b04163ca`; 27 others passed in each) and passed in
      `39462289`. It is the intermittent failure captured for investigation in Task 6.8. The step presses no mouse
      button, and this task's changes to the title act only while one is down

- [x] **6.14 Fix what the last fix check found**

    - Task 6.13's fix check, the last round of this review, found four minor points; the Owner approved fixing two here
      and leaving two as they are (2026-12-18)
    - **A field that left the row (H3).** In a window under 768px, a press on the number of a card the row's edge cuts
      could end an edit moving another film past it. The field opened, then the row scrolled to the card's old place and
      took the field out of sight: every time in 28 presses, by mouse and by tap (`a5ff1745`). The tap did so before 6.13.
      The open field's card is now shown at its new place (R16), and a row told to show a film already in view stops any
      scroll under way. Without that stop the field was lost 8 times in 8, the old scroll having begun before the move
      landed (`8c316c9f`)
    - **The coverage accounts (H4).** They name the stops the Tab check makes, the poster, the place badge and the list
      action, where they said each control, and add the press that opens the film after Escape closes a title over it
    - **Left as they are.** Keyboard focus that leaves a poster and returns while the mouse button is down reopens its
      title, which can take the click (H1); R8 and D38 now hold the pointer alone to the rule. Escape returns focus to a
      badge the visitor has scrolled behind the header (H2)
    - The three new component cases and the new step in `card-touch.spec.ts` failed first (`4d9f2f54`, `d992dbac`)
    - After: lint (`5a6e2bcc`), format (`1ab05d7e`), type-check (`1a85f610`), the frontend suite, 4,889 passed
      (`07818115`), and every browser spec in Chromium, 238 passed and 1 skipped (`6b0508e7`); `card-touch`,
      `card-layout`, `home-watchlist` and `list-order` in WebKit, 49 passed and 2 skipped (`242bf022`), and in Firefox,
      48 passed and 3 skipped (`271be225`). `card-title` did not run again in WebKit or Firefox: nothing it checks
      changed, and Firefox's intermittent step stays with its capture (Task 6.8)

## Implementation Notes

- **`main` came in before Phase 1** (`c85977f8`), and again before verification (`751aec52`). The branch forked from
  `0d954555`; the first merge brought lowercase code comments, whose style this work kept, `pageContainerProps`' `8xl`
  width (R20 holds at 1440px), and the phone's field text size in the input recipe, no longer in `MoviePlaceInput`
- **The film page's redesign** (`technical/movie-detail-redesign`) was built beside this work, neither waiting, and
  merges first (Owner, 2026-12-16); this work reconciles the files they share when it brings in `main` after that
  merge. Shared: `HeroArtwork` (5.2), `OrderedMovieRow`, whose arrows it moves to `rowArrowProps` (3.2),
  `usePosterScroll`, whose people rows pass their own layout (3.1), `PrivacyPolicy` (5.7) and the three accounts of
  browser coverage (5.8). Its `film-images.ts` stands in for stills (5.3). It takes the new icon pairs into `FilmPanel`
  itself. `node scripts/worktree.mjs overlap` runs on those files before that merge
- **`main` came in a third time after Task 6.11**, with the film page's redesign, before the review's last pass.
  `HeroArtwork`'s `sources` holds `card`, `wide` and `narrow`; `OrderedMovieRow` takes its arrows from `rowArrowProps`;
  the privacy policy keeps both texts, dated December 18, 2026. The film page's people rows now also stay on their last
  page through a resize, since they page with `usePosterScroll`. A fresh schema export matched the merged
  `openapi.json` (`017bc14c`). On the merged code: lint (`773c9bcf`), format (`c2d2e955`), type-check (`c575368e`), the
  frontend suite, 4,882 passed (`2776ba55`), the backend suite, 2,118 passed (`a07ee9c1`), and every browser spec in
  Chromium, 231 passed and 1 skipped (`3fc4a504`)
- **The retried log** (#315), in this branch from `main` before the build, also changed `PrivacyPolicy` (5.7), Log's
  save (5.4) and `tests/integration/tracking-journey.test.tsx` (2.2), and took ADR-059
- **Library behavior is read from source.** Every round of the PRD's review found the tooltip's behavior assumed from
  its settings. Read the machine before relying on a close, and test the close in a browser
- **Spec changes ride the task that breaks them.** Where a spec changes twice (`tracking-journey.spec.ts`' size in 2.2
  and 3.3; `card-layout.spec.ts`'s controls in 4.1 to 4.3), the task names the state in between
- **Browser runs** went through `arc-offload node scripts/stack-check.mjs e2e <specs>`, one Playwright run at a time
  per checkout (a WebKit run in Playwright's container and a routed `stack-check` from one checkout both fail). WebKit
  and Firefox took `--browser=webkit` or `--browser=firefox` straight after `e2e`
- **Synthetic geometry** in `tests/helpers/` (`measuredCollectionGeometry.ts`, `list-geometry.ts`, `drag-geometry.ts`)
  supplies sizes to jsdom; change it only where a test's arithmetic depends on a real card size
- **New specs** scan what they reach with `scanPage`, as the others do (criterion 15)
- **Code comments** say what the code does: no requirement numbers, task numbers or process names

## Success Criteria

### Implemented

- [x] 1. **The line.** In `card-layout.spec.ts` at 138px, a card with a four-digit year, five stars and a 10.0 score,
  and one with no year, keep the year, the mark and the score inside the line and apart, and each card is its width ×
  1.5 + 28px tall: signed in, in Chromium, and once each in WebKit and Firefox. (R1, R3, R32)

  Met: `card-layout.spec.ts`'s line test passed signed in at 194px and 138px in Chromium (full run `17d01f4a` on
  `aca53c23`; after Task 6.1.g, `83c21b9c`) and once each in WebKit (`f5120181`) and Firefox (`23c55757`) after Task
  6.1.h.

- [x] 2. **Two across on a phone, one space for every page.** At 390px, Explore shows two cards across, both wholly
  inside the window, and every grid on the personal pages shows two. At 1280px, Explore's cards are as wide as the
  Library's grid cards, seven across, at the width the shared function gives for the page's content width. (R18 to
  R21, R34)

  Met: `card-sizes.spec.ts` shows two cards across at 390px in Explore, both wholly in view, and in the Library's and
  the Watchlist's grids; at 1280px Explore's and the Library's grids both span the page's content width, with seven
  cards of the width `cardLayout` gives it (`17d01f4a`; with Task 6.1.c's content-width check, `970fee7a`).

- [x] 3. **One rule.** Tests of the shared function give every size in R20's table, for 768px of space four 180px grid
  cards, for 138px of row space one card alone, and for 120px one 138px card. Explore, Search, the Library, the
  Watchlist, Next Up, Favorites and Home's rows all take their widths from it; no other function sets a card's width.
  (R18 to R20, R24)

  Met: `cardLayout.test.ts` gives every size in R20's table, four 180px grid cards in 768px, one card alone in 138px
  of row space and one 138px card in 120px. The catalog grids and their placeholders, `LibraryGrid` and the rows
  (through `useRowCardLayout`) all size by `cardLayout`, and the old width rules are gone (full suite, `6b33d6fa`).

- [x] 4. **Resizing.** After a resize that keeps the number across, Explore's rows are one card and one gap apart and
  the grid's height matches; `back-to-results.spec.ts` restores a position within the first response and past it.
  (R23, R33)

  Met: `card-sizes.spec.ts`'s resize test checks the rows' pitch and the grid's total height at an unchanged count,
  and `back-to-results.spec.ts` restores a position in the first response and past it (`17d01f4a`; `card-sizes.spec.ts`
  again, `970fee7a`).

- [x] 5. **Marks.** Tests show R4's order, each list leaving out its marks with a filter on, the bookmark on an unrated
  film wanted again in the Library and in Favorites, and a signed-out card with none. `list-order.spec.ts` shows a heart
  on the Library's liked film; `tracking-journey.spec.ts` shows a rated film's stars alone. (R4, R5, R33)

  Met: `cardMark.test.ts` shows R4's order and each list's left-out marks; page tests show the Library's heart under
  the Liked filter, the bookmark in the Library and in Favorites with that filter on, the Watchlist grid's and Home
  row's leave-out, and no mark signed out. `list-order.spec.ts` shows the Library's heart and
  `tracking-journey.spec.ts` the stars alone (`6b33d6fa`, `970fee7a`, `17d01f4a`). Next Up's row has no rendering
  test of its leave-out, whose set the mark test checks; the Owner counted the criterion met (2026-12-15).

- [~] 6. **The title.** In the browser check, a title opens above its poster after 1.5 seconds on hover, at once on the
  next poster, at once after a control's name and on keyboard focus; it stays open with the pointer on it as focus moves
  to something with no tooltip, gives way to the next poster's title when focus moves there, the first gone by the end
  of its fade, and closes on Escape. A pointer that spends more than 150 ms between leaving a poster and reaching its
  title keeps the title open. A Tab that scrolls Explore's page, and the first Tab onto a Next Up card out of view,
  leave the title open once the scrolling stops. Component tests show the wait back after a second off the cards, and a
  title opened by the pointer closing on scroll, after a keyboard visit too. (R8, R9)
  _Replaced by 20, by what holds a title rather than what opened it (amendment of 2026-12-18)._

  Met: `card-title.spec.ts` covers the 1.5-second cold wait, the immediate next title and title after a control's
  name, keyboard focus, staying open on blur with the pointer on it, giving way within the fade, Escape, a 220 ms
  crossing to the title, and both Tab scrolls, after Task 6.1.g (`83c21b9c`); `MovieCardTitle.test.tsx` shows the
  wait back after a second off the cards and a pointer-opened title closing on scroll, after a keyboard visit too
  (`6b33d6fa`).

- [x] 7. **No poster.** Tests show the title on the placeholder for a film with no poster and for one whose poster
  fails, a new path for the same film, and nothing else changed, loading on the same card after a failure, and "No
  Image" kept elsewhere. (R6)

  Met: `MovieCard.test.tsx` shows the title on the placeholder with no poster and after a failed one, a new path
  loading on the same card and staying in place of the placeholder, and "No Image" kept on the generic placeholder
  (`6b33d6fa`). `card-layout.spec.ts` prints six long titles whole on a 138px placeholder at 16px and 32px default
  text, clear of the touch cards' corner controls, in Chromium (`83c21b9c`), WebKit (`f5120181`) and Firefox
  (`23c55757`).

- [~] 8. **Controls.** Tests show the three icon pairs (Watched, Like, Watchlist) on and off, the lock in Watched's
  place when it is locked, and Log's icon, in the hover controls, the touch menu and `FilmPanel`; the list action in the
  corner; no number field on a Watchlist grid card; a film added there joining the end of Next Up; the touch menu's row,
  staying open after a mark and closing after Log and the list action; and the lock's reason shown only once Watched is
  pressed. Once both this work and the film page's redesign are in, the redesign's 360px check (`phone-width.spec.ts`)
  passes with the new icons in `FilmPanel`. (R11 to R14)
  _Replaced by 18, without `FilmPanel`, whose icons the film page's redesign changes (amendment of
  2026-12-14)._
- [x] 9. **Touch targets.** In `card-touch.spec.ts`, the touch button, the badge, the open field and each item of the
  open menu answer in at least 48px by 48px, and in `card-layout.spec.ts` the hover controls stay at least 24px, inside
  the poster and apart. (R12 to R14, R16, R32)

  Met: `card-layout.spec.ts` taps each edge of the menu button, every item of the open menu, the badge and the open
  field, each 48px or more, and keeps the hover controls at 24px or more, inside the poster and apart, at 138px:
  Chromium (`17d01f4a`; after Task 6.1.g, `83c21b9c`) and Firefox (`23c55757`). WebKit runs the place test and skips
  the menu's (`f5120181`; Task 6.1.a; the Owner's iPhone opens the menu on staging). The touch checks moved to
  `card-touch.spec.ts` in Task 6.10, unchanged (Chromium `97ab6b63`, WebKit `1e914311`, Firefox `e3723ab7`).

- [x] 10. **Next Up's number.** By pointer, keyboard and touch, pressing a badge opens the field within the press's own
  event with its number selected; typing a place and Enter moves the film and returns focus to its badge; Escape
  changes nothing; a visitor who tabs on keeps their place. (R16, R33)

  Met: `OrderedMovieRow.test.tsx` focuses the field with its number selected within a pointer, touch, Enter or Space
  press; `WatchlistPlace.test.tsx` moves on Enter and returns focus to the badge, changes nothing on Escape and keeps
  a visitor's place on Tab (`6b33d6fa`); `card-layout.spec.ts` checked the one-tap focus in the browser
  (`83c21b9c`), and since Task 6.10 `card-touch.spec.ts` does (`97ab6b63`).

- [x] 11. **Focus when a film leaves.** Tests show Home moving focus to the next card, to the large card's link, to the
  first film's link when none of those shown remain, and to its heading, after a mark and after Log in both orders of
  close and refresh, following a film that moves between the row and the large card, with focus or while its Log
  dialog is open, and leaving it where a visitor moved it. The personal pages' focus tests pass, with the menu now
  staying open. (R15)

  Met: `WatchlistSection.test.tsx` moves focus to the next or previous film, the new large card's link, the first
  replacement film's link and the heading, after a mark and after Log with the refresh before and after the close;
  follows a film between the row and the large card, focused or with Log open; and leaves focus a visitor moved. The
  personal pages' focus tests pass, with an open place field counted as its badge (full suite, `6b33d6fa`).

- [~] 12. **Home's large card.** In a browser spec with a stand-in still, the card shows the still behind its panel with
  the right label and the panel's title uncut. By its `currentSrc`, the still is the `w1280` image at 1280px on a 1x
  screen and at 390px on a 3x screen, and the original at 1280px on a 2x screen. At 390px a title that fits only by
  taking the overview's lines shows whole. Component tests show Home's hero with the sources it has today, the ordinary
  card for a film with no still, the plain field for a still that fails, and after a failure a new path for the same
  film, with nothing else changed, and the next film's still, each loading on that same card. (R25 to R29, R35)
  _Replaced by 19, with the panel's new contents and width (amendment of 2026-12-14)._
- [x] 13. **The stored still.** Server tests show the migration, the 255-character bound, each writer storing
  `backdrop_path`, and both list builders returning it; the generated types carry it. (R30, R37)

  Met: server tests cover the migration both ways, 255 characters stored and 256 refused, the first save, the stored
  detail read and the refresh storing `backdrop_path`, and both list builders returning it (`313196a5`, 2,117 passed).
  `api.ts` carries it, and the schema exported from this branch's backend matches the committed types.

- [x] 14. **The Library's date.** In `library.spec.ts`, under the Last watched sort, a narrow card shows the date alone
  inside the card with "Last watched" in its accessible name; under another sort no card has the line. (R7, R33)

  Met: `library.spec.ts` shows "Nov 14, 2026" inside a 144px card, named "Last watched Nov 14, 2026", and no date line
  under Title A–Z (`17d01f4a`).

- [x] 15. **Accessibility.** The browser specs' scans pass with no new baseline entry, in both color modes where they
  run both. A component test holds the large card's panel text at 4.5:1 or more over black and over white in every
  palette. (R26, § 6, § 7)

  Met: the browser specs' scans passed in the full Chromium run (`17d01f4a`), and the card specs' again after the
  fixes (`970fee7a`, `83c21b9c`), with `axe-baseline.ts` unchanged from `main`; `contrast-checks.test.ts` holds the
  panel's text at 4.5:1 or more over black and over white in every palette and mode (`6b33d6fa`).

- [x] 16. **Documents.** The two ADRs are among the numbered ADRs; the privacy policy lists the still with a new
  effective date; the three accounts of browser coverage describe the new checks; the color token strategy lists
  `on-backdrop`; and R38's search of the strategies, the reference documents, the theme's comments and its development
  page finds no passage still describing the old card's score, links or surface. (R31, R38)

  Met: ADR-061 and ADR-062 are numbered without collision; the privacy policy lists the backdrop under an effective
  date of December 15, 2026, which this pull request moves to the merge's date; the quick reference, the technical
  overview and the testing strategy describe the new checks, the placeholder's and the short-window title's among
  them (Task 6.1.h); the color token strategy lists `on-backdrop`; R38's search finds no passage on the old card's
  score, links or surface.

### Proven live

- [x] 17. **On staging after the merge,** at 1280px and on a phone: Explore, the Watchlist and the Library show the
  card sizes in R20; Home's watchlist leads with the still of a real film known to have one on TMDB, after that film
  has been opened or refreshed and Home is reloaded; a poster's title opens on hover at 1280px; and on the phone, the
  touch menu shows the film's title and year. The privacy policy there gives the date of the merge. (R20, R25 to R31)
  _Met: 6.2, after merge `8c433578` (#345)._

### Implemented, replacing criteria 6, 8 and 12

- [x] 18. **Controls.** Tests show the three icon pairs (Watched, Like, Watchlist) on and off, the lock in Watched's
  place when it is locked, and Log's icon, in the hover controls and the touch menu; the list action in the corner; no
  number field on a Watchlist grid card; a film added there joining the end of Next Up; the touch menu's row, staying
  open after a mark and closing after Log and the list action; and the lock's reason shown only once Watched is pressed.
  (R11 to R14)

  Met: `MovieCardControls.test.tsx` shows the three icon pairs on and off in the hover bar and the touch menu, the
  lock in Watched's place in both, Log's icon, the corner list action, the menu staying open after a mark and closing
  after Log, and the lock's reason only after pressing Watched. `WatchlistCardScope` shows no number field on a grid
  card, `WatchlistCardActions` a film joining the end of Next Up, and `LibraryFavorites` the menu closing after the
  list action (`6b33d6fa`).

- [x] 19. **Home's large card.** In a browser spec with a stand-in still, the card shows the still behind its panel with
  the right label, the title uncut and no overview. By its `currentSrc`, the still is the `w1280` image at 1280px on a
  1x screen and at 390px on a 3x screen, and the original at 1280px on a 2x screen. At 1280px, for a title on one line,
  one that wraps, and one whose lines wrap differently once the panel narrows, the panel is as wide as the widest of the
  title's lines as they wrap in the full 500px, the label, and the year with the runtime, with its padding; a title
  whose balanced lines would gain a line in the narrowed panel keeps the panel at 500px and shows whole; on one card, a
  short title followed by a long one, and the reverse, ends with the panel a fresh card gives it. A genre that fits
  shows, one that doesn't is absent, not cut, a first genre too wide for a film with no year or runtime leaves no facts
  line, and the link's name holds only the genres shown. At 1280px and at 390px, for the longest title that fits and the
  first that doesn't, one of them short with long words, the label and the facts line show whole inside the panel's
  padding, and the title that doesn't fit loses only its top lines; at 1280px, a film with no facts line holds one line
  more. Component tests show both labels, at most two genres, Home's hero with the sources it has today, the ordinary
  card for a film with no still, the plain field for a still that fails, and after a failure a new path for the same
  film, with nothing else changed, and the next film's still, each loading on that same card. (R25 to R29, R35)

  Met: `home-watchlist.spec.ts` serves a stand-in still: the panel, label and uncut title with no overview; `w1280` at
  1280px 1x and 390px 3x and the original at 1280px 2x; the panel's width for one-line, wrapping and rewrapping
  titles, its 500px fallback and a fresh card's width both ways; whole genres and the link's name; long titles at
  1280px and 390px, with the no-facts film's extra line (`17d01f4a`); and, after Tasks 6.1.c and 6.1.e, the decoded
  still painted over the card at each width and density (`970fee7a`). Component tests cover both labels, two genres,
  the hero's sources, the no-still card, the failed still and the loads on one card (`6b33d6fa`).

- [x] 20. **The title.** In the browser check, a title opens above its poster after 1.5 seconds on hover, at once on the
  next poster, at once after a control's name and on keyboard focus; it stays open with the pointer on it as focus moves
  to something with no tooltip, gives way to the next poster's title when focus moves there, the first gone by the end
  of its fade, and closes on Escape. A pointer that spends more than 150 ms between leaving a poster and reaching its
  title keeps the title open. A Tab that scrolls Explore's page, and the first Tab onto a Next Up card out of view,
  leave the title open once the scrolling stops. Component tests show the wait back after a second off the cards; a
  title only the pointer holds closing on scroll, one it reopened after a keyboard visit included; a title keyboard
  focus holds staying open through a scroll; and a title that opens ending another poster's wait. (R8, R9)

  Met: `card-title.spec.ts` covers the 1.5-second cold wait, the immediate next title and title after a control's
  name, keyboard focus, staying open on blur with the pointer on it, giving way within the fade, Escape, a 220 ms
  crossing to the title, and both Tab scrolls, in Chromium, WebKit and Firefox after Task 6.10 (`97ab6b63`,
  `1e914311`, `e3723ab7`); `MovieCardTitle.test.tsx` shows the wait back after a second off the cards, a pointer-only
  title closing on scroll and one reopened after a keyboard visit, a title keyboard focus took over staying open
  through a scroll, and a keyboard title ending another poster's wait (`0057c81e`).
