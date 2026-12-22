# Task List: Person Pages

**PRD:** `prd-person-pages.md`
**Created:** 2026-12-21
**Branch:** `technical/person-pages`
**Base Branch:** `main`
**Status:** In Progress

## Overview

**Purpose:** Give each person on a film's page a page of their own, with every film they acted in or had a main crew job
on, and have "Back" retrace a visitor's steps between films and people.

## Scope

### Will Do

- Add one server read for a person: their films by the PRD's rules, their best-known films, their roles and the
  biography's credit to Wikipedia, limited and with the visitor's marks
- Add the page at `/person/:id`: header, biography, "Known for", a grid with a line under each film, a role filter and a
  count of the films seen
- Link every name on the film page to that page
- Keep the steps behind a film or a person in the browser's navigation state, and land "Back" on the link pressed
- Draw Explore's grid and the person's through one shared part
- Write ADR-069 and ADR-070, and update the privacy policy and the documents

### Won't Do

- Change what a visitor sees in Explore, Home's rows or the Library's grid
- Link names outside the film page, or add a search for people
- Show TV credits, or add a cache on the server
- See the PRD's Non-Goals for the full list

---

## Tasks

### **Phase 1:** The server reads a person and their films

_Mode:_ `layer` — closes on the read settled: which films, roles, best-known films and Wikipedia credit a person has.

_Exit criterion:_ `GET /api/people/{person_id}` answers for made-up people by every rule, with its failures, its limit
and the visitor's marks, and the generated types carry the reply.

- [ ] **1.1 A biography's credit to Wikipedia is found and taken out — R9, R38**

    **Goal:** Every form of the credit TMDB uses gives the article and license to name, and leaves the rest of the text
    as TMDB sent it.

    - [ ] **1.1.a Write tests in `backend/apps/movie/tests/unit/services/test_wikipedia_credit.py`**
        - Each row of R9's table, on made-up biographies: "Description above from the Wikipedia" and "Description above
          is from the Wikipedia"; `Source: Article "…" from Wikipedia` with more on its line; "From Wikipedia" at the
          start, with and without ", the free encyclopedia"; and at the end "From Wikipedia", "Wikipedia" alone after
          the last sentence, and a bracketed note
        - The article's name with "article" before it, missing, run into it and after it, and with a leading "about"
        - An opening and a closing credit together: both come out, and the one that names an article decides
        - Version 3.0 where the credit says so, and 4.0 otherwise
        - What it leaves at either end goes: a closing period or colon, spaces, empty lines, no-break and zero-width
          spaces
        - Left alone: a biography with no credit, one that mentions Wikipedia in the middle of a sentence, an empty one
        - Expect tests to FAIL initially

    - [ ] **1.1.b Implement `backend/apps/movie/services/wikipedia_credit.py` - tests should now PASS**
        - One pure function from the text to the text without its credit and the credit found, if any: the article's
          name or `None`, and the license's version. The browser builds the addresses (4.1)

- [ ] **1.2 A person's credits become their films — R10, R11, R12, R13, R38**

    **Goal:** The films, roles and characters a visitor sees are the ones the PRD's rules choose, each with a test at
    its edge.

    - [ ] **1.2.a Write tests in `backend/apps/movie/tests/unit/services/test_person_films.py`**
        - R10: each TMDB job in the table gives its role; a producer's or a "Thanks" credit alone gives no film
        - R11: a film without a poster, overview, genre or valid year is left out, as is one on the blacklist, and one
          whose genres TMDB sends as null, with the person's other films kept; one with no votes stays; one flagged
          `adult` or `softcore` in any of its credits is left out
        - R12: as oneself in a documentary, a TV movie and a music film, by each word, by the person's own name and with
          each separator; "Selfridge" and "Self" in a drama stay. "Archive footage", "archival sound" and "material de
          archivo" go in any film; "The Archivist" and "archives" stay. A blank character goes in a documentary and
          stays elsewhere. A documentary the person also directed stays, for that role alone
        - R13: one entry for a film with three credits, its roles in the table's order and its characters in TMDB's;
          blank and repeated characters skipped; "Himself - Host" reads "Self - Host"; newest first, then votes, then
          the lower ID, with upcoming films first
        - The blacklist is read from the database, so these tests use it (`pytest.mark.django_db`)
        - Expect tests to FAIL initially

    - [ ] **1.2.b Implement - tests should now PASS**
        - TMDB's shapes go in `backend/apps/core/tmdb_models/tmdb_responses.py`, beside the film's: a person, and an
          acting and a crew credit, each a `TMDBMovieBase` with its own fields. R34 lets everything but a credit's ID
          and title be missing or null. `TMDBMovieBase.genre_ids` refuses null, and `apply_data_quality_filters`
          validates each film as a list item before its rules run, so a credit turns null genres into an empty list as
          it is read, and the rules then drop the film. A wrong type still fails the read
        - The rules go in `backend/apps/movie/services/person_films.py`, as pure functions but for the quality filters.
          `apply_data_quality_filters(..., min_vote_count=None)` keeps no field but a list item's, so roles and
          characters are joined back to its films by ID
        - Each film also keeps, for 1.3, the credits that counted for it: each one's role, its billing order (`order`,
          or none) and whether its character says "uncredited". They stay inside the service, and the reply carries only
          roles, characters and `released`
        - "Today" is passed in, as a UTC date
        - A comment here and one on `crewJobs` in `filmCredits.ts` each name the other

- [ ] **1.3 The films' votes choose the best known and the header's roles — R14, R15, R38**

    **Goal:** The row leads with the films a reader would name, and the header with the work the person is known for,
    whichever way their votes fall.

    - [ ] **1.3.a Add tests to `test_person_films.py`**
        - R14: a film they directed ahead of one with more votes and a small part; `order` 4 counted whole and 5 a
          quarter, and a missing `order` a quarter; a film with one part billed first and another billed tenth counted
          whole; of a first-billed uncredited part and a credited tenth, the tenth decides; an upcoming film and an
          uncredited part left out here and still among the films; a film with no votes last; ties by date, then ID; ten
          at most; none at 12 films and a row at 13; no row where nothing is left for it
        - R15: a small part in a film they also directed adds a quarter as acting; uncredited parts and upcoming films
          count; a role at just under a fifth of the first left out and one at a fifth kept; three at most; ties by
          number of films, then the table's order; a person whose films have no votes still has roles
        - Expect tests to FAIL initially

    - [ ] **1.3.b Implement in `person_films.py` - tests should now PASS**
        - Both weigh a credit in one place, so the quarter can't differ between them

