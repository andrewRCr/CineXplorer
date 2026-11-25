# Draft: Search Suggestions

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-11-24

**Purpose:** Suggest films while a visitor types in the bar's search field or the log dialog's film picker, from one
endpoint that is cached and limited.

---

## Problem / Motivation

The bar's search field (`SearchField`) suggests nothing. Reaching a known film takes a results page and a second
choice.

The log dialog's picker (`MoviePicker`) does suggest films, by calling `GET /movies/search` after each pause in typing
(`useMoviePickerItems`). That endpoint suits a results page, not typing:

- One call can read six TMDB pages, since `apply_buffer_if_needed` reads up to five more to fill a short page.
- It creates a session for a signed-out visitor (`_create_dedup_tracker`) and records the films it returned, so the
  picker needs a pagination context of its own (`getMoviePickerPaginationContextId`).
- It has no cache and no limit.

Putting it behind the bar would give every visitor all three costs on every pause.

**It worked when** a visitor, signed in or out, types part of a title in the bar on desktop or on a phone and opens the
film from the list by keyboard, pointer or touch; Enter with nothing chosen still opens the results page; the log
dialog's picker suggests from the same endpoint; and neither creates a session or reads a second TMDB page.

## Alternatives

**Where suggestions come from.**

- **`GET /movies/search`,** as the picker does now: no new endpoint, with the three costs above.
- **Our own index of titles:** instant, but the catalog is TMDB's, so it would have to be copied and kept current.
- **A small endpoint over one TMDB search page (chosen).**

**How films are ordered.** TMDB ranks whole-word matches first, so "god" leads with City of God. Over every prefix of
two letters or more of 40 well-known titles (282 prefixes), the film was on TMDB's first page for 196 and among its
first eight for 189. Sorting the page by popularity gives 194, and by votes 196; the sample's fame favors both. Sorting
loses films whose title is exactly what was typed: of 220 on the pages fetched, 165 are in the first eight in TMDB's
order, 111 by votes and 96 by popularity. Every one of the 40 appeared within eight characters, and most within four.
**TMDB's own order is kept**, which also matches the results page.

**What limits it.** The address alone, which makes people behind one address share a limit; or **the account, else the
address (chosen)**.

**How the limit counts.** Ninja's `UserRateThrottle` reads `request.user`, which only a provider session sets, so it
would count password sign-ins by address. It also lets a Redis fault out of the throttle, outside Ninja's error
handling, as a server error. **`SaveThrottle`'s counter, made shared (chosen),** counts with atomic increments and lets
a request through when Redis is down.

**How the bar's list is built.** The installed combobox, which the picker uses, focuses its field and moves the caret to
the end each time it opens (`setInitialFocus`), with no setting to stop it. Here the list opens after a pause, so a
visitor editing the middle of a title would find the caret moved, and one who had left the field would be pulled back.
It also takes Home and End while open, and ignores typing after the input's own `autoFocus`. **A search field with a
list of our own (chosen)** has none of this, and a prototype (about 135 formatted lines for the field and its list)
passed the whole trial (see Unknowns and Assumptions).

**What a row is.** A link, which a visitor could open in a new tab; or **an option that opens its film (chosen)**, as
the picker's rows are.

## Decisions

Settled with the Owner, 2026-11-24 and 2026-11-25.

### The endpoint

1. **`GET /movies/suggestions?query=`** is public and returns a list of up to eight films: `tmdb_id`, `title`, `year`
   and `poster_path`.
   - It reads one TMDB search page with search's own parameters, keeps search's filters
     (`_filter_non_visual_content`, then `apply_data_quality_filters`), keeps the first of any film repeated on the page
     as search does (`_deduplicate_movies`), and takes the first eight in TMDB's order.
   - Like search, it applies no minimum vote count. `apply_data_quality_filters` has one by default, so it is passed
     `None`, as `fetch_with_filters_and_buffer` passes for search.
   - It starts no session and reads no pagination context.
   - Under two characters, after trimming, it returns an empty list without asking TMDB.
   - The parameter is named `query`, which `SENSITIVE_PARAMS` keeps out of the request log and
     `TMDBApiClient.get_sanitized_params` out of the TMDB client's. The service reads TMDB's answer with search's own
     validator (`validate_tmdb_paginated_response`), and passes no typed text as log context.
   - It leaves out the visitor's own record of a film (`user_movie_data`), which nothing in this work shows. The
     queue's "Add a film" picker, which does show it, adds it with its own rows. This replaces the earlier direction to
     return it from the start.
