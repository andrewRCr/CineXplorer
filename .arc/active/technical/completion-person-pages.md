# Completion: Person Pages

**Completed**: 2026-12-22
**Branch**: technical/person-pages
**Category**: Technical
**Context**: Let a visitor go from a film to the people who made it, and from them to their other films.

## Summary

Every name on a film's page now opens that person's page: who they are, the films they are best known for, and every
film they acted in or had a main crew job on. "Back" on a film's or a person's page retraces the visitor's steps, and
lands on the very link they pressed. The server reads a person in one request to TMDB, and nothing new is stored.

## Key Deliverables

- **The read:** `GET /api/people/{person_id}` answers with the person, their films, their best-known films, their main
  roles and the visitor's marks. It has a limit of its own, 60 a minute for each account or address, and none of TMDB's
  errors reach the client.
- **Which films show:** acting and five crew jobs, by the catalog's quality rules with no minimum of votes. Parts as
  oneself outside fiction, reused recordings and adult films are left out (`person_films.py`).
- **The credit to Wikipedia:** TMDB's own sentence comes out of a biography, and a short credit naming the article and
  its license takes its place (`wikipedia_credit.py`).
- **The page:** `/person/:id` has the header, a biography that opens and closes, "Known for" for people with more than 12
  films, and a grid of every film with a line for what the person did. People with several roles get a filter, whose
  choice is in the address. A signed-in visitor sees how many of the films they have seen.
- **Links in biographies:** a film the text names by title and year is a link, when the page shows that film and no other
  fits.
- **The film page:** names in the credit line, the credits band and the cast and crew rows are links, and each person in
  a row is one Tab stop.
- **"Back":** the steps are kept in the browser's navigation state (`backSteps.ts`), never in the address or on the
  server. `useDetailLanding` puts the pressed link back at its old height, with focus.
- **The shared grid:** `CardGrid` draws only the rows near the window, for Explore and for a person.
- **Browser coverage:** `person-page.spec.ts` and `back-steps.spec.ts`, over people made up in `person-catalogue.ts`. The
  second also runs in Firefox and WebKit before a merge.
- **Records:** ADR-069 and ADR-070 accepted; ADR-060 superseded in part. The privacy policy counts person pages and
  describes the steps, the terms name the license of biographies from Wikipedia, and the technical overview, the
  strategies and the quick reference describe the page.

## Implementation Highlights

- A page of 600 films opens and filters as fast as one of 30 on a phone-sized screen with a processor slowed four times:
  the medians are 6 ms and 10 ms apart.
- The steps leave no trace a visitor would have to clear: closing the tab ends them, though a browser that reopens a tab
  or restores its last session can bring them back.
- A landing is spent once and only on an untouched page. Focus is watched from the moment the page opens, since a
  visitor who moves it and then clicks away leaves the page looking untouched.
- A film deep in a grid isn't drawn when the page opens. The page draws its row first, and the landing then finds the
  link as it does anywhere else.
- Chromium snaps a scrolling row back to a focused item when its width changes, but only sometimes, so a browser test
  can't hold a row to where the visitor scrolled it. A component test does.
- Firefox makes any scrolling list a Tab stop, so the lists of cast, crew and "Known for" are taken out of the Tab order.
- A long biography is cut from its first drawing. Drawn whole and then cut, it moved the grid after the landing had
  measured it, and "Back" missed the film on a phone.
- A row moves to show a card for keyboard focus only. A press on a half-shown card would otherwise move it from under
  the pointer.
- A filter by year opens Explore's advanced drawer over the first posters, so the walk in `back-steps.spec.ts` filters
  by genre.

## Related Documentation

- Draft: `draft-person-pages.md`
- PRD: `prd-person-pages.md`
- Tasks: `tasks-person-pages.md`
- ADR-069: Give Each Person a Page Built From Their Film Credits
- ADR-070: Retrace Steps Between Films and People

## Follow-Up Work

- The check on staging after the merge (criterion 16): real people, with TMDB's own credits and biographies.
- Home's rows can lose a focused poster as the window narrows, and leave one partly out of view on a phone: captured.
- "Known for" and the cast and crew rows draw their own arrows, beside the shared ones Home's rows now have, though with
  the same guard against a second click: captured.
- A reply from TMDB that stalls partway is reported as a failed connection and not a timeout, on every read: captured.
- Left as they are: focus moved and dismissed before the page's own code has loaded can still be taken by a landing, and
  a poster can be carried below the window as the page reflows. Keyboard focus is lost when the grid's number of columns
  changes, as in Explore.
