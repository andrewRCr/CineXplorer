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

- [ ] **1.1 Tests pin the title's timing and closes — R8, R9, R34, R36**

    **Goal:** Every timing and close R8 and R9 set fails a test before the code exists, and the tests can be reviewed
    before the code is written.

    - [ ] **1.1.a Write component tests in `components/movie/__tests__/MovieCardTitle.test.tsx`**
        - With fake timers: the first title opens after 1.5 s at rest on a poster, not before; the next poster's opens
          at once, and so does one after a card control's name has shown. With that title closed and the pointer 500 ms
          off the cards, past the library's own 150 ms, the next still opens at once; after 1 s off the cards the wait
          is back. A hovered card that is removed (a virtual row scrolled away, or the page left) counts as the pointer
          leaving it: 1 s later the next poster waits
        - Keyboard focus opens it at once, and so does the focus that makes a `posterOnly` card whole, its poster's link
          staying the same element, with focus on it; a touch never opens it. A `posterOnly` card's poster under the
          pointer while another tooltip shows neither opens its title nor closes the other; once the card is whole, with
          the pointer still on it, the pointer's next movement starts its title's wait
        - It opens above the poster with its arrow, in 12px text, and stays open with the pointer on it. Focus leaving
          the poster for something with no tooltip keeps it while the pointer is on the title; Escape closes it, and a
          title already closing finishes; a press on the poster closes it
        - A newer title or control name closes the open title, including one under the pointer
        - A title opened by focus stays open through a scroll of the page and of a row; one opened by the pointer
          closes, and one waiting to open is cancelled: it doesn't open when its wait ends. If another tooltip opens
          before that end, a movement on the poster while it shows opens the title at once; if it opens after the card
          has refused, the title stays shut while the pointer stays on the poster, and leaving and coming back follows
          the usual timing: the shared wait, none while warm, and at once while another tooltip shows. That includes a
          pointer reopening the title after a keyboard visit to the same poster while another tooltip still shows
        - `Tooltip`'s other users keep their size and timing
        - Expect tests to FAIL initially

    - [ ] **1.1.b Write `e2e/card-title.spec.ts`, local target only, stubbing its lists as `card-layout.spec.ts` does**
        - R34's title checks on Explore and on Next Up: the wait on hover; at once on the next poster, after a control's
          name and on keyboard focus; open while the pointer moves onto it, and while focus moves to something with no
          tooltip, until Escape; focus moving to another poster opens its title, the first gone by the end of its fade
        - By keyboard alone, a Tab that scrolls Explore to a poster, and the first Tab onto a Next Up card out of view,
          leave that title open once scrolling stops. A pointer that takes more than 150 ms from the poster to its title
          keeps it open, with the title above its poster and with it flipped below a poster at the window's top
        - The title fades in and out over 200 ms, by opacity alone with no scale (its animations' names and duration),
          under either motion setting, and a long title in a narrow window shows whole, every line inside the window
        - Expect it to FAIL initially: run it once through `stack-check`

- [ ] **1.2 The poster opens the film's full title above it — R8, R9**

    **Goal:** A pointer or keyboard visitor reads any film's full title over its poster with R8's closes and R9's
    timing, and a touch never opens it.

    - [ ] **1.2.a Share the title's timing across the cards**
        - `components/movie/cardTitleTiming.ts` holds the cards' state: cold until a title or a card control's name has
          shown, then warm until the pointer has been off every card for 1 s. Each title reads its `openDelay` from it
          (1,500 ms cold, none warm). The cards report the pointer entering and leaving, a card removed with the pointer
          on it reporting its leaving as it goes, and the tooltips in `MovieCardActions` report opening

    - [ ] **1.2.b Make the poster's link the trigger of a `Tooltip` that holds the title**
        - Through `Tooltip`'s props only: `interactive`, `closeOnScroll` off, `top` placement that flips, an 8px gap;
          12px text and a 200 ms fade of opacity alone through `contentProps`, since the shared tooltip style
          (`tooltipRecipe`) also scales
        - The poster's link sits inside the tooltip on every card from its first draw, `posterOnly` ones included, so a
          card becoming whole changes nothing above the link. Wrapping the link only then would replace it and drop the
          focus that made the card whole (`OrderedMovieRow.test.tsx` checks it stays the same element). A closed tooltip
          draws nothing, and a `posterOnly` card's title stays closed. ADR-056's limits on drawing 100 cards hold:
          `FilmPageRendering.test.tsx`'s 100-card draw mounts no tooltip portal, and `OrderedMovieRendering.test.tsx`'s
          draw counts stand
        - The card keeps the title's open state (`open`, `onOpenChange`) and decides each change from its own record of
          the pointer and focus, since the library's `onOpenChange` says only whether a tooltip opens or closes, never
          why. It opens the title on visible focus itself, which covers a `posterOnly` card made whole by focus. It
          takes the library's other closes as they come (Escape, another tooltip opening, a press, the pointer leaving)
          and stops the one R8 overrides at its source: the poster link's own blur handler, which runs before the
          library's (`mergeProps`), prevents its default while the pointer is on the title and focus went to something
          with no tooltip, and the library skips a blur whose default is prevented
        - On a scroll of the page or the poster's row, it closes a title the pointer opened by setting `open` false. A
          title still waiting to open has `open` false already, so that changes nothing and the library's timer runs on.
          When it ends, the library marks the title as opened by this pointer, asks to open (`onOpenChange`) and keeps
          waiting for the answer, and the card refuses that one request; the mark keeps the title shut while the pointer
          stays, and leaving clears it, so a return follows the usual timing (at once while another tooltip shows).
          Another tooltip opening before the end closes the wait in the library (`trackStore`) with no mark set, so a
          movement while that tooltip shows opens the title at once, as after the library's own scroll close
        - The card refuses only a request the library waits on: an open asked for at the end of a wait, or on focus. It
          never refuses a move the library has made by itself: a pointer moving onto a closed title while another
          tooltip shows takes it straight to open, even under control, and the library's later close then waits on the
          card's answer, so a title the card took for shut would stay on screen. So a `posterOnly` card's link keeps the
          library from seeing the pointer: its own `onPointerMove` and `onPointerOver`, which run first, prevent their
          default until the card is whole, and the library skips a pointer event whose default is prevented. Once the
          card is whole, the next pointer movement reaches the library and starts the title's wait. `Tooltip`'s own
          `disabled` can't serve here: it renders the bare link without the tooltip, so the link would be rebuilt
        - The space between the poster and the title counts as the title: a transparent band on the side of the title's
          content that faces the poster (its `data-side`: below the content when it opens above, above it when it flips
          below), spanning the whole distance, the 8px gutter and the half of the arrow's height the library adds to it,
          takes the pointer, so a pointer crossing slowly reaches the title (`content.pointer.move`) instead of leaving
          both
        - Read `@zag-js/tooltip` 1.47's `tooltip.machine.mjs` and `tooltip.connect.mjs` before relying on a close:
          `trackScroll` reads `closeOnScroll` only as a tooltip opens, and its listener includes the window;
          `trackStore` closes a tooltip when another opens; the trigger's blur closes unless focus moved to another
          trigger of the same tooltip (its owner), which another poster or control is not; the trigger's focus opens
          only when focus is visible

    - [ ] **1.2.c Take the title from under the poster**
        - The two-line title link, its truncation check and its own tooltip go. The poster's link and the `article` keep
          the film's name. The block under the poster keeps the year, score and stars until 2.2
        - Tests that read the title under the poster change: `MovieCard.test.tsx` ("draws its title in the theme
          foreground" and the title-structure cases) and `MovieCardControls.test.tsx`'s placement of the pointer
          controls between the poster and the title
        - Tests that find a film by its title's text, or by a second link to it, find its `article` or its poster's link
          instead: `OrderedMovieRow.test.tsx`'s keyboard order, which then walks the controls that remain,
          `PosterScroller.test.tsx`, `PosterRowSection.test.tsx` and `tracking-journey.spec.ts`'s Watchlist check among
          them. Search the tests for `findByText(` and `getByText(` on a film's title and for `getAllByRole("link"`

    - [ ] **1.2.d Run the related tests, `FilmPageRendering.test.tsx` and `OrderedMovieRendering.test.tsx` among them,
      and `card-title.spec.ts`, `card-layout.spec.ts`, `tracking-journey.spec.ts`, `list-order.spec.ts` and
      `browse.spec.ts` through `stack-check` - should now PASS**
        - An open title covers what lies above its poster: a spec that clicks there after hovering or focusing a poster
          moves the pointer off or presses Escape first

### **Phase 2:** A card is its poster and one line

_Exit criterion:_ in Chromium, `card-layout.spec.ts`'s check of the line at 138px, `card-title.spec.ts`,
`library.spec.ts`'s date check and `tracking-journey.spec.ts` pass.

- [ ] **2.1 A card has one mark, by precedence, less what its list leaves out — R4, R5, R36**

    **Goal:** The mark a card shows is a pure function of the film's state and its list, pinned by tests before any
    card draws it.

    - [ ] **2.1.a Write tests in `components/movie/__tests__/cardMark.test.ts`**
        - R4's order over every state the database allows (a rated or liked film is watched): rated, liked, watched, on
          the watchlist, none
        - R5's table: Next Up, the Watchlist's grid and Home's watchlist row leave out the bookmark; the Library's grid
          the eye; Favorites the heart and the eye. A left-out mark gives way to the next that is true, or to none
        - An unrated film seen and wanted again shows the bookmark in the Library, unliked, and in Favorites, liked as
          every favorite is (`user_movie_favorite_liked`); no state, no mark
        - Expect tests to FAIL initially

    - [ ] **2.1.b Implement `cardMark` in `components/movie/cardMark.ts` - tests should now PASS**
        - `cardMark(state, leftOut)` returns the mark, with the rating for stars, or `null`. `leftOut` names marks
          (`"liked"`, `"watched"`, `"watchlist"`); 2.2's lists pass it

- [ ] **2.2 A card is its poster and a line with the year, its mark and the score — R1 to R5, R11, R32, R33**

    **Goal:** Every card is its width × 1.5 + 28px tall, and at 138px its year, mark and score fit on one line, apart.

    - [ ] **2.2.a Change the tests**
        - `MovieCard.test.tsx`: the year at the left in 13px `on-muted`, or a dash named "Year unknown"; the score at
          the right without its outline, and few votes a dash without its chip; the mark centered between; no mark
          signed out; no background, shadow or accent line
        - `MovieUserScore.test.tsx`: the compact presentation's chip cases follow R3; the detailed one's stay
        - The lists' marks, with a filter on where the case allows: `LibraryFilms.test.tsx` (the Liked filter keeps an
          unrated liked film's heart; with no filter, since Liked and Rated both hide it, an unrated, unliked film
          wanted again shows the bookmark), `LibraryFavorites.test.tsx` (the bookmark on an unrated favorite wanted
          again, liked as every favorite is) and `Watchlist.test.tsx`. `tests/integration/tracking-journey.test.tsx`: a
          rated film shows its stars alone
        - `WatchlistSection.test.tsx` and `PosterRowSection.test.tsx`: a film only on the watchlist shows no mark in
          Home's watchlist row and a bookmark in Home's other rows, which share `PosterScroller`
        - `VirtualizedMovieGrid.test.tsx`'s distance between rows: 194 × 1.5 + 28 + 16, until 3.3 computes it
        - `card-layout.spec.ts`'s first test (R32): signed in, at 138px, a card with a four-digit year, five stars and a
          10.0 score, and one with no year, keep the year, mark and score inside the line and apart, and each card is
          its width × 1.5 + 28px tall. The film with no year is served in a personal list, which can hold one: Explore's
          browse pipeline drops a film without a date (`filter_movies_by_year`), while
          `UserMovieDataService.get_library` returns a saved film's empty date
        - `card-layout.spec.ts`, on a card whose stand-in poster is served at the size it asks for (`w342`, where
          `servePosters` serves `w92`): under the pointer the image's wrapper grows and the frame's outline shows, the
          frame's box unchanged; with reduced motion, the outline alone and no growth. Measured once the stand-in has
          decoded (`image.decode()`, as `suggestion-rows.ts` does)
        - `tracking-journey.spec.ts`: 194 × 1.5 + 28, until 3.3; a rated film shows its stars alone.
          `list-order.spec.ts`: in the Library, a liked film shows a heart
        - `back-to-results.spec.ts` (R33): derive both positions from the grid's drawn rows, the first past what the
          20-card loading grid can scroll to and within the 39 films' rows, the second past the first response, so both
          hold at 3.3's seven across
        - Expect tests to FAIL initially

    - [ ] **2.2.b Redraw the card**
        - `MovieCard` loses its background, shadow, hover color and accent line. The poster is 2:3 with 8px corners;
          under it, 8px of space, then a 20px line: the year, the mark centered in the space between, the score. The
          gaps give way first; nothing wraps. `CARD_TEXT_HEIGHT` becomes 28, and its users follow: the catalog grid's
          row height, `OrderedMovieRow`'s rule for unmeasured rows and `posterOnly`'s space. `MovieCardContainer` and
          its uses go
        - Under the pointer the poster grows 5% inside its frame, clipped to its corners, and a 2px `tertiary` outline
          that doesn't grow is drawn inside the frame's edge; with reduced motion, the outline alone. Keyboard focus
          keeps the app's ring
        - The mark: `RatingStars` gains a 12px size; a filled heart, eye or bookmark in `imdb-gold`, named "Liked",
          "Watched" and "On your watchlist", from `components/movie/markIcons.ts`, one map of R11's Remix pairs
          (`RiHeart3*`, `RiEye*`, `RiBookmark*`) that 4.1, 4.2 and 5.6 reuse
        - `MovieUserScore`'s compact presentation drops the outline and the filled chip
        - Each list passes the marks its films share: `OrderedMovieRow` by its list, `LibraryGrid` through a prop its
          pages set, and Home's `WatchlistSection` through `PosterScroller`

    - [ ] **2.2.c Run the related tests, and `card-layout.spec.ts`, `tracking-journey.spec.ts`, `list-order.spec.ts`,
      `back-to-results.spec.ts` and `browse.spec.ts` through `stack-check` - should now PASS**

- [ ] **2.3 A film with no poster shows its title — R6**

    **Goal:** A card whose film has no poster, or whose poster fails, prints the title, and a new path on the same card
    tries again.

    - [ ] **2.3.a Write tests in `MovieCard.test.tsx`**
        - No poster, and a poster that fails: the title, wrapped and centered, on the placeholder's field
        - After a failure, the same mounted card rerendered with only `poster_path` changed loads the new image
        - `PosterPlaceholder`'s other users keep "No Image"
        - Expect tests to FAIL initially

    - [ ] **2.3.b Implement - tests should now PASS**
        - `PosterPlaceholder` takes an optional title to print in place of "No Image". `MovieCard` remembers the path
          that failed, not a flag, and its `memo` comparison gains `poster_path`: today it compares the film's ID and
          marks alone, so a new path wouldn't redraw the card

    - [ ] **2.3.c Run `card-layout.spec.ts`, `tracking-journey.spec.ts`, `list-order.spec.ts` and `browse.spec.ts`
      through `stack-check`**
        - `fixtures.ts` aborts every request to another origin, so TMDB's images fail in local runs (R35) and every
          poster no spec serves now prints its title: a locator that reads a card's text may find it twice

- [ ] **2.4 The Library's date shows alone, only under Last watched — R7, R33**

    **Goal:** Under the Last watched sort, a Library card at its narrowest shows its date inside the card; under any
    other sort the Library's cards match every other card.

    - [ ] **2.4.a Change the tests**
        - `LibraryFilms.test.tsx`: under either direction of Last watched, the date alone ("Nov 14, 2026"), named "Last
          watched Nov 14, 2026", and every card keeps the line's space, dated or not; under another sort, no line
        - `library.spec.ts` (R33): at 320px, sorted by Last watched, a card with a dated viewing shows the date alone
          inside the card, with "Last watched" in its name, and each row makes room for the line; under another sort no
          card has the line. 3.2 narrows that card to 144px
        - Expect tests to FAIL initially

    - [ ] **2.4.b Pass `cellFooter` from `LibraryFilms` only under the `watched` sort, with the date alone - tests
      should now PASS**

- [ ] **2.5 Check the card in a browser — R3, R7, R8, R9, R32, R33, R34**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - Run `card-layout.spec.ts`, `card-title.spec.ts`, `library.spec.ts` and `tracking-journey.spec.ts` through
      `stack-check`, one run at a time
    - A failure stops the work under the Quality Gate Failure Protocol; its fix is a revision task, never made here

### **Phase 3:** Every list sizes its cards by one rule

_Mode:_ `replication` — closes on every list taking its card width from one function: Home's rows and the personal
pages first, then Explore and Search.

_Exit criterion:_ `card-sizes.spec.ts`, `back-to-results.spec.ts` and `tracking-journey.spec.ts` pass in Chromium, and
a search of `frontend/src` for `CARD_WIDTH`, `libraryColumnCount`, `orderedMovieRowLayout`, `posterRowLayout` and
`calculateColumnCount` finds nothing.

- [ ] **3.1 One function gives a card's width by its arrangement — R17 to R20**

    **Goal:** Every size in R20's table, and R18's and R19's edge cases, come from one tested function.

    - [ ] **3.1.a Write tests in `components/movie/__tests__/cardLayout.test.ts`**
        - R20's table, given as space (the window less `pageContainerProps`' padding): grids of 2 at 144, 164 and 179, 4
          at 168, 6 at 147, 7 at 160 and 8 at 158; rows below `md` with the grid's count and a quarter of one more (1 at
          230, 2 at 139 and 152), and from `md` 4 at 168, 5 at 179, 6 at 189 and 7 at 183. With a 15px scrollbar at
          1280px, 7 at 158 and 6 at 187
        - 768px of grid space holds four 180px cards. A row in 138px of space has one card alone, with no part of a
          second; in 120px, one 138px card. The stride is the width plus 16
        - Expect tests to FAIL initially

    - [ ] **3.1.b Implement `cardLayout` in `components/movie/cardLayout.ts` - tests should now PASS**
        - `posterRowLayout`'s calculation given a target, 194 for a row and 160 for a grid, with fewer cards where one
          would fall under 138px. Below `md` a row takes the grid's count and a quarter, one fewer, or one card alone
        - It returns `{ count, cardWidth, stride }`, the shape `usePosterScroll` takes, so the redesign's people rows
          keep passing their own layout
        - The old modules' cases that R20's table doesn't cover move here as inputs, with results from R18 and R19, not
          their old ones: 316px of row space below `md` held two cards and now holds one, 240px wide, and a quarter.
          Their files go in 3.2 and 3.3

