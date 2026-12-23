# Task List: Responsive Finish

**PRD:** `prd-responsive-finish.md`
**Created:** 2026-12-22
**Branch:** `technical/responsive-finish`
**Base Branch:** `main`
**Status:** In Progress

## Overview

**Purpose:** Finish the whole site before launch, phones first: short notices a keyboard can reach, layouts that hold
at browser text sizes from 12px to 24px, small controls a finger can press, marks that read on and off at a glance,
loading cards, room around a phone's dialogs, and the listed small flaws.

## Scope

### Will Do

- Shorten what a notice says, set how long it stays, fit it to every window, and let the keyboard reach it from an
  open dialog
- Hold every page and pop-up at text sizes from 12px to 24px, from 320px to 1920px wide, with browser specs that set
  the browser's own text size
- Give small controls a 48px press without drawing them larger
- Show a film's marks, the filters and the stars as gold when on and quiet when off
- Show loading cards on the Watchlist and the Library, and give a phone's dialogs room around them
- Fix the small flaws in R30 to R43, search's opening and its empty result, and give every page one `main`
- Write ADR-071 to ADR-073, bring the strategies and references up to date, and check the result by hand on an iPhone

### Won't Do

- Lay out Explore's filters for phones, tablets or short screens
- Page titles, link previews, or a new icon, wordmark or logo
- Change which presses show a notice or what its button does, or the badge a card's poster shows after a mark
- Support 32px text, or follow a phone's own text size
- Change the bottom bar itself, or how the two bars fold
- Add loading cards to the film page, or a button that shows a password

---

## Tasks

### **Phase 1:** A notice says what a press did in one short line

_Mode:_ `slice` — closes on a press showing its short notice.

_Exit criterion:_ a film in Next Up marked Watched shows "Watched. Off your watchlist." with Undo, and its Undo puts
the film back with "Added to Next Up."

**Note:** Builds on "Add to Next Up" and the lists of 10 films, on `main` since #371 (§ 6). The words are in R2, whose
table and examples the tests follow to the letter. Nothing here edits `toaster.tsx`: drawing the press and its effects
as one line, and "Undo"'s name, wait for 4.4.

