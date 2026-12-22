# ADR-070: Retrace Steps Between Films and People

## Status

Accepted (2026-12-22)

## Context

The people on a film's page lead to their own pages, and a person's films lead on to more film pages. A visitor can
walk from Explore to a film, to its director, to another of their films, to someone in its cast. Every page on that
walk has a back link at its top.

Until now that link led to one place: the collection its address names in `from`, with the collection's filters beside
it. On such a walk it would skip everything in between, and lose the film the visitor set out from. The place matters as
much as the page. A film's page shows up to twenty cast members in a row that scrolls sideways, and a person's page can
hold hundreds of films. Opening one cast member, going back and opening the next would mean finding the row, and the
place in it, again each time.

The browser's own Back opens another film or person at its top. The app can't tell it from any other arrival.

Alternatives for finding the way back:

- **The address** could carry the pages behind it. The list would show in every shared link and grow with each step.
- **One step back in the browser's history** needs no list. It carries nothing to say that it is a return, so a page
  couldn't know to land where the visitor left, or what to call the link.
- **One page behind, with no list** loses the way at the second step: back on the person, the link would go to the
  collection and pass over the film.
- **The navigation's state (chosen)** travels with a page in the browser's history and isn't in its address.

Alternatives for the place on the page:

- **The grids' saved position** (`useScrollPersistence`) keeps one position for each list. A person met twice in a walk
  would have the later one both times, and a position doesn't say that a row was moved or a biography opened.
- **Correcting the position as the layout changes** would move the page under a visitor who has started to read.
- **The link itself and its height in the window (chosen)** can be found again whatever has changed around it.

## Decision

**The back link retraces steps between films and people.** It leads to the page the visitor came through and is named
for it ("Back to Greta Gerwig"), then to the one before, and when no step is left to the collection its address names,
as before. It reads the steps itself, so it leads the same way from a page's loading, not-found and error states.

**The steps travel in the navigation's state.** `backSteps` defines them. A step holds a page's address with its query,
its name, which link was pressed, and how far that link's top was from the top of the window. A link is named by its
place on the page (a row, the grid, the biography, a credit line) and the film or person it leads to, since one person
can be in several places on one film. A state that can't be read counts as no steps, and their number has no limit.

**Only links between films and people add a step:** a name on a film's page, and a film in any part of a person's page.
Each page gives its name, and each part of it its place, to the links inside. Every other link works as it did. A press
that opens a new tab or window is left to the browser and carries no steps.

**The back link lands on the link that was pressed.** The page brings it to the height it had, or just inside the window
where that height would hide it, opening the biography or moving the row it is in, and gives it focus. Where the link is
gone, another on the page to the same film or person stands in. With none, the page opens at its top. The page takes the
landing out of its state as it opens and keeps the steps, so a refresh or the browser's own Back opens it at the top.

**It lands once, and never against the visitor.** A later change of layout isn't corrected, and a visitor who has put
focus somewhere by the time the page is ready keeps both their focus and their place.

**A walk keeps its collection and not a page's own view.** The address of each link carries the query of the page it is
on, so the collection and its filters stay known to the end of the walk. A role chosen on a person's page belongs to that
page alone: only the step that returns to it carries it.

## Consequences

### Positive

- A visitor can follow films and people as far as they like and return through each one to the link they left by.
- Shared addresses stay short and say nothing of how someone came to them.
- A page that later links onward joins the walk by giving its name and its places.

### Negative

- The steps last with the tab. A link opened in a new tab, or an address opened from outside, starts with none.
- The browser keeps a visitor's walk, with any search text in the addresses behind it, until the tab closes, and can
  bring it back with a reopened tab. The privacy policy says so.
- A replaced address drops its state unless it is passed on, so any page that changes its own address has to keep the
  steps.
- The back link and the browser's own Back differ: only the first lands on a link.