- [ ] **3.2 Home's rows and the personal pages take their widths from it — R18, R19, R20, R22, R24**

    **Goal:** Next Up, Favorites, Home's rows and the Library's and Watchlist's grids show R20's sizes, 16px apart
    across and, in a grid, 20px down.

    - [ ] **3.2.a Change the tests**
        - Scroll and stride arithmetic on the old widths: `OrderedMovieRow.test.tsx`, `PosterScroller.test.tsx`,
          `WatchlistPlace.test.tsx` and `FilmPagePicker.test.tsx`. Row offsets with a 20px gap: `LibraryGrid.test.tsx`
          and `LibraryScrollReturn.test.tsx`. `WatchlistSection.test.tsx`'s loading count. Find the rest by searching
          the tests for the old modules' names and for 449
        - `OrderedMovieRow.test.tsx` (R36), from `md`, where the row has arrows: a row in 138px of space shows one card
          alone, with no part of a second, its arrows moving one card at a time; in 120px its card stays 138px and the
          row scrolls
        - `posterRowLayout.test.ts`, `orderedMovieRowLayout.test.ts` and `libraryGrid.test.ts` go with their modules
        - Expect tests to FAIL initially

    - [ ] **3.2.b Use the function in every row and personal grid**
        - `OrderedMovieRow`, Home's `PosterRowSection` and `WatchlistSection` give `usePosterScroll` a row layout,
          narrow below `md` as `OrderedMovieRow` reads it today. `PosterScroller`'s loading blocks take a card's width
          and height (its width × 1.5 + 28), not today's 360px height
        - `LibraryGrid` takes its columns and its first guess at a row's height from the function, with 20px between
          rows
        - `posterRowLayout.ts`, `orderedMovieRowLayout.ts` and `libraryGrid.ts` go. `OrderedMovieRow`'s arrows stay as
          they are, in `rowArrowProps` if the redesign has merged

    - [ ] **3.2.c Run the related tests, and `list-order.spec.ts` and `library.spec.ts` through `stack-check` - should
      now PASS**