- [ ] **1.4 The read answers with the person, their films and the visitor's marks — R33, R34, R35, R38**

    **Goal:** One request to TMDB gives a page all it needs, no one gets another visitor's marks, and nothing of TMDB's
    errors reaches the client.

    - [ ] **1.4.a Write tests in `backend/apps/movie/tests/integration/api/`**
        - `test_person_detail.py`: the whole reply for a made-up person, whose films have no runtime (null), since
          TMDB's credits give none; a person TMDB flags as adult, with one film that passes and one TMDB flags `adult`,
          of which only the first shows; one TMDB request, `person/{id}` with `append_to_response=movie_credits`; a
          person with no films, biography, photo or dates; marks for the visitor, and none for another user or no user;
          `released` on each side of midnight UTC, with a frozen clock
        - Failures (R34): 404, 400, 503, 504 and 502 from TMDB's statuses, and 502 for no name, a missing credit list, a
          credit with no ID or title, and a field of the wrong type, such as an invalid date. A null or missing optional
          field is no failure. No body holds TMDB's text
        - `test_person_limits.py`, as `test_suggestion_limits.py` has its own file: the 61st read in a minute answers
          429 with `Retry-After` and makes no TMDB request; two accounts at one address count apart; the film reads
          still answer. The next minute allows reads
        - Add `/api/people/{id}` to both lists in `test_upstream_failures.py`
        - `TMDBStub` refuses any endpoint but a film's, so these tests stand in for `TMDBApiClient.get` themselves
        - Expect tests to FAIL initially

    - [ ] **1.4.b Implement - tests should now PASS**
        - `PersonFilmSchema(MovieListItemSchema)` adds `roles`, `characters` and `released`. `PersonDetailSchema` has
          `id`, `name`, `profile_path`, `birthday`, `place_of_birth`, `deathday`, `biography`, `wikipedia` (`article` or
          null, and `license_version`) or null, `roles`, `known_for` (IDs) and `films`. Roles are R10's six address
          values
        - `PeopleService.get_person(person_id)` makes the request and calls 1.1's to 1.3's functions. A failed response
          goes through `handle_tmdb_api_error(..., lookup=True)` and an invalid one raises `UpstreamError`, as in
          `MovieService.get_movie_by_id`
        - The route is `/{person_id}` on `people_router`, after `/search`. It takes its user from
          `_get_throttled_catalog_user` with a `MovieReadThrottle` of its own. `MovieEnrichmentService` copies whatever
          list item it is given; its type becomes generic, so a person's films keep theirs

    - [ ] **1.4.c Regenerate `frontend/openapi.json` and `frontend/src/types/api.ts`**
        - `npm run generate-types --prefix frontend`, against this worktree's backend, then the frontend's type-check

### **Phase 2:** A name on a film's page opens that person's page

_Mode:_ `slice` — closes on a visitor going from any name on a film to that person's films.

_Exit criterion:_ `person-page.spec.ts` passes in Chromium: a film opened from Explore leads by a name in its credit
line, its credits band and each people row to that person's page, whose grid opens another film.

- [ ] **2.1 `/person/:id` opens a page in the film page's states — R1, R2, R3, R36, R39**

    **Goal:** Any address for a person, right or wrong, gives a page with one heading and a way back, and a second
    person starts afresh.

    - [ ] **2.1.a Write tests in `frontend/src/pages/person/__tests__/PersonDetail.test.tsx`**
        - Loading, not found, and an error with the server's message; an address whose ID isn't a number shows the error
          state; the person's name is the only `h1`
        - Focus on one state's back link passes to the next state's, and not once focus has moved on
        - Another person opens at the top; a second address for the same person leaves the page where it is
        - Signing in or out makes an open page ask again, and one opened after that shows none of the earlier marks
        - A made-up person's data goes in `frontend/tests/mocks/personData.ts`, typed by the generated schema
        - `frontend/src/components/layout/__tests__/AppLayout.test.tsx`: `/person/:id` joins the routes without the page
          container in its table
        - Expect tests to FAIL initially

    - [ ] **2.1.b Move what `MovieDetail` does between its states into a shared hook**
        - The back link's hand-on of focus, and the start at the top for a new ID. `MovieDetail.loading.test.tsx`,
          `.change.test.tsx` and `MovieDetail.test.tsx` pass with no change
        - Run `movie-detail.spec.ts`

    - [ ] **2.1.c Implement the route and page - tests should now PASS**
        - `ROUTES.PERSON_DETAIL`, a lazy route in `App.tsx`, and `AppLayout` leaving the container out for it.
          `pages/person/PersonDetail.tsx` holds a placeholder today
        - `personDetailQuery` in `lib/queries.ts`, keyed `["people", "detail", id]`, reads through `fetchPeopleService`
          with the query's signal. `PersonDetail` in `types/movie.ts` names the generated type
        - The page's root sets `clearOfTheBar` and `ringRoom` on its links and buttons, as `FilmDetail`'s does

- [ ] **2.2 The header says who the person is — R4, R5, R6, R39**

    **Goal:** Whatever TMDB lacks for a person, the header shows what there is, with no empty label, line or gap.

    - [ ] **2.2.a Write tests in `frontend/src/components/person/__tests__/PersonHeader.test.tsx`**
        - The roles in order; "Born" with a date and place, a date alone and a place alone; "Died"; each fact's line
          gone when it has nothing
        - The photo at `h632`, named "Photo of {name}"; initials with no photo, after a failure, and the photo tried
          again when its path changes
        - Dates read as calendar dates in a time zone behind UTC
        - Expect tests to FAIL initially

    - [ ] **2.2.b Implement `components/person/PersonHeader.tsx` - tests should now PASS**
        - The initials' rule moves out of `PersonCard` to a file both use. Dates go through `calendarDate`
        - The six roles' names sit in one map from the read's values, which 2.4's lines and 4.4's buttons also use
        - Sizes are R4's and R5's; the biography's place in the arrangement is kept for 4.1

