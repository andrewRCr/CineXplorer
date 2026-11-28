# PRD: Search Suggestions

**Type:** Technical
**Form:** detailed · RFC
**Class:** Heavy
**Status:** Ready for Implementation
**Created:** 2026-11-25

---

## 1. Introduction / Context

Two fields search films by title. The bar's search field (`SearchField`), on every page, suggests nothing: reaching a
known film takes a results page and a second choice. The log dialog's film picker (`MoviePicker`) does suggest films,
by calling `GET /movies/search` after each pause in typing (`useMoviePickerItems`). That endpoint suits a results page,
not typing:

- One call can read six TMDB pages: `apply_buffer_if_needed` reads up to five more to fill a page its filters left
  short.
- It creates a session for a signed-out visitor (`_create_dedup_tracker`) and records the films it returned, so the
  picker carries a pagination context of its own (`getMoviePickerPaginationContextId`) to keep from disturbing the
  catalog's.
- It has no cache and no limit.

Putting it behind the bar would give every visitor all three costs on every pause.

This work adds one small endpoint that answers a half-typed title with up to eight films. It reads at most one TMDB
page, keeps each text's films in Redis for an hour, and is limited by account or address. It feeds both fields: the
picker moves to it, and the bar's field gains a list of suggestions, for visitors signed in or out, at every width.

The design was settled in `draft-search-suggestions.md`; every binding decision is stated here.

## 2. Goals

1. **A visitor reaches a known film from the bar without a results page,** signed in or out, on desktop or a phone, by
   keyboard, pointer or touch.
2. **Searching stays as it is.** Enter with nothing chosen opens the results page, and the list never moves the focus
   or the caret, so a visitor who ignores it isn't disturbed.
3. **A pause in typing costs little:** one TMDB page at most, none while the text's films are kept, and no session.
4. **What one visitor can ask of TMDB by typing is bounded,** and a Redis error in the suggestions endpoint never takes
   suggestions down.
5. **Both fields use one endpoint and one hook,** so a further film picker can use either without the other's parts.
6. **The privacy policy says what happens** to the text typed.

## 3. Non-Goals

- **A limit or cache for `GET /movies/search`, people or keywords.** The shared counter (D4) will serve a limit on
  search, which is a change of its own.
- **Suggesting people, genres, recent searches or popular films,** or anything before two characters.
- **Reranking TMDB's order, correcting spelling, or matching a year in the text.**
- **The visitor's own record of a film** (`user_movie_data`) in the answer. Nothing in this work shows it; a field that
  does can add it after the cache, for that account. No mark shows in the bar's rows, and nothing is saved from them.
- **Any other film picker.** This work changes the bar's field and the log dialog's picker alone. Another picker's rows,
  actions and account data are its own, and none has to wait for this.
- **Opening a row in a new tab.** Rows are options, not links.
- **The results page,** what search filters, or the picker's list, caret and look.
- **A cap on how many server threads TMDB can hold.** Other TMDB reads wait 30 seconds, so a stall already reaches the
  threads through browsing (D2).

## 4. Proposed Design

### D1. The endpoint

`GET /movies/suggestions?query=` is a route on `movies_router`, declared before `/{tmdb_id}`, and public.

- It answers a list of `MovieSuggestionSchema`, at most eight: `tmdb_id` (integer), `title` (text), `year` (integer)
  and `poster_path` (text). None is null: the filters (D2) already drop a film with no poster
  (`CompletenessPolicy.has_valid_poster`) or no release date (`filter_movies_by_year`).
- `query` is required; without it the route answers 422. A text under two characters once normalized (D3) answers an
  empty list without reading the cache or TMDB.
- It starts no session, reads no pagination context and records nothing about the films it returned.
- A request TMDB fails answers as search's does (`raise_upstream_error`): 400 when TMDB rejects the text, 503 when TMDB
  rate-limits the server's key, 504 when TMDB answers 504 or connecting or waiting for the answer to begin times out,
  otherwise 502, including an answer that stalls part-way. An answer TMDB malforms is handled as search handles it, with
  nothing added here. The limit (D5) answers 429.
- The parameter is named `query`, which `SENSITIVE_PARAMS` keeps out of the request log and
  `TMDBApiClient.get_sanitized_params` out of the TMDB client's log.

### D2. The service

`MovieSuggestionService` extends `BaseTMDBService`, beside `PeopleService` and `KeywordService`, with a factory,
`get_movie_suggestion_service`, that gives it `TMDBApiClient(timeout=3)` in place of the client's usual 30 seconds. The
route holds one instance, as the others do.

