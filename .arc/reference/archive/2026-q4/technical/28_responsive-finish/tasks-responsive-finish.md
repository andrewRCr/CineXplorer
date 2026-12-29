# Task List: Responsive Finish

**PRD:** `prd-responsive-finish.md`
**Created:** 2026-12-22
**Branch:** `technical/responsive-finish`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-29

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

- [x] **1.2 A save's notice names the press, then what else changed — R1, R2**

    **Goal:** After any mark or list press, the notice's bold words name the press and its plain words name every
    further effect once, in R2's order, with nothing that plainly follows from another repeated.

    - [x] **1.2.a Change the tests of a save's notice in `useUserMovieState.feedback.test.tsx`**
        - The cases take R2's words, with its four examples among them, and gain two: a watchlist film added to
          Favorites, and a film added to the watchlist alone. All failed on the old words
        - `list-order.spec.ts`'s journey gains the phase's closing case, with its Undo (1.3): the first film in Next Up
          is marked Watched, then put back in its place. It fails on the old words
        - `saveFeedback.test.ts` is new and checks the words no answer of the server's reaches: "out of Next Up", and
          a second press's "watched" and "rating restored"

    - [x] **1.2.b Write the words in `frontend/src/hooks/movie/saveFeedback.ts`**
        - One table, `effectWords`, holds the words after a save and after something is put back. One function,
          `effectSentence`, puts them in R2's order and leaves out the watchlist or Next Up where the other says it
        - Which presses show a notice, the button each offers and what Undo sends are as they were
        - The search for the old words changed 29 test files and specs, `add-to-next-up.spec.ts` and
          `home-watchlist.spec.ts` among those the task didn't name. A check that a word doesn't show now looks for the
          new one. A poster's badge ("Liked", "Like removed") keeps its words

- [x] **1.3 A second press's notice, an Undo's and a full list's use the same words — R2**

    **Goal:** A restored mark, an Undo and a list that was full each read in the same short words as a save.

    - [x] **1.3.a Change the tests in `useUserMovieState.feedback.test.tsx`, which holds an Undo's and a full list's
      words, and `useUserMovieState.press.test.tsx`, which holds a second press's**
        - The cases take R2's words. `useUserMovieState.press.test.tsx` gains R2's example, "Rating cleared. Not
          watched, back in Next Up."

    - [x] **1.3.b Write the words in `reversalFeedback`, `undoFeedback` and `fullListNotices`**
        - Both build their second sentence with 1.2's function. An Undo passes it the lists alone, so a mark it changes
          isn't named
        - "Favorites is full." or "Next Up is full." alone is followed by "Not added back."; after another effect it
          stands by itself. `fullListMessage` and `restoredLabels` are gone
        - Built and committed with 1.2: they share the table and the function

- [x] **1.4 A failure says what failed, then what to do — R2**

    **Goal:** Every failed save, entry or request reads as one bold sentence and one of advice, with no "Try again."
    beside a "Try again" button.

    - [x] **1.4.a Change the tests**
        - Every test that shows a failed save, entry or request takes R2's words, `retried-log.spec.ts` among them; the
          search for the old words found the ones the task didn't name. All that show a notice failed on the old words
        - A failed Undo's notice has "Try again" as its button and no second sentence
        - The refusals tests had made up for Watched are now the server's own, as is the reason a refused entry gives
          in `useMovieEntries.test.tsx`. `FilmPageWriteRefresh.test.tsx`'s only guards its own stand-in server and stays
        - `test_save_service.py`, `test_user_movie_data_api.py`, `test_entries_api.py` and `test_entry_service.py` take
          the server's six sentences

    - [x] **1.4.b Write the words**
        - `useUserMovieState.ts`, `useMovieEntries.ts`, `apiClient.ts` and `EntryForm.tsx`; "This review was changed
          elsewhere." and its advice keep their words
        - `movie_state_rules.py` and `user_movie_entry_service.py` take R2's six sentences, the only backend change in
          this work. "Provide at least one entry field" stays: the form never sends an empty edit
        - The sign-in pages' notices keep their words until 3.10

- [x] **1.5 The log dialog's notices use the same words — R2**

    **Goal:** A log, a saved review and an edited entry each read "Logged.", "Review saved.", "Entry updated." or
    "Saved.", followed by the save's own words for what else changed.

    - `entryDialogFeedback.ts` takes the four presses with their periods; what else changed has come from `saveFeedback`
      since 1.2
    - The dialog's tests, `FilmPageWriteRefresh.test.tsx`, the tracking journey's test and `tracking-journey.spec.ts`
      take the new words, and those that show a notice failed on the old ones

- [x] **1.6 A notice stays 8 seconds with a button or an error, and 4 without — R4**

    **Goal:** How long a notice stays follows its button, not how many things changed.

    - [x] **1.6.a Change the tests**
        - A notice with "Undo" stays 8 seconds after one change as after several, and an Undo's own notice stays 4,
          however many lists it changed: these failed on the old times. So did a log's notice, and one saved mark's from
          the log dialog, in `entryDialogFeedback.test.tsx`, which is new
        - What already held is now checked too: 8 seconds with "Don't restore", for a refused Watched, for a log that
          can't be deleted and for a review changed elsewhere; 4 for a second press or an edited entry with no button.
          A film's failed Undo still waits to be closed
        - The clock those tests run by hand is one helper, `toastClock.ts`

    - [x] **1.6.b Set the times where the notices are raised**
        - `durationFor` is gone. `useUserMovieState.ts` and `entryDialogFeedback.ts` give `buttonNoticeDuration`, 8
          seconds, to a notice with a button and leave the rest to the notices' own times
        - `toaster.tsx` isn't edited, and what pauses a notice's time stays as it is

- [x] **1.7 Check a press shows its short notice — R1, R2** (`tracking-journey.spec.ts`, `list-order.spec.ts`,
  `rating-selection.spec.ts`)

    **Goal:** The phase's exit criterion is shown in a browser, on the code as it stands.

    - `list-order.spec.ts` marks a Next Up film Watched and puts it back with Undo, the exit criterion's case; it was
      seen to fail on the old words
    - On the code of 1.6 the three specs pass, with `retried-log.spec.ts`, `edited-log.spec.ts` and
      `entry-like.spec.ts`, which read the notices of 1.4 to 1.6: 48 cases. `add-to-next-up.spec.ts` and
      `home-watchlist.spec.ts` pass on the code of 1.3, whose notices they read
    - The backend's `user_movie_data` tests pass on the code of 1.4: 737

### **Phase 2:** Text sizes hold where nothing waits

_Mode:_ `replication` — closes on every fix that waits for nothing holding where it broke.

**Note:** Waits for nothing, but for 2.3, which builds on the touch menu 1.1 reads. 2.1 is the pilot: the first browser
spec at a text size, with the first row it proves.
Each later row's case is written first, fails at the size and width R18 names, and passes with its fix.

- [x] **2.1 Browser specs set the browser's own text size, and Arrange's rows hold at it — R18, R44**

    **Goal:** A spec can run at any text size from 12px to 24px with the breakpoints moving as they do for a visitor,
    and a title in Arrange keeps its room at the largest.

    - [x] **2.1.a Add the text-size helper in `frontend/e2e/text-size.ts`, and a first spec `text-size.spec.ts`**
        - `atTextSizes(16, 24)` gives one `test` per size, each extending `fixtures.ts`'s with Chromium's
          `--blink-settings=defaultFontSize={size}` at launch. A sized case skips in WebKit, in Firefox and on staging
        - Playwright gives Chromium its mouse through the same flag, and a second one replaces it whole. The helper
          repeats the mouse's settings: without them a machine with no mouse reports a pointer that can't hover, and
          every sized case takes the touch layout
        - `VITEST_EXTRA_TEXT_SIZE=12` adds a size for one run. It carries that prefix because the runner forwards only
          names it knows; a run with 12px added passed
        - The spec proves the helper first: the top bar turns wide at 64 times the text size, 1536px at 24px and 768px
          at 12px, and not one pixel sooner

    - [x] **2.1.b Write the case for Arrange's rows**
        - At 20px and 24px text, at 320px and 390px: each title keeps its lines and never lies over the next row, every
          row is the same height, and a drag still lands a film one place on
        - The cases failed first

    - [x] **2.1.c Give the title a line above the controls where a row is too narrow for both**
        - `ArrangeMovieListDialog.tsx`: in a list under 15rem wide the title goes above the controls. The list's own
          width decides, so every row changes together, as `useDragOrder` needs
        - The poster goes up beside the title there: at 24px text and 320px it has no room among the controls either
        - `list-order.spec.ts` passes as well as the two component tests

- [x] **2.2 The Library's heading, filters, sort menu and "Add a film" hold — R18**

    **Goal:** At every text size the Library's filters and its sort menu stay inside the window, and the menu's
    choice can be read whole.

    - [x] **2.2.a Write the cases in `text-size.spec.ts`**
        - The Watched heading at 12, 14, 16, 20 and 24px, and with WCAG's text spacing at 16px, at 1280px, 390px and
          320px: the controls stay inside the window and apart, the sort menu has its own line on a phone, and "Date
          added: newest" shows whole. The open menu and its options stay inside the window too
        - "Add a film" beside Favorites' heading at 24px and 320px ends inside the window
        - Each failed first: at 390px and 16px the menu's choice was already cut by 97px

    - [x] **2.2.b Fix the heading and the menu**
        - `LibraryGrid.tsx`: the heading's row wraps, and below `md` the sort menu takes its own line, at its right end.
          The Watchlist's "Later" heading is the same code and follows
        - `LibrarySortSelect.tsx`: the trigger is as wide as its text needs, and from `md` up never under the old 13rem,
          so a wide window looks as it did. The open list is never wider than the room it has
        - `OrderedListPicker.tsx`: Arrange and the add button wrap; at 24px and 320px the add button goes under Arrange.
          `OrderedMovieRow.tsx` needed no change

- [x] **2.3 A card's touch menu wraps to two rows — R18**

    **Goal:** "Log" is never cut off in a card's touch menu.

    - The case in `text-size.spec.ts`, at 16, 20 and 24px text and 320px wide: every item is whole and inside the menu,
      with "Add to Next Up" under the rest; the four are in one row at 16px and in two at 24px
    - At 20px the four still fit one row, with little to spare, so nothing was cut there and that case couldn't fail
      first. The row breaks from 21px: a run with that size added failed, as 24px did, with "Log" 8px and 43px past
      the menu
    - `MovieCardActions.tsx`: the row of Watched, Like, Watchlist and Log wraps where the four don't fit, which puts
      "Log" alone and centered on the second row
    - ADR-061's one row of marks is superseded in part by ADR-071 (5.7)

- [x] **2.4 Home's large card grows with the text — R18**

    **Goal:** A title on Home's large card is never clipped at its first line or run into itself, at any text size.

    - [x] **2.4.a Write the cases**
        - `home-watchlist-panel.spec.ts`, at 12, 16, 20 and 24px text: a title of three lines at 16px shows whole, with
          its lines apart; the card is 260px tall, or 320px from `lg`, up to 16px text, and taller above it
        - The spec's case for a title past its limit now has the first lines whole and the cut at the end
        - Each failed first but the one at 16px, where today's card already holds

    - [x] **2.4.b Size the card and its title by the text**
        - `LargeFilmCard.tsx`: the height is the larger of today's 260px or 320px and 16.25rem or 20rem, and the line
          spacing follows the text at the same ratio. The title is cut by its line limit, so a cut title now ends in
          "…"; the box that cut its first lines is gone
        - ADR-062's fixed height is superseded in part by ADR-072 (8.4)

