# Task List: Person Pages

**PRD:** `prd-person-pages.md`
**Created:** 2026-12-21
**Branch:** `technical/person-pages`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-22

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

- [x] **1.1 A biography's credit to Wikipedia is found and taken out — R9, R38**

    **Goal:** Every form of the credit TMDB uses gives the article and license to name, and leaves the rest of the text
    as TMDB sent it.

    - [x] **1.1.a Write tests in `backend/apps/movie/tests/unit/services/test_wikipedia_credit.py`**
        - Every form in R9's table with each kind of gap before it, the article's name in each place the word "article"
          can take, two credits together, both licenses, and the blanks at either end
        - Left alone: a sentence that only ends in "Wikipedia" too, as in "founded a rival to Wikipedia."; the forms
          with no article count only after the end of a sentence or a line. An article's own closing period stays
          ("Ada Marlow Jr.")

    - [x] **1.1.b Implement `backend/apps/movie/services/wikipedia_credit.py` - tests should now PASS**
        - `split_wikipedia_credit` gives the text without its credit, and a `WikipediaCredit` (`article` or `None`, and
          `license_version`) or `None`. The browser builds the addresses (4.1)
        - Checked over the draft's saved biographies: it takes out all 258 credits, with the articles and licenses the
          draft counted, and changes none of the other 474

- [x] **1.2 A person's credits become their films — R10, R11, R12, R13, R38**

    **Goal:** The films, roles and characters a visitor sees are the ones the PRD's rules choose, each with a test at
    its edge.

    - [x] **1.2.a Write tests in `backend/apps/movie/tests/unit/services/test_person_films.py`**
        - Every rule in R10 to R13 with a near miss that stays, over made-up credits and a real blacklist row, and which
          replies R34 accepts and refuses

    - [x] **1.2.b Implement - tests should now PASS**
        - `TMDBPersonDetail` and its credit models read the reply strictly, so a value of the wrong type fails it, and
          null genres become an empty list
        - `build_person_films` in `backend/apps/movie/services/person_films.py` gives each film its list item, roles,
          characters and `released`, and keeps the credits that counted for 1.3. "Today" is passed in
        - A comment there and one on `crewJobs` in `filmCredits.ts` name each other
        - Checked over the draft's 1,113 saved people: the same 38,517 films and roles as the draft's own count

- [x] **1.3 The films' votes choose the best known and the header's roles — R14, R15, R38**

    **Goal:** The row leads with the films a reader would name, and the header with the work the person is known for,
    whichever way their votes fall.

    - [x] **1.3.a Add tests to `test_person_films.py`**
        - Every rule and tie in R14 and R15

    - [x] **1.3.b Implement in `person_films.py` - tests should now PASS**
        - `known_for_ids` and `header_roles` weigh a credit in one place, in whole quarter-votes, so a tie is exact
        - Over the saved people, both agree with the draft's count but where films or roles tie, which R14 and R15 settle

- [x] **1.4 The read answers with the person, their films and the visitor's marks — R33, R34, R35, R38**

    **Goal:** One request to TMDB gives a page all it needs, no one gets another visitor's marks, and nothing of TMDB's
    errors reaches the client.

    - [x] **1.4.a Write tests in `backend/apps/movie/tests/integration/api/`**
        - `test_person_detail.py`: the whole reply, its one TMDB request, a person with nothing optional, marks by
          visitor, `released` on each side of midnight UTC, and R34's failures with none of TMDB's text
        - `test_person_limits.py`: the limit by address and by account, on a counter the film reads don't share
        - `/api/people/{id}` is in both lists in `test_upstream_failures.py`

    - [x] **1.4.b Implement - tests should now PASS**
        - `GET /api/people/{person_id}` calls `PeopleService.get_person` and answers with `PersonDetailSchema`, whose
          films are `PersonFilmSchema`. A missing biography is an empty text, as a film's missing overview is
        - `MovieEnrichmentService` and its helpers keep the type of the list item they are given

    - [x] **1.4.c Regenerate `frontend/openapi.json` and `frontend/src/types/api.ts`**

### **Phase 2:** A name on a film's page opens that person's page

_Mode:_ `slice` — closes on a visitor going from any name on a film to that person's films.

_Exit criterion:_ `person-page.spec.ts` passes in Chromium: a film opened from Explore leads by a name in its credit
line, its credits band and each people row to that person's page, whose grid opens another film.

- [x] **2.1 `/person/:id` opens a page in the film page's states — R1, R2, R3, R36, R39**

    **Goal:** Any address for a person, right or wrong, gives a page with one heading and a way back, and a second
    person starts afresh.

    - [x] **2.1.a Write tests in `frontend/src/pages/person/__tests__/PersonDetail.test.tsx`**
        - Each state with its one heading, focus passed between their back links, the start at the top for another person
          and not for a second address of the same one, and a new read after signing in or out with none of the earlier
          marks
        - `frontend/tests/mocks/personData.ts` holds a made-up person, typed by the generated schema. `/person/:id` joins
          the routes without the page container in `AppLayout.test.tsx`

    - [x] **2.1.b Move what `MovieDetail` does between its states into a shared hook**
        - `useDetailPageState` (`components/layout/`). The film page's suites pass unedited, and so does
          `movie-detail.spec.ts`

    - [x] **2.1.c Implement the route and page - tests should now PASS**
        - `ROUTES.PERSON_DETAIL`, a lazy route, and `personDetailQuery`. `PersonDetail` reads, and
          `components/person/PersonPage.tsx` draws the states and the page, with its scroll margins
        - An ID that isn't a whole number fails without a request