For a text not in the cache it:

1. reads page 1 of TMDB's search with search's own parameters (`include_adult=False`, `language="en-US"`, no region);
2. validates the answer with search's validator (`validate_tmdb_paginated_response`);
3. drops recordings with search's filter, then applies `apply_data_quality_filters` with `min_vote_count=None`, since
   search applies no minimum and the function has one by default;
4. keeps the first of any film repeated on the page, as search does;
5. takes the first eight, in TMDB's order.

It reads no second page, whatever the filters leave. It passes no typed text as log context.

**Shared with search, not copied.** Search's filter for recordings is a method of `MovieService`
(`_filter_non_visual_content`) and its step for repeats is private to the pagination module (`_deduplicate_movies`).
Both become functions the two services import, unchanged in what they do.

**The wait.** Three seconds applies to each connection attempt and each read (`BaseApiClient.get`), so one call can take
longer in all. A request the browser abandons keeps its server thread until TMDB answers. Production runs eight
(`gunicorn.conf.py`: two workers, four threads each), so within the limit (D5) three visitors typing steadily while
TMDB stalls can hold all eight for seconds at a time. That is accepted.

### D3. The cache

- **The text** is trimmed, each run of spaces inside it becomes one space, and its letters are lowercased. That
  normalized text is what TMDB is sent, so texts that differ only in case and spacing share one answer.
- **The key** is a fixed prefix and the SHA-256 of the normalized text. Nothing records who typed it.
- **The value** is the list the service made (D2, step 5) as plain data: a list of dictionaries of integers and text,
  never a schema object. Django's Redis backend pickles what it stores (`RedisSerializer`), and a pickled schema would
  tie the value to the class that wrote it. An empty list is kept too. It lasts an hour from when it was written.
- **Reading back.** A value is validated against `MovieSuggestionSchema`. One that doesn't fit, such as after a deploy
  that changes the schema, counts as missing and is replaced.
- **The blacklist is applied again after reading** (`get_blacklisted_ids`), so the server leaves out a newly
  blacklisted film once its cached blacklist is current, as search does. The answer can then hold fewer than eight
  until the hour ends, and a film taken off the blacklist can take as long to appear. A list already in a browser stays
  until it is read again, also as in search.
- **A request TMDB fails, or an answer search's handling refuses, stores nothing.** An otherwise valid page without its
  `results` field reads as no films, as in search. Two requests for one missing text can both read TMDB.
- **A Redis error** logs its type alone, as `get_blacklisted_ids` does. A read that fails counts as a miss; a write that
  fails returns the films already obtained, without asking TMDB again.

### D4. One fixed-window counter

`SaveThrottle`'s counter moves to a base class in `apps/core/throttles.py`. A subclass says whom a request counts
against, or that it isn't counted, and names its keys.

- **`SaveThrottle` keeps its keys, its limits and whom it counts:** the signed-in user, and no one otherwise.
- **The base keeps today's behavior:** atomic increments, one retry when a key vanishes between creation and increment,
  a wait that ends with the window, no counting under tests unless a request asks for it, and letting a request through
  when Redis fails, with only the error's type logged.
- **A count that starts at one sets its key's expiry again.** Django's `RedisCacheClient.incr` checks that a key exists
  and then increments it, two commands; a key that expires between them is made again with no expiry, and the policy
  says counts end. This covers saves too. If Redis or the worker fails, or Redis stops answering, before the expiry is
  set, the key stays until it is evicted or Redis restarts. Nothing reads it after its window, since later windows use
  other keys, and that is accepted.

### D5. The limit

**60 requests in a fixed minute, for each account, or each address when signed out.** Every request that reaches the
limit counts: one answered from the cache, one under two characters, and one refused. A 401 (below) doesn't, since
Ninja answers it before checking limits. The window is fixed, so up to twice as many can pass across its boundary, as
with saves.

- **Optional sign-in as the route's `auth`.** Ninja resolves the account before it checks limits
  (`Operation._run_checks`), but a route with `auth=None` has none to count by. This route's `auth` is a callable that
  returns the account `get_current_user_optional` finds, otherwise Django's `AnonymousUser`. It must return something
  truthy for a visitor with no account, since Ninja answers 401 for anything else. The account is resolved once, by
  that function's rules: an invalid token falls back to a provider session, and without one answers 401, which the
  browser renews (D6).
- **The address** is Ninja's (`BaseThrottle.get_ident`), which trusts one proxy on staging and in production
  (`NINJA_NUM_PROXIES`). Account and address keys have different prefixes, so they never share a count.