- [ ] **3.3 Explore and Search take their widths from it, and their rows follow the width — R18, R21 to R24, R33, R34**

    **Goal:** Explore and Search show the same cards as every grid, two across on a 390px phone, and after a resize or
    a return every row is where it is drawn.

    - [ ] **3.3.a Change the tests, and write `e2e/card-sizes.spec.ts`**
        - `VirtualizedMovieGrid.test.tsx`: columns and row distance from the function; after a width change that keeps
          the count, the rows move and the total height follows. `SequentialMovieGrid.test.tsx`, for the development
          twin, which lays its rows out in CSS that jsdom can't measure: its columns, card width and gaps from the
          function, and its last row at the left, as styles. Both grids' last rows start at the left
        - `card-sizes.spec.ts`, local target, signed in with its lists stubbed (R34): Explore at 390px shows two cards,
          both wholly inside the window, and the Library's and the Watchlist's grids show two each. At 1280px Explore's
          cards are as wide as the Library's grid cards, seven across, at the function's width for the page's content
          width. After a resize that keeps the count, rows are exactly one card and 20px apart, and the grid's height
          matches them
        - `tracking-journey.spec.ts` (R33): at both its widths, the function's width, and that × 1.5 + 28
        - Expect tests to FAIL initially

    - [ ] **3.3.b Use the function in the catalog grids**
        - `VirtualizedMovieGrid` and its development twin `SequentialMovieGrid` take the count and the width from the
          function for the container's width, 16px across and 20px down, the last row at the left
        - The row height stays computed (ADR-048), from the width. The virtualizer keeps the heights it has until told
          to measure again, so it is told whenever the width changes, even with the count unchanged, and
          `useScrollPersistence`'s return lands on the rows as drawn
        - `GridSkeletonLoader` takes the same columns; Chakra's `Skeleton` hides its cards while loading, so they show
          no title. `MovieCollectionLayout`'s side padding goes, so Explore and Search share every page's space.
          `CARD_WIDTH` and `calculateColumnCount` go from `gridConstants`

    - [ ] **3.3.c Run the related tests, and `card-sizes.spec.ts`, `back-to-results.spec.ts`, `tracking-journey.spec.ts`
      and `browse.spec.ts` through `stack-check` - should now PASS**

