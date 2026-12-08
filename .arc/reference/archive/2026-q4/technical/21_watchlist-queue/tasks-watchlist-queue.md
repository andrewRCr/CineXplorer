# Task List: Watchlist Queue and Favorites

**PRD:** `prd-watchlist-queue.md`
**Created:** 2026-11-25
**Branch:** `technical/watchlist-queue`
**Base Branch:** `main`
**Status:** Complete

## Overview

**Purpose:** Let a signed-in visitor order the films they care about most, as Next Up on the Watchlist and Favorites on
the Library, add any film from either page, and put back a mistaken mark without losing a film's place.

## Scope

### Will Do

- Give History its own page at `/history`, leaving the Library its films alone
- Store two ordered lists on `UserMovieData`, with joining and leaving as record saves, a move endpoint, and reads
- Put back a film's last mark when its control is pressed again within two minutes, and answer each save with the state
  before it
- Build one sideways row, a number field, dragging and Arrange, measured at 100 films, for both pages
- Build one picker that adds any film search offers, on both pages
- Update the privacy policy, write ADR-054, ADR-055 and ADR-056, and correct the living documents R50 names

### Won't Do

- Order the pool by hand, drag from the grid, or put list controls on other pages' cards
- Change `MoviePicker.tsx`, `useMoviePickerItems.ts` or `SearchField.tsx` before search suggestions merges, which
  changes all three
- Redirect `/library/history`
- See the PRD's Non-Goals for the full list

---

## Tasks

### **Phase 1:** History has its own page

_Mode:_ `slice` — closes on History at `/history`, reached from a bar with four links.

_Exit criterion:_ `library.spec.ts`, `sign-in.spec.ts` and `phone-width.spec.ts` pass with History at its new address
and the fourth link.

- [x] **1.1 `/history` shows History, and the Library is its films alone — R42, R45, R46**

    **Goal:** A signed-in visitor reaches History at one address, returns to it from its films, and keeps focus on the
    page after logging from an empty one.

    - [x] **1.1.a Change the tests**
        - `App.test.tsx`: `/history` shows one `h1` "History"; sign-in returns to `/history` as it does to the filtered
          Library; `/library/history` shows Not Found beside `/library/anything`; `/library` has its `h1` and no
          "Library" navigation
        - "Back to History" and Home's "Recently watched" lead to `/history`; `NavBar.test.tsx` shows `/history`,
          `/library/history` and `/libr%61ry/history` leaving Library not current
        - `LibraryLogging.test.tsx`: focus is on each page's `h1` after logging from empty, with an immediate and a
          delayed refresh
        - The History tests render at `/history` with their assertions kept; the scroll-return cases wait for a
          rendered entry before checking a return. `LibraryFilms.test.tsx` and `LibraryScrollReturn.test.tsx` render
          the Library page, which now supplies the focus target
        - `library.spec.ts` opens History by `page.goto("/history")` in both places, until 1.2's link
        - Seen failing before the code (19 failures across the seven changed files); narrow breaks of the new navbar,
          focus and Back to History behavior each failed their assertions, restored after

    - [x] **1.1.b Move the page**
        - `ROUTES.HISTORY` (`/history`) replaces `ROUTES.LIBRARY_HISTORY`; Library and History are sibling routes under
          `ProtectedRoute`. `Library` renders its `h1` and `LibraryFilms`, without its links and `Outlet`;
          `LibraryHistory` has its own `h1` "History" above the timeline. Page file names stay
        - `LibraryLogButton` takes a `returnFocus` prop in place of the outlet context: each page passes its `h1`
          (`tabIndex={-1}`), still with `preferReturnFocus`
        - `MainNavLinks` no longer marks Library current on History's address; `BackToCollectionLink`,
          `RecentlyWatched` (now `ROUTES.HISTORY`) and `axe-baseline.ts` use `/history`. The search leaves only the
          Not Found and navbar cases and the `historyTimeline` module path

    - [x] **1.1.c Run the related tests - should now PASS**
        - 25 files, 296 tests; ESLint, Prettier and the type-check clean; `library.spec.ts` passes through
          `stack-check`

- [x] **1.2 The bar and the phone's menu read Explore, Watchlist, Library, History — R45**

    **Goal:** Watchlist, Library and History are each the current link on their own address alone, Explore keeps its
    catalog windows, and the bar fits at 1024px.

    - [x] **1.2.a Change the tests**
        - `NavBar.test.tsx` lists the four links in order, and its one table of current places, plain and encoded
          (`/hi%73tory` among them, `/history/anything` against prefix matching), asserts the whole set of current links
          on each address; `NavDrawer.test.tsx` waits for the signed-in menu and lists the four
        - `sign-in.spec.ts` checks all four links after sign-in; `phone-width.spec.ts` has History in the drawer and in
          the 1024px bounds and overlap check; `library.spec.ts` opens History through the bar's link in both places
        - Seen failing before the code (4 failures); a narrow break showing History signed out and current everywhere
          failed 23 cases, removed after

    - [x] **1.2.b Add the link in `MainNavLinks`, and run the bar's tests - should now PASS**
        - History follows Library while signed in, current on `/history` alone. The bar fits at 1024px with no spacing
          change
        - 29 files, 362 tests; ESLint, Prettier and the type-check clean; `library.spec.ts`, `sign-in.spec.ts` and
          `phone-width.spec.ts` pass through `stack-check` (9 tests)

- [x] **1.3 Check History's journey in the browser — R45, R51**

    **Goal:** The segment's exit criterion is shown to hold in a real browser, with what ran recorded.

    - `arc-offload node scripts/stack-check.mjs e2e e2e/library.spec.ts e2e/sign-in.spec.ts e2e/phone-width.spec.ts`
      passed in a stack of its own on desktop-wsl, 9 tests in Chromium. It ran as 1.2's gate on the code 1.2 committed,
      so it stands for this check (the Owner's choice, so that a bar that didn't fit would be fixed inside 1.2)

### **Phase 2:** The server keeps two ordered lists and puts a mark back

_Mode:_ `layer` — closes on the stored form, saves, moves, reads and reversals, with their API and types settled.

_Exit criterion:_ the API, migration and concurrency tests for criteria 2 to 7 pass, and the committed OpenAPI schema
and types match.

- [x] **2.1 A record stores its lists and places, and the flags reach the browser — R1, R2, R4, R5**

    **Goal:** The database refuses a record that breaks a list's rules, existing records are in no list, and every
    answer that carries a film's state says whether it is in each.

    - [x] **2.1.a Write model and migration tests** (`test_models.py`, `test_migrations.py`)
        - `test_models.py`: the database refuses each of the eight invalid states (Next Up off the watchlist, an unliked
          favorite, either list without its rank, a rank of 0 listed or departed) and accepts a film out of a list that
          keeps a rank; each list orders by rank, then film ID
        - `test_migrations.py`: an existing record comes through with both flags false and no ranks; an insert through
          the pre-migration model gets both flags false from the database; reversing drops the four columns and leaves
          the rows as they were
        - Seen failing before the code; the refusals failed against the columns without their constraints

    - [x] **2.1.b Add the fields, constraints and migration**
        - `UserMovieData` gains the two flags (`default=False`, `db_default=False`) and the two nullable ranks, with six
          check constraints: Next Up on the watchlist, a favorite liked, each list with its rank, each rank at least 1.
          Migration `0006_usermoviedata_favorite_rank_and_more`, generated
        - `UserMovieDataQuerySet.next_up()` and `.favorites()` order by rank, then film ID
        - `create_user_movie_data` supplies the watchlist and rank 1 for Next Up, and the like, Watched and rank 1 for
          Favorites, unless a test gives them

    - [x] **2.1.c Serve the flags everywhere `UserMovieDataSchema` is served**
        - `UserMovieDataSchema` and `get_for_movie`'s defaults carry both flags; the ranks aren't served. Tests show them
          on record reads and saves, the Library, discovery and details (the movie app), entry reads and writes, and an
          untracked film's defaults; `test_schemas.py` and the exact save checks list them
        - Types regenerated; `useUserMovieState`'s defaults, `createMockUserMovieData` and `card-layout.spec.ts`'s typed
          fixture gain both flags

    - [x] **2.1.d Run the tests of both apps and the type-check - should now PASS**
        - `apps/user_movie_data/` and `apps/movie/`: 1,076 passed; `makemigrations --check` clean; ruff and pyright
          clean; the schema regenerates unchanged. Frontend: 900 tests in 61 files, ESLint, Prettier and the type-check
          clean. `card-layout.spec.ts`, whose typed fixture changed alone, didn't run: its stack twice failed to start
          on desktop-wsl (a name lookup), and CI runs it

