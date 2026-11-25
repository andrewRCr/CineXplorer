# Task List: Search Suggestions

**PRD:** `prd-search-suggestions.md`
**Created:** 2026-11-25
**Branch:** `technical/search-suggestions`
**Base Branch:** `main`
**Status:** In Progress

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

- [ ] **1.1 Search's recording filter and repeat step become functions both services import — D2**

    **Goal:** Suggestions and search share one definition of a film, and search's own results are unchanged.

    - [ ] **1.1.a Cover what the move must keep**
        - `test_search_movies_filters_recordings` already drops each recording. The repeats covered today come from a
          later page, so add one: a film repeated on one page is listed once by search
        - It passes before the move; see it fail against a narrow break of the repeat step, restored after

    - [ ] **1.1.b Move both steps, then run the movie app's tests - should PASS**
        - `MovieService._filter_non_visual_content` becomes a function in `services/data_quality/filters.py`
        - `_deduplicate_movies` in `services/pipelines/paginated.py` becomes public and stays where it is
        - Neither changes what it does, and no test names either today

- [ ] **1.2 The saves' counter becomes a base class any route can use — D4**

    **Goal:** Saves count exactly as today, and a key that expires between `incr`'s two commands gets its expiry back,
    but for the faults D4 accepts.

    - [ ] **1.2.a Test a key that expires between `incr`'s two commands**
        - New `apps/core/tests/integration/test_fixed_window_throttle.py`, written first against `SaveThrottle`, with
          an isolated key prefix and `TESTING=False` as `test_save_limits.py` has
        - `RedisCacheClient.incr` calls the client's `exists`, then its `incr`. Delete the key once `exists` has
          answered for it. Django makes a new Redis client for each call, so patch `exists` on the client's class, and
          assert that the deletion happened. Patching the cache's own `incr`, as
          `test_deleted_counter_restarts_at_one` does, only reaches the `ValueError` path
        - Read the key's TTL from a Redis client: `-1` (no expiry) on today's throttle, and from 1 to the window's
          seconds once 1.2.b is in
        - Expect tests to FAIL initially

    - [ ] **1.2.b Move the counter to a base class in `apps/core/throttles.py`**
        - A subclass says whom a request counts against, or that it isn't counted, and names its keys.
          `SaveThrottle` stays in `user_movie_data/throttles.py` as a subclass, with the keys
          `movie-save:{window}:{start}:{user.pk}`, its constructor arguments and `wait()` as they are
        - When `incr` answers 1, set the key's expiry again to the window's remaining seconds (`cache.touch`)
        - Keep: atomic increments, one retry when a key vanishes between creation and increment, a wait that ends
          with the window, no counting under tests unless a request asks for it, and letting a request through when
          Redis fails with only the error's type logged

    - [ ] **1.2.c Run the `core` and `user_movie_data` tests - should now PASS**
        - `test_save_limits.py` passes with its existing tests unedited

