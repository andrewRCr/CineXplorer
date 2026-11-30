# Task List: Search Suggestions

**PRD:** `prd-search-suggestions.md`
**Created:** 2026-11-25
**Completed:** 2026-11-29
**Branch:** `technical/search-suggestions`
**Base Branch:** `main`
**Status:** Complete

## Overview

**Purpose:** Suggest films as a visitor types a title, through one small cached and limited endpoint and one hook that
the bar's search field and the log dialog's film picker both read.

## Scope

### Will Do

- Add `GET /movies/suggestions`: at most eight films from one TMDB page, no session, kept in Redis for an hour by
  normalized text, and limited to 60 requests a minute for each account or address
- Move `SaveThrottle`'s counter to a base class in `apps/core/throttles.py`, and give a stranded counter key its expiry
- Replace `useMoviePickerItems` with `useMovieSuggestions`, and move `MoviePicker` to the new endpoint
- Give the bar's `SearchField` a list of suggestions at every width, with its own keyboard, pointer, touch and
  accessibility behavior, and let `PhoneNavBar` leave an Escape the list used alone
- Add `search-suggestions.spec.ts`, and change the existing tests the new role and reads touch
- Update the privacy policy, write ADR-053, and update the documents D13 names

### Won't Do

- A limit or cache for `GET /movies/search`, people or keywords
- Suggesting people, genres, recent searches or popular films
- Any other film picker, the results page, or what search filters
- The visitor's own record of a film in the answer, or opening a row in a new tab
- See the PRD's Non-Goals for the full list

---

## Tasks

### **Phase 1:** A half-typed title is answered by one cached, limited endpoint

_Mode:_ `slice` — closes on a film found in the log dialog's picker through the new endpoint, on the real stack.

- [x] **1.1 Search's recording filter and repeat step become functions both services import — D2**

    **Goal:** Suggestions and search share one definition of a film, and search's own results are unchanged.

    - [x] **1.1.a Cover what the move must keep**
        - Added `test_search_movies_keeps_first_occurrence_of_a_film_on_one_page` beside search's cross-page repeat
          test in `test_browse_pagination.py`, through the API: the first of a film repeated on one page is listed
          once, and the others keep their order
        - It passed before the move, failed with the same-page repeat step disabled, and passed once restored

    - [x] **1.1.b Move both steps, then run the movie app's tests - should PASS**
        - `filter_non_visual_content` is a function in `services/data_quality/filters.py`, on the same logger;
          `deduplicate_movies` is public in `services/pipelines/paginated.py`. Neither changed what it does
        - `apps/movie/` passed (634 tests); ruff and pyright clean

- [x] **1.2 The saves' counter becomes a base class any route can use — D4**

    **Goal:** Saves count exactly as today, and a key that expires between `incr`'s two commands gets its expiry back,
    but for the faults D4 accepts.

    - [x] **1.2.a Test a key that expires between `incr`'s two commands**
        - `test_counter_recreated_by_increment_expires` in `apps/core/tests/integration/test_fixed_window_throttle.py`,
          against `SaveThrottle` with an isolated key prefix and `TESTING=False`. It patches `exists` on redis-py's
          client class to delete the key once `exists` has answered, asserts the deletion, and reads the TTL from a
          Redis client
        - It failed first on today's throttle, the TTL reading `-1`

    - [x] **1.2.b Move the counter to a base class in `apps/core/throttles.py`**
        - `FixedWindowThrottle` (abstract) holds the counter; a subclass's `get_cache_key(request, window_start)` names
          the key, or returns `None` for a request that isn't counted. `SaveThrottle` stays in
          `user_movie_data/throttles.py` with its keys, constructor and `wait()` unchanged
        - A count of 1 sets the key's expiry again to the window's remaining seconds (`cache.touch`). The rest is as
          before; the Redis-error log now comes from `apps.core.throttles` and names the limit's class with the
          error's type

    - [x] **1.2.c Run the `core` and `user_movie_data` tests - should now PASS**
        - Passed (797 tests), `test_save_limits.py` unedited; ruff and pyright clean

- [x] **1.3 A half-typed title answers up to eight films from one TMDB page — D1, D2**

    **Goal:** A signed-out visitor gets up to eight films for one TMDB request and no session, and each way TMDB can
    fail answers its own status.

    - [x] **1.3.a Write API tests in `apps/movie/tests/integration/api/test_movie_suggestions.py`**
        - TMDB is replaced at `TMDBApiClient.search_movies` by a fake that records each request; the timeout, stall
          and log tests use the real client with `HTTPAdapter.send` faked
        - Eleven tests cover the first eight in TMDB's order and their fields, with repeats removed before the cap; one
          page only, with each filter's film left out and a film with no votes kept; no session row or cookie; an
          existing catalog session neither read nor changed; the normalized text and search's parameters; short texts
          without a TMDB request; the 422 naming `query`; TMDB's failures as 400, 503, 504 or 502 with no TMDB text;
          the three-second timeout; and no typed text in the failure log
        - The shape, order and filters were written together on one page. Each behavior failed on its own assertion
          against an empty route; the tests that something doesn't happen also failed against a narrow break

    - [x] **1.3.b Build the service, factory, schema and route**
        - `MovieSuggestionService.suggest_movies` normalizes the text (`" ".join(query.split()).lower()`), answers
          under two characters with none, and runs search's parameters, validator, recording filter,
          `apply_data_quality_filters(min_vote_count=None)` and `deduplicate_movies`, keeping the first eight
        - `get_movie_suggestion_service` gives it `TMDBApiClient(timeout=3)`; `MovieSuggestionSchema` has four
          non-nullable fields; the route is declared before `/{tmdb_id}` with `auth=None`

    - [x] **1.3.c Regenerate the API types and run the tests - should now PASS**
        - `MovieListResponseSchema`'s description says paginated film collections; types regenerated, with no
          `security` on the route; frontend type-check passed
        - `apps/movie/` passed (653 tests); ruff and pyright clean