- [x] **2.5 History's rows hold, and a change's title stays beside its picture — R18, R19, R33**

    **Goal:** In History nothing runs off a phone's edge at large text, and a film's title in a change reads under
    what was done to it, beside its picture.

    - [x] **2.5.a Write the cases in `text-size.spec.ts` and `library.spec.ts`**
        - An entry with a title of one long word at 16px and 320px, and at 20px, where the day takes its own line
        - A group's eight posters, its button and a change's long word at 20px and 24px, at 320px and 390px
        - A change with a long title, at 390px and 1280px, and at 12px text a film's link in an entry and in a change
        - Each failed first

    - [x] **2.5.b Fix the rows**
        - `HistoryEntryRow.tsx`: the day takes its own line where the film would have less than 12rem beside it. A long
          word breaks, and the stars wrap
        - `HistoryChangesRow.tsx`: the picture sits beside a column of its label, then its title and stars, so a change
          is two lines tall. The strip wraps, and the day moves as it does for an entry: with the strip wrapped alone,
          "Show all 8" still ran off the row at 24px and 320px
        - Both rows' links are at least 24px tall

- [x] **2.6 Text set in pixels follows the setting — R17**

    **Goal:** No text on the site ignores the visitor's text size, but the lines under a poster.

    - [x] **2.6.a Write the cases**
        - `text-size.spec.ts`: the text of the sign-in forms and the password reset card, the score on a film's page, a
          place number, the Library's sort menu and the credit on Home's top film, at 16px and 24px
        - `field-text.spec.ts`: with touch, a field's own text is 16px at 12px text and 24px at 24px
        - `text-size.spec.ts`, for each page with a form: at 24px and 320px no error lies over anything, and at 16px and
          390px a one-line error moves nothing
        - The cases failed first but three that hold today: the sizes at 16px, a touch field at 24px, and one-line
          errors at 16px, which were seen to fail with the error's reserved line taken out

    - [x] **2.6.b Give each a size that follows the setting**
        - `Login.tsx`, `Register.tsx`, `ForgotPassword.tsx`, `MovieUserScore.tsx`, `OrderedMovieRow.tsx`,
          `HeroCredit.tsx` and `LibrarySortSelect.tsx`, whose size is its own and not Explore's. Under a card the score
          keeps its pixels (ADR-061)
        - `FormField.tsx`: the 80px box and the error drawn out of the flow are gone. A row under the field always holds
          one line of error, which follows the text size; a longer error, or one that doesn't fit beside "Forgot
          password?", moves what follows down
        - `theme/touch-field-text.ts`: the larger of the text size and 16px. A text area's lines keep 20px there
        - Sign in's Google and GitHub buttons ran past their edges at 24px and 320px, and stack where they don't fit

- [x] **2.7 Links and buttons that wait for nothing are 24px tall at small text — R19**

    **Goal:** At 12px and 14px text every link and button outside running text that this phase can reach is at least
    24px tall.

    - The case in `text-size.spec.ts`, at 12px and 14px text, failed first: the title of Home's top film, "Forgot
      password?", the catalog's tabs, a film in Recently watched, a place number on a poster, "Explore films" on an
      empty list and signed-out Home's "Sign in"
    - Each has a least height of 24px (`HeroCredit.tsx`, `Login.tsx`, `CatalogWindowTabs.tsx`, `RecentlyWatched.tsx`,
      `OrderedMovieRow.tsx`, `FilmPageContent.tsx`, `HomeHero.tsx`) and looks as it did at 16px
    - Two more of the same kind take it and are in the case: "Back to sign in" on the password reset card
      (`ForgotPassword.tsx`) and "Explore films" on an empty History (`LibraryHistory.tsx`)
    - The wide bar's links, "See all", a notice's close button, the footer's links and the site's name wait for their
      merges (4.5, 6.3, 7.7)

### **Phase 3:** Dialogs, loading and the flaws that wait for nothing

_Exit criterion:_ each row of R18's table that waits for nothing holds in its browser spec at a size and width where
it broke, and on a 320×640 phone the log dialog keeps 16px from every edge of the window.

**Note:** Waits for nothing, but for 3.6, as 2.3 does, and for 3.12, which checks both.

- [x] **3.1 A small control can take a larger press than it looks, in Arrange and under "Forgot password?" — R21,
  R22**

    **Goal:** One shared style lets a control keep its look and take a finger's press over a larger area, proven on
    the two places that need it first.

    - [x] **3.1.a Write the cases in a new `press-areas.spec.ts`**
        - With touch at 390px, 320px and 1600px, at 12px and 16px text: Arrange's remove button and drag handle each take
          40px across and 48px down, their centers at least 40px apart, with a press between them reaching the nearer
          one; "Forgot password?" takes a press 24px below its center, and the field above keeps its own
        - With a mouse the link's larger press is there at 1023px and gone at 1024px
        - A browser moves a tap to a nearby control by itself, so near an edge the cases read what is under the point
        - All five failed first, and again with the cut-back sides and the limit at `lg` taken out. At 16px the link's
          case stopped at an earlier check, so its press was seen to miss by hand

    - [x] **3.1.b Add the style beside `touchTarget` in `frontend/src/theme/touch-target.ts`**
        - `pressArea()` puts an invisible layer on a control, reaching 24px from its center each way and never less than
          the control itself. A side is cut back with a length from the center, half the distance to a nearer neighbor's
        - `ArrangeMovieListDialog.tsx`: both controls are cut back between them. At 12px text the handle stands 10px
          further off, which keeps the centers 40px apart; at 16px nothing drawn changes
        - `Login.tsx`: the link's area grows downward only
        - `touchTarget` itself stays 3rem until 8.1

- [x] **3.2 A phone's dialogs have room around them — R18, R23, R24**

    **Goal:** On a phone the log dialog and the four small dialogs sit 16px clear of every edge, as tall as what they
    hold, and their top edge stays put while they are open.

    - [x] **3.2.a Write the cases in a new `phone-dialogs.spec.ts`**
        - Each dialog in each of its states, "Still saving your review" and the password form's longest messages among
          them, at 16px and 24px text in windows of 320×640 and 390×844: its room, its height, its held top edge, its
          buttons, and every control reached by scrolling. The states are the two dialogs' own (`VerificationState`,
          `ResetState`), and one added to either gets a case here
        - At 820px and 16px text each dialog keeps the size and place it had, pinned from a run of the old code
        - The page is blurred by 4px behind each dialog and behind Arrange, and sharp behind a phone's film pop-up
        - Finished email and password dialogs close after 1.5 seconds, too soon to be read, so the spec stretches a
          timer of exactly that length
        - 17 of 20 failed first. The three at 820px and behind the pop-up, which hold today, were seen to fail with the
          phone's layout, and with the blur, put where they don't belong

    - [x] **3.2.b Give the five dialogs one phone layout**
        - `components/core/DialogFrame.tsx` is the one shared thing: the backdrop, the place and the box, used by
          `EntryDialogHost.tsx`, `DeleteEntryConfirmation.tsx`, `EmailVerificationDialog.tsx` and
          `PasswordResetDialog.tsx`
        - Below `md` the top edge is measured once, as the dialog opens. When the dialog grows past the window's foot,
          the room above it gives way first, and then its body scrolls
        - The blur is the dialog backdrop's in `theme/recipes/dialog.ts`. Arrange is a drawer on a phone and takes it
          itself; the film pop-up's drawer doesn't
        - Arrange still fills a phone (ADR-056)

    - [x] **3.2.c Checks:** `tracking-journey.spec.ts`, `retried-log.spec.ts`, `sign-in.spec.ts` and `sign-up.spec.ts`
      pass, with their scans

- [x] **3.3 The log dialog's form holds at every text size, with stars a finger can press — R18, R22, R34**

    **Goal:** In the log dialog each star takes a 48px press, nothing is cut off at 24px text on a 320px phone, and a
    review can be read as it is written.

    - [x] **3.3.a Write the cases**
        - `press-areas.spec.ts`, with touch at 320px, at 12px and 16px text: the stars are drawn at 40px on a line of
          their own, each takes a press over 48px with both halves setting their value, and the five take 240px of the
          form's 256px; the checkboxes and the switch take a press 36px down over their whole width
        - `text-size.spec.ts`, at 20px and 24px text on a phone: Rewatch drops under the date, Clear stands on
          "Rating"'s line, "Change" drops under the film's title, and each is inside the dialog. At 16px and 390px the
          first star starts level with the labels, and Rewatch is centered on the date's field
        - `phone-dialogs.spec.ts`: the review's box is four lines tall, grows to ten, then scrolls; "Saving…" leaves
          Cancel in the dialog; and the log dialog's pinned heights at 820px follow the new form, 626px with a date
          where it was 538px
        - Signing in and opening a film's log moved to `film-log-fixture.ts`, which three specs use
        - Each failed first but one: that the last line stays in view as it is typed was only seen to pass. The
          checkboxes' and the switch's press was seen to fail with their area taken out

    - [x] **3.3.b Lay the form out**
        - `EntryFormFields.tsx`: Clear stands beside "Rating", with the stars on the next line. That first line keeps
          Clear's height when Clear is gone, so the stars don't move under a finger. Tab still reaches the stars first
        - The review's box grows by CSS alone, so the dialog has its height as it is placed. An older browser gets four
          lines that scroll
        - `EntryForm.tsx`: "Change" drops only where the title's longest word leaves it no room. Cancel and Save wrap too:
          at 24px text on a 320px phone "Saving…" pushed Cancel out of the window
        - The stars' drawn size and press are the log dialog's own; the film panel's and the pop-up's wait for 5.4 and
          5.5

- [x] **3.4 The Watchlist and the Library show loading cards from the first moment — R25**

    **Goal:** Neither page is blank while its ranked list is first read, and the ranked row still never waits for the
    grid.

    - [x] **3.4.a Write tests in `LibraryGrid.test.tsx`, `Watchlist.test.tsx` and `LibraryFilms.test.tsx`**
        - With the ranked list's first read held, both pages show "Loading films", even once the grid's own films have
          been read; with the grid's read held, the ranked row shows above the loading cards; the films show last. Four
          cases, all failing first

    - [x] **3.4.b Show the loading cards while `waitForFirstLoad` holds**
        - `LibraryGrid.tsx` returned an empty box while it waited. It returns the same `GridSkeletonLoader`, in the same
          status, that the grid's own read shows

    - [x] **3.4.c Measure the ranked row's first draw again**
        - The median is 1,034ms (981, 1,042, 1,034, 1,011 and 1,067) on the code as Phase 3 leaves it, under the 1,100ms
          that would have stopped the task. A second five gave 994ms
        - Measured as R25 gives it: from Next Up's answer until a row of 100 films, its films in view whole, and the grid
          of 20 under it are drawn; a production build in Chromium slowed four times, alone on desktop-wsl, each run in
          a fresh browser context
        - The loading cards add nothing. Measured as they were built, in one run, the build with them gave 1,048ms and
          1,033ms, and the one without 1,086ms and 1,038ms. The last count, 997ms, was taken on an earlier build
        - The script is written again and stays out of the repository (R44). 8.7 runs it again

- [x] **3.5 The Library's Liked and Rated take the filter's two colors — R14**

    **Goal:** A filter that is on is gold with a gold edge, one that is off is quiet, and turning one on or off moves
    nothing.

    - [x] **3.5.a Write tests**
        - A new `button-selected.test.tsx` compares computed colors with the tokens': on, off, and a subtle button given
          no `selected`, which keeps today's look
        - `library.spec.ts`: Liked and Rated keep their size and place on and off, only one that is off deepens under
          the pointer, and "Clear filters" keeps its own hover
        - On and off failed first on the old colors. What held already was seen to fail with a 2px edge and the old
          default put back

    - [x] **3.5.b Change the shared selected style in `frontend/src/theme/recipes/button.ts`**
        - The default for `selected` is gone, and the two fills apply only to a button given it. The gold edge sets a
          color alone: every button already has a clear edge as wide
        - `button-subtle-selected` and `on-button-subtle-selected` are read by no component now. They stay defined until
          7.8, which takes them out with their contrast pairs; no token is new. An example in
          `frontend/src/theme/color/types.ts` still names one, and goes with them
        - `FilmPanel.tsx` passes `selected` to its three marks, so their tiles take these colors until 5.1 gives them
          circles, and "Log" beside them keeps the old fill. `PersonFilms.tsx` passes it too, so a person's role filters
          have the colors already; 7.2 adds their browser case
        - The theme page follows: its examples, with one that can't be selected, and its palette buttons, which take
          `selected` in place of the two tokens