- [x] **2.2 The header says who the person is — R4, R5, R6, R39**

    **Goal:** Whatever TMDB lacks for a person, the header shows what there is, with no empty label, line or gap.

    - [x] **2.2.a Write tests in `frontend/src/components/person/__tests__/PersonHeader.test.tsx`**
        - The roles in order, each form of "Born", "Died", and each line's absence; the photo, the initials without one
          or after a failure, and a new path tried again; dates read as calendar dates in a time zone behind UTC

    - [x] **2.2.b Implement `components/person/PersonHeader.tsx` - tests should now PASS**
        - The initials' rule moved to `lib/getInitials.ts`, and the six roles' names sit in `personRoleNames.ts`. The
          biography joins the header's grid in 4.1

- [x] **2.3 Explore's grid draws its rows through a part the person's page can share — R19, R39**

    **Goal:** One piece of code decides which rows are drawn and where, Explore looks and pages as before, and a caller
    can put a line under each card.

    - [x] **2.3.a Write tests in `frontend/src/components/movie/collection/shared/__tests__/CardGrid.test.tsx`**
        - With 200 films: only the rows near the window, at the top and further down; a 20px line under each card added
          and taken away; and the rows in view after something above the grid grows. The last two were seen failing
          without the rule each covers
        - `measuredCollectionGeometry` can place the grid lower and report the page's new height. Its defaults are
          unchanged

    - [x] **2.3.b Implement `CardGrid.tsx` and use it in `VirtualizedMovieGrid` - tests should now PASS**
        - It takes the films, `source`, `query`, `underCard` (its height and what to draw), `loading` and
          `initialOffset`, and reports its rows through `onRowsChange` from a layout effect, which paging and the return
          to a saved position read
        - It watches the page's body, so a change above it measures its distance from the top again
        - Explore's two grid suites pass unedited, and so do the nine browser specs that cover it: `card-sizes`,
          `back-to-results`, `refused-page-paging`, `filter-row`, `filter-drawer`, `card-layout`, `card-placeholder`,
          `card-title` and `browse`

- [x] **2.4 Every film shows in the grid, with a line for what the person did — R16, R18, R19, R39**

    **Goal:** A visitor sees all of a person's films as the app's usual cards, can mark them in place, and reads each
    one's part without opening it.

    - [x] **2.4.a Write tests in `frontend/src/components/person/__tests__/`**
        - `filmCaption.test.ts`: every form of the line, and none for a person whose only role is a crew one
        - `PersonFilms.test.tsx`: every film a card under "Films", a mark that shows in place and takes no film away or
          reads the person again, and "No films to show."

    - [x] **2.4.b Implement `filmCaption.ts` and `PersonFilms.tsx` - tests should now PASS**
        - The lines go by the roles on all the person's films, since the header can leave a small one out

- [x] **2.5 Names in the credit lines are links — R21, R22, R28, R39, R41**

    **Goal:** Each director, writer and star opens their page, and the lines show the same names and counts as before.

    - [x] **2.5.a Write tests**
        - `PersonName.test.tsx`, `FilmCreditLines.test.tsx`, `MovieDetail.glance.test.tsx` and
          `MovieDetail.credits.test.tsx`: names in the credit line and band are links to their pages, in the text's color,
          with the comma outside, and the rows' names are still text. The tests that a name is plain text are gone, with
          the check that no link leads to a person, which could never fail
        - `PersonName.test.tsx`, `MovieCard.test.tsx` and `BackToCollectionLink.test.tsx`: no address passes on `role`

    - [x] **2.5.b Implement - tests should now PASS**
        - `PersonName` is a `TextLink` with its color set. `PersonCard` writes the name as plain text until 2.6
        - Cards and names share `detailLinkQuery` (`lib/detailLinkQuery.ts`), which leaves out `role`, `page` and
          `tmdb_page_start`
        - `movie-detail.spec.ts` finds the names as links, with its checks of which names fit unchanged. It and
          `back-to-results.spec.ts` pass