2. **It is its own service,** beside the people and keyword services, with a TMDB client that waits 3 seconds instead of
   30 (`TMDBApiClient(timeout=3)`).
   - The wait applies to each connection attempt and each read (`BaseApiClient.get`), so one call can take longer in
     all. 37 timed searches took 76 ms at the median and 334 ms at most.
   - An abandoned request keeps its server thread until TMDB answers, and production runs eight (`gunicorn.conf.py`:
     two workers, four threads each). Within the limit (4), three visitors typing steadily while TMDB stalls can still
     hold all eight for seconds at a time. That is accepted: TMDB's other reads wait 30 seconds, so a stall already
     reaches the threads through browsing, and a cap on suggestions alone wouldn't end it.
   - A TMDB failure answers as search's do (`raise_upstream_error`): 400 when TMDB rejects the text, otherwise 502, 503
     or 504. Nothing is cached.

_ADR disposition, 1 and 2: new ADR (053). The 3 seconds: `none`, tactical._

### The cache

3. **Redis keeps a text's films for an hour.**
   - The text is trimmed, its inner spaces collapsed to one and its letters lowercased. That form is sent to TMDB, so
     a text always means one answer, and its SHA-256 is the key. Nothing records who typed it.
   - An empty list is kept too. A value is plain data, not a pickled schema, so a deploy that changes the schema
     doesn't break reading it, and one that doesn't read back counts as missing.
   - What is kept is the list of up to eight after the filters. The blacklist is applied again after reading
     (`get_blacklisted_ids`), so the server leaves out a newly blacklisted film once its cached blacklist is current,
     as it does in search. A list already in a browser stays until it is read again, also as in search. The kept list
     may be one short for up to an hour, and a film taken off the blacklist may take as long to appear.
   - A Redis fault falls through to TMDB, and logs the error's type only, as `get_blacklisted_ids` does.

_ADR disposition, 3: ADR 053, which supersedes in part ADR-026's "Redis keeps small caches only" and says why: a list
is under a kilobyte and lasts an hour, and what a full Redis would drop is recoverable (see Unknowns and Assumptions).
ADR-026 turned down a cache of every TMDB read; this one holds a list of eight for a text. Its Status and
TECHNICAL-OVERVIEW's line on Redis change with it._

### The limit

4. **60 requests a minute, by account or else by address,** counted before any TMDB call.
   - `SaveThrottle`'s fixed-window counter moves to a shared base in `apps/core/throttles.py`, and each use says whom
     it counts. Saves keep their keys and limits. A count that starts at one sets its key's expiry again, since a key
     that expires between Django's two Redis commands (`RedisCacheClient.incr`) is made again with none, and the policy
     says counts end.
   - A public route (`auth=None`) has no account when Ninja checks its limits (`Operation._run_checks`), so this route
     is given optional sign-in as its `auth`: the account `get_current_user_optional` finds, otherwise an anonymous
     visitor. It is resolved once and by that function's rules, so an invalid token falls back to a provider session,
     and without one answers 401, which the browser renews. The authentication strategy, where public operations opt
     out with `auth=None`, gains this exception. The address is Ninja's (`get_ident`), which trusts one proxy in
     production (`NINJA_NUM_PROXIES`).
   - With Redis down the limit lets requests through, as saves' does.
   - Past it the answer is 429. The bar shows no list, and Enter still searches. The picker says "Too many searches.
     Wait a moment, then keep typing."