- [x] **1.1 Read what "Add to Next Up" and the lists of 10 films leave — R47**

    **Goal:** The words, a card's touch menu and the film panel are built on as that work merged them.

    - [x] **1.1.a Bring `main` in, with that work and #366 on it**
        - `main` came in twice, both times without a conflict. The first was at `c500d852` (`f97b29c7`). It brings #366,
          "Add to Next Up" (#371) and the pages for people (#369), with #368, #370, #372 and #374
        - On the merged code the frontend's 5,190 tests pass, and so do the 89 cases of `list-order.spec.ts`,
          `tracking-journey.spec.ts`, `rating-selection.spec.ts`, `card-touch.spec.ts`, `person-page.spec.ts` and
          `back-steps.spec.ts`
        - The search for the old words finds them in tests the merge brought: `add-to-next-up.spec.ts`,
          `SteadyWatchlist.test.tsx`, `PersonFilms.test.tsx`, `PersonFilms.count.test.tsx` and
          `PersonDetail.walk.test.tsx`. Nothing changes yet: each goes with the task that changes its words, and
          `add-to-next-up.spec.ts`, which pins the notices of 1.2 and 1.3, runs with their checks
        - The second was at `8a7fde51` (`2647e554`), for the edited log (#375), which 1.4 to 1.6, 3.2 and 3.3 build on.
          It also brings each tab's own sign-in (#373) and a guide's steps (#377). On that code
          the frontend's 5,242 tests pass, and the specs of the entry dialog and of signing in: `edited-log.spec.ts`,
          `entry-like.spec.ts`, `retried-log.spec.ts`, `tracking-journey.spec.ts`, `two-sign-ins.spec.ts`,
          `sign-in.spec.ts` and `sign-out-tabs.spec.ts`

    - [x] **1.1.b Read the merged code against R2 and these tasks**
        - "Add to Next Up" merged as § 6 and these tasks describe it: the words of a full list after a press, after an
          Undo and after a second press (`saveFeedback.ts`, `useUserMovieState.ts`); the notice of an add that put a
          film on both lists, whose Undo takes it off both and does nothing else; a card's touch menu, with one line
          under the marks and two on a Favorites card (`MovieCardActions.tsx`); and the film panel's full-width button
          on a row of its own between the marks and the stars (`FilmPanel.tsx`)
        - Every file 1.2 to 3.12 name is where they say. #373 changes `apiClient.ts` and `useAuth.ts`, which 1.4 and
          3.10 edit, but no notice or words in them
        - The edited log (#375) brought words R2 didn't have: a refused entry's reason, the notice that a review was
          changed elsewhere, and the "Still saving your review" question. The Owner settled each, and the PRD's
          amendment, 1.4, 1.6, 3.2 and 7.1.b carry them

- [ ] **1.2 A save's notice names the press, then what else changed — R1, R2**

    **Goal:** After any mark or list press, the notice's bold words name the press and its plain words name every
    further effect once, in R2's order, with nothing that plainly follows from another repeated.

    - [ ] **1.2.a Change the tests of a save's notice in `useUserMovieState.feedback.test.tsx`**
        - R2's four examples for a save: Watched on a film in Next Up; a first rating on a watchlist film; a watchlist
          film added to Favorites; Watched turned off on a favorite
        - Each press: "Watched.", "Not watched.", "Liked.", "Like removed.", "Rated.", "Rating cleared.", and the six
          list presses, each ending in a period
        - Each word for what else changed after a save: "marked watched", "off your watchlist", "out of Next Up" only
          when the film stays on the watchlist, "liked", "like removed", "favorite removed" and, with the like, "like
          and favorite removed"; joined by commas in R2's order, the first word capitalized
        - A press with no further effect has no second sentence, and one that showed no notice still shows none
        - R1's exception: with room in Next Up, "Add to Next Up" on a film that wasn't on the watchlist shows "Added
          to Next Up. Also on your watchlist."; on a film already there, "Added to Next Up." alone. With Next Up full
          the words are 1.3's
        - Each word is tested through a save the server can answer with. No save leaves a film "out of Next Up" as a
          further effect, so that word is checked in the formatter's own table of words, with no made-up answer
        - `list-order.spec.ts` gains the first half of the phase's closing case: a film in Next Up marked Watched shows
          "Watched. Off your watchlist." with Undo. 1.3 adds the Undo
        - Expect tests to FAIL initially

    - [ ] **1.2.b Write the words in `frontend/src/hooks/movie/saveFeedback.ts` - tests should now PASS**
        - `saveTitle` gives the press; `saveFeedback` builds what else changed from one list of effects in R2's order,
          which 1.3 reuses for a second press and an Undo
        - `shouldToast`, `undo` and the button each notice offers stay as they are (ADR-055)
        - "Also on your watchlist." is the "Add to Next Up" work's sentence and stays, with its period
        - Every press now ends in a period, so search the tests, `frontend/tests` and `frontend/e2e` for each old
          title and phrase and change what pins them: `FilmPanel.test.tsx`, `FilmRating.test.tsx`,
          `FilmPageWriteRefresh.test.tsx` and `LibraryFavorites.test.tsx` among the tests, and
          `tracking-journey.spec.ts`, `list-order.spec.ts` and `rating-selection.spec.ts` among the specs

- [ ] **1.3 A second press's notice, an Undo's and a full list's use the same words — R2**

    **Goal:** A restored mark, an Undo and a list that was full each read in the same short words as a save.

    - [ ] **1.3.a Change the tests in `useUserMovieState.feedback.test.tsx`, which holds an Undo's and a full list's
      words, and `useUserMovieState.press.test.tsx`, which holds a second press's**
        - A second press: R2's example "Rating cleared. Not watched, back in Next Up."; "back on your watchlist", "back
          in Next Up" in place of the watchlist's words, "liked again" and "back in Favorites". No second press
          restores Watched or a rating as a further effect, so "watched" and "rating restored" are checked in the
          formatter's own table of words, with no made-up answer
        - A second press that can't put a film back, the three cases `useUserMovieState.press.test.tsx` has: after a
          restored effect, "Next Up is full."; alone, "Favorites is full. Not added back."; and after "Liked.",
          "Favorites is full."
        - An Undo names lists alone: the first list it changed is the press, taking Next Up, then Favorites, then the
          watchlist, and any other list is what else changed, as in "Added to Next Up. Favorite removed." and, after
          an "Add to Next Up" that put the film on both lists, "Moved out of Next Up. Off your watchlist."; after
          one that found Next Up full, "Removed from watchlist." alone. A mark it changes isn't named, the like that
          goes with a favorite included
        - A full list after an Undo: "Next Up is full. Not added back." and "Favorites is full. Not added back.",
          the first sentence bold; after another effect, the first sentence alone
        - A full list after a press keeps the words 1.1 read, each sentence with its period: "Favorites is full.
          Remove a film to make room."; "Added to watchlist. Next Up is full." with Undo; and "Next Up is full. Move a
          film out to make room." with no button
        - `list-order.spec.ts`'s closing case gains its Undo: the film goes back with "Added to Next Up."
        - An Undo that changes no list shows a notice only where a full list kept the film out
        - Expect tests to FAIL initially

    - [ ] **1.3.b Write the words in `reversalFeedback`, `undoFeedback` and `fullListNotices` - tests should now
      PASS**
        - `restoredLabels` and `fullListMessage` take R2's words; `discard` and each notice's button stay as they are
        - `fullListNotices` holds the two titles of a press that a full list left without effect, "Next Up is full"
          and "Favorites is full": each takes its period there. "Added to watchlist." has its from 1.2

- [ ] **1.4 A failure says what failed, then what to do — R2**

    **Goal:** Every failed save, entry or request reads as one bold sentence and one of advice, with no "Try again."
    beside a "Try again" button.

    - [ ] **1.4.a Change the tests**
        - `useUserMovieState.feedback.test.tsx`, `useUserMovieState.undo.test.tsx`, `useUserMovieState.test.tsx` and
          `useUserMovieState.ownership.test.tsx`: "Couldn't update your watchlist." or "Couldn't save your changes.",
          then "Try again."; a failed Undo's notice has the "Try again" button and no second sentence; "Couldn't
          change Watched.", then the server's sentence
        - A refused Watched is answered with the server's own three sentences in R2's words, after a press and
          after an Undo. The made-up ones go from `useUserMovieState.feedback.test.tsx`,
          `useUserMovieState.undo.test.tsx` and `EntryDialogHost.feedback.test.tsx`
        - The backend's `test_save_service.py` and `test_user_movie_data_api.py`
          (`backend/apps/user_movie_data/tests/integration/`) pin today's three sentences: each takes R2's
        - `useMovieEntries.test.tsx` and `EntryDialogHost.feedback.test.tsx`: an entry that can't be saved or deleted
          says "Couldn't save your changes. Try again."
        - An entry the server refuses says "Couldn't save your changes.", then its reason: "Add a date or a review.",
          "A rewatch needs a date." or "The date can't be in the future." The backend's `test_entries_api.py` and
          `test_entry_service.py` pin today's three, and the made-up reasons in `useMovieEntries.test.tsx` and
          `FilmPageWriteRefresh.test.tsx` become the server's own
        - "This review was changed elsewhere." and its two lines of advice keep their words
        - `apiClient.test.ts`: a server failure says "Something went wrong. Try again later." `Watchlist.test.tsx`
          shows that notice, and `useListMove.test.tsx` checks it doesn't show beside a failed move's: both look for
          the new words
        - `EntryForm.test.tsx`: "Couldn't confirm the save." with today's two lines of advice; `retried-log.spec.ts`
          matches that title to its end
        - A failed move keeps today's line (`useListMove`)
        - Expect tests to FAIL initially

    - [ ] **1.4.b Write the words - tests should now PASS**
        - `useUserMovieState.ts` (`onError`), `useMovieEntries.ts`, `apiClient.ts` and `EntryForm.tsx`
        - `movie_state_rules.py` (`backend/apps/user_movie_data/services/`) and `user_movie_entry_service.py`
          beside it each take R2's three sentences. They are the backend files this work edits, so this task's checks
          take in the backend's for that app. "Provide at least one entry field" stays: the form never sends an empty
          edit
        - A full list isn't a failure to word here: 1.3 has it
        - The search for the old words finds the rest (Running the checks)
        - The sign-in pages' notices keep their words until 3.10

- [ ] **1.5 The log dialog's notices use the same words — R2**

    **Goal:** A log, a saved review and an edited entry each read "Logged.", "Review saved.", "Entry updated." or
    "Saved.", followed by the save's own words for what else changed.

    - Change `EntryDialogHost.feedback.test.tsx` and `EntryDialogHost.test.tsx` first, and see them fail
    - `entryDialogFeedback.ts` takes the four presses with their periods; what else changed comes from `saveFeedback`
    - `tracking-journey.spec.ts` takes the new words where it pins a log's notice

- [ ] **1.6 A notice stays 8 seconds with a button or an error, and 4 without — R4**

    **Goal:** How long a notice stays follows its button, not how many things changed.

    - [ ] **1.6.a Change the tests**
        - `useUserMovieState.feedback.test.tsx` and `useUserMovieState.press.test.tsx`: a notice with "Undo" or "Don't
          restore" stays 8 seconds and one without a button 4, however many things changed, where more than one change
          gives 8 today
        - `useUserMovieState.undo.test.tsx`: a film's failed Undo still stays until it is closed, with "Try again"; a
          refused Watched is an error like any other, and stays 8
        - `EntryDialogHost.feedback.test.tsx`: the log dialog's notices follow the same rule, and a log that can't be
          deleted (`useMovieEntries`) stays 8, as does a review changed elsewhere (`EntryForm`)
        - Expect tests to FAIL initially

    - [ ] **1.6.b Set the times where the notices are raised - tests should now PASS**
        - `durationFor` goes from `saveFeedback.ts`; `useUserMovieState.ts` and `entryDialogFeedback.ts` give 8 seconds
          to a notice with a button and leave the rest to the notices' own times, 4 seconds and 8 for an error
        - `toaster.tsx` isn't edited before the bottom bar has merged (§ 6)
        - What pauses a notice's time stays as it is: the pointer or focus in the notices, and a hidden page

- [ ] **1.7 Check a press shows its short notice — R1, R2** (`tracking-journey.spec.ts`, `list-order.spec.ts`,
  `rating-selection.spec.ts`)

    **Goal:** The phase's exit criterion is shown in a browser, on the code as it stands.

    - No case marks a film Watched from Next Up and undoes it today: `list-order.spec.ts` gains the exit criterion's
      case, written in 1.2 and 1.3 and seen to fail there
    - Record what ran and the result

### **Phase 2:** Text sizes hold where nothing waits

_Mode:_ `replication` — closes on every fix that waits for nothing holding where it broke.

**Note:** Waits for nothing, but for 2.3, which builds on the touch menu 1.1 reads. 2.1 is the pilot: the first browser
spec at a text size, with the first row it proves.
Each later row's case is written first, fails at the size and width R18 names, and passes with its fix.

- [ ] **2.1 Browser specs set the browser's own text size, and Arrange's rows hold at it — R18, R44**

    **Goal:** A spec can run at any text size from 12px to 24px with the breakpoints moving as they do for a visitor,
    and a title in Arrange keeps its room at the largest.

    - [ ] **2.1.a Add the text-size helper in `frontend/e2e/text-size.ts`, and a first spec `text-size.spec.ts`**
        - The readings behind the PRD set Chromium's `--blink-settings=defaultFontSize={size}` at launch.
          `launchOptions` is set per worker, so the helper gives one `test` per size, each extending `fixtures.ts`'s
          `test` with that size's argument. One file can hold several; none is set inside a `describe`
        - The flag is Chromium's: a sized `test` skips in WebKit and Firefox. A spec that sets launch options of its
          own, as `card-touch.spec.ts` does, takes no sized case
        - The spec proves the helper before any row uses it: at 24px the root's text is 24px, and a window 1536px wide
          is wide (`lg`) while one 1535px wide is narrow; at 12px, `lg` starts at 768px
        - Its pages come through `fixtures.ts`'s `test`, so the checks for a broken content security policy and a
          film missing from the catalogue still run on them
        - A spec runs R44's sizes. Another size is added for one run by a setting the helper reads, whose name doesn't
          start with `E2E_`, since `stack-check` drops those; the spec shows one run with 12px added
        - It runs under `node scripts/stack-check.mjs e2e`, in Chromium only, and is local-only (`target.ts`). The
          config has no projects and gains none: `--browser=` doesn't work beside them

    - [ ] **2.1.b Write the case for Arrange's rows**
        - At 20px text and 320px wide, and at 24px text at 320px and 390px: each title keeps its two lines and never
          lies over the next row, every row is the same height, and a drag still lands a film one place on
        - Expect the case to FAIL initially

    - [ ] **2.1.c Give the title a line above the controls where a row is too narrow for both - case should now PASS**
        - `ArrangeFilm` and `arrangeListStyles` in `ArrangeMovieListDialog.tsx`; every row changes together, since
          `useDragOrder` takes one stride from the first two rows' tops
        - `useDragOrder.test.tsx` and `WatchlistArrange.test.tsx` stay green

- [ ] **2.2 The Library's heading, filters, sort menu and "Add a film" hold — R18**

    **Goal:** At every text size the Library's filters and its sort menu stay inside the window, and the menu's
    choice can be read whole.

    - [ ] **2.2.a Write the cases in `text-size.spec.ts`**
        - The Watched heading at 20px and 24px on a phone: the filters wrap, and the sort menu has a line of its own at
          every text size
        - The sort menu's text at 12px, 14px and 24px, and with WCAG's text spacing at 16px: "Date added: newest" shows
          whole
        - "Add a film" beside Favorites' heading at 24px and 320px ends inside the window
        - Expect the cases to FAIL initially

    - [ ] **2.2.b Fix the heading and the menu - cases should now PASS**
        - `LibraryGrid.tsx`: the heading's row wraps, and below `md` the sort menu takes its own line
        - `LibrarySortSelect.tsx`: the trigger is as wide as its text needs, in place of `w="52"` with `truncate`
        - `OrderedMovieRow.tsx`'s heading row already wraps, but its action is one piece: `OrderedListPicker.tsx` draws
          the add button and Arrange together, and the two wrap inside it
        - `LibraryGrid.test.tsx`, `LibrarySortSelect.test.tsx` and `library.spec.ts` stay green

- [ ] **2.3 A card's touch menu wraps to two rows — R18**

    **Goal:** "Log" is never cut off in a card's touch menu.

    - Write the case first in `text-size.spec.ts`, at 20px and 24px text and 320px wide: the four items are whole
      and inside the menu, in two rows, with "Add to Next Up"'s item whole under them; at 16px the four stay in one.
      Expect it to FAIL initially
    - `MovieCardActions.tsx`: the row of Watched, Like, Watchlist and Log wraps where the four don't fit
    - `card-touch.spec.ts` stays green
    - ADR-061's one row of marks is superseded in part by ADR-071 (5.7)

- [ ] **2.4 Home's large card grows with the text — R18**

    **Goal:** A title on Home's large card is never clipped at its first line or run into itself, at any text size.

    - [ ] **2.4.a Write the cases**
        - `home-watchlist-panel.spec.ts`, at 12, 16, 20 and 24px text: a title of three lines at 16px shows whole,
          with its lines apart; the card is 260px tall, or 320px from `lg`, up to 16px text, and taller above it
        - The spec's case "keeps whole title lines at the foot of their box" requires a long title's first line
          hidden today. It changes: a title past its limit shows its first lines whole and is cut at its end, with its
          name and its whole lines checked as now
        - Expect the cases to FAIL initially

    - [ ] **2.4.b Size the card and its title by the text - cases should now PASS**
        - `LargeFilmCard.tsx`: the height is the larger of today's 260px or 320px and 16.25rem or 20rem; the title's
          line spacing follows its text size in place of 28px and 38px; the limit cuts the last line, where
          `justify="flex-end"` with `overflow="clip"` cuts the first today
        - ADR-062's fixed height is superseded in part by ADR-072 (8.4)

- [ ] **2.5 History's rows hold, and a change's title stays beside its picture — R18, R19, R33**

    **Goal:** In History nothing runs off a phone's edge at large text, and a film's title in a change reads under
    what was done to it, beside its picture.

    - [ ] **2.5.a Write the cases in `text-size.spec.ts` and `library.spec.ts`**
        - An entry at 20px and 320px: the day takes a line of its own over the film where the two don't fit side by
          side, and a title of one long word breaks inside the row
        - A group's strip of eight posters at 20px and 320px, and at 24px and 390px, wraps inside the row
        - A change with a long title, at 390px and 1280px: the title stays beside its picture, under its label
        - At 12px text a film's link in an entry and in a change is at least 24px tall
        - Expect the cases to FAIL initially

    - [ ] **2.5.b Fix the rows - cases should now PASS**
        - `HistoryEntryRow.tsx`, and `HistoryChangesRow.tsx` with its `HistoryChangeRow`, whose wrapping row lets a
          long title drop under the picture today
        - `LibraryHistory.test.tsx` and `LibraryHistoryChanges.test.tsx` stay green

- [ ] **2.6 Text set in pixels follows the setting — R17**

    **Goal:** No text on the site ignores the visitor's text size, but the lines under a poster.

    - [ ] **2.6.a Write the cases**
        - `text-size.spec.ts`: the sign-in forms' labels, fields, buttons and links, the password reset card, the
          score chip on a film's page, a place number on a poster, the Library's sort menu and the credit on Home's
          top film are each larger at 24px text than at 16px, and at 16px are the size they are today
        - `field-text.spec.ts`: with touch at 12px text, a field's own text is still 16px, and at 24px text it is 24px
        - `text-size.spec.ts`, one case for each page that uses `FormField` (a search for the name finds them: Sign
          in, Register and "Forgot password?" today; the password dialog's is 3.2's): with every field showing the
          longest message its validation has, at 24px text and 320px wide, no error lies over a label, a field or
          the link beside it ("Forgot password?" on Sign in)
        - At 16px text and 390px, a one-line error showing leaves the fields below it where they were
        - Expect the cases to FAIL initially

    - [ ] **2.6.b Give each a size that follows the setting - cases should now PASS**
        - `FormField.tsx`, `Login.tsx`, `Register.tsx`, `ForgotPassword.tsx`, `MovieUserScore.tsx`,
          `OrderedMovieRow.tsx` and `HeroCredit.tsx`
        - `FormField.tsx` gives each group a least height of 80px, which grows with the label, the field and a link
          under it, and draws the error out of the flow, 4px under the field, on the line where that link also
          starts. Nothing grows for the error, and the 80px doesn't follow the text size, so once the error's text
          does it has less room than it needs. The room for one line of error follows the text size, so a one-line
          error still moves nothing; an error that wraps, or that doesn't fit beside the link, takes the room it
          needs and moves what follows down
        - The sort menu's 14px comes from `browse/selectStyles.ts`, which Explore's filters share and keep: the
          Library's menu takes a size of its own
        - Where the pointer can't hover, a field's text is the larger of its size and 16px. That rule is
          `theme/touch-field-text.ts`'s, which gives 1rem today and so 12px at 12px text
        - The year, stars and score under a card (`MovieCard.tsx`) keep their pixels (ADR-061)

- [ ] **2.7 Links and buttons that wait for nothing are 24px tall at small text — R19**

    **Goal:** At 12px and 14px text every link and button outside running text that this phase can reach is at least
    24px tall.

    - Write the case first in `text-size.spec.ts`, at 12px and 14px text: the title of Home's top film
      (`HeroCredit.tsx`), "Forgot password?" (`Login.tsx`), the catalog's tabs (`CatalogWindowTabs.tsx`), a film's link
      in Recently watched (`RecentlyWatched.tsx`), a place number on a poster (`OrderedMovieRow.tsx`), "Explore films"
      on an empty list (`FilmPageContent.tsx`) and signed-out Home's "Sign in" (`HomeHero.tsx`). Expect it to FAIL
      initially
    - Give each a least height of 24px without changing how it looks at 16px
    - The wide bar's links, "See all", a notice's close button, the footer's links and the site's name wait for their
      merges (4.5, 6.3, 7.7)

### **Phase 3:** Dialogs, loading and the flaws that wait for nothing

_Exit criterion:_ each row of R18's table that waits for nothing holds in its browser spec at a size and width where
it broke, and on a 320×640 phone the log dialog keeps 16px from every edge of the window.

**Note:** Waits for nothing, but for 3.6, as 2.3 does, and for 3.12, which checks both.

- [ ] **3.1 A small control can take a larger press than it looks, in Arrange and under "Forgot password?" — R21,
  R22**

    **Goal:** One shared style lets a control keep its look and take a finger's press over a larger area, proven on
    the two places that need it first.

    - [ ] **3.1.a Write the cases in a new `press-areas.spec.ts`**
        - With touch at 390px and 320px, at 12px and 16px text
        - Arrange's remove button and drag handle each take a press over 40px across and 48px down, their centers at
          least 40px apart; a press between them reaches the nearer one
        - "Forgot password?" takes a press up to 24px below its center, and a press on the field above it still
          reaches the field
        - Expect the cases to FAIL initially

    - [ ] **3.1.b Add the style beside `touchTarget` in `frontend/src/theme/touch-target.ts` - cases should now PASS**
        - An invisible layer on the control, 48px each way where touch sizes apply (below `lg`, and at any width where
          the pointer can't hover), whose reach on each side a control can cut back, so it stops halfway to a nearer
          neighbor
        - `ArrangeMovieListDialog.tsx` (`ArrangeRemoval` and the handle) and `Login.tsx` use it with R22's sizes
        - `touchTarget` itself stays 3rem until 8.1
        - Arrange's row is wider for it, so 2.1's case for its rows stays green

- [ ] **3.2 A phone's dialogs have room around them — R18, R23, R24**

    **Goal:** On a phone the log dialog and the four small dialogs sit 16px clear of every edge, as tall as what they
    hold, and their top edge stays put while they are open.

    - [ ] **3.2.a Write the cases in a new `phone-dialogs.spec.ts`**
        - The log dialog, "Discard your review?" and "Still saving your review", which share one dialog
          (`EntryDialogHost`), "Delete this entry?", the email dialog waiting, verifying, done and failed, and the
          password dialog with its form, sending, done and failed, at 16px and 24px text in windows of 320×640 and
          390×844
        - The password dialog's form once more with each field showing the longest message its validation has, as
          2.6.a asks of the pages; it has four today, two to a field. Neither lies over the label or field under it,
          and the top edge stays put as they appear
        - The states are the two dialogs' own (`VerificationState`, `ResetState`). One added to either gets a case
          here
        - The log dialog's cases measure the dialog's own box. "Change" running past it at 24px text is 3.3's
        - Each keeps 16px from the window's sides, top and foot with 16px inside its own sides; one that fits is no
          taller than what it holds, with the height left over split two parts above to three below
        - One too tall stops 16px from the top and foot, its form scrolls under its heading, and every control in it
          can be reached by scrolling
        - Turning "Watched on" off, and sending a password, leave the top edge where it was; a dialog that grows moves
          up only to keep clear of the window's foot
        - The buttons of "Discard your review?", "Still saving your review" and "Delete this entry?" wrap inside the
          dialog at 24px and 320px
        - The page behind every dialog is blurred by 4px, Arrange's included; behind a phone's film pop-up it isn't
        - At 820px and 16px text each dialog has today's size and place. At 24px text `md` starts at 1152px, so 820px
          takes the phone's layout
        - Expect the cases to FAIL initially

    - [ ] **3.2.b Give the five dialogs one phone layout - cases should now PASS**
        - One shared set of props or one recipe variant, used by `EntryDialogHost.tsx` (the log dialog and "Discard
          your review?"), `DeleteEntryConfirmation.tsx`, `EmailVerificationDialog.tsx` and `PasswordResetDialog.tsx`
        - The log dialog is `size={{ mdDown: "full" }}` today, and the email and password dialogs sit at the top with
          `pt={24}`; below `md` all five take the new place
        - The top edge is read as the dialog opens and held, moving up only for the window's foot
        - The password form's errors have the room 2.6 gave `FormField.tsx`; here the dialog's top edge holds as
          they come and go
        - The 4px blur, set on the email and password dialogs' own backdrops today, becomes the dialog backdrop's in
          `frontend/src/theme/recipes/dialog.ts` (`overlay-backdrop.test.tsx`). Arrange is a drawer on a phone and
          takes the blur itself; the film pop-up's drawer doesn't
        - Arrange still fills a phone (ADR-056)

    - [ ] **3.2.c Checks:** `tracking-journey.spec.ts`, `retried-log.spec.ts`, `sign-in.spec.ts` and `sign-up.spec.ts`
      pass, with their scans

- [ ] **3.3 The log dialog's form holds at every text size, with stars a finger can press — R18, R22, R34**

    **Goal:** In the log dialog each star takes a 48px press, nothing is cut off at 24px text on a 320px phone, and a
    review can be read as it is written.

    - [ ] **3.3.a Write the cases**
        - `press-areas.spec.ts`, with touch at 320px, at 12px and 16px text: the stars are drawn at 40px on a line of
          their own, each takes a press over 48px, both halves of each set their value, and the five take 240px of
          the 256px that 3.2's room leaves the form; the checkboxes and the switch take a press 36px down over their
          whole width, their centers at least 36px apart
        - `text-size.spec.ts`, at 20px and 24px text at 320px, and 24px at 390px: Rewatch drops under the date, Clear
          stands over the stars on "Rating"'s line, and "Change" drops under the film's title, each inside the dialog
        - `phone-dialogs.spec.ts`: the review's box is four lines tall, grows with what is typed to ten lines, then
          scrolls
        - At 16px and 390px the first star starts level with the labels, and Rewatch is centered on the date's field
        - Expect the cases to FAIL initially

    - [ ] **3.3.b Lay the form out - cases should now PASS**
        - `EntryFormFields.tsx`: "Rating" and Clear share one line and the stars take the next; Rewatch sits beside the
          date's field and wraps under it; the checkboxes and the switch use 3.1's style
        - `EntryForm.tsx`: the film's row wraps "Change" under the title
        - The stars' drawn size and press are the log dialog's own; the film panel's and the pop-up's wait for 5.4 and
          5.5

- [ ] **3.4 The Watchlist and the Library show loading cards from the first moment — R25**

    **Goal:** Neither page is blank while its ranked list is first read, and the ranked row still never waits for the
    grid.

    - [ ] **3.4.a Write tests in `LibraryGrid.test.tsx`, `Watchlist.test.tsx` and `LibraryFilms.test.tsx`**
        - With the ranked list's first read held, the page shows the loading cards in a status named "Loading films"
        - With the grid's read held in its place, the ranked row shows above the loading cards
        - The grid's films still wait for the ranked list
        - Expect tests to FAIL initially

    - [ ] **3.4.b Show the loading cards while `waitForFirstLoad` holds - tests should now PASS**
        - `LibraryGrid.tsx` returns an empty box while it waits today; it returns the same `GridSkeletonLoader` in its
          status that the grid's own read shows

    - [ ] **3.4.c Measure the ranked row's first draw again**
        - As R25 gives it: from Next Up's answer until a row of 100 films, its films in view whole, and the grid of 20
          under it are drawn, the grid's films read before Next Up answers; a production build in Chromium with the
          processor slowed four times, on desktop-wsl with nothing else running; the median of five runs, each in a
          fresh browser context. The script supplies the 100 films: a list already over the new limit keeps them
        - The method and the last count, 997ms, are in criterion 15 and Task 4.10 - `tasks-watchlist-queue.md`
        - The script is written again. It stays out of the repository (R44). Its place goes in the session notes'
          pointer fields at this task's stop, and each handoff carries it on, since 8.7 runs it again
        - Record the median here. Over 1,100ms stops the task: the cause is found before anything else is built on it

- [ ] **3.5 The Library's Liked and Rated take the filter's two colors — R14**

    **Goal:** A filter that is on is gold with a gold edge, one that is off is quiet, and turning one on or off moves
    nothing.

    - [ ] **3.5.a Write tests**
        - A new `frontend/src/theme/recipes/__tests__/button-selected.test.tsx`, comparing computed colors with the
          tokens' as `button-expanded.test.tsx` does: a subtle button that is on has `imdb-gold/28` behind text in the
          text color, and a 1px `imdb-gold` edge; one that is off has `foreground/6`; a subtle button given no
          `selected` keeps today's look
        - `library.spec.ts`: Liked and Rated are the same size on and off, and turning one on moves nothing beside it.
          Under a real pointer, one that is off deepens to `foreground/12` and one that is on doesn't change, while
          "Clear filters" keeps the hover it has today
        - Expect tests to FAIL initially

    - [ ] **3.5.b Change the shared selected style in `frontend/src/theme/recipes/button.ts` - tests should now PASS**
        - The recipe defaults `selected` to `false`, so a button that can't be selected looks like one that is off.
          The default goes, and the two fills apply only to a button given `selected`
        - Under the pointer, off deepens to `foreground/12` and on doesn't change
        - `button-subtle-selected` and `on-button-subtle-selected` are read by no component after this. They stay
          defined until 7.8, which takes them out with their contrast pairs; no token is new
        - `FilmPanel.tsx` passes `selected` to its three marks, so their tiles take these colors until 5.1 gives them
          circles. Nothing merges in between
        - The theme page follows: its examples (`ButtonPatternsSection.tsx`), and its palette buttons
          (`ThemeDebug.tsx`), which read the two tokens directly today and take `selected` instead. The contrast pairs
          wait for 7.8

- [ ] **3.6 A card's touch menu lines up with its own poster — R32**

    **Goal:** A touch menu opens from its own film's edge, not from wherever it fits.

    - Write the case first in `card-touch.spec.ts`, at 390px and 320px: the menu's left edge is the poster's left
      edge on a card with room to the right, and its right edge is the poster's right edge on the last column. A
      phone's grid has two columns and so no middle card: in a row of posters on Home, scrolled until a long-titled
      film's menu fits from neither edge, which the case checks before the press, the menu moves only as far as
      staying in the window takes. Expect it to FAIL initially
    - `MovieCardActions.tsx`'s touch menu takes its place from its own button today, with no positioning set: it
      takes the poster's left edge, with the poster's right edge as its fallback
    - `card-menu-scroll.spec.ts` stays green

- [ ] **3.7 The sign-in forms carry their headings and name their fields — R35, R41**

    **Goal:** A password manager fills Sign in, Register, "Forgot password?" and the password dialog, and each card
    says what it is.

    - [ ] **3.7.a Change the tests in `Login.test.tsx`, `Register.test.tsx`, `ForgotPassword.test.tsx` and
      `FormField.test.tsx`**
        - "Sign in" and "Create an account" are each the page's one `h1`, inside the card
        - Each field's `autocomplete`: `username` and `current-password` on Sign in; `email`, `username` and
          `new-password` on Register; `email` on "Forgot password?"; `new-password` on both of the password dialog's
        - A username or email field has `autocapitalize="none"`, `autocorrect="off"` and no spelling check
        - Expect tests to FAIL initially

    - [ ] **3.7.b Move the headings and name the fields - tests should now PASS**
        - `Login.tsx` and `Register.tsx` draw their hidden headings in the card, in the style of `ForgotPassword.tsx`'s
        - `FormField.tsx` already forwards `autoComplete`; it also forwards the two keyboard hints
        - `PasswordResetDialog.tsx`'s two fields
        - `sign-in.spec.ts` and `sign-up.spec.ts` pass, with their scans

- [ ] **3.8 Recently watched and Most anticipated take two columns — R36, R37**

    **Goal:** From `md` up Home's two lists use the width they have.

    - `RecentlyWatched.test.tsx` and `ReleaseCalendar.test.tsx` first: the lists keep their order, read across.
      jsdom applies media queries at 1024×768, so the columns themselves are checked by a case in
      `home-watchlist.spec.ts`, at 820px and 1280px. Expect the cases to FAIL initially
    - `RecentlyWatched.tsx`: two columns from `md` up, newest first
    - `ReleaseCalendar.tsx`: two columns of weeks from `md` to `lg`, where it has one today

- [ ] **3.9 Explore and Search say what failed, and the 404 breaks evenly — R40, R42**

    **Goal:** A grid that fails says so in the notices' voice, and no word of the 404 message stands alone.

    - Change the tests that pin `GridErrorState`'s words first (`Browse.test.tsx`, `VirtualizedMovieGrid.test.tsx`,
      `SequentialMovieGrid.test.tsx` and any other a search for its words finds); expect them to FAIL
    - `GridErrorState.tsx`: "Couldn't load these films." in place of the error's own text, and "Try again" for "Retry"
    - `NotFound.tsx`: the message's lines are balanced; before and after pictures at 390px and 1280px go with the
      task's report
    - `refused-page-paging.spec.ts` takes the new words where it presses the button

- [ ] **3.10 The pages, dialogs and notices use one set of words — R43**

    **Goal:** Nothing outside the legal pages says "login", "register" or "movie", and every label is in sentence
    case.

    - [ ] **3.10.a Change the tests and the browser helpers that pin the old words**
        - `Login.test.tsx`, `Register.test.tsx`, `ForgotPassword.test.tsx`, the `LoginEmailLink*` tests, the `useAuth`
          tests, `routeConfigResolver.search.test.ts`, and every spec and helper under `frontend/e2e` that finds a
          control or a notice by the old words
        - `frontend/tests/helpers/app-test.tsx`, whose `signInField` names Sign in's first field for every test that
          finds it: it takes "Username or email address"
        - The search for the old words finds the rest (Running the checks): "Search Results for" is also in
          `App.search.fixtures.ts`, `SignInLayout.test.tsx` and `Browse.test.tsx`, and "No movies found" in four grid
          and Explore tests
        - Expect tests to FAIL initially

    - [ ] **3.10.b Change the words - tests should now PASS**
        - "Sign in", "sign out" and "Create account": `Login.tsx` (its buttons and its five notices), `Register.tsx`,
          `ForgotPassword.tsx`, `EmailVerificationDialog.tsx`, `PasswordResetDialog.tsx` and `useAuth.ts`
        - Each is a like-for-like swap that keeps the rest of its sentence: "You can now sign in.", "You are now signed
          in.", "Session expired. Please sign in again.", "You've been signed out.", "Back to sign in", "Sign-in
          failed", and "Creating account..." while Register waits
        - "Logging in" goes the same way, though a search for "log in" misses it: "Signing in..." on the button,
          "Signing in with Google..." and "before signing in" (`Login.tsx`, `Register.tsx`, `BaseLayout.tsx`).
          `pages/user/TestLogin.tsx` is a page for development and keeps its words
        - Sentence case: "Email address", "Username or email address", "Remember me", "New password", "Set new
          password", "Reset password", "Page not found" (`NotFound.tsx`), "Access denied" (`Forbidden.tsx`), "Go
          back", "Search results for" (`routeConfigResolver.ts`)
        - Those are where to start. Read every label, heading, button, placeholder and accessible name in
          `frontend/src`, outside tests, `pages/legal` and `pages/dev`, for a capital after its first word:
          `Forbidden.tsx`'s and `Register.tsx`'s "Sign In", `Register.tsx`'s "CineXplorer Username",
          `EmailVerificationDialog.tsx`'s "Verify Your Email", "Verification Failed" and "Complete Verification", and
          `PasswordResetDialog.tsx`'s "Reset Failed" and "Confirm Password" are among them. The names of pages and
          lists keep their capitals, and so do Explore's filters
        - "Film": `GridEmptyState.tsx` says "No films match your filters." over "Try fewer or different filters.", and
          the loading card's placeholder title (`gridConstants.ts`) follows
        - Search every string in `frontend/src` outside tests, `pages/legal` and `pages/dev` for the old words before
          calling it done; Explore's filters, TMDB's "TV Movie", addresses and "Logged" stay
        - The film's and a person's page wait for 7.4

- [ ] **3.11 Register's alert sits in its card, and Sign in's keeps its text in its column — R18**

    **Goal:** After a refused sign-up, the alert shows whole above the form at every width, and covers no field.
    Sign in's alert with "Resend verification" keeps its message clear of the close button and its button in the
    window.

    - `Register.test.tsx` first: the alert is inside the card, before the form. Then `text-size.spec.ts`, at 16px
      and 24px text at 320px and 390px, with the sign-up's request answered in turn by two of the server's
      refusals in its own words, a taken username's and a taken email address's (`page.route`, as `sign-in.spec.ts`
      answers a sign-in's): the alert and its close button are inside the window, the alert lies over no label, field or
      button, and no letter of its message lies under the close button. Expect both to FAIL initially. The
      letters' check is seen to fail once more with the alert in its card, at 24px text and 320px, before
      `FloatingAlert.tsx`'s change
    - `Register.tsx` draws the alert as the card's first child, as `Login.tsx` and `ForgotPassword.tsx` do
      (`AuthFormCard`'s pattern), and the form moves down for it
    - `FloatingAlert.tsx` breaks a word too long for its message's line. In the card at 24px text and 320px,
      letters of each of those refusals otherwise run under the close button
    - `text-size.spec.ts` again, with a sign-in answered as `sign-in.spec.ts` answers one with an address not yet
      verified, at 20px text at 375px and at 24px at 390px and 320px: no letter of the message lies under the close
      button, the message is inside the alert, "Resend verification" is inside the window with its words inside
      it, and at the first two it is inside the alert. Expect it to FAIL initially
    - `FloatingAlert.tsx`: the column that holds the message and the action keeps to its width, where today the
      one-line button widens it; the action button's words wrap, and the button grows taller for them. The button
      still passes the alert's edge where R18's row says, which is left
    - `FloatingAlertContainer` has no other user: it goes from `FloatingAlert.tsx`, with its part of that file's
      comment, and from `common/index.ts`. `strategy-component-styling.md` still describes it until 8.5
    - `sign-up.spec.ts` passes, with its scan

- [ ] **3.12 Check the fixes of Phases 2 and 3 hold — R18, R23** (`text-size.spec.ts`, `press-areas.spec.ts`,
  `phone-dialogs.spec.ts`, `card-touch.spec.ts`, `library.spec.ts`, `home-watchlist.spec.ts`,
  `home-watchlist-panel.spec.ts`)

    **Goal:** The segment's exit criterion is shown in a browser, on the code as it stands.

    - `phone-dialogs.spec.ts` also runs once at 12px and 20px text, for criterion 8; 8.7 repeats it on the final code
    - Record what ran and the result

### **Phase 4:** A notice fits its window and can be reached by keyboard

_Mode:_ `slice` — closes on an Undo reached and pressed by keyboard with its dialog still open.

_Exit criterion:_ in Arrange at 390px, in Chromium, WebKit and Firefox, two films are removed by Enter, Tab reaches the
second one's Undo with the dialog open, and pressing it returns focus to the control it came from.

**Note:** Waits for the bottom bar on `main`, and for Phases 1 to 3. 4.2 and 4.3 come first because § 6 of the PRD
says what gives way if they can't hold in a browser: D10 reopens for that browser, and nothing here works around it.

- [ ] **4.1 Read what the bottom bar leaves — R47**

    **Goal:** Phases 4 to 6 build on the bar as it merged, not as it stood when these tasks were written.

    - [ ] **4.1.a Bring `main` in, with the bar on it**
        - On the Owner's word, as any merge. The bar edits most of the browser specs these tasks edit, and
          `phone-width.spec.ts` on the lines 3.10 changed: expect to settle that file by hand
        - The bar's own specs pin words Phases 1 to 3 changed, in files this branch never touched, so Git merges them
          without a conflict: "Login" and "Username or Email Address" (`login.ts`'s `submitSignIn`,
          `phone-top-bar.spec.ts`, `phone-bottom-bar.spec.ts`), "Server error" and "Complete Verification"
          (`phone-notices.spec.ts`) and "Search Results" (`phone-top-bar.spec.ts`). Make the search for the old words
          again over the merged code, for every word changed so far (Running the checks)
        - The frontend's tests pass, and so do the bar's specs (`phone-top-bar.spec.ts`, `phone-bottom-bar.spec.ts`,
          `phone-notices.spec.ts`, `phone-fold.spec.ts`, `phone-fold-holds.spec.ts` and `phone-width.spec.ts`) and the
          specs 1.7 and 3.12 name, before anything is built on the merged code

    - [ ] **4.1.b Read the bar's contract against § 6, and these tasks against the bar**
        - With `text-size.ts`, at 20px and 24px text and 320px and 390px wide: "Sign in" and the account button fit in
          the narrow top row, and nothing widens the page
        - Notices rest 12px above the bar, or above back to top (`toaster.tsx`, `noticePlacement.ts`); back to top is
          3rem square below `lg`, 48px at 16px text, and 24px from the right; `shellMotion` is 240ms
        - Read 4.2 to 6.8 again against the merged files, and bring any task the merge has made wrong to the Owner
          before building on it

- [ ] **4.2 An open dialog lets the keyboard into the notices — R7, R9**

    **Goal:** In Arrange and in a phone's film pop-up, Tab reaches a notice's button and comes back, with the dialog
    still open and focus never lost.

    - [ ] **4.2.a Write the cases in a new `notice-keyboard.spec.ts`**
        - Arrange at 390px and 1280px, and the film pop-up at 390px: Tab from the dialog's last control goes to the
          notices showing at the window's foot, and from the last of them to the dialog's first control; Shift+Tab
          goes the same way back
        - Escape in a notice returns focus to the control it came from, and the dialog stays open
        - Pressing Undo, and closing the notice, each return focus to that control, whether or not other notices
          show; another notice's leaving doesn't move focus. A notice's time doesn't run while focus is in the
          notices, so no case waits for one to end; 4.6 adds a focused notice that leaves to make room
        - If that control's film leaves the list while a notice has focus, the next film's control takes over
        - If the dialog closes while a notice has focus, focus goes where closing it puts focus; a film pop-up closed
          by widening the window hands it to the film panel's controls
        - By mouse and by touch nothing changes; a tablet's film pop-up and the log dialog behave as they do today
        - Expect the cases to FAIL initially

    - [ ] **4.2.b Open the two dialogs' focus to the notices, and take over the library's focus moves - cases should
      now PASS**
        - One shared hook, used by `ArrangeMovieListDialog.tsx` and the sheet in `FilmControlsPopup.tsx`.
          `@zag-js/dialog`'s `trapFocus` has no way to let an outside element in, and `persistentElements` keeps a
          press or focus outside from closing the dialog without letting Tab reach it. The PRD's trial turned the
          dialog's own trap off and held one trap, `@zag-js/focus-trap`'s, over the dialog's content and the notices'
          group, with the Tab order between them its own
        - The notices' group is the one at the window's foot (`Toaster`). The one at the top of the page
          (`PriorityToaster`) stays outside the trap (R7)
        - `@zag-js/focus-trap` is declared in `frontend/package.json` at the version Chakra resolves (§ 6). Nothing
          new is installed
        - `@zag-js/toast` sends focus to another notice as one is dismissed, and to the last control used as focus
          leaves the notices (`toast-group.machine`); R9's rules replace both while a dialog is open
        - The hook keeps the control a notice's focus came from, and the two owners of focus read it, since neither
          holds as it is. `useMovieListVisibility` forgets its focused row when focus leaves for a portal, and picks
          a next film only when focus is on the page's body or the removed control: while a notice holds focus it
          keeps the row, and when that row's film leaves it names the next film's control to the hook without moving
          focus. The bar's `FilmPanel` hands focus to the panel's controls on a change of form only from its trigger,
          its content or the panel: focus in a notice that came from the pop-up counts as the pop-up's
        - `LibraryFavorites.test.tsx`, `WatchlistArrange.test.tsx` and `rating-selection.spec.ts` stay green

- [ ] **4.3 After a removal in Arrange, Undo is one Tab away — R8**

    **Goal:** A keyboard user can remove several films in a row and still reach the last removal's Undo in one Tab.

    - [ ] **4.3.a Write the cases in `notice-keyboard.spec.ts`**
        - Enter on a film's remove button, then Enter again once its row has gone, removes two films, with focus on
          the next film's remove button each time
        - Tab from there goes to the second removal's Undo while its notice shows and has a button; Tab from the
          button goes on to the control that follows the film's, and Shift+Tab goes back to the film's
        - Once focus has moved to another control, the notice is reached as 4.2 has it
        - Removing the list's bottom film puts focus on the film above it, whose remove button is the dialog's last
          control: Tab goes to that removal's Undo, and Tab from the button goes into the notices as 4.2 has them,
          that notice in its place among them. With an older notice showing too, Tab goes on through that
          removal's notice and the older one, each once, and then to Arrange's first control: the Undo met in its
          place sends Tab on, not back to the notices' start
        - With the list's next read held, but for less than the notice stays, the same holds. Held for longer, the
          notice has gone when the row does, and Tab goes on to the next control
        - A notice for another film that arrives between the press and the Tab isn't the one reached. A removal whose
          notice offers "Don't restore" is reached the same way, and one with no button is passed over
        - Removing the last film closes Arrange, and its notice is reached as on any page
        - `useUserMovieState.test.tsx`: a save given an id that the server fails (a 500) shows its own notice under
          that id and the server's under its own; one the server refuses (a 429) shows its own alone
        - Expect the cases to FAIL initially

    - [ ] **4.3.b Put the removal's notice next in the Tab order - cases should now PASS**
        - `neighborAfterRemoval` and `useMovieListVisibility` keep moving focus as they do; a press made before the row
          has gone still acts on the film it was made on
        - A removal's notice is found by its own id, never as the newest. A save can be given the id its notice takes
          (`createSaveToastId`); `ArrangeRemoval` gives one, and the hook puts that notice's button next after the
          next film's control (Implementation Notes)
        - The id is for the save's own notice. `apiClient` raises the server's notice, under its own id, only for a
          failure of the server it reports: a removal the server fails shows both, and one it refuses, or whose
          answer is lost, shows the save's alone

    - [ ] **4.3.c Checks:** `notice-keyboard.spec.ts` passes in Chromium, then with `--browser=webkit` and with
      `--browser=firefox`, before 4.4 to 4.8 build on D10. A failure in one browser is brought to the Owner as § 6
      has it, before any fix

- [ ] **4.4 A notice reads as one line, and "Undo" names its film — R1, R2**

    **Goal:** The press and what else changed run on as one line of text, and a screen reader hears which film each
    Undo is for.

    - [ ] **4.4.a Write tests**
        - A new `frontend/src/components/core/chakra/__tests__/toaster.test.tsx`: a notice's title and description
          are one run of text, the title bold; a notice with a title alone is unchanged
        - `useUserMovieState.feedback.test.tsx`: the button's name is "Undo, {title}", as in "Undo, Dune: Part Two",
          and its visible word stays "Undo"; "Don't restore" and "Try again" keep their names
        - `OrderedListPicker.add.integration.test.tsx` and `EntryDialogHost.feedback.test.tsx`: a film added from the
          picker, and a log, name their Undo the same way, after the picker's field or the dialog has gone
        - About 49 lookups in 18 test files, with `rating-selection.spec.ts` and `tracking-journey.spec.ts`, find the
          button by the whole name "Undo": each takes its film's title (the search for the old words, Running the
          checks)
        - Expect tests to FAIL initially

    - [ ] **4.4.b Draw the line and name the button - tests should now PASS**
        - `renderToast` puts `Toast.Title` and `Toast.Description` in one block of running text; an action takes an
          optional accessible name beside its label
        - Every path that raises a notice with Undo has its film's title. `useUserMovieState` takes it from
          `MovieCard.tsx` and `FilmPanel.tsx` and puts it in each save's variables; `ArrangeRemoval` puts it in its
          own; `saveWithResult` takes it from `OrderedListPicker.tsx`; and the log dialog's `EntrySavedResult` carries
          it from `EntryForm.tsx`, which has its film, to `entryDialogFeedback.ts`, which names its own Undo
        - `EntryForm.tsx`'s own save is silent and needs none

- [ ] **4.5 A notice is as wide as its window allows — R3, R18, R19**

    **Goal:** No notice runs past a window's side, and its button never squeezes its text.

    - [ ] **4.5.a Write the cases**
        - `toast.test.tsx`: the recipe sets no least width
        - A new `notice-fit.spec.ts`, at 16, 20 and 24px text at 320px, and at 1280px: a notice is as wide as the window
          less its margins, up to 24rem; "Undo" stands beside the text while the text keeps at least 9rem and drops
          under it otherwise; "Don't restore" and "Try again" always stand under it
        - The button's border is one color all round
        - At 12px and 14px text the close button is at least 24px tall
        - Criterion 1's line counts at 16px text and 360px wide: two lines for a press with one further effect or
          none, three for anything longer, and three for "Couldn't change Watched." with the server's longest
          sentence (1.4)
        - Expect the cases to FAIL initially

    - [ ] **4.5.b Reshape the notice - cases should now PASS**
        - `toastRecipe` (`frontend/src/theme/recipes/toast.ts`) loses `minW: "xs"`; `renderToast` sets the width and
          the button's place

- [ ] **4.6 Notices share half the window, and the oldest leaves first — R5**

    **Goal:** However many notices arrive, the newest shows whole and the stack never takes more than half the window
    unless it must.

    - [ ] **4.6.a Write the cases in `notice-fit.spec.ts`**
        - In windows of 320×640, 390×844, 844×390, 1280×800 and 1920×1080, at 16px and 24px text: as six notices
          arrive, the newest shows whole each time, and whenever the stack would pass half the window's height the
          oldest of those on a timer leave, until it fits or only the newest is left
        - Short notices that fit in half the window all stay: none leaves before its time
        - A notice that leaves this way while it has focus returns focus as 4.2 has it
        - A notice that waits to be closed stays as others leave
        - The top of the page and its foot are counted apart
        - In a window too short for the newest above the bar, it sits lower, over the bar or back to top
        - `toaster.test.tsx`: a 25th notice shows at once, where the library's default holds it back until another
          leaves
        - Expect the cases to FAIL initially

    - [ ] **4.6.b Let the oldest go as another arrives - cases should now PASS**
        - `Toaster` and `PriorityToaster` in `toaster.tsx`, with the height `useToastsHeight` already measures and the
          place `noticeBottom` already gives beside a film pop-up
        - The library's own limit (`max`) holds the newest back, and leaving it out keeps its default of 24: both
          stores set it out of the way
        - The five windows are the whole promise. Three failed Undos left open at 24px text on a phone held sideways,
          and a password reset's notice over a film's, were declined for good: add no rule for them

- [ ] **4.7 In a wide window notices rest at the window's foot — R6**

    **Goal:** From `lg` up a notice sits 24px above the window's foot, with no room kept for a footer that isn't there.

    - Write the case first in `notice-fit.spec.ts` at 1280px: a notice ends 24px above the window's foot, and 12px
      above back to top while that shows; at 390px it keeps the place the bar gives it; a priority notice stays at
      the top. Expect it to FAIL initially
    - `bottomOffset` in `toaster.tsx` gives the 24px; `useBackToTopShown` already says when back to top shows
    - `noticePlacement.test.ts` stays green. The bar's `phone-notices.spec.ts` expects a wide window's notice 80px
      above the foot: that line takes the 24px

- [ ] **4.8 Record what a notice says, how long it stays and how the keyboard reaches it — R45**

    **Goal:** ADR-073 reads `Proposed` and carries D8, D9 and D10 with the alternatives § 8 gives.

    - Write `adr-073` from `adr-template.md`. It supersedes in part ADR-048, ADR-054 and ADR-068; their status lines
      are edited in 8.4

- [ ] **4.9 Check the way to a notice and back in three browsers — R44** (`notice-keyboard.spec.ts` in Chromium,
  then `--browser=webkit` and `--browser=firefox`; `notice-fit.spec.ts` in Chromium)

    **Goal:** The phase's exit criterion is shown in all three browsers before anything else is built on D10.

    - One Playwright run at a time. Record what ran and the result
    - `notice-fit.spec.ts`'s five windows also run once at 12px and 20px text, for criterion 2; 8.7 repeats it on
      the final code
    - A failure in one browser is brought to the Owner as § 6 has it, before any fix

### **Phase 5:** What is on stands out from what is off

_Mode:_ `slice` — closes on a film's marks and stars reading on and off at a glance.

_Exit criterion:_ on a rated film, the film panel at 1280px and the film pop-up at 390px show Watched as a gold eye on
its circle with no padlock, a mark that is off on a circle no stronger than 6% of the text color, and empty stars as
outlines.

**Note:** Waits for the bottom bar on `main`, and for Phases 1 to 4.

- [ ] **5.1 A mark's icon sits on a circle, gold when it is on — R11, R12**

    **Goal:** On a film's page a mark that is on is the bolder one, in every palette, and each mark is still one
    button.

    - [ ] **5.1.a Change the cases**
        - `movie-detail.spec.ts`, which checks the panel's marks as three tiles of one width today: each mark has a
          36px circle behind its icon in the panel and 44px in the pop-up, no tile behind both, and takes a press
          anywhere on it, the label included. The button is as tall as its circle and label need: the pop-up's is
          57px tall at 16px text today, and a 44px circle with its label needs more
        - On is `imdb-gold/28` with a gold icon; off is `foreground/6` with an icon in the text color; the label is in
          the text color
        - With a mouse, an off circle deepens to `foreground/12` and an on circle doesn't change; a focused mark draws
          the focus ring around the whole button
        - Log has the off circle in the pop-up and in a card's touch menu
        - `FilmPanel.test.tsx`: each mark keeps its name and its pressed state
        - Expect the cases to FAIL initially

    - [ ] **5.1.b Give `ActionCircle` a size, and use it in the panel and the pop-up - cases should now PASS**
        - `ActionCircle` (`MarkFeedback.tsx`) is 32px for a card's touch menu; it takes a size, and `FilmPanel.tsx`
          uses it at 36px and 44px in place of the subtle button's tiles
        - The touch menu keeps its own highlight
        - "Add to Next Up"'s outline button under the marks keeps its look: it takes no circle and no `selected`

- [ ] **5.2 Watched keeps its eye when it can't be turned off — R10**

    **Goal:** A rated or logged film's Watched reads as on, and says why it stays on when pressed.

    - [ ] **5.2.a Change the tests in `FilmPanel.test.tsx`, `MovieCardControls.test.tsx` and
      `MovieCardTouchMarks.test.tsx`**
        - The locked Watched shows the filled eye at full strength, with no padlock and no hover effect
        - Pressing it on a film's page says "Rated or logged films stay watched."
        - On a card's hover bar that sentence is the button's tooltip and its description; in a card's touch menu the
          eye shows and the rest is as today
        - The old sentence is also pinned in `LibraryFavorites.test.tsx`, `MovieDetail.controls.test.tsx` and
          `card-touch.spec.ts`: each takes the new one (the search for the old words, Running the checks)
        - `movie-detail.spec.ts` gains the phase's closing case on a rated film: in the panel at 1280px and in the
          pop-up at 390px, Watched is a gold eye on its circle with no padlock
        - Expect tests to FAIL initially

    - [ ] **5.2.b Replace the padlock - tests should now PASS**
        - `WATCHED_LOCK_EXPLANATION` in `watchedLock.ts` takes the shorter sentence
        - `LuLockKeyhole` goes from `FilmPanel.tsx` and from `MovieCardActions.tsx`'s touch menu and hover bar, and
          from nowhere else: no other mark uses it

- [ ] **5.3 Marks that are on turn gold on a card's hover bar and on the pop-up's button — R13**

    **Goal:** An icon alone reads on by its color, wherever a mark has no circle.

    - `card-layout.spec.ts` and `movie-detail.spec.ts` first: on the hover bar an icon that is on is `imdb-gold` with
      nothing behind it and stays gold under the pointer, and one that is off takes `tertiary` there; the marks on the
      button that opens the film pop-up are gold beside its stars. Expect the cases to FAIL initially
    - `MovieCardActions.tsx`'s hover bar, where on is `tertiary` today, and `FilmPanel.tsx`'s pop-up button

- [ ] **5.4 Empty stars are outlines where a rating is set — R15**

    **Goal:** An empty star reads as empty in every palette, in the panel, the pop-up and the log dialog.

    - [ ] **5.4.a Change the cases**
        - `rating-group.test.tsx`: an empty star is an outline in `border-strong-01`, and in `border-strong-02` on the
          pop-up's raised surface
        - `press-areas.spec.ts`, with touch at 12px and 16px text: the pop-up's stars are drawn at 40px and each still
          takes a press over 48px
        - `rating-selection.spec.ts`: on a phone the pop-up's close button is level with the title
        - `movie-detail.spec.ts`'s closing case on the rated film gains its empty stars, drawn as outlines
        - `FilmRating.test.tsx`: a signed-out visitor's stars are at full strength
        - Expect the cases to FAIL initially

    - [ ] **5.4.b Draw the stars - cases should now PASS**
        - `frontend/src/theme/recipes/rating-group.ts`, `FilmRating.tsx` (which sets a signed-out visitor's stars to
          half strength today), `FilmPanel.tsx` and `FilmControlsPopup.tsx`
        - The log dialog's stars from 3.3 take the outlines with the recipe

- [ ] **5.5 The film panel's stars and "Clear rating" take their presses — R22**

    **Goal:** With touch on a wide window each of the panel's stars takes a finger, and "Clear rating" never pushes
    the pop-up sideways.

    - `press-areas.spec.ts` first, at 12px and 16px text: with touch at 1600px both halves of each of the panel's
      five stars set their value, each star in a place 40px across and 48px down, drawn at 32px; with a mouse at 320px
      on a rated film, "Clear rating" is pressed and nothing in the pop-up passes its edge. Expect the cases to FAIL
      initially
    - `rating-selection.spec.ts` stays green
    - `FilmRating.tsx` and `FilmPanel.tsx`: the five places take 200px of the panel's 204px, and at 24px text reach
      2px into its padding on each side; "Clear rating"'s area stops at the pop-up's edge

- [ ] **5.6 The pop-up's four marks wrap to two rows at large text — R18**

    **Goal:** "Watched" and "Watchlist" are never cut in the film pop-up.

    - `text-size.spec.ts` first, at 24px text and 320px: the four marks are whole in two rows, and in one row at 16px;
      "Add to Next Up"'s button keeps the row under them, whole. Expect it to FAIL initially
    - `FilmPanel.tsx`'s row of four

- [ ] **5.7 Record how a film's marks look on and off — R45**

    **Goal:** ADR-071 reads `Proposed` and carries D2, D11 and D14 with the alternatives § 8 gives.

    - Write `adr-071` from `adr-template.md`. It supersedes in part ADR-061, ADR-060, ADR-042 and ADR-012; their
      status lines are edited in 8.4

- [ ] **5.8 Check the marks and stars on a film's page — R10 to R13, R15** (`movie-detail.spec.ts`, `rating-selection.spec.ts`,
  `tracking-journey.spec.ts`, `card-layout.spec.ts`, `card-touch.spec.ts`)

    **Goal:** The phase's exit criterion is shown in a browser, on the code as it stands.

    - Record what ran and the result, with pictures of the panel and the pop-up in both color modes for the report

### **Phase 6:** Search, landmarks and the rest that waits for the bottom bar

_Mode:_ `replication` — closes on every remaining fix in place and the whole site read at each text size.

**Note:** Waits for the bottom bar on `main`, and for Phases 1 to 5.

- [ ] **6.1 The account menu stays inside the window, and "Sign out" is 48px tall — R18, R22**

    **Goal:** At 24px text on a 320px phone the account menu opens whole, and its one item takes a finger.

    - `text-size.spec.ts` first: at 20px and 24px text at 320px, and 24px at 390px, the open menu and "Sign out" are
      inside the window and the page is no wider than it. Expect the cases to FAIL initially, unless 4.1's reading
      shows the bar already holds the menu in
    - `press-areas.spec.ts` first: with touch at 390px and 320px, at 12px and 16px text, "Sign out" is 48px tall.
      Expect the case to FAIL initially. 8.7 runs it at 20px and 24px
    - `AccountControl.tsx`'s menu and its `Menu.Item`

- [ ] **6.2 Explore and Search are as wide as the other pages — R18**

    **Goal:** At 20px text in a 1920px window Explore shows as many columns as the Library.

    - `card-sizes.spec.ts` first, at 20px text and 1920px, with films enough for a full row in each: Explore's,
      Search's and the Library's grids are the same width with the same columns. Expect it to FAIL initially
    - `MovieCollectionLayout.tsx` drops its own widths, which stop at 1400px. `AppLayout` already gives the page
      `pageContainerProps`, so adding them again would pad it twice. The room it keeps for the filters stays
    - `MovieCollectionLayout.test.tsx`, `VirtualizedMovieGrid.test.tsx`, `browse.spec.ts` and `page-width.spec.ts`
      stay green

- [ ] **6.3 The wide bar's links and "See all" are 24px tall at small text — R19**

    **Goal:** At 12px and 14px text these links are at least 24px tall.

    - `text-size.spec.ts` first, at 12px and 14px text at 1280px. Expect it to FAIL initially
    - `MainNavLinks.tsx` and `FilmSection.tsx`

- [ ] **6.4 Search opens from its button with a short motion, and grows to 600px on a tablet — R26, R27**

    **Goal:** Below `lg` a visitor sees where the search field came from, and on a tablet it has room for a title.

    - [ ] **6.4.a Write the cases**
        - `search-suggestions.spec.ts`, at 390px and 820px: the field grows from the search button while the row's
          other controls fade, over 240ms, with focus in the field from the first frame; it closes at once; with
          reduced motion both are at once; at 820px the field and its suggestions are 600px wide
        - `PhoneNavBar.test.tsx`: Escape and the suggestions behave as they do today
        - Expect the cases to FAIL initially

    - [ ] **6.4.b Add the motion and the width - cases should now PASS**
        - `PhoneNavBar.tsx` with `shellMotion`'s 240ms; `SearchField.tsx`, whose `maxW` is 300px today
        - `axe-motion.spec.ts` and the bar's phone specs stay green

- [ ] **6.5 A search with no results says so and offers "Search again" — R28**

    **Goal:** A failed search names the words that failed and puts the visitor back in the field with them.

    - [ ] **6.5.a Write tests**
        - A new `frontend/src/components/movie/collection/shared/__tests__/GridEmptyState.test.tsx`: on Search, "No
          films match “{words}”." over "Check the spelling, or try fewer words.", then a "Search again" button; on
          Explore, 3.10's message about filters and no button
        - `search-suggestions.spec.ts`, at 390px, 820px and 1280px: "Search again" puts focus in the top bar's search
          with the failed words in it, opening that search first below `lg`
        - Curly quotation marks in the page's heading (`routeConfigResolver.search.test.ts`), the suggestions' last
          row and the film pickers' "No films match" (`MoviePicker.requests.test.tsx`,
          `OrderedListPicker.integration.test.tsx`)
        - The last row is found by its straight marks in the `SearchField.*` tests, `PhoneNavBar.test.tsx`,
          `SignInLayout.test.tsx`, `App.search.fixtures.ts` and `search-suggestions.spec.ts`: each takes the curly
          ones (the search for the old words, Running the checks)
        - Expect tests to FAIL initially

    - [ ] **6.5.b Build the message and the way back - tests should now PASS**
        - `GridEmptyState.tsx` takes the search's words from `VirtualizedMovieGrid.tsx`, which gives it none today
        - `SearchField.tsx` has no prop for starting words, and `PhoneNavBar.tsx` mounts a new field each time it
          opens: the shell carries a request to open search with given words (Implementation Notes)
        - `routeConfigResolver.ts`, `SearchField.tsx`, `MoviePicker.tsx` and `OrderedListPicker.tsx` take the curly
          marks

- [ ] **6.6 Every page has one `main` — R29**

    **Goal:** A screen reader finds each page's content as one landmark, outside the bars and the footer.

    - `BaseLayout.test.tsx` first, and `scanPage` in `frontend/e2e/axe.ts` gains a check for exactly one `main` beside
      its check for one `h1`, so every journey spec proves it. Expect both to FAIL initially
    - `BaseLayout.tsx`'s box around the page is the `main`; `LegalDocument.tsx`'s own becomes a plain box
    - `PrivacyPolicy.test.tsx` and `TermsOfService.test.tsx` draw a legal page outside the shell and read it through
      its `main`: they read the document's own box instead
    - `legal-pages.spec.ts` passes, and `axe-baseline.ts` stays empty

- [ ] **6.7 Back to top stands clear of a card's menu button and its corner action — R31**

    **Goal:** At every width, back to top covers neither a card's menu button nor the action at its corner.

    - `BackToTopButton.test.tsx` and `card-touch.spec.ts` first: with touch at 390px, 820px and 1600px, and with a
      mouse at 1280px and 1920px, back to top stands in from the content's right edge by 56px; it covers no card's
      menu button with touch, and no last-column card's corner action with a mouse. Expect the cases to FAIL initially
    - `BackToTopButton.tsx`, measuring from `pageContainerProps`' edge, which stops growing at 90rem. Its height, its
      motion and the rest of its place stay as the bar sets them
    - The bar's `phone-notices.spec.ts` checks back to top 24px from the right at 360px: that line takes the new place
    - The bar's `phone-width.spec.ts` has a case that Tabs to a film's last action, "Review or log", and first needs it
      under back to top, at 360px, 410px, 640px and 800px. The new place leaves that button clear at all four, so the
      case takes "Watchlist" in its place, which back to top covers there

- [ ] **6.8 Home's greeting sits closer to "Your watchlist" — R38**

    **Goal:** From `lg` up 35px separate the greeting from the watchlist, where 51px do today.

    - `SignedInHome.tsx`: the greeting's own margin (`mb={4}`) goes from `lg` up
    - A before and after picture at 1280px goes with the report, with the two distances read from the page

### **Phase 7:** What waits for the pages for people, and for the wordmark and logo

**Note:** 7.1 to 7.5 build on the pages for people, which merged with #369 and come in with the next merge of `main`.
They need Phases 1 to 3 done and nothing from Phases 4 to 6, so they can be built while Phase 4 waits for the bar. 7.6
to 7.8 wait for the wordmark and logo on `main`, and for Phases 1 to 6 (Implementation Notes).

- [ ] **7.1 Read what the pages for people leave, at each text size — R20, R47**

    **Goal:** A person's page is held to the same text sizes as the rest, and 7.2 to 7.5 build on it as it merged.

    - [ ] **7.1.a Read the pages for people as merged**
        - They came in with an earlier merge of `main` (1.1.a). Bring `main` in again, on the Owner's word, only if
          it has moved
        - Read 7.2 to 7.5 again against `PersonPage.tsx`, `PersonFilms.tsx`, `PeopleRow.tsx` and `PersonCard.tsx` as
          merged, and bring any task the merge has made wrong to the Owner
        - The people pages' tests pin words Phases 1 to 3 changed, as `PersonDetail.walk.test.tsx` presses "Login":
          make the search for the old words again over the merged code (Running the checks)
        - The frontend's tests, `person-page.spec.ts` and `back-steps.spec.ts` pass before anything is built on it

    - [ ] **7.1.b Write the reading, and read a person's page with it**
        - A script that sets the browser's text size as `text-size.ts` does and lists, for each page and pop-up: what
          leaves the window; what is cut outside R17's limits; text lying over other text; a link or button under 24px
          tall, unrounded, links in lists counted; text the same size at 16px and 24px; and, with touch, a button,
          link, checkbox, menu, or choice in a menu or a list that takes a press over less than 48px, for 8.2
        - It fails on a page that drew nothing, and on a pop-up it was to open that isn't showing
        - It also reads at 16px text with WCAG's text spacing, and at 200% zoom of a 1280px window, for 8.6
        - It runs against this worktree's own stack (`node scripts/worktree.mjs browse`), never staging, with a
          visitor's films supplied as the specs supply them, so every run reads the same pages
        - What it reads comes two ways, and its result counts each thing read. Some states nothing on a page leads
          to, so the script sets them up, and they are named here: signed-out Home, Home, In theaters and Coming
          soon; Explore with films, with none and with its read failed; Search the same, and its suggestions with a
          query typed; a film's page, its panel, and its pop-up on a phone and on a tablet; "Your log" on a film's
          page with over three entries, before and after "Show all" is pressed, and a review of over 280 characters
          in it, before and after "Read more" is pressed; a person's page; a film's page and a person's with the
          read failed, and each not found (R42); the Watchlist, the Library with
          its lists, and History's entries and changes, each full and as a new account has it; Arrange; "Add a
          film"; a card's touch menu; the log dialog new, editing and with "Change", its film picker's suggestions
          with a query typed, and its three confirmations (a review to discard, one still
          saving, and an entry to delete); Sign in, its alert after a sign-in with an address not
          yet verified (3.11), Register, Register's alert after a refused sign-up (3.11) and "Forgot password?"; the
          email and password dialogs in each state; the two legal pages;
          the 404 and forbidden pages; and a notice with a button, one without and a failed Undo's
        - The four forms built on `FormField` (2.6.a, 3.2.a) are read once more with every field showing the longest
          message its validation has
        - Each state is read at the widths, and with the pointer, that show it, and isn't missed where it can't
          show. A film's page shows one of three at a width: its pop-up on a phone below `md`, its pop-up on a
          tablet from `md` to `lg`, and its panel from `lg`. Of the four widths only 1280px at 24px text shows the
          tablet's, so it is also read at 50rem wide at each text size (600px, 800px, 1000px and 1200px)
        - The rest it finds. On each page and pop-up it reads, it opens every control that says it opens something,
          as the browser draws it (`aria-haspopup`, `aria-expanded` or a `combobox`), one at a time, and reads what
          opened: the account menu, a sort menu and the footer's theme menu among them. Controls that differ only in
          the film or person they are for count as one. Its result names each thing it opened, and one this list
          doesn't name is read like the rest
        - Those states and what they open are the whole of the reading (R44). Each is taken with its reads answered
          and no form sent, but where its name above says otherwise. A state outside them that is found broken while
          building is brought to the Owner, never met with a new rule
        - It stays out of the repository (R44). Its place goes in the session notes' pointer fields at this task's
          stop, and each handoff carries it on; 8.2, 8.6 and 8.7 run that copy
        - A person's page at 12, 16, 20 and 24px text, at 320px, 390px, 1280px and 1920px wide

    - [ ] **7.1.c Fix what breaks**
        - In the ways R18 uses: a row that wraps, a column that gives way, or a height that grows, each with a case in
          `person-page.spec.ts`
        - A break that needs another way stops the task: it is a question for the design
        - A film's caption on a person's page (`FilmCreditLine.tsx`) keeps its pixels (R17)

- [ ] **7.2 The roles on a person's page take the filter's two colors — R14**

    **Goal:** A person's role filters look and behave as the Library's do.

    - `PersonFilms.tsx` passes `selected` to its subtle buttons, so 3.5's style reaches them: a case in
      `person-page.spec.ts` shows a role on and off, the same size either way, and nothing else changes unless it
      fails

- [ ] **7.3 A row of people keeps its arrows off faces and its names whole — R21, R30**

    **Goal:** On a film's page no arrow covers a face, no name or job is cut, and "Cinematography" breaks where it
    should.

    - [ ] **7.3.a Change the cases**
        - `movie-detail.spec.ts`, with `people-rows.ts`: at 1280px and 820px an arrow lies beside the portraits and
          over none; names and jobs show whole, a character's name stays at two lines; at 390px "Cinematography"
          breaks as "Cinematog-raphy", and three people still show across
        - `peopleRowLayout.test.ts`: a card is never narrower than 5.75rem on a phone or 7rem from `md` up, nor than
          today's 92px and 112px
        - `press-areas.spec.ts`: with touch at 1180px, at 12px and 16px text, each of a row's arrows takes a press
          over 48px
        - Expect the cases to FAIL initially

    - [ ] **7.3.b Fix the rows - cases should now PASS**
        - `PeopleRow.tsx`, `PersonCard.tsx` and `peopleRowLayout.ts`; `rowArrowProps.ts` is 48px at every text size,
          for `PosterRowArrows.tsx` too
        - `PeopleRow.test.tsx`, `PersonCard.test.tsx` and `ordered-row-arrow-focus.spec.ts` stay green

- [ ] **7.4 A film's or a person's page that fails says so, in the site's words — R42, R43**

    **Goal:** A page that can't be read offers a way on, and says "film", not "movie".

    - [ ] **7.4.a Change the tests in `MovieDetail.test.tsx`, `MovieDetail.loading.test.tsx`,
      `MovieDetail.headings.test.tsx` and the person page's own**
        - "Couldn't load this film." with a "Try again" button that reads it again and can succeed, and "Film not
          found", with no such button, for a film that isn't there; "Couldn't load this person." and "Person not
          found" likewise, an address that isn't a person's number included, which is never read
        - The Back link stays, and the error's own text shows nowhere
        - `back-steps.spec.ts` looks for "Error Loading Person" over the server's own text: it takes the new words
        - Expect tests to FAIL initially

    - [ ] **7.4.b Change the two pages - tests should now PASS**
        - `MovieDetail.tsx` and `PersonPage.tsx`, with the state they share (`DetailPageState.tsx`). A person's read
          is `PersonDetail.tsx`'s, which hands `PersonPage` the way to make it again
        - R43's words on both pages, by the search 3.10 used

- [ ] **7.5 The legal pages' contact address breaks where its line ends — R18**

    **Goal:** The address never runs off a phone's edge.

    - `legal-pages.spec.ts` first, at 20px and 24px text at 320px, and with WCAG's text spacing at 16px and 320px: the
      page is no wider than the window. Expect it to FAIL initially
    - The address's links in `PrivacyPolicy.tsx` and `TermsOfService.tsx`, or `LegalDocument.tsx`'s links as a whole.
      The legal texts' words don't change

- [ ] **7.6 Read what the wordmark and logo leave — R47**

    **Goal:** 7.7 and 7.8 build on the footer and the contrast check as that work merged.

    - Bring `main` in, on the Owner's word. Read `Footer.tsx` (no credit for the stock image), `Wordmark.tsx` and
      `contrast-checks.ts` as merged, and ADR-068's status line as ADR-076 left it; bring any of 7.7, 7.8 or 8.4 the
      merge has made wrong to the Owner. 8.5's roadmap line is read again too: that work delivers the icon
    - Make the search for the old words again over the merged code (Running the checks); `Footer.test.tsx` and
      `legal-pages.spec.ts` pass before anything is built on it

- [ ] **7.7 The footer's text and links, and the site's name, hold — R19, R39**

    **Goal:** The footer reads at the weight of its links, inside the page's own padding, and every link in it is
    24px tall.

    - `Footer.test.tsx`, `text-size.spec.ts` and `phone-width.spec.ts` first: the footer's plain text is the normal
      weight; at 390px its rows start and end at the page's side padding; at 12px, 14px and 16px text its links are
      at least 24px tall, the TMDB link included, with its logo still 18px; at 12px text in a narrow window the site's
      name in the top bar is at least 24px tall. Expect the cases to FAIL initially
    - `Footer.tsx` and `Wordmark.tsx`. The footer's colors stay

- [ ] **7.8 The contrast check covers the marks, the filters and their edges — R16**

    **Goal:** No palette or mode can lose the contrast the marks and filters were designed with.

    - [ ] **7.8.a Add the pairs to `contrast-checks.test.ts`'s required list**
        - In all five palettes and both modes: a gold icon on its circle over the film panel and over the pop-up; an
          off icon on its circle there, at rest and under the pointer; a filter's text on both its fills over the
          page, and under the pointer; a filter's gold edge, and a gold icon, on the page
        - Text needs 4.5 to 1; icons and edges 3 to 1
        - Expect the test to FAIL initially

    - [ ] **7.8.b Register the pairs in `contrast-checks.ts` - test should now PASS**
        - Each see-through fill is a `TokenPair` with its `backdrop`, as the bar's surfaces are
        - `button-subtle-selected` and `on-button-subtle-selected` go, with their pairs, from the five palettes'
          adapters, `types.ts`, `marquee.test.ts` and the theme page
        - `npm run verify-contrast` passes. A pair that fails is a question for the design; no token is new

### **Phase 8:** Every small control, every page, and the records

_Exit criterion:_ the last reading, at 12, 16, 20 and 24px text and at 320px, 390px, 1280px and 1920px wide, with the
tablet's film pop-up at 50rem, lists nothing that leaves the window, is cut outside R17's limits or is under 24px
tall, and fails on no blank page.

**Note:** Waits for all four merges, and for Phases 1 to 7.

- [ ] **8.1 `touchTarget` is 48px at every text size — R21**

    **Goal:** A control sized by `touchTarget` is 48px at 12px text, where it is 36px today.

    - `press-areas.spec.ts` first, with touch at 12px text: the round back arrow on a film's and a person's page and
      the place number on a ranked card are 48px each way. Expect it to FAIL initially
    - `touch-target.ts` takes 48px in place of `"12"`; `BackToCollectionLink.tsx` and `MovieCard.tsx` drop the 3rem
      of their own for it
    - The phone's bars keep their 3rem, and so does back to top below `lg`

- [ ] **8.2 Every small control on the pages, in the pop-ups and in the notices takes a press over 48px — R21**

    **Goal:** With touch, a press 23px from the center of any small control reaches it, or its nearer neighbor past
    the halfway line.

    - [ ] **8.2.a Find every small control**
        - The rule is R21's, and the sweep carries it out: 7.1's script lists, by kind and by where it found it,
          every button, link, checkbox and menu, and every choice in a menu or a list (a role that begins
          `menuitem`, or `option`), that takes a press over less than 48px with touch, on each page, pop-up and
          notice
        - It reads at 390px and at 1600px, and the tablet's film pop-up at 50rem (7.1.b). `lg` is 64rem, 1536px at
          24px text, so 1600px shows the wide bar at every text size
        - What R21 leaves out stays out: R22's controls, a card's hover bar and the action at its corner with a
          mouse, Explore's filters, film titles in a list, the film rows of the picker and of search's suggestions
          among them, links in running text, the forms' text fields, and what sits in the phone's bars
        - The phone's bars are left out as bars. The same search and account buttons in the wide bar count, and so
          does the last row of search's suggestions at any width: it is a choice in a pop-up
        - 8.2.b's lists are the least the sweep finds. A kind it finds that they don't name gets a case there, at
          the width where it was found
        - What the sweep finds with touch in 7.1.b's states at those widths, with 8.2.b's presses, is the whole of
          the check (R21). A small control outside them that is found while building is brought to the Owner, never
          met with a new rule. A "Retry" after a failed read that neither 7.1.b nor 8.2.b names is one

    - [ ] **8.2.b Write the cases in `press-areas.spec.ts`**
        - With touch at 390px and 320px, at 12px and 16px text, a press 23px up, down, left and right of the center of
          one of each kind: the Library's and the Watchlist's sort menus; Liked and Rated; a person's roles;
          "See all"; the catalog's tabs; "Arrange"; "Add a film"; Arrange's "Done" and a number field; an entry's edit
          and delete; the forms' buttons and "Remember me"; the 404 page's buttons; the footer's links and controls;
          a notice's button and its close button; and each kind 8.2.a added
        - With touch at 1600px, at 12px and 16px text, the same press on what the wide bar holds: one of its links,
          its search button with a query typed, Log, the account button, and each kind 8.2.a found there
        - A choice in a menu or a list is itself 48px tall, and takes the same four presses at 390px and 320px: "Add
          to Next Up" and its like in a card's touch menu, a sort menu's choices, the footer's theme menu's, "Retry"
          in "Add a film" after a failed read (`OrderedListPicker.tsx`), and the last row of search's suggestions,
          at 1600px as well
        - Two buttons are named, and take the same four presses at 390px and 320px: "Resend verification" in Sign
          in's alert, a state 7.1.b sets up (`Login.tsx`), and "Retry" under "Your log" on a film's page after the
          log's read fails, which the case sets up itself (`FilmLog.tsx`)
        - Two controls side by side each get 48px only with their centers 48px apart
        - Expect the cases to FAIL initially

    - [ ] **8.2.c Give each 3.1's style - cases should now PASS**
        - The control keeps its look. An item in a menu grows to 48px itself, and so does a choice in a list that
          opens; the film rows of the picker and of search's suggestions stay as they are (R21)

- [ ] **8.3 The hand checks on an iPhone — R24, R46**

    **Goal:** Every line of R46's list has a recorded result on an iPhone.

    - [ ] **8.3.a A phone can open this branch's build**
        - As Task 4.1.a - `tasks-phone-bottom-bar.md` did: this worktree's browsable stack answers on the host's
          private network, without holding staging

    - [ ] **8.3.b R46's list, as a table to fill in**
        - Typing a long review in the log dialog with the on-screen keyboard open: the field and Save can both be
          reached by scrolling the dialog
        - Creating an account and signing in, with the phone's password manager offered at each step. This stack
          sends no mail, so the new account can't be verified: it is made for the manager's offer to save, and the
          sign-in is made with the seeded account `worktree.mjs` prints
        - With VoiceOver: a notice raised in Arrange and in the film pop-up, and the way to its button and back; the
          marks' names and states; the loading Watchlist; a search with no results
        - The Owner makes the checks; each result is recorded here

    - [ ] **8.3.c Settle what a result changes**
        - If the keyboard hides the field or Save, the dialog takes its height from the part of the window the
          keyboard leaves, as `SearchField.tsx` does with `visualViewport`
        - If VoiceOver's way to a notice and back fails, D10 reopens: stop, and bring it to the Owner
        - Any other failure is fixed here if a requirement covers it, and is otherwise a question for the design

- [ ] **8.4 Record the text sizes and tap areas, and mark the records replaced — R45**

    **Goal:** Every record says what is now true, and each replaced one names what replaced it.

    - [ ] **8.4.a Write ADR-072, reading `Proposed`**
        - D1, D12 and D3's sort line, with § 8's alternatives; it supersedes in part ADR-056 and ADR-062

    - [ ] **8.4.b Edit the status lines, from a `main` that has all four merges**
        - ADR-012, ADR-042, ADR-060 and ADR-061 name ADR-071; ADR-056 and ADR-062 name ADR-072; ADR-048, ADR-054 and
          ADR-068 name ADR-073, ADR-068's line naming ADR-076 beside it
        - "Add to Next Up"'s ADR-075 already replaces other parts of ADR-054 and ADR-061: their lines keep its name
          beside the new one
        - ADR-073 notes that `@zag-js/focus-trap` is declared for the keyboard's way into the notices
        - ADR-055 stands, with no change

    - [ ] **8.4.c Give ADR-056 its dated correction**
        - It says the grid waits for the ranked list "so the two appear together"; only the grid waits (R25)

- [ ] **8.5 The strategies, references and roadmap describe what was built — R45**

    **Goal:** A search of the current strategies and references finds no passage describing the padlock, the tiles, a
    notice's description of each effect or the footer's room under a notice.

    - `strategy-component-styling.md` (the notices' places and times, the marks, the filters, the stars, the dialogs,
      and Register's alert in its card, where it describes a floating one),
      `strategy-color-tokens.md` (gold for marks and filters; the 48px press), `strategy-layout-tokens.md` (text
      sizes, the press area, the dialogs' room), `strategy-testing-methodology.md` (the new specs, the text-size
      helper, the three-browser run; the passages on tiles and the locked Watched)
    - `TECHNICAL-OVERVIEW.md` and `QUICK-REFERENCE.md`: the browser specs' descriptions
    - `ROADMAP.md` lists page titles and link previews apart from this work, as work still due before launch, and the
      icon with them unless the wordmark and logo work delivered it
    - Run criterion 14's search, and record what it finds

- [ ] **8.6 Read every page and pop-up at each text size, and fix what breaks — R17, R20, R44**

    **Goal:** Nothing on the site leaves its window, is cut or stays small at any text size from 12px to 24px.

    - [ ] **8.6.a Read the whole site with 7.1's script**
        - Everything 7.1.b reads, the states it sets up and what it opens, at 12, 16, 20 and 24px text and at 320px,
          390px, 1280px and 1920px wide, each state at the widths that show it, and the tablet's film pop-up at its
          own width at each size as well
        - At 16px text: with WCAG's text spacing (1.4.12); at 200% zoom of a 1280px window (1.4.4); and at 320px wide,
          with nothing to scroll sideways but the rows of films and people (1.4.10)
        - Explore's filter row and its panel are left out

    - [ ] **8.6.b Fix what breaks, in the ways R18 uses**
        - Each fix gets a case in `text-size.spec.ts`, seen to fail first
        - A cut the design already sets at every text size stays, as R17 lists them; one that appears only as the text
          grows is a break
        - A break that needs another way stops the task: it is a question for the design

- [ ] **8.7 Check the last reading is clean — R17, R19, R20, R44** (7.1's script, over the whole site)

    **Goal:** The segment's exit criterion is shown on the final code.

    - Run it again on the final code and record its result here: the sizes and widths read, the tablet pop-up's among
      them, the pages counted against 7.1.b's list, what it opened beyond that list, and what it listed
    - `press-areas.spec.ts` also runs once at 20px and 24px text, for criterion 7; its wide cases are at 1600px, which
      still shows the wide bar there
    - Later tasks changed what three earlier readings read, so each is taken again on the final code:
      `notice-fit.spec.ts` and `phone-dialogs.spec.ts` at 12px and 20px text (criteria 2 and 8), and the ranked row's
      first draw as 3.4.c measured it (criterion 9)

### **Phase 9:** Verification

- [ ] **9.1 Verify the work** (load `archive-completed.md` § 1; criterion 15 is proven after the merge)

    - ADR-071, ADR-072 and ADR-073 are set `Accepted` with their date
    - `notice-keyboard.spec.ts` runs once each in WebKit and Firefox on the final code, with every spec
      `strategy-testing-methodology.md` asks for in those browsers before a merge, as it reads then: the pages for
      people add `back-steps.spec.ts` to today's four. Its other runs before a merge are made too
    - `node scripts/worktree.mjs overlap` runs before the merge on `frontend/src/components/core/chakra/toaster.tsx`,
      `frontend/src/theme/recipes/button.ts`, `frontend/src/theme/touch-target.ts` and
      `frontend/src/components/layout/BaseLayout.tsx`

- [ ] **9.2 Prove criterion 15 on staging** (after the merge; load `archive-completed.md` § 9)

## Implementation Notes

**What waits for what.** § 6 of the PRD gives the order. Phases 1 to 6 are built in order, then 7.6 to 7.8, then
Phase 8. Each needs its merge on `main`: Phase 1, with 2.3, 3.6 and 3.12, "Add to Next Up" and the lists of 10 films;
Phases 4 to 6 the bottom bar; 7.6 to 7.8 the wordmark and logo, which follow the bar; Phase 8 all four. The pages for
people (#369) and "Add to Next Up" (#371) have merged, so Phase 1 waits for no merge: 1.1.a brings `main` in. Two
things can go ahead of that order, and nothing else does. While Phase 1 waits, the
tasks of Phases 2 and 3 that wait for nothing are built. Once Phases 1 to 3 are done, 7.1 to 7.5 can be built while
Phase 4 waits for the bar, since they build on nothing from Phases 4 to 6. Where no task is free, stop and say so.
Each merge is read (1.1, 4.1, 7.1, 7.6) before any task that builds on it, and a task the merge has made wrong goes to
the Owner before it is built.

**Interfaces the tasks share.** The names can change as the code is written; what each side can rely on can't.

- **The text-size helper** (`frontend/e2e/text-size.ts`, 2.1) gives a spec a page whose browser has a given default
  text size, so `rem` breakpoints move with it. A size set on the page's root doesn't move them and never stands in.
  It gives one `test` per size, built on `fixtures.ts`'s, and skips outside Chromium
- **The press-area style** (beside `touchTarget`, 3.1) is an invisible layer, 48px each way by default, that a control
  can cut back on any side. It applies where `touchTarget` does: below `lg`, and at any width where the pointer can't
  hover. It never changes what is drawn. A menu's item grows instead, and so does a choice in a list that opens,
  since each cuts off what passes its edge; a film's row in such a list stays as it is (R21)
- **Every notice with an Undo has its film's title** (4.4). A save's variables carry it from the hook's callers, from
  `ArrangeRemoval` and through `saveWithResult`, and the log dialog's saved result carries it to its own notice. A
  silent save needs none
- **A save can be given the id its notice takes** (4.3). When it is, the save's own notice takes that id, whether it
  succeeded, reversed or failed, so its caller can find it among the notices showing. `apiClient`'s notice of a server
  failure keeps its own id. `ArrangeRemoval` gives one
- **A selectable subtle button is one given `selected`** (3.5). Without the prop a subtle button keeps its look, so
  "Clear filters" is untouched
- **The phone layout of a dialog** (3.2) is one shared thing five dialogs take; none sets its own margins
- **The shell carries a request to open search with given words** (6.5). `SearchField` in the wide bar takes it as
  focus and a value; `PhoneNavBar` opens, then hands the words to the field it mounts. The bar's `useShell` already
  carries phone search's state
- **The dialog's hook for notices** (4.2) is used by Arrange and the phone's film pop-up only. It owns three things:
  the Tab order between the dialog and the notices at the window's foot, the control a notice's focus came from, and
  where focus goes as a notice leaves. `useMovieListVisibility` and the bar's `FilmPanel` read the second from it, and
  the first names a film's successor to it (4.2)
- **The reading** (7.1) is one script outside the repository, its place in the session notes' pointer fields and in
  each handoff. 8.2, 8.6 and 8.7 run that copy. It reads the states 7.1.b names and what each says can be opened,
  and nothing more by rule

**Pitfalls**

- **jsdom applies media queries at a fixed 1024×768,** and computes no layout. A width, a height, a wrap or a press
  area is checked in a browser; a component test checks words, names, roles, states and order
- **`browse/selectStyles.ts` is shared with Explore's filters,** which this work leaves alone (2.6, 8.2)
- **The film panel's tiles take the filters' colors between 3.5 and 5.1.** That is expected, and nothing merges in
  between
- **The rare cases in the notices are closed.** Criterion 2's five windows are the promise. The declined cases are in
  the PRD's review record; a new one found while building is brought to the Owner, never met with a new rule
- **The last reading is closed too** (R44). 7.1.b's states and what they open are the promise. A state outside them
  that is found broken while building is brought to the Owner, never met with a new rule
- **So is the press sweep** (R21). What 8.2.a's sweep finds with touch in those states, with 8.2.b's presses, is
  the promise. A small control outside them that is found while building is brought to the Owner, never met with a
  new rule
- **A title is not in a notice** (Non-Goals): only "Undo"'s name carries it
- **The browser tier is meant to stay small.** Put the text-size cases in `text-size.spec.ts`, the presses in
  `press-areas.spec.ts`, the dialogs in `phone-dialogs.spec.ts` and the notices in `notice-fit.spec.ts` and
  `notice-keyboard.spec.ts`. All five skip staging and run in CI's own stack, in Chromium, where the shards pick new
  files up by themselves. A spec that runs in WebKit or Firefox, or sets launch options of its own, takes no sized
  case
- **The other branches edit files these tasks edit too.** The bar edits most of the browser specs, `phone-width.spec.ts`
  on the lines 3.10 changes; the pages for people edit `movie-detail.spec.ts`, `axe.ts` and `page-geometry.ts`. Add a
  case at the end of its file or in a new spec. Before each merge of `main`, run `node scripts/worktree.mjs overlap`
  with the paths the tasks so far have edited: it stops without one, so a merge made before any task has edited a file
  needs no run
- **A merge brings old words back.** A branch written before these tasks pins "Login", "Server error" and their like in
  tests this branch never touched, and Git merges those without a conflict. Each task that brings `main` in makes the
  search for the old words again (1.1, 4.1, 7.1, 7.6)
- **Formik still runs the sign-in forms** (3.7, 3.10): change fields and words, not the forms' library

**Running the checks**

- In each task the cases are written before the code they cover and seen to fail; the sub-task that lands the code
  ends with them passing. A case that passes before its code is written is shown to fail first, by taking out the
  narrow part it covers and putting it back
- A task that changes words searches the tests under `frontend/src`, and everything under `frontend/tests` and
  `frontend/e2e`, for each old word, and changes every line that pins it, in that task. The files a task names are
  where to start, never the whole list, and a line that checks a word doesn't show counts too
- Run one Playwright run at a time in this checkout, through `arc-offload node scripts/stack-check.mjs e2e <specs>`.
  WebKit and Firefox take `--browser=` straight after `e2e`
- R44 keeps each spec at the text sizes it names. Criteria 2, 7 and 8 name all four, so those specs take the size as
  a parameter and a check task runs the other sizes once (3.12 and 4.9, then 8.7 for all three on the final code)
- Specs find elements by role, label or text; what has no role goes through `page-geometry.ts`. Each new case scans
  what it reaches with `scanPage`
- Comments, test names and documents outside `.arc/` say what the code does: no requirement, decision or task numbers
- A before and after picture, where a task asks for one, goes with the task's report and not into the repository

---

## Success Criteria

### Implemented

- [ ] 1. **What notices say.** Component tests show each of R2's examples, each kind of failure and each word for what
  else changed. At 16px text from 360px wide, a notice's text takes at most two lines for a press with one further
  effect or none, and three for anything longer, or for one that ends in advice or the server's reason. (R1 to R3)
- [ ] 2. **Notices fit.** At 12, 16, 20 and 24px text, the newest notice shows whole in windows of 320×640, 390×844,
  844×390, 1280×800 and 1920×1080, however many arrive, and none runs past the window's side from 320px to 1920px wide.
  One with a button and an error each stay 8 seconds and any other 4, counted as R4 says, and a film's failed Undo stays
  until it is closed. (R3 to R6)
- [ ] 3. **Undo by keyboard.** In Arrange, at 390px and 1280px, and in the film pop-up at 390px, an Undo is reached and
  pressed by keyboard with the dialog still open, and focus then returns to the control it came from. In Arrange, two
  presses of Enter, the second once the first film's row has gone, remove two films, and Tab then reaches the second
  one's Undo while its notice still shows. Escape in a notice leaves the dialog open. It passes in Chromium, WebKit and
  Firefox, and with a list that is slow to read again. (R7 to R9)
- [ ] 4. **On stands out.** The contrast check passes R16's pairs in all ten palettes and modes. In each, a mark or a
  filter that is off has no fill stronger than 6% of the text color at rest, and one that is on is gold. No padlock is
  left on a film's marks, the film pop-up's button shows its marks in gold, and a signed-out visitor's stars are at full
  strength. (R10 to R16)
- [ ] 5. **Every text size.** At 12, 16, 20 and 24px text, at 320px, 390px, 1280px and 1920px wide, each row of R18's
  table holds, every link and button outside running text is at least 24px tall, all text but R17's exceptions is larger
  at 24px than at 16px, and the pages R20 names pass the same readings, on a `main` that has the changes in § 6. (R17 to
  R20, R44, R47)
- [ ] 6. **Text spacing and zoom.** With WCAG's text spacing at 16px, and at 200% zoom of a 1280px window, nothing R17
  covers runs off or is cut. (R17)
- [ ] 7. **A finger's press.** At each of those text sizes at 390px and 320px, with touch, a press 23px from the center
  of each kind of control R21 covers, up, down, left and right, reaches that control, or its nearer neighbor past the
  halfway line. Each control in R22 takes a press over the size given there. The film panel's stars, both halves of
  each, are pressed at 1600px, a row's arrows at 1180px, and "Clear rating" on a rated film with a mouse at 320px, where
  nothing in the pop-up passes its edge. (R21, R22)
- [ ] 8. **Dialogs.** At each of those text sizes at 320×640 and 390×844, each dialog R23 names, in each of its states,
  keeps 16px from the window's sides, top and foot, nothing passes its edge, every control in it can be reached by
  scrolling, one that fits is no taller than what it holds, and none moves its top edge as what it holds changes, as
  when "Watched on" is turned off or a password is sent, except to keep clear of the window's foot. (R23)
- [ ] 9. **Loading.** With the ranked list's first read held, the Watchlist and the Library show "Loading films" and the
  loading cards. With the grid's read held in its place, the ranked row shows above the loading cards. The ranked row's
  first draw, measured as R25 says, is within 1,100ms. (R25)
- [ ] 10. **Search.** At 390px and 820px, search opens with its motion and with focus in the field, and at once with
  reduced motion. At 820px the field is 600px wide. A search with no results shows its own message, and "Search again"
  puts focus in the field with the words in it, at 390px, 820px and 1280px. (R26 to R28)
- [ ] 11. **Landmarks and scans.** Every page has exactly one `main`, and the browser specs' accessibility scans pass
  with no new exception. (R29)
- [ ] 12. **The small flaws.** At the widths each was seen at, and for R31 at 1600px with touch as well, none of the
  flaws R30 to R43 describe shows, each shown by a browser or component test or by a before and after picture. (R30 to
  R43)
- [ ] 13. **By hand.** R46's list is done on an iPhone and each result recorded. (R24, R41, R46)
- [ ] 14. **Documents.** ADR-071 to ADR-073 are accepted, the status lines of ADR-012, 042, 048, 054, 056, 060, 061, 062
  and 068 name what is replaced, and a search of the current strategies and references finds no passage describing the
  padlock, the tiles, a notice's description of each effect or the footer's room under a notice. (R45)

### Proven live

- [ ] 15. **On staging after the merge,** on a phone and at 1280px: a film marked Watched from Next Up shows the short
  notice, and its Undo puts the film back; the log dialog has room around it on a phone; and with the browser's text
  size at 24px, Home, a film's page and the Library hold.