- [x] **2.6 Each person in the cast and crew rows is one link, and the rows hand on focus — R21, R23, R24, R39, R41**

    **Goal:** A press anywhere on a person opens their page, the keyboard meets each person once, and no arrow leaves
    focus lost or moves the row under the visitor.

    - [x] **2.6.a Write tests in `PersonCard.test.tsx` and `PeopleRow.test.tsx`**
        - One link for each person, named by the name alone, with the character or jobs inside it as its description; the
          list is no Tab stop; and both of an arrow's hand-ons, with none once the visitor has moved focus
        - `MovieDetail.credits.test.tsx` and `MovieDetail.glance.test.tsx` find the cast and crew as links
        - `movie-detail.spec.ts`: one whole ring and one Tab stop each, a person off the row's edge brought into view by
          focus, and the hand-on at the row's end and on narrowing to 390px with the row's position unchanged

    - [x] **2.6.b Implement - tests should now PASS**
        - `PersonCard` is one `PersonName`, underlined on hover and keyboard focus. The list is taken out of the Tab
          order by name, since Firefox adds any scrolling list to it (found by 3.6)
        - `useRowItemFocus`, beside `usePosterScroll`, waits until the row stops, focuses without moving it, and brings
          the link clear of the top bar where the window has moved. It takes how to find the link in an item (4.3)
        - `movie-detail.spec.ts`, `page-width.spec.ts` and `phone-width.spec.ts` pass

- [x] **2.7 The browser specs meet a made-up person — R40**

    **Goal:** Later specs have people whose data the server could have sent, and the page is scanned from its first day.

    - [x] **2.7.a Serve people in `frontend/e2e/`**
        - `person-catalogue.ts` has everyone `fullMovieDetail` names, under the same names, and `catalogueResponse`
          answers `/api/people/{id}` from it. Each person's films, roles and "Known for" are worked out from the films'
          own casts and crews by the server's rules, so a person and the film they lead to agree
        - Three people for the specs to come: Imani Cole, with every part of the page and ten films in "Known for";
          Maximiliano Fernández de la Fuente Villalobos, who directed 200 films and has a part in one; and Nell Voss,
          with one film and no photo or biography
        - `film-images.ts` serves `h632`. `scanPage` names the route `/person/:id`, which has no baseline entry

    - [x] **2.7.b Write `person-page.spec.ts`: from Explore to a film, by a name in each place to that person, and by a
      poster to another film**
        - At 1280px with a mouse and the keyboard, and at 390px by touch, where the band isn't shown. A press in the
          rows is on the character or the job. It scans each page reached, and skips staging
        - Seen failing with each name's address changed

- [x] **2.8 Check the way from a film to a person in a browser — R21, R40, R41**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `person-page`, `movie-detail`, `page-width` and `phone-width` passed together in Chromium: 41 tests, 11 of them
      the walk from Explore through each name

### **Phase 3:** "Back" returns to the link that was pressed

_Mode:_ `slice` — closes on a walk of film, person, film retraced to each link.

_Exit criterion:_ `back-steps.spec.ts` passes in Chromium: a walk from a filtered Explore through a film, a person and a
second film returns by "Back" to each link pressed, within 2px of its old height and with focus, then to Explore as it
was.

- [x] **3.1 A press on a name or a film records where it was — R26, R27, R28, R39**

    **Goal:** The page a visitor opens knows every page behind it and the exact link that led on, and nothing else in
    the app behaves differently.

    - [x] **3.1.a Settle the steps' shape in `frontend/src/components/navigation/backSteps.ts`, with tests**
        - The navigation state holds `steps`, oldest first, and at most one `landing`. A step is the page's `address`
          with its query, its `name`, the `link` pressed (`place` and the `id` it leads to) and the link's `top` in the
          window. A landing is a step's `link` and `top`
        - `readBackState` takes `unknown`, and gives no steps when any part of the state can't be read

    - [x] **3.1.b Write tests of the press, in `stepLinks.test.tsx`**
        - A name in each of the film page's places, and a film in the person's grid, adds one step to those already
          there, by click and by Enter
        - A press with a modifier or the middle button is left to the browser. A film chosen from the search
          suggestions, and a card in Explore, adds none. Each was seen failing against a rule that lets it through
        - `renderWithRoutes` takes history entries with a state

    - [x] **3.1.c Implement - tests should now PASS**
        - `useBackStepLink` reads the page's name and the link's place from two contexts the pages provide, records the
          step as the link is pressed, and gives the marks a landing finds it by. Outside those pages it gives nothing,
          so every other link stays as it is
        - `PersonName` and `MovieCardTitle` use it. The card's press still closes its title first
        - `card-title`, `back-to-results`, `search-suggestions` and `movie-detail` pass

- [x] **3.2 "Back" leads through the steps, then to the collection — R25, R27, R28, R29, R30, R39**

    **Goal:** From any state of either page, "Back" names and opens the page the visitor came through, and a visit with
    no steps works as it does today.

    - [x] **3.2.a Write tests in `BackToCollectionLink.test.tsx`**
        - "Back to {name}" for the last step, opening its address with the steps before it and the landing; then the one
          before; then the collection the address names, with `restoreScroll`
        - A state it can't read counts as none, and the tests of a visit with no steps pass unedited
        - The same from the loading, not-found and error states of both pages
        - From `lg` a long name is cut, and the accessible name is whole. 3.6 measures it in a browser

    - [x] **3.2.b Implement - tests should now PASS**
        - The link reads the navigation state itself, so `DetailPageState`, `FilmDetail` and the person's page pass
          nothing new. From `lg` the place's name is at most 320px wide (`layout-back-link-label`), with an ellipsis
        - `back-to-results` and `movie-detail` pass