- [x] **1.4 Each text's films are kept for an hour — D3**

    **Goal:** Typing a text already typed costs no TMDB request, and a bad or missing cache never costs a suggestion.

    - [x] **1.4.a Write cache tests beside the API tests**
        - Thirteen tests in `test_movie_suggestions.py` cover each behavior listed for the cache: one answer across
          case and spacing, separate answers for texts sharing a first word, a kept empty list, a misfit value (a
          string ID or a schema object) replaced, a newly blacklisted film left out without TMDB, short texts never
          reading Redis, the hour's expiry neither lengthened nor shortened by a hit, hashed keys only, plain
          dictionaries stored, failures and refused answers stored nowhere, a page without `results` as no films, and
          Redis unreachable or refusing only the write, with neither the typed text nor Redis's address in any log
          production writes
        - The write-only failure patches redis-py's `Redis.set`. Each behavior failed against the uncached service, or
          for those that already held, against a narrow break restored after

    - [x] **1.4.b Implement the cache in the service**
        - Key `movie-suggestions:` and the SHA-256 of the normalized text, for an hour. Plain dictionaries are stored,
          read back with the schema in strict mode (a misfit is a miss), and filtered by
          `get_blacklisted_ids` again
        - Reads and writes each catch their own error and log its type alone, as `get_blacklisted_ids` does

    - [x] **1.4.c Run the tests - should now PASS**
        - `apps/movie/` passed (666 tests); ruff and pyright clean

- [x] **1.5 Requests are limited by account, or by address when signed out — D5**

    **Goal:** While Redis answers, an account, or an address when signed out, can make 60 suggestion requests in each
    fixed minute and no more, and no other account or address shares that count.

    - [x] **1.5.a Write limit tests in `apps/movie/tests/integration/api/test_suggestion_limits.py`**
        - Eight tests (nine cases), with an isolated key prefix, `TESTING=False` and frozen time, cover each behavior
          listed: the 61st request refused with `Retry-After` and no TMDB request until the next window; accounts and a
          visitor at one address apart; visitors behind the proxy apart (`ninja.conf.settings.NUM_PROXIES` set); bearer,
          session and invalid bearer with session sharing one count; cached, short and refused requests counted; saves
          still allowed; Redis unreachable letting requests through, logged with the limit's class and neither the
          typed text nor Redis's address; and an invalid token with no session answering 401 uncounted
        - Written together, since all run through auth before the limit. Eight failed on their assertions first; the
          Redis case, which already held, failed against a limit made to refuse, and each separation and count case
          against a narrow break, restored after

    - [x] **1.5.b Implement the optional sign-in and the limit**
        - `optional_session_auth` in `authentication/auth_ninja.py` returns `get_current_user_optional`'s account or
          `AnonymousUser()`; the project's Django stub gains `AnonymousUser` for it
        - `MovieSuggestionThrottle` in `movie/throttles.py` extends `FixedWindowThrottle`, keyed
          `movie-suggestion-account:` or `movie-suggestion-address:` (`get_ident`), at 60 requests in 60 seconds

    - [x] **1.5.c Run the tests - should now PASS**
        - `apps/movie/`, `apps/core/`, `apps/authentication/` and `apps/user_movie_data/` passed (1,816 tests); ruff
          and pyright clean. The schema export is unchanged: the route has no `security`

- [x] **1.6 The documents describe the endpoint, the cache and the optional sign-in — D13**

    **Goal:** A reader of these documents finds what the cache database holds and which routes allow optional sign-in.

    - [x] 1.6.a TECHNICAL-OVERVIEW: the overview's Redis line and DB 0 name the limits' counts and the small caches,
      suggestions among them; the genre and trending caches ADR-026 named are gone (ADR-046), so neither is listed
    - [x] 1.6.b The service-layer strategy's inventory gains `MovieSuggestionService`
    - [x] 1.6.c The authentication strategy names this route's optional sign-in (`optional_session_auth`) as the
      exception to `auth=None`

### **Phase 2:** The log dialog's picker finds films through the endpoint

_Exit criterion:_ on the browsable stack, with no catalogue fixture, typing in the log dialog's picker lists films
from `GET /movies/suggestions`.