- **Past it** the answer is 429 with `Retry-After`, and TMDB isn't asked.
- **When Redis errors** requests are let through, as saves are.

### D6. The suggestions hook

`useMoviePickerItems` becomes `useMovieSuggestions(text)`, and `moviePickerQuery` becomes `movieSuggestionsQuery`, whose
key holds the normalized text. The hook normalizes what was typed as D3 does, and uses that form throughout: for the
two-character minimum, the pause, the key, the request and the comparison below.

- **When it asks:** from two characters, 300 ms after the last change to the normalized text. As now, the older request
  is cancelled when the new one begins, unless the other field still needs it. A text read in the last five minutes is
  answered from the browser (`queryClient`'s `staleTime`).
- **What it returns:** `items` (`MoviePickerItem[]`, the year as text), `isSearching`, `isError` for any failed read,
  and `isLimited` when the failure was 429. The flags describe the latest completed read of the text the field
  follows (below), whichever field made it, once that is the text typed; during a pause on another text they are off.
  While a read of the followed text is pending, the field is searching, which the picker shows first; the flags may
  then be off, and describe the text again once that read completes. A read waiting for the network, as when the
  browser is offline, counts as searching.
- **Kept films.** Until the current text's own films arrive, the pause included, `items` holds the films of the last
  text the field had an answer for, but only if one of the two texts begins with the other. Otherwise it is empty. Today
  they are kept whatever the text, so films of an unrelated earlier search come back. A field follows the text it last
  asked for until its next pause ends, so a newer answer for that text, from any field's read, becomes its kept
  answer. An answer for another text, the one just typed included, shows when the field's own pause ends.
- **A text whose read failed has none,** even if an older answer for it is held, until a read of it succeeds. The
  failure is the text's latest completed read, which every field shares, a reopened picker included, for as long as
  the browser keeps that read (30 minutes after its last use). After that the text is read afresh, and films a field
  kept for it can show until that read answers. Under two characters there are none.
- **No retry.** The next letter asks again; `queryClient`'s two retries would count against the limit.
- **No "Server error" toast.** Reads pass `shouldReportServerError`, as Home's do, so the picker shows its own message
  alone and the bar shows nothing.
- **An expired sign-in is renewed as for any read.** If renewal fails for a password sign-in that is still current, and
  the read wasn't cancelled, the API client signs the visitor out as it does now (`refreshRequestToken`), from typing as
  from Enter. A Redis error doesn't stop the renewal: the limit on `/auth/refresh` (`RefreshThrottle`) lets a refresh
  through, uncounted, while Redis is unavailable.
- `getMoviePickerPaginationContextId` is removed.

### D7. The picker

`MoviePicker` takes its films from the hook: eight in place of ten. It keeps its combobox, its look and its place in
`EntryForm`, and calls the hook itself.

Its messages stay, with one more. In order: "Searching…"; past the limit, "Too many searches. Wait a moment, then keep
typing."; "Search failed. Keep typing to try again."; and "No films match …" when there are none.

### D8. The bar's list: when it is open

`SearchField` keeps its search form and gains a list of its own, at every width. It uses no combobox component.

**The list is open when the visitor wants it and the hook has at least one film,** kept ones included.

- **Wanting it:** typing in the field, or pressing the down or up arrow in it while there are films. Focusing or
  clicking the field doesn't.
- **No longer wanting it:**
    - opening a film, or searching, by any means;
    - Escape;
    - leaving the field before the list opens, by any means;
    - once the list is open, focus moving to another element, or a press outside the search form.

  Films that arrive afterwards don't open it.
- **Losing its last film** closes the list without changing what the visitor wants, so a later text's films open it
  again.
- **Dismissing a phone's keyboard,** or switching windows, with the list open leaves it open: focus leaves the field
  without moving to another element.

With the list closed the bar looks as it does now: while the first films load, when there are none, and after a failure
or the limit.

### D9. The bar's list: rows, keys and choosing

**Rows.** Each film's small poster, title and year, drawn by the part the picker's rows use, in the hook's order; then
"Search for "{text}"", with the trimmed text, last.

**Focus and caret.** Focus stays in the field. The list opening, closing and films arriving move neither the focus nor
the caret. Home, End and the other text keys work as in any field; only the down and up arrows (while there are films),
Enter and Escape are taken, as below. While text is being composed, every key is left to the input method.

**Highlight.**

- Nothing is highlighted until an arrow key or the mouse picks a row. With the list closed, the down arrow opens it
  with the first row highlighted and the up arrow with the last; with it open and nothing highlighted, they pick the
  same rows. They go round through every row.
- A mouse picks the row it moves over. A list that opens or changes under a resting pointer adds no highlight, and touch
  never highlights.
- A highlight belongs to its film, not its place: if the film moves, the highlight follows, whether a key or the mouse
  made it.
- Typing, the pointer leaving the list, and the film leaving the list each clear it.

**Choosing.**

- **Enter** opens the highlighted row. With nothing highlighted it opens the results page, as now.
- **A click or tap** opens its row. A press on a row keeps the focus in the field.
- **A film** clears the field and opens `/movie/{tmdb_id}?from=search&query={text}`, with the trimmed, encoded text, so
  the page's "Back to Results" (`BackToCollectionLink`) returns to the results for that text. Without those parameters
  it would go to In theaters. On a wide bar the focus stays in the field.
- **The last row** searches, as submitting the form does. A wide bar keeps the text; a phone's search reopens empty.
  Both are as now.
- Either closes the phone's search, as submitting does now (`onSubmit`).
- **From a sign-in, sign-up or password-recovery page,** which has a bar of its own, opening a film or searching
  replaces the bar: the field starts empty and unfocused, as now.

**Escape** closes an open list and is marked handled (`preventDefault`). With the list closed it only ends the wanting
(D8), and isn't marked handled.

**The phone bar.** `PhoneNavBar` closes the phone's search on any Escape today. It ignores one that is already handled,
or that belongs to composition. So the first Escape closes the list and the next closes the search.

### D10. The bar's list: accessibility and layout

- **Roles.** The field is a `combobox` named "Search films" that keeps its `id` and label, with
  `aria-autocomplete="list"`, its expanded state, and the browser's own suggestions off. While open it controls a
  `listbox` named "Suggestions", and its active descendant is the highlighted row. Each row is an `option`, selected
  when highlighted; a film's is named by its title and year.
- **Announcing.** The number of films ("8 films", "1 film") is announced (`announce`) when the list opens, and again
  when another text's films replace those shown. Kept films aren't announced again.
- **Placement.** The list is inside the search form, below the field and as wide as it, over the page and under
  dialogs. `NavBar` keeps both bars mounted and hides one with CSS, so a list inside its own form is hidden with its
  bar. When the window hasn't room for every row, the list scrolls inside itself, and a row highlighted by an arrow key
  is scrolled into view within it. The page doesn't move.
- **Look.** Semantic tokens only: the `popover` surface, and the highlighted row in solid `tertiary` with `on-tertiary`
  text, as the menu, select and combobox recipes have.

### D11. Tests that the new role and reads touch

- **The role.** The field's role changes from `textbox` to `combobox`, with the same name, in the `SearchField`,
  `PhoneNavBar` and `WideNavBar` unit tests and in the `sign-in`, `legal-pages` and `phone-width` browser specs.
- **Tests that pick a film in the log dialog** answer the new endpoint in place of `/movies/search`, with their
  assertions kept but where D1, D6 or D7 changes what they check (a suggestion always has a year and a poster): the
  `MoviePicker`, `EntryForm`, `EntryDialogHost` and `LibraryLogging` tests, and the hook's own.
- **The unit tests' mock server** refuses requests it has no answer for, and any test that mounts the bar and types can
  now make one. It gains a default answer of no films.
- **The browser tests' catalogue** (`catalogueResponse`) answers the endpoint with eight films for the `local` target,
  so local and CI runs never reach TMDB. `staging` reads live data, as most of its catalogue journeys do.
- **A new spec,** `search-suggestions.spec.ts`, has a desktop and a phone journey, signed out, on both targets. Each
  types part of a title, opens a film from the list, returns with "Back to Results", and searches, scanning with axe the
  open list, the film's page and the results. The desktop journey uses the keyboard and the phone journey touch. It
  reads titles from the answer the page received and asserts nothing about particular films. At desktop width it also
  checks what browsers may do differently:
    - a list that opens leaves a caret in the middle of the text where it was;
    - Tab before the answer arrives, the answer held, leaves the focus where it went, and no list opens;
    - in a short window, the up arrow brings the last row into view and the page doesn't move.

### D12. The privacy policy

`PrivacyPolicy` changes in the same pull request, with the merge date as its effective date:

- **The Movie Database:** our server sends the text as it is typed into a film search, not only when it is searched for.
- **How long we keep things:** the films found for a text, for an hour, under a scrambled form of the text, with nothing
  about who typed it.
- **Abuse limits:** suggestions are counted by account, or by IP address when signed out.

The passage on server logs stands, since `query` is already removed from the logged address. So does the sentence on
when counts end. Home's signed-out disclosure (`HomeBand`) is checked against the changed policy.

### D13. Documents

- **ADR-053** (new), "Suggest films from one cached, limited endpoint", written `Proposed` with the work and set to
  `Accepted (YYYY-MM-DD)` before it merges. It records the endpoint and service (D1, D2), the cache (D3), the counter
  and limit (D4, D5), and the two fields (D6 to D10). It extends ADR-043's counter and ADR-044's search field and
  replaces none of either.
- **ADR-026** decided that Redis keeps "small caches only: the genre list and the landing page's trending list", and
  turned down a Redis cache of every TMDB read because a large one would evict limit counts and resend tokens. ADR-053
  supersedes that bullet and says why this cache is different: an entry is eight films for one text, about a kilobyte,
  and lasts an hour; and what a full Redis would drop can be made again, or is a limit's count, which starts again as
  ADR-043 accepts for saves, or the films a catalog list has shown, which can then show twice (§ 6, Performance).
  ADR-026's Status gains "Superseded in part by ADR-053 (Redis keeping small caches only)" after its two existing
  clauses.
- **TECHNICAL-OVERVIEW:** both passages on what Redis is for (its overview's list, and the cache database under
  Infrastructure), which name rate limiting alone today, describe what the cache database holds.
- **The service-layer strategy:** the service inventory gains `MovieSuggestionService`; the sentence on which readers
  keep the global error toast names suggestions; and the passages on the picker's pagination context go.
- **The pagination strategy:** its passage on the picker's pagination context goes.
- **The authentication strategy:** where public operations opt out with `auth=None`, this route's optional sign-in is
  the exception.
- **The component-styling strategy:** its rule for the highlighted item names the bar's list.
- **The lists of browser specs** in QUICK-REFERENCE, TECHNICAL-OVERVIEW, and the testing and quality-gates strategies
  gain the new spec.
- **`MovieListResponseSchema`'s description,** which says it is used for all endpoints returning multiple movies, says
  paginated film collections.
- `frontend/openapi.json` and `frontend/src/types/api.ts` are regenerated.

## 5. Design Decisions

- **D1: a small endpoint over one TMDB search page,** over `GET /movies/search` with the costs § 1 gives, and over an
  index of titles of our own, which would be instant but copy TMDB's catalog and need keeping current. **The visitor's
  record is left out,** over returning it with nothing to show it. **TMDB's own order is kept,** which also matches the
  results page. TMDB ranks whole-word matches first, so "god" leads with City of God. Over every prefix of two letters
  or more of 40 well-known titles (282 prefixes), the film was on TMDB's first page for 196 and among its first eight
  for 189. Sorting the page by popularity gives 194, and by votes 196, but the sample's fame favors both, and either
  loses films whose title is exactly what was typed: of 220 on the pages fetched, 165 are in the first eight in TMDB's
  order, 111 by votes and 96 by popularity. Every one of the 40 appeared within eight characters, and most within four.
  _ADR:_ ADR-053.
- **D2: its own service with a client that waits 3 seconds,** over a method on `MovieService`, whose client waits 30. 37
  timed searches took 76 ms at the median and 334 ms at most. A cap on suggestions' threads alone wouldn't end a stall.
  **Search's filters are shared,** so suggestions and results agree on what is a film. _ADR:_ ADR-053; the 3 seconds
  and where the shared functions live are `none`, tactical choices.
- **D3: an hour in Redis for each text,** over no cache, with which one popular text costs TMDB a read every time it is
  typed. **The blacklist applied again after reading,** over keeping a newly blacklisted film for the hour. **Plain
  data,** over a pickled schema. _ADR:_ ADR-053, superseding ADR-026 in part (Redis keeping small caches only).
- **D4 and D5: by account, else by address,** over the address alone, which makes signed-in people behind one address
  share a limit. **The saves' counter, made shared,** over Ninja's `UserRateThrottle`, which reads `request.user`, set
  only by a provider session, so it would count password sign-ins by address; and which lets a Redis fault escape,
  outside Ninja's error handling, as a server error. **Optional sign-in as the route's `auth`,** over resolving the
  account inside the counter, which would repeat that function's rules where an error can't be answered. _ADR:_
  ADR-053, extending ADR-043's counter.
- **D6: one hook for both fields.** **Kept films only for related texts,** over clearing the list at each pause, which
  makes it blink, and over keeping them always. **Those of the last text the field had an answer for,** as TanStack
  Query keeps them, over none after a failed read until the next films arrive, which would be a rule of our own.
  **Renewal as for any read,** over skipping it, which would leave a signed-in visitor without suggestions once the
  five-minute token expires. _ADR:_ ADR-053; names are `none`.
- **D7: the picker keeps its combobox and calls the hook itself,** over one component for every picker: a picker whose
  rows hold more than one action can't be a combobox, and can still use the hook. _ADR:_ ADR-053; the message's wording
  is `none`.
- **D8 to D10: a list of our own,** over the installed combobox (Zag 1.47 through Chakra 3.38). It focuses its field and
  moves the caret to the end each time it opens (`setInitialFocus`), with no setting to stop it; here the list opens
  after a pause, so a visitor editing the middle of a title would find the caret moved, and one who had left the field
  would be pulled back. It also takes Home and End while open, and ignores typing after the input's own `autoFocus`. A
  prototype of our own (about 135 lines for the field and its list) passed every case it ran (§ 6, Testing). **A row is
  an option,** as the picker's rows are, over a link, which could open in a new tab. **The film page opens with the
  search's address,** over a plain one, whose "Back to Results" leads to In theaters. _ADR:_ ADR-053, extending
  ADR-044's search field; sizes, spacing, scrolling, and the announcement's wording and timing are `none`, tactical
  choices.
- **D11:** _ADR:_ `none`; it meets none of the criteria for one. Specs have joined since ADR-050's list without one.
- **D12:** _ADR:_ covered by ADR-052.
- **D13:** _ADR:_ `none`; documents follow the change.
- **The boundary: one unit.** The endpoint, its two fields and its policy text have no use apart, and the forecast
  (§ 6, Size) is far below what one review can hold. _ADR:_ `none`; it records no design.

**ADRs this work delivers:** ADR-053 (new), and the partial-supersession notice on ADR-026's Status.

## 6. Cross-cutting Considerations

### Security and privacy

- The answer holds only catalog data, the same for every visitor, so a cached list can't carry one visitor's data to
  another.
- A suggestions request sends the text to TMDB and keeps its hash as a cache key; production's logs leave the text out,
  as they do search's. Opening a film puts the text in that page's address, as a search does. Starting a Google or
  GitHub sign-in from there saves the address in the session, which the policy already says.
- The site hasn't launched. If it has visitors when this merges, the rule on telling them first applies (Development
  Rules, Keep the Privacy Policy and Terms Current).