- [x] **3.3 A film's page lands on the name that was pressed — R30, R31, R32, R39**

    **Goal:** Returning to a film puts the visitor's eyes and focus where they left them, once, and never takes focus
    from someone who has moved on.

    - [x] **3.3.a Write tests in `frontend/src/pages/movie/__tests__/MovieDetail.landing.test.tsx`**
        - The landing leaves the state as the page opens, loaded or not, and the steps stay
        - A name in each place gets focus at its height, or just inside the window by its scroll margins. A person in the
          cast or crew row is brought wholly into view at once
        - The first other link to the same person stands in for one that is gone; with none, the page opens at its top
        - Focus the visitor has put anywhere by then stays, and the page doesn't move. A poster that fails afterwards, or
          a second address for the same film, moves nothing

    - [x] **3.3.b Implement a landing hook that both pages use - tests should now PASS**
        - `useDetailLanding`, which `useDetailPageState` calls in place of its start at the top. An effect takes the
          landing out with a replace that keeps the steps, and only when there is one, since a replace closes an entry
          dialog
        - It lands in the first frame after the page is ready, once the credit lines have dropped the names that don't
          fit. It finds the link by the marks 3.1 gives it
        - `usePosterScroll` gives each row a move with no animation; `reveal` keeps its glide for its callers
        - `movie-detail`, `home-watchlist` and `list-order` pass

- [x] **3.4 A person's page lands on the film that was pressed in its grid — R19, R31, R32, R39**

    **Goal:** A film far down a long list is drawn, at its old height and in focus, though its row wasn't drawn when the
    page opened.

    - [x] **3.4.a Write tests in `CardGrid.test.tsx` and `PersonDetail.landing.test.tsx`**
        - `CardGrid` brings the row of a given film to a given height in the window, and draws it
        - The page lands on a film in the last rows of 200, with focus on its poster, also when the film's own link was
          in a row that has gone

    - [x] **3.4.b Implement - tests should now PASS**
        - `CardGrid`'s ref has one method, `scrollToFilm`, which works out the row's place from its own row height and
          distance from the top once both are measured
        - The person's page gives the landing hook a way to draw a link that isn't drawn yet. The hook then finds the link
          and finishes as it does on a film's page
        - Focus passed between the states' back links no longer scrolls the page
        - `movie-detail`, `browse` and `back-to-results` pass

- [x] **3.5 ADR-070 and the privacy policy say what "Back" keeps — R37, R42**

    **Goal:** A reader of the policy knows their steps stay in the browser and how they can come back, and a developer
    knows why they aren't in the address.

    - [x] **3.5.a Write ADR-070, "Retrace Steps Between Films and People", reading `Proposed`**
        - It records D21 and D22, with the alternatives they were chosen over

    - [x] **3.5.b Change `PrivacyPolicy.tsx`, its tests first**
        - The counted requests include person pages; the list of what the browser keeps includes the films and people a
          visitor came through; and one sentence under it says a reopened tab or restored session can bring back what is
          kept until the tab closes
        - The same sentence of counted requests names film pages, which still focus added
        - The effective date was set at 5.1. `legal-pages.spec.ts` passes

- [x] **3.6 A browser walks there and back — R40**

    **Goal:** Real layout, scrolling and focus are held to the 2px the PRD asks for, not only their arithmetic.

    - `frontend/e2e/back-steps.spec.ts`, on the local target: from a filtered, scrolled Explore to a film, a person by
      the credit line, a second film deep in the grid and a second person off the cast row's first view, then back
      through each. At 1280px by mouse and by keyboard, and at 390px by touch
    - Each landing: the link's place, its height within 2px, and focus. With the landing disconnected, the height check
      failed by 505px and 763px
    - Cases of their own: a refresh, a new tab, the browser's own Back, the loading and error states, a turned phone, a
      star from the band given way to the cast row, Shift+Tab up a person's page, and a label cut at 320px
    - Explore is filtered by genre. A filter by year opens the advanced drawer over the first posters, where nobody
      could press them

- [x] **3.7 Check the walk in a browser — R25, R31, R40**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `back-steps`, `person-page`, `movie-detail`, `back-to-results`, `browse`, `library` and `legal-pages` passed in
      Chromium, in one run with 4.9's: 116 tests over eleven specs

### **Phase 4:** The rest of the person's page

_Mode:_ `slice` — closes on the whole page, each part of it a place "Back" returns to.

_Exit criterion:_ `person-page.spec.ts` and `back-steps.spec.ts` pass in Chromium with the whole page: four widths for a
person with everything and for one with a single film, the 200-film grid drawing only its near rows, and returns to
"Known for", an opened biography and a filtered grid.