_ADR disposition, 4: ADR 053, which extends ADR-043's counter and replaces none of it. The message's wording: `none`,
tactical._

### In the browser

5. **One hook feeds both fields.** `useMoviePickerItems` becomes the suggestions hook: from two characters, after its
   300 ms pause, with the older request cancelled, and it now says when the limit was reached.
   - While a text's films load, the last films are kept only if one of the two texts begins with the other; otherwise
     there are none until the new ones arrive. A text whose read failed has none. The hook keeps them whatever the text
     today, so films from an unrelated earlier search come back.
   - A failed read isn't retried: the next letter asks again, and `queryClient`'s two retries would count
     against the limit.
   - An expired sign-in is renewed as for any read. If renewal fails, the API client signs the visitor out as it does
     now (`refreshRequestToken`), from typing as from Enter. Skipping renewal would leave a signed-in visitor without
     suggestions once the five-minute token expires.
   - Reads opt out of the API client's "Server error" toast (`shouldReportServerError`), as Home's do. The picker shows
     its own message alone, and the bar shows nothing. The service-layer strategy's sentence on who keeps the toast
     changes with it.
   - The query's key holds the text in the form the cache uses (3).
   - `getMoviePickerPaginationContextId` goes, with the passages on it in the pagination and service-layer strategies.
6. **The picker** (`MoviePicker`) takes its films from the endpoint, eight instead of ten. It keeps its look, its
   messages and its place in `EntryForm`, and goes on calling the hook itself: the queue's picker is a plain list with
   two actions a row, so it shares the hook and not this component.
7. **The bar** (`SearchField`) keeps its search form and gains a list of our own, at every width.
   - The field is a `combobox` that controls a `listbox`. Focus stays in the field, and the highlighted row is its
     active descendant. The number of films is announced (`announce`).
   - Rows: a small poster, the title and the year, shared with the picker, then "Search for "{text}"" last.
   - The list opens when there is at least one film for the text, kept ones included (5), and the visitor has asked for
     it, by typing or by pressing the down or up arrow when there are films. Focus and clicks don't ask. Choosing,
     searching, Escape, and leaving the field before it opens each withdraw that, so films that arrive later don't
     open it.
   - Opening, closing and films arriving move neither the focus nor the caret. Home, End and the other text keys work
     as in any field.
   - Once open, it also closes when focus moves elsewhere, on a press outside it, and when no film is left for the text.
     A press on a row keeps the focus in the field, and dismissing a phone's keyboard leaves the list open. With it
     closed, the bar looks as it does now: while the first films load, with none, and after a failure or the limit.
   - Nothing is highlighted until an arrow key or the mouse picks a row. The arrows go round through every row. The
     highlight belongs to its film, not its place: typing again, the pointer leaving the list, or that film leaving it
     clears it. Enter opens the highlighted film, or the results page from the last row; with none highlighted it opens
     the results page, as now. While text is being composed, keys are left to the input method.
   - Choosing a film clears the field and opens the film's page with `from=search` and the typed text, so its "Back to
     Results" returns to the results for that text (`BackToCollectionLink`). Without them it goes to In theaters.
     Searching keeps the text, as now. Either one closes the phone's search, as submitting does now (`onSubmit`).
   - The first Escape closes the list. On a phone the next closes the search, as Escape does now. The phone bar
     (`PhoneNavBar`) ignores an Escape that the field used to close its list or that belongs to composition; today it
     closes on any.
   - The field's role changes from `textbox` to `combobox`, with the same name, in its unit tests and in the
     `sign-in`, `legal-pages` and `phone-width` browser specs.

_ADR disposition, 5 to 7: ADR 053, which extends ADR-044's search field and replaces none of it. Sizes, spacing and
the film count announced: `none`, tactical._