- [x] **3.6 A card's touch menu lines up with its own poster — R32**

    **Goal:** A touch menu opens from its own film's edge, not from wherever it fits.

    - The cases in `card-touch.spec.ts`: the poster's left edge on a card with room to its right, at 390px and 320px; its
      right edge in the last column, at 390px, 320px and 820px; and on Home a middle card whose menu fits from neither
      edge, which the case checks before the press
    - The left edges and the middle card failed first. The right edge held already, and was seen to fail with the menu's
      fallback taken out. 820px is there because a phone's margin is as wide as the room a menu keeps, which hides a
      lost fallback
    - `MovieCardActions.tsx`: the menu is placed under its button but between the poster's edges, and the library's own
      placing does the rest: the left edge, then the right, then only the move that staying in the window takes
    - `card-menu-scroll.spec.ts` passes

- [x] **3.7 The sign-in forms carry their headings and name their fields — R35, R41**

    **Goal:** A password manager fills Sign in, Register, "Forgot password?" and the password dialog, and each card
    says what it is.

    - [x] **3.7.a Change the tests in `Login.test.tsx`, `Register.test.tsx`, `ForgotPassword.test.tsx` and
      `FormField.test.tsx`**
        - "Sign in" and "Create an account" are each the page's one `h1`, shown at the top of the form in the card
        - Each field's `autocomplete`: `username` and `current-password` on Sign in; `email`, `username` and
          `new-password` on Register; `email` on "Forgot password?"; `new-password` on both of the password dialog's
        - A username or email field has `autocapitalize="none"`, `autocorrect="off"` and no spelling check, and any
          other field keeps the browser's own
        - Nine tests failed first

    - [x] **3.7.b Move the headings and name the fields**
        - `Login.tsx` and `Register.tsx` draw their headings as the form's first line, in the style of
          `ForgotPassword.tsx`'s
        - `FormField.tsx` turns off a phone's typing help itself for a field whose `autocomplete` is `username` or
          `email`, so a form can't leave the hints out
        - `sign-in.spec.ts` and `sign-up.spec.ts` pass, with their scans

- [x] **3.8 Recently watched and Most anticipated take two columns — R36, R37**

    **Goal:** From `md` up Home's two lists use the width they have.

    - `RecentlyWatched.tsx`: two columns from `md` up, newest first, read across. Each viewing keeps its own bottom
      line, and the lines in a row sit level
    - `ReleaseCalendar.tsx`: two columns of weeks from `md` to `lg`, where it had one
    - A new case in `home-watchlist.spec.ts` checks the columns at 820px and 1280px, and failed first on the viewings.
      The weeks' columns were seen to fail apart from it, with the change taken out. `ReleaseCalendar.test.tsx` now
      checks the weeks' order, as `RecentlyWatched.test.tsx` did the viewings'; each was seen to fail on a reversed list

- [x] **3.9 Explore and Search say what failed, and the 404 breaks evenly — R40, R42**

    **Goal:** A grid that fails says so in the notices' voice, and no word of the 404 message stands alone.

    - The tests that pin `GridErrorState`'s words changed first, two checks that its button is gone among them: nine
      failed, and so did both cases of `refused-page-paging.spec.ts`
    - `GridErrorState.tsx`: "Couldn't load these films." in place of the error's own text, and "Try again" for "Retry".
      The two grids and `useInfiniteMovies.ts` no longer pass the error along, since nothing shows it
    - `NotFound.tsx`: the message's lines are balanced. At 1280px "moved." stood alone on the last line; the two lines
      are now 285px and 219px. At 390px that address already broke evenly, and a shorter one now does too

- [x] **3.10 The pages, dialogs and notices use one set of words — R43**

    **Goal:** Nothing outside the legal pages says "login", "register" or "movie", and every label is in sentence
    case.

    - [x] **3.10.a Change the tests and the browser helpers that pin the old words**
        - Every test, helper and browser spec that found a control, a notice or a heading by the old words takes the new
          ones: 110 tests failed first
        - Two checks would have passed or failed for the wrong reason and changed shape: Register's progress is counted
          once, since its button now says the words the check looked for elsewhere, and `phone-width.spec.ts` finds
          Search's heading by its new words

    - [x] **3.10.b Change the words**
        - "Sign in", "sign out" and "Create account": `Login.tsx` (its buttons, its five notices and its link to
          Register), `Register.tsx`, `ForgotPassword.tsx`, `EmailVerificationDialog.tsx`, `PasswordResetDialog.tsx`,
          `BaseLayout.tsx`, `useAuth.ts` and `useOAuthFlow.ts`. Each keeps the rest of its sentence
        - `useAuth.ts`'s "Registration failed", shown when the server gives no reason, is "Account creation failed"
        - Sentence case for every label, heading and button outside `pages/legal` and `pages/dev`, the crash page's
          (`ErrorBoundary.tsx`), Search's heading, and the score chip's and the TMDB logo's names among them
        - "Film": `GridEmptyState.tsx` says "No films match your filters." over "Try fewer or different filters.", and
          the loading card's placeholder title (`gridConstants.ts`) follows
        - Kept: Explore's filters, "TV Movie", addresses, "Logged", and "Back to Results", whose last word is also the
          place's name, shown alone beside the arrow. `TestLogin.tsx` is a page for development and keeps its words
        - The film's and a person's page wait for 7.4

- [x] **3.11 Register's alert sits in its card, and Sign in's keeps its text in its column — R18**

    **Goal:** After a refused sign-up, the alert shows whole above the form at every width, and covers no field.
    Sign in's alert with "Resend verification" keeps its message clear of the close button and its button in the
    window.

    - `Register.test.tsx`: the alert is inside the card, before the form. `text-size.spec.ts`, at 16px and 24px text at
      320px and 390px, with the server's two refusals in its own words: the alert and its close button are inside the
      window, it lies over nothing, and no letter of its message lies under the close button
    - `text-size.spec.ts` again, for a sign-in with an address not yet verified, at 20px text at 375px and at 24px at
      390px and 320px: no letter under the close button, the message inside the alert, and "Resend verification" with
      its words inside the window
    - Each failed first. The letters' check failed once more with the alert in its card, at 24px and 320px
    - `Register.tsx` draws the alert as the card's first child, as `Login.tsx` and `ForgotPassword.tsx` do, and the form
      moves down for it. It is now 400px wide on a wide window, as Sign in's is
    - `FloatingAlert.tsx`: a word too long for its line breaks, the column keeps to its width, and the action button's
      words wrap. From 21px text in a window under 375px wide the button can still pass the alert's edge, by up to 49px,
      which is left (R18)
    - `FloatingAlertContainer` had no other user and is gone, and `strategy-component-styling.md` follows in 8.5
    - `sign-up.spec.ts` passes, with its scan

- [x] **3.12 Check the fixes of Phases 2 and 3 hold — R18, R23** (`text-size.spec.ts`, `press-areas.spec.ts`,
  `phone-dialogs.spec.ts`, `card-touch.spec.ts`, `library.spec.ts`, `home-watchlist.spec.ts`,
  `home-watchlist-panel.spec.ts`)

    **Goal:** The segment's exit criterion is shown in a browser, on the code as it stands.

    - On the code as 3.3 left it, the seven specs passed in one run with `tracking-journey.spec.ts`,
      `retried-log.spec.ts` and `rating-selection.spec.ts`, which the log dialog feeds: 145 of 145
    - `phone-dialogs.spec.ts` also passed at 12px text (7) and at 20px (10), for criterion 8; 8.7 repeats it on the final
      code

### **Phase 4:** A notice fits its window and can be reached by keyboard

_Mode:_ `slice` — closes on an Undo reached and pressed by keyboard with its dialog still open.

_Exit criterion:_ in Arrange at 390px, in Chromium, WebKit and Firefox, two films are removed by Enter, Tab reaches the
second one's Undo with the dialog open, and pressing it returns focus to the control it came from.

**Note:** Waits for the bottom bar on `main`, and for Phases 1 to 3. 4.2 and 4.3 come first because § 6 of the PRD
says what gives way if they can't hold in a browser: D10 reopens for that browser, and nothing here works around it.