- [x] **4.1 The biography opens and closes, with its credits under it — R2, R7, R9, R39**

    **Goal:** A long text leaves the screen to the films until it is asked for, and a visitor can always see where it
    came from.

    - [x] **4.1.a Write tests in `frontend/src/components/person/__tests__/Biography.test.tsx`**
        - The cut and the button, line breaks kept, and another person's text cut again; the credit's links with and
          without a named article, for each license, cut or whole; and "More on TMDB" beside it, alone and with no
          biography

    - [x] **4.1.b Implement `Biography.tsx` - tests should now PASS**
        - `CollapsibleText` (`components/core/`) holds the measuring, the button and the hold on focus for
          `FilmOverview` and the biography. The overview's suites pass unedited, and so does `movie-detail.spec.ts`

- [x] **4.2 Film titles in a whole biography are links — R8, R26, R31, R39**

    **Goal:** A film the text names by title and year is one press away, and no title leads to the wrong film.

    - [x] **4.2.a Write tests**
        - `biographyLinks.test.ts`: every rule for which title links and to which film, with a near miss for each
        - `Biography.test.tsx`: no link while the text is cut; a pressed title adds one step, with its place, film and
          top; its address keeps `from` and the filters, and leaves out `role`, `page` and `tmdb_page_start`

    - [x] **4.2.b Implement `biographyLinks.ts` and draw its links - tests should now PASS**
        - It splits the text into parts, so TMDB's words are drawn as they stand, and keeps the last split for a person's
          films. Over 732 saved biographies it changed no text, and took 8 ms at most
        - `CollapsibleText` draws the linked text only while none of it is cut
        - The links are `TextLink`s in the text's color, with the place `biography`, and their addresses come from the
          rule cards and names share (2.5)

    - [x] **4.2.c Open the biography for a landing in it, its test in `PersonDetail.landing.test.tsx` first**
        - `CollapsibleText`'s ref opens a cut text and draws its links at once, for the landing hook to find. A text that
          needs no opening is left as it is

- [x] **4.3 A row shows the films a person is best known for — R14, R18, R26, R31, R39**

    **Goal:** Someone with a long career is recognized at a glance, and Home's rows are as they were.

    - [x] **4.3.a Write tests in `frontend/src/components/person/__tests__/KnownFor.test.tsx`**
        - The read's films in its order under an `h2` "Known for", each with its line; no section when there are none,
          and no line for a person whose only role is a crew one
        - Arrows from `md` with films on that side, and none on a phone. An arrow going out of reach passes focus to the
          first film wholly in view
        - A pressed film adds one step whose place is the row, not the grid, which holds the same film
        - `PosterScroller.test.tsx` passes unedited, and gains a case for a line under each card

    - [x] **4.3.b Implement `KnownFor.tsx` - tests should now PASS**
        - `PosterScroller` gains what to draw under each card, and nothing else. The arrows are `rowArrowProps` with
          `useRowCardLayout`, as in `OrderedMovieRow`, but sit half-way down the card and not the card with its line
        - The row and the grid share the line's look (`FilmCreditLine`). Focus uses 2.6's hook
        - `home-watchlist` and `home-watchlist-panel`, whose rows are `PosterScroller`'s, pass

    - [x] **4.3.c Land in the row, with its test in `PersonDetail.landing.test.tsx`**
        - The film is brought wholly into view at once, by the move 3.3 gives every row. The test was seen failing with
          that move disconnected

- [x] **4.4 A person with several roles has a filter — R17, R18, R19, R28, R39**

    **Goal:** A visitor sees only what someone directed, can send that view to another person, and takes it nowhere
    else.

    - [x] **4.4.a Write tests in `PersonFilms.test.tsx` and `filmCaption.test.ts`**
        - "All", then the roles by number of films, each saying whether it is pressed; no filter for a person with one
          role
        - Choosing filters with no request and replaces the address, and "All" takes the role out; an unknown value shows
          every film; a fresh address keeps the role; the browser's Back leaves the page
        - Choosing passes on the navigation state and keeps the place on the screen. No link to a film, person or
          collection has the role, and the sign-in link does
        - The lines under a filter: characters alone for Actor, with an empty line for none, and no line for a crew role

    - [x] **4.4.b Implement - tests should now PASS**
        - The navigation that sets the role passes the current state on, since a replace drops it otherwise
        - The buttons are `touchTarget`s. When wide they share the heading's line; on a phone they have the line under
          it

    - [x] **4.4.c Add the tests that need the steps (3.2) and "Known for" (4.3)**
        - `PersonDetail.walk.test.tsx`, over the whole app: the "Back" that returns to the page has the role and the steps
          before it; after signing in from the page partway through a walk, the role is chosen and there are no steps.
          Both were seen failing with the state dropped as a role is chosen. `startAt` takes a navigation state
        - `PersonDetail.test.tsx` has a director with one small acting part: "Director" alone in the header, both roles
          in the filter, and "Known for" unchanged when Actor is chosen (added with 4.3)

