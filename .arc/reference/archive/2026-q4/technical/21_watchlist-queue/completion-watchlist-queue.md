# Completion: Watchlist Queue and Favorites

**Completed**: 2026-12-08
**Branch**: technical/watchlist-queue
**Category**: Technical
**Context**: Let a signed-in visitor order the films they care about most, add any film from their own pages, and put
back a mistaken mark without losing a film's place.

## Summary

A signed-in visitor now ranks a short head of their watchlist as Next Up, in a row above the Watchlist's grid and
first on Home, and orders their liked films as Favorites, in a row above the Library's grid. Either list takes any
film from a "+" in its header that opens into a search field, and films are ordered by typing a number, by dragging,
or in Arrange. Pressing a mark again within two minutes puts back everything the first press changed, a film's place
included. History moved to its own page, so the Watchlist and the Library line up.

## Key Deliverables

- Two ordered lists on the film record, `next_up` and `favorite` with their places, kept valid by database
  constraints. Joining and leaving are record saves; a move endpoint (`PUT /user-movie-data/{id}/place`) has a limit
  of its own; reads take `sort=place` and the pool's `queue`. A list holds 100 films.
- Reversal on the server: a press of the same control within two minutes, with nothing saved in between, restores the
  fields the mark changed, join times and place included, and removes its History rows. Each save answers with the
  state before it, whether it reversed, and any list that was full.
- One sideways row for both lists, with an editable number on each card, dragging by a hook of our own (by mouse in
  the row, by mouse or touch in Arrange), arrows that fade at the row's edges, and Arrange: a numbered list with
  handles and remove buttons, a dialog on desktop and full screen on a phone.
- The picker: a "+" after "Arrange" that opens in place into a focused search field, listing the visitor's own films
  until two characters are typed and search's first ten after, with the visitor's marks. A choice joins the page's
  list, its toast confirms it, and the row scrolls to the film.
- `/history` as its own protected page, the bar's four links, and the Library as its films alone.
- Toasts for joining and leaving a list, with Undo, and for a reversal, with "Don't restore" when it restored more
  than the mark.
- `list-order.spec.ts`, the journey across both pages, passing in Chromium in CI and once each in Firefox and WebKit,
  with Arrange tried by hand on an iPhone.
- ADR-054 to ADR-056 accepted; ADR-048, ADR-050 and ADR-051 superseded in part; the privacy policy, strategies and
  reference documents updated.

## Implementation Highlights

- The ordering lives on `UserMovieData` rather than in a list model, so a film's marks, places and History change in
  one save, and a reversal restores a place as it restores a mark (ADR-054, ADR-055).
- The row's first draw at 100 films was measured from the start, and the limits set from measurements: the row's
  first draw, Arrange's, a move by number in each, and a drag's frame (R38). Films out of view draw only their poster.
- A move shows at once and its list is read again only once the last of several moves settles; a failed move shows
  the order the server returned.
- Phones: number and search fields use 16px text where the pointer can't hover, so Safari doesn't zoom; the "+" mounts
  and focuses its field in the tap itself, so the keyboard comes up; a choice on a touch screen closes the field to the
  "+", with no tooltip or focus ring, so the toast is in view.
- A save that adds a film from the picker outlives the field that started it, so the row can still scroll to the film
  after the field closes.
- The picker went through three designs on the Owner's checks by hand: a popover, then a field that sat in the header,
  then the "+" that opens into it.

## Related Documentation

- Draft: `draft-watchlist-queue.md`
- PRD: `prd-watchlist-queue.md`
- Tasks: `tasks-watchlist-queue.md`
- ADR-054: Order Next Up and Favorites on the Film Record
- ADR-055: Reverse a Film's Last Mark on the Server
- ADR-056: Rank Films in Rows on the Personal Pages

## Follow-Up Work

- Safari on an iPhone zooms into the app's other text fields, the sign-in form's and the top bar's search among them,
  since they use 14px text, and doesn't zoom back out. Captured, to run right after this merges.
- A toast's action can't be reached by keyboard while a dialog such as Arrange holds focus. Captured for the app's
  toasts.
- The picker reads search's results, which carry the visitor's marks; moving it to the suggestions endpoint, whose
  films carry none, is later work.
- A search refused by its rate limit shows the picker's general message with Retry, not a message of its own.
- At 390px the Library's Watched sort menu shrinks to "Dat…" beside Liked and Rated.
- A cold load of the Watchlist or the Library shows no loading status while the list's first read is pending, since
  the grid waits for it. Captured with the UI's phones-first polish.
- The generated type for a save's body requires every film control, so it can't express a press of one; the browser's
  service wraps it in `Partial`. Captured as an errand.
- Accepted as a limit (PRD § 6): after a later read of a list fails, the picker counts a film in the list when the
  film's own state says so, though the list's last read left it out; Retry shows what is saved.
- Accepted as a limit (PRD § 6): two films leaving the same lists at the same moment each count the other as still
  there, so an Undo can bring one back a place from where it would come back had they left one after the other.