### Performance

- **Redis has room, within a limit that is accepted.** Production's Redis holds 48 MB, evicting the least recently used.
  A pickled list of eight takes about 600 bytes with 10-character titles, 840 with 40 and 1,080 with 70, so the
  estimates here take 1.1 KB an entry with its key and Redis's own overhead. An ordinary visitor, at perhaps 50 texts an
  hour, adds about 55 KB; one at the limit for the whole hour, about 4 MB. Filling it takes roughly 900 of the first or
  a dozen of the second. It then drops entries that can include the limits' counts, sign-in's included, which start
  again with their earlier attempts forgotten; verification-resend tokens (10 minutes; signing in again issues another);
  the blacklist's copy; and the record of films a catalog list has shown, so one can show twice. Sign-in sessions are in
  the database.
- **A Redis that hangs slows a suggestion.** The cache client waits a second for each call, then the call fails as any
  Redis error does (D3, D5). A text not in the cache makes five calls: one for the limit, one to read its films, two for
  the blacklist and one to keep them. So it waits about five seconds besides TMDB, as search does, and a text under two
  characters waits one. That is accepted here; the timeout is a setting for the whole site.
- **Typing adds request-log lines,** several for each search. Each service keeps its latest 30 MB, so older entries go
  sooner.
- **Partial titles work.** TMDB matches half-typed words ("incep", "spirited aw", "lord of the r"). Two letters rarely
  find the film meant (3 of 40 titles), but do find the short titles, such as Up.