- [ ] **2.3 Explore's grid draws its rows through a part the person's page can share — R19, R39**

    **Goal:** One piece of code decides which rows are drawn and where, Explore looks and pages as before, and a caller
    can put a line under each card.

    - [ ] **2.3.a Write tests in `frontend/src/components/movie/collection/shared/__tests__/CardGrid.test.tsx`**
        - With 200 films, only the rows near the window are drawn, at the top and further down
        - A 20px line under each card adds 20px to every row. Taking it away and bringing it back moves every row, with
          the number of rows unchanged
        - The rows in view are drawn after something above the grid grows
        - `measuredCollectionGeometry` puts every element at the page's top and reports sizes only for rows. These tests
          need it to place the grid lower and to tell the grid when the page above it changes height, so it learns both.
          Its defaults stay as they are, for the grids' and the Library's suites that use it
        - Expect tests to FAIL initially

    - [ ] **2.3.b Implement `CardGrid.tsx` and use it in `VirtualizedMovieGrid` - tests should now PASS**
        - It takes the films, the `source` and `query` its cards pass on, what to draw under each card and that part's
          height, what to show while the films load, and an offset to start at. It reports the number of rows and the
          last one drawn
        - Explore's own hooks depend on both ways: `useScrollPersistence` waits until the width is measured and there
          are rows, and gives the offset the rows start at; paging watches the last row drawn. Report from a layout
          effect, so a return still lands before the first paint
        - The measured container stays mounted while the films load, as today
        - The distance from the top is measured again when the page's height changes, not only the grid's own root
        - `virtualizer.measure()` runs when a row's height changes, not only the width
        - `VirtualizedMovieGrid.test.tsx` and `.paging.test.tsx` pass with no change to what they assert
        - Explore's specs run with this change: `node scripts/stack-check.mjs e2e` with `card-sizes`, `back-to-results`,
          `refused-page-paging`, `filter-row`, `filter-drawer`, `card-layout`, `card-placeholder`, `card-title` and
          `browse`, which checks Search's grid under a tall heading, each as `e2e/<name>.spec.ts`

- [ ] **2.4 Every film shows in the grid, with a line for what the person did — R16, R18, R19, R39**

    **Goal:** A visitor sees all of a person's films as the app's usual cards, can mark them in place, and reads each
    one's part without opening it.

    - [ ] **2.4.a Write tests in `frontend/src/components/person/__tests__/`**
        - `filmCaption.test.ts`: crew roles then characters; "Actor" for a part with no character when the person has
          other roles; an empty line when acting is their only role; no line at all when their only role is a crew one
        - `PersonFilms.test.tsx`: every film is a card under an `h2` "Films"; a mark pressed on a card shows there and
          takes no film away; "No films to show." for a person with none
        - Expect tests to FAIL initially

    - [ ] **2.4.b Implement `filmCaption.ts` and `PersonFilms.tsx` - tests should now PASS**
        - The line is 20px tall in the card line's small `on-muted` text, cut with an ellipsis. Where a person's films
          have no line, the grid is told so and its rows are the card's height

- [ ] **2.5 Names in the credit lines are links — R21, R22, R28, R39, R41**

    **Goal:** Each director, writer and star opens their page, and the lines show the same names and counts as before.

    - [ ] **2.5.a Write tests**
        - `PersonName.test.tsx` and `FilmCreditLines.test.tsx`: each name is a link to `/person/{id}`; the comma is
          outside it; no mark for leaving the site; the color is the text's own. The tests that a name is plain text go
        - `MovieDetail.glance.test.tsx` and `MovieDetail.credits.test.tsx`: the credit line's and the band's names are
          links to their pages, which Tab reaches, and the rows' names are still text. Their check that no link leads to
          a person goes: `.not.toHaveAttribute` with a pattern compares it as a value, so it could never fail
        - The address carries the page's query without `role`, `page` or `tmdb_page_start`. `MovieCard.test.tsx` and
          `BackToCollectionLink.test.tsx`: neither passes `role` on
        - Expect tests to FAIL initially

    - [ ] **2.5.b Implement - tests should now PASS**
        - `PersonName` is a `TextLink` with its color set, as in `HistoryEntryRow`. `PersonCard` draws its name with it
          today, and writes the name as plain text until 2.6, so no list holds links while it still takes focus itself
        - The rule for the query comes out of `MovieCard`'s `queryString` into one function that cards and names share,
          and gains `role`; `EXCLUDED_PARAMS` in `BackToCollectionLink` gains it too
        - `movie-detail.spec.ts`: names in the credit line and band are found as links, and its checks of which names
          fit and how many are counted pass unchanged. Run it here, with `back-to-results.spec.ts`, since the cards'
          addresses now come from the shared rule

- [ ] **2.6 Each person in the cast and crew rows is one link, and the rows hand on focus — R21, R23, R24, R39, R41**

    **Goal:** A press anywhere on a person opens their page, the keyboard meets each person once, and no arrow leaves
    focus lost or moves the row under the visitor.

    - [ ] **2.6.a Write tests in `PersonCard.test.tsx` and `PeopleRow.test.tsx`**
        - One link for each person, named by the name alone, with a photo, with initials, and with a character or a crew
          member's jobs under it, which are inside the link
        - The list is no Tab stop. An arrow at the row's end, and one lost on narrowing below `md`, passes focus to the
          first person wholly in view; nothing is passed on when the visitor has moved focus
        - `MovieDetail.credits.test.tsx` and `MovieDetail.glance.test.tsx` find the cast and crew as links to their
          pages
        - The tests that the list takes focus go
        - `movie-detail.spec.ts`: `expectKeyboardScrollsPeopleRows`, the lists' focus ring and the arrow that hands
          focus to its list give way to each person one link to their page and one Tab stop with a whole ring, a person
          off the row's edge brought into view by focus, and an arrow reached by Tab handing focus to the first person
          wholly in view at its end and on narrowing to 390px, with the row's position unchanged
        - Expect tests to FAIL initially

    - [ ] **2.6.b Implement - tests should now PASS**
        - `PersonCard` uses `PersonName` again: it wraps the photo and the name, and its press area covers the card. The
          underline shows on hover and keyboard focus
        - The arrows' hand-on of focus moves out of `PeopleRow` into a hook beside `usePosterScroll`, which 4.3 uses
          too. It waits until the row has stopped moving and focuses without scrolling. The hook takes how to find the
          link in an item
        - Run `movie-detail.spec.ts` with `page-width.spec.ts` and `phone-width.spec.ts`, which also read the cast row