- [x] **2.1 `useMovieSuggestions` reads a text's films once, after a pause — D6**

    **Goal:** Any field can ask for a text's films and is told, for that text alone, what it has, whether it is
    searching, and why it failed.

    - [x] **2.1.a Write the hook's tests in `hooks/movie/__tests__/useMovieSuggestions.test.tsx`**
        - Forty-six cases, since split into four files (timing and text; the network and sign-in; failures and fields
          sharing reads; fields following another field's reads) with shared helpers. MSW answers at the endpoint, and
          fake timers cover the date and timeouts only, so the transport still runs. They cover each behavior listed,
          both what must happen and what must not: the normalized minimum, request and key; the pause from the last
          change to the normalized text, unchanged by spacing (tabs, non-breaking spaces and control separators
          included) or case and restarted by a real change; a revisit inside five minutes answered from the browser and
          one after it read again with its new details, under the app's defaults; films kept for a text that extends or
          shortens the last, none for an unrelated one, a substring that isn't a prefix, or under two characters at
          once; a related empty answer clearing them; none for a text whose latest read failed, in every field and a
          reopened picker, until a read of it succeeds, while a sibling related only to an answer keeps that answer's
          films; another field's answer shown when this field's own pause ends; another field's newer answer or failure
          for the text a field follows, during its pause and once settled; every field searching with none while another
          read of a failed text is pending; the failure kept for 30 minutes after its last use, and not after; a quick
          return to a failed text waiting its whole pause; a read waiting for the network counted as searching, and one
          that loses its connection as an error; one request and no toast for a 5xx under the app's defaults; the older
          request aborted when the next begins and kept for a second field, seen through the handler's `request.signal`;
          `isLimited` on 429 alone, not 400 or 503; and a 401 renewed, with the repeated read's films returned
        - Timing is asserted from the fake clock's time at each request. Each case failed on its own assertion against
          an empty hook or the code before its fix, and against the wrong implementations of its behavior on both
          sides, restored after; the hook's files passed five repeated runs

    - [x] **2.1.b Build the hook and its query**
        - `useMovieSuggestions` normalizes as the server does (Python's whitespace, its four control separators
          included) and uses that form throughout. The pause sets the active text; until then the query stays on the
          previous one, so TanStack Query cancels the older request when the new key begins unless another field
          still observes it
        - It keeps the last answer with its text, and returns those films for a related text unless the current
          text's read failed. Whether a text has failed comes from its latest completed read in the shared query
          cache (watched with `useSyncExternalStore`), so every field and a reopened picker agree. Until its next pause
          ends a field follows the text it last asked for, whichever field reads it. A read waiting for the network
          counts as searching
        - `movieSuggestionsQuery` is keyed `["movies", "suggestions", text]`, with `retry: false` and the toast
          opt-out; `getMovieSuggestions` in `movieService.ts` reads through `apiClient`, renewal on; the year maps to
          text

    - [x] **2.1.c Run the hook's tests - should now PASS**
        - Passed; the related tests, lint and type-check passed

- [x] **2.2 The picker's films, messages and tests come from the endpoint — D6, D7, D11**

    **Goal:** The log dialog finds films as it did, says so when the limit is reached, and nothing calls
    `GET /movies/search` for suggestions.

    - [x] **2.2.a Change the tests that pick a film in the log dialog**
        - `MoviePicker`, `EntryForm`, `EntryDialogHost` and `LibraryLogging` tests answer `/movies/suggestions` from
          a shared `createMockMovieSuggestion` fixture, with their assertions kept; the missing-poster and
          unknown-year cases are gone
        - The picker's tests cover eight films in the endpoint's order, which no sort on their fields gives, each with
          its title on screen, its own poster and the year as text; a later row chosen by keyboard and by pointer; the
          normalized minimum; "Searching…" while an answer is held, waits for the network, or follows a quick return to
          a limited text; and the limit's, failure and empty messages, each in its state and recovering as another
          letter is typed. They failed against the old picker, and against messages in another order, films sorted by
          any field, kept rows during a retry, a trim-only minimum, seven films, a numeric year, a missing title or
          poster, the first row always chosen, recovery only by clearing and the limit's message before "Searching…",
          restored after. Later split by behavior, the test bodies unchanged: `MoviePicker.test.tsx` (115 lines) and
          `MoviePicker.requests.test.tsx` (270), with shared fixtures in `MoviePicker.helpers.tsx`

    - [x] **2.2.b Move `MoviePicker` to the hook**
        - It calls `useMovieSuggestions`, shows the limit's message after "Searching…" and before the failure, and
          opens from two normalized characters; its combobox, look and place in `EntryForm` are unchanged
        - Removed `useMoviePickerItems` and its test, `moviePickerQuery`, `getMoviePickerPaginationContextId` and
          `searchMovies`. No source names them; `/movies/search` is read only through `fetchSearchMoviesService`, by
          the results page

    - [x] **2.2.c Run the related tests - should now PASS**
        - The four files passed; the related runs, lint and type-check passed

- [x] **2.3 The strategies drop the picker's pagination context — D13**

    **Goal:** The service-layer and pagination strategies describe the readers that exist.

    - [x] 2.3.a The service-layer strategy: the `paginationContext.ts` line, the interceptor comment, and the
      key-features and `ReadOptions` passages name Home's context alone; the `ReadOptions` passage and the
      domain-service example no longer name `searchMovies`; suggestion reads join the Library read in passing the toast
      opt-out
    - [x] 2.3.b The pagination strategy: its passage keeps Home's context and drops the picker's

- [x] **2.4 Check the picker against the real endpoint — D1 to D7**

    **Goal:** The endpoint, hook and picker are shown to work together on real TMDB answers, which no fixture-backed
    run does before staging.

    - A one-off Playwright script (not committed) ran in Chromium on the browsable stack at `e666c3bb`, with real TMDB
      and no catalogue fixture: it signed in as the development account, opened Log and typed "the godf"
    - Passed: one `GET /movies/suggestions` for "the godf" answered 200 with eight films, all eight shown as options
      with their years and posters; nothing called `GET /movies/search`; clearing the field and typing the text again
      showed the same eight with no second suggestions request. The same script passed again after the review's fixes
      to the hook, last at `d2ff8750`, the hook's final code: after it only tests and planning text changed

### **Phase 3:** The bar suggests films as a visitor types

_Mode:_ `slice` — closes on a film found and opened from the bar at desktop and phone width.

_Exit criterion:_ `search-suggestions.spec.ts` passes on the `local` target.

- [x] **3.1 One part draws a film's row in both lists — D9**

    **Goal:** The picker's rows and the bar's rows show the same poster, title and year, and look the same.

    - [x] **3.1.a Take the row out of `MoviePicker`**
        - The small poster or its placeholder, the title and the year become one part the picker's items and the bar's
          list both use. The option's name is still title and year
        - The part uses none of the combobox's slots, which can't render outside one: `ItemText` and `ItemIndicator`
          stay in `MoviePicker`
        - A move with no behavior change; `MoviePicker`'s tests pass unedited
        - `MovieSuggestionRow` (`components/movie/`) draws them; the picker renders it inside `ItemText`, and its
          twelve tests passed unedited

    - [x] **3.1.b Render the part once outside a combobox, and run the picker's tests - should PASS**
        - `MovieSuggestionRow.test.tsx` renders the part alone, with a poster and with the placeholder. It failed
          against an empty part, the part using `ItemText` (Chakra's missing-context error) and one without the
          placeholder; the picker's tests failed against a title-only name. The two files, the related runs, lint
          and type-check passed. The row test also checks the poster's and placeholder's width and height tokens,
          which failed against each four times larger

- [x] **3.2 Typing opens a list of films under the field, and it closes as D8 says — D8, D11**

    **Goal:** A visitor who wants the list has it whenever there is a film to show, and one who doesn't is never
    disturbed.

    - [x] **3.2.a Prepare the tests the new reads and role touch**
        - The unit tests' mock server gains a default answer of no films (`tests/mocks/handlers`)
        - The `SearchField`, `PhoneNavBar` and `WideNavBar` unit tests query the field as a `combobox`
        - `catalogueResponse` answers `GET /movies/suggestions` with eight films for the `local` target. The local
          fixture fails any spec with an unanswered `/api/movies/*` request, and `phone-width.spec.ts` types into the
          bar
        - `sign-in`, `legal-pages` and `phone-width` browser specs query the field as a `combobox`
        - The unit tests' role changes fail until 3.2.c
        - Done as listed; on the `local` target `phone-width` also waits for the list after typing, so the catalogue's
          answer is exercised before it tabs away. The role-only run failed ten cases on the missing combobox

    - [x] **3.2.b Write the opening and closing tests in `SearchField.test.tsx`**
        - Test: typing opens the list once films arrive; an arrow key opens it while there are films; focusing or
          clicking the field doesn't
        - Test: with no films, under two characters, while the first films load, and after a failure or the limit, no
          list shows
        - Test: searching by any means and Escape each end the wanting. Opening a film does too, with 3.3's choosing
        - Test: leaving the field before the films arrive, by Tab, a press elsewhere, or a blur that gives no element
          focus, leaves the list closed when they do
        - Test: once open, focus moving to another element, the form's own Search button included, and a press outside
          the search form, close it
        - Test: films that arrive after the wanting has ended don't open it
        - Test: losing its last film closes it, and a later text's films open it again
        - Test: the field losing focus without another element taking it, as when a phone's keyboard is dismissed or
          the window is switched, leaves it open; another element taking focus after that, without a press, closes it
        - Test: Escape closes an open list and is marked handled; with the list closed it isn't
        - Test: while text is being composed, the arrows, Enter and Escape are left to the input method: no list opens
          or closes, and none is marked handled
        - Test: Enter and Escape before films arrive, in a field that stays, search and end the wanting; the
          prototype tried these only where they close the phone's search
        - Expect tests to FAIL initially
        - In `SearchField.test.tsx` and `SearchField.dismissal.test.tsx` (264 and 224 lines), with shared helpers.
          They failed against opening on focus or a click, opening without wanting, an arrow opening with no films, a
          list while loading, empty, failed, limited or short, each way of ending the wanting left out, closing on any
          blur, ignoring focus moves or a press outside, closing on a press inside, keeping or ending the wanting
          wrongly on losing the last film, Escape marked always or never, composing keys acting, and each wrong
          `aria-expanded` and `aria-controls`, restored after

    - [x] **3.2.c Build the list's opening and closing in `SearchField`**
        - Keep the search form, `id` and label. The list is inside the form, and no combobox component is used
        - The field's combobox role with `aria-expanded`, and `aria-controls` while open, the listbox and the film rows
          with 3.1's part come here, since axe fails a combobox with no expanded state and 3.2.d scans every page the
          bar is on. So do the keys that open and close it: the arrows while there are films, and Escape. The last
          row, the highlight, moving through rows and choosing are 3.3's, and the names, active descendant, announcing
          and layout 3.5's
        - Lessons from the prototype: a blur with a `relatedTarget` is focus moving to another element, and without one
          is a dismissed keyboard or a switched window, which keeps a list that is already open and ends the wanting of
          one that isn't. After it the field gives no second blur, so focus is watched on the document too while the
          list is open. `preventDefault` on a press in the list keeps focus in the field; a press outside the form is
          watched on the document while the list is open
        - The list is open while the field wants it and the hook has films. A press outside the form and focus moving
          elsewhere are watched while the field wants the list; at first focus was watched only while the list was
          open, which missed the next focus move after a blur with no destination emptied the list. `PhoneNavBar`'s
          handling of a handled
          Escape, built early in this run, was held back for 3.4. The four bar test files, the related runs, lint and
          type-check passed

    - [x] **3.2.d Run the bar's unit tests and the three browser specs - should now PASS**
        - From the checkout's root:
          `arc-offload node scripts/stack-check.mjs e2e e2e/sign-in.spec.ts e2e/legal-pages.spec.ts e2e/phone-width.spec.ts`
        - The three specs passed (27 tests) on the second try; the first stopped before any test, when the runner's
          stack couldn't resolve its database host

- [x] **3.3 Keys, mouse and touch highlight a row, and choose it — D9**

    **Goal:** A visitor can pick a film or the results with keys, mouse or touch, and the field keeps its caret and
    its focus throughout.

    - [x] **3.3.a Write the tests in `SearchField.test.tsx`**
        - Test: rows are the hook's films in order, then "Search for "{text}"" with the trimmed text
        - Test: focus stays in the field and the caret, mid-text, doesn't move when the list opens, closes or fills;
          Home and End work as in any field
        - Test: nothing is highlighted until an arrow key or the mouse picks a row; with the list closed, down opens
          with the first row highlighted and up with the last; both wrap through every row
        - Test: a mouse moving over a row picks it; a list that opens or fills under a resting pointer doesn't, with
          the `pointerover` and `pointerenter` a browser sends fired, since jsdom sends none; touch never highlights
        - Test: the highlight follows its film when it moves, for a key and for the mouse; typing, the pointer leaving
          the list, and the film leaving the list each clear it
        - Test: Enter opens the highlighted row, and with none opens the results as now; a click or tap opens its row
          and keeps focus in the field
        - Test: opening a film ends the wanting, so films that arrive later don't reopen the list
        - Test: a film clears the field and opens `/movie/{tmdb_id}?from=search&query={text}` with the trimmed,
          encoded text; the last row searches and a wide bar keeps its text; both call `onSubmit`
        - Test: while text is being composed, with the list open, the arrows move no highlight and Enter chooses nothing
        - Expect tests to FAIL initially
        - In `SearchField.test.tsx`, `SearchField.highlight.test.tsx` and `SearchField.choosing.test.tsx` (284, 244
          and 129 lines), with the shared helpers rendering the real "Back to Results" link. The highlight is read
          from `aria-selected`. They failed first on the missing rows, highlight and choosing, and against each wrong
          implementation the brief named (the last row missing or untrimmed, films reordered, focus or caret moved,
          Home or End taken, a row highlighted on opening, wrong first rows, no wrap or a skipped edge, highlighting on
          `pointerover`, `pointerenter`, touch or pen, the highlight kept by place or after typing, leaving or its
          film leaving, Enter always or never a film, a press blurring the field, the text raw, unencoded or without
          `from=search`, the field kept, `onSubmit` skipped, a late answer reopening, composing keys acting), restored
          after

    - [x] **3.3.b Implement the highlight, keys and choosing**
        - Key the highlight by the film, not its place, so it follows; ignore a `pointermove` whose `pointerType` isn't
          `mouse`
        - The "Back to Results" link reads `from=search` and `query`, so check it returns to `/search?query=…`
        - The highlight is kept by TMDB ID, and the last row has a key of its own
        - A keydown is composition when `isComposing` is true or its key code is 229: Safari sends the keydown that
          confirms an input method's text after composition ends. The tests send both forms for every key taken

    - [x] **3.3.c Run the tests - should now PASS**
        - The four `SearchField` files (62 tests), the related runs, lint and type-check passed. React logged `act`
          warnings as suggestions arrived, in the earlier dismissal cases too; no assertion depends on them

- [x] **3.4 The phone bar and the sign-in pages use the list — D9**

    **Goal:** On a phone the first Escape closes the list and the second the search, and choosing from a sign-in page
    starts over with an empty field.

    - [x] **3.4.a Write the tests**
        - Test (`PhoneNavBar.test.tsx`): an Escape the list used leaves the search open; one that belongs to
          composition does too; the next Escape closes the search and returns focus to its button
        - Test (`PhoneNavBar.test.tsx`): choosing a film or searching closes the search and reopening it shows an empty
          field
        - Test (`App.test.tsx`, since `AuthLayout` mounts a bar of its own): from a sign-in, sign-up or
          password-recovery page, opening a film or searching replaces the bar, and the new field is empty and unfocused
        - Expect tests to FAIL initially (the cases for an Escape that is handled)
        - The two Escape cases failed without 3.4.b (focus lost on the first Escape; a composing Escape marked
          handled). The choosing and sign-in page cases passed on 3.3's code, and failed against the search staying
          open, the reopened field or the new bar keeping the text, focus not returning to the button, and the new
          bar taking focus, restored after. The sign-in page cases' fixtures are in `App.search.fixtures.ts`

    - [x] **3.4.b Implement `PhoneNavBar`'s handling of a handled or composing Escape**
        - Written early, in 3.2's run, and held back for this task. Composition is recognized as in the field, by
          `isComposing` or key code 229

    - [x] **3.4.c Run the bar's tests - should now PASS**
        - `PhoneNavBar` and `App` tests (42), the related runs, lint and type-check passed

- [x] **3.5 Assistive technology and layout get what D10 says — D10**

    **Goal:** A screen reader hears how many films there are, and the list sits under its own field at any window size.

    - [x] **3.5.a Write the accessibility tests in `SearchField.test.tsx`**
        - Test: the field is named "Search films" and keeps its `id`, with `aria-autocomplete="list"`, the browser's
          own suggestions off, and its active descendant while a row is highlighted. Its expanded state and controlled
          listbox are 3.2's
        - Test: the listbox is named "Suggestions"; each film's option is named by title and year and is selected when
          highlighted; the last row is an option
        - Test: "8 films" and "1 film" are announced when the list opens. Render `LiveAnnouncer` with fake timers as its
          own tests do
        - Test: with eight films in an open list replaced by another text's eight, nothing is announced while the old
          ones are kept, then the live region clears and says "8 films" again
        - Test: the list is inside its own form, so a hidden bar's list is hidden with it
        - Expect tests to FAIL initially
        - In `SearchField.accessibility.test.tsx` (214 lines; nine cases, with the real live region and the semantic
          tokens resolved), split from `SearchField.test.tsx`. They failed first on the missing name, option IDs and
          surface and the four announcing cases, and against a wrong or missing listbox name, the browser's
          suggestions on, the active descendant missing, kept or on the wrong row, names without years, "1 films",
          options selected wrongly, announcing on kept films or while closed, no notice on a replacement, the list
          outside its form, and a raw, tinted or wrong-coloured highlight, restored after

    - [x] **3.5.b Implement roles, announcing, placement and look**
        - Semantic tokens only: the `popover` surface, and the highlighted row in solid `tertiary` with `on-tertiary`
          text. Its own token use follows the component-styling strategy
        - Below the field and as wide as it, over the page and under dialogs. A list taller than the room left scrolls
          inside itself, and an arrow key's row is scrolled into view within it; the page doesn't move. Layout is
          checked in the browser, in 3.6
        - The list sits under the field's column and caps its height to the visible window; an arrow key scrolls the
          list itself, and its row stays in view when the window or the visible viewport changes the list's height.
          The navbar's stacking keeps it under dialogs. The count is announced on every opening, the same films
          reopened included, and only while the list is displayed: a list whose bar CSS hides stays silent

    - [x] **3.5.c Run the tests - should now PASS**
        - The two files (24 tests), the related runs, lint and type-check passed

- [x] **3.6 `search-suggestions.spec.ts` shows both journeys and the browser-dependent checks — D8 to D11**

    **Goal:** A desktop and a phone visitor can find, open, return and search in a real browser, with accessible pages,
    and the checks a unit test can't make are made.

    - [x] **3.6.a Write the spec in `frontend/e2e/search-suggestions.spec.ts`**
        - Signed out, on both targets. Desktop by keyboard, and phone at 360×800 by touch (`hasTouch` alone; Firefox
          doesn't support the `isMobile` that `tracking-journey.spec.ts` also sets)
        - Type part of a title, open a film from the list, return with "Back to Results", and search: by Enter with
          nothing highlighted on one and by the last row on the other. Axe scans the open list, the film's page and the
          results
        - Titles are read from the answer the page received, and no assertion names a particular film
        - Both: the open list's left and right edges are the field's, and its top is not above the field's bottom
        - Desktop: a list that opens leaves the caret mid-text; Tab before the answer arrives, the answer held, leaves
          the focus where it went and opens no list; in a short window, the list ends inside the window, the up arrow
          brings the last row into view and the page doesn't move
        - Nothing only some browsers support: the spec runs under `--browser=firefox` and `--browser=webkit`
        - Each check is seen to fail against a narrow break of the behavior it covers, restored after
        - Five tests (379 lines): the desktop and phone journeys, Tab with the answer held, the short window, and the
          window shrinking under an arrow's row, after which the same row is still highlighted. A highlighted row is
          checked as selected and as the field's active descendant, and no highlight as neither. Each check failed in
          Chromium against a narrow break of the source, restored after: the list wider or narrower than the field,
          above its bottom, the caret moved to the end, a list after Tab, its height uncapped, the last row not
          scrolled into view, the page scrolling, an attribute axe disallows on the open list, the row lost on a
          shrink, a keep-in-view that clears the highlight or moves the page, an arrow opening with nothing
          highlighted, an ignored arrow followed by a late opening, no active descendant, and one naming the last row
          with nothing highlighted. Axe passes over an unnamed listbox a combobox controls, so the journeys also
          assert its name, which failed against the name removed. A film's row is found by its place in the answer
          and its name checked, so two films sharing a title and year pass. Runs on desktop-wsl stopped in stack setup
          six times (`dev-db` unresolved) and were run again

    - [x] **3.6.b Run the spec in Chromium - should PASS**
        - From the checkout's root: `arc-offload node scripts/stack-check.mjs e2e e2e/search-suggestions.spec.ts`
        - Passed, four tests, run with `legal-pages.spec.ts` (3.7.c) on one stack; five after the review's fixes (3.9)

- [x] **3.7 The privacy policy says what happens to typed text — D12**

    **Goal:** A reader of the policy learns that text is sent as typed, kept in scrambled form for an hour, and counted
    by account or IP address.

    - [x] **3.7.a Write the tests in `PrivacyPolicy.test.tsx` for the three statements**
        - Expect tests to FAIL initially
        - Five cases: the three statements, and the server-log passage and the sentence on when counts end kept. The
          three failed first on the old text, and each of the five against its statement changed or removed (the text
          sent only on a search, a day kept, no IP address when signed out), restored after

    - [x] **3.7.b Change `PrivacyPolicy.tsx`**
        - "Abuse limits" and "How long we keep things" gain the counts and the hour, and the TMDB item says the text is
          sent as it is typed into a film search
        - The server-log passage and the sentence on when counts end stay
        - The effective date becomes the merge's, set in the pull request's last commit
        - Check `HomeBand`'s signed-out disclosure against the changed policy, and change it only if it disagrees
        - Done; `HomeBand` describes what sign-in supplies and links the policy, and agrees with it unchanged. The
          pull request's last commit sets the effective date to November 30, 2026, the merge's

    - [x] **3.7.c Run the related tests and `legal-pages.spec.ts` - should PASS**
        - The policy's and `HomeBand`'s tests (11), the related runs, lint and type-check passed; `legal-pages.spec.ts`
          passed with 3.6's spec on one stack

- [x] **3.8 ADR-053 records the decisions, and the other documents follow — D13**

    **Goal:** A later reader can find why the endpoint, cache, counter and list are as they are, and the lists of
    browser specs this updates are right.

    - [x] **3.8.a Write ADR-053, "Suggest films from one cached, limited endpoint", reading `Proposed`**
        - It takes the number 053, reserved for this work, and records D1 to D10: the endpoint and service, the cache,
          the counter and limit, the two fields. It extends ADR-043's counter and ADR-044's search field and replaces
          neither
        - It supersedes ADR-026's "Redis keeps small caches only" bullet, and says why this cache is different: eight
          films for one text, about a kilobyte, for an hour; what a full Redis would drop can be made again, or is a
          limit's count, which starts again as ADR-043 accepts for saves, or the films a catalog list has shown
        - Its body stands without planning history
        - `adr-053-suggest-films-from-one-cached-limited-endpoint.md`, with the fields following one shared read as
          D6 now says, and the UTF-16 count among its risks

    - [x] **3.8.b ADR-026's Status gains "Superseded in part by ADR-053 (Redis keeping small caches only)"**
        - After its two existing clauses

    - [x] **3.8.c Update the remaining documents**
        - The component-styling strategy's rule for the highlighted item names the bar's list
        - QUICK-REFERENCE, TECHNICAL-OVERVIEW and the testing and quality-gates strategies: the lists of browser specs
          gain `search-suggestions.spec.ts`. The testing strategy's file tree also gains the four specs it lacks
          (`tracking-journey`, `rating-selection`, `card-layout` and `page-width`), and TECHNICAL-OVERVIEW's coverage
          list gains `axe-motion` and `page-width`
        - Done; the testing strategy's two prose lists of browser coverage name the new spec too

- [x] **3.9 Check the bar's journeys on the local target — D8 to D11**

    **Goal:** The segment's exit criterion is shown to hold on the finished list, with what ran recorded.

    - Run `search-suggestions.spec.ts` on the `local` target, with the three specs the bar's role touches, and record
      the result
    - A failure stops the work under the Quality Gate Failure Protocol; the fix is a revision task, never made here
    - Passed at `ed05c605`: `search-suggestions`, `sign-in`, `legal-pages` and `phone-width`, 31 tests in Chromium on
      one stack, through the routed browser check. Passed again with the review's fixes, before their commit: 32 tests

### **Phase 4:** Verification

- [x] **4.1 Verify the work** (load `archive-completed.md` § 1; criteria 1 to 14 are marked here, and 15 to 17 are
  proven after the merge, under § 9)

    - Criteria 1 to 14 are met, with the evidence under Success Criteria, Verification evidence. The verification run
      passed: the backend suite (1,822), the frontend suite (3,801), every browser spec in Chromium, lint, type-check,
      format, ruff, pyright, markdown lint and the contrast check, and a fresh schema export matched the committed one
    - The independent pass found six gaps: four fixed in 4.3, two rejected. Two fix checks followed, and the look
      closed once the second's one minor gap was fixed
    - ADR-053 is set `Accepted (2026-11-28)`
    - On the browsable stack with real TMDB, signed out, a film opened and a search ran from the bar's list, by keyboard
      at desktop width and by touch at phone width
    - If the site has visitors when this merges, the Development Rules on telling people first apply before the merge
    - The pull request's last commit sets the policy's effective date to the merge's. If the merge slips a day, it is
      set again
    - `search-suggestions.spec.ts` passed once in Firefox and once in WebKit (criterion 14), in Playwright's container
      image (Implementation Notes, Browsers). Since 4.3 changed tests after those runs, it ran once more in each on the
      head that will merge, with the policy's date set: seven passed in each. The runs are recorded in the pull request

- [x] **4.2 A tap on a suggested film opens it in WebKit — D9**

    **Goal:** A tap on a row opens it in each browser criterion 14 names, and a press on a row still keeps the focus
    in the field.

    - Verification found WebKit's phone journey failing twice: a tap on a film's row opened nothing, the list staying
      open with the text. The list cancelled `pointerdown` to keep the focus in the field, and WebKit then sends no
      click for the tap; with the cancel limited to mouse presses, the journey passed
    - The list cancels `mousedown` instead, which keeps the focus for mouse and touch alike. The press-in-list unit
      test checks that a press's `mousedown` is cancelled and its `pointerdown` isn't; it failed on the old handler
    - The spec gains a tap and a mouse click on a film's row at desktop width: the film opens, and the field empties
      and keeps the focus. In WebKit the tap failed on the old handler; in Chromium both failed with no cancel at all
    - Then passed: the bar's and App's tests (165), the frontend suite (3,801), lint, type-check, format, every spec
      in Chromium, and `search-suggestions.spec.ts` in Firefox and WebKit (seven each). The spec is 406 lines, past
      the strategy's 400; it stays whole, since criteria 1 and 14 name it

- [x] **4.3 Verification's first pass finds no untested case — D3, D8, D9, D13**

    **Goal:** Each rule the pass found tested on some of its cases is tested on all of them, and ADR-053 says what
    Enter does.

    - The status and transport tests check, through one helper, that every failure they use leaves no key for its
      text and that a second request reaches TMDB and is answered. The status and refused-page tests also check that
      the failure made one TMDB request, and the transport tests one transport request. The refused-page test covers
      both ways search's validator refuses a page (one that fails validation, and one that isn't an object). The new
      cases failed against an empty list cached on every failure but a 502 (six cases, at the cache check; the old
      tests passed against it), against a failure kept under another key (all eleven, at the second request), against
      `None` stored on every failure (all eleven, at the key check; reading the key had passed it) and against a second
      TMDB request on every failure (the eight status and refused-page cases, at the new count; the transport cases
      already failed at theirs)
    - The dismissal table gains Escape, and the last row chosen by click, tap and highlighted Enter: each closes an
      open list that stays closed through the next answer. Each failed against Escape, or that choice, dismissing only
      the rows on display, which the bar's other 78 tests passed
    - The touch and pen test moves over every row with nothing highlighted, then with each row highlighted by the
      mouse in turn, and the resting-pointer test runs for a film and for the last row, each checked by the row's
      selected state and the field's active descendant. They failed against the last row's handler removed, the last
      row highlighted by any pointer, the last row highlighted by a boundary event, and a touch or pen move back over a
      row clearing the highlight, the last row's or a film's; the other tests passed against each
    - ADR-053 says Enter chooses the highlighted row and with nothing highlighted searches, and that the last row
      searches as submitting the form does; every sentence of its bar passage traced to the field's code
    - Then passed: the bar's tests (139 across the navbar's files), lint, type-check, format, the movie app's backend
      tests (678), ruff, pyright and markdown lint, and with ADR-053's change the ADR record check

## Implementation Notes

**Grounding and pitfalls**

- **Redis timeouts:** `main` gives Django's Redis cache one-second timeouts (pull request #267), so a Redis that hangs
  fails like one that errors, a second later for each call. The "Redis unreachable" tests use a closed port, which fails
  at once (`test_cache_unreachable_still_saves`). Criterion 7's existing save-limit tests are the ones on `main` at the
  merge
- **Overlap:** run `node scripts/worktree.mjs overlap` before the build and before merging, on
  `frontend/src/pages/legal/PrivacyPolicy.tsx`, `frontend/src/components/layout/navbar/SearchField.tsx`,
  `frontend/src/components/layout/navbar/PhoneNavBar.tsx`, `frontend/src/components/movie/MoviePicker.tsx`,
  `frontend/src/hooks/movie/useMoviePickerItems.ts`,
  `backend/apps/user_movie_data/tests/integration/test_save_limits.py` and `backend/config/settings.py`
- **Tests that something doesn't happen** pass before the code exists, and pass if they look too early. Each waits for
  the answer or event it depends on, and is seen to fail against a narrow break of the behavior, restored after
- **The test client in the app:** `queryClient` retries network errors and 5xx twice, and `TestProviders` sets
  `retry: false`, so a test of retries must build a client from `queryClient`'s defaults
- **Local browser fixtures:** `fixtures.ts` fails a spec that makes an unanswered request under `/api/movies`,
  `/api/genres`, `/api/keywords` or `/api/people`, and serves nothing to `staging`
- **Two ways to count characters:** the browser counts UTF-16 units and the server code points, so a supplementary-plane
  character counts as two in the browser; accepted in the PRD's review
- **Enter and Escape before films arrive** in a field that stays open were not tried in the prototype, which tried them
  only on the phone's search. 3.2's tests cover them
- **Browsers:** criterion 14's runs use `mcr.microsoft.com/playwright:v1.64.1-noble`, matching the installed
  `@playwright/test` and pulled by digest, since only Chromium is installed here and the host can't take WebKit's
  libraries. Mount only the worktree, use its `node_modules`, cap its memory, and map only the stack's port into the
  container (`--network pasta:-4,-T,{SITE_PORT}`): inside it `localhost` resolves to `::1` first and the worktree's
  Caddy listens on `127.0.0.1` only, so without `-4` the TLS handshake is reset. Another worktree's stack has run
  Playwright in it this way. Stopping the browsable stack needs `--profile browser`. `--browser=firefox` and
  `--browser=webkit` override `browserName` in
  `playwright.config.ts`, and the `local` target needs no TMDB. WebKit here is Playwright's Linux build, not Safari,
  and its Firefox is patched. Remove the image after the last run

## Success Criteria

**Implemented** criteria are checked locally, and 1 to 12 in CI too, but for 9's two removals, which a search of the
source checks. 13 is checked by reading the documents and comparing a fresh schema export with the committed one; 14 is
run by hand. **Proven after merge** needs the change running on staging, so it is checked once the change has merged,
with its evidence recorded before the work is archived.

### Implemented

- [x] 1. **Both journeys.** `search-suggestions.spec.ts` passes on the `local` target. Signed out, at desktop width by
  keyboard and at 360×800 by touch, a visitor types part of a title, opens a film from the list, returns to the
  results for that text, and searches by Enter with nothing highlighted or by the last row. The open list, the film's
  page and the results pass their axe scans. At desktop width, D11's caret, focus and scrolling checks pass. (D8 to
  D11)