- [ ] **3.4 Check the sizes in a browser — R20, R21, R23, R33, R34**

    **Goal:** The segment's exit criterion is shown to hold in Chromium, with what ran recorded.

    - Run `card-sizes.spec.ts`, `back-to-results.spec.ts`, `tracking-journey.spec.ts`, `list-order.spec.ts` and
      `library.spec.ts` through `stack-check`, one run at a time, and the search the exit criterion names
    - A failure stops the work under the Quality Gate Failure Protocol; its fix is a revision task, never made here

### **Phase 4:** A card's controls cover less of its poster

_Mode:_ `slice` — closes on marks set, a film added to Next Up and taken out, and its place typed, by mouse, keyboard
and touch.

_Exit criterion:_ `card-layout.spec.ts`'s control and touch-target checks, `list-order.spec.ts` and
`tracking-journey.spec.ts` pass in Chromium.

- [ ] **4.1 The hover bar is one row, with the list action in the poster's corner — R11, R12, R33**

    **Goal:** A pointer visitor sets marks from one bar at the poster's foot and adds or removes a film from a corner
    button, and a film added from the Watchlist's grid joins the end of Next Up.

    - [ ] **4.1.a Change the tests**
        - `MovieCardControls.test.tsx`: the bar holds Watched, Like, Watchlist and Review or log, each mark's icon
          outlined when off and filled when on, Log's pen (`LuPenLine`), and the lock for a locked Watched. The list
          action is a 28px square button in the poster's top right corner, 6px in, named as today, showing with the bar
          on hover or focus
        - The grid's number field goes: `WatchlistCardActions.test.tsx`'s numbered joins become joins at the end,
          `WatchlistSection.test.tsx`'s "a numbered join" case becomes a join at the end from the corner's plus, its
          films set so the join changes Home's lead (Next Up empty before it), keeping its held first read and its check
          of the second; `FilmPageRendering.test.tsx` counts no pool fields. No save sends `next_up_position`
        - `card-layout.spec.ts`'s second test: the Pool film has no field; the Next Up film keeps its field until 4.3.
          `list-order.spec.ts` (R33): both films join from the corner's plus and leave from its X
        - Expect tests to FAIL initially

    - [ ] **4.1.b Implement in `MovieCardActions`**
        - The list action leaves the bar for the corner, a plus or an X on the bar's surface; the bar keeps its one
          solid row. The grid's `MoviePlaceInput`, `hasPendingNumberedJoin` (`useUserMovieState`), the add button's
          press and focus tracking, and the client's use of `next_up_position` go; the server keeps the field

    - [ ] **4.1.c Run the related tests, and `card-layout.spec.ts`, `list-order.spec.ts` and `tracking-journey.spec.ts`
      through `stack-check` - should now PASS**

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