### Testing

- Backend tests use the real test database and Redis through the API, replacing TMDB at its client and time where a
  window matters. The counter's tests for saves keep passing as they are.
- Frontend tests mock the network with MSW and query by role and name.
- **The list was tried** as a prototype in headless Chromium, at desktop width and at 360px with touch, beside the
  installed combobox. With our own: Enter with nothing highlighted submits, also with the pointer resting where the list
  opens, and after an arrow and then more typing. Tab or a click away before films arrive leaves the list closed and the
  focus where it went. Enter and Escape before them were tried only where they close the phone's search, so D8's tests
  cover a field that stays. A caret in the middle of the text stays there when the list opens, and Home moves it. A
  click or a tap opens its row, and the first Escape closes the list. The combobox failed on the caret, on Home, and on
  focus after a Tab or click away. Not tried: Firefox, Safari, real phones and a screen reader.
- **Outside Chromium.** Browsers differ on where focus goes after a press, and CI runs Chromium alone (ADR-039). So the
  new spec runs once in Firefox and once in WebKit before the merge, by hand, and the list is tried on a real phone on
  staging after it. Neither joins CI. A screen reader stays untried.

### Migration and rollout

One deploy, with no database migration and no new setting. A tab opened before it keeps calling `GET /movies/search`
from its picker, which still answers. Rolling back leaves cached lists, which expire within an hour. A tab still running
the new code then asks for a route that is gone: for any text it doesn't already hold it is answered 422, so its bar
suggests nothing and its picker finds no film until the tab is reloaded. That is accepted.

