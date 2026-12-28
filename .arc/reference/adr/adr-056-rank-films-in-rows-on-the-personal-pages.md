# ADR-056: Rank Films in Rows on the Personal Pages

## Status

Accepted (2026-12-07); Superseded in part by ADR-061 (the number of cards visible in ordered rows, the number field on
Watchlist grid cards and the number always open on Next Up's cards).

Superseded in part by ADR-068 (the phone menu's links) and ADR-072 (the grid's heading and count on its sort line
on a phone).

Supersedes [ADR-048](adr-048-expose-film-tracking-through-shared-controls.md) in part (a card's controls, which gain
the ordered lists' number, join and leave controls), and [ADR-050](adr-050-separate-the-watchlist-from-the-library.md)
in part (the empty views; the bar's and menu's links; the Library's two views; where focus goes after logging from an
empty Library; and the Library's browser journey). Builds on
[ADR-054](adr-054-order-next-up-and-favorites-on-the-film-record.md)'s ordered lists, and keeps
[ADR-039](adr-039-run-a-browser-smoke-tier.md)'s Chromium-only CI tier.

## Context

[ADR-054](adr-054-order-next-up-and-favorites-on-the-film-record.md) stores two ordered lists of up to 100 films each:
Next Up, the head of the watchlist, and Favorites, a visitor's liked films in their own order. The Watchlist and the
Library ([ADR-050](adr-050-separate-the-watchlist-from-the-library.md)) are personal grids, virtualized and paged by
100, sorted by the address. Neither has a place for an order, a way to set one, or a way to add a film that isn't
already on the page.

How to show a list was weighed:

- **A section that grows** to hold every ranked film pushes the grid down as the list fills, and a drag in it moves on
  two axes.
- **A first row, with the rest leading the grid,** cuts the list in two, and a film dragged past the first row lands
  in a virtualized grid.
- **One row that scrolls sideways (chosen)** holds the whole list at one height above the grid, as Home's rows do.

How to set the order was weighed: dragging alone fails a keyboard and needs a non-dragging equal anyway (WCAG 2.5.7);
a number typed on each card works anywhere, by keyboard and by touch.

Which drag library to use was tried (2026-11-24; React 19.3, a 16-film row and a 30-film list, driven headless in
Chromium with touch emulation, and in Firefox and WebKit without touch), over 17 cases after tuning:

- **A hook of our own** (81 lines, 1.5 kB gzipped) passed all but keyboard dragging, which it leaves to the number.
- **`@dnd-kit/core` 6.3.1 with `sortable`** (15 kB) passed all, but needed a sensor of its own, an axis limit and an
  autoscroll rule, much the same handling, and has had no release since December 2024.
- **`@dnd-kit/react` 0.5.3** (38 kB, before 1.0) scrolled the page on a drag held at the list's end and lost the drop.
- **Pragmatic drag and drop 4.0.0** (10 kB) didn't start an emulated touch drag on the handle, has no keyboard path,
  and in WebKit misplaced drops after edge scrolling.
- Every `@dnd-kit` row ran away until scroll snap was off during a drag. Safari itself and real phones weren't tried.

Adding a film had two candidates: the page's own films only, which can't add a film just heard of, and any film search
offers. Its form was tried by hand (2026-12-02 to 12-04): a picker opened by a button, staying open after each add
with two actions on a Watchlist film ("Add to Next Up", "Add to watchlist"), left the visitor in a panel after adding
one film. A search field that sits ready, as Letterboxd's list editor has, clears after each choice and keeps focus
for the next, which suits one film or several, at the cost of one action for each film. Folded into a "+" button that
opens it in the same tap, it leaves the header's line to the heading and "Arrange" while closed.

The Library's second view, History, put a line of view links on the Library that the Watchlist lacks, and History
covers more than the Library: additions to the watchlist, likes and ratings.

## Decision

**One row per list.** The Watchlist leads with Next Up and the Library with Favorites: one row that scrolls sideways,
at every width, under the list's header and above the grid, with a line between them. On desktop it shows one film
fewer than the grid's columns, with round arrows on edges that have more; below `md` it shows the grid's columns and
part of the next, with no arrows. No card is narrower than 138px. A ranked film leaves the Watchlist's grid, which
holds the rest of the watchlist ("Later"); a favorite stays in the Library's grid ("Watched"). On a first load the grid
waits for the list, so the two appear together. Films out of view in the row and in Arrange show only their poster
(and in Arrange its title and number) until they come into view or take focus.

**Numbers, then dragging.** Next Up's cards always carry an editable number; Enter or leaving the field moves the film,
a number past the end puts it last, and anything that isn't a place restores it. Where the pointer can hover, a pool
card shows a number field and "Add to Next Up" on hover or focus; elsewhere its menu has "Add to Next Up". A card in a
row has a leave control ("Move out of Next Up", "Remove from Favorites"). These join ADR-048's card controls, which
otherwise stand. Arrange opens the whole list, numbered, with a handle, an editable number and a remove button per
film: a dialog on desktop, full screen on a phone, offered from two films, and the only place to drag on a phone.

**A drag hook of our own** (`useDragOrder`) drags a film from anywhere on its card but its controls with a mouse in the
row, and from its handle in Arrange by mouse or touch. It scrolls at the edges, ends on Escape, cancels when the list
changes under it, and turns scroll snap off while it runs. A drop is a move. The handle is out of the tab order, since
the number does the same by keyboard. If dragging fails in WebKit or Firefox, or on an iPhone, `@dnd-kit/core` with
`sortable` is the fallback.

**One picker adds any film.** A "+" button in each list's header, named for its list, opens in place into a search
field, focused in the same tap, its films in a list that drops under it while it is used, on desktop and on a phone
alike; on a phone the open field takes the header's line after the heading. Empty, it lists the visitor's own films
(the pool's ten newest on the Watchlist; the ten highest rated watched films not in Favorites on the Library); from
two characters, search's first ten, with the visitor's own marked. Each film is one choice: on the Watchlist it joins
Next Up, an ordinary save; on the Library, Favorites, a press. Choosing one clears the field, closes its list and
keeps it open and focused for the next, or on a touch screen closes it to its button, putting the keyboard away; it
closes to its button once left empty; the add's toast confirms it and the row scrolls to the film, whose number is
changed on its card. The field reads nothing until it is opened, and its text is 16px where the pointer can't hover,
so a phone's browser doesn't zoom. It shares nothing with the log dialog's `MoviePicker`, which reads `GET
/movies/suggestions` ([ADR-053](adr-053-suggest-films-from-one-cached-limited-endpoint.md)); its search reads `GET
/movies/search`, which carries the visitor's own marks, under a pagination context of its own. Moving it to
suggestions, whose films carry no marks, is later work. Where its films come from is tactical.

**Headers and one empty message.** Each page keeps one `h1`, for screen readers only where the bar shows the page
links (`lg` and up). The list's header is an `h2` with "Arrange" and the picker's button; the grid has a smaller `h2`
on its sort line with its count. An empty list shows a short strip saying what it is for. A page with no films shows
one message in place of both sections, with the picker's field, open, beside its links. Focus goes to the picker's
button when a list's last card leaves or Arrange closes without its button; when the message and the sections swap,
focus goes to the `h1`, or from the message's field to the header's, open. Wording is tactical.

**History on its own page,** at `/history`, protected as the Library is; `/library/history` is Not Found. The bar and
the phone's menu read Explore, Watchlist, Library, History while signed in. The Library is its films alone, with no
view links. After logging from an empty Library or History, focus goes to the page's `h1`. History's timeline, reads
and scroll return are otherwise unchanged.

**One more browser spec.** `list-order.spec.ts`, beside `library.spec.ts`, follows the journey: two films join Next
Up from the grid, are ordered by number and by dragging (by touch in Arrange at 390px), keep their order on reload and
on Home, survive a like's reversal at their number, then fill Favorites from the picker and take a new order in its
Arrange. It runs on Chromium in CI as ADR-039's tier does, and once each in WebKit and Firefox before this change
merges, with Arrange tried by hand on an iPhone.

## Consequences

### Positive

- A visitor ranks any film by typing its number, by keyboard or by touch, and drags where a pointer allows.
- The row keeps one height whatever the list holds, so the grid below doesn't move as films are ranked.
- A film just heard of joins a list, at any number, without leaving the page.
- The drag hook is small and ours, with no dependency to wait on; its gap, keyboard dragging, is the number's job.
- The Watchlist and the Library line up, each with one list and one grid, and History stands on its own.

### Negative

- A row of 100 cards is costly to draw; films out of view show only a poster, and the pages' first draw is measured
  against limits set from measurements, not from a standard.
- On a phone, dragging happens only in Arrange.
- The hook is ours to maintain, and Safari and real phones are checked by hand once, before merge, not in CI.
- The picker's search asks for two characters and offers the first few matches, so a film far down its matches can't
  be picked by title.
- The bar holds a fourth link.

**Correction (2026-12-24).** The row and the grid don't always appear together, as said above. Only the grid waits: it
shows loading cards while either read is pending, so the ranked row can appear above them before the grid's films
arrive.