- [x] **4.1 Read what the bottom bar leaves — R47**

    **Goal:** Phases 4 to 6 build on the bar as it merged, not as it stood when these tasks were written.

    - [x] **4.1.a Bring `main` in, with the bar on it**
        - `main` at `047d67e8`, with the bar (#376) and its follow-ups. Two files conflicted. `page-geometry.ts` keeps
          both sides' helpers; `phone-width.spec.ts` is the bar's, since the cases 3.10 changed there moved to
          `phone-top-bar.spec.ts`
        - The search for the old words found five the bar's specs still had, now changed in `login.ts`,
          `phone-top-bar.spec.ts`, `phone-bottom-bar.spec.ts` and `phone-notices.spec.ts`: beside the ones this task
          named, "Failed to update watchlist" and "Failed to save changes"
        - `text-size.spec.ts` found the narrow layout by the menu button the bar removed. It now looks for the bottom
          bar's link to Home
        - On the merged code: the frontend's tests, 5,406; the bar's six specs, 65; the specs 1.7 and 3.12 name, with
          `sign-in.spec.ts`, 187; and six more that both sides had changed (`card-menu-scroll`, `card-sizes`,
          `film-picker`, `field-text`, `legal-pages` and `search-suggestions`), 49

    - [x] **4.1.b Read the bar's contract against § 6, and these tasks against the bar**
        - Read in Chromium at 16px, 20px and 24px text, 320px and 390px wide, signed out and in. "Sign in" and the
          account button are whole in the top row at each
        - No page a visitor gets is wider than its window. At 24px and 320px a development build's page is, by the
          footer's row of debug links, which a production build leaves out: 7.1's and 8.7's readings pass over that row
        - A notice rests 12px above the bar, or above back to top, at each size. Back to top is 3rem square, 24px from
          the right, and `shellMotion` is 240ms
        - For 6.1: the account menu is already inside the window at each size, and "Sign out" is 32px tall at 16px text,
          40px at 20px and 48px at 24px
        - For 6.7: back to top's new place covers "Watchlist" and leaves "Review or log" clear at 360px, 410px, 640px
          and 800px, as that task has it
        - 4.2 to 6.8 hold against the merged files but for 4.6. The bar's `phone-notices.spec.ts` has a case, "the
          newest of more notices than fit shows whole", that expects three earlier notices to stay in a window 300px
          tall, where R5 has the oldest leave

- [x] **4.2 An open dialog lets the keyboard into the notices — R7, R9**

    **Goal:** In Arrange and in a phone's film pop-up, Tab reaches a notice's button and comes back, with the dialog
    still open and focus never lost.

    - [x] **4.2.a Write the cases in a new `notice-keyboard.spec.ts`**
        - Arrange at 390px and 1280px, and the film pop-up at 390px: Tab and Shift+Tab through the notices, Escape, Undo,
          closing a failed Undo's notice, a film that leaves meanwhile, the last film's removal closing Arrange, and
          the window widening from the pop-up. A notice is a stop itself, as on any page, before its buttons
        - Escape in a notice leaves it showing, so its Undo isn't lost
        - The mouse, touch, tablet and log dialog cases passed before the change and after

    - [x] **4.2.b Open the two dialogs' focus to the notices, and take over the library's focus moves**
        - `useNoticeFocus` (`frontend/src/components/core/useNoticeFocus.ts`), used by `ArrangeMovieListDialog.tsx` and
          the sheet in `FilmControlsPopup.tsx`. The dialogs' own trap is off; one `@zag-js/focus-trap`, declared at
          1.47.0, holds the dialog's content and the notices at the window's foot. `PriorityToaster` stays outside
        - No timer and no counted frame decides where focus goes: the hook answers the library's own moves inside the
          same focus event, and enters the notices from no control, so the library has none to send focus back to
        - A press on a notice sends focus straight back to the dialog's control, as the dialog's own trap did (R7)
        - `noticeOrigin` is the control a notice's focus came from. `useMovieListVisibility` takes it as an option, so
          the poster rows behave as before; `FilmPanel` counts it as the pop-up's
        - One line in `WatchlistArrange.test.tsx` now waits for the dialog to go. It read the page between the dialog
          closing and leaving
        - `notice-keyboard.spec.ts` passes in Chromium, WebKit and Firefox, 17 cases each. Of the specs that open either
          dialog, one case fails, `movie-detail.spec.ts`'s on Log's fill beside the marks', which 3.5 changed and 5.1
          settles

- [x] **4.3 After a removal in Arrange, Undo is one Tab away — R8**

    **Goal:** A keyboard user can remove several films in a row and still reach the last removal's Undo in one Tab.

    - [x] **4.3.a Write the cases in `notice-keyboard.spec.ts`**
        - Seven cases, each at 390px and 1280px: two removals in a row; Tab and Shift+Tab around the button; focus moved
          elsewhere; the bottom film with an older notice showing; the list's next read held, for less and for longer
          than the notice stays; another film's notice arriving in between; "Don't restore", and a notice with no
          button; the last film's removal
        - `useUserMovieState.test.tsx`: a save given an id shows its own notice under it. The server's notice keeps its
          own id when it fails a save (a 500), and a refused save (a 429) shows the save's alone
        - The last film's notice was reached on the page before the change too, so that case only holds it

    - [x] **4.3.b Put the removal's notice next in the Tab order**
        - `useNoticeFocus` pairs a control with a notice's id (`noticeNext`): Tab from the control goes to that notice's
          button, and on from there as it would from the control. The notice is looked up by id at the moment of the
          Tab, so one that has gone, is leaving or has no button is passed over
        - A save can carry the id its own notice takes (`noticeId`), and `ArrangeRemoval` gives one
        - Only a removal by keyboard is paired, since a mouse changes nothing (R7)
        - Removing the next film ends the pairing at once. Until that film's row goes, Tab works as 4.2 has it, so it
          never reaches the Undo of the film before

    - [x] **4.3.c Checks:** `notice-keyboard.spec.ts` passes in Chromium, WebKit and Firefox, 31 cases each, so D10
      holds in all three

- [x] **4.4 A notice reads as one line, and "Undo" names its film — R1, R2**

    **Goal:** The press and what else changed run on as one line of text, and a screen reader hears which film each
    Undo is for.

    - [x] **4.4.a Write tests**
        - A new `toaster.test.tsx`: title and description are one run of text, the title bold; a title alone is
          unchanged, before and after
        - `useUserMovieState.feedback.test.tsx`, `OrderedListPicker.add.integration.test.tsx` and
          `EntryDialogHost.feedback.test.tsx`: the button's name is "Undo, {title}" and its visible word stays "Undo",
          also once the field or dialog that raised it has gone; "Don't restore" and "Try again" keep their names
        - Every lookup of the whole name "Undo" takes its film's title. `add-to-next-up.spec.ts` had one too, beside
          the two specs named here. A check that no Undo shows looks for any name that starts with it, so it can't
          pass on the old one

    - [x] **4.4.b Draw the line and name the button**
        - `renderToast` puts both parts in one block of running text, at one line height; an action takes an optional
          `name`
        - `title` is optional on a save's variables. `useUserMovieState` takes it as a third argument, `saveWithResult`
          takes the film in place of its id, and `EntrySavedResult` carries it to the log dialog's own notice.
          `undoName` (`saveFeedback.ts`) words it for all of them

- [x] **4.5 A notice is as wide as its window allows — R3, R18, R19**

    **Goal:** No notice runs past a window's side, and its button never squeezes its text.

    - [x] **4.5.a Write the cases**
        - A new `notice-fit.spec.ts`, and `toast.test.tsx` for the recipe, as planned. A notice already kept to its
          window's width, and to criterion 1's lines, once the bar had merged: those cases were shown to fail with the
          part that does it taken out

    - [x] **4.5.b Reshape the notice**
        - The text and its button share a row that wraps. "Undo" leaves the text at least 9rem beside it or drops under
          it; any other button always stands under it. The recipe has no least width, and the button's border is one
          color
        - The close button lay over the end of the text. It has a column of its own in the same corner, at least 24px
          each way
        - At 24px text and 320px "Don't restore" is a few pixels wider than the text's column. It stays inside the notice

- [x] **4.6 Notices share half the window, and the oldest leaves first — R5**

    **Goal:** However many notices arrive, the newest shows whole and the stack never takes more than half the window
    unless it must.

    - [x] **4.6.a Write the cases in `notice-fit.spec.ts`**
        - The five windows at 16px and 24px text, short notices that all stay, a focused notice that leaves, one that
          waits to be closed, the page's top and foot apart, and a window too short for the newest, at 24px text. The
          spec reads a notice's place once it has come to rest
        - `toaster.test.tsx`: a 25th notice shows at once. `session.test.tsx` relied on the library's limit and changed
        - The bar's case, "the newest of more notices than fit shows whole": half of a window 300px tall holds one or
          two of its notices, so neither of its counts of three could stay. It expects the newest whole and a stack of at
          most 150px

    - [x] **4.6.b Let the oldest go as another arrives**
        - `Toaster` and `PriorityToaster` each make room in their own group as a notice arrives, and both stores set the
          library's limit out of the way
        - Room is made only on an arrival (R5): turning a phone sideways dismisses nothing until the next notice

- [x] **4.7 In a wide window notices rest at the window's foot — R6**

    **Goal:** From `lg` up a notice sits 24px above the window's foot, with no room kept for a footer that isn't there.

    - `toaster.tsx`: 24px, or 12px above back to top while that shows. Below `lg`, and at the top of the page, places are
      as they were
    - `phone-notices.spec.ts`'s line and a helper in `rating-selection.spec.ts` take the 24px

- [x] **4.8 Record what a notice says, how long it stays and how the keyboard reaches it — R45**

    **Goal:** ADR-073 reads `Proposed` and carries D8, D9 and D10 with the alternatives § 8 gives.

    - `adr-073-say-what-a-press-did-in-one-line-and-let-the-keyboard-reach-it.md`. It supersedes in part ADR-048, ADR-054
      and ADR-068; their status lines are edited in 8.4

- [x] **4.9 Check the way to a notice and back in three browsers — R44** (`notice-keyboard.spec.ts` in Chromium,
  then `--browser=webkit` and `--browser=firefox`; `notice-fit.spec.ts` in Chromium)

    **Goal:** The phase's exit criterion is shown in all three browsers before anything else is built on D10.

    - On the phase's finished code `notice-keyboard.spec.ts` passed in Chromium, WebKit and Firefox, 31 cases each. In
      Arrange at 390px two films are removed by Enter, Tab reaches the second one's Undo with the dialog open, and
      pressing it returns focus to the control it came from
    - `notice-fit.spec.ts` passed in Chromium at 16px, 20px and 24px text, and again with 12px and with 20px added to its
      sized cases
    - Phases 5 and 6 were drafted beside this phase and landed after this check. None of their code rests on D10

### **Phase 5:** What is on stands out from what is off

_Mode:_ `slice` — closes on a film's marks and stars reading on and off at a glance.

_Exit criterion:_ on a rated film, the film panel at 1280px and the film pop-up at 390px show Watched as a gold eye on
its circle with no padlock, a mark that is off on a circle no stronger than 6% of the text color, and empty stars as
outlines.

**Note:** Waits for the bottom bar on `main`, and for Phases 1 to 4.

- [x] **5.1 A mark's icon sits on a circle, gold when it is on — R11, R12**

    **Goal:** On a film's page a mark that is on is the bolder one, in every palette, and each mark is still one
    button.

    - [x] **5.1.a Change the cases**
        - `movie-detail.spec.ts`: each mark's circle is 36px in the panel and 44px in the pop-up, with no tile behind it,
          and the whole button takes the press, its label included. On, off, the pointer and the focus ring as § 4 has
          them, for Log in the pop-up and in a card's touch menu too
        - `film-log-fixture.ts` serves a rated film for the specs that need one

    - [x] **5.1.b Give `ActionCircle` a size, and use it in the panel and the pop-up**
        - `ActionCircle` takes a size, and a button's circle deepens under the pointer while its mark is off. The touch
          menu keeps its own highlight, and "Add to Next Up"'s button its look
        - Log now has the marks' circle, which settles the case 3.5 left failing (4.2.b)

- [x] **5.2 Watched keeps its eye when it can't be turned off — R10**

    **Goal:** A rated or logged film's Watched reads as on, and says why it stays on when pressed.

    - [x] **5.2.a Change the tests in `FilmPanel.test.tsx`, `MovieCardControls.test.tsx` and
      `MovieCardTouchMarks.test.tsx`**
        - The locked Watched shows the filled eye at full strength, with no padlock and no hover effect. Pressed on a
          film's page it says "Rated or logged films stay watched."; on a card's hover bar that is its tooltip and
          description
        - `movie-detail.spec.ts` has the phase's closing case on a rated film, in the panel at 1280px and the pop-up at
          390px

    - [x] **5.2.b Replace the padlock**
        - `WATCHED_LOCK_EXPLANATION` takes the shorter sentence, and `LuLockKeyhole` is gone from `FilmPanel.tsx` and
          `MovieCardActions.tsx`
        - While a rating is still being saved, Watched already shows its gold eye

- [x] **5.3 Marks that are on turn gold on a card's hover bar and on the pop-up's button — R13**

    **Goal:** An icon alone reads on by its color, wherever a mark has no circle.

    - `MovieCardActions.tsx`'s hover bar: on is `imdb-gold` with nothing behind it, under the pointer too; off takes
      `tertiary` there. The marks on `FilmPanel.tsx`'s pop-up button are gold beside its stars
    - Cases in `card-layout.spec.ts` and `movie-detail.spec.ts`

- [x] **5.4 Empty stars are outlines where a rating is set — R15**

    **Goal:** An empty star reads as empty in every palette, in the panel, the pop-up and the log dialog.

    - [x] **5.4.a Change the cases**
        - `rating-group.test.tsx`, `press-areas.spec.ts`, `rating-selection.spec.ts`, `movie-detail.spec.ts` and
          `FilmRating.test.tsx`, as planned. `MovieDetail.controls.test.tsx` pinned the half-strength stars and changed
          too

    - [x] **5.4.b Draw the stars**
        - `rating-group.ts` draws an empty star as an outline, `border-strong-02` in the pop-up and `border-strong-01`
          elsewhere, the log dialog included. The icon's own fill beat the recipe in a browser, where a component test
          can't see it, so the recipe clears it on the shape inside the icon and a browser case holds it
        - `FilmRating` takes one `inPopup` in place of a size and a surface. The pop-up's stars are drawn at 40px, its
          close button is level with the title, and a signed-out visitor's stars are at full strength

- [x] **5.5 The film panel's stars and "Clear rating" take their presses — R22**

    **Goal:** With touch on a wide window each of the panel's stars takes a finger, and "Clear rating" never pushes
    the pop-up sideways.

    - Cases in `press-areas.spec.ts`, at 12px and 16px text: both halves of each star with touch at 1600px, and "Clear
      rating" with a mouse at 320px, where nothing passes the pop-up's edge
    - The places of 40px by 48px apply where the pointer can't hover. With a mouse the stars stay as they were: 200px
      of stars would leave "Clear rating" no room inside the panel, where `rating-selection.spec.ts` holds it

- [x] **5.6 The pop-up's four marks wrap to two rows at large text — R18**

    **Goal:** "Watched" and "Watchlist" are never cut in the film pop-up.

    - `FilmPanel.tsx`: two rows of two where the controls have 13.75rem or less, which is what four labels as wide as
      "Watchlist" need with their gaps. Of the supported sizes only 24px text at 320px wraps; 20px at 320px and 24px
      at 390px stay in one row, whole
    - Cases in `text-size.spec.ts`, with "Add to Next Up"'s button whole on the row under them

- [x] **5.7 Record how a film's marks look on and off — R45**

    **Goal:** ADR-071 reads `Proposed` and carries D2, D11 and D14 with the alternatives § 8 gives.

    - `adr-071-turn-a-films-marks-gold-when-they-are-on.md`. It supersedes in part ADR-061, ADR-060, ADR-042 and
      ADR-012; their status lines are edited in 8.4

- [x] **5.8 Check the marks and stars on a film's page — R10 to R13, R15** (`movie-detail.spec.ts`, `rating-selection.spec.ts`,
  `tracking-journey.spec.ts`, `card-layout.spec.ts`, `card-touch.spec.ts`)

    **Goal:** The phase's exit criterion is shown in a browser, on the code as it stands.

    - The five specs passed in Chromium within one run of the whole browser suite, on the code of this phase and Phase 6
      together: 585 passed and 1 skipped, the content security policy's case, which needs the built site
    - On a rated film the panel at 1280px and the pop-up at 390px show Watched as a gold eye on its circle with no
      padlock, a mark that is off on a circle at 6% of the text color, and empty stars as outlines. Pictures of both, in
      both color modes, went with the report