- [x] 2. **One page, no session.** A backend test shows a signed-out request answering 200 with at most eight films in
  TMDB's order, one TMDB request made even when the filters leave fewer than eight, no session row created and no
  session cookie set. A second request for the same text in other letter case and spacing makes no TMDB request. (D1
  to D3, D5)
- [x] 3. **What is suggested.** Tests show a recording, a blacklisted film, a film with no poster or no release date,
  and a repeat each left out; a film with no votes kept; and search's own results unchanged. (D1, D2)
- [x] 4. **Short and failed texts.** Under two characters once normalized answers an empty list with no TMDB request.
  Each failure the TMDB client reports answers its status (400, 502, 503, 504), and neither it nor an answer search's
  handling refuses stores anything, so the next request asks TMDB again. (D1, D3)
- [x] 5. **The cache.** Tests show: an empty list is kept; a value that doesn't fit the schema is read as missing and
  replaced; a film blacklisted after its list was kept is left out; an entry's expiry is an hour; no key holds the
  typed text; with Redis unreachable the request answers from TMDB and the log holds the error's type without the
  text; and with only the write failing, the films are answered after one TMDB request. (D3)
- [x] 6. **The limit.** The sixty-first request in a minute answers 429 with `Retry-After` and makes no TMDB request.
  Two accounts at one address, by bearer token and by provider session, count apart, and apart from a signed-out
  visitor there; two signed-out addresses behind the configured proxy count apart. Cached and short requests count.
  With Redis unreachable requests are let through. An invalid token with no session answers 401. (D5)