- [ ] **1.3 A half-typed title answers up to eight films from one TMDB page — D1, D2**

    **Goal:** A signed-out visitor gets up to eight films for one TMDB request and no session, and each way TMDB can
    fail answers its own status.

    - [ ] **1.3.a Write API tests in `apps/movie/tests/integration/api/test_movie_suggestions.py`**
        - Replace TMDB at its client with a fake that answers search pages and records each request; don't touch the
          project's own services. Its films need a poster, title, genres and overview, or search's completeness filter
          drops them
        - Test: with more than eight films that pass the filters, a signed-out request answers 200 with exactly the
          first eight in TMDB's order, each with `tmdb_id`, `title`, `year` as an integer and `poster_path`
        - Test: with a page that says more pages follow, and fewer than eight films left by the filters, the answer is
          exactly those left, from one TMDB request, for page 1; no session row is created and no session cookie set
        - Test: TMDB is sent the normalized text with search's own parameters, `include_adult=False` among them, and the
          route is reached before `/{tmdb_id}`
        - Test: a recording, a blacklisted film, a film with no poster or no release date, and a repeat are each left
          out; a film with no votes is kept
        - Test: under two characters once normalized answers an empty list with no TMDB request; a missing `query`
          answers 422 naming `query` (today's 422 names `tmdb_id`)
        - Test: TMDB rejecting the text answers 400, its rate limit 503, its timeout or its own 504 answers 504, and
          any other failure 502, including an answer that stalls part-way; the body carries no TMDB text
        - Test, with the real client and only the HTTP transport faked: the request is given a three-second timeout, and
          one that fails logs an error record with the typed text in none of its fields
        - Expect tests to FAIL initially (today `/movies/suggestions` is read as a film's ID and answers 422)

    - [ ] **1.3.b Build the service, factory, schema and route**
        - `MovieSuggestionService` in `services/movie_suggestion_service.py`, extending `BaseTMDBService`;
          `get_movie_suggestion_service` gives it `TMDBApiClient(timeout=3)`, and the route holds one instance from
          that factory, as the others do
        - Normalize the text as D3 says: trimmed, each run of spaces one space, lowercased. TMDB is sent that text, and
          1.4's key uses it
        - Order: search's parameters (`include_adult=False`, `language="en-US"`, no region), search's validator
          (`validate_tmdb_paginated_response`), the recording filter, `apply_data_quality_filters` with
          `min_vote_count=None`, the first of any repeat, then the first eight. No second page and no typed text as
          log context
        - `MovieSuggestionSchema`: `tmdb_id` and `year` integers, `title` and `poster_path` text, none nullable. The
          filters already drop a film with no poster or release date, so pyright needs the narrowing written down
        - Declare the route before `/{tmdb_id}`, with `auth=None` as search has, since the API's default needs sign-in;
          1.5 replaces it. It starts no session and reads no pagination context

    - [ ] **1.3.c Regenerate the API types and run the tests - should now PASS**
        - Set `MovieListResponseSchema`'s description to say paginated film collections
        - `npm run generate-types --prefix frontend` with this checkout's backend running; commit
          `frontend/openapi.json` and `frontend/src/types/api.ts`

- [ ] **1.4 Each text's films are kept for an hour — D3**

    **Goal:** Typing a text already typed costs no TMDB request, and a bad or missing cache never costs a suggestion.

    - [ ] **1.4.a Write cache tests beside the API tests**
        - Test: a second request for the same text in other letter case and spacing makes no TMDB request
        - Test: an empty list is kept, and is not read as a miss
        - Test: a stored value that doesn't fit the schema is read as missing and replaced
        - Test: a film blacklisted after its list was kept is left out, with no second TMDB request. The blacklist is
          cached apart, for five minutes, so add the row and delete `BLACKLIST_CACHE_KEY` alone, as `sync_blacklist`
          does
        - Test: with Redis unreachable, a text under two characters answers an empty list and logs no cache error, where
          a longer one logs its failed read
        - Test: an entry's expiry is an hour, a hit doesn't lengthen one that has been shortened, and no key holds the
          typed text
        - Test: the stored value is a list of dictionaries of integers and text
        - Test: a request TMDB fails, and an answer search's handling refuses, store nothing, so the next request asks
          TMDB again; an otherwise valid page with no `results` field reads as no films
        - Test: with Redis unreachable the request answers from TMDB, and the log holds the error's type without the
          text; with only the write failing, the films are answered after one TMDB request
        - Expect tests to FAIL initially

    - [ ] **1.4.b Implement the cache in the service**
        - Key: a fixed prefix and the SHA-256 of 1.3's normalized text. A text under two characters is answered before
          the cache is read
        - Store plain data (a list of dictionaries), never a schema object; validate it against the schema on reading;
          apply `get_blacklisted_ids` again after reading
        - Reads and writes each catch their own error and log its type alone, as `get_blacklisted_ids` does

    - [ ] **1.4.c Run the tests - should now PASS**

- [ ] **1.5 Requests are limited by account, or by address when signed out — D5**

    **Goal:** While Redis answers, an account, or an address when signed out, can make 60 suggestion requests in each
    fixed minute and no more, and no other account or address shares that count.

    - [ ] **1.5.a Write limit tests in `apps/movie/tests/integration/api/test_suggestion_limits.py`**
        - Isolated key prefix and `TESTING=False`, with time frozen, as `test_save_limits.py` has
        - Test: the sixty-first request in a minute answers 429 with `Retry-After` and makes no TMDB request, for a text
          of two or more characters that isn't in the cache once normalized; in the next window it reaches TMDB
        - Test: two accounts at one address count apart, by bearer token and by provider session, and apart from a
          signed-out visitor there
        - Test: two signed-out addresses behind the configured proxy count apart. Ninja reads its own settings
          (`ninja.conf.settings.NUM_PROXIES`), so the test sets that and sends `X-Forwarded-For`
        - Test: one account's requests by bearer token, by provider session, and by an invalid token that falls back
          to that session share one count
        - Test: requests answered from the cache and under two characters count, and so does one refused, which only
          the counter's value shows
        - Test: in one window, an account that has spent its suggestions can still save
        - Test: with Redis unreachable requests are let through
        - Test: an invalid token with no session answers 401, and isn't counted
        - Expect tests to FAIL initially

    - [ ] **1.5.b Implement the optional sign-in and the limit**
        - The route's `auth` becomes a callable in `authentication/auth_ninja.py` that returns the account
          `get_current_user_optional` finds, or `AnonymousUser` when there is none
        - A subclass of the counter's base class counts every request, keyed by account or by `get_ident`'s address
          with different prefixes, neither of them the saves', at 60 requests in 60 seconds
        - The route's entry in the regenerated schema has no `security`, as search's has none: Ninja leaves out a
          callable without a scheme

    - [ ] **1.5.c Run the tests - should now PASS**
        - Regenerate the API types again if the route's entry in the schema changed

- [ ] **1.6 The documents describe the endpoint, the cache and the optional sign-in — D13**

    **Goal:** A reader of these documents finds what the cache database holds and which routes allow optional sign-in.

    - [ ] 1.6.a TECHNICAL-OVERVIEW: both passages on what Redis is for describe what the cache database holds
    - [ ] 1.6.b The service-layer strategy's inventory gains `MovieSuggestionService`
    - [ ] 1.6.c The authentication strategy names this route's optional sign-in as the exception to `auth=None`

### **Phase 2:** The log dialog's picker finds films through the endpoint

_Exit criterion:_ on the browsable stack, with no catalogue fixture, typing in the log dialog's picker lists films
from `GET /movies/suggestions`.

- [ ] **2.1 `useMovieSuggestions` reads a text's films once, after a pause — D6**

    **Goal:** Any field can ask for a text's films and is told, for that text alone, what it has, whether it is
    searching, and why it failed.

    - [ ] **2.1.a Write the hook's tests in `hooks/movie/__tests__/useMovieSuggestions.test.tsx`**
        - MSW at the endpoint, fake timers for the pause, as `useMoviePickerItems.test.tsx` does
        - Test: no request under two characters or within the 300 ms pause, and one request for texts that normalize
          alike
        - Test: the pause runs from the last change to the normalized text: with " ab" typed and a space added 200 ms
          later, there is no request 299 ms after the first edit and one at 300. The old hook restarts its timer at any
          edit, and its test expects that, so neither is copied here
        - Test: films are kept, the pause included, for a text that extends or shortens the last; none for an
          unrelated one; none under two characters
        - Test: a failed read leaves the text with none, whether its first or a refetch of one that already has an
          answer
        - Test: after a failed first read, a related text has the films of the last text the field had an answer for,
          the pause included, until its own arrive
        - Test: with one text read and then another, a failed refetch of the first leaves it with none; a text related
          to it then has its older films, and one related only to the other has none, until their own arrive
        - Test: after a failed read, clearing the field and typing another text within the pause never asks for the
          failed text again, and the new text waits its whole 300 ms (the second test of `useMoviePickerItems.test.tsx`)
        - Test: under the app's own retry defaults, one request for a 5xx and no toast. `TestProviders` sets
          `retry: false`, so this test builds its client from `queryClient`'s default options; with `TestProviders` it
          would pass with the hook's `retry: false` missing
        - Test: the older request is aborted when the new one begins, checked at the network boundary
        - Test: when two fields wait for one text and one moves on, the other still gets its films
        - Test: `isLimited` on 429 alone, with `isError` for any failed read
        - Test: a 401 to a signed-in visitor renews the sign-in, and the repeated request's films are returned. The
          endpoint answers films only to the renewed token, since a signed-out visitor gets the same ones
        - Expect tests to FAIL initially

    - [ ] **2.1.b Build the hook and its query**
        - `movieSuggestionsQuery` in `lib/queries.ts`, keyed by the normalized text, with `retry: false` and
          `shouldReportServerError: () => false`; a service function over `GET /movies/suggestions` through
          `apiClient`, with its renewal of an expired sign-in left on
        - Normalize in the hook as the server does, and use that form for the minimum, the pause, the key, the request
          and the comparison of one text with another
        - TanStack Query's previous data gives the kept films while the next text is read, but not in the pause after a
          failed first read, when a query keyed by the paused text has none. A query keyed by the text as typed has
          them, but aborts the older request at the letter, before the new one begins
        - Maps to `MoviePickerItem[]`, the year as text
        - The new hook stands beside `useMoviePickerItems` until 2.2 moves the picker

    - [ ] **2.1.c Run the hook's tests - should now PASS**

- [ ] **2.2 The picker's films, messages and tests come from the endpoint — D6, D7, D11**

    **Goal:** The log dialog finds films as it did, says so when the limit is reached, and nothing calls
    `GET /movies/search` for suggestions.

    - [ ] **2.2.a Change the tests that pick a film in the log dialog**
        - `MoviePicker`, `EntryForm`, `EntryDialogHost` and `LibraryLogging` tests answer `/movies/suggestions` with
          their assertions kept, but where D1, D6 or D7 changes what they check: a suggestion always has a year and a
          poster, so the cases for a missing poster and an unknown year go
        - Test: eight films at most; "Searching…", the limit's message, "Search failed. …" and "No films match …"
          each in its state, in D7's order
        - Expect tests to FAIL initially

    - [ ] **2.2.b Move `MoviePicker` to the hook**
        - It keeps its combobox, its look and its place in `EntryForm`
        - Remove `useMoviePickerItems` and its test, `moviePickerQuery`, `getMoviePickerPaginationContextId`, and
          `searchMovies` in `movieService.ts`, which only `moviePickerQuery` calls. `fetchSearchMoviesService` stays:
          the results page reads it (`routeConfigResolver.ts`)
        - Search the source for the removed names and for a suggestions call to `/movies/search`: none left

    - [ ] **2.2.c Run the related tests - should now PASS**

- [ ] **2.3 The strategies drop the picker's pagination context — D13**

    **Goal:** The service-layer and pagination strategies describe the readers that exist.

    - [ ] 2.3.a The service-layer strategy: the `paginationContext.ts` line, the interceptor comment, and the
      key-features and `ReadOptions` passages no longer mention a picker context; neither the `ReadOptions` passage nor
      the domain-service example names `searchMovies`; the sentence on which readers keep the global error toast gains
      suggestions, which pass the opt-out
    - [ ] 2.3.b The pagination strategy: its passage on the picker's pagination context goes

- [ ] **2.4 Check the picker against the real endpoint — D1 to D7**

    **Goal:** The endpoint, hook and picker are shown to work together on real TMDB answers, which no fixture-backed
    run does before staging.

    - Run a scripted scenario on the browsable stack, and record what ran and its result. Start the stack with
      `node scripts/worktree.mjs browse`. A one-off Playwright script, not committed and without the catalogue fixture,
      signs in as the development account, opens Log, types part of a title and waits for options from
      `GET /movies/suggestions`
    - It also confirms that nothing called `GET /movies/search`, and that a repeat of the text makes no second
      suggestions request from the browser
    - A failure stops the work under the Quality Gate Failure Protocol; the fix is a revision task, never made here

### **Phase 3:** The bar suggests films as a visitor types

_Mode:_ `slice` — closes on a film found and opened from the bar at desktop and phone width.

_Exit criterion:_ `search-suggestions.spec.ts` passes on the `local` target.

- [ ] **3.1 One part draws a film's row in both lists — D9**

    **Goal:** The picker's rows and the bar's rows show the same poster, title and year, and look the same.

    - [ ] **3.1.a Take the row out of `MoviePicker`**
        - The small poster or its placeholder, the title and the year become one part the picker's items and the bar's
          list both use. The option's name is still title and year
        - The part uses none of the combobox's slots, which can't render outside one: `ItemText` and `ItemIndicator`
          stay in `MoviePicker`
        - A move with no behavior change; `MoviePicker`'s tests pass unedited

    - [ ] **3.1.b Render the part once outside a combobox, and run the picker's tests - should PASS**

- [ ] **3.2 Typing opens a list of films under the field, and it closes as D8 says — D8, D11**

    **Goal:** A visitor who wants the list has it whenever there is a film to show, and one who doesn't is never
    disturbed.

    - [ ] **3.2.a Prepare the tests the new reads and role touch**
        - The unit tests' mock server gains a default answer of no films (`tests/mocks/handlers`)
        - The `SearchField`, `PhoneNavBar` and `WideNavBar` unit tests query the field as a `combobox`
        - `catalogueResponse` answers `GET /movies/suggestions` with eight films for the `local` target. The local
          fixture fails any spec with an unanswered `/api/movies/*` request, and `phone-width.spec.ts` types into the
          bar
        - `sign-in`, `legal-pages` and `phone-width` browser specs query the field as a `combobox`
        - The unit tests' role changes fail until 3.2.c

    - [ ] **3.2.b Write the opening and closing tests in `SearchField.test.tsx`**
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

    - [ ] **3.2.c Build the list's opening and closing in `SearchField`**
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

    - [ ] **3.2.d Run the bar's unit tests and the three browser specs - should now PASS**
        - From `frontend/`, with `E2E_BASE_URL` set to the browsable stack:
          `arc-offload npm run test:e2e -- e2e/sign-in.spec.ts e2e/legal-pages.spec.ts e2e/phone-width.spec.ts`

- [ ] **3.3 Keys, mouse and touch highlight a row, and choose it — D9**

    **Goal:** A visitor can pick a film or the results with keys, mouse or touch, and the field keeps its caret and
    its focus throughout.

    - [ ] **3.3.a Write the tests in `SearchField.test.tsx`**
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

    - [ ] **3.3.b Implement the highlight, keys and choosing**
        - Key the highlight by the film, not its place, so it follows; ignore a `pointermove` whose `pointerType` isn't
          `mouse`
        - The "Back to Results" link reads `from=search` and `query`, so check it returns to `/search?query=…`

    - [ ] **3.3.c Run the tests - should now PASS**

- [ ] **3.4 The phone bar and the sign-in pages use the list — D9**

    **Goal:** On a phone the first Escape closes the list and the second the search, and choosing from a sign-in page
    starts over with an empty field.

    - [ ] **3.4.a Write the tests**
        - Test (`PhoneNavBar.test.tsx`): an Escape the list used leaves the search open; one that belongs to
          composition does too; the next Escape closes the search and returns focus to its button
        - Test (`PhoneNavBar.test.tsx`): choosing a film or searching closes the search and reopening it shows an empty
          field
        - Test (`App.test.tsx`, since `AuthLayout` mounts a bar of its own): from a sign-in, sign-up or
          password-recovery page, opening a film or searching replaces the bar, and the new field is empty and unfocused
        - Expect tests to FAIL initially (the cases for an Escape that is handled)

    - [ ] **3.4.b Implement `PhoneNavBar`'s handling of a handled or composing Escape**

    - [ ] **3.4.c Run the bar's tests - should now PASS**

- [ ] **3.5 Assistive technology and layout get what D10 says — D10**

    **Goal:** A screen reader hears how many films there are, and the list sits under its own field at any window size.

    - [ ] **3.5.a Write the accessibility tests in `SearchField.test.tsx`**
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

    - [ ] **3.5.b Implement roles, announcing, placement and look**
        - Semantic tokens only: the `popover` surface, and the highlighted row in solid `tertiary` with `on-tertiary`
          text. Its own token use follows the component-styling strategy
        - Below the field and as wide as it, over the page and under dialogs. A list taller than the room left scrolls
          inside itself, and an arrow key's row is scrolled into view within it; the page doesn't move. Layout is
          checked in the browser, in 3.6

    - [ ] **3.5.c Run the tests - should now PASS**

- [ ] **3.6 `search-suggestions.spec.ts` shows both journeys and the browser-dependent checks — D8 to D11**

    **Goal:** A desktop and a phone visitor can find, open, return and search in a real browser, with accessible pages,
    and the checks a unit test can't make are made.

    - [ ] **3.6.a Write the spec in `frontend/e2e/search-suggestions.spec.ts`**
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

    - [ ] **3.6.b Run the spec in Chromium - should PASS**
        - `arc-offload npm run test:e2e -- e2e/search-suggestions.spec.ts` against the browsable stack

- [ ] **3.7 The privacy policy says what happens to typed text — D12**

    **Goal:** A reader of the policy learns that text is sent as typed, kept in scrambled form for an hour, and counted
    by account or IP address.

    - [ ] **3.7.a Write the tests in `PrivacyPolicy.test.tsx` for the three statements**
        - Expect tests to FAIL initially

    - [ ] **3.7.b Change `PrivacyPolicy.tsx`**
        - "Abuse limits" and "How long we keep things" gain the counts and the hour, and the TMDB item says the text is
          sent as it is typed into a film search
        - The server-log passage and the sentence on when counts end stay
        - The effective date becomes the merge's, set in the pull request's last commit
        - Check `HomeBand`'s signed-out disclosure against the changed policy, and change it only if it disagrees

    - [ ] **3.7.c Run the related tests and `legal-pages.spec.ts` - should PASS**

- [ ] **3.8 ADR-053 records the decisions, and the other documents follow — D13**

    **Goal:** A later reader can find why the endpoint, cache, counter and list are as they are, and the counts and
    lists of browser specs this updates are right.

    - [ ] **3.8.a Write ADR-053, "Suggest films from one cached, limited endpoint", reading `Proposed`**
        - It takes the number 053, reserved for this work, and records D1 to D10: the endpoint and service, the cache,
          the counter and limit, the two fields. It extends ADR-043's counter and ADR-044's search field and replaces
          neither
        - It supersedes ADR-026's "Redis keeps small caches only" bullet, and says why this cache is different: eight
          films for one text, about a kilobyte, for an hour; what a full Redis would drop can be made again, or is a
          limit's count, which starts again as ADR-043 accepts for saves, or the films a catalog list has shown
        - Its body stands without planning history

    - [ ] **3.8.b ADR-026's Status gains "Superseded in part by ADR-053 (Redis keeping small caches only)"**
        - After its two existing clauses

    - [ ] **3.8.c Update the remaining documents**
        - The component-styling strategy's rule for the highlighted item names the bar's list
        - QUICK-REFERENCE, TECHNICAL-OVERVIEW and the testing and quality-gates strategies: the lists of browser specs
          gain `search-suggestions.spec.ts`, and the counts that say twelve say fourteen. The testing strategy's file
          tree also gains the three specs it lacks (`tracking-journey`, `rating-selection` and `card-layout`), and
          TECHNICAL-OVERVIEW's coverage list gains `axe-motion`

- [ ] **3.9 Check the bar's journeys on the local target — D8 to D11**

    **Goal:** The segment's exit criterion is shown to hold on the finished list, with what ran recorded.

    - Run `search-suggestions.spec.ts` on the `local` target, with the three specs the bar's role touches, and record
      the result
    - A failure stops the work under the Quality Gate Failure Protocol; the fix is a revision task, never made here

### **Phase 4:** Verification

- [ ] **4.1 Verify the work** (load `archive-completed.md` § 1; criteria 1 to 14 are marked here, and 15 to 17 are
  proven after the merge, under § 9)

    - ADR-053 is set `Accepted` with its date, as § 1 says
    - If the site has visitors when this merges, the Development Rules on telling people first apply before the merge
    - The pull request's last commit sets the policy's effective date to the merge's. If the merge slips a day, it is
      set again
    - `search-suggestions.spec.ts` runs once in Firefox and once in WebKit (criterion 14), in Playwright's container
      image (Implementation Notes, Browsers), and once more in each on the head that will merge, before the merge is
      asked for, if any commit since changed anything but Markdown. The runs are recorded in the pull request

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
  container (`--network pasta:-T,{SITE_PORT}`). The mapping was seen to work from a plain container; neither this stack
  nor Playwright has been tried in it. `--browser=firefox` and `--browser=webkit` override `browserName` in
  `playwright.config.ts`, and the `local` target needs no TMDB. WebKit here is Playwright's Linux build, not Safari,
  and its Firefox is patched. Remove the image after the last run

## Success Criteria

**Implemented** criteria are checked locally, and 1 to 12 in CI too, but for 9's two removals, which a search of the
source checks. 13 is checked by reading the documents and comparing a fresh schema export with the committed one; 14 is
run by hand. **Proven after merge** needs the change running on staging, so it is checked once the change has merged,
with its evidence recorded before the work is archived.

### Implemented

- [ ] 1. **Both journeys.** `search-suggestions.spec.ts` passes on the `local` target. Signed out, at desktop width by
  keyboard and at 360×800 by touch, a visitor types part of a title, opens a film from the list, returns to the
  results for that text, and searches by Enter with nothing highlighted or by the last row. The open list, the film's
  page and the results pass their axe scans. At desktop width, D11's caret, focus and scrolling checks pass. (D8 to
  D11)
- [ ] 2. **One page, no session.** A backend test shows a signed-out request answering 200 with at most eight films in
  TMDB's order, one TMDB request made even when the filters leave fewer than eight, no session row created and no
  session cookie set. A second request for the same text in other letter case and spacing makes no TMDB request. (D1
  to D3, D5)
- [ ] 3. **What is suggested.** Tests show a recording, a blacklisted film, a film with no poster or no release date,
  and a repeat each left out; a film with no votes kept; and search's own results unchanged. (D1, D2)
- [ ] 4. **Short and failed texts.** Under two characters once normalized answers an empty list with no TMDB request.
  Each failure the TMDB client reports answers its status (400, 502, 503, 504), and neither it nor an answer search's
  handling refuses stores anything, so the next request asks TMDB again. (D1, D3)
- [ ] 5. **The cache.** Tests show: an empty list is kept; a value that doesn't fit the schema is read as missing and
  replaced; a film blacklisted after its list was kept is left out; an entry's expiry is an hour; no key holds the
  typed text; with Redis unreachable the request answers from TMDB and the log holds the error's type without the
  text; and with only the write failing, the films are answered after one TMDB request. (D3)
- [ ] 6. **The limit.** The sixty-first request in a minute answers 429 with `Retry-After` and makes no TMDB request.
  Two accounts at one address, by bearer token and by provider session, count apart, and apart from a signed-out
  visitor there; two signed-out addresses behind the configured proxy count apart. Cached and short requests count.
  With Redis unreachable requests are let through. An invalid token with no session answers 401. (D5)
- [ ] 7. **The counter.** The existing save-limit tests pass unchanged. A test shows a key that expires between
  `incr`'s two commands is left with an expiry. (D4)
- [ ] 8. **The hook.** Tests show: no request under two characters or within the pause; one request for texts that
  normalize alike; films kept for a text that extends or shortens the last, and none for an unrelated one, the pause
  included; none after a failed read, whether a text's first or a refetch of one that already has an answer; under the
  app's own retry defaults, one request for a 5xx, with no toast; the older request aborted when the new one begins;
  when both fields wait for one text and one moves on, the other still gets its films; and `isLimited` on 429 alone.
  (D6)
- [ ] 9. **The picker.** Tests show eight films from the endpoint, each message in its state, and the limit's message.
  No code calls `GET /movies/search` for suggestions, and `getMoviePickerPaginationContextId` is gone. (D6, D7)
- [ ] 10. **Opening and closing.** Tests show each way D8 says the list opens, closes, stays open or stays closed,
  with films arriving before and after. (D8)
- [ ] 11. **Keys, highlight and choosing.** Tests show each rule of D9, among them a caret mid-text unmoved when the
  list opens, the highlight following its film, and Enter during composition left alone. On the phone bar the first
  Escape closes the list and the second the search. (D9)
- [ ] 12. **What assistive technology gets.** Tests show the roles, names and states of D10, and the announcement on
  opening and on new films. (D10)
- [ ] 13. **The documents and policy.** The policy makes D12's three statements. ADR-053 reads `Accepted` with its
  date, ADR-026's Status names the supersession, and the documents D13 lists say what it says. The schema has no drift
  from the API. (D12, D13)
- [ ] 14. **Outside Chromium.** `search-suggestions.spec.ts` passes once on the `local` target in Firefox and once in
  WebKit, on the branch as it will merge, with the runs recorded. (D8 to D10)

### Proven after merge

- [ ] 15. **On staging.** The smoke run that follows the merge's deploy passes with `search-suggestions.spec.ts` in
  it, which reads live TMDB data there. (D1 to D11)
- [ ] 16. **On a phone.** On staging, the Owner opens a film and searches from the list on a real phone: typing,
  tapping a row, dismissing the keyboard with the list open, and closing the search. (D8 to D10)
- [ ] 17. **The policy's date.** The published policy's effective date is the day of the merge. (D12)