### Size

About 1,800 changed lines and 1.5 to 1.75 days; from the parts, not measured.

| Part | Changed lines |
| --- | --- |
| Endpoint, service and cache, with tests | 500 |
| Shared counter and the limit, with tests | 200 |
| Hook, picker and generated types, with tests | 250 |
| The bar's list, with unit and browser tests | 650 |
| Policy, ADR and other documents | 200 |

### User-facing impact

The bar suggests films as a visitor types. The picker offers eight films in place of ten, no longer shows films of an
unrelated earlier search, and says when the limit is reached.

## 7. Success Criteria

**Implemented** criteria are checked locally, and 1 to 12 in CI too, but for 9's two removals, which a search of the
source checks. 13 is checked by reading the documents and comparing a fresh schema export with the committed one; 14 is
run by hand. **Proven after merge** needs the change running on staging, so it is checked once the change has merged,
with its evidence recorded before the work is archived.

### Implemented

1. **Both journeys.** `search-suggestions.spec.ts` passes on the `local` target. Signed out, at desktop width by
   keyboard and at 360×800 by touch, a visitor types part of a title, opens a film from the list, returns to the results
   for that text, and searches by Enter with nothing highlighted or by the last row. The open list, the film's page and
   the results pass their axe scans. At desktop width, D11's caret, focus and scrolling checks pass. (D8 to D11)