- [x] 7. **The counter.** The existing save-limit tests pass unchanged. A test shows a key that expires between
  `incr`'s two commands is left with an expiry. (D4)
- [x] 8. **The hook.** Tests show: no request under two characters or within the pause; one request for texts that
  normalize alike; films kept for a text that extends or shortens the last, and none for an unrelated one, the pause
  included; none after a failed read, whether a text's first or a refetch of one that already has an answer; under the
  app's own retry defaults, one request for a 5xx, with no toast; the older request aborted when the new one begins;
  when both fields wait for one text and one moves on, the other still gets its films; and `isLimited` on 429 alone.
  (D6)
- [x] 9. **The picker.** Tests show eight films from the endpoint, each message in its state, and the limit's message.
  No code calls `GET /movies/search` for suggestions, and `getMoviePickerPaginationContextId` is gone. (D6, D7)
- [x] 10. **Opening and closing.** Tests show each way D8 says the list opens, closes, stays open or stays closed,
  with films arriving before and after. (D8)
- [x] 11. **Keys, highlight and choosing.** Tests show each rule of D9, among them a caret mid-text unmoved when the
  list opens, the highlight following its film, and Enter during composition left alone. On the phone bar the first
  Escape closes the list and the second the search. (D9)
- [x] 12. **What assistive technology gets.** Tests show the roles, names and states of D10, and the announcement on
  opening and on new films. (D10)