8. **Checks.** The browser tests' catalogue (`catalogueResponse`) answers the endpoint for the `local` target, so local
   and CI runs never reach TMDB. `staging` reads live data (`fixtures.ts`), as most of its catalogue journeys do.
   - One new spec, `search-suggestions.spec.ts`, has a desktop and a phone journey that suggest, choose and search, and
     scan the open list with axe. It runs on both targets and asserts nothing about particular films. The documents
     that list the specs gain it (QUICK-REFERENCE, TECHNICAL-OVERVIEW, and the testing and quality-gates
     strategies). Where they count the specs they say twelve, and there are thirteen today.

_ADR disposition, 8: `none`; it meets none of the criteria for an ADR. Two specs have joined since ADR-050's list
without one._

### The privacy policy

9. **The text and its effective date change in the same pull request** (`PrivacyPolicy`).
   - TMDB: the text goes as it is typed, not only when it is searched for.
   - What is kept: the films for a text, for an hour, under a scrambled form of it, with nothing about who typed it.
   - "Abuse limits": suggestions are counted by account, or by IP address when signed out.
   - The server-log passage stands, since `query` is already removed. Home's disclosure (`HomeBand`) is checked
     against it.
   - The site hasn't launched. If it has visitors when this merges, the rule on telling them first applies
     (DEVELOPMENT-RULES § Keep the Privacy Policy and Terms Current).

_ADR disposition, 9: covered by ADR-052._

### The boundary

10. **It stays one work unit.** The endpoint, its two fields and its policy text have no use apart, and the forecast is
    far below the size marks. It was itself cut from the watchlist queue's work, which doesn't wait for it. Limiting
    `GET /movies/search` is left as its own change; the shared counter here will serve it.

_ADR disposition, 10: `none`, as it records no design._

## Size

About 1,800 changed lines and 1.5 to 1.75 days; from the parts, not measured.

| Part | Changed lines |
| --- | --- |
| Endpoint, service and cache, with tests | 500 |
| Shared counter and the limit, with tests | 200 |
| Hook, picker and generated types, with tests | 250 |
| The bar's list, with unit and browser tests | 650 |
| Policy, ADR and other documents | 200 |

## Unknowns and Assumptions

- **Partial titles work.** TMDB matches half-typed words ("incep", "spirited aw", "lord of the r"). Two letters rarely
  find the film meant (3 of 40 titles), but do find the short titles, such as Up.
- **Both lists were tried** in headless Chromium, at desktop width and at 360px with touch. With our own, Enter with
  nothing highlighted submits, also with the pointer resting where the list opens and after an arrow then more typing.
  Enter, Tab, a click away or Escape before films arrive leaves the list closed and the focus where it went. A caret
  in the middle of the text stays there when the list opens. Home moves the caret. A click or a tap on a row opens it,
  and the first Escape closes the list. The combobox (Zag 1.47 through Chakra 3.38) failed on the caret, on Home, and
  on focus after a Tab or click away. Not tried: Firefox, Safari, real phones and a screen reader.
- **Redis has room, within a limit that is accepted.** A list of eight is about 650 bytes, and production's Redis
  holds 48 MB. An ordinary visitor, at perhaps 50 texts an hour, adds about 50 KB; one at the limit for the whole hour
  adds under 4 MB, so filling it takes close to 1,000 of the first or about 13 of the second. It then drops the least
  recently used entries, which can include sign-in and save counts, verification-resend tokens (10 minutes; signing in
  again issues another), the blacklist's copy, and Browse's record of films shown. Sign-in sessions are in the
  database.
- **Typing adds request-log lines,** several for each search. Each service keeps its latest 30 MB, so older entries go
  sooner.
- **Pre-existing:** TMDB reads wait 30 seconds, so a stall can hold every server thread. The picker's combobox moves
  the caret to the end when it opens. Each is captured as its own change.

## Scope Boundary (Won't Do)

- A limit or cache for `GET /movies/search`, people or keywords.
- Suggesting people, genres, recent searches or popular films; a list before two characters.
- Reranking TMDB's order, correcting spelling, or matching year text.
- Marks in the bar's rows, or saving a film from them.
- Opening a row in a new tab.
- Changes to the results page, or to what search filters.
- The queue's "Add a film" picker.