- [ ] **2.7 The browser specs meet a made-up person — R40**

    **Goal:** Later specs have people whose data the server could have sent, and the page is scanned from its first day.

    - **Waits for the inbox errand "Make the browser specs' catalogue fixtures match what the server sends".** It lands
      first, and `main` is merged in before this task. If it is still open when this task comes up, stop and ask the
      Owner

    - [ ] **2.7.a Serve people in `frontend/e2e/`**
        - A new `person-catalogue.ts`, which `catalogueResponse` answers `/api/people/{id}` from: everyone
          `fullMovieDetail` names, under the same names; a person with every part of the page, whose biography is longer
          than four lines at 1280px, names one of their films with its year and has a Wikipedia credit, and whose "Known
          for" holds ten films, more than one view; one with a single film, no photo and no biography; one with 200
          films, all with one crew role and one with a part as well, and a biography longer than four lines at 390px
        - Every film has a poster, a genre, an overview, a date and no runtime, as the read sends them, and leads to a
          film the catalogue serves under the same title
        - `film-images.ts` serves `h632`. `scanPage` in `axe.ts` names the route `/person/:id`, and `axe-baseline.ts`
          allows it with no entry

    - [ ] **2.7.b Write `person-page.spec.ts`: from Explore to a film, by a name in each place to that person, and by a
      poster to another film**
        - At 1280px with a mouse and the keyboard, and at 390px by touch, where the band isn't shown. In the rows, one
          press is on a cast member's character and one on a crew member's job. It scans each page reached, and skips
          staging, since its people are the catalogue's

- [ ] **2.8 Check the way from a film to a person in a browser — R21, R40, R41**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `node scripts/stack-check.mjs e2e` with `person-page`, `movie-detail`, `page-width` and `phone-width`, each as
      `e2e/<name>.spec.ts`

### **Phase 3:** "Back" returns to the link that was pressed

_Mode:_ `slice` — closes on a walk of film, person, film retraced to each link.

_Exit criterion:_ `back-steps.spec.ts` passes in Chromium: a walk from a filtered Explore through a film, a person and a
second film returns by "Back" to each link pressed, within 2px of its old height and with focus, then to Explore as it
was.

- [ ] **3.1 A press on a name or a film records where it was — R26, R27, R28, R39**

    **Goal:** The page a visitor opens knows every page behind it and the exact link that led on, and nothing else in
    the app behaves differently.

    - [ ] **3.1.a Settle the steps' shape in `frontend/src/components/navigation/backSteps.ts`, with tests**
        - The navigation state holds `steps`, oldest first, and at most one `landing`. A step is the page's `address`
          with its query, its `name`, the `link` pressed (`place` and the `id` it leads to) and the link's `top` in the
          window. A landing is a step's `link` and `top`
        - The places: `known-for`, `films`, `biography`, `directors`, `writers`, `stars`, `cast` and `crew`
        - Reading takes `unknown` and gives no steps for anything it can't read, such as `{ restoreScroll: true }`, a
          `normalizedFrom` state, a string or one damaged step
        - Expect tests to FAIL initially; they PASS once it is written

    - [ ] **3.1.b Write tests of the press**
        - A name in each of the film page's places, and a film in the person's grid, adds one step to those already
          there, by click and by Enter. The step has the address with its query, the page's name, the place, the ID and
          the top
        - A press with a modifier or the middle button is left to the browser. A film chosen from the search
          suggestions, and a card in Explore, adds none
        - `renderWithRoutes` takes only addresses for its history, so it learns to take entries with a state
        - Expect tests to FAIL initially

    - [ ] **3.1.c Implement - tests should now PASS**
        - The film's and the person's page each provide their name to the links inside them, and each part of the page
          its place. A link reads both, records the step as it is pressed, and carries a mark by which a landing finds
          it. Outside those pages there is nothing to read, so every other link stays as it is
        - A card has one link, the poster, which `MovieCardTitle` draws. It reads them itself, so `MovieCard`'s
          hand-written comparison needs no new prop. The link already has an `onClick`, which closes the title and must
          still run
        - `TextLink`, through `PersonName`, does the same
        - Run `card-title`, `back-to-results`, `search-suggestions` and `movie-detail`, each as `e2e/<name>.spec.ts`

- [ ] **3.2 "Back" leads through the steps, then to the collection — R25, R27, R28, R29, R30, R39**

    **Goal:** From any state of either page, "Back" names and opens the page the visitor came through, and a visit with
    no steps works as it does today.

    - [ ] **3.2.a Write tests in `BackToCollectionLink.test.tsx`**
        - "Back to {name}" for the last step, opening its address with the steps before it and the landing; then the one
          before; then the collection the address names, with `restoreScroll`
        - No steps: every label and address as today. A state it can't read counts as none
        - The same from the loading, not-found and error states of both pages
        - From `lg` a long name is cut, and the accessible name is whole at every width
        - Expect tests to FAIL initially

    - [ ] **3.2.b Implement - tests should now PASS**
        - The link reads the navigation state itself, so `DetailPageState`, `FilmDetail` and the person's page pass
          nothing new. From `lg` the place's name is at most 320px wide, with an ellipsis
        - Run `back-to-results` and `movie-detail`, each as `e2e/<name>.spec.ts`