- [x] 13. **The documents and policy.** The policy makes D12's three statements. ADR-053 reads `Accepted` with its
  date, ADR-026's Status names the supersession, and the documents D13 lists say what it says. The schema has no drift
  from the API. (D12, D13)
- [x] 14. **Outside Chromium.** `search-suggestions.spec.ts` passes once on the `local` target in Firefox and once in
  WebKit, on the branch as it will merge, with the runs recorded. (D8 to D10)

### Proven after merge

- [x] 15. **On staging.** The smoke run that follows the merge's deploy passes with `search-suggestions.spec.ts` in
  it, which reads live TMDB data there. (D1 to D11)

    The merge's run 46509776971 deployed `06de6e75` to staging, and its staging smoke passed 41 tests with 18 skipped
    (2026-11-30). All seven `search-suggestions.spec.ts` tests ran and passed, none skipped: the desktop and phone
    journeys, a tap and a click on a film row, Tab with held suggestions, ArrowUp in a short list, and a shrinking
    window.
- [x] 16. **On a phone.** On staging, the Owner opens a film and searches from the list on a real phone: typing,
  tapping a row, dismissing the keyboard with the list open, and closing the search. (D8 to D10)

    The Owner's check on an iPhone passed (2026-11-30). Two observations went to the inbox: Safari zooms in when the
    search field takes focus, as it does on the sign-in form, and the year shown after each title in the same style
    reads as noise.