2. **One page, no session.** A backend test shows a signed-out request answering 200 with at most eight films in TMDB's
   order, one TMDB request made even when the filters leave fewer than eight, no session row created and no session
   cookie set. A second request for the same text in other letter case and spacing makes no TMDB request. (D1 to D3,
   D5)
3. **What is suggested.** Tests show a recording, a blacklisted film, a film with no poster or no release date, and a
   repeat each left out; a film with no votes kept; and search's own results unchanged. (D1, D2)
4. **Short and failed texts.** Under two characters once normalized answers an empty list with no TMDB request. Each
   failure the TMDB client reports answers its status (400, 502, 503, 504), and neither it nor an answer search's
   handling refuses stores anything, so the next request asks TMDB again. (D1, D3)
5. **The cache.** Tests show: an empty list is kept; a value that doesn't fit the schema is read as missing and
   replaced; a film blacklisted after its list was kept is left out; an entry's expiry is an hour; no key holds the
   typed text; with Redis unreachable the request answers from TMDB and the log holds the error's type without the text;
   and with only the write failing, the films are answered after one TMDB request. (D3)
6. **The limit.** The sixty-first request in a minute answers 429 with `Retry-After` and makes no TMDB request. Two
   accounts at one address, by bearer token and by provider session, count apart, and apart from a signed-out visitor
   there; two signed-out addresses behind the configured proxy count apart. Cached and short requests count. With Redis
   unreachable requests are let through. An invalid token with no session answers 401. (D5)
7. **The counter.** The existing save-limit tests pass unchanged. A test shows a key that expires between `incr`'s two
   commands is left with an expiry. (D4)
8. **The hook.** Tests show: no request under two characters or within the pause; one request for texts that normalize
   alike; films kept for a text that extends or shortens the last, and none for an unrelated one, the pause included;
   none after a failed read, whether a text's first or a refetch of one that already has an answer; under the app's own
   retry defaults, one request for a 5xx, with no toast; the older request aborted when the new one begins; when both
   fields wait for one text and one moves on, the other still gets its films; and `isLimited` on 429 alone. (D6)