- [ ] **3.3 A film's page lands on the name that was pressed — R30, R31, R32, R39**

    **Goal:** Returning to a film puts the visitor's eyes and focus where they left them, once, and never takes focus
    from someone who has moved on.

    - [ ] **3.3.a Write tests in `frontend/src/pages/movie/__tests__/MovieDetail.landing.test.tsx`**
        - The landing leaves the state as the page opens, loaded or not, and the steps stay: a refresh opens at the top
          with "Back" still leading on
        - A name in each place gets focus at its height. A person in the cast or crew row is brought wholly into view at
          once, with no glide
        - The link is gone: the first other link to the same person takes its place; with none, the page opens at its
          top
        - Focus the visitor has put anywhere by then, the loading state's back link or the footer included, stays, and
          the page doesn't move
        - It happens once: a still or poster that fails afterwards moves nothing. A second address for the same film
          still leaves the page where it is
        - Expect tests to FAIL initially

    - [ ] **3.3.b Implement a landing hook that both pages use - tests should now PASS**
        - The page takes the landing out with a replace that keeps the steps. Do it in an effect, not a layout effect,
          as `useScrollPersistence` does and for its reason, and hold the landing so StrictMode's second run doesn't
          lose it
        - A replace gives the location a new key, and `EntryDialogHost` closes its dialog on one, so the page replaces
          only when there is a landing
        - A credit line drops names after its first layout (`CreditLine`), so the page lands once those lines have
          settled
        - `usePosterScroll` gains a move with no animation; `reveal` keeps its glide for its callers
        - Where the old height would leave the link out of view, it goes just inside, by the link's own scroll margins,
          its top first when it is too tall. Focus is taken without scrolling
        - It takes the place of the start at the top (2.1.b) only when there is a landing
        - Run `movie-detail`, and `home-watchlist` and `list-order`, whose rows share `usePosterScroll`, each as
          `e2e/<name>.spec.ts`

- [ ] **3.4 A person's page lands on the film that was pressed in its grid — R19, R31, R32, R39**

    **Goal:** A film far down a long list is drawn, at its old height and in focus, though its row wasn't drawn when the
    page opened.

    - [ ] **3.4.a Write tests in `CardGrid.test.tsx` and `PersonDetail.landing.test.tsx`**
        - `CardGrid` brings the row of a given film to a given height in the window, and draws it
        - The page lands on a film in the last rows of 200, with focus on its poster, and on the first other link to a
          film whose own link is gone
        - Expect tests to FAIL initially

    - [ ] **3.4.b Implement - tests should now PASS**
        - The grid works out the row's place from its own row height and distance from the top, once both are measured.
          The hook then finds the drawn link and finishes as it does on a film's page

- [ ] **3.5 ADR-070 and the privacy policy say what "Back" keeps — R37, R42**

    **Goal:** A reader of the policy knows their steps stay in the browser and how they can come back, and a developer
    knows why they aren't in the address.

    - [ ] **3.5.a Write ADR-070, "Retrace Steps Between Films and People", reading `Proposed`**
        - It records D21 and D22, with the alternatives they were chosen over. Its body stands without this work's
          planning documents. If 070 has been taken on `main`, use the next free number

    - [ ] **3.5.b Change `PrivacyPolicy.tsx`, its tests first**
        - `PrivacyPolicy.test.tsx`: the counted requests include person pages; the list of what the browser keeps
          includes the films and people a visitor came through and their place on each, with any search text in those
          addresses, until the tab closes; one sentence beside the list says a reopened tab or restored session can
          bring back what is kept until then
        - Expect tests to FAIL initially; they PASS once the policy changes
        - Still focus adds film pages to the same sentence of counted requests. Whichever merges second keeps both
        - The effective date is set at 5.1
        - Run `legal-pages.spec.ts`

- [ ] **3.6 A browser walks there and back — R40**

    **Goal:** Real layout, scrolling and focus are held to the 2px the PRD asks for, not only their arithmetic.

    - Write `frontend/e2e/back-steps.spec.ts`, on the local target
    - From a filtered, scrolled Explore, once its position is saved and by a poster wholly in view, as
      `back-to-results.spec.ts` leaves it, to a film, a person by the credit line, a second film by a poster deep in the
      grid, a second person by a cast member off the row's first view, and back through each to Explore with its filters
      and position. At 1280px by mouse and by keyboard, and at 390px by touch
    - Each landing: the link's place, its height within 2px, and focus
    - A refresh in the middle keeps the steps and opens at the top. A new tab has none and leads to the collection. The
      browser's own Back opens at the top
    - At 390×844 turned to 844×390, the link is wholly in view, or its top where it is taller than the room. A star
      pressed in the band at 1280px, with the window at 390px before "Back", gives way to the same person in the cast
      row
    - Shift+Tab up a person's page leaves each control clear of the top bar where the window has room
    - At 1280px, the name in a "Back" with a long label is no wider than 320px and ends in an ellipsis, and the link's
      accessible name is whole (`page-geometry.ts`)
    - It scans each page reached. Show the height check failing with the landing disconnected, then passing

- [ ] **3.7 Check the walk in a browser — R25, R31, R40**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `node scripts/stack-check.mjs e2e` with `back-steps`, `person-page`, `movie-detail`, `back-to-results`, `browse`,
      `library` and `legal-pages`, each as `e2e/<name>.spec.ts`

### **Phase 4:** The rest of the person's page

_Mode:_ `slice` — closes on the whole page, each part of it a place "Back" returns to.

_Exit criterion:_ `person-page.spec.ts` and `back-steps.spec.ts` pass in Chromium with the whole page: four widths for a
person with everything and for one with a single film, the 200-film grid drawing only its near rows, and returns to
"Known for", an opened biography and a filtered grid.