### **Phase 6:** Search, landmarks and the rest that waits for the bottom bar

_Mode:_ `replication` — closes on every remaining fix in place and the whole site read at each text size.

**Note:** Waits for the bottom bar on `main`, and for Phases 1 to 5.

- [x] **6.1 The account menu stays inside the window, and "Sign out" is 48px tall — R18, R22**

    **Goal:** At 24px text on a 320px phone the account menu opens whole, and its one item takes a finger.

    - `AccountControl.tsx`: the item is at least 48px tall, in pixels so it holds at small text, and at every width,
      since R22 sets no condition
    - The menu was already inside the window (4.1.b). `text-size.spec.ts` holds it there at 20px and 24px text; the case
      was shown to fail with the menu's placing taken out. `press-areas.spec.ts` presses the item at 12px and 16px

- [x] **6.2 Explore and Search are as wide as the other pages — R18**

    **Goal:** At 20px text in a 1920px window Explore shows as many columns as the Library.

    - `MovieCollectionLayout.tsx` drops its own widths, and with them its `size` and `containerProps`, which nothing
      passed. The room it keeps for the filters stays
    - `card-sizes.spec.ts`: at 20px text and 1920px each of the three grids is 1720px wide with ten columns

- [x] **6.3 The wide bar's links and "See all" are 24px tall at small text — R19**

    **Goal:** At 12px and 14px text these links are at least 24px tall.

    - `MainNavLinks.tsx` and `FilmSection.tsx`, with a case in `text-size.spec.ts` at 1280px. They were 18px and 21px
      tall

- [x] **6.4 Search opens from its button with a short motion, and grows to 600px on a tablet — R26, R27**

    **Goal:** Below `lg` a visitor sees where the search field came from, and on a tablet it has room for a title.

    - [x] **6.4.a Write the cases**
        - `search-suggestions.spec.ts`, at 390px and 820px: focus from the first frame, the motion's start, middle and
          end, closing at once, and reduced motion. At 820px the field is 600px wide, and its suggestions fill it inside
          its border
        - `PhoneNavBar.test.tsx`'s cases for Escape and the suggestions passed unchanged

    - [x] **6.4.b Add the motion and the width**
        - `PhoneNavBar.tsx`: the row stays drawn while search is open, inert, and fades out as the field grows from the
          button's measured place. A browser without `@starting-style` opens it at once
        - The place `SearchField.tsx` is in sets its width: 600px at most below `lg`, and 300px in the wide bar as
          before. On a tablet the field stands at the bar's left edge

- [x] **6.5 A search with no results says so and offers "Search again" — R28**

    **Goal:** A failed search names the words that failed and puts the visitor back in the field with them.

    - [x] **6.5.a Write tests**
        - `GridEmptyState.test.tsx` through the Search and Explore pages, a case each in `PhoneNavBar.test.tsx` and
          `ShellProvider.test.tsx`, and "Search again" in `search-suggestions.spec.ts` at 390px, 820px and 1280px, and
          from a phone's folded bars
        - Every line that pinned the straight quotation marks takes the curly ones

    - [x] **6.5.b Build the message and the way back**
        - The shell carries the request: each top bar hands over its search with `setBarSearch`, and `searchFor` calls
          the one that shows, inside the visitor's press. `SearchField.tsx` takes `startingWords`
        - `routeConfigResolver.ts`, `SearchField.tsx`, `MoviePicker.tsx` and `OrderedListPicker.tsx` use the curly marks

- [x] **6.6 Every page has one `main` — R29**

    **Goal:** A screen reader finds each page's content as one landmark, outside the bars and the footer.

    - `BaseLayout.tsx`'s box around the page is the `main`, a page's error included; `LegalDocument.tsx`'s own is a
      plain box, and its two tests read the document's own
    - `scanPage` expects exactly one `main`, hidden ones counted, so every journey spec proves it. The whole browser
      suite ran on it. `axe-baseline.ts` stays empty

- [x] **6.7 Back to top stands clear of a card's menu button and its corner action — R31**

    **Goal:** At every width, back to top covers neither a card's menu button nor the action at its corner.

    - `BackToTopButton.tsx` stands 56px in from the right edge of the page's content, which stops growing at 90rem.
      Its height and motion are unchanged, and a notice clears it as before
    - `card-touch.spec.ts`: with touch at 390px, 820px and 1600px it is 8px from the menu button, and with a mouse at
      1280px and 1920px it is 22px from the corner action
    - `phone-notices.spec.ts`'s line and `phone-width.spec.ts`'s case take the new place, the case with "Watchlist"

- [x] **6.8 Home's greeting sits closer to "Your watchlist" — R38**

    **Goal:** From `lg` up 35px separate the greeting from the watchlist, where 51px do today.

    - `SignedInHome.tsx`: the greeting's margin goes from `lg` up. Between the lines of text it was 51px and is 35px;
      below `lg` it is as it was
    - With nothing saved the margin stays, since the line that follows has no room of its own

### **Phase 7:** What waits for the pages for people, and for the wordmark and logo