- [x] **4.5 A signed-in visitor reads how many of the films they have seen — R20, R36, R39**

    **Goal:** The count never disagrees with the cards below it, except while a save is on its way.

    - [x] **4.5.a Write tests in `PersonFilms.count.test.tsx`**
        - The count changes once a mark or a logged viewing is saved, with no request for the person; stays while a save
          is held and after it fails; follows the filter; and leaves out an upcoming film
        - An earlier save in the tab wins over a later read, on the card and in the count
        - Nothing when signed out, or when the filter leaves no released film; both were seen failing against a count
          that always shows

    - [x] **4.5.b Implement - tests should now PASS**
        - `useConfirmedMovieRecords` gives the confirmed records in the order `useUserMovieState` applies them on a
          card, so the last for a film counts, and the read's mark where there is none

- [x] **4.6 ADR-069 and the documents say what was built — R42**

    **Goal:** Someone new can learn from the repository why a film is or isn't on a person's page, and which parts of it
    other pages share.

    - [x] **4.6.a Write ADR-069, "Give Each Person a Page Built From Their Film Credits", reading `Proposed`**
        - It records the decisions the PRD's § 8 sends to it, with ADR-026 and ADR-053 named as the grounds of D23 and
          D24. It supersedes ADR-060 in part (people shown as text, and the people lists taking focus), and ADR-060's
          Status names it beside ADR-064

    - [x] **4.6.b Update the documents**
        - `TECHNICAL-OVERVIEW.md` has the route and `PeopleService`; `strategy-service-layer.md` says what that service
          reads now
        - `strategy-component-styling.md` and `TextLink`'s own comment: a link in the color of its text is `TextLink`
          with its color set
        - `strategy-data-quality.md` has what a person's credits add to the rules, and the new files.
          `strategy-pagination.md` has `CardGrid`, with the measuring and row height it has now

    - [x] **4.6.c Read the privacy policy, the terms and Home's signed-out note against what was built**
        - The policy, as 3.5 left it, and Home's note hold. Section 6 of the terms put every biography under TMDB's
          terms, so it now says a biography marked as Wikipedia's is under the license named beside it (R37, amended),
          its test first. `legal-pages.spec.ts` passes

    - [x] **4.6.d Update the three accounts of browser coverage**
        - `TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` describe the two new
          specs, and say each person in the cast and crew rows takes focus where they said the lists did

- [x] **4.7 A browser shows the whole page at every width — R1, R2, R4, R5, R16, R19, R40**

    **Goal:** The page reads as finished for the fullest person and the emptiest, and a long list never shows a blank
    row.

    - [x] **4.7.a Extend `person-page.spec.ts`**
        - A person with everything and one with a single film at 1280px, 800px, 390px and 360px: the sections in R2's
          order, their sizes and gaps, and the page no wider than the window. Scans in both color modes at 1280px and
          390px
        - The cut biography is four of its lines tall with no link in it, and taller with its link once opened
        - 200 films at 390px: fewer than 40 cards with every row in view drawn, at the top, in the middle after the
          biography opens, and after a role is chosen. The crew role every film has, and then All, leave 20px between
          rows and change the page's height by 20px a row

    - [x] **4.7.b Extend `back-steps.spec.ts`**
        - Returns to a film in "Known for" beyond its first view, one in an opened biography, clear of the top bar, and
          one in a grid filtered to a role

- [x] **4.8 The page is as quick for 600 films as for 30 — R19, R40**

    **Goal:** The longest careers are shown to cost a phone no more to draw or filter than an ordinary one.

    - A one-off spec, not committed, served two made-up people alike but for 600 and 30 films, at 390×844 with touch, on
      a processor slowed four times. Their newest films, roles and "Known for" were the same, and the role timed leaves
      out the eight newest films
    - It ran on desktop-wsl in Chromium 156.0.8078.4, on a development stack, after one uncounted visit, the two people
      taking turns. The run (`0433d4f9`) waited for another job there to end, then held every slot on the machine until
      it finished, and the machine was free after it
    - **Opened:** from the end of the read's reply to the first frame with the newest film in "Films". 600 films: 638,
      590 and 558 ms, median 590. 30 films: 554, 596 and 647 ms, median 596
    - **Filtered:** from the press on the role to the first frame with that role's newest film in "Films". 600 films:
      576, 603 and 583 ms, median 583. 30 films: 573, 578 and 544 ms, median 573
    - The medians are 6 ms and 10 ms apart, within the 100 ms allowed

- [x] **4.9 Check the whole page in a browser — R1, R31, R40**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `person-page`, `back-steps`, `movie-detail`, `card-sizes`, `back-to-results`, `home-watchlist`, `phone-width` and
      `page-width` passed in Chromium, in one run with 3.7's: 116 tests over eleven specs
    - `back-steps.spec.ts` passed whole in WebKit and in Firefox, 15 tests each

### **Phase 5:** Verification