- [ ] **4.1 The biography opens and closes, with its credits under it — R2, R7, R9, R39**

    **Goal:** A long text leaves the screen to the films until it is asked for, and a visitor can always see where it
    came from.

    - [ ] **4.1.a Write tests in `frontend/src/components/person/__tests__/Biography.test.tsx`**
        - Cut at four lines with "Read more", then "Show less"; no button for a text that fits; line breaks kept; cut
          again on another person's page
        - "From Wikipedia, CC BY-SA", cut or whole: the link to a named article, encoded; the search for the person's
          name with none named; the license's address for each version; nothing with no credit
        - "More on TMDB" after a "·", and alone under the facts with no biography. Each link opens a new tab with
          `noopener noreferrer`, and its accessible name starts with its text and says what it opens in a new tab
        - Expect tests to FAIL initially

    - [ ] **4.1.b Implement `Biography.tsx` - tests should now PASS**
        - `FilmOverview`'s measuring, button and hold on focus move into a part both use; `FilmOverview.test.tsx` and
          `MovieDetail.overview.test.tsx` pass with no change
        - `TmdbLink` is gold with a mark for leaving the site, and these links are small and `on-muted`, so they are
          Chakra links of their own
        - Run `movie-detail.spec.ts`

- [ ] **4.2 Film titles in a whole biography are links — R8, R26, R31, R39**

    **Goal:** A film the text names by title and year is one press away, and no title leads to the wrong film.

    - [ ] **4.2.a Write tests**
        - `biographyLinks.test.ts`: a title with its year in parentheses; a year one away; the very year chosen over it;
          two that still fit, none; a title inside a longer one; part of a word, none; a title with characters a pattern
          would read, such as "(500) Days of Summer"; the first mention only; a film the page doesn't show, none
        - `Biography.test.tsx`: no link while the text is cut; a pressed title adds one step, with its place, film and
          top; its address keeps `from` and the filters, and leaves out `role`, `page` and `tmdb_page_start`.
          `PersonDetail.landing.test.tsx`: a landing in the biography opens it first
        - Expect tests to FAIL initially

    - [ ] **4.2.b Implement `biographyLinks.ts` and draw its links - tests should now PASS**
        - It splits the text into parts, so TMDB's words are drawn as they stand. The matching runs when the text or the
          films change, not on each draw: a person can have 600 films
        - The links are `TextLink`s in the text's color, with the place `biography`, and their addresses come from the
          rule cards and names share (2.5)

- [ ] **4.3 A row shows the films a person is best known for — R14, R18, R26, R31, R39**

    **Goal:** Someone with a long career is recognized at a glance, and Home's rows are as they were.

    - [ ] **4.3.a Write tests in `frontend/src/components/person/__tests__/KnownFor.test.tsx`**
        - The read's films in its order under an `h2` "Known for"; no section when there are none
        - Each film's line; none for a person whose only role is a crew one. Arrows from `md` with films on that side,
          and none on a phone
        - A pressed film adds one step whose place is the row, not the grid, which holds the same film
        - An arrow going out of reach passes focus to the first film wholly in view
        - `PosterScroller.test.tsx` passes unchanged, and gains a case for a line under each card
        - `PersonDetail.landing.test.tsx`: a landing in the row brings the film wholly into view at once
        - Expect tests to FAIL initially

    - [ ] **4.3.b Implement `KnownFor.tsx` - tests should now PASS**
        - `PosterScroller` gains what to draw under each card, and nothing else. The arrows are `rowArrowProps` with
          `useRowCardLayout`, as in `OrderedMovieRow`, but sit half-way down the card and not the card with its line
        - Focus uses 2.6's hook. The place is `known-for`
        - Run `home-watchlist` and `home-watchlist-panel`, whose rows are `PosterScroller`'s, each as
          `e2e/<name>.spec.ts`

- [ ] **4.4 A person with several roles has a filter — R17, R18, R19, R28, R39**

    **Goal:** A visitor sees only what someone directed, can send that view to another person, and takes it nowhere
    else.

    - [ ] **4.4.a Write tests in `PersonFilms.test.tsx` and `filmCaption.test.ts`**
        - "All", then the roles by number of films, in a group named "Role", each saying whether it is pressed; no
          filter for a person with one role
        - Choosing filters with no request and replaces the address; "All" takes the role out; an unknown value shows
          every film with "All" pressed; a refresh keeps it; the browser's Back leaves the page
        - Choosing keeps the steps behind the page and its place on the screen. No link to a film, person or collection
          has the role, and the "Back" that returns to the page does
        - After signing in from the page partway through a walk, the role is chosen and there are no steps
        - The lines under a filter: characters alone for Actor, with an empty line for none, and no line for a crew role
        - `PersonDetail.test.tsx`: a director with one small acting part, under a fifth of the directing, and a "Known
          for" row that holds released films they directed, reads "Director" alone in the header. The filter still
          offers Director and Actor, and choosing Actor narrows the grid and leaves "Known for" with the same films, in
          the same order, with the same lines
        - Expect tests to FAIL initially

    - [ ] **4.4.b Implement - tests should now PASS**
        - The navigation that sets the role passes the current state on, since a replace drops it otherwise
        - The buttons are `touchTarget`s. When wide they share the heading's line; on a phone they have the line under
          it

- [ ] **4.5 A signed-in visitor reads how many of the films they have seen — R20, R36, R39**

    **Goal:** The count never disagrees with the cards below it, except while a save is on its way.

    - [ ] **4.5.a Write tests in `PersonFilms.count.test.tsx`**
        - "Seen 1 of 3" becomes "Seen 2 of 3" once a mark is saved, with no request for the person. It follows the
          filter, and leaves out an upcoming film
        - An earlier save in the tab wins over a later read, as on the card. While a save is held, the card's Watched
          button is on and the count unchanged; after it fails, both are as they were. A logged viewing changes both
          once saved
        - Nothing when signed out, or when the filter leaves no released film
        - Expect tests to FAIL initially

    - [ ] **4.5.b Implement - tests should now PASS**
        - `useConfirmedMovieRecords` gives the confirmed records in the order `useUserMovieState` applies them on a
          card, so the last for a film counts, and the read's mark where there is none