- [x] 17. **The policy's date.** The published policy's effective date is the day of the merge. (D12)

    Staging answered `/privacy` with 200, and the privacy policy's served bundle carries "November 30, 2026", the
    merge date, as the effective date (checked 2026-11-30, 3:00 pm CT).

### Verification evidence

The author walk covers the complete diff from `main` (`18d13250`) through `9255ca8f`, the resulting tree and ADR-053's
acceptance. A search of the source located each criterion's tests, and every clause it reported unfound was checked
against the source. Criteria 4, 10, 11 and 13 were walked again with 4.3's fixes, trying each case of the rules they
name. Independent verification is recorded separately in the work unit's review log.

1. `search-suggestions.spec.ts` passes on the `local` target in Chromium with every other spec (59 tests at
   `04456902`): both journeys, the axe scans of the open list, the film's page and the results, and at desktop width
   the caret, Tab, short-window and shrinking-window checks.
2. `test_movie_suggestions.py`: `test_signed_out_receives_first_eight_films_in_tmdb_order`,
   `test_short_first_page_is_filtered_without_fetching_another` (one TMDB page), `test_request_creates_no_session`
   (no row, no cookie) and `test_cache_reuses_suggestions_across_casing_and_spacing`.
3. `test_short_first_page_is_filtered_without_fetching_another` leaves out a recording, a blacklisted film, one with
   no poster, one with no release date and a repeat, and keeps one with no votes. Search's tests are unchanged, and
   `test_browse_pagination.py::test_search_movies_keeps_first_occurrence_of_a_film_on_one_page` was added before the
   move.