- [x] **5.1 Verify the work** (load `archive-completed.md` § 1: criteria validation and verification review, for
  criteria 1 to 15)
    - Criteria 1 to 15 are met, each with its evidence below. Criterion 16 stays open for 5.2, as the PRD groups it
    - ADR-069 and ADR-070 are `Accepted`, ADR-060's Status names ADR-069, and the privacy policy and the terms take
      December 22, 2026 as their effective date
    - An independent review and a check of its fixes found what the tests had missed, now fixed with tests: focus lost
      from a row that narrows, a film in "Known for" that took focus while partly out of view, a landing after focus
      was moved and dismissed, forms of the bracketed Wikipedia credit, a focus ring clipped in a short biography, and
      a check on credited names that took any person's address
    - Left as they are: focus moved and dismissed before the page's own code has loaded, which can still land, and a
      poster that a reflow carries below the window
    - Signing out leaves the visitor's marks in another open tab, on every page and not only this one. That is separate
      work
    - From here the closing workflow goes on at `archive-completed.md` § 1b. If the merge falls on a later day, the last
      commit before it corrects both dates

- [x] **5.2 Prove criterion 16 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** Real people, with TMDB's own credits and biographies, are shown to read as the PRD says they do.

    - Checked signed out in Chromium, at 1280px and on an emulated phone at 390px, after `main`'s CI had deployed the merge
      (`e5f24e2e`, run 51218080382) and its smoke tests had passed there. The evidence is under criterion 16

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

- [x] 1. **Which films.** Server tests over made-up credits show each row of R10's table, a film with only a producer's
  credit left out, an adult and a softcore film left out, a film with no votes kept, R12's three cases each with a near
  miss that stays ("Selfridge", "The Archivist", "Self" in a drama), a documentary kept for its director when their part
  as themselves is dropped, and one entry for a film with three credits. (R10 to R13)
    - _Met:_ `test_person_films.py`, a test for each row and case, with the near misses kept.
- [x] 2. **Best known.** Server tests show a film the person directed ahead of one with more votes and a small part in
  it, an upcoming film and an uncredited part absent from the row and present in the grid, a film with a part billed
  first and another billed tenth counted whole, one whose first-billed part is uncredited counted a quarter by its
  credited tenth, a film with no votes last in the row, no row at 12 films and one at 13, and the header's roles with a
  minor one left out, a tie settled, and a person whose films have no votes. (R14, R15)
    - _Met:_ `test_person_films.py`, from the directed film ahead of the more voted small part to the header of a person
      whose films have no votes.
- [x] 3. **The Wikipedia credit.** Server tests show every form in R9's table, its variants, a text with two credits, a
  version 3.0 license, and a biography with no credit returned unchanged. (R9)
    - _Met:_ `test_wikipedia_credit.py`, bracketed notes with closing punctuation or a version 3.0 license among its
      cases; the draft's 258 credited biographies all lose their credit, and the other 474 are unchanged.
- [x] 4. **The read.** Tests show one TMDB request for a person, each of R34's statuses with no TMDB text in it, 429
  with `Retry-After` past the limit on a counter no other read shares, and a visitor's marks on their own read and not
  on another user's or a signed-out one. Component tests show an open page asking again when the visitor signs in or
  out, one opened after that showing none of the marks of whoever was there before, and marking a film asking for
  nothing. (R33 to R36)
    - _Met:_ `test_person_detail.py`, `test_person_limits.py`, `test_upstream_failures.py`, `PersonDetail.test.tsx` and
      `PersonFilms.test.tsx`.
- [x] 5. **Every name opens its page.** In `movie-detail.spec.ts`, each name in the credit line, the band and both rows
  is a link to that person's page, each person in a row is one Tab stop with a whole focus ring, and the lines show the
  same names and counts as before. (R21 to R23, R41)
    - _Met:_ `movie-detail.spec.ts` in Chromium, each name held to that person's own ID, and its Tab stop and ring case
      in WebKit and Firefox too; `person-page.spec.ts` presses a name in each place. A person who has focus stays in
      the row's view as the window narrows (`movie-detail.spec.ts`, `PeopleRow.test.tsx`).
- [x] 6. **The rows' focus.** At 1280px, an arrow reached by Tab that goes out of reach hands focus to the first person
  wholly in view, and the row doesn't move. Narrowing to 390px does the same. (R24)
    - _Met:_ `movie-detail.spec.ts`, at the row's end and on narrowing.
- [x] 7. **The page.** At 1280px, 800px, 390px and 360px the person's page shows its sections in R2's order and is no
  wider than the window. Every film is a card in the grid, with the visitor's marks. With one film, no photo and no
  biography it has no empty label, row or gap, and with no films it says "No films to show." The scans pass in both
  color modes with no baseline entry. (R1 to R7, R16, R40)
    - _Met:_ `person-page.spec.ts` at the four widths, with both scans, and by Tab through "Known for" at 390px, each
      film wholly in the row; `PersonFilms.test.tsx` for no films. `axe-baseline.ts` gains the route's name and no
      entry.
- [x] 8. **The biography.** Tests show it cut at four lines with no link in it, and whole with a link at the first dated
  mention of a film the page shows, none for a film it doesn't, the very year chosen over the next, and none where two
  fit. (R7, R8)
    - _Met:_ `Biography.test.tsx`, `biographyLinks.test.ts`, and the four lines measured in `person-page.spec.ts`.