9. **The picker.** Tests show eight films from the endpoint, each message in its state, and the limit's message. No code
   calls `GET /movies/search` for suggestions, and `getMoviePickerPaginationContextId` is gone. (D6, D7)
10. **Opening and closing.** Tests show each way D8 says the list opens, closes, stays open or stays closed, with films
    arriving before and after. (D8)
11. **Keys, highlight and choosing.** Tests show each rule of D9, among them a caret mid-text unmoved when the list
    opens, the highlight following its film, and Enter during composition left alone. On the phone bar the first Escape
    closes the list and the second the search. (D9)
12. **What assistive technology gets.** Tests show the roles, names and states of D10, and the announcement on opening
    and on new films. (D10)
13. **The documents and policy.** The policy makes D12's three statements. ADR-053 reads `Accepted` with its date,
    ADR-026's Status names the supersession, and the documents D13 lists say what it says. The schema has no drift
    from the API. (D12, D13)
14. **Outside Chromium.** `search-suggestions.spec.ts` passes once on the `local` target in Firefox and once in WebKit,
    on the branch as it will merge, with the runs recorded. (D8 to D10)

### Proven after merge

15. **On staging.** The smoke run that follows the merge's deploy passes with `search-suggestions.spec.ts` in it, which
    reads live TMDB data there. (D1 to D11)
16. **On a phone.** On staging, the Owner opens a film and searches from the list on a real phone: typing, tapping a
    row, dismissing the keyboard with the list open, and closing the search. (D8 to D10)
17. **The policy's date.** The published policy's effective date is the day of the merge. (D12)

## 8. Open Questions

None.

## Amendments

- **2026-11-25,** during task generation, on the Owner's approval: D6 keeps the films of the last text the field had an
  answer for, in place of "the last text that had any read", which left open what a related text shows after a failed
  read. It is TanStack Query's rule while the next text is read, applied to the pause too. A text never answered is
  passed over. One whose refetch failed shows none itself, but its older films can show for a related text. While reads
  fail one after another, the bar's list can open with kept films at each letter and close when that read fails. No
  success criterion changes: criterion 8's "none after a failed read" is the text whose read failed, as D6 says. _ADR:_
  ADR-053.
- **2026-11-25,** during task generation, on the Owner's approval: § 6's Redis that hangs waits a second for each cache
  call, in place of holding the request, since `main` gave the cache client one-second timeouts (pull request #267). D4
  accepts a key left without an expiry when Redis stops answering, as when it fails. Wording only; no mechanism, test or
  criterion changes. _ADR:_ ADR-053.
- **2026-11-27,** before the build, on the Owner's approval: D6's renewal is no longer failed by a Redis error, since
  the limit on `/auth/refresh` lets refreshes through while Redis is unavailable (pull request #268). The documents
  D13 names no longer count the browser specs (pull request #269), so no count changes; the testing strategy's file
  tree and TECHNICAL-OVERVIEW's coverage list also gain `page-width.spec.ts` (pull request #270), which none of them
  lists.
  Wording only; no mechanism, test or criterion changes. _ADR:_ ADR-053 for D6; `none` for D13.
- **2026-11-27,** during Phase 2's code review, on the Owner's approval: D6 settles what three review passes found
  open, one cause each time. A field's films come from its own reads, so another field's answer shows when this
  field's pause ends; a text's failure is its latest completed read, shared by every field while the browser keeps it;
  and the flags describe the field's own reads. No success criterion changes. _ADR:_ ADR-053.
- **2026-11-27,** during Phase 2's code review, on the Owner's approval: D6 describes another field's reads as the
  hook meets them, in place of "own reads", which one field can't enforce on a cache it shares: a field follows the
  text it last asked for until its next pause ends, and that text's latest read, from any field, gives its films and
  its flags. A failure of the typed text still hides its films at once. No mechanism or success criterion changes.
  _ADR:_ ADR-053.
- **2026-11-27,** during Phase 2's code review, on the Owner's approval: D6 says the flags may be off while a read
  of the followed text is pending, in place of leaving that open: a text that never had films loses its failure when
  it is read again. No mechanism or success criterion changes. _ADR:_ ADR-053.
- **2026-11-27,** at Phase 2's close, on the Owner's approval: D6 records the Owner's pass 1 decision that a read
  waiting for the network, as when the browser is offline, counts as searching, so the picker shows "Searching…" in
  place of "No films match". No mechanism or success criterion changes. _ADR:_ ADR-053.