**Note:** 7.1 to 7.5 build on the pages for people (#369), and need Phases 1 to 3 and nothing from Phases 4 to 6. 7.6 to
7.8 wait for the wordmark and logo on `main`, and for Phases 1 to 6 (Implementation Notes).

- [x] **7.1 Read what the pages for people leave, at each text size — R20, R47**

    **Goal:** A person's page is held to the same text sizes as the rest, and 7.2 to 7.5 build on it as it merged.

    - [x] **7.1.a Read the pages for people as merged**
        - `main` came in again at `c724d007` (`11e076fa`), with the wordmark and logo (#385), page titles (#383) and four
          fixes to signing in and out. `FloatingAlert.tsx` and `Login.tsx` conflicted: this branch's sizes and words
          stand beside `main`'s repeated sign-out
        - 7.2 to 7.5 hold against the pages as merged, whose error states now sit inside their page titles
        - The search for the old words found "You've been logged out." and three tests, which take the new ones. The
          failed sign-out's own three messages already keep to R43
        - The failed sign-out's notice had both its sentences in bold. Only the first is now (R3, `Login.tsx`)
        - On the merged code the backend's 2,679 tests and the frontend's 5,534 pass, and the whole browser suite but one
          case of 4.6's, which changed its stand-in server's answer before the first save had it. The case now waits

    - [x] **7.1.b Write the reading, and read a person's page with it**
        - A script that sets the browser's text size as `text-size.ts` does and lists, for each page and pop-up: what
          leaves the window; what is cut outside R17's limits; text lying over other text; a link or button under 24px
          tall, unrounded, links in lists counted; text the same size at 16px and 24px; and, with touch, a button,
          link, checkbox, menu, or choice in a menu or a list that takes a press over less than 48px, for 8.2
        - It fails on a page that drew nothing, and on a pop-up it was to open that isn't showing
        - It also reads at 16px text with WCAG's text spacing, and at 200% zoom of a 1280px window, for 8.6
        - It is a browser spec copied into a clone and run through `stack-check`, on a stack of its own and never on
          staging. Every answer the site's reads get is supplied as the specs supply them, so every run reads the
          same pages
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
        - It stays out of the repository (R44); 8.2, 8.6 and 8.7 run the same copy
        - A person's page at 12, 16, 20 and 24px text, at 320px, 390px, 1280px and 1920px wide
        - The person's page was read twice at every size and width, with text spacing and zoom: 586 readings each, none
          failed, with the same findings, numbers included. Every other state was read at 16px and 24px text at a
          width that shows it, 594 readings, none failed. 8.6 takes the rest
        - Breaks made on purpose, one of each kind, were each listed and gone once taken out, and a page that drew
          nothing and a pop-up that didn't show each failed it
        - It also lists a label that passes its own button's edge, which this list doesn't name

    - [x] **7.1.c Fix what breaks**
        - One thing broke on a person's page: "More on TMDB", where it stands alone, was 13px tall at 12px text and 16px
          at 16px. It is at least 24px (`Biography.tsx`), with a case in `person-page.spec.ts`. Beside Wikipedia's credit
          it is running text and stays as it was
        - Nothing left the window, was cut outside R17's limits or lay over other text. The reading also found the
          footer's links, the site's name and the wide bar's "Sign in" under 24px, which are on every page: 7.7 has
          the first two, and 8.6 the third

- [x] **7.2 The roles on a person's page take the filter's two colors — R14**

    **Goal:** A person's role filters look and behave as the Library's do.

    - `PersonFilms.tsx` already passed `selected` to its subtle buttons, so 3.5's style reached them and no code changed
    - A case in `person-page.spec.ts` shows a role on, off and under the pointer, everything around it in the same place
      either way. It fails with `selected` taken out

- [x] **7.3 A row of people keeps its arrows off faces and its names whole — R21, R30**

    **Goal:** On a film's page no arrow covers a face, no name or job is cut, and "Cinematography" breaks where it
    should.

    - [x] **7.3.a Change the cases**
        - `main` came in again first, with the sign-in limits, the sign-out of tabs left on another site, the last page
          of Home's row, the rows' keyboard focus (#397) and the email after a password reset. The rows of people draw
          their arrows through `PosterRowArrows.tsx` there, which this builds on and leaves alone
        - `movie-detail.spec.ts`, with `people-rows.ts`: at 1280px and 820px each arrow lies beside the portraits and
          over none, at every stop as the row pages to its end; names and jobs show whole, and a character's name takes
          two lines at most; at 390px "Cinematography" breaks as "Cinematog-raphy", and three people still show across
        - A row with room for everyone has no arrows and starts at the page's edge
        - `peopleRowLayout.test.ts`: a card is never narrower than 5.75rem on a phone or 7rem from `md` up, nor than
          92px and 112px
        - `press-areas.spec.ts`: with touch at 1180px, at 12px and 16px text, each arrow of the cast, crew and "Known
          for" rows takes a press over 48px
        - Four cases failed on the old code: an arrow lay over 37px of a face at both widths, the word broke
          near its end with no hyphen, and the arrows were 36px at 12px text

    - [x] **7.3.b Fix the rows - cases now PASS**
        - The list stands in from both arrows by 48px and 8px more while the row has any (`PeopleRow.tsx`), so one person
          fewer can show across a wide window
        - A card's least width follows the page's text size (`peopleRowLayout.ts`), and a soft hyphen marks the word's
          break (`PersonCard.tsx`)
        - `rowArrowProps.ts` is 48px at every text size, for the rows of films too
        - Eight people fit at 1280px where nine did, so `poster-row-resize-focus.spec.ts` gives its Cast one person fewer
          and still ends on the person it names

- [x] **7.4 A film's or a person's page that fails says so, in the site's words — R42, R43**

    **Goal:** A page that can't be read offers a way on, and says "film", not "movie".

    - [x] **7.4.a Change the tests in `MovieDetail.test.tsx`, `MovieDetail.loading.test.tsx`,
      `MovieDetail.headings.test.tsx` and the person page's own**
        - A failed read, then "Try again" that succeeds; not found, with no such button; Back in every state; and the
          error's own text nowhere. An address that isn't a person's number is not found and never read, and the
          browser tab says so too
        - `back-steps.spec.ts` takes the new words, and `movie-detail.spec.ts` and `person-page.spec.ts` gained a case
          each

    - [x] **7.4.b Change the two pages - tests now PASS**
        - The two states are `DetailLoadError` and `DetailNotFound` in `DetailPageState.tsx`, which both pages show
        - As "Try again" goes away, focus passes to the Back link (`useDetailPageState.ts`), and a second press while
          the read is on is ignored

- [x] **7.5 The legal pages' contact address breaks where its line ends — R18**

    **Goal:** The address never runs off a phone's edge.

    - Its nine copies in the two pages are one `ContactLink` in `LegalDocument.tsx`, inline in its sentence, which
      breaks where the line ends. The texts' words are the same
    - `legal-pages.spec.ts` has both pages at 320px, at 20px and 24px text and with WCAG's text spacing at 16px, each
      seen to fail first

- [x] **7.6 Read what the wordmark and logo leave — R47**

    **Goal:** 7.7 and 7.8 build on the footer and the contrast check as that work merged.

    - The merge in 7.1.a brought the wordmark and logo (#385) in, so no further merge was needed. The footer has no
      credit for the stock image. The site's name is drawn in `navbar/Wordmark.tsx`, and the contrast check has its pairs
    - ADR-068's status line names ADR-076 for the contrast checks; 8.4 puts ADR-073 beside it. Nothing in 7.7, 7.8 or
      8.4 was made wrong. The icon came with that work, so 8.5's roadmap line leaves it out of what is still due
    - The search for the old words found nothing left but the film and person pages' own, which 7.4 changes, and
      `Footer.test.tsx` and `legal-pages.spec.ts` pass on the merged code

- [x] **7.7 The footer's text and links, and the site's name, hold — R19, R39**

    **Goal:** The footer reads at the weight of its links, inside the page's own padding, and every link in it is
    24px tall.

    - `Footer.tsx`: the plain text is the normal weight, the rows keep the page's side padding, and the three links are
      at least 24px tall. The colors stay
    - `Wordmark.tsx`: the site's name is at least 24px tall in the narrow bar and in the wide one, where it was 22px at
      12px text. Neither bar grew
    - The cases are in `Footer.test.tsx`, `text-size.spec.ts` and `phone-width.spec.ts`. The TMDB logo's box is still
      18px. On a phone the text beside it leaves the picture less width, so it is drawn smaller in that box, as before

- [x] **7.8 The contrast check covers the marks, the filters and their edges — R16**

    **Goal:** No palette or mode can lose the contrast the marks and filters were designed with.

    - [x] **7.8.a Add the pairs to `contrast-checks.test.ts`'s required list**
        - Ten pairs in all five palettes and both modes: a mark's icon on its circle, on, off and under the pointer,
          over the film panel and over the pop-up; a filter's text on its three fills over the page; and gold on the
          page, for a filter's edge and an icon alone, which the check already held for the stars

    - [x] **7.8.b Register the pairs in `contrast-checks.ts` - test now PASSES**
        - The three fills are named once, in `mark-fills.ts`, which `button.ts`, `MarkFeedback.tsx` and the check all
          read, so a stronger fill can't pass unseen: the gold one at 45% failed 15 pairs, the lowest at 2.63 to 1
        - Every pair passes. A gold icon on its circle is lowest at 3.40 to 1, a filter's text at 7.33 and its edge at
          5.81
        - `button-subtle-selected` and `on-button-subtle-selected` are gone from the adapters, `types.ts`,
          `marquee.test.ts` and the check. The theme page named neither

### **Phase 8:** Every small control, every page, and the records

_Exit criterion:_ the last reading, at 12, 16, 20 and 24px text and at 320px, 390px, 1280px and 1920px wide, with the
tablet's film pop-up at 50rem, lists nothing that leaves the window, is cut outside R17's limits or is under 24px
tall, and fails on no blank page.

**Note:** Waits for all four merges, and for Phases 1 to 7.

- [x] **8.1 `touchTarget` is 48px at every text size — R21**

    **Goal:** A control sized by `touchTarget` is 48px at 12px text, where it is 36px today.

    - `touch-target.ts` exports `touchSize`, 48px each way, which `touchTarget` takes. `BackToCollectionLink.tsx`,
      `MovieCard.tsx` and the pop-up's "Clear rating" (`FilmRating.tsx`) drop their own 3rem for it
    - The round back arrow also lets go of its height, which made it an oval at 24px text
    - The phone pop-up's close button keeps its 3rem, since a fixed 48px stood off its title's middle, and takes its
      press over 48px through the press area (`FilmControlsPopup.tsx`)
    - The phone's bars and back to top keep their 3rem, and never used `touchTarget`
    - The cases are in `press-areas.spec.ts`, seen to fail first

- [x] **8.2 Every small control on the pages, in the pop-ups and in the notices takes a press over 48px — R21**

    **Goal:** With touch, a press 23px from the center of any small control reaches it, or its nearer neighbor past
    the halfway line.

    - [x] **8.2.a Find every small control**
        - The whole read of 8.6.a lists 113 small presses, by kind and by where each was found. Read again over the
          pages with the presses in place, 62 kinds came down to 12: seven are a row's arrows, which are 7.3's; four
          were Arrange's, done with the dialogs; and one is the last choice of the Library's sort list at 12px text,
          48px tall but cut until the list is scrolled
        - What R21 leaves out stays out
        - 7.1's script takes a press on the label around a field as the field's, as it does a checkbox's

    - [x] **8.2.b Write the cases in `press-areas.spec.ts`**
        - 32 cases with touch, at 12px and 16px text, at 390px and 320px, with the wide bar at 1600px: each kind of
          control on the pages, in the bars' menus, the footer, the dialogs, the forms, the 404 and forbidden pages,
          alerts and notices. Each was seen to fail first, or, where the code was already right, with its 48px taken out
        - They also check that a press area lies over no text and no other control (`coveredBy` in `page-geometry.ts`)

    - [x] **8.2.c Give each 3.1's style - cases should now PASS**
        - Each control keeps its look and takes `pressArea()`. An item in a menu and a choice in a list that opens are
          48px tall themselves, the last row of search's suggestions and "Retry" in "Add a film" among them; the film
          rows stay as they are
        - `touch-target.ts` gains `onTouch`, styles for where a finger is likely to press, and `pressRoom`, the room a
          press area needs above and below a control
        - A field draws no layer of its own, so a label around Arrange's number field carries the area
          (`ArrangeMovieListDialog.tsx`). With touch, the wide bar's search button is 48px wide itself, since a layer
          would lie over the words typed
        - Some gaps grow, so that no area covers text or a neighbor. At 16px text, where touch sizes apply: Explore's
          tabs stand 10px lower, the sort row on a phone 6px, and the footer is 18px taller. The rest grow only at
          smaller text
        - The sort lists can be as tall as their room, up to 70% of the window

    - [x] **8.2.d Give the small controls the sweep didn't reach the same press**
        - "Retry" in Home's rows, Next Up, Favorites, the Library, History and the log dialog, the Library's "Clear
          filters", History's "Show more" and "Back to sign in" each take 48px, with their cases in
          `press-areas.spec.ts` at 12px and 16px text. `pressAreaUnder` in `touch-target.ts` also moves a button clear
          of the text right above it
        - A film's address that isn't a number, such as `/movie/abc`, says "Film not found" without a read, as a
          person's does. It offered a "Try again" that couldn't work (`MovieDetail.tsx`, `tmdbId.ts`)

- [x] **8.3 The hand checks on an iPhone — R24, R46**

    **Goal:** Every line of R46's list has a recorded result on an iPhone.

    - [x] **8.3.a A phone can open this branch's build**
        - An uncommitted Compose override and Caddyfile copy publish this worktree's browsable stack on the host's
          private network, at its IP address and a port of its own, as the bottom bar's work did, without holding staging
        - Signing in, Home and Explore with TMDB's films answered there in a browser at a phone's size. The seeded
          account has films in Next Up, on the watchlist and in Favorites

    - [x] **8.3.b R46's list, as a table to fill in**
        - This stack sends no mail, so a new account can't be verified: it is made for the manager's offer to save, and
          the sign-in is made with the seeded account
        - The Owner makes the checks; each result is recorded here

          | Check | What should happen | Result |
          | --- | --- | --- |
          | A long review typed in the log dialog, the on-screen keyboard open | The field and Save can both be reached by scrolling the dialog | Passed |
          | Creating an account | The phone offers a new password, then to save it. The username and email address aren't capitalized or corrected | Passed |
          | Signing in | The phone offers a saved password | Passed |
          | VoiceOver: a film removed in Arrange | The notice is read out. Its Undo can be reached and pressed with Arrange still open, and VoiceOver then returns to the list | Passed |
          | VoiceOver: a mark pressed in the film pop-up | The notice is read out. Its Undo can be reached and pressed, and VoiceOver then returns to the pop-up | Passed |
          | VoiceOver: the marks | Each is read with its name and whether it is on | Passed |
          | VoiceOver: the Watchlist as it loads | "Loading films" is read | Passed |
          | VoiceOver: a search with no results | Its message is read, and "Search again" goes to the field with the words in it | Passed |

    - [x] **8.3.c Settle what a result changes**
        - Every check passed, so nothing changes: the keyboard hides neither the field nor Save, and D10 stands

- [x] **8.4 Record the text sizes and tap areas, and mark the records replaced — R45**

    **Goal:** Every record says what is now true, and each replaced one names what replaced it.

    - [x] **8.4.a Write ADR-072, reading `Proposed`**
        - It holds D1, D12 and D3's sort line, with § 8's alternatives, and supersedes in part ADR-056 (the grid's
          heading and count on its sort line on a phone) and ADR-062 (the large card's fixed height)

    - [x] **8.4.b Edit the status lines, from a `main` that has all four merges**
        - ADR-012, ADR-042, ADR-060 and ADR-061 name ADR-071; ADR-056 and ADR-062 name ADR-072; ADR-048, ADR-054 and
          ADR-068 name ADR-073, each saying which part. ADR-075's and ADR-076's names stand beside the new ones
        - ADR-073 already notes that `@zag-js/focus-trap` is declared, and ADR-055 stands with no change

    - [x] **8.4.c Give ADR-056 its dated correction**
        - It says only the grid waits for the ranked list, which can show above the loading cards

- [x] **8.5 The strategies, references and roadmap describe what was built — R45**

    **Goal:** A search of the current strategies and references finds no passage describing the padlock, the tiles, a
    notice's description of each effect or the footer's room under a notice.

    - `strategy-component-styling.md`: the notices' words, times, places and the keyboard's way to them, the marks, the
      filters, the stars, the small dialogs, and Register's alert in its card
    - `strategy-color-tokens.md`: gold for marks and filters that are on, the 48px press, and 72 tokens, without the two
      selected-button ones. `strategy-layout-tokens.md`: text sizes, the press-area helpers and the small dialogs' room
    - `strategy-testing-methodology.md`: the new specs, the text-size helper and which specs run in three browsers.
      `TECHNICAL-OVERVIEW.md` and `QUICK-REFERENCE.md`: the browser specs' descriptions
    - `ROADMAP.md` lists page titles, link previews and the icon apart from this work, as shipped
    - Criterion 14's search, by those words and their likely others, finds four lines about the footer or a notice in
      the current strategies and references, and each describes what is built

- [x] **8.6 Read every page and pop-up at each text size, and fix what breaks — R17, R20, R44**

    **Goal:** Nothing on the site leaves its window, is cut or stays small at any text size from 12px to 24px.

    - [x] **8.6.a Read the whole site with 7.1's script**
        - All 69 of 7.1.b's states were read, none failed or left out: 4,711 readings, 2,986 of them of something a
          control opened. They cover 12, 16, 20 and 24px text at 320px, 390px, 1280px and 1920px wide, 1600px with
          touch, the tablet's film pop-up at its own width at each size, and, at 16px, WCAG's text spacing and 200% zoom
        - It lists 162 things, 113 of them small presses, which are 8.2's
        - Explore's filter row and its panel are left out

    - [x] **8.6.b Fix what breaks, in the ways R18 uses**
        - A long word in a recently watched title ran off a phone's window and made Home scroll sideways. It breaks, as
          in History (`RecentlyWatched.tsx`)
        - The wide bar's "Sign in" and a film page's "More on TMDB" and "Full cast and crew" were 18px tall at 12px
          text. Each is at least 24px (`AccountControl.tsx`, `FilmFacts.tsx`, `FilmDetail.tsx`)
        - The last films the log dialog suggests couldn't be reached at 20px and 24px text or at 200% zoom. The list is
          no taller than its room in the window, and scrolls (`MoviePicker.tsx`)
        - Each has its case in `text-size.spec.ts`, seen to fail first
        - With WCAG's text spacing, a title in Arrange was pushed up out of its row, over the year above, by the room
          the spacing adds under paragraphs. A title and a year aren't paragraphs, so they are plain boxes now
          (`ArrangeMovieListDialog.tsx`)
        - "Search for a film", the hint in the empty field that adds to Next Up or Favorites, was cut on a phone at 20px
          and 24px text. It says "Find a film". At 24px text that was still cut beside a list's heading, at
          360px too beside "Favorites", until 9.3.a (`OrderedListPicker.tsx`)
        - The TMDB logo in the footer, about 10px tall on a phone, stays as it is
        - Read and left, as no break: the sort menu's choices past the window's foot, which the page scrolls to; the
          film pop-up's "Close" at 200% zoom, where only its empty edge passes, by the room kept for a scrollbar; and
          "Watched" and "Watchlist", wider than their own buttons but clear of each other
        - A cut the design already sets at every text size stays, as R17 lists them

- [x] **8.7 Check the last reading is clean — R17, R19, R20, R44** (7.1's script, over the whole site)

    **Goal:** The segment's exit criterion is shown on the final code.

    - All 69 of 7.1.b's states were read again, none left out: 4,701 readings, 2,978 of them of something a control
      opened, at the sizes and widths of 8.6.a, the tablet's film pop-up among them. Three pages didn't load in time and
      were read on their own after
    - It lists 29 things where 8.6.a listed 162. No text lies over other text, and no control is under 24px tall. What
      is left was read and accepted before: the film pop-up's "Close" at 200% zoom, words a little wider than their own
      button, the policy's cookie table, which scrolls inside itself, what a visitor typed being longer than its field,
      "Find a film" beside a list's heading at 24px text and 320px, and the limits R17 lists
    - Six small presses are left, each a control of 40px or more that its list or dialog cuts until it is scrolled. A
      row's arrows are no longer among them
    - `press-areas.spec.ts` passes at 20px and 24px text. Four of its cases took a smaller size for granted: the width
      the top bar turns wide at, a form that fits its window, a page no wider than a phone though a development build's
      footer is, and the time they take
    - `notice-fit.spec.ts` and `phone-dialogs.spec.ts` pass at 12px and 20px text
    - The ranked row's first draw has a median of 945ms (926, 1,025, 1,045, 945 and 881), and 912ms in a second five,
      under the 1,100ms of criterion 9, measured as 3.4.c did
    - Sign in's alert for too many wrong passwords, which `main` brought last, is whole and inside its card from 320px
      up at every size. At 24px and 320px it breaks every few letters and is very tall, the narrow layout § 5 of the PRD
      leaves until after launch

### **Phase 9:** Verification

- [x] **9.1 Verify the work** (load `archive-completed.md` § 1; criterion 15 is proven after the merge)

    - ADR-071, ADR-072 and ADR-073 are accepted. Each criterion but 15 was marked met, with its evidence under it. The
      independent pass then found that 3, 5, 6, 7 and 8 weren't (9.3)
    - Before 9.3, the backend's 2,708 tests, the frontend's 5,702 and the 703 browser cases in Chromium pass, with
      the types, the contrast check and the production build. The content security policy's case is skipped there, since
      it needs the built site
    - `list-order.spec.ts`, `card-layout.spec.ts`, `card-touch.spec.ts`, `card-placeholder.spec.ts`,
      `back-steps.spec.ts` and `notice-keyboard.spec.ts` pass in WebKit (92, 8 skipped) and in Firefox (88, 12 skipped).
      Those skipped are touch cases that don't run in that browser
    - Three browser cases failed on the first run, in `home-watchlist-panel.spec.ts`, `phone-top-bar.spec.ts` and
      `sign-out-tabs.spec.ts`, each at a wait of 5 seconds, on a machine short of memory. None of the three failed in 12
      repeats, and both quarters of the suite they were in then passed whole. The machine's load is the suspected cause,
      not a proven one
    - No other branch had changed `toaster.tsx`, `button.ts`, `touch-target.ts` or `BaseLayout.tsx`.
      `node scripts/worktree.mjs overlap` runs on the four once more before the merge

- [x] **9.2 Prove criterion 15 on staging** (after the merge; load `archive-completed.md` § 9)

    - Checked by hand on the deployed merge (`40a7a3d7`), on an iPhone and in Chrome at 1280px. Each part held. The 106
      browser cases that run on staging pass there too
    - At 24px text the 1280px window shows the narrow layout with its bottom bar, as it should: `lg` is 1536px there
    - After the merge, the check that links are at least 24px tall ran past its 30 seconds on slower CI runners, with
      every height right. It loads and scans eight pages, and has 90 seconds now (#417)

- [x] **9.3 Fix what the independent pass found — R4, R8, R17 to R23, R25** (before the merge)

    **Goal:** Criteria 3, 5, 6, 7 and 8 are met on the final code, and each fix has a case that failed without it.

    - [x] **9.3.a Text and controls that leave their place, or are cut**
        - "Clear rating" in the wide film panel is 24px at every text size. It followed the text, so it was 18px at 12px
          text and passed the panel's edge at 20px and 24px (`FilmRating.tsx`)
        - A long word breaks in search's heading, and a long address on the 404 page, whose lines stay even
          (`GridHeader.tsx`, `NotFound.tsx`)
        - The label and facts on Home's large card are plain boxes, since WCAG's text spacing adds room under a
          paragraph, which the title gave up. A title of six full lines was still cut through one, so the card's height
          is now its least height and it grows (`LargeFilmCard.tsx`)
        - The field that adds a film takes a line under the heading where its hint doesn't fit beside it: at 24px text
          beside "Favorites", in windows under about 370px (`OrderedListPicker.tsx`)
        - Their cases are in `text-size.spec.ts` and `home-watchlist-panel.spec.ts`
    - [x] **9.3.b The log dialog**
        - A dialog's top edge never moves back down while it is open. A row that comes can push it up, and it stays there
          when the row goes. A window made shorter for a time, as by turning the phone, gives the room back, unless a
          row came and went meanwhile, which leaves the dialog high until it closes (`DialogFrame.tsx`)
        - "Clear" takes a press 24px above its middle, and none over the stars under it. With no date at small text it
          stops where the press of "Watched on" begins (`EntryFormFields.tsx`)
        - `phone-dialogs.spec.ts` turns a date on and off in one opening and reads a 390×664 window too, what a phone's
          browser shows of a taller screen. `press-areas.spec.ts` presses around "Clear", with a date and without
    - [x] **9.3.c One Tab to Undo after a second Enter in Arrange**
        - Each press by keyboard is kept for its film, and the newest notice with a button is the one a Tab away. A second
          press on a film already removed raises a notice with no button, which had taken the first one's place
        - Keeping the first notice instead would have lost the Undo of a removal that failed and was made again.
          `notice-keyboard.spec.ts` holds both cases (`ArrangeMovieListDialog.tsx`)
    - [x] **9.3.d Tests and documents**
        - The tests of the Watchlist's and the Library's loading look for the loading cards, not only the status around
          them, and fail once the cards are taken out
        - ADR-073 and the styling strategy name the two failed Undos that leave by themselves: a log that can't be deleted,
          and a Watched the server refuses to turn off
        - The count of theme roles is 72 in the six places that said 74
    - [x] **9.3.e Read the site again and mark the criteria**
        - The reading had long words already, though not in an empty search or on the 404 page, and it had listed the
          cut title on Home's card as within the card's line limit. It now has both, shows "Clear rating" by resting a
          mouse on the stars, and accepts a cut by a line limit only at the end of a line. On the code before these
          fixes it lists the small "Clear rating", the long word, the long address and the cut title
        - All 71 states were read, 5,005 readings, at the sizes and widths of 8.6.a. Six that didn't load in time were
          read again. It lists 28 things, each accepted before; "Find a film" is no longer among them
        - The frontend's 5,703 tests, the contrast check and the production build pass. In Chromium 721 cases pass, and
          one fails: `phone-fold.spec.ts`, "a phone turned under a dialog onto a page too short to scroll". It needs an
          empty history, and a case in `library.spec.ts` earlier in the same part leaves a film in it. `main` has it
          too. Its own file passes alone, and CI's six parts keep the two apart
        - The six specs of 9.1 pass in WebKit (96, 8 skipped) and in Firefox (92, 12 skipped)
        - The film pickers' message inside their list of choices is left for separate work, since `main` has it too. The
          scan of that state is left out of `press-areas.spec.ts`, which says why, so criterion 11 doesn't cover it
    - [x] **9.3.f Fix what a check of these repairs found**
        - "been moved." stays together on the 404 page, so "moved." is never alone on the last line (`NotFound.tsx`)
        - Home's large card fits its facts again when a reader's text spacing is turned on after it has drawn
          (`LargeFilmCard.tsx`)
        - The hint's case in `text-size.spec.ts` asks whether the field and the heading fit side by side, so it holds at
          any text size. The long words' case has the time its nine pages take
        - Left as they are: a dialog that stays high after its date is turned on and off in a window made shorter for a
          time, and Enter followed by a click on the same button in Arrange, after which Undo is more than one Tab away

- [x] **9.4 Fix what the second independent pass found — R1, R2, R10 to R13, R17, R21, R45** (before the merge)

    **Goal:** Criteria 1, 4, 5, 6, 7 and 14 are met on the final code, and each fix has a case that failed without it.

    - [x] **9.4.a A save, and a film's marks**
        - A new log that a server or gateway error answers says "Couldn't confirm the save.", as one with no answer does,
          since it may have been saved. It had said to try again, and a second log from a new form was saved beside the
          first (`useMovieEntries.ts`, `EntryForm.tsx`)
        - A rating still being saved turns Watched on in the film's own state, so the mark, what it tells a screen reader
          and the button that opens the pop-up agree (`useUserMovieState.ts`)
        - A mark that is off deepens under a signed-out visitor's pointer too (`MarkFeedback.tsx`)
    - [x] **9.4.b Room for text and for a finger**
        - The wide bar's search keeps room for its hint, and a long name beside it is cut sooner (`WideNavBar.tsx`,
          `AccountControl.tsx`)
        - In the log dialog Rewatch drops under the date where the date's own text needs the room, so the year shows
          whole with WCAG's text spacing. Where touch sizes apply, Clear stands 24px from the stars, so a press just
          under it is its own. That makes the dialog 8px taller at 16px text (`EntryFormFields.tsx`)
        - The title of signed-out Home's top film takes a press over 48px (`HeroCredit.tsx`)
    - [x] **9.4.c Documents:** the styling strategy gives eight seconds to a notice with any button, and ADR-073 says a
      notice at the top of the page can leave before a dialog closes
    - [x] **9.4.d Checked on the final code**
        - The frontend's component tests, the types, the contrast check and the production build pass. In Chromium 733
          browser cases pass, one is skipped and one fails, the case in `phone-fold.spec.ts` that 9.3.e names; its file
          passes alone. `press-areas.spec.ts` passes at 20px and 24px text too, `text-size.spec.ts` at 20px and
          `phone-dialogs.spec.ts` at 24px
        - Left as they are: an entry's new date that changes the film's rating with no word of it; a failed Undo of
          Watched that names the watchlist; Undo a Tab ahead of Remove after a move to a place number while a row
          leaves; "100" cut in Arrange at 12px text, on a list from before the limit of ten; the top film's title cut in
          a small window wider than tall at 20px text and up; "Save again" on a conflict's notice after Discard; a late
          sign-in notice all in bold; focus that leaves Undo when a turned phone changes Arrange's layout; and a card's
          menu 2px off its poster at 12px text
    - [x] **9.4.e Fix what a check of these repairs found**
        - On a touch screen the room kept for search counts its larger text and button (`WideNavBar.tsx`)
        - The date takes at least the width of its text, where a set width had cut it again from 326px to 339px
          (`EntryFormFields.tsx`)
        - A new log that may have been saved raises one notice. The server failure's own had said to try again later
          (`useMovieEntries.ts`)
        - Left as they are: a log saved from a new form before the first one's second read arrives, which a dropped
          connection allows on `main` too; the top film's press over the top 6px of its director's line; and that press
          passing the window's edge beside a title as short as "8½"
    - [x] **9.4.f Checked again with `main` as it stands**
        - `main` came in once more, without a conflict. On the merged code the backend's 2,658 tests, the frontend's
          5,678, the types, lint, the contrast check and the production build pass. In Chromium 742 browser cases pass,
          one is skipped and one fails, the case 9.3.e names, whose file passes alone. The six specs of 9.1 and
          `retried-log.spec.ts` pass in WebKit (101, 8 skipped) and in Firefox (97, 12 skipped)
        - All 71 states were read again, 4,869 readings with none failed. It lists 31 things. 28 were accepted before,
          and two are the log dialog's buttons, whose press its foot cuts by a few pixels at 320px until it is
          scrolled
        - The last was a name of 14 letters in the wide bar, cut in the narrowest wide window by the room 9.4.e gave
          search. With a mouse search needs less, and the name shows whole again, with a case in `text-size.spec.ts`

    - [x] **9.4.g Fixed what the code review found**
        - A failed save's notice lay over the log dialog's Save at some phone sizes, and took the press it asked for.
          The form tells the notices where its buttons are, as the film pop-up does (`usePlaceForNotices`), with cases at
          seven window sizes in `notice-fit.spec.ts`
        - A refused sign-up or sign-in could show above the window at 20px text and up. The alert comes into view as it
          shows (`FloatingAlert.tsx`), with cases in `sign-in.spec.ts`
        - "Try again" on a film's or a person's page passed focus to a link above a short, scrolled window. The page now
          scrolls to it (`useDetailPageState.ts`)
        - The cases of `movie-detail.spec.ts` that need the local film catalogue skip staging, where they would have
          failed after the merge. The check of a row of people now needs its portraits, and a character's long name has
          a case of its own
        - Six cases of `EntryForm.test.tsx` failed now and then, on the code before these fixes too: they waited one second
          for a Save that the form keeps off for one second. They wait two, and passed 1,008 times in a row
        - Left as they are: notices over half a phone's height once it is turned, until they leave; focus under a notice
          after a removal by keyboard in a phone-width window, as on `main`; Shift+Tab from a notice passing over the
          last film's removal while it is out of view; a row of people keeping an arrow it no longer needs after a
          resize; and two details of the notice library the code relies on, which the browser cases would catch

## Implementation Notes

**What waits for what.** § 6 of the PRD gives the order. Phases 1 to 6 are built in order, then 7.6 to 7.8, then
Phase 8. Each needs its merge on `main`: Phase 1, with 2.3, 3.6 and 3.12, "Add to Next Up" and the lists of 10 films;
Phases 4 to 6 the bottom bar; 7.6 to 7.8 the wordmark and logo, which follow the bar; Phase 8 all four. Two things can
go ahead of that order: the tasks of Phases 2 and 3 that wait for nothing, and 7.1 to 7.5 once Phases 1 to 3 are done.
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
- **The reading** (7.1) is one script outside the repository. 8.2, 8.6 and 8.7 run that copy. It reads the states 7.1.b
  names and what each says can be opened, and nothing more by rule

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

- [x] 1. **What notices say.** Component tests show each of R2's examples, each kind of failure and each word for what
  else changed. At 16px text from 360px wide, a notice's text takes at most two lines for a press with one further
  effect or none, and three for anything longer, or for one that ends in advice or the server's reason. (R1 to R3)
  _Met: `useUserMovieState.feedback.test.tsx`, `useUserMovieState.press.test.tsx` and `saveFeedback.test.ts` hold the
  words, each kind of failure and each further effect; `EntryDialogHost.feedback.test.tsx` and `retried-log.spec.ts` a
  log whose outcome is unknown; `notice-fit.spec.ts` counts the lines at 360px._
- [x] 2. **Notices fit.** At 12, 16, 20 and 24px text, the newest notice shows whole in windows of 320×640, 390×844,
  844×390, 1280×800 and 1920×1080, however many arrive, and none runs past the window's side from 320px to 1920px wide.
  One with a button and an error each stay 8 seconds and any other 4, counted as R4 says, and a film's failed Undo stays
  until it is closed. (R3 to R6)
  _Met: `notice-fit.spec.ts` in the five windows, at 12, 16, 20 and 24px text; the feedback tests hold each notice's
  time._
- [x] 3. **Undo by keyboard.** In Arrange, at 390px and 1280px, and in the film pop-up at 390px, an Undo is reached and
  pressed by keyboard with the dialog still open, and focus then returns to the control it came from. In Arrange, two
  presses of Enter, the second once the first film's row has gone, remove two films, and Tab then reaches the second
  one's Undo while its notice still shows. Escape in a notice leaves the dialog open. It passes in Chromium, WebKit and
  Firefox, and with a list that is slow to read again. (R7 to R9)
  _Met: `notice-keyboard.spec.ts` in Chromium, WebKit and Firefox on the final code, with the slow list, a second Enter
  before the row goes, and a removal that failed and was made again._
- [x] 4. **On stands out.** The contrast check passes R16's pairs in all ten palettes and modes. In each, a mark or a
  filter that is off has no fill stronger than 6% of the text color at rest, and one that is on is gold. No padlock is
  left on a film's marks, the film pop-up's button shows its marks in gold, and a signed-out visitor's stars are at full
  strength. (R10 to R16)
  _Met: the contrast check, all 1,909 pairs, with the fills read from `mark-fills.ts`; `movie-detail.spec.ts` and
  `card-layout.spec.ts` for the marks, a signed-out visitor's included, `FilmPanel.test.tsx` for a rating still being
  saved, `library.spec.ts` for the filters, and `MovieDetail.controls.test.tsx` for a signed-out visitor's stars._
- [x] 5. **Every text size.** At 12, 16, 20 and 24px text, at 320px, 390px, 1280px and 1920px wide, each row of R18's
  table holds, every link and button outside running text is at least 24px tall, all text but R17's exceptions is larger
  at 24px than at 16px, and the pages R20 names pass the same readings, on a `main` that has the changes in § 6. (R17 to
  R20, R44, R47)
  _Met: `text-size.spec.ts` holds R18's rows, the long words, "Clear rating" and a long name beside search; 9.4.f's
  reading of all 71 states lists no control under 24px and nothing that R17 doesn't allow or 8.6 didn't read and
  accept._
- [x] 6. **Text spacing and zoom.** With WCAG's text spacing at 16px, and at 200% zoom of a 1280px window, nothing R17
  covers runs off or is cut. (R17)
  _Met: 9.4.f's reading, which takes every state at both, `home-watchlist-panel.spec.ts` for a long title on Home's
  large card, and `text-size.spec.ts` for the log dialog's date and the wide bar's search. At 200% zoom only
  the empty edge of the film pop-up's "Close" passes the pop-up (8.6.b)._
- [x] 7. **A finger's press.** At each of those text sizes at 390px and 320px, with touch, a press 23px from the center
  of each kind of control R21 covers, up, down, left and right, reaches that control, or its nearer neighbor past the
  halfway line. Each control in R22 takes a press over the size given there. The film panel's stars, both halves of
  each, are pressed at 1600px, a row's arrows at 1180px, and "Clear rating" on a rated film with a mouse at 320px, where
  nothing in the pop-up passes its edge. (R21, R22)
  _Met: `press-areas.spec.ts` at 12, 16, 20 and 24px text, the log dialog's "Clear" and the top film's title
  included, with the stars at 1600px, the arrows at 1180px and "Clear rating" with a mouse at 320px._
- [x] 8. **Dialogs.** At each of those text sizes at 320×640 and 390×844, each dialog R23 names, in each of its states,
  keeps 16px from the window's sides, top and foot, nothing passes its edge, every control in it can be reached by
  scrolling, one that fits is no taller than what it holds, and none moves its top edge as what it holds changes, as
  when "Watched on" is turned off or a password is sent, except to keep clear of the window's foot. (R23)
  _Met: `phone-dialogs.spec.ts` at 12, 16, 20 and 24px text, in both windows and at 390×664, in each state, with a date
  turned on and off in one opening._
- [x] 9. **Loading.** With the ranked list's first read held, the Watchlist and the Library show "Loading films" and the
  loading cards. With the grid's read held in its place, the ranked row shows above the loading cards. The ranked row's
  first draw, measured as R25 says, is within 1,100ms. (R25)
  _Met: `LibraryGrid.test.tsx`, `Watchlist.test.tsx` and `LibraryFilms.test.tsx` for the loading cards; the first
  draw's median is 945ms (8.7)._
- [x] 10. **Search.** At 390px and 820px, search opens with its motion and with focus in the field, and at once with
  reduced motion. At 820px the field is 600px wide. A search with no results shows its own message, and "Search again"
  puts focus in the field with the words in it, at 390px, 820px and 1280px. (R26 to R28)
  _Met: `search-suggestions.spec.ts` for the motion, reduced motion, the 600px field and "Search again";
  `GridEmptyState.test.tsx` for the message._
- [x] 11. **Landmarks and scans.** Every page has exactly one `main`, and the browser specs' accessibility scans pass
  with no new exception. (R29)
  _Met: `scanPage` expects exactly one `main` on every page it scans, and `axe-baseline.ts` is still empty. One state
  isn't scanned: a failed read in "Add a film" (9.3.e)._
- [x] 12. **The small flaws.** At the widths each was seen at, and for R31 at 1600px with touch as well, none of the
  flaws R30 to R43 describe shows, each shown by a browser or component test or by a before and after picture. (R30 to
  R43)
  _Met: a browser or component test for each but R38, which has before and after pictures: R30 in 7.3, R31 in 6.7, R32
  in 3.6, R33 in 2.5, R34 in 3.3, R35 and R41 in 3.7, R36 and R37 in 3.8, R38 in 6.8, R39 in 7.7, R40 and R42 in 3.9 and
  7.4, R43 in 3.10 and 7.4._
- [x] 13. **By hand.** R46's list is done on an iPhone and each result recorded. (R24, R41, R46)
  _Met: 8.3.b's table: every check passed._
- [x] 14. **Documents.** ADR-071 to ADR-073 are accepted, the status lines of ADR-012, 042, 048, 054, 056, 060, 061, 062
  and 068 name what is replaced, and a search of the current strategies and references finds no passage describing the
  padlock, the tiles, a notice's description of each effect or the footer's room under a notice. (R45)
  _Met: the three records are accepted, `check-adr-records.mjs` passes, the nine status lines each name their
  successor, and 8.5's search, made again, finds no such passage._

### Proven live

- [x] 15. **On staging after the merge,** on a phone and at 1280px: a film marked Watched from Next Up shows the short
  notice, and its Undo puts the film back; the log dialog has room around it on a phone; and with the browser's text
  size at 24px, Home, a film's page and the Library hold.
  _Met: checked by hand on staging, on an iPhone and in Chrome at 1280px (9.2)._