- [x] **2.2 A save joins a list at a place, and a full list refuses — R3, R6, R7, R11**

    **Goal:** One save puts any film in a list at the number asked for, with what the list requires, or changes nothing
    and says why.

    - [x] **2.2.a Write API tests in `tests/integration/test_list_saves.py`, each for both lists**
        - 49 cases: companions supplied and recorded once; favoriting an unwatched watchlist film marks it watched and
          takes it off; positions at the start, middle, past the end and none, and 422 for 0, a negative, a fraction,
          `true`, null and text; each contradiction 400 with no TMDB request; a flag at its present value changing
          nothing while the save's other fields apply; the 101st refused with 409 and its message, the whole save rolled
          back, for a stored film and a new one, and a two-list join refused when either list is full; another user's
          rows and other films' `updated_at` untouched
        - `test_list_concurrency.py`: two joins for the last place, a join in each list at once with shared films, and a
          join whose record is deleted after its lookup, created again in its place with the whole order checked
        - Seen failing before the code (46 of 52); each refusal, no-change, lock and retry test failed against a narrow
          break, restored after

    - [x] **2.2.b Implement joining in a new `services/list_order.py`**
        - `UserMovieDataPatchSchema` gains both flags and both positions, a position a strict integer of at least 1 that
          may be omitted but not null (Pydantic's `MISSING` default, so the schema shows it optional and non-null)
        - `prepare_list_joins` takes the joins out of the save, supplies their companions and refuses contradictions
          before the card lookup. `lock_join_records` locks the user's row, creates the record unlocked, then locks it
          with the lists' members in primary-key order, trying again in a released savepoint when a deletion won.
          `apply_list_joins` refuses a full list and inserts the film at its place; the listed members' ranks are written
          as consecutive numbers, by `QuerySet.update` on those that change, so a departed film's kept rank is untouched
        - `previous` carries the two flags without `CHANGE_FIELDS`. Request types regenerated here, since the request
          schema changes
        - Until 2.3, a save that takes a Next Up film off the watchlist (favoriting it unwatched, or un-watchlisting it)
          fails the database constraint: leaving is 2.3's

    - [x] **2.2.c Run the app's tests, and the concurrency tests repeatedly - should now PASS**
        - `apps/user_movie_data/` and `apps/movie/`: 1,128 passed. The list concurrency tests ten times with the save and
          delete ones in one stack: 38 passed. `makemigrations --check`, ruff, pyright and the type-check clean; the
          schema regenerates unchanged

- [x] **2.3 Leaving by any path closes the list up and keeps the number — R1, R2, R8, R9**

    **Goal:** A film that leaves a list, however it leaves, remembers the number it had then, and changes no other row.

    - [x] **2.3.a Write tests for each path, beside 2.2's**
        - `test_list_saves.py`: Next Up left by its flag, by leaving the watchlist, and by a like or a rating that marks
          an unwatched film watched; a watched film that stays on the watchlist stays. Favorites left by its flag (the
          like kept), by un-liking and by un-marking Watched. Favoriting an unwatched Next Up film leaves Next Up
        - The kept number is the film's index as it left, with gaps before it and ties broken by film ID; a later join's
          renumbering doesn't move it; no other row's rank or `updated_at` changes; one save leaves both lists, and one
          leaves one list while joining the other
        - `test_entries_api.py`: a new entry that takes the film off the watchlist leaves Next Up; an entry created or
          edited with `liked` false leaves Favorites
        - Seen failing before the code (16 of 17); the no-change and tie-break tests failed against narrow breaks,
          restored after

    - [x] **2.3.b Implement leaving in the shared rules**
        - `apply_list_leaves` (`services/list_order.py`) runs after the record's own rules and before it is saved, in
          `save()`, entry `create()` and `edit()`: a listed film leaves when its flag was sent false or its watchlist or
          like is gone, keeping as its rank one more than the listed films before it, counted in the same transaction
          under the caller's lock on its own row. It takes no user lock and writes no other row
        - `prepare_list_changes` makes a flag sent false a leave beside 2.2's joins, so one save can leave one list and
          join the other. This closes 2.2's gap: a save taking a Next Up film off the watchlist now leaves Next Up

    - [x] **2.3.c Run the app's tests - should now PASS**
        - `apps/user_movie_data/` and `apps/movie/`: 1,144 passed; the concurrency tests five times with the save and
          delete ones: 23 passed (builder's run). `makemigrations --check`, ruff and pyright clean; no schema change

    - [x] **2.3.R A film leaving both lists takes both its numbers from one moment**
        - The independent review (2.9) found `apply_list_leaves` counting each list in its own statement: under READ
          COMMITTED, another film of the account leaving or being deleted between the two left the film numbers from
          two moments, and an Undo put it in different places. Both lists' counts are now one aggregate statement; one
          list keeps its single count, and the leave still locks only its own row
        - `test_list_concurrency.py`: an earlier film's leave, and its deletion, committed between the statements by a
          connection hook; failed with `(2, 1)` before the fix, and an Undo now puts the film in the same place in both.
          Its fix check had the test assert the one snapshot its hook allows, `(2, 2)`, seen failing `(1, 1)` against a
          count that drops the tie on rank (restored); with `test_list_saves.py`: 89 passed
        - `apps/user_movie_data/`, `apps/movie/` and `apps/core/`: 1,634 passed; the concurrency tests ten times with
          the save and delete ones: 118 passed. Ruff and pyright clean

- [x] **2.4 An Undo returns a film to its number, and the answer says what changed — R7, R10, R17**

    **Goal:** An Undo puts a film back where it was if its list has room, and a save's answer tells the browser the
    state before it without a second read.

    - [x] **2.4.a Write tests for Undo and for the answer**
        - `test_list_saves.py`: an Undo rejoins at the kept number after a renumbering, last when the list is shorter
          and last with none kept, and a position it sends still wins; a join that isn't an Undo is last whatever was
          kept. An Undo into a full list restores the rest and names it; one naming only the watchlist leaves the film
          in the pool; one after the record's deletion joins both lists last with new join times; one joining both lists
          with Favorites full joins Next Up and names `favorites`. A non-Undo join into a full list is still 409
        - `test_user_movie_data_api.py`: a save's answer is a read's fields plus `before` and `full_lists`;
          `test_entries_api.py`: a new entry's answer gains `before`, an edit's and a deletion's exactly don't
        - Seen failing before the code (18 cases); placement, pool, capacity and schema tests failed against narrow
          breaks, restored after

    - [x] **2.4.b Implement the returns and the two answers**
        - `UserMovieDataSaveResponseSchema` extends `UserMovieDataSchema` with `before` (`UserMovieStateSchema`, the six
          values) and `full_lists` (`next_up`, `favorites`); `UserMovieEntryCreateResponseSchema` extends the entry write
          answer with `before`. No field is named `record` beyond the entry answer's own
        - `save()` returns `UserMovieDataSaveResult` (record, created, before, full_lists). `apply_list_joins` takes an
          Undo's kept rank as its position, and on a full list skips that list for an Undo, naming it, while the
          companion still applies; it refuses as before otherwise. Tests that unpacked the pair read the result

    - [x] **2.4.c Regenerate the API types, and run the tests and the type-check - should now PASS**
        - Types regenerated; `saveUserMovieData` and `createMovieEntry` return the new answers, carried by
          `movieWriteOptions`, `saveMutationOptions`, `entryMutationOptions` and `writeEntry`; edit and delete keep
          theirs. Every MSW handler and fixture faking a save or a new entry answers as the server does
        - `apps/user_movie_data/` and `apps/movie/`: 1,161 passed; the concurrency tests five times: 23 passed
          (builder's run). The whole frontend suite, since 33 test files changed: 3,665 passed. ESLint, Prettier, the
          type-check, ruff, pyright and `makemigrations --check` clean; the schema regenerates unchanged

    - [x] **2.4.R Two faked saves answer with a state the server can give**
        - The independent review (2.9) found `MovieCardControls.test.tsx`'s Like and `LibraryHistory.test.tsx`'s save
          answering a liked, unwatched film. Both now answer it watched, the History save with its watched `before`;
          the two files: 33 passed
        - Its fix check found the History file's other save answering an unwatched `before`, and both saves without
          the film's viewing in the History they read. Both now answer the probe's watched `before`, `has_entries` and
          the viewing's day; the file: 12 passed

- [x] **2.5 A move puts a film at a number — R11, R12**

    **Goal:** One request reorders a list and changes nothing else, within a limit of its own.

    - [x] **2.5.a Write API tests in `tests/integration/test_list_moves.py`, each for both lists**
        - Moves to the start, the middle, the end and past it, the others closing up, answering the film's record; no
          flag, join time, `updated_at`, rating, History row or TMDB request changes; the other list keeps its order
        - 409 for a film not in the list, one with no record and another user's; 422 for another list, 0, a negative, a
          fraction and text; 401 with no user
        - `test_list_concurrency.py`: a move against a leave keeps the departed film's number; a move against
          `delete_records`, either first, serializes. `test_save_limits.py`: the 121st move in a minute is 429 while
          saves pass, accounts count apart, and an unreachable cache lets a move through
        - Seen failing before the code (50 cases); side-effect, lock and counter tests failed against narrow breaks,
          restored after

    - [x] **2.5.b Implement `PUT /user-movie-data/{tmdb_id}/place`**
        - `UserMovieListMoveSchema` (`list`, `position`); the route calls `UserMovieDataService.move()`, which runs
          `move_list_member` in one transaction: the user's row, then the list's members in primary-key order, the film
          refused with 409 if not listed once locked, ranks written through the joins' shared `_write_ranks`
        - `main` doesn't have search suggestions' base class, so `SaveThrottle` takes a key prefix and `MoveThrottle`
          overrides it (`movie-move`): 120 moves a minute per account, no daily limit; the rest of `SaveThrottle` stands

    - [x] **2.5.c Regenerate the API types, and run the tests, the concurrency tests repeatedly - should now PASS**
        - `apps/user_movie_data/`, `apps/movie/` and `apps/core/`: 1,577 passed; the concurrency tests ten times with
          the save and delete ones: 98 passed. Types regenerated and reproduce; the type-check, ruff, pyright and
          `makemigrations --check` clean

- [x] **2.6 The Library endpoint reads a list, the pool and the queue — R13**

    **Goal:** Each page's read is one request whose order is the same whatever else it asks for.

    - [x] **2.6.a Write API tests in `test_watchlist_endpoint.py`**
        - Next Up, Favorites, the pool and the watched films not in Favorites; a false filter alone narrows the tracked
          films; absent leaves them all
        - `place` by rank then film ID whatever the direction, and 422 with neither list or both true; `queue` is Next Up
          by place then the pool newest first, across pages, whatever the direction, a pool film's kept rank not moving
          it, and 422 without `watchlist`; "date added" under combined filters unchanged
        - `test_library_service.py`: `place` and `queue` over 200 ranked and pool films keep two queries, beside the
          default sort's test
        - Seen failing before the code (22 cases); each ordering test failed against a narrow break, restored after

    - [x] **2.6.b Implement the filters and sorts**
        - `LibraryQuerySchema` gains `next_up` and `favorite` (`bool | None`) and the `place` and `queue` sorts, with a
          model validator for the two refusals (422). Only a true flag replaces `with_state()`; a false one narrows
        - `ordered_for_library`: `place` orders by the list's rank, then film ID; `queue` by Next Up's rank for current
          members only, then the pool's `watchlist_added_at` descending, then film ID

    - [x] **2.6.c Regenerate the API types, and run the tests - should now PASS**
        - `apps/user_movie_data/` and `apps/movie/`: 1,233 passed. Types regenerated and reproduce; the type-check, ruff,
          pyright and `makemigrations --check` clean

- [x] **2.7 A press puts back the film's last mark — R14, R15, R16, R17, R18**

    **Goal:** Pressing a control again within two minutes leaves the film as it was before the mark, and nothing else is
    ever put back.

    - [x] **2.7.a Write tests for what a press is, in `tests/integration/test_mark_reversal.py`**
        - Two fields, a field that can't be pressed, a position, an unknown key and `undo: true` each answer 400;
          `time_zone` is allowed. With no mark, a press is an ordinary save with `reversed` false; favoriting into a
          full list, and again after a reversal into one, answers 409

    - [x] **2.7.b Write tests for what it puts back**
        - For Like, Watched, the rating, the watchlist and Favorites: the fields, join times and ranks the mark changed
          return, with a join time and a rank from before an earlier removal as they were; only the mark's History rows
          go and none is written; `reversed` true and `before` the marked state
        - A rejoin at the kept number into a list reordered or shortened meanwhile, the whole order checked; a full
          list named and the rest restored; a move in a list the mark didn't change kept

    - [x] **2.7.c Write tests for when it doesn't**
        - After two minutes, another save, an entry's create or edit, a reversal, the record's deletion or a lost
          memory; for another field or value, or without `press`. Still reversible after an entry's deletion and a move
        - An unreachable cache, an invalid stored value and a failing delete: an ordinary save, the error logged by its
          type alone. Marks at the same time on two films of one user, and one film of two users, stay apart
        - Seen failing before the code (33 cases); the "isn't reversed" tests failed against six narrow breaks
          (skipping the age and `updated_at` checks, a fallback copy, skipping the field and value match, remembering
          the reversal, accepting an invalid value or a failed delete), restored after

    - [x] **2.7.d Implement presses in a new `services/mark_memory.py`, and `press` in the schemas**
        - `UserMovieDataPatchSchema.press`, with a wrap validator refusing unknown keys on a press (Ninja otherwise
          drops them); `press_field` refuses the rest with 400. The answer and `UserMovieDataSaveResult` gain `reversed`
        - A press locks as a join does, with both lists' members, since which list it may rejoin is known only once the
          memory is read under the record's lock. `MarkMemory` keeps `movie-mark:<record id>` for two minutes: the
          field, `UserMovieStateSchema` before the mark, the three join times, the two ranks, the mark's time and
          `updated_at` after the save, validated on read and deleted before a reversal uses it
        - `_restore_mark` sets the remembered values itself and deletes that record's History rows at the mark's time;
          `restore_list_memberships` rejoins a list the mark left at its kept number through `apply_list_joins` and
          returns a list it joined to its earlier rank, leaving the other list alone

    - [x] **2.7.e Regenerate the API types, and run the app's tests - should now PASS**
        - `apps/user_movie_data/`, `apps/movie/` and `apps/core/`: 1,632 passed; the concurrency tests ten times with the
          save and delete ones; the frontend suite (3,665, the save fixture gaining `reversed`). Types regenerated and
          reproduce; the type-check, ruff, pyright and `makemigrations --check` clean

- [x] **2.8 ADR-054 and ADR-055 record the lists and the reversal — R49**

    **Goal:** A later reader can find why the lists are stored, joined, moved and read as they are, and why the server
    reverses a mark.

    - [x] **2.8.a Write ADR-054, reading `Proposed`**
        - `adr-054-order-next-up-and-favorites-on-the-film-record.md`: D1 to D9 and D12's clause on which list changes
          show a toast, written against the server as built (storage, joins and leaves, moves, locks, reads); extends
          ADR-047, ADR-048 and ADR-051

    - [x] **2.8.b Write ADR-055, reading `Proposed`**
        - `adr-055-reverse-a-films-last-mark-on-the-server.md`: D10 to D13; supersedes ADR-048 and ADR-051 in part, as
          § 8 says. The superseded Status lines are left to 5.6

    - [x] **2.8.R ADR-054 states the rows a two-list save or a press locks**
        - The independent review (2.9) found its bound of 100 rows short: a save joining both lists renumbers up to
          198, and every press locks both lists' members, up to 200
        - Its fix check found ADR-055's fallback naming a lost or failing cache only: its Negatives now add a reversal
          that fails in the database after reading its entry

- [x] **2.9 An independent review reads the server's part — R1 to R18**

    **Goal:** Defects in the stored form, locks and API are found before the browser's part is built on them.

    - A fresh-context reviewer (Astra, xhigh, on a clone) read `5ce2aaf6..6e238959` less the task list under
      `AGENTS.md`'s review guidelines, with the PRD and the plan as it stood before the phase; two fix checks followed.
      The review log records each round, and the Owner approved each disposition set before any fix
    - The review: six findings, all minor once verified. Fixed: two save fixtures (2.4.R) and ADR-054's row bound
      (2.8.R). Accepted as limits in PRD § 6 (amendment, 2026-11-27): a reversal that fails in the database, and an
      account deleted from the admin during a list write. Declined: the generated PATCH type's required fields, as
      before this change
    - Fix check round 1: six findings. The two-list departure, first accepted, was fixed at its cause instead (2.3.R);
      ADR-055's fallback (2.8.R) and History's fixtures (2.4.R) fixed; the admin limit restated truly; two declined.
      Round 2: four findings; the departure test tightened (2.3.R) and the admin line scoped; two declined. The Owner
      closed the review there

### **Phase 3:** A row orders Next Up, measured at a hundred films

_Mode:_ `slice` — closes on a film put at any number, by typing and by dragging, in a row and an Arrange that stay
fast at 100 films.

_Exit criterion:_ every figure of R38's measurement is within its limit, and `list-order.spec.ts`'s ordering steps pass
in Chromium and in WebKit.

- [x] **3.1 The browser reads Next Up as one list, and a move is one of the film's writes — R23, R24, R25**

    **Goal:** The order in view is the visitor's latest until the server's is read, and no read that a move overtakes is
    ever shown over it.

    - [x] **3.1.a Write the tests in `hooks/movie/__tests__/useListMove.test.tsx`, with MSW**
        - 19 cases with the real query client and write queue: a move shown before its answer behind the film's save,
          add or Undo, a film not in the copy left alone; an overtaken read dropped and one read after the last move,
          on success or failure; Retry and a same-tick Library refresh held; Home's watchlist reread after Next Up
          moves only; a failed move, a 409, a lost move and an unreadable list; a refusal settling off the page, and a
          move settling before React renders; the announcement; an earlier account's late answer
        - Seen failing before the code (19 cases); each "doesn't happen" case failed against a narrow break (15 breaks,
          among them the film's scope removed, `enabled` as a render-time flag, Retry as `refetch()`, the subscription
          removed and its ownership check removed), restored after

    - [x] **3.1.b Build the list's query, the move's service and its mutation**
        - `orderedMovieListQuery` in `lib/queries.ts`: `[...libraryKey, params]` with `next_up` or `favorite`,
          `sort=place` and 100 films. `useOrderedMovieList` (in `useListMove.ts`) serves each list, `enabled` asking
          the mutation cache for a pending move of that `kind`, queued ones included; its Retry invalidates the list
        - `moveUserMovieData` in `userMovieDataService.ts`; `useListMove` spreads `movieWriteOptions` with `kind`
          `next_up` or `favorites`. `onMutate` cancels the list's read, reorders its copy (a position past its end goes
          last) and announces; the request keeps the asked position for the server
        - One mutation-cache subscription per query client (a `WeakSet`), made by the first move's `onMutate`: on a
          move's success or error from the current account, it invalidates the list when none of its moves is pending,
          and Home's watchlist after a Next Up move; a 409 invalidates `libraryKey`. Toasts: "Couldn't confirm the
          move." and "The film has left the list."
        - `useUserMovieState` reads a move's answer as a save's and overlays pending fields for saves alone;
          `MovieWriteResponse` widens to the record's schema

    - [x] **3.1.c Run the tests - should now PASS**
        - The new file with four write-layer files: 74 passed. The whole frontend suite: 3,684 passed (a login-dialog
          test that failed once in the builder's run passed on its own and here). ESLint, Prettier and the type-check
          clean

- [x] **3.2 A row scrolls sideways at every width — R26, R27, R28**

    **Goal:** Every film in the list is reachable in one row at any width, with cards no narrower than 138px.

    - [x] **3.2.a Write the layout and row tests**
        - `orderedMovieRowLayout.test.ts`: one fewer than `libraryColumnCount` at `md` and up (3, 4 and 6 at 768, 1024
          and 1280px), at least one; below `md` the grid's count and part of the next; no card under 138px at the six
          widths. `OrderedMovieRow.test.tsx`: arrows on the edges with more films at `md` and up only, named "Previous
          films" and "Next films"; every film in order past twenty; lazy posters; no native dragging
        - `Watchlist.test.tsx`: a ranked film in the row and not the grid, which reads the pool; no row with none
          ranked; Retry for the pool alone. `user-movies.ts`, the journey and `LibraryScrollReturn.test.tsx` answer by
          the request's filters, sort and page
        - Seen failing before the code; the "doesn't happen" cases failed against five narrow breaks, restored after

    - [x] **3.2.b Build the row in `components/movie/library/`**
        - `OrderedMovieRow` under its `h2`: a list with native scroll snap, round solid arrows at `md` and up, every
          film; on the Watchlist for signed-in visitors, above the sort and the grid with a `Separator` between. The grid
          reads `watchlist=true&next_up=false`. Below `md` a card leaves a quarter of the next in view (judgment call)
        - `usePosterScroll` takes the column rule, `posterRowLayout` by default, and remeasures when it changes;
          `PosterScroller` and its tests unchanged. `MovieCard` gains `posterLoading` and `draggable`, in its memo
          comparison; `MIN_CARD_WIDTH` (138) shared in `gridConstants.ts`
        - With every watchlist film ranked, the grid's empty message shows until 4.8's strip replaces it

    - [x] **3.2.c Run the tests - should now PASS**
        - The whole frontend suite: 3,699 passed. ESLint, Prettier and the type-check clean. Browser specs, Chromium:
          `card-layout.spec.ts` (also 2.1's, unrun then), `library.spec.ts` and `phone-width.spec.ts` passed; the last
          ran on a second try, its first stack failing the database name lookup on desktop-wsl before any spec

- [x] **3.3 A number moves a film — R31**

    **Goal:** Typing a place moves the film there, and a slip is put back without a save.

    - [x] **3.3.a Write the number field's tests**
        - `WatchlistPlace.test.tsx`, 13 cases through the Watchlist page: Enter and leaving each move; past the end is
          last; Escape, empty, zero, a negative, a fraction, a word and an unchanged number restore with no request;
          Enter scrolls the row and not the page, with and without reduced motion; leaving scrolls neither; no second
          move on leaving after Enter; the name "Place of {title} in Next Up", and the number from the read after a
          refused move
        - Seen failing before the code (13 cases); the "doesn't happen" cases failed against narrow breaks (a page
          scroll added, a reveal on leaving, a replayed Enter, a save of a slip or an unchanged number), restored after

    - [x] **3.3.b Build the field and put it on the row's cards, then run the tests - should now PASS**
        - `MoviePlaceInput` (`components/movie/library/`): `title`, `listName`, `position` (or `null`),
          `maxPosition` and `onPlace(position, trigger)`; Chakra's `Input` with the `outline` recipe and semantic
          tokens, 44 by 36px. It saves a changed whole number of at least 1, clamped to the end; Enter clears the
          draft, so leaving isn't a second move
        - `MovieCard` gains a `posterControl` slot at the poster's top corner. `OrderedMovieRow` places the field on
          Next Up's cards (`editNextUpPlaces`, the Watchlist's row) through `useListMove`; after an Enter the row
          reveals the film with `usePosterScroll`'s new `reveal`, smooth or instant under reduced motion. Snap areas
          sit on index-keyed boxes, so the browser doesn't follow a moved card when the field loses focus
        - The whole frontend suite: 3,712 passed. ESLint, Prettier and the type-check clean. Browser specs, Chromium:
          `card-layout.spec.ts` and `library.spec.ts` passed

- [x] **3.4 A drag moves a film — R36**

    **Goal:** A film can be dragged to any place by mouse or touch, and a drag that is dropped, cancelled or overtaken
    never moves the wrong film.

    - [x] **3.4.a Write the hook's tests with pointer events, for both axes**
        - `useDragOrder.test.tsx`, 20 cases on x (the row's cards) and y (handles in an open dialog): a drop at the
          place reached across a scroll; none outside the list or back in place; a short press still a click, and the
          click after a drop opens nothing; Escape restores and leaves the dialog open; a cancelled pointer, lost
          capture, and a change in the films or their order cancel with nothing sent; no start below `md`, by touch on
          the row, on a control, or by a second pointer; handles by mouse and touch at 390 and 1024px; edge scrolling
          on both axes. `WatchlistPlace.test.tsx`: a drop shows at once, sends one move and is read after
        - `tests/helpers/drag-geometry.ts` supplies item sizes, scroll and pointer capture to jsdom
        - Seen failing before the code (18 cases); the "doesn't happen" cases failed against narrow breaks (bounds and
          unchanged-place checks, Escape's propagation, the cancel handlers, the order comparison, the start rules, the
          click guard, pointer identity, the threshold), restored after

    - [x] **3.4.b Build `useDragOrder`, then run the tests - should now PASS**
        - `hooks/movie/useDragOrder.ts`: `{ axis, mode, enabled, itemIds }` gives `itemProps(index, onPlace)` and
          `handleProps` (32px, `touch-action: none`, hidden from assistive technology, out of the tab order). Card mode
          takes a primary mouse press off the card's controls; handle mode takes mouse or touch at any width. Six
          pixels start it, with pointer capture and scroll snap off; the place is the travel plus the list's scroll in
          strides; edges scroll each frame. Escape is caught at the window's capture phase before a dialog's; the
          gesture's click is consumed. A drop settles over 150ms, at once under reduced motion
        - From the trial's hook: the stride and edge scrolling; new: the drop's bounds, cancelling on a changed list,
          and pointer-specific cancels
        - `OrderedMovieRow` uses it at `md` and up on the Watchlist's Next Up cards, a drop a move through
          `useListMove`, whose returned function is now stable; the card's poster control is memoized
        - The whole frontend suite: 3,733 passed (the login-dialog test that failed once in the builder's run passed
          alone and here). ESLint, Prettier and the type-check clean. `library.spec.ts` passed in Chromium; dragging
          in a real browser is 3.8's

- [x] **3.5 Arrange opens the whole list — R33, R35**

    **Goal:** Every film can be seen, numbered, dragged and taken out in one place, at any width.

    - [x] **3.5.a Write Arrange's tests**
        - `WatchlistArrange.test.tsx`, 11 cases with MSW: offered at two films and not at one; the whole list in one
          shared read, each film's number, handle and remove button named for it; open with one, closed with none;
          numbers and drags (a mouse grip on desktop, a touch grip on a phone) moving with the list's name, for both
          lists; removals sending `user_next_up: false` or `user_favorite: false` behind the film's own move, the read
          held meanwhile; a failed later read keeping the order with the list's message and Retry; a film rejoining
          after Retry removable again; focus back on "Arrange" after Done
        - Seen failing before the code (9 failing at the opening step, the rest by narrow breaks: Arrange offered at one
          film, closed at one, a read during a held move, a separate queue for saves, a forced read on open), restored
          after

    - [x] **3.5.b Build it as a dialog, full screen below `md`, then run the tests - should now PASS**
        - `ArrangeMovieListDialog` (`list`, the shared read, `open`, `onOpenChange`, `finalFocusEl`): Chakra's `Dialog`
          at `md` and up and a full-screen `Drawer` below, the theme's recipes; fixed-height rows with a grip
          (`useDragOrder`'s handle mode, hidden from assistive technology), `MoviePlaceInput` and a remove button ("Move
          {title} out of Next Up", "Remove {title} from Favorites") through the existing save and the film's queue;
          Done closes it
        - "Arrange" (outline, `sm`) beside the Next Up heading through `OrderedMovieRow`'s new `headerAction`.
          `OrderedMovieListError` shows the list's message and Retry, in Arrange and under the row on the Watchlist,
          where 3.7 then settled the row's
        - The whole frontend suite passed (149 files). ESLint, Prettier and the type-check clean. `library.spec.ts`
          passed in Chromium; Arrange in a real browser is 3.8's

- [x] **3.6 A hundred cards are measured, and corrected if they are slow — R38**

    **Goal:** The row and Arrange are known to stay within R38's limits before anything else is built on them.

    - [x] **3.6.a Measure a production build**
        - A one-off Playwright script, not committed, against `npm run build`'s output for `0e3f548a`, built and served
          with `vite preview` on the runner, the app pointed at the preview's origin. It answers the API itself with
          100 films in Next Up, signs the visitor in through stored tokens, and slows Chromium's CPU 4 times over CDP.
          Each figure is the worst of 3 runs in fresh contexts, a rule fixed before any figure was seen
        - Machine: desktop-wsl (Intel Core i9-12900K, 24 threads, 16 GB, WSL2), the CineXplorer timing machine, run
          `defd5e51` through the browser check's route, which also stood up its own idle test stack beside it. No other
          run on desktop-wsl overlapped it, and the pool showed it free before and after. Chromium 156.0.8078.4's
          headless shell; its full build didn't start under WSL
        - The figures, all over:

          | Figure                               | Limit  | Runs (ms)           | Worst    |
          | ------------------------------------ | ------ | ------------------- | -------- |
          | Row's first draw                     | 200 ms | 1,375, 1,420, 1,463 | 1,463 ms |
          | Arrange's first draw                 | 200 ms | 637, 762, 674       | 762 ms   |
          | Row, a move by number to its frame   | 200 ms | 559, 518, 507       | 559 ms   |
          | Arrange, a move by number            | 200 ms | 637, 696, 643       | 696 ms   |
          | Row's drag, frame intervals' p95     | 50 ms  | 50.1, 50.0, 49.9    | 50.1 ms  |
          | Arrange's drag, frame intervals' p95 | 50 ms  | 150.0, 183.2, 150.0 | 183.2 ms |

        - The position check, unslowed in Chromium: a film dragged past the row's edge to place 9 (6 in view) and past
          Arrange's to place 15 (9 in view) sent that place in one move and showed there after. WebKit's passed too (3.8.b)
        - The script is kept outside the repository for 6.1

    - [x] **3.6.b If a figure is over, show only posters out of view, and measure again**
        - `useMovieListVisibility`: each list starts compact; a layout effect compares each item's box with the list's
          and makes whole every item with any part in view before paint, and an `IntersectionObserver` on the list
          follows scrolling and drags after. Focus entering an item makes it whole while focus stays inside
        - The row's card out of view (`MovieCard`'s `posterOnly`) keeps its linked poster and an empty block of its
          details' height, so sizes, snap, `reveal` and drags are unchanged. An Arrange row out of view keeps its
          poster, title and number at its height; its year, remove button and grip return in view or on focus
        - Ahead of 4.5, prompted by the brief: in Arrange, a removal moves focus to the next film's remove button, or the
          one before at the end; a pending removal is `aria-disabled` so the button keeps focus
        - Tests (`OrderedMovieRow.test.tsx`, `WatchlistArrange.test.tsx`, with `tests/helpers/list-geometry.ts`): partly
          visible items whole before any observer callback, controls following scroll, Tab from the last item in view
          reaching the next film's link or number, which keeps its controls while focused; seen failing first, and
          against five narrow breaks (no layout pass, everything whole first, kept after scrolling out, whole before
          focus, kept after focus leaves). Existing tests kept their assertions; their setups supply a viewport
        - Checks: the whole frontend suite, 3,748 of 3,749: the one failure, the login dialogs' reset-key test, is
          intermittent and outside this change (it passed alone, 14 of 14, and failed once in the builders' full runs at
          3.1 and 3.4); captured in the inbox on the Owner's approval. ESLint, Prettier and the type-check clean.
          `card-layout`, `library` and `phone-width` passed in Chromium
        - Measured again on desktop-wsl, the same way (run `dd94c19d`, pinned with `--runner`; no overlapping run; the
          headless shell). A first try (`ec020ff7`) was placed on another machine and discarded. Still over on five:

          | Figure                               | Limit  | Runs (ms)          | Worst    |
          | ------------------------------------ | ------ | ------------------ | -------- |
          | Row's first draw                     | 200 ms | 544, 457, 498      | 544 ms   |
          | Arrange's first draw                 | 200 ms | 656, 597, 650      | 656 ms   |
          | Row, a move by number to its frame   | 200 ms | 271, 251, 267      | 271 ms   |
          | Arrange, a move by number            | 200 ms | 416, 354, 393      | 416 ms   |
          | Row's drag, frame intervals' p95     | 50 ms  | 50.0, 50.0, 33.5   | 50.0 ms  |
          | Arrange's drag, frame intervals' p95 | 50 ms  | 83.4, 100.0, 100.0 | 100.0 ms |

        - Still over, so it goes back to the PRD: the posters cut the row's first draw by nearly two thirds, but every
          film still mounts its card or row and its own data hooks, and a drag or move draws the whole list again

    - [x] **3.6.c If a figure is still over, make render work that changes no behavior, and measure again**
        - A drag's preview writes its transforms to the dragged film and the neighbours it passes, drawing no film
          again; a move by number draws only the films whose place changed; `MovieCard` mounts the film's data and
          save only with its details, keeping one poster link across the switch; each list's first draw measures
          light shells, so a film in view renders once; Arrange mounts its removal controls in view or on focus and
          shares one ranked style across its number fields; `useListMove()` builds a film's move in its write queue
          when it is sent, so no list item holds a mutation
        - `OrderedMovieRendering.test.tsx`, nine cases on render counts (pointer moves 16 shell renders to 0; a short
          move 9 to 2; a poster or number in view 2 to 1; mutation observers past the view 2 to 0; per-field styling
          8 to 0), each failing first. One existing setup changed, `useListMove.test.tsx`'s fixture, for the hook's new
          shape; no assertion changed
        - Checks: the whole frontend suite, 3,758 passed. ESLint, Prettier and the type-check clean. `card-layout`,
          `library`, `phone-width` and `browse` passed in Chromium
        - Measured again on desktop-wsl (run `f271e1cc`, `83faf12e`, the headless shell, worst of 3 at 4x), with
          search-suggestions holding its checks there for the run; two earlier tries overlapped its browser checks and
          weren't counted. The moves and drags passed; the first draws, 323 and 364 ms, were over 200 ms, so the Owner
          set a first draw's limit at 400 ms from this measurement (PRD amendment, 2026-11-27). Within every limit:

          | Figure                               | Limit  | 16 films | 100 films, runs (ms) | Worst   |
          | ------------------------------------ | ------ | -------- | -------------------- | ------- |
          | Row's first draw                     | 400 ms | 205      | 323, 315, 313        | 323 ms  |
          | Arrange's first draw                 | 400 ms | 234      | 347, 364, 362        | 364 ms  |
          | Row, a move by number to its frame   | 200 ms | 157      | 143, 165, 170        | 170 ms  |
          | Arrange, a move by number            | 200 ms | 144      | 170, 173, 188        | 188 ms  |
          | Row's drag, frame intervals' p95     | 50 ms  | 16.8     | 16.8, 16.8, 16.7     | 16.8 ms |
          | Arrange's drag, frame intervals' p95 | 50 ms  | 16.8     | 16.7, 16.7, 16.7     | 16.7 ms |

        - The position check passed again: past the row's edge to place 9 (6 in view), past Arrange's to 14 (9 in view)

- [x] **3.7 The row stands above the pool's grid, and says when it can't be read — R26, R29, R30**

    **Goal:** Next Up and the pool appear together, the grid's rows stay where they belong, and a failed read never
    hides the films that did load.

    - [x] **3.7.a Write the tests in `Watchlist.test.tsx`, `LibraryGrid.test.tsx` and `LibraryScrollReturn.test.tsx`**
        - The row above the grid's loading view when the list answers first; an answered pool held until the list's
          first read settles; a first failure in the row's place, the pool shown through Retry; a later failure beside
          the ranked films, both sets kept during the refetch; the grid's rows following a section above that arrives,
          grows or goes; a saved scroll position and its rows restored when Next Up finishes after a return
        - Seen failing first (8), and against narrow breaks (no first-load gate; a gate on every fetch, which blanked the
          pool on Retry and on a later refetch; ranked films hidden on an error), restored after

    - [x] **3.7.b Join the two, then run the tests - should now PASS**
        - `LibraryGrid` takes `waitForFirstLoad` (the grid's first display and scroll restoration wait while it is true;
          its read starts at once) and `aboveRef`, observing the block above it with its own size. The Watchlist holds
          its header, Next Up and the sort control in that block, and waits while sign-in resolves or until Next Up's
          first read has settled (`useOrderedMovieList` gains `enabled` and `isFetched`)
        - A first failure shows "Couldn't load Next Up." and Retry in a section named Next Up; a later one, below the
          row's posters through its new `feedback` slot. Arrange keeps its own. The Library and History are unchanged
        - Checks: the whole frontend suite, 3,766 passed. ESLint, Prettier and the type-check clean. `library.spec.ts`,
          `tracking-journey.spec.ts` and `phone-width.spec.ts` passed in Chromium

- [x] **3.8 Check ordering in Chromium and in WebKit — R36, R37, R51**

    **Goal:** The segment's exit criterion is shown to hold, while replacing the drag hook is still cheap.

    - [x] **3.8.a Write `frontend/e2e/list-order.spec.ts` with the ordering steps**
        - Skipped on staging. It makes its own verified account through `docker compose exec` and removes it in
          `finally`, or, given `E2E_USERNAME` and `E2E_PASSWORD`, uses that account and leaves it to the host, which
          makes and removes it with `node frontend/e2e/list-order-account.ts create|remove` (with `COMPOSE_FILE` and
          `COMPOSE_ENV_FILES` naming the worktree's stack). Signs in through the login page and ranks the two seeded
          films by record saves
        - Numbers the second film 1, drags it back to second in the row at 1280px, drags its Arrange handle back to
          first at 390px (by touch over CDP in Chromium, by mouse in WebKit), checking each order, its save and the order
          after a reload, and Arrange's after reopening; scans the login page, the Watchlist and Arrange
        - Seen to fail against six narrow breaks (a number not moving, a drop sending the original place, Arrange
          refusing touch, a reload sorting by id, focusable controls hidden from assistive technology, Done unnamed),
          restored after

    - [x] **3.8.b Run it in Chromium with `stack-check`, then once in WebKit in Playwright's container against the
      browsable stack, with 3.6's drag past the edge, and record both**
        - Chromium: passed with `stack-check` (run `26a57cdb`, placed on this box), on `4ec9d544` with the spec, committed
          unchanged as `762bf4c8`
        - WebKit 27.2 in `mcr.microsoft.com/playwright:v1.64.1-noble`, against the worktree's browsable stack, with an
          account made from the host: the spec passed on `762bf4c8` (1 passed, 7.4 s), and 3.6's drag past the edge on
          `4ec9d544`'s build, the row to place 9 (6 in view) and Arrange to 14 (9 in view), each sending that place. The
          spec's first WebKit run never reached the page: inside the container `localhost` resolves to `::1` first, and
          the stack listens on `127.0.0.1` alone, so the mapping is `--network pasta:-4,-T,{SITE_PORT}`
        - The drag hook stands in WebKit: R37's fallback isn't needed

### **Phase 4:** Both lists and every mark work on their pages

_Mode:_ `slice` — closes, with Phase 5, on the whole journey: films added, ordered, taken out and put back on both
pages and Home.

- [x] **4.1 A save's toast says what the server changed, and its Undo restores that — R19**

    **Goal:** Every toast and Undo describes what that save did, whatever else was on its way when it was pressed.

    - [x] **4.1.a Write the tests in `useUserMovieState.feedback.test.tsx`**
        - Each list's add and removal titles, the descriptions for rules that take a film out of the watchlist, Next Up
          or Favorites, "Like removed", and the 8-second length when more than one of the six fields changed
        - Watched's answer held, Like queued behind it: only the Watched toast's Undo sends `user_on_watchlist: true`
        - An Undo offers no further Undo; its toast names a list before the watchlist, and a full list; a save refused
          as full shows the server's message and leaves the state as it was. Each "doesn't happen" case seen to fail
          against a narrow break, restored after
        - Today's cases keep their titles and Undos; the save and create handlers answer with `before`, `reversed` and
          `full_lists` through the tests' shared helpers. `EntryForm.test.tsx` and `WatchlistArrange.test.tsx` gained
          a case each (below)

    - [x] **4.1.b Give `saveFeedback` the answer's `before`, then run the tests - should now PASS**
        - `saveFeedback(before, record, sent)` compares the six fields (`UserMovieState`, now exported by the service),
          titles each list and the un-like, and returns a `duration` of 8 seconds when more than one changed
        - `undoFeedback(answer)`: an Undo's toast, from its own answer's `before`. The title is the first change in the
          order Next Up, Favorites, watchlist; the others follow as "Also …"; a full list adds "Next Up is full, so this
          film wasn't added back." (the title when nothing else changed). No toast otherwise, and never an Undo
        - A 409 naming a full list shows "Couldn't add to Next Up" or "Couldn't add to Favorites" with the server's
          message; the refused un-mark of Watched keeps its words
        - `SaveVariables.shown` is gone from every caller. Arrange's removal is no longer silent: it shows the list's
          toast with Undo, as any removal from a list does. The dialog's save of the record alone passes its answer's
          `before` as `EntrySavedResult.shown` (4.3's case, built here), and its "Saved" toast takes the save's length
        - Checks: the whole frontend suite (3,785); `tracking-journey` and `list-order` in Chromium

- [x] **4.2 Pressing a control again soon after puts its mark back — R14, R20**

    **Goal:** A visitor who marked the wrong film undoes it with the same control, and is told what else came back.

    - [x] **4.2.a Write the tests**
        - Like, Watched and the watchlist send `press` from a card's buttons, its menu and the film page's panel, and the
          rating from the panel ("Clear rating" included); the log and review dialogs, Undos and "Don't restore" never
          do. Arrange's Favorites removal is 4.6's
        - A reversal's toast offers no Undo; a watchlist-only reversal toasts as before, Watched alone stays silent, and
          a full list shows even when nothing else came back (`useUserMovieState.press.test.tsx`)
        - "Don't restore" shows exactly when another field changed, and its save for a like, a first rating, a favorite
          and an un-mark of Watched; a failed one shows the save's error. Each "doesn't happen" case seen to fail
          against a narrow break, restored after

    - [x] **4.2.b Send the press and show the reversal, then run the tests - should now PASS**
        - `useUserMovieState` returns `press(field, value)` beside `save`, typed to the five mark fields; `press: true`
          rides beside the changes and is never folded into the shown state. `MovieCard` hands it to `MovieCardActions`;
          `FilmPanel` uses it for its toggles and its rating
        - `reversalFeedback(answer, sent)`: the pressed field's save title; "Also restored: …" naming the other fields
          that came back, in the order Watched, watchlist, Next Up, Like, rating, Favorites; then 4.1's full-list
          sentence. "Don't restore" sends the other restored fields at `before`, silently, leaving out the watchlist
          when it marks the film watched, as R20 states (first built leaving out Next Up too; corrected after Phase 4,
          with the same outcome, since the server's leave keeps the same index either way)
        - Checks: the whole frontend suite (151 files); `tracking-journey`, `card-layout` and `library` in Chromium

- [x] **4.3 A log's Undo leaves earlier marks alone, and a failed Undo can be tried again — R21, R22**

    **Goal:** Undoing a log restores only what the log changed, and a restore that fails isn't lost with its toast.

    - [x] **4.3.a Write the tests (`EntryDialogHost.test.tsx`, `EntryForm.test.tsx` and the feedback tests)**
        - A watchlist press answered while the log dialog was open survives the log's Undo; a dialog's save of the
          record alone uses its own answer's `before` (built in 4.1); an edit's toast stays as it is
        - A failed restore, a log's and a save's, offers "Try again", which sends only the restore and stays until
          dismissed or the account changes; a refused or lost deletion stops there; a failed ordinary save or "Don't
          restore" offers no "Try again". Each "doesn't happen" case seen to fail against a narrow break, restored after
        - The dialog's toast cases moved to `EntryDialogHost.feedback.test.tsx`, sharing `entryDialogFixtures.tsx`
          with the host's tests; the save's retry cases are in `useUserMovieState.undo.test.tsx`

    - [x] **4.3.b Take both from the answer, then run the tests - should now PASS**
        - `EntrySavedResult` carries `before` for a create and a lone save, and `shown` for an edit
        - A failed Undo's restore keeps today's error words, adds "Try again" (the same restore, resent), is closable,
          has no time limit, and keeps `createSaveToastId`, so an account change removes it
        - Two toast checks from 4.1 and 4.2 failed now and then in the builder's runs: a check made the frame before a
          toast shows, and a wait under the fake clock that ran out before the answer came (reproduced with a 50 ms
          delay). Both now wait on the real clock (`09c8fd94`)
        - Checks: the whole frontend suite (3,804); `tracking-journey` in Chromium

- [x] **4.4 A pool film is ranked from the grid, and a listed film leaves from its card — R5, R32, R33**

    **Goal:** Joining and leaving Next Up take one action from the film's own card, with a pointer or without.

    - [x] **4.4.a Write the tests**
        - `WatchlistCardActions.test.tsx`: where the pointer hovers, a pool card's empty number field ("Place of {title}
          in Next Up") joins at the place on Enter or leaving it, its button ("Add {title} to Next Up") joins last, and
          a value that isn't a place saves nothing; elsewhere its menu has "Add to Next Up". A row card's button ("Move
          {title} out of Next Up") or menu item leaves the film on the watchlist. Each send exact bodies, never `press`
        - `WatchlistCardScope.test.tsx`: Home's, the Library's, browse's and History's cards have neither control
        - `MovieCardControls.test.tsx`: a card shown again after either flag changes shows the change. Each "doesn't
          happen" case seen to fail against a narrow break, restored after

    - [x] **4.4.b Build the controls, then run the tests - should now PASS**
        - The page hands a card a `listControl` (`join-next-up`, or `leave` with its list), through `LibraryGrid` and
          `OrderedMovieRow`, as module-level constants so the row's cards aren't redrawn. `MovieCardActions` shows it
          in a row of its own above the marks, also on the card's focus, or as the menu's first item; it sends
          ordinary saves. The leave control can name Favorites, for 4.6's wiring
        - `MovieCard`'s memo compares `user_next_up`, `user_favorite` and the control. `MoviePlaceInput`'s maximum is
          optional, so a pool card's place past the end goes to the server, which puts the film last
        - `card-layout.spec.ts` checks a pool card and a row card at 138px, hovered and focused: each target visible, at
          least 24px, inside the card and clear of the others
        - Checks: the whole frontend suite (3,821); `card-layout`, `library`, `list-order` and `phone-width` in Chromium

- [x] **4.5 Focus stays with the film or its place — R34**

    **Goal:** A keyboard visitor is never dropped at the top of the page by moving or removing a film.

    - [x] **4.5.a Write the tests for the row, the grid and Arrange**
        - Enter keeps focus on the moved film's number and scrolls only the row (instant under reduced motion); leaving
          a field leaves focus and scroll where they went, and a control reached by Tab stays in view when its film
          moves (`WatchlistPlace.test.tsx`)
        - With the read held, focus stays on the pressed control; when it returns, focus goes to the same control on the
          next card, else the one before, or to that card's menu button: a row card leaving, a pool card joining by
          button, number or menu, a pool card not yet drawn, and Arrange's removal (`WatchlistCardActions.test.tsx`,
          `WatchlistArrange.test.tsx`)
        - The skip link shows on focus and takes focus to the pool. Each "doesn't happen" case seen to fail against a
          narrow break, restored after

    - [x] **4.5.b Implement it, then run the tests - should now PASS**
        - A card's list control follows the list read, so it stays mounted until the read returns. `movieListFocus.ts`
          matches a control across cards and picks the next, else the previous, survivor in the order before the read;
          the row and Arrange use it through `useMovieListVisibility`, and the Watchlist's pool through
          `useGridCardFocus`, which scrolls the grid to an undrawn card's row and focuses it when drawn. The Library's
          and History's grids are unchanged
        - The row keeps a focused control in view after its card moves, without scrolling the page
        - `MovieListSkipLink` ("Skip to the rest of your watchlist"), before the row, focuses the pool's section (out of
          the tab order) below the navigation; the Library's row can reuse it with its own words
        - Checks: the whole frontend suite (3,831); `library`, `list-order`, `card-layout` and `phone-width` in Chromium

- [x] **4.6 Favorites orders liked films on the Library — R2, R26, R30, R31, R33, R35**

    **Goal:** The Library has the same row and Arrange, in its own order, with its films still in the grid.

    - [x] **4.6.a Write the tests in the Library's page tests**
        - `LibraryFavorites.test.tsx` (11 cases): Favorites above the grid, whose films include them, numbers only in
          Arrange, the Liked and Rated filters leaving it alone, the grid waiting for its first read; "Remove from
          Favorites" from the row's button, its menu and Arrange sending `press`, an established favorite keeping its
          like and a reversed one showing the reversal's toast, with focus handed to the next card; moves naming
          `favorites` or `next_up`, Next Up left in order; "Couldn't load Favorites." and Retry on a first and a later
          read; the skip link. Each "doesn't happen" case seen to fail against a narrow break, restored after
        - `LibraryFilms.test.tsx` and `LibraryLogging.test.tsx` answer the grid's read apart from Favorites'

    - [x] **4.6.b Place the row on the Library, then run the tests - should now PASS**
        - `OrderedMovieListSection` (the row, its error and Retry, the separator, Arrange and the skip link), taken out
          of the Watchlist, serves both pages; Favorites' row has no numbers
        - The Library reads Favorites above its films section, which the grid measures and whose first load waits for
          it; "Skip to your films" focuses that section (the filters and the grid)
        - Favorites' removal presses from the row's button, its menu and Arrange; Next Up's stays an ordinary save
        - Arrange closing with one film left, its button gone, sends focus to the list's add button: 5.3's
        - Checks: the whole frontend suite (3,842); `library`, `list-order` and `card-layout` in Chromium

- [x] **4.7 The two pages' headers line up — R42**

    **Goal:** Going between the Watchlist and the Library moves neither the header, the row nor the grid.

    - [x] **4.7.a Write the tests for the three pages at `lg` and below**
        - `FilmPageHeadings.test.tsx` (9 cases): one `h1` each, for screen readers only at `lg` and up; the list's `h2`
          with "Arrange"; the grid's `h2` ("Later", "Watched") on its sort line, shown from the start, with its read's
          count ("1 film", "{n} films") once the read answers, filters on and off, unchanged when a film leaves
          Favorites. Each "doesn't happen" case seen to fail against a narrow break, restored after
        - `library.spec.ts` reads the visible "Later" and "Watched" headings

    - [x] **4.7.b Build the headers, then run the tests and `library.spec.ts` - should now PASS**
        - `FilmPageHeading` (Watchlist, Library, History) is clipped at `lg` and up. The list's `h2` takes the `h1`'s
          size there, in a header of fixed height with or without "Arrange"
        - `LibraryGrid` takes an optional `heading` (title, filters, sort) and draws its toolbar, which it measures; the
          count is the first page's `total_results`. The Library's filter buttons are small, and "Sort by" is for
          screen readers below `md`, so the line fits a phone
        - Checked in Chromium on desktop-wsl with a one-off spec (one film in each list and grid): the list's heading,
          the grid's heading and the first card fell 2 to 12px apart between the pages, from the toolbar's height (the
          Library's filters; its heading wrapping at 390px). This session gave the toolbar a minimum height and kept
          its heading on one line; then all matched at 1280px and 390px. The spec is kept outside the repository, to
          rerun when the header changes (4.8, 5.3)
        - Checks: the whole frontend suite (3,851, the builder's); the page and library tests after the fix (228);
          `library`, `phone-width` and `list-order` in Chromium

- [x] **4.8 An empty list, an empty page and a fully ranked watchlist each say so — R29, R43, R44**

    **Goal:** A visitor with nothing yet sees what the page is for, and never a message that the next read contradicts.

    - [x] **4.8.a Write the tests**
        - `FilmPageEmptyStates.test.tsx`: each list's strip, the grid and its toolbar waiting for it; the empty page on
          each, only once both reads settle empty in either order, not when the only film is ranked, not over a failed
          read (sections back with Retry); "Films you add to your watchlist land here." when every film is ranked; "No
          films match" and Clear filters with Favorites kept; a held refresh keeping the message and a link's focus,
          then staying, or bringing the sections back (with Retry after a failure); focus in Arrange moving to the
          `h1` on a swap. `Watchlist.test.tsx`: removing the last film focuses the `h1`. Each "doesn't happen" case
          seen to fail against a narrow break, restored after

    - [x] **4.8.b Build the strips and the message, then run the tests - should now PASS**
        - Each page owns its grid's read (`useLibraryGridRead`, handed to `LibraryGrid`) beside its list's, and
          `useEmptyFilmPage` decides: both settled empty (the Library's with no filter on), kept through a refresh
          until a read finds a film or fails. `FilmPageContent` swaps the message (`FilmPageEmpty`, the study's words,
          with Explore films and, on the Library, Log a film) for the sections, moving focus that was in what went to
          the `h1`
        - An empty list shows its `h2` and a strip (the study's words) of one height on both pages. `LibraryGrid`'s
          `empty` now carries the ranked watchlist's message and the filters' "No films match"
        - Arrange closing with its button gone sent focus to the `h1` here; 5.3 then sent it to the add button
        - The alignment spec (4.7) matched both pages at 1280px and 390px, with films in the lists and with both
          strips
        - Checks: the whole frontend suite (3,869); `library`, `phone-width`, `list-order` and `card-layout` in
          Chromium

- [x] **4.9 Home follows Next Up — R47**

    **Goal:** Home's first film and its row are the visitor's own next films.

    - [x] 4.9.a Test in `WatchlistSection.test.tsx`: the request has `sort=queue`, and the films show in its answer's
      order (Next Up first, then the pool newest first), against an answer that differs when unsorted
    - [x] 4.9.b `homeWatchlistQuery` reads `sort=queue`; `useListMove.test.tsx`'s Home handler matches it. Checks: the
      whole frontend suite (3,870); `tracking-journey`, which found a regression from 4.4 (the card's actions group
      had lost its popover background), fixed by this session (`bb0877d6`)

- [x] **4.10 The pages' first draw and moves are measured again, and made cheaper — R38**

    **Goal:** The row and Arrange are back within R38's limits, or measured for the Owner to set them, before Phase 5
    builds on these pages.

    - [x] 4.10.a Measure Phase 4's head
        - The kit's row first draw now waits for the pool's read, since the grid waits for the list's first read
          (3.7), so the row and the pool's grid draw in one span. On desktop-wsl (run `a5aa977a`, no overlap, worst of
          3 at 4x, 100 films, 20 in the pool): row first draw 933 ms and Arrange's move 209 ms, over 400 and 200;
          Arrange's first draw 399, the row's move 194, drags 16.8
        - An A/B of 3.7's build against this head, one stack and the same kit (run `1f9667b3`; medians): the row's
          first draw was already 789 ms at 3.7 with 20 in the pool, 448 with none, so `f271e1cc`'s 323 predates the
          grid waiting and isn't this figure's baseline. Phase 4 adds about 135 ms with the pool (924) and 100 without
          (555). Arrange's move sits near 200 at both
        - The Owner chose render work that changes no behavior now, with the same limits, then a counted re-measure

    - [x] 4.10.b Make render work that changes no behavior, and measure again
        - A closed tooltip mounts no portal: the wrapper's portal sits inside the positioner's presence check, so the
          row's span with 20 pool films mounts 0 tooltip portals, from 135. The sort select mounts its options on first
          open. The pool's section is memoized, with its read, sort and params kept stable, so a change of order alone
          doesn't draw the grid again (1 render per move to 0, in the row, in Arrange and in Favorites' Arrange)
        - `FilmPageRendering.test.tsx`, five cases, each failing first and against a narrow break; no existing
          assertion or setup changed. Left, as product questions: the grid drawn a frame after the row, and pool cards
          with poster-only views or later controls
        - Checks: the whole frontend suite (3,876); ESLint, Prettier and the type-check clean; every browser spec, 54
          in 15 files (run `fbacc6fb`)
        - Measured again on desktop-wsl (run `92de9d00`, no overlap, worst of 3 at 4x, 100 films, 20 in the pool):
          row first draw 916 ms, Arrange's 395, moves 179 and 190, drags 16.8; positions OK (row 9, Arrange 14). The
          moves came under their limit; the first draw didn't move, its time mostly the pool's cards drawing in the
          row's span (795 ms at 16 films). The Owner set the first draws' limits from these figures, 1,000 ms for the
          row and 450 for Arrange (R38 amended), so every figure is within its limit

### **Phase 5:** Any film is added from the picker, and the journey holds

_Exit criterion:_ `list-order.spec.ts` passes on the `local` target in Chromium and in WebKit, and Arrange works on an
iPhone.

- [x] **5.1 The picker reads the visitor's own films, and search's with their marks — R39, R41**

    **Goal:** Whatever is typed, each film comes with the visitor's own state, and nothing the picker reads disturbs the
    catalog or the log dialog.

    - [x] **5.1.a Choose the source, and write its tests**
        - The search arm: `main` (`18d13250`, already merged in) has no `GET /movies/suggestions`
        - `useOrderedListPickerItems.test.tsx`, eight cases, each failing first: under two characters (empty, one, one
          with spaces around it), the pool's ten newest and the ten highest rated watched films not in Favorites, with
          no search; from two, searching through the 300 ms pause and the read, then search's first ten with their
          marks, and the own films again under two; the two pickers' separate requests, contexts and cached answers
          for one text; the own films read again after a record save; each read's failure exposed and retried, with
          no global toast. Handlers answer by the request's filters and sort. Seven narrow breaks, each seen failing

    - [x] **5.1.b Build the picker's reads, then run the tests - should now PASS**
        - `orderedListPickerSearchQuery` in `lib/queries.ts`: `GET /movies/search` through `fetchPaginatedMovies` and
          `fetchSearchMoviesService`, with a key and a pagination context of its own (`paginationContext.ts`, after
          Home's), the films as answered, ten at most. `moviePickerQuery`, `searchMovies` and the log picker's context
          are untouched, the new lines kept apart from them
        - `useOrderedListPickerItems(list, text)` reads the own films through `libraryQuery`, so saves refresh them,
          and search by the text after the log picker's pause, keeping a search's films while the next text's pause
          and read run, as the log picker does. It returns the films with their marks, whether it is searching, the
          read's error and a retry. Neither read reports a server error globally; retries stay the query client's
        - Checks: the whole frontend suite (3,884); ESLint, Prettier and the type-check clean

- [x] **5.2 One picker adds any film to either list — R39, R40**

    **Goal:** A film just heard of joins a list, at any number, without leaving the page.

    - [x] **5.2.a Write the tests for what it offers**
        - `OrderedListPicker.integration.test.tsx`: nothing mounted or read while closed; each list's offers and lines
          (in Next Up at #N, in the pool, off the watchlist; a favorite, a watched film, an unwatched one with and
          without the watchlist); the headings, searching and no match; a failed read with Retry; a dropdown at `md`
          and up, full screen below with "Done"; Escape and a press outside close it and clear its text, and focus
          returns to the button that opened it, or to one that replaced it while open, at both widths

    - [x] **5.2.b Write the tests for what follows an add**
        - `OrderedListPicker.add.integration.test.tsx`: an added row kept in place as the refresh brings the next film,
          and let go when the text changes; a join's "Added to Next Up", then its number, moved on Enter and on leaving,
          Escape discarding the draft; the add again when the refreshed list lacks the film; the list's error and Retry
          in the number's place; Favorites by press, its number after the read; a watchlist save leaving "Add to Next
          Up" with focus on it, and shown over cached search after reopening; the save's toast alone, and its Undo
          leaving the picker open at both widths; the full list's refusal and the add again; the list read after a join
          even while its first read is pending. Each failed first; five narrow breaks, each seen failing

    - [x] **5.2.c Build the picker, then run the tests - should now PASS**
        - `OrderedListPicker.tsx`: `AddFilmButton`, and `OrderedListPicker` (`list`, `open`, `onOpenChange`, `anchor`),
          which the page holds; closed, it renders nothing. A Popover under the anchor at `md` and up, placed again
          when the anchor changes; a full-screen Drawer with "Done" below. Toasts are persistent elements, so a press
          on one keeps it open; Escape in an edited number discards the number first. A kept row holds its film and
          index for the current text. A resize across `md` while open remounts the panel, clearing its text
        - `OrderedListPickerRow.tsx`: marks through `useUserMovieState`; "Add to watchlist" and "Add to Next Up" as
          saves and "Add to Favorites" as a press, each named by its words and then the title; a film just added gets
          its number, editable in Next Up, once the save and the list's read are both done, and a film already there
          reads "In Next Up at #N"; Arrange's list error and Retry in the number's place; focus to the remaining
          button, or to the row's line
        - Shared: `useUserMovieState` gives the save's status, and a join cancels its list's in-flight first read so
          the refetch includes the film; `useOrderedMovieList` says whether its answer is current; `MoviePlaceInput`
          marks a draft, for Escape
        - Checks: the whole frontend suite (3,903); ESLint, Prettier and the type-check clean; every browser spec, 54 in
          15 files (run `038b2ec7`), since the save hook and the number field are shared

- [x] **5.3 The add button stands in each header, strip and empty page — R34, R35, R40, R42, R43, R44**

    **Goal:** "Add a film" is wherever a visitor would look for it, and focus returns to the one then shown.

    - [x] **5.3.a Write the tests**
        - `FilmPagePicker.test.tsx`, 20 cases on both pages, each failing first: the button in the header with films
          and with the list's read failing, in the empty list's strip and in the empty page's message, each opening the
          page's picker; focus kept in the picker as a first film replaces the message, closing to the header, or to
          the strip when the add went to the pool only; the same picker closing to the message when an Undo empties the
          page; focus to the strip when the last card leaves, to the add button when Arrange closes with one film or
          none, and to the `h1` when the page empties instead. The swap cases were seen to fail against a page rule
          that counted focus in any dialog as the outgoing part's
        - `FilmPageRendering.test.tsx`'s sort case tabs once more, past the strip's button; no assertion changed

    - [x] **5.3.b Place the button and the picker, then run the pages' tests and `library.spec.ts` - should now PASS**
        - One `AddFilmButton` shows on a page at a time: in the list's header beside "Arrange" while the row or its read
          error shows, at the end of the empty list's strip (below its words on a phone), and in the empty page's
          message beside its links. `useFilmPagePicker` holds the picker's open state and the button then shown, and
          each page renders `OrderedListPicker` as a sibling of `FilmPageContent`, outside the part that swaps
        - `OrderedMovieRow` now draws the empty list's strip under its own header, so its focus rule hands focus to the
          strip's button when the last card leaves; Arrange's final focus falls back to the add button, in place of the
          `h1` stand-in. The strip keeps its heights
        - Checks: the whole frontend suite (3,923); ESLint, Prettier and the type-check clean; every browser spec, 54 in
          15 files, with two one-off checks (run `49c66056`): the pages still line up within 1px at 1280 and 390px with
          films and with empty lists, and the picker opens 8px under its button at 1280px and settles full screen at
          390px (run `b7bef638`), with the number shown after an add and the toast's Undo leaving it open

- [x] **5.4 `list-order.spec.ts` covers the whole journey — R51**

    **Goal:** One browser test shows every part of this work together, on the pages and on Home.

    - [x] **5.4.a Extend 3.8's spec to R51's steps**
        - Both films are saved watchlist-only through the API, then join Next Up from the pool's cards at 1280px, the
          first by its number field and the second by "Add to Next Up". 3.8's ordering steps follow unchanged. Home
          shows Next Up's order. The first film in Next Up's order is liked from its card, leaving the watchlist, and
          un-liked at once from its Library card: the save reports a reversal, and the film is back at its number,
          before and after a reload
        - Both films are then saved watched and rated with `user_on_watchlist: true`, so they stay in Next Up. The
          Library's picker lists both without a search; each joins Favorites by "Add to Favorites"; the second goes
          first by its number in Favorites' Arrange; Favorites keeps that order after reloading the Library, and Next
          Up's is unchanged after reloading the Watchlist
        - Scans: login, the Watchlist, Home and the Library, and both Arrange dialogs and the picker while open. The
          journey's timeout is 60 s; touch stays in Chromium, WebKit drags by mouse

    - [x] **5.4.b Run it with `library.spec.ts`, `sign-in.spec.ts` and `phone-width.spec.ts` - should PASS**
        - Nine narrow breaks, each failing its step: a join by number saving the watchlist only, the button putting the
          film first, Home reversed, a like keeping the watchlist, an un-like as an ordinary save, the picker listing
          one film, a favorite saved false, Favorites' Arrange forcing place 2, and a Favorites move also moving Next Up
        - Checks: ESLint, Prettier and the type-check clean; the four specs, 10 tests (run `9c05dfa5`)

- [x] **5.5 The privacy policy describes the lists and the reversal — R48**

    **Goal:** A reader of the policy learns what the lists keep, what reversing a mark removes, and what is kept for two
    minutes.

    - [x] 5.5.a Five tests in `PrivacyPolicy.test.tsx`, one per statement, each seen failing on the old text: Next Up
      and Favorites with their order and a film's last number; the admin area's view of them; History as its own page;
      the reversal and the two minutes, in both places; moves counted by account

    - [x] **5.5.b Change `PrivacyPolicy.tsx`, then run the tests and `legal-pages.spec.ts` - should now PASS**
        - "Your movie lists" gains the two lists; the change record's Undo sentence and the retention list's both add
          that pressing a mark again within two minutes takes it back, and that the state before it is kept that long;
          the Library's paragraph names the Watchlist, the Library and History as pages, and the admin area's view
          gains each film's list and place; "Abuse limits" counts moves by account
        - `HomeBand`'s disclosure ("An account keeps your lists.") agrees with the text, so it stays. The effective date
          is still to set, in the pull request's last commit
        - Checks: the policy's tests with Home's (50); ESLint and Prettier clean; `legal-pages.spec.ts`, 19 (run
          `f04c2cfe`)

- [x] **5.6 ADR-056 records the pages and the drag hook, and the documents follow — R49, R50**

    **Goal:** A later reader finds the decisions, and no living document describes what this work replaced.

    - [x] **5.6.a Write ADR-056, reading `Proposed`**
        - `adr-056-rank-films-in-rows-on-the-personal-pages.md`: D14 to D16 and D18 to D21, with the drag trial's
          evidence (four candidates over 17 cases); it supersedes ADR-048 and ADR-050 in part and keeps ADR-039's
          Chromium-only tier

    - [x] **5.6.b Name the superseded parts in the Status of ADR-048, ADR-050 and ADR-051, as § 8 says**
        - ADR-048 by ADR-055 (the Undo's state, toasts, which offer Undo) and ADR-056 (a card's controls); ADR-050 by
          ADR-056 (the empty views, the links, the Library's two views, focus after logging, the browser journey);
          ADR-051 by ADR-055 (a second press recording a new change)

    - [x] **5.6.c Correct the documents R50 names, and search for the rest**
        - `META-PRD.md` § 2 and § 4, the README, the feature plan, the roadmap's launch entries, TECHNICAL-OVERVIEW
          (the four fields, list saves and the move endpoint with its limit, the reversal, Redis DB 0, routing, the
          specs), QUICK-REFERENCE and the testing and quality-gates strategies (15 specs with `list-order.spec.ts` and
          its WebKit run), the service-layer strategy's inventory, the pagination and service-layer strategies'
          picker context, the styling strategy's two reordering lines, and the Redis comments in `settings.py` and
          `docker-compose.yml`. A first pass reformatted whole files; a second put every line that wasn't a correction
          back as it was
        - The search for `library/history`, `LIBRARY_HISTORY` and "Films and History" leaves dated archives, this work
          unit's own planning files, ADR-050's record of the old design, and three code hits that are right (the old
          address's Not Found test, the bar's test, and the `library/historyTimeline` module)

- [x] **5.7 Check the journey in Chromium, in WebKit and on an iPhone — R37, R51**

    **Goal:** The segment's exit criterion is shown to hold on the implementation that ships, with the outcome recorded.

    - [x] **5.7.a Run `list-order.spec.ts` on the `local` target in Chromium, with `stack-check` and on this worktree's
      browsable stack, which criterion 1 names, then once in WebKit in its container**
        - In WebKit, Arrange's step drags by mouse (3.8); 5.7.b is touch's check there
        - On `98bbd16e` (11-29), each passed: Chromium by `stack-check` (run `4ab703f6`), Chromium on the browsable
          stack (23.5 s), and WebKit in Playwright's container (19.4 s), with its account made from the host and
          removed. A first pair, run together, failed on a trace file's `ENOENT`: the routed run had been placed on this
          machine, and both wrote to `frontend/test-results`. Run one Playwright run at a time in this checkout

    - [x] **5.7.b Try dragging, numbering and removing in Arrange on the Owner's iPhone**
        - Publish this worktree's browsable stack on the host's private-network address with an uncommitted Compose
          override and a copy of the Caddyfile: the published port, the site's address in Caddy, and every origin that
          names `localhost` (`FRONTEND_URL`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, `VITE_BASE_URL`,
          `VITE_BASE_API_URL`, and `DJANGO_ALLOWED_HOSTS`, whose value replaces the default hosts, so it repeats them).
          Tried 11-29: published on the host's tailnet address alone, with Caddy's own certificate for that address
          (`tls internal`, `default_sni`); the journey passed in Chromium against it (21.9 s). Down for ARC's flip
          window and up again after it
        - The Owner dragged, numbered and removed films in both lists' Arrange on the iPhone: "works" (11-30, 12:53 pm
          CT). Taken down, and the stack started again on its loopback port and answered. The Owner's other phone
          observations (zoom after sign-in, the sign-in button over the scrollbar, the cards' controls over the
          poster and their empty space) aren't this work's, by the Owner's word, and went to the inbox
        - The Owner accepts its certificate on the phone, tries both lists, and reports. Take it down afterwards, and
          start the stack again as it was
        - A drag that fails goes to the fallback, on the Owner's decision, and 3.6's measurement and 5.7 run again;
          any other failure is corrected where it is, as a revision task

### **Phase 6:** Verification

- [x] **6.1 Verify the work** (load `archive-completed.md` § 1; criteria 15, 17 and 19 are proven before the merge,
  from 3.6, a check by hand, and 5.7 with WebKit and Firefox)

    - The three ADRs are set `Accepted` with their date, as § 1 says
    - If anything that draws or moves a card in the row or Arrange changed after 3.6, 4.4's controls among them, 3.6's
      measurement runs again on the code that merges, and criterion 15 reads those figures
    - A change to a dragging, numbering or Arrange file after 5.7 reruns WebKit and Firefox, and the iPhone if it could
      matter there. Criterion 17 is checked by hand on the local stack, at 1280px and 390px
    - `overlap` runs on the files named below before the merge, and whichever of this and search suggestions merges
      second brings the other in first. If this merges first in the search arm, its merge report to
      project-manager.CX names 5.6.c's sentence on the picker's context, which search suggestions keeps when it removes
      the log picker's
    - The pull request's last commit sets the policy's effective date to the merge's, again if the merge slips a day
    - Criteria 1 to 14 and 17 to 19 are met, with the evidence under Success Criteria, Verification evidence; 8 and 16
      were replaced by 18 and 19. The verification run passed on the merge of `main` with #301 to #308, after one
      test took the suggestions' new `directors` field (`a14af695`); `main` merged again with #309 (`54de90a9`), the
      whole frontend suite (4,181, run `0cf9d8b0`) and every browser spec in Chromium (83, `41d4c57a`) passing on it
    - The independent pass made twelve findings, seven major and four minor confirmed and one not supported; the
      approved set landed in 6.2 and 6.3, with R22's refused Undo of Watched amended into criterion 18. Two fix checks
      followed, of six findings and then four, fixed in 6.5 and 6.7 with 6.6 accepted as a limit in § 6; the loop
      closed after the second at the Owner's word. Recorded in the review log
    - The Owner's checks by hand on desktop Firefox and an iPhone added 6.8 to 6.14: the drop's flash, Enter's scroll,
      one card's controls, 16px fields on touch screens, the arrows' fade, and the picker rebuilt as a "+" that opens into
      a search field
    - The three ADRs read `Accepted (2026-12-07)`; ADR-056's browser line names Firefox and WebKit, with the iPhone
    - `overlap` on the files named below found only the content security policy errand's new spec and `e2e/fixtures.ts`,
      which this work doesn't change
    - The code review (§ 5): pass 1, chunked over five scopes and an aggregate at the Owner's direction, made 21
      findings, 2 critical, 6 major and 13 minor once verified, fixed in 6.15, two deferred to the inbox and three
      rejected, one with a § 6 limit. Fix check round 1 found 1 critical and 2 minor, fixed in 6.16; round 2 found 2
      minor, rejected, and the checks converged. The Owner's check by hand after them added 6.17. Pass 2 is the pull
      request's hosted review. Recorded in the review log
    - § 5b: META-PRD's Next Up and Favorites, its out-of-scope list, and TECHNICAL-OVERVIEW, as they stand on
      `origin/main`, unchanged since the last merge: no disagreement

- [x] **6.2 Each list's row, Arrange and the picker keep the number's and the drag's rules — R30, R31, R34 to R36**

    **Goal:** The verification's independent pass found five gaps where one surface lacks a rule another has; each is
    closed, with a test seen failing first.

    - [x] **6.2.a Write the tests - should FAIL**
        - Favorites' row on desktop drags a film by mouse, and the drop moves it in `favorites`; its cards still show no
          number (R31, R36)
        - In Arrange, Escape on a number being edited restores it and leaves Arrange open with focus on that number;
          Escape with no edit closes Arrange as now (R31, R35)
        - In Arrange, Enter that moves a film out of the list's view scrolls its number into view; leaving the field
          doesn't scroll (R31, R35)
        - When the last card leaves the Watchlist's pool or the Library's grid and the page still has films, focus goes
          to the list's add button, for each way a card leaves there; when the page becomes empty, focus goes to its
          heading as now (R34)
        - In the picker, a later failed read of the list keeps a listed film's place, with the message and Retry, even
          when the film's own state says it isn't listed (R30)
        - A test that passes before its change goes back to this session, with no code change
        - Built by headless Codex; each gap's tests failed first (Favorites' drag sent no move; Arrange's Escape lost
          the field's focus, in both forms; Enter left the field below Arrange's view; the pool's last card left focus
          nowhere by each of four ways, and the Library's filtered grid's last card; the picker showed "Add to Next
          Up" after a failed read). The blur and empty-page heading cases passed at baseline and stand as preservation
          tests, each seen failing against a narrow break

    - [x] **6.2.b Close the gaps, then run the tests - should now PASS**
        - Dragging in the desktop row follows the row's list, apart from Next Up's numbers
        - Arrange lets a number being edited take Escape first, as the picker does
        - Arrange scrolls to the film on Enter, as the row does
        - A grid whose last card leaves sends focus to the list's add button while the page has films
        - The picker reads a film's membership from the last list read when a later read fails
        - As built: the row takes its list and drags at `md` and up in both, numbers still Next Up's; one Escape guard
          for a number being edited serves the picker and Arrange; Arrange scrolls its list on Enter only when it
          can measure the field; the grid's focus hand-off, now on the Library's grid too, ends on the add button
          when no card is left; the picker's row counts a place from the last read as membership
        - Checks on the tree: the whole frontend suite (4,092), lint, type-check, and every browser spec (61, run
          `0676b628`)

- [x] **6.3 The tests tell a misplaced reversal, a write to the other list and a flash apart — R11, R44, R51**

    **Goal:** The verification's independent pass found three tests that pass with the behavior broken; each is made to
    fail against its break.

    - [x] **6.3.a Strengthen the tests, each seen failing against a narrow break, restored after**
        - `list-order.spec.ts`: the liked film is un-liked from a place other than the first and comes back there; the
          two lists end in different orders, each checked after both reloads
        - `LibraryFavorites.test.tsx`: Favorites' move leaves Next Up in an order Favorites' new order doesn't match
        - `FilmPageEmptyStates.test.tsx`: with one pool film and an empty Next Up, ranking it never shows the empty
          page while the reads refresh, in either order
        - Built by headless Codex. The journey likes and un-likes the same film twice, from place 1 and then from place
          2 (the stack seeds only two films), and ends with Favorites `[2, 1]` and Next Up `[1, 2]`. Seen failing: a
          server restore always first, and always last, each failing one reversal; the server repeating a Favorites
          move in Next Up, failing the Watchlist's reload; the browser sending a second move to Next Up, failing the
          component test; an empty-page rule treating pending reads as empty, or not waiting for both to settle,
          failing the ranking cases. Each restored
        - Checks on the tree: the whole frontend suite (4,094), lint, type-check; `list-order`, `library`, `sign-in`
          and `phone-width` in Chromium (run `648bae02`)

- [x] **6.4 Arrange shows a move by Enter before it scrolls to the number — R31, R38**

    **Goal:** Arrange's move is back within R38's 200 ms. Measured on 6.2's code, its median read 211 ms: Enter's
    scroll measured the moved number in the move's own frame, laying out the whole list first. Deferring that a frame
    read 195 ms in a diagnostic, and the Owner chose it (11-30 7:14 pm CT) over raising the limit.

    - [x] **6.4.a Write the test - should FAIL:** a move by Enter in Arrange changes the order with the list where it
      was, then scrolls to the number
        - Failed first: the list had already scrolled 632 px when its films changed order
    - [x] **6.4.b Scroll a frame after the move, then run the tests - should now PASS**
        - The reveal measures and scrolls in the next animation frame, if the number is still in the page; 6.2's
          Enter test waits for the scroll rather than reading it at once
        - Checks on the tree: the whole frontend suite (4,095), lint, type-check; `list-order`, `library` and
          `card-layout` in Chromium (run `99c75eec`). R38's count is criterion 15's, in 6.1

- [x] **6.5 Focus and Enter's scroll in Arrange hold in every order — R31, R34, R35, R38**

    **Goal:** the fix check after 6.2 to 6.4 found three of their fixes closed in one order only, and the Owner
    approved closing each (11-30 7:49 pm CT). Focus moved to an empty list's "Add a film" is lost when the list's
    refresh swaps that button for the header's; Enter's scroll in Arrange (6.4) still runs in the frame that first shows
    the move, and comes up short while Arrange is still opening. The picker's membership, planned here too, is 6.6.

    - [x] **6.5.a Write the tests - should FAIL:**
        - Ranking the only pool film with Next Up empty leaves focus on Next Up's "Add a film", whichever of the two
          refreshes answers first: failed first with the pool's answer first (focus on the body)
        - The frame that first shows a move by Enter in Arrange still has the list where it was: failed first
          (632 px), sampled from a frame callback registered as the list's children change
        - Enter while Arrange is still opening brings the whole number into view: failed first with the list drawn
          at 0.8 scale (the field's bottom at 246 px in a 120 px view)
    - [x] **6.5.b Close each, then run the tests - should now PASS**
        - The page's shared add-button ref hands focus to the button replacing the focused one, in the same commit,
          when focus has fallen to the body; elsewhere focus stays where it went
        - Arrange's reveal measures and scrolls in the second frame after the move, and turns the rectangles' gap
          into the list's own pixels by its scale (1 when its layout height is 0)
        - Checks on the tree: the whole frontend suite (4,100), lint, type-check; `list-order`, `library` and
          `card-layout` in Chromium (run `5e4ad401`); the fix check's own probes pass (focus `c63b18b0`, Arrange in
          Chromium `05520666`: the number 1 px inside the list once opening settles, 8 px past it before)

- [~] **6.6 The picker's membership after a failed refresh — R30, R40**

    **Goal:** after a failed refresh, a picker row counts a film in the list when the film's own state says so, though
    the list's last read left it out, and "Add" disappears. The build for 6.5 stopped here: no signal the code holds
    tells a save of the film since that read from older state.

    Not built: the Owner accepted it as a limit in the PRD's § 6 over adding that bookkeeping (11-30 8:23 pm CT). 6.5
    keeps both lists' tests of a film added from the picker whose refresh fails.

- [x] **6.7 Enter's scroll in Arrange follows focus and a fractional list height — R31, R34, R35**

    **Goal:** fix check round 2 found 6.5's scroll still at fault in two cases, and the Owner approved closing both
    (11-30 8:32 pm CT): two frames after Enter it scrolls to the moved number even if focus has moved on, and its scale
    from a layout height rounded to a whole pixel leaves a long move a few pixels short.

    - [x] **6.7.a Write the tests - should FAIL:** focus moved to another number in the frame that shows the move
      leaves the list where it is; a long move in a list 120.4 px tall brings the whole number into view
        - Failed first: the list scrolled 632 px from the newly focused number; the moved number's bottom ended at
          126 px in a 120.4 px list
    - [x] **6.7.b Scroll only while the moved number has focus, measuring again for the remainder - should now PASS**
        - The reveal's second frame scrolls only if the moved number still has focus, and measures once more to take
          what a rounded layout height left
        - Checks on the tree: the whole frontend suite (4,102), lint, type-check; `list-order`, `library` and
          `card-layout` in Chromium (run `9db9ff3f`); WebKit follows on the commit

- [x] **6.8 The drop, Enter's scroll in Firefox and on a phone, and the picker hold by hand — R31, R33, R34, R36, R37,
  R39, R40**

    **Goal:** the Owner's check by hand (12-01, Firefox at 2048px and an iPhone) found a drop showing the old order for
    a frame, the row's scroll after Enter stopping short in Firefox, no scroll after a number typed on the iPhone,
    whose number pad has no Enter key, the picker's number missing after an add on the iPhone, and picker lines
    repeated on every row. A probe reproduced the first two in Firefox, the flash in Chromium too. The Owner approved
    closing each, R31, R37 and R39 amended, and a row card's controls kept from showing for its number's focus alone
    (12-01 1:18 pm CT).

    - [x] **6.8.a Write the tests - should FAIL**
        - A drop by mouse in the row, and by the handle in Arrange, shows no frame with the old order between the
          release and the new order (R36)
        - Enter on a number that moves its film out of view scrolls the row to the film in Firefox as in Chromium, and
          Arrange's list to its number (R31, R37)
        - Leaving a number for no other control, as a phone's keyboard does when it closes, scrolls the row and
          Arrange to the film; leaving it for another control doesn't (R31)
        - On a phone, a film added to Next Up from the picker shows its number, editable, once the add is saved and
          the list read; if WebKit at phone size, by touch, with slow answers, can't show the gap, the build reports
          that with no code change (R40)
        - The Watchlist's picker says nothing per row under its pool's heading; the Library's says once, above its
          films, that adding a film not yet watched marks it watched, and no row repeats it (R39)
        - A row card's controls don't show while only its number has focus; hovering the card or focusing one of its
          controls shows them (R33, R34)
        - A test that passes before its change goes back to this session, with no code change
        - Built by headless Codex. Failed first:
            - an old-order frame about 9 ms after a drop, in the row and in Arrange (Chromium);
            - 1 to 12 and 1 to 14 ending short of the film in Firefox at 2048px and scale 1.25;
            - a blur to nothing not scrolling, in the row and Arrange (jsdom);
            - each heading's repeated line, and the missing and stale notice;
            - a row card's controls shown, at opacity 1, with only its number focused (Chromium).
        - The blur to another control and the all-watched case passed at baseline. Each stands as a preservation
          test, seen failing against a narrow break.
        - The phone's add passed in WebKit at 390px, by touch, with slow answers in either order, with search
          focused or not. It is kept as a WebKit test, with no code change. The iPhone's own keyboard is left to
          the re-check by hand.
    - [x] **6.8.b Close each, then run the tests - should now PASS**
        - The drag keeps its preview until the new order renders
        - Enter's scroll in the row lands on the film in Firefox
        - A number left for no other control scrolls as Enter does, in the row and Arrange
        - The picker shows a phone's number after an add, if 6.8.a showed the gap
        - The picker's lines read as R39 states
        - A row card shows its controls on hover or a control's focus, not for its number's
        - As built:
            - The drag hook keeps the preview through the release and restores it when the new order renders, then
              settles. A refused move, or a list changed another way, clears it.
            - The row's scroll waits a paint after the reorder, so Firefox's re-snap doesn't cut it short.
            - A number left for the body, or for Arrange's dialog itself, scrolls as Enter does. Chromium, Firefox and
              WebKit all leave the body focused after a blur to nothing.
            - The picker's lines come from whether it is searching. The Library's notice reads each film's latest
              confirmed record.
            - Card-wide focus shows the actions only on the pool's cards. `card-layout`'s keyboard step now tabs on into
              the controls.
        - Checks on the tree:
            - the whole frontend suite (4,115), lint and type-check;
            - every browser spec in Chromium (66 passed, 1 skipped: the WebKit-only add, run `81b2b0b5`);
            - `list-order` in Firefox (run `375d54e9`) and in WebKit (run `73b13301`)

- [x] **6.9 One card's controls after a removal, and the row after the picker closes — R31, R32, R33, R34, R40**

    **Goal:** the Owner's re-check by hand (12-02, Firefox at 2048px and an iPhone) passed but for two things. With the
    row scrolled to its end, a removal left two cards' controls shown: the one under the pointer, and the film after
    the removed one, which R34's focus moved to. A probe reproduced it in Firefox: the row scrolls back as its end
    moves, and focus within a card shows its controls though it isn't visible focus. After an add, the picker left the
    visitor among its results with no sign of where the film landed. The Owner approved closing both, R40 amended
    (12-02 3:48 pm CT).

    - [x] **6.9.a Write the tests - should FAIL**
        - After a removal by mouse with the row scrolled to its end, only the card under the pointer shows its
          controls, while the next film has focus: failing first in Firefox, run in Chromium too (R33, R34)
        - Tab into a card's controls shows them, and a removal by keyboard moves focus to the next film with its
          controls shown, in Chromium and Firefox (R34)
        - Closing the picker after an add to the row's list scrolls the row to that film, whole in view, in Chromium,
          Firefox and WebKit at phone size; after no such add, or once the film has left the list, it doesn't; focus
          returns to the add button (R31, R40)
        - A test that passes before its change goes back to this session, with no code change
        - Built by headless Codex. Failed first:
            - Film 13 focused and showing its actions beside hovered Film 11, in Firefox and in Chromium;
            - the film added from the picker not whole in view after closing, in Firefox and Chromium at desktop size
              and in WebKit at 390px by tap;
            - each of four ways to close (Escape, a click outside, the button, Done) and an add finishing after the
              close, leaving the row unscrolled (jsdom).
        - The keyboard cases and the four no-scroll cases passed at baseline. Each stands as a preservation test,
          seen failing against a narrow break.
    - [x] **6.9.b Close each, then run the tests - should now PASS**
        - On the rows' cards and `LibraryGrid`'s (the Watchlist's pool, the Library's films), focus shows a card's
          controls only when it is visible focus: in a row's or the Library's actions group, anywhere in a pool card.
          Other pages' cards keep today's rule (R32, R33)
        - Closing the picker scrolls the row to the last film it added to the row's list (R40)
        - As built:
            - `MovieCard` takes `actionsRequireVisibleFocus`, set by the rows and `LibraryGrid`. A pool card shows its
              actions for visible focus anywhere in the card, the others for visible focus inside the actions group.
              Browse and other pages' cards are unchanged.
            - The picker's list add reports the film once its save confirms it joined. Closing reveals the last such
              film in the order the visitor added them, once the list's read is current, with Enter's reveal. The add
              button now also closes the picker.
        - Checks on the tree:
            - the whole frontend suite (4,124, builder's), lint and type-check;
            - every browser spec in Chromium (70 passed, 2 skipped, the WebKit-only ones, run `3a394503`);
            - `list-order` in Firefox (run `c521fb3f`) and in WebKit (run `61e55f36`)

- [x] **6.10 Place fields don't zoom a phone's page — R31, R35**

    **Goal:** on the Owner's re-check (12-02), Arrange looked zoomed in as it opened on the iPhone, its controls partly
    off the screen. Probes in WebKit at 390 and 402px found nothing in Arrange wider than the screen and no field taking
    focus as it opens. The place fields' 14px text is the likely cause: Safari zooms into a text field under 16px when
    it takes focus, and stays zoomed after the keyboard closes, so a number typed in the row leaves the page zoomed
    for Arrange. The Owner approved 16px fields on touch screens (12-02 4:10 pm CT); the iPhone confirms it on the
    re-check.

    - [x] **6.10.a Write the tests - should FAIL:** on an emulated phone, the row's and Arrange's place fields use
      16px text; where the pointer can hover they keep 14px
        - Failed first on the row's field, 14px, in Chromium (run `534d7798`) and WebKit (run `1685d387`) at 390px
          with touch. The desktop test passed there, and failed against a narrow break, 16px everywhere (run
          `99a70529`), restored after
    - [x] **6.10.b Set 16px where the pointer can't hover, then run the tests - should now PASS**
        - `MoviePlaceInput`'s shared styles set `fontSize: "md"` under `@media (hover: none)`, the same line the cards
          use for their menus, so the row, Arrange and the picker's fields all take it
        - Checks: both tests and `card-layout`'s 138px test in Chromium (run `b3949599`), both in WebKit (run
          `a3600776`); type-check; ESLint and Prettier clean

- [x] **6.11 The row's arrows fade — R28**

    **Goal:** on the re-check (12-04) the Owner found the row's arrows abrupt as they appear and go, and asked for a
    fade; approved with 6.12 (12-07 7:41 am CT, "yes, yes - agreed"), R28 amended.

    - [x] **6.11.a Write the test - should FAIL:** at desktop size the hidden arrow stays in place at opacity 0, takes
      neither focus nor a pointer, and fades in once the row scrolls; with reduced motion there is no fade
        - Failed first in Chromium: the hidden arrow wasn't in the page (run `47697eb4`)
    - [x] **6.11.b Keep both arrows mounted and fade them, then run the tests - should now PASS**
        - As built: `OrderedMovieRow` keeps both desktop arrows mounted; a hidden one is `inert`, hidden from
          assistive technology, out of the tab order (jsdom's Tab ignores `inert`), at opacity 0 with no pointer
          events. Opacity fades over 0.15s, with no transition under reduced motion
        - Checks: the list and page tests (329, run `0f5f5a9f`); type-check (`512ab208`); ESLint and Prettier clean;
          `list-order`, `library` and `card-layout` in Chromium (15 passed, run `e5b22146`), `list-order` in Firefox
          (11, `7ce05136`) and WebKit (14, `35844000`), 6.9's pointer test at the row's end among them
        - At the Owner's re-check (12-07, "too fast … slightly widen the fade time"), the fade went to 0.25s, a step
          past the app's other 0.2s fades; the test passed in Chromium (run `f38470b6`)

- [x] **6.12 The picker is a search field that sits ready — R30, R34, R35, R39, R40, R42 to R44, R51**

    **Goal:** the Owner's re-check (12-04) passed every step, but the picker still felt wrong: a panel that stays open
    after each add, which suits adding several films and not one. Letterboxd's list editor keeps a search field ready:
    choosing a film adds it, clears the field and keeps focus there for the next, with a toast. The picker's 14px search
    field also zoomed the iPhone's page (a probe at 390px with touch, run `e6010935`: every number field 16px, the
    search field 14px on both pages). The Owner approved the field (12-07 7:41 am CT); R39, R40 and the pages'
    requirements amended.

    - [x] **6.12.a Write the tests - should FAIL**
        - The field in each list's header, named for its list, with a line of its own on a phone; nothing read until
          it is used; 16px text where the pointer can't hover (R39, R42)
        - The own films on a click, a tap or Down in the empty field; search's films from two characters with their
          marks; one choice per film, adding to Next Up or Favorites; a film already in the list marked with its number
          and not chosen; the Library's line on unwatched films (R39)
        - After a choice the field cleared, its list closed and focus kept, the add's toast, and the row scrolled to the
          film once the list is read; after several, to the last; none after a failed add or once the film has left
          (R40)
        - Escape closes the list and a second clears the text; leaving the field closes the list (R39)
        - The empty strip with no button; the empty page's field adding, and focus moving to the header's field as the
          page fills (R43, R44); focus to the field when a list's last card leaves or Arrange closes without its button
          (R34, R35)
        - A failed read: the message and Retry in the list (R30, R39, § 6)
        - R51's journey through the field; Chromium and Firefox at desktop size, WebKit at 390px by tap
        - Built by headless Codex. Failed first: 46 component cases in jsdom (run `baff9b9e`), each new or rewritten
          case, on the missing field; the journey and both reveal tests in Chromium (run `666d7f13`). The tests of
          what went (the button, the popover and drawer, Done, the number in the picker, "Add to watchlist", the kept
          row) were removed or rewritten, each named in the build's report
    - [x] **6.12.b Build the field, then run the tests - should now PASS**
        - As built:
            - `OrderedListPicker` is Chakra's `Combobox` on the input recipe, in `OrderedMovieRow`'s header (its own
              line below `md`, 20rem from `md`) and in the empty page's message. A click, a tap, typing or Down opens
              it; focus alone doesn't. Its reads wait for it to open. Both Retry actions are choices in its list.
              A film already in the list or still saving can't be chosen
            - A choice saves through `saveWithResult`, now outside the hook so the save outlives its result row;
              `useFilmPagePicker` reveals the last successful choice in choice order. `FilmPageContent` moves focus
              from the message's field to the header's as the sections replace it
            - On touch, the list lets WebKit's tap reach a click and keeps focus in the field
        - Checks on the tree: the whole frontend suite (4,146, run `679f8854`), lint (`54f40138`), type-check
          (`c99297c2`); every browser spec in Chromium (76, run `f84ce7c2`); `list-order` in Firefox (11, 2 touch
          skips, `d0fe9dd0`) and WebKit (13, `f035a968`)
        - R38 measured again on the result (criterion 15)

- [x] **6.13 The picker's "+" opens into the field — R34, R35, R39, R40, R42, R43**

    **Goal:** at the re-check of the search field (12-07 10:50 am CT) every step passed, but the Owner found the field
    too wide on both, and its own line under the header on a phone awkward, and suggested a small control that opens
    into the field. Approved 11:06 am CT ("go, sound good"): a "+" button after "Arrange" that opens in place into the
    field, focused in the same tap; R39, R40 and the headers amended.

    - [x] **6.13.a Write the tests - should FAIL**
        - The "+" in each header, named for its list, with its tooltip; a click, a tap, Enter and Space open the field
          in place, focused in the same event, with the own films listed; nothing read before (R39)
        - The open field 16rem on desktop with a magnifier at its start; on a phone on the heading's line, "Arrange"
          hidden until it closes; the width's transition, none under reduced motion (R39, R42)
        - Closing to the button when focus leaves it empty, and by Escape with no text, focus on the button; open with
          text when left (R39)
        - After a choice the field stays open, cleared and focused (R40); the empty page's field stays open, and focus
          moves into the header's field, open, as the page fills (R40, R44)
        - Focus to the button, or the field if open, when a list's last card leaves or Arrange closes without its
          button (R34, R35)
        - The journey, the reveals at desktop size and by tap, and the 16px text through the button
        - Built by headless Codex. Failed first: 52 jsdom cases on the missing button (run `d0f0bb09`); the journey
          and both reveal tests in Chromium (run `38f5b17b`). The empty message's always-open field and its focus
          hand-off passed before, as preservation cases
    - [x] **6.13.b Fold the field into the button, then run the tests - should now PASS**
        - As built: `OrderedListPicker` shows a "+" `IconButton` with its tooltip; its click mounts the field with
          `flushSync` and focuses it in the same handler, so the combobox and its reads stay unmounted while closed.
          The field (a magnifier at its start) grows from 2rem to 16rem over 0.2s, none under reduced motion; below
          `md` "Arrange", passed in as the picker's `arrange`, isn't rendered while the field is open. Leaving it
          empty, or Escape with no text, closes it, the latter focusing the button. `useFilmPagePicker` exposes the
          control shown and an open-and-focus used by `FilmPageContent`'s hand-off from the empty message
        - Checks on the tree: the whole frontend suite (4,160, run `768506bf`), lint (`54d07e10`), type-check
          (`1da4b6b7`); every browser spec in Chromium (76, `ee1999c3`); `list-order` in Firefox (11, 2 touch skips,
          `b5ab2958`) and WebKit (13, `19ca6d96`). The builder's whole suite timed out once in `LibraryFavorites`'
          Arrange retry case and passed alone; it passed here in the whole suite
        - R38 counted on the result with the 12-02 build in the same run as a reference (criterion 15)

- [x] **6.14 The "+" reveals its field, returns quietly and closes after a tap's choice — R39, R40**

    **Goal:** at the re-check of the "+" (12-07 12:51 pm CT) every step worked, with three things to change: the
    field's contents shifted as it grew; Escape's return to the "+" showed its tooltip and felt stuck; on the iPhone the
    keyboard stayed up after a choice and hid the toast. Approved as recommended (1:01 pm CT, "as recommended,
    agreed"); R39 and R40 amended.

    - [x] **6.14.a Write the tests - should FAIL**
        - The field laid out at full width when it opens, revealed over 0.2s (none under reduced motion), its list
          opening once the reveal ends (R39)
        - Escape with no text, and any other return of focus to the "+", shows no tooltip; hover and Tab still do (R39)
        - On a touch screen a choice closes the field to its "+", focused, the save and reveal as before; desktop keeps
          the field open and focused (R40)
        - Built by headless Codex. Failed first: the input 48px wide on opening and the list already open, and the
          touch choice leaving the field open, in Chromium (run `a9d475f4`) and WebKit (`c2ec4582`); the tooltip's
          description on every returned focus and the touch close and hand-off in jsdom (`d2a30239`, 10 cases). Hover
          and Tab tooltips, the desktop cases and reduced motion passed before, as preservation cases
    - [x] **6.14.b Make the three changes, then run the tests - should now PASS**
        - As built: the field lays out at its open width, and a Web Animations `clip-path` reveal from the "+"'s bounds
          runs 200ms; the list opens on its finish (at once under reduced motion); focus lands in the input in the
          click. A focus the code returns to the "+" is marked, and the tooltip skips it (its focus event's default
          prevented). Under `(hover: none)` a header choice closes the field to the "+"; the first touch add's
          hand-off focuses the "+"
        - Checks on the tree: the whole frontend suite (4,164, run `25fc091d`), lint (`a016ef19`), type-check
          (`fe4cfb51`); every browser spec in Chromium (78, `bc17f30a`); `list-order` in Firefox (13, 2 touch skips,
          `3677d910`) and WebKit (15, `82abe1f3`)

- [x] **6.15 The code review's fixes — R24, R30, R31, R32, R35, R36, R39, R40, R43, R48, R51**

    **Goal:** the code review's first pass (`archive-completed.md` § 5, chunked over five scopes and an aggregate)
    made 21 findings, 2 critical, 6 major and 13 minor once verified; the Owner approved the set (4:42 pm CT,
    "approved"). Recorded in the review log, labels F1 to F21. F17 and F18 deferred to the inbox, F19 to F21 rejected
    (F19 with a § 6 limit), F8 left to the pull request's last commit.

    - [x] **6.15.a Write the tests - should FAIL**
        - Home read again after a Next Up move, its 409 path and a numbered add, while its first read is in flight (F1)
        - A typed number then "Add to Next Up" on a pool card sends one join at that number, none more when it fails;
          an empty field adds last (F2)
        - Text typed while the empty page's first add saves is still in the header's field, on both pages (F3)
        - Tab out of an Arrange number moved past the list's view reveals the control that took focus (F4)
        - An edge drag held at the end of the row and of Arrange stops at the list's extent (F5)
        - An offline search offers nothing from the previous text (F6)
        - On a touch screen, a page filled other than by the field's own choice keeps the header's field open and
          focused (F9); a Favorites rejoin blocked by a full list isn't titled "Removed" (F10); the strip's touch-safe
          words (F11); `list-order.spec.ts` runs twice in a row (F12)
        - Built by headless Codex (31 min, `build-6.15.brief.md`). Failed first: 14 jsdom cases (F1's three writes,
          F2's click, Enter and Space and its failed save, F3 on both pages, F6, F9 on both pages, F10, F11; run
          `5eb75235`); F4 and F5 in Chromium (row 2,290 px against 1,624, Arrange 1,037 against 405; `45c29136`);
          then F2's save failing before the pointer's release and a touch choice filling Watched before Favorites
          (`d94b3f94`), found by the first fixes. The empty field's add-last and the first touch choice's hand-off
          to the "+" passed before, as preservation cases
    - [x] **6.15.b Make the fixes, then run the tests - should now PASS**
        - As built: Home's first read in flight is cancelled before any write's invalidation reads it again (moves,
          the 409 path, saves and entry writes), through one helper shared with the ordered list's existing case.
          The "+"-adjacent button sends nothing while the card's numbered join is pending, or when its own press
          committed the number. The empty page hands the header's picker its text, open list and the films it
          added; on a touch screen the hand-off goes to the "+" only when one of those films arrived. Arrange
          reveals the control that took focus. A drag's preview and edge scroll stop at the extent taken at its
          start. The picker offers results only for the current text, with no previous results kept, and a paused
          read shows "Searching…". A blocked Favorites rejoin is titled with the full-list message. The strip
          reads "Add any film below, or search for one above." The journey always makes its own account; the
          helper's command-line entry, used by nothing else, is gone
        - Checks on the tree: the whole frontend suite (4,181, run `18406c5e`), lint (`72adddee`), type-check
          (`24db2ce1`, and rerun here on m5-air, exit 0), focused files (168, `ae6f942f`); every browser spec in Chromium
          (83, `a42add05`); `list-order` twice in one stack (36, `d61b00b8`)
    - [x] **6.15.c The text: the policy's reversal passages (F7), the Firefox runs and the spec's inventory (F13), the
      feature plan (F14), the pagination strategy's two fixed sorts (F15), R30, R40 and § 6 (F16, F9, F19)**
        - The spec's amendment in `c1b84c2e`. The policy's two passages say a second press can remove a mark's change
          "before anything else about the film is saved"; the test, reworded first, failed on the old text (run
          `bbf0b678`), and the policy and Home tests pass (55, `306431d1`). The pre-merge line names Firefox beside
          WebKit in the testing and quality-gates strategies, QUICK-REFERENCE, TECHNICAL-OVERVIEW and ADR-056's
          fallback; the spec inventory gains `list-order.spec.ts`, and `film-picker.spec.ts` from `main`, missing
          too. The plan's picker line and its Library section describe what shipped, the genre, year and rating
          filters left open. The pagination strategy names `place` and `queue` as fixed orders ending on ascending
          movie ID. F17 joined the inbox's phones-first polish item and F18 became an errand capture

- [x] **6.16 The fix check's fixes — R31, R32, R40**

    **Goal:** the fix check, round 1 since the code review's first pass, found F2's and F9's fixes leaving a timing
    open each, and the feature plan broken by 6.15.c's edit; approved 6:16 pm CT ("yes, agreed"). Recorded in the
    review log, FC1 to FC3.

    - [x] **6.16.a Write the tests - should FAIL**
        - Enter or Space on "Add to Next Up" after the card's numbered save failed sends nothing; a later, deliberate
          press adds last (FC1)
        - On a touch screen, a read showing the first choice's film before its save answers still hands focus to the
          "+", on both pages; a failed choice's later, unrelated fill opens the header's field (FC2)
        - Built by headless Codex (6 min, `build-6.16.brief.md`). Failed first (run `ebcaaa81`): Enter, Space and a
          click after the failed save each sent a second PATCH; both pages' read-first hand-offs opened the field.
          Two cases found by the first fixes failed next (`5f87e808`): leaving the button before pressing it, and a
          failed choice whose film another write added
    - [x] **6.16.b Make the fixes, then run the tests - should now PASS**
        - As built: the number field passes where focus went; a commit that moved focus to "Add to Next Up" marks
          that visit, and the button's first activation consumes the mark whatever the save's state, its blur
          clearing it. The empty page records a choice when made and drops it when its save adds nothing
        - Checks on the tree: the whole frontend suite (4,191, `aa825877`), type-check (`4e3847e6`), lint
          (`be0fbcc7`), the four affected files (108, `9f5d2de5`)
    - [x] **6.16.c The feature plan (FC3)**
        - § 3's ADR line and rule restored, which 6.15.c's scripted edit had cut with stale offsets; § 7's Liked filter
          described as built on the Library; the file compared whole against its text before 6.15.c

- [x] **6.17 The "+" shows no focus ring after a touch choice — R40**

    **Goal:** at the Owner's check by hand after the fixes (12-07), a choice made after typing a search left the "+"
    on the iPhone with its focus ring; approved 7:30 pm CT ("yes, approved"), R40 amended. Recorded in the review log
    as H2.

    - [x] **6.17.a Write the tests - should FAIL**
        - At phone size where the pointer can't hover, in WebKit and Chromium: type a search, choose a film, and the
          "+" has focus with no focus ring; a choice without typing, the same
        - On desktop, Escape with no text returns focus to the "+" with its ring; Tab to it shows the ring
        - Built by headless Codex (17 min, `build-6.17.brief.md`). Failed first: after typing and tapping a film the
          focused "+" drew a solid outline, in Chromium (`0cacb172`) and WebKit (`a30a8998`). The untyped touch case
          and the desktop Escape and Tab cases passed before, as preservation cases
    - [x] **6.17.b Make the change, then run the tests - should now PASS**
        - As built: a touch choice's return of focus marks the "+", whose style drops its outline while the mark
          holds; a key press or blur clears it. Escape's return and the empty page's other hand-offs leave the ring
        - Checks on the tree: `list-order` in Chromium (19, `2a877b19`) and WebKit (19, `705b93dc`), the picker
          files (64, `a2b0fa35`), type-check (`4aafe7a2`), lint (`42f75d0e`), the whole frontend suite (4,191,
          `30e0786c`)
        - Corrected here after the build: Firefox draws no ring for focus moved by code after Escape (run
          `b4a050f7`), a browser's own call, so the desktop check asserts the app leaves the button unmarked; the
          ring after Tab is still checked everywhere. `list-order` in Firefox (16, 3 touch skips, `73737d93`),
          Chromium (19, `c8f875dd`) and WebKit (19, `177db17f`)

- [x] **6.18 The pull request review's fix — R8, R15**

    **Goal:** the pull request's hosted review (Codex, on `9aaa82c5`) found the save path cancelling the ordered
    list's first read only for a join, so a departure by Watched, a watchlist removal or an unlike, a reversal, a
    logged viewing or a move's 409 can leave an answer from before the write in Next Up or Favorites. Fixed where the
    cause sits, the helper every such write calls; approved 7:42 am CT 12-08 ("yes, agreed"). Recorded in the review
    log as P1.

    - [x] **6.18.a Write the tests - should FAIL**
        - Next Up's first read held open through a Watched press, a reversal that restores the film, and a logged
          viewing, and Favorites' through removing a Like: the list ends showing what was saved
        - Built by headless Codex (7 min, `build-6.18.brief.md`). Failed first (run `17093154`): all four, at the list's
          membership (the film kept, or missing after the reversal). Home's overlap, the numbered join and the
          picker's overlap cases passed before and after
    - [x] **6.18.b Make the fix, then run the tests - should now PASS**
        - As built: the helper every write that refreshes the Library's reads calls cancels each of them still on its
          first request with no data, by its exact key, then invalidates, so mounted reads fetch again; the save
          path's join-only guard is gone
        - Checks on the tree: the five affected files (113, `4f699260`), type-check (`054af812`), lint (`6f0c5e8d`),
          the whole frontend suite (4,195, `00ffca27`)
        - Fix check after it (local, Codex): the fix holds for every read under the Library's key. PC1 rejected: a
          read's answer and a save's arriving in one task, which no browser does (each answer in its own task, both
          orders, kept the list fresh, run `8fbd7cf3`); PC2 fixed: this branch's page tests import the pages by `@/`
          (32, `3eacaab9`). Approved 8:07 am CT ("yes, agreed")

## Implementation Notes

- **Search suggestions** runs beside this work in its own worktree. Two tasks choose an arm by what `main` holds when
  they start: 2.5 (the counter) and 5.1 (the picker's source). The Phase 2 arm stands if suggestions merges later; its
  own change then corrects the counter for both
- **Overlap:** run `node scripts/worktree.mjs overlap` before the build and before the merge, on
  `frontend/src/pages/user/`, `frontend/src/pages/home/`, `frontend/src/components/movie/`,
  `frontend/src/components/layout/navbar/`, `frontend/src/hooks/movie/`, `frontend/src/lib/queries.ts`,
  `frontend/src/types/`, `frontend/openapi.json`, `frontend/src/pages/legal/`, `frontend/e2e/`,
  `frontend/src/__tests__/App.test.tsx`, `frontend/tests/`, `backend/apps/user_movie_data/`,
  `backend/apps/core/throttles.py`, `.arc/reference/QUICK-REFERENCE.md`,
  `.arc/reference/constitution/TECHNICAL-OVERVIEW.md`, `.arc/reference/strategies/arc/strategy-quality-gates.md`,
  `.arc/reference/strategies/project/strategy-testing-methodology.md`,
  `.arc/reference/strategies/project/strategy-pagination.md` and
  `.arc/reference/strategies/project/strategy-service-layer.md`
- **`main` was brought in before Phase 1:** it had moved since the branch was cut, reserving the page scrollbar's
  space (`scrollbar-gutter: stable` on `html`, `#root` at `width: 100%`), adding `page-width.spec.ts`, making
  `stack-check` the documented run of the browser specs, and dropping the docs' count of them, so the row's widths,
  3.6's measurement and the specs' overflow checks were those of the page that merges
- **Tests that something doesn't happen** pass before the code exists, and pass if they look too early. Each waits for
  the answer or event it depends on, and is seen to fail against a narrow break of the behavior, restored after
- **Test handlers** answer by the request's filters and sort, as the endpoint would, so a list's read never gets a film
  the list wouldn't hold. A test that counts reads or fails one names the read it means. A task that changes an answer
  updates whatever asserts or fakes it, found by searching the tests for its endpoint
- **ADR numbers:** 053 is search suggestions'; 054 to 056 are this work's
- **The drag trial's hook** isn't in the repository; its lessons are in 3.4. It didn't stop Escape from reaching an
  open dialog, and it ended only on the pointer or Escape, so cancelling on a changed list is new
- **The browser specs** run one at a time. Most share the development account: `library.spec.ts` deletes the two
  seeded films' records when it starts and leaves one rated and logged, so no spec may rely on what another leaves.
  `list-order.spec.ts` has an account of its own (3.8)
- **WebKit** ran first in Playwright's own image (3.6, 5.7.a), `mcr.microsoft.com/playwright:v1.64.1-noble`, matching
  the installed `@playwright/test` and pulled by digest, since only Chromium is installed here. Mount only the
  worktree, and for 3.6's drag the script's folder read-only, use its `node_modules`, cap its memory, and map only the
  stack's port into the container (`--network pasta:-4,-T,{SITE_PORT}`), since it runs against the browsable stack;
  IPv4 only, since `localhost` resolves to `::1` first in the container and the stack listens on `127.0.0.1`.
  `stack-check` runs Chromium alone. `--browser=webkit` overrides `browserName`. `list-order.spec.ts` signs in through
  the page, and its account is made from the host before that run (3.8). The browsable stack's `browser` profile also
  has to come down (`docker compose --profile browser down`). WebKit here is Playwright's Linux build, not Safari.
  From 6.4 WebKit, and from 6.8 Firefox too, ran through `stack-check`'s browser option on a routed Linux runner
  instead (R37 as amended), with the iPhone by hand
- **Frontend sizes in tests:** jsdom has no layout. `prepareLibrary` supplies the grid's measurements, and
  `viewport.ts` the breakpoints. What only a browser can show is in 3.8, 5.4 and criterion 17

## Success Criteria

**Implemented** criteria are checked locally and in CI. **Proven before merge** criteria are checked by a recorded
measurement or by hand.

### Implemented

- [x] 1. **The journey.** `list-order.spec.ts` passes against a worktree's browsable stack and in CI: every step R51
  names, the saved order after a reload and on Home included. Run against staging, it is skipped. `library.spec.ts`,
  `sign-in.spec.ts` and `phone-width.spec.ts` pass with the four links. (R26, R31 to R36, R39, R45, R47, R51)
- [x] 2. **Stored form.** Model tests show the database refuses a ranked film off the watchlist, an unliked favorite,
  and a listed film with no rank; the migration test shows existing records in no list, and its reversal. (R4)
- [x] 3. **Joining and leaving.** API tests show: each flag supplying its companion, with its change row once and none
  when nothing changed; every contradiction answering 400 and reading nothing from TMDB; a position, one past the end,
  and 0 or text answering 422; a listed film not moved by a save; each path out of a list (a record save, a new entry,
  an edited entry's like) leaving it with its number kept; and the 101st refused with its message and none of the
  visitor's data changed, in each list, for a film already stored and one that isn't. (R1 to R3, R6 to R9)
- [x] 4. **Returning.** Tests show an Undo and a reversal rejoining at the kept number after the list was renumbered
  meanwhile, and last when it is shorter; after the record was deleted, an Undo joining last with a new join time, and a
  press being an ordinary save with `reversed` false; an Undo and a reversal into a full list restoring the rest and
  naming it; and an Undo naming only the watchlist leaving the film in the pool. (R7, R9, R10, R18)
- [x] 5. **Moving.** API tests show a move to each end, the middle and past the end; numbers of the other films closing
  up; no change to any flag, join time, `updated_at` or History; 409 for a film not listed, with no record, or another
  user's; 422 and 401; films in both lists, in different orders, keeping the other list's order when one is moved in
  either; and the 121st move in a minute answering 429 while saves still pass. The concurrency cases § 6 names pass with
  no deadlock. (R11, R12)
- [x] 6. **Reading.** API tests show the pool, Next Up, Favorites and the watched films not in Favorites; `place`
  ascending whatever the direction, and refused with neither or both; `queue` in order, and refused without `watchlist`;
  the other sorts unchanged; and the flags wherever `UserMovieDataSchema` is served. The committed OpenAPI schema and
  types match. (R5, R13)
- [x] 7. **Reversing.** API tests show, for each of the five marks, a press putting back every field the mark changed,
  join times and place included, with a join time and a rank from before an earlier removal back as they were, with the
  mark's History rows gone and none written; no reversal after two minutes, after another save, after an entry's create
  or edit, for another field or value, without `press`, or after a reversal; a reversal after an entry's deletion; a
  press with two fields, another field or `undo` answering 400; a lost entry and a failing cache making the press an
  ordinary save; and the answer's `before`, `reversed` and `full_lists`. (R14 to R18)
- [~] 8. **Toasts and Undo.** Component tests show each of R19's titles and descriptions with its Undo and length;
  Watched then Like before it returns then Undo restoring the watchlist; a reversal's toast with no Undo, and with
  "Don't restore" exactly when other fields were restored; "Don't restore" sending the save R20 states for a like, a
  rating, a favorite and an un-mark of Watched; a log's Undo leaving an earlier press alone; a failed restore's "Try
  again" sending only the restore and staying until dismissed; and a full list's message, after a reversal that restored
  nothing else included. (R19 to R22)
  _Replaced by 18, which carries R22's refused Undo of Watched (amendment of 2026-11-30)._
- [x] 9. **Moves in the browser.** Tests show a move shown before its answer; a read under way dropped; no read of the
  list until the last of several moves settles, and then one; Home's watchlist refreshed after a Next Up move only; a
  move waiting for the film's own add; a failed move's message, and a refused one's with the Library refreshed; the
  order shown after a failed move being the one its read returned, whether or not it holds the move; the announcement;
  and nothing applied after the account changes. (R23 to R25)
- [x] 10. **The row.** Tests show the row's films and the pool's apart; the counts at 390px, 768px and 1280px, with no
  card under 138px; arrows only on edges with more; the grid appearing with the list, and measured again when the
  section above changes; and each failure's message and Retry, with what was shown kept on a later one. (R26 to R30)
- [x] 11. **Numbers, focus and Arrange.** Tests show Enter, leaving, Escape, past the end, and each value that isn't a
  place; ranking a pool film by number, button and menu; leaving by button and menu; focus after each of R34's cases, in
  the row, the grid and Arrange; the skip link; a move in Favorites' Arrange naming `favorites`, with films also in Next
  Up, and leaving Next Up as it was, and one in Next Up's naming `next_up`; Arrange not offered with one film, and, once
  open, staying with one, closing with none, and focus after closing with two, one and none; and a drag ending on Escape
  and cancelling when the list changes. (R31 to R36)
- [x] 12. **The picker.** Tests show the "+" opening the field in place by a click, a tap, Enter and Space, focused,
  revealed at its full width with its list after, with the visitor's own films, and closing to the button when left
  empty and by Escape with no text, focus then on the button without its tooltip; "Arrange" hidden while it is open on
  a phone; both pages' own films and search results with their marks; choosing a film not on the watchlist, one in the
  pool and one not a favorite, and a film already in the list not chosen; the note on an unwatched film; after an add
  the field cleared and open, its list closed and focus kept, or on a touch screen closed to its button, its toast,
  and the row scrolled to the film once read, but not after a failed add or once the film has left; the field's 16px
  text where the pointer can't hover; nothing read until it is opened; focus moving to the header's open field as the
  empty page fills, and to the button where it went to the field; read failures with Retry; and its reads carrying a
  pagination context of its own, or the suggestions read's with the account's state and nothing of it in the cache.
  (R39 to R41)
- [x] 13. **Pages.** Tests show the headers at each width with one `h1`; the grid's count; each empty view, with the
  message neither flashing when the only film is ranked nor hiding a failed read's Retry; focus when the message and the
  sections swap, on the heading after the last film on the watchlist is removed, and after logging from an empty Library
  and History; `/history` for a signed-in visitor, a signed-out one sent to sign in and back, and `/library/history` Not
  Found; the four links, each current on its own address; and "Back to History". (R42 to R46)
- [x] 14. **The documents.** The three ADRs read `Accepted` with their date, and the Status of ADR-048, ADR-050 and
  ADR-051 says what § 8 says. The policy reads as R48 says. A search finds `/library/history`, `LIBRARY_HISTORY` and the
  Library's two views in no route, link, list of links or living description; the Not Found tests, module paths such as
  `library/historyTimeline` and dated records may match. The documents R50 names read as it says. (R48 to R50)

### Proven before merge

- [x] 15. **A hundred cards.** The measurement R38 describes is recorded, and every figure is within its limit, with the
  posters-only rule in place if it was needed. (R38)
- [~] 16. **WebKit and an iPhone.** `list-order.spec.ts` passes once in WebKit, and dragging, numbering and removing in
  Arrange work on an iPhone, both on the implementation that ships, the hook or the fallback, with the outcome recorded.
  (R37)
  _Replaced by 19, which adds Firefox (amendment of 2026-12-01)._
- [x] 17. **The pages by hand.** On the local stack, signed in, at 1280px and 390px: a visitor with ten films in Next Up
  puts any of them at any number by typing and by dragging; adds a film just heard of from the picker, finds the row
  scrolled to it and numbers it 1 there; likes a ranked film, un-likes it, and finds it back at its number with no row
  in History; sees the same order on Home; and, with both lists holding films and both pages long enough to scroll, so
  that their content is equally wide, finds the two pages' headers, rows and grids at the same places. (R26 to R47)

### Implemented, replacing criterion 8

- [x] 18. **Toasts and Undo.** Component tests show each of R19's titles and descriptions with its Undo and length;
  Watched then Like before it returns then Undo restoring the watchlist; a reversal's toast with no Undo, and with
  "Don't restore" exactly when other fields were restored; "Don't restore" sending the save R20 states for a like, a
  rating, a favorite and an un-mark of Watched; a log's Undo leaving an earlier press alone; a failed restore's "Try
  again" sending only the restore and staying until dismissed, except a refused un-mark of Watched, whose message gives
  the server's reason with no "Try again"; and a full list's message, after a reversal that restored nothing else
  included. (R19 to R22)

### Proven before merge, replacing criterion 16

- [x] 19. **WebKit, Firefox and an iPhone.** `list-order.spec.ts` passes once in WebKit and once in Firefox, and
  dragging, numbering and removing in Arrange work on an iPhone, all on the implementation that ships, the hook or the
  fallback, with the outcome recorded. (R37)

### Verification evidence

The author walk covers the complete diff from `main` through `a14af695`: `main` merged four times, the last bringing
in #301 to #308; the resulting tree; and the three ADRs' acceptance. Read-only searches of the source located each
criterion's tests, spot-checked against the source, and each criterion was walked again after the tasks that changed
its surface (6.2 to 6.14). The verification run on the final merge passed: the backend suite (2,089), the frontend
suite (4,166, after one test took `main`'s new suggestion field), every browser spec in Chromium (80), lint,
type-check, ruff and format, Pyright, markdown lint and the contrast check; types regenerated from the merged backend
matched, and `makemigrations --check` found no changes. Independent verification is recorded in the review log.

1. Every browser spec passed in Chromium on the final merge, `list-order.spec.ts`, `library.spec.ts`,
   `sign-in.spec.ts` and `phone-width.spec.ts` among them; `list-order.spec.ts` also passed against the browsable
   stack on the final merge (15 passed). It skips itself on the `staging` target.
2. `test_models.py`'s `test_database_refuses_invalid_list_state` (the three invalid states) and `test_migrations.py`
   (existing records in no list, forward and back).
3. `test_list_saves.py` (each companion, its History row once and none when nothing changed; contradictions answering
   400 before any TMDB read; positions, one past the end, 0 and text; a listed film not moved by a save; each record
   save out of a list keeping the number; the 101st refused in each list, for a stored film and a new one) and
   `test_entries_api.py` (a new entry and an edited entry's like taking a film out).
4. `test_list_saves.py` (an Undo at the kept number after renumbering, last when shorter, after deletion joining last
   with a new join time, into a full list naming it, a watchlist-only Undo to the pool) and `test_mark_reversal.py`
   (a reversal at the kept number and last when shorter; a press after deletion an ordinary save with `reversed`
   false).
5. `test_list_moves.py` (each end, the middle, past the end, the rest closing up; no flag, join time, `updated_at` or
   History change; the other list's order kept; 409, 422 and 401), `test_save_limits.py` (the 121st move refused while
   saves pass) and `test_list_concurrency.py` (§ 6's cases, no deadlock).
6. `test_watchlist_endpoint.py` (the pool, Next Up, Favorites and the watched films not in Favorites; `place`
   ascending either way and refused with neither or both; `queue`, refused without `watchlist`; the other sorts
   unchanged), the flags on every surface serving `UserMovieDataSchema`, and the regenerated schema and types matching.
7. `test_mark_reversal.py`: each of the five marks restored, join times and place included, from before an earlier
   removal too, with its History rows gone and none written; no reversal after two minutes, another save, an entry's
   create or edit, for another field or value, without `press`, or after a reversal; a reversal after an entry's
   deletion; two fields, another field or `undo` answering 400; a lost entry and a failing cache making an ordinary
   save; the answer's `before`, `reversed` and `full_lists`.
8. Replaced by 18.
9. `useListMove.test.tsx`: a move shown before its answer and waiting for the film's own add; a read under way
   dropped and one read after the last move; Home refreshed after a Next Up move only; the announcement; failed and
   refused moves, the Library refreshed, the order its read returned; nothing applied after the account changes.
10. `Watchlist.test.tsx` (the row and the pool apart; each failure's message and Retry, with what was shown kept on a
    later one), `orderedMovieRowLayout.test.ts` (the counts at 390, 768 and 1280px, no card under 138px),
    `OrderedMovieRow.test.tsx` (an arrow only on an edge with more, none below `md`) and the browser's fade test (a
    hidden arrow at opacity 0, out of reach); the grid appearing with the list and measured again.
11. `WatchlistPlace.test.tsx` (Enter, leaving, Escape, past the end, values that aren't places),
    `WatchlistCardActions.test.tsx` (ranking a pool film by number, button and menu; leaving by button and menu),
    `WatchlistArrange.test.tsx` (Arrange not offered with one film, staying with one, closing with none, focus after
    closing), `LibraryFavorites.test.tsx` (Favorites' Arrange naming `favorites` with Next Up untouched, Next Up's
    naming `next_up`), `FilmPagePicker.test.tsx` and the skip link's test (focus after each of R34's cases), and
    `useDragOrder.test.tsx` (Escape, and cancelling when the films change); with the cases 6.2, 6.5, 6.7, 6.8 and 6.9
    added, each seen failing first.
12. `OrderedListPicker.integration.test.tsx` (the "+" by click, Enter and Space, focused in the event; left empty,
    closed; left with text, kept; own films, search from two characters with marks, one choice per film; the
    unwatched note; Escape's three steps ending on the button with no tooltip; Retry),
    `OrderedListPicker.add.integration.test.tsx` (each list's add, cleared and focused with one toast where the
    pointer can hover; on touch, closed to the focused button; a film being saved not chosen again; a later read's
    failure with Retry), `FilmPagePicker.test.tsx` (the button in every header state and nothing read; the tooltip on
    hover and Tab; focus to the header's field, or on touch its button, as the empty page fills; Arrange hidden below
    `md` while open; the row scrolled to the last confirmed add, not after a refusal or once the film has left) and
    `useOrderedListPickerItems.test.tsx` (search's own pagination context, apart from the log picker's suggestions).
    In the browser: the field at full width in its first frame with its list after the reveal, at once under reduced
    motion; a touch choice closing it to the "+" with the toast and the film in view; 16px text on touch.
13. `FilmPageHeadings.test.tsx` (the headers at each width with one `h1`, the grid's count),
    `FilmPageEmptyStates.test.tsx` (each empty view; the empty page waiting for both reads, so no flash when the only
    film is ranked; a failed read's Retry; focus on the swap), `Watchlist.test.tsx`, `LibraryLogging.test.tsx`,
    `App.test.tsx` (`/history` signed in, sign-in and back, `/library/history` Not Found), `NavBar.test.tsx` (the four
    links, each current) and `BackToCollectionLink.test.tsx` ("Back to History").
14. The three ADRs read `Accepted (2026-12-07)`; ADR-048, ADR-050 and ADR-051's Status lines say what § 8 says;
    `PrivacyPolicy.test.tsx` checks the policy's statements; the search for `/library/history`, `LIBRARY_HISTORY` and
    the Library's two views finds only ADR-050's record of the old design, ADR-056's statement that the address is Not
    Found, the Not Found and bar tests and the `library/historyTimeline` module; the documents R50 names read as it
    says.
15. R38's measurement at 100 films, the median of five on one runner with the page throttled 4x. Within every limit
    from 4.10 through 12-02 (on `96fda5ae`: 947, 411, 166 and 216 ms, drags 16.8). On 12-07 the runner read slow for
    every build, the 12-02 build included, which then read over two limits itself; an A/B of the code before and after
    6.14 matched within 1 ms on both moves and 3% on both first draws. The count on the code that merges, `4e0d5625`
    (12-07, 7:54 to 8:00 pm CT, desktop-wsl to itself): row first draw 997 (1,100), Arrange's 435 (450), row move 189
    (200), Arrange move 206 (225), drags 16.7 and 16.7 (50), positions right at both edges. The reference around it
    read 1,041, 419, 183.5 and 201, off its 12-02 figures, so by the count's rule both sets went to the Owner, who
    took them as meeting R38 (12-08, 7:09 am CT, "I think that's fine for this unit's purposes, yes"). The posters-only
    rule has been in place since 3.6.
16. Replaced by 19.
17. At 1280px and 390px, signed in on the browsable stack, by a script driving the pages as a visitor would, its
    screenshots looked at: a film typed from 7 to 2 and another dragged to 1 (by mouse in the row, by touch in
    Arrange); a film just found by search added from the "+", found where the row scrolled to it and numbered 1 there;
    the fourth film liked, then un-liked from its Library card, back at 4 with History's first page unchanged; Home's
    order the same; and both pages' headers, rows and grids at the same places. First on `d2535705`, again on
    `b8167436` after the picker's redesign, and on `ebc45c2d` after the code review's fixes, routed to a pool runner
    against the same stack (1280 `fcd9b6ce`, 390 `23f0ffd5`), its log recording each step; those screenshots stayed
    on the runner.
18. Criterion 8's tests in `useUserMovieState.feedback.test.tsx`, `useUserMovieState.press.test.tsx`,
    `EntryDialogHost.test.tsx` and `useUserMovieState.undo.test.tsx`, with a refused Undo of Watched showing the
    server's reason and no "Try again".
19. `list-order.spec.ts` passed in Firefox and in WebKit by `stack-check`'s browser option on the final merge (13
    with 2 touch-only skips, and 15). On the iPhone, dragging, numbering and removing in both lists' Arrange worked
    (5.7.b), and again at the Owner's checks after 6.8 to 6.14, the last on `b8167436`, with the "+" and Arrange
    unzoomed. A zoom seen once on a fresh load came from the sign-in form's 14px fields, outside this work. After the
    code review's fixes, `list-order` passed in Firefox (16, 3 touch skips, `73737d93`) and WebKit (19, `177db17f`)
    on `4be574a3`, and the Owner's iPhone check on `ebc45c2d` passed: Arrange's held edge drag, Home after a move,
    the picker's search and a touch choice; 6.17 followed from it.