- [ ] **4.6 ADR-069 and the documents say what was built — R42**

    **Goal:** Someone new can learn from the repository why a film is or isn't on a person's page, and which parts of it
    other pages share.

    - [ ] **4.6.a Write ADR-069, "Give Each Person a Page Built From Their Film Credits", reading `Proposed`**
        - It records the decisions the PRD's § 8 sends to it, with ADR-026 and ADR-053 named as the grounds of D23 and
          D24. It supersedes ADR-060 in part (people shown as text, and the people lists taking focus); ADR-060's Status
          line changes when this one is accepted, at 5.1, and keeps whatever still focus has added
        - Its body stands without this work's planning documents. If 069 has been taken on `main`, use the next free
          number

    - [ ] **4.6.b Update the documents**
        - `TECHNICAL-OVERVIEW.md`: the route, `PeopleService` in the key services, and the browser coverage, which
          `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` also describe. All three still say the people lists
          take focus and scroll with Right Arrow
        - `strategy-component-styling.md` and `TextLink`'s own comment: a link in the color of its text is `TextLink`
          with its color set. The strategy says otherwise in its examples and in its decision tree
        - `strategy-data-quality.md`: what a person's credits add to the rules, and the new files.
          `strategy-pagination.md`: the grid's shared part, with the measuring and row height it has now

    - [ ] **4.6.c Read the privacy policy, the terms and Home's signed-out note against what was built**
        - Any other statement that no longer holds stops the task and goes to the Owner

- [ ] **4.7 A browser shows the whole page at every width — R1, R2, R4, R5, R16, R19, R40**

    **Goal:** The page reads as finished for the fullest person and the emptiest, and a long list never shows a blank
    row.

    - [ ] **4.7.a Extend `person-page.spec.ts`**
        - A person with everything and one with a single film at 1280px, 800px, 390px and 360px: the sections in R2's
          order, the page no wider than the window, and no empty label, row or gap. Scans in both color modes at 1280px
          and 390px
        - The cut biography is four of its lines tall, and taller once opened, at 1280px and 390px
        - 200 films at 390px: fewer than 40 cards in the grid at the top, in the middle after the biography opens, and
          after a role is chosen, with every row in view drawn. Choosing the crew role every film has, and then All,
          leaves 20px between rows each time and changes the page's height to match

    - [ ] **4.7.b Extend `back-steps.spec.ts`**
        - Returns to a film in "Known for" beyond its first view, one in an opened biography, clear of the top bar, and
          one in a grid filtered to a role

- [ ] **4.8 The page is as quick for 600 films as for 30 — R19, R40**

    **Goal:** The longest careers are shown to cost a phone no more to draw or filter than an ordinary one.

    - By hand, and not in CI: a one-off `zz-measure-*.spec.ts`, not committed, serves two made-up people alike but for
      600 and 30 films, at 390px on a processor slowed four times
    - Their newest films, roles and "Known for" are the same. The role timed leaves out the films first on screen, so
      the grid's first row changes when it is chosen
    - Each run opens the page afresh. One time runs from the read's reply to the first frame in which "Films" shows its
      first films; the other from the press on the role to the first frame in which "Films" shows that role's first
      films. Both watch "Films" alone, since "Known for" holds some of the same films. Three runs each; the two medians
      are within 100 ms of each other in both
    - It runs on desktop-wsl, this project's timing machine, pinned with `--runner desktop-wsl` and with no other check
      there: `arc-offload status` before and after shows it. The machine, browser version, what each time starts and
      ends on, and every time are recorded here
    - A miss stops the task and goes to the Owner

- [ ] **4.9 Check the whole page in a browser — R1, R31, R40**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `node scripts/stack-check.mjs e2e` with `person-page`, `back-steps`, `movie-detail`, `card-sizes`,
      `back-to-results`, `home-watchlist`, `phone-width` and `page-width`, each as `e2e/<name>.spec.ts`
    - `back-steps.spec.ts` once each with `--browser=webkit` and `--browser=firefox`, straight after `e2e`

### **Phase 5:** Verification

- [ ] **5.1 Verify the work** (load `archive-completed.md` § 1: criteria validation and verification review, for
  criteria 1 to 15)
    - Criterion 16 stays open for 5.2, as the PRD groups it; it doesn't stop this task
    - Before criterion 15 is checked, ADR-069 and ADR-070 are set to `Accepted`, ADR-060's Status line is changed, and
      the privacy policy gets that day as its effective date
    - From here the closing workflow goes on at `archive-completed.md` § 1b. If the merge falls on a later day, the last
      commit before it corrects the policy's date

- [ ] **5.2 Prove criterion 16 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** Real people, with TMDB's own credits and biographies, are shown to read as the PRD says they do.

## Implementation Notes

- **Rules counted on real data.** The scripts that counted the draft's numbers, and the TMDB responses they ran over,
  are kept with this work's notes outside the repository. They are a check on 1.1 to 1.3 and never a source for test
  data, which is made up. Where they differ from the PRD, the PRD wins
- **Who else reads the navigation state:** `useScrollPersistence` and `useMeasuredLibrary` (`restoreScroll`),
  `EntryDialogHost` (`normalizedFrom`) and `Login`. None is on a film's or a person's page but `EntryDialogHost`, which
  only asks whether the state is its own
- **Synthetic geometry** in `frontend/tests/helpers/` (`measuredCollectionGeometry.ts`, `viewport.ts`) supplies sizes to
  jsdom, which lays nothing out, and 2.3 teaches it to move the grid down the page. Whether a landing is within 2px, a
  ring is whole or a name fits is a browser's to show
- **Shared with work in flight.** Still focus (`technical/still-focus`): `MovieListItemSchema`, the generated types, the
  film page read's limit and its tests, `PrivacyPolicy`, ADR-060's Status, `catalogue.ts` and the browser coverage. The
  phone's bottom bar: the grid's distance from the top (2.3), which it uses if it is built second, and the scroll
  margins (2.1), which its own replace. `node scripts/worktree.mjs overlap` shows what each has changed
- **Spec changes ride the task that breaks them,** and so do the page tests that check what it changes (2.5, 2.6). A
  later task's spec runs beside the earlier ones
- **One Playwright run at a time** in a checkout: two write to the same results folder, and both fail
- **A new test that passes before its code,** such as "adds no step" (3.1) or "none when signed out" (4.5), is shown
  failing against a narrow, wrong version of the rule, which is then restored