- [x] 9. **The filter.** Tests show a role filtering the grid with no request, its address kept through a refresh, an
  unknown value showing every film, the browser's Back leaving the page, the role in no link to a film, a person or a
  collection but the "Back" that returns to it, and, after signing in from the page partway through a walk, the role
  still chosen and no steps left. Captions match R18 in each case. (R17, R18)
    - _Met:_ `PersonFilms.test.tsx`, `filmCaption.test.ts`, `PersonDetail.walk.test.tsx` and `stepLinks.test.tsx`.
- [x] 10. **The count.** Tests show "Seen 1 of 3" become "Seen 2 of 3" as a film is marked in the grid, follow the
  filter, leave out an upcoming film, agree with the cards where an earlier save in the tab and a later read differ,
  stay as it was while a pressed mark's save is held and when it fails, with the card's Watched button on at once and
  off again after the failure, change along with that button once a logged viewing is saved, and not show when signed
  out. (R20)
    - _Met:_ `PersonFilms.count.test.tsx`. Looked at in a browser as well, signed in: a film marked and unmarked at
      1280px, and the count's place at 390px.
- [x] 11. **The grid.** With 200 films at 390px, the page holds fewer than 40 film cards in the grid at any time. Every
  row in view is drawn after the biography opens with the page scrolled, and after a role is chosen. Choosing a crew
  role that has every film, and then All again, leaves 20px between rows each time, and changes the page's height to
  match. Explore's grid tests pass unchanged. (R18, R19)
    - _Met:_ `person-page.spec.ts` and `CardGrid.test.tsx`; Explore's grid suites have no change in this work.
- [x] 12. **Speed.** In the comparison R40 describes, the median of three runs with 600 films is within 100 ms of that
  with 30, both from the read's reply to the first films drawn and from a press on a role to its films drawn. (Goal 8,
  R19)
    - _Met:_ 4.8: the medians are 6 ms and 10 ms apart.
- [x] 13. **Back.** In a browser spec, a walk from a filtered Explore to a film, a person, a second film, and back by
  "Back" each time returns to the person at the poster pressed and to the first film at the name pressed, each within
  2px of its old height and with focus, then to Explore with its filters and position. It does so from "Known for", the
  grid, an opened biography, the credit line and the cast row, and from a person's page filtered to a role. It passes in
  Chromium, and once each in WebKit and Firefox. (R25 to R31)
    - _Met:_ `back-steps.spec.ts`, whole in Chromium, WebKit and Firefox.
- [x] 14. **Back's edges.** Tests show a refresh in the middle of a walk keeping the steps and opening at the top, a new
  tab with no steps leading to the collection, a link gone from a narrower page giving way to another to the same
  person, a turned phone landing with the link wholly in view, a biography link landing clear of the top bar, Shift+Tab
  up a person's page leaving each control clear of it where the window has room, an image that fails after landing
  causing no second landing, "Back" leading the same way from the loading and error states, and no landing once a
  visitor has moved focus, to the loading state's back link or to the footer. (R1, R3, R27, R29 to R32)
    - _Met:_ `back-steps.spec.ts`, `MovieDetail.landing.test.tsx`, focus moved and then dismissed among its cases, and
      `PersonDetail.landing.test.tsx`.
- [x] 15. **The documents.** The two ADRs are among the numbered ADRs, ADR-060's Status names ADR-069, the privacy
  policy counts person pages, lists the steps with any search text in them, says what reopening a closed tab or
  restoring the last session can bring back, and has a new effective date, and R42's documents describe what merged.
  (R37, R42)
    - _Met:_ ADR-069 and ADR-070 accepted, ADR-060's Status names ADR-069, the policy and the terms dated December 22,
      2026, and R42's documents read against the code.

### Proven live

- [x] 16. **On staging after the merge,** at 1280px and on a phone: Greta Gerwig's page, opened from _Barbie_'s credit
  line, has _Barbie_, _Lady Bird_ and _Little Women_ first in "Known for", and reads "Writer, Director, Actor". Martin
  Scorsese's films number in the tens and not the hundreds. A biography from Wikipedia links its article. A person with
  several hundred films opens, filters and scrolls without a blank row. A walk of film, person, film returns by "Back"
  to each link pressed. The privacy policy there gives the date of the merge. (Goals 1 to 8)
    - _Met:_ 5.2, at both widths. Greta Gerwig's page, from _Barbie_'s credit line, reads "Writer, Director, Actor" and
      opens "Known for" with _Barbie_, _Lady Bird_ and _Little Women_. Martin Scorsese has 84 films. Tom Hanks's biography
      links his article and its license. Mel Blanc's 1,009 films and Georges Méliès's 210 showed no blank row at any of
      about 40 stops down the page, 12 for Méliès's at 1280px, and Méliès's filter works. A walk of film, person, film,
      person came back by "Back" to each of its three links, focused and with no movement. The policy and the terms are
      dated December 22, 2026, the day of the merge.