4. `test_under_two_normalized_characters_skips_tmdb`; `test_tmdb_rejection_returns_a_fixed_error_and_caches_nothing`
   and `test_transport_timeout_status_depends_on_when_it_stalls_and_caches_nothing` (400, 502, 503, 504); and
   `test_refused_tmdb_page_returns_502_and_caches_nothing`. Each failure makes one TMDB request and leaves no key for its
   text, and a second request reaches TMDB and is answered.
5. `test_cache_reuses_an_empty_list`, `test_cache_replaces_data_that_does_not_fit_the_schema`,
   `test_cached_films_are_filtered_against_the_current_blacklist`,
   `test_cache_expires_in_an_hour_from_the_initial_write`, `test_cache_keys_only_identify_text_by_hash`,
   `test_unreachable_cache_returns_tmdb_films_and_logs_error_types` and
   `test_cache_write_failure_returns_films_without_another_tmdb_request`.
6. `test_suggestion_limits.py`: the sixty-first request (429, `Retry-After`, no TMDB search); accounts by bearer token
   and by session counted apart, and apart from a visitor at one address; two addresses behind one proxy; cached,
   short and refused requests counted; Redis unreachable; and an invalid bearer with no session refused with 401.
7. `test_save_limits.py` is the file on `main`, and passes; `test_fixed_window_throttle.py`'s
   `test_counter_recreated_by_increment_expires`.
8. `useMovieSuggestions`'s timing, network and shared tests: the short text and the pause, one request for texts that
   normalize alike, kept films for a related text and none for an unrelated one, none after a failed first read or
   refetch, one request and no toast for a 5xx under the app's defaults, the abort, the shared read finishing for the
   other field, and `isLimited` on 429 alone.
9. `MoviePicker.test.tsx` (eight films in answer order) and `MoviePicker.requests.test.tsx` (searching, each outcome
   and the limit's message). In the source, only the results page's route calls `/movies/search`, and
   `getMoviePickerPaginationContextId` is gone.
10. `SearchField.test.tsx`, `SearchField.dismissal.test.tsx`, `SearchField.highlight.test.tsx` and
    `SearchField.choosing.test.tsx` cover each way D8 opens, closes, keeps open or keeps closed the list, with films
    arriving before and after: Escape, opening a film and every way of searching, the last row's included, close an
    open list that stays closed through the next answer.
11. The same files, `PhoneNavBar.test.tsx` and `App.test.tsx` cover each rule of D9: the caret mid-text, Home and End,
    the highlight following its film, the mouse, resting-pointer, touch and pen rules on every row, composition,
    choosing, the sign-in pages and the phone's two Escapes.
12. `SearchField.accessibility.test.tsx`: the roles, names, states and active descendant, the count on opening and on
    replacement films, and silence for kept films.
13. The policy makes D12's three statements; ADR-053 reads `Accepted (2026-11-28)`, and each sentence of its bar
    passage matches the field's code, Enter's two outcomes among them; ADR-026's Status names the supersession; each
    document D13 lists says what it says; regeneration from this worktree's backend leaves `openapi.json` and `api.ts`
    unchanged.
14. In Playwright's `v1.64.1-noble` container on the `local` target, at `04456902`'s code: seven tests passed in
    Firefox and seven in WebKit. WebKit first failed the phone journey (a tap on a row opened nothing), fixed in 4.2.
    They run again on the head that merges if a later commit changes anything but Markdown (4.1).