- **Comments and docstrings** say what the code does, in this repository's lowercase style, with no task, requirement or
  document names. Endpoint and schema docstrings are published, and keep sentence case

---

## Success Criteria

**Implemented** criteria are checked before the merge, and **proven live** on staging once the change has merged, with
its evidence recorded before the work is archived.

### Implemented

- [ ] 1. **Which films.** Server tests over made-up credits show each row of R10's table, a film with only a producer's
  credit left out, an adult and a softcore film left out, a film with no votes kept, R12's three cases each with a near
  miss that stays ("Selfridge", "The Archivist", "Self" in a drama), a documentary kept for its director when their part
  as themselves is dropped, and one entry for a film with three credits. (R10 to R13)
- [ ] 2. **Best known.** Server tests show a film the person directed ahead of one with more votes and a small part in
  it, an upcoming film and an uncredited part absent from the row and present in the grid, a film with a part billed
  first and another billed tenth counted whole, one whose first-billed part is uncredited counted a quarter by its
  credited tenth, a film with no votes last in the row, no row at 12 films and one at 13, and the header's roles with a
  minor one left out, a tie settled, and a person whose films have no votes. (R14, R15)
- [ ] 3. **The Wikipedia credit.** Server tests show every form in R9's table, its variants, a text with two credits, a
  version 3.0 license, and a biography with no credit returned unchanged. (R9)
- [ ] 4. **The read.** Tests show one TMDB request for a person, each of R34's statuses with no TMDB text in it, 429
  with `Retry-After` past the limit on a counter no other read shares, and a visitor's marks on their own read and not
  on another user's or a signed-out one. Component tests show an open page asking again when the visitor signs in or
  out, one opened after that showing none of the marks of whoever was there before, and marking a film asking for
  nothing. (R33 to R36)
- [ ] 5. **Every name opens its page.** In `movie-detail.spec.ts`, each name in the credit line, the band and both rows
  is a link to that person's page, each person in a row is one Tab stop with a whole focus ring, and the lines show the
  same names and counts as before. (R21 to R23, R41)
- [ ] 6. **The rows' focus.** At 1280px, an arrow reached by Tab that goes out of reach hands focus to the first person
  wholly in view, and the row doesn't move. Narrowing to 390px does the same. (R24)
- [ ] 7. **The page.** At 1280px, 800px, 390px and 360px the person's page shows its sections in R2's order and is no
  wider than the window. Every film is a card in the grid, with the visitor's marks. With one film, no photo and no
  biography it has no empty label, row or gap, and with no films it says "No films to show." The scans pass in both
  color modes with no baseline entry. (R1 to R7, R16, R40)
- [ ] 8. **The biography.** Tests show it cut at four lines with no link in it, and whole with a link at the first dated
  mention of a film the page shows, none for a film it doesn't, the very year chosen over the next, and none where two
  fit. (R7, R8)
- [ ] 9. **The filter.** Tests show a role filtering the grid with no request, its address kept through a refresh, an
  unknown value showing every film, the browser's Back leaving the page, the role in no link to a film, a person or a
  collection but the "Back" that returns to it, and, after signing in from the page partway through a walk, the role
  still chosen and no steps left. Captions match R18 in each case. (R17, R18)
- [ ] 10. **The count.** Tests show "Seen 1 of 3" become "Seen 2 of 3" as a film is marked in the grid, follow the
  filter, leave out an upcoming film, agree with the cards where an earlier save in the tab and a later read differ,
  stay as it was while a pressed mark's save is held and when it fails, with the card's Watched button on at once and
  off again after the failure, change along with that button once a logged viewing is saved, and not show when signed
  out. (R20)
- [ ] 11. **The grid.** With 200 films at 390px, the page holds fewer than 40 film cards in the grid at any time. Every
  row in view is drawn after the biography opens with the page scrolled, and after a role is chosen. Choosing a crew
  role that has every film, and then All again, leaves 20px between rows each time, and changes the page's height to
  match. Explore's grid tests pass unchanged. (R18, R19)
- [ ] 12. **Speed.** In the comparison R40 describes, the median of three runs with 600 films is within 100 ms of that
  with 30, both from the read's reply to the first films drawn and from a press on a role to its films drawn. (Goal 8,
  R19)
- [ ] 13. **Back.** In a browser spec, a walk from a filtered Explore to a film, a person, a second film, and back by
  "Back" each time returns to the person at the poster pressed and to the first film at the name pressed, each within
  2px of its old height and with focus, then to Explore with its filters and position. It does so from "Known for", the
  grid, an opened biography, the credit line and the cast row, and from a person's page filtered to a role. It passes in
  Chromium, and once each in WebKit and Firefox. (R25 to R31)
- [ ] 14. **Back's edges.** Tests show a refresh in the middle of a walk keeping the steps and opening at the top, a new
  tab with no steps leading to the collection, a link gone from a narrower page giving way to another to the same
  person, a turned phone landing with the link wholly in view, a biography link landing clear of the top bar, Shift+Tab
  up a person's page leaving each control clear of it where the window has room, an image that fails after landing
  causing no second landing, "Back" leading the same way from the loading and error states, and no landing once a
  visitor has moved focus, to the loading state's back link or to the footer. (R1, R3, R27, R29 to R32)
- [ ] 15. **The documents.** The two ADRs are among the numbered ADRs, ADR-060's Status names ADR-069, the privacy
  policy counts person pages, lists the steps with any search text in them, says what reopening a closed tab or
  restoring the last session can bring back, and has a new effective date, and R42's documents describe what merged.
  (R37, R42)

### Proven live

- [ ] 16. **On staging after the merge,** at 1280px and on a phone: Greta Gerwig's page, opened from _Barbie_'s credit
  line, has _Barbie_, _Lady Bird_ and _Little Women_ first in "Known for", and reads "Writer, Director, Actor". Martin
  Scorsese's films number in the tens and not the hundreds. A biography from Wikipedia links its article. A person with
  several hundred films opens, filters and scrolls without a blank row. A walk of film, person, film returns by "Back"
  to each link pressed. The privacy policy there gives the date of the merge. (Goals 1 to 8)
