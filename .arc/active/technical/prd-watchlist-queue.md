# PRD: Watchlist Queue and Favorites

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Ready for Implementation
**Created:** 2026-11-25

---

## 1. Introduction/Overview

A signed-in visitor has two pages of their own films. The Watchlist (`/watchlist`) and the Library (`/library`) each
draw one grid, sorted by date added, title, release date and the like (`watchlistSorts`, `filmSorts`). Neither lets
them say which films matter most: what to see next, or which films seen are favorites. Nothing stores an order:
`UserMovieData` holds a film's marks, its rating and when it joined each list.

A visitor cares about the order of a short head of the watchlist, changes it often, and treats the rest as a pool. The
Watchlist can't add a film: someone who hears of one leaves it to search. Logging from the Library
(`LibraryLogButton`) adds a watched film (`apply_entry_create`), but nothing there makes one a favorite.

One mark can also change several things. Liking an unwatched film marks it watched and takes it off the watchlist
(`apply_record_save`), and pressing Like again removes only the like. The toast's Undo restores everything, but lasts
4 seconds, and none shows when the film wasn't on the watchlist. With an order to lose, a misclick costs more.

This work adds:

- **Next Up,** a ranked head of the watchlist, in a row above the Watchlist's grid, and first in Home's watchlist
  section.
- **Favorites,** an ordered list of liked films, in a row above the Library's grid.
- **A picker,** a search field on both pages that adds any film search offers to the page's list.
- **Reversing a mark:** pressing a control again soon after puts back everything the first press changed, a film's
  place included.
- **History on its own page,** `/history`, so the Watchlist and the Library line up.

The design was settled in `draft-watchlist-queue.md`, which holds the alternatives weighed; every binding decision is
stated here.

## 2. Goals

1. **A visitor puts the films they care about most in their own order,** in Next Up and in Favorites, and sees the
   same Next Up order on Home.
2. **Any film can be put at any number,** by typing and by dragging, on desktop and on a phone, by keyboard, pointer
   or touch.
3. **A film just heard of joins either list without leaving the page,** and in Next Up can be numbered 1 from where it
   was added.
4. **A mistaken mark costs nothing.** Reversed soon after, it leaves the film as it was: its place, its join times and
   History included.
5. **The order is never lost silently.** A change that couldn't be saved or confirmed says so, and the next read shows
   what is saved then.
6. **The Watchlist and the Library line up** when switching between them, and the grid moves only when a list gets its
   first film or loses its last.

## 3. User Stories

- As a visitor with forty films on my watchlist, I want the six I mean to see next in order at the top, so I don't
  choose again every evening.
- As a visitor, I want to type "1" on a film, or drag it to the front, so reordering takes one action.
- As a visitor who just heard of a film, I want to add it to Next Up from the Watchlist and put it first.
- As a visitor, I want my favorite films in my own order at the top of my Library.
- As a visitor who liked the wrong film, I want to press Like again and find it back on my watchlist at its number,
  with no trace in my History.
- As a keyboard or screen-reader user, I want to reorder a list without dragging, and to hear where the film went.
- As a phone user, I want to see, number, drag and remove films in a list as easily as on a desktop.

## 4. Requirements

Every requirement is **P0**.

**Terms.** "Signed in" means `useAuthContext()`'s `status` is `authenticated`. A **record save** is `PATCH
/user-movie-data/{tmdb_id}`; an **entry write** is a create, edit or delete of an entry. The **Library endpoint** is
`GET /user-movie-data/movies` (`get_library`). A **list** is Next Up or Favorites; its **number** for a film is the
film's place counted from 1. The **pool** is the watchlist's films not in Next Up. **The row** is a list's section on
its page, and **the grid** the page's `LibraryGrid` below it. **Desktop** means `md` and up, as `EntryDialogHost`
splits, for the row's layout, its arrows and Arrange; a card's own controls follow whether the pointer can
hover (`(hover: hover)`), as `MovieCardActions` does, so a touch tablet gets the menu's.

### The lists

**R1. Next Up** is an ordered list of films on the watchlist. The Watchlist is Next Up and the pool; the pool keeps
the page's sorts, newest first by default. A film can leave Next Up and stay on the watchlist; one that leaves the
watchlist leaves Next Up, and the rest close up. A watched film can be in Next Up, as it can be on the watchlist.

**R2. Favorites** is an ordered list of liked films. Any film can be favorited: favoriting likes it, and a like marks
it watched (ADR-051), which takes an unwatched film off the watchlist by the existing rule. Un-favoriting keeps the
like, unless it reverses the favoriting (R15). Un-liking, or un-marking Watched, drops the favorite. Films are added
only in the Library's Favorites section.

**R3. At most 100 films in each list.** The server refuses a 101st with 409 and "Next Up holds up to 100 films." or
"Favorites holds up to 100 films.", changing none of the visitor's data; the film's card may still be stored, as by
any save (ADR-043). An Undo or a reversal is the exception (R10, R18).

### Stored form

**R4. Fields.** `UserMovieData` gains `user_next_up` and `user_favorite` (booleans, false by default, in the database
too), and `next_up_rank` and `favorite_rank` (positive integers, null by default). Check constraints require: a film
in Next Up is on the watchlist; a favorite is liked; and a film in a list has that list's rank.

- A film's number is its index in its list, ordered by rank and then film ID, so a film leaving changes no other row.
- A film out of a list may hold the number it last had (R9), which nothing shows.
- The migration adds the fields with their defaults and the constraints. No existing film joins a list. Reversing it
  drops the order.

**R5. The flags reach the browser; places stay on the server.** `UserMovieDataSchema` gains `user_next_up` and
`user_favorite`, wherever it is served: record reads, film lists and details, entry reads and writes, and the defaults
given for a film with no record (`get_for_movie`, `useUserMovieState`). `MovieCard`'s memo comparison includes both.

### Joining and leaving

**R6. Joining and leaving are record saves.** `UserMovieDataPatchSchema` gains `user_next_up`, `user_favorite`,
`next_up_position` and `favorite_position`.

- `user_next_up: true` supplies `user_on_watchlist: true`, and `user_favorite: true` supplies `user_liked: true`, as
  if the caller had sent them. The change record (`record_changes`) then records the addition or the like, when it is
  one.
- Contradictions answer 400 before any read of TMDB: `user_next_up: true` with `user_on_watchlist: false`;
  `user_favorite: true` with `user_liked: false` or `user_watched: false`; and a position without its flag sent true.
- A position is a whole number of at least 1; another value answers 422.
- Sending a flag at its present value changes nothing in that list: a save never moves a listed film, whatever
  position it gives.

**R7. Where a film joins.** A position the save gives is used; a number past the end means last. With none, an Undo
(`undo: true`) or a reversal (R15) joins the film at the number it kept (R9), or last if the list is now shorter or no
number is kept. Any other join is last.

**R8. Leaving by any path leaves the list.** Leaving the watchlist leaves Next Up, and losing the like drops the
favorite, whether a record save or an entry write does it (`apply_record_save`, `apply_entry_create`, an entry's
`liked`).

**R9. A film that leaves a list keeps the number it had then** in its rank, counted as it leaves, as join times are
kept (`stamp_list_joins`). A list renumbered in between doesn't move it, and joining any other way than R7's Undo or
reversal takes a new place. A film a reversal takes out holds what it held before the mark instead (R15).

**R10. An Undo restores only what it names.** One that puts a film back in a list now holding 100 restores the rest,
and the answer names the list (R17). One that names only the watchlist, as a tab opened before this change sends, puts
a ranked film back in the pool. One whose record was deleted meanwhile creates it again, as any save does, and the
film joins its lists as new: last, with new join times.

**R11. Locks.** A save that sends either flag true, and a press (R14), locks the user's row first
(`select_for_update(no_key=True)`), as a move does (R12). Each then locks every row it will renumber, in either list,
and the film's own, in one ID order, as `delete_records` does, and renumbers only rows still listed once locked, so a
departing film's kept number isn't overwritten. Renumbering updates only the ranks (`QuerySet.update`), so no other
film's `updated_at` changes.

### Moving

**R12. `PUT /user-movie-data/{tmdb_id}/place`** takes `list` (`next_up` or `favorites`) and `position` (a whole number
of at least 1), and puts that film at that number; a number past the end means last. It answers 200 with the film's
`UserMovieDataSchema`.

- It renumbers the list in one transaction under R11's locks. It changes no flag, join time or `updated_at`, and
  records nothing in History.
- It answers 409 for a film not in that list, whether the film has a record or not, 422 for another list or position,
  and 401 without a user. Another user's film is a film not in the list.
- It reads nothing from TMDB. It has its own counter, which reuses `SaveThrottle`'s code under its own key: 120 moves
  a minute for each account, which saves don't share, past which it answers 429. As for saves, a counter that can't be
  reached lets the move through.

### Reading

**R13. The Library endpoint** gains:

- `next_up` and `favorite`, each true, false or absent. A true one filters as the other lists do. A false one only
  narrows what the others give: the pool is `watchlist` true with `next_up` false.
- `sort=place`, a list's own order. It is ascending whatever `direction` says, and needs exactly one of `next_up` and
  `favorite` true; otherwise 422.
- `sort=queue`, Next Up by place, then the pool newest first, whatever `direction` says. Without `watchlist` true it
  answers 422.

Every other sort, and "date added" under combined filters, is unchanged.

### Reversing a mark: the server

**R14. A mark** is a one-field save from a control on a card, on the film page, or in the Favorites section: Like,
Watched, the rating, the watchlist, or Favorites. The control says so with `press: true` in the save. A press carries
one of `user_liked`, `user_watched`, `user_rating`, `user_on_watchlist` and `user_favorite`, and may carry
`time_zone`; with more than one field, another field, or `undo: true`, it answers 400. A save without it (a dialog's,
an Undo's, or any other caller's) never reverses anything.

- The Favorites section's controls that press are the picker's add and the row's and Arrange's removal.
- Next Up's own controls, and the Watchlist picker's add (R39), are not marks. Taking a film out of Next
  Up always leaves it on the watchlist, and the add's toast can undo the whole add.

**R15. A press reverses the film's last mark** when it sets that mark's field to the value it had before the mark,
within two minutes of it, with no other save of the film and no entry created or edited in between. The server then
puts back every field the mark changed, and that field's join time as it was before the mark (`watched_added_at`,
`watchlist_added_at`, `liked_added_at`). A list the mark took the film out of is rejoined at the kept number (R7); one
the mark put it in leaves it the rank it held before, if any. It records no History rows and deletes those the mark
wrote, which share one `created_at`.

- A reversal is not a mark: it uses up the memory (R16) and leaves none. The next press is a new mark, so liking a
  film again records the like.
- Any other press is an ordinary save and a new mark. "Clear rating" reverses a first rating, but not a change from 6
  to 8; choosing 6 again does.
- Deleting an entry saves no record, so it doesn't end the two minutes. A reversal that un-marks Watched can't meet an
  entry: a mark made on an unwatched film had none, and a new one ends the two minutes.

**R16. The server's memory** of a mark is one cache entry per record, kept two minutes and written under the record's
lock: the field, the six values before it (`user_watched`, `user_on_watchlist`, `user_liked`, `user_rating`,
`user_next_up`, `user_favorite`) with the three join times and two ranks, the mark's time, and the record's
`updated_at` after the save. It is ignored once the record's `updated_at` differs, or two minutes have passed. If the
cache loses the entry, or fails, the press is an ordinary save: a cache fault never fails a save, and is logged by its
type alone, as the save counter's is.

**R17. The answer to a record save** keeps `UserMovieDataSchema`'s fields at its top level, so a tab opened before
this change still reads it, and adds: `before`, those six values just before the save (a new record's defaults);
`reversed`, whether it reversed a mark; and `full_lists`, the lists (`next_up`, `favorites`) that were full, so the
film didn't rejoin. They belong to the save's own schema; none is named `record`, by which `useUserMovieState` knows
an entry's answer. A new entry's answer, which already wraps its record, also gains `before`.

**R18. A reversal into a full list** restores the rest and names the list in `full_lists`. A press of the list's own
control that isn't a reversal, such as favoriting again, is refused as any add is (R3).

### Undo and toasts in the browser

**R19. A save's toast compares the server's `before` with its answer,** in place of the state shown at the press
(`saveFeedback`). So pressing Watched, then Like before it returns, then Undo, puts the film back on the watchlist.
The fields compared and restored gain the two flags.

- Adding to or removing from a list shows a toast with Undo: "Added to Next Up", "Moved out of Next Up", "Added to
  Favorites", "Removed from Favorites". The saves that show a toast today still do.
- A save whose rules take a film out of a list, which its visitor didn't ask for, shows a toast saying so, such as
  "Also removed from your watchlist and Next Up." or "Also removed from Favorites." An un-like then reads "Like
  removed".
- A toast for a save that changed more than one of the six fields lasts 8 seconds; others keep the shared length
  (`statusDurations`).
- An Undo still offers no further Undo (ADR-048). It shows a toast when it changes watchlist membership, as now, when
  it changes either list, or when a list was full; the toast names what changed, the list before the watchlist.
- A save refused as full shows the server's message and leaves the state as it was.

**R20. A reversal's toast** offers no Undo, since the mark's History rows are gone; pressing the control again makes
the mark again and records it. When the reversal changed only the pressed field and no list was full, whether a toast
shows is as now. Otherwise the toast shows, says what else was restored and names any full list (R18). When it changed
another field, it offers **"Don't restore"**.

- "Don't restore" is an ordinary save, not a press, of every other field the reversal changed, at its value just
  before the press (`before`); the pressed field stays. When that save marks the film watched, it leaves the watchlist
  out, and the rule that takes a newly watched film off clears it, as for the mark, so no removal is recorded.
- Un-liking a film and then not restoring it leaves it watched, off the watchlist and unliked, and History shows it
  watched. It offers no further Undo.

**R21. A log's toast** keeps its Undo, which deletes the entry first. A new entry's toast takes its words and its Undo
from the answer's `before` (`showEntryFeedback`), so undoing a log never undoes a press made before it. A dialog's
save of the record alone uses its own answer's. An edit's toast, which has no Undo, stays as it is.

**R22. A failed Undo can be tried again.** When an Undo's restore fails, a log's or a save's, its message offers "Try
again", which sends only the restore, and stays until it is dismissed or the account changes. If a log's deletion
fails, or its answer is lost, the Undo stops there, as now. An Undo that would un-mark Watched on a film the server
keeps watched, since it has a rating or entries, shows the server's reason, which says what to clear, in place of
"Try again", which could not succeed.

### Moves in the browser

**R23. A move is one of the film's writes.** It goes through the film's own queue (`movieWriteOptions`), so it never
overtakes an add, a removal or another save of that film. It belongs to the account that made it (`getChangeCount`,
`getSaveSignal`), and `useUserMovieState` reads its answer as it does a save's.

**R24. A move shows at once,** in the browser's copy of the list, and any read of that list under way is dropped.
While moves of that list are on their way it isn't read, whatever asks; after the last it is read again, and after a
Next Up move Home's watchlist is too. Nothing else changes with a move. "{title}, 3 of 9 in Next Up" (or "in
Favorites") is announced (`announce`).

**R25. A move that fails** says it couldn't be confirmed, since it may have been saved and only its answer lost; one
refused with 409 says the film has left the list, and the Library's other reads are refreshed too (`libraryKey`). The
read that follows shows what is saved when it is made. If that fails too, the order stays in view with Retry (R30).

### The row

**R26. One row that scrolls sideways,** at every width, holds every film in the list, under its header, above the
grid, with a line between them. It appears on the Watchlist for Next Up and on the Library for Favorites. A ranked
film isn't repeated in the Watchlist's grid, whose films are the pool; a favorite stays in the Library's grid.

**R27. Sizes.** On desktop the row shows one film fewer than the grid's columns at that width, at least one, so six at
the page's full width, the size of Home's rows there. Below `md` it shows as many films as the grid has columns
(`libraryColumnCount`) and part of the next: two and part on most phones. No card is narrower than 138px
(`MovieCard`'s `minW`). The grid keeps its own columns.

**R28. Scrolling.** The row composes `usePosterScroll` with its own column rule; Home's `PosterScroller` stays as it
is, at 20 films. On desktop a round, solid arrow sits on each edge that has more films, named "Previous films" and
"Next films", fading in and out, with no fade where the visitor asks for less motion; a hidden arrow can't be reached
or pressed. Below `md` there are none. Posters load as they come into view. Scroll snap is off during a drag.

**R29. Beside the grid.** On a first load the grid waits for the list, so the two appear together, whether the list
has films or is a short strip (R43). Ranking a first film, or removing the last, moves the grid once. `LibraryGrid`,
which measures its distance from the top only when its own size changes, also measures when the section above it does,
so its rows and its saved scroll position stay right.

**R30. When a list can't be read.** On a first read, a message ("Couldn't load Next Up." or "Couldn't load
Favorites.") and Retry take the row's place, and the grid is unaffected. On a later one, what is shown stays in view
with the two. This holds wherever the list shows: the row and Arrange show them beside their films, which keep their
numbers, and the picker's list shows them above its films.

### Numbers and dragging

**R31. Next Up's cards always carry an editable number,** in the row at every width. Enter, or leaving the field,
moves the film; a number past the end puts it last; Escape restores it. Anything that isn't a whole number of at least
1 (empty, zero, negative, not whole) restores it too, and nothing is saved. Enter scrolls the row to the film, and so
does leaving the field for no other control, as a phone's keyboard does when it closes without an Enter key. Leaving it
for another control doesn't, and what has focus stays in view. The page doesn't scroll. Favorites shows numbers only in
Arrange.

**R32. Ranking from the grid.** Where the pointer can hover, a pool film's card shows on hover or focus a number
field, empty, which ranks the film at the number entered, and a button that adds it last; a value that isn't a place
adds nothing. Elsewhere the card's menu has "Add to Next Up". These show only on the Watchlist's grid.

**R33. Leaving from the row.** A card in the row has a button that takes the film out of its list ("Move out of Next
Up", "Remove from Favorites"), or the same in its menu where the pointer can't hover. Arrange has one for each film.

**R34. Focus.** Enter on a ranked film's number keeps focus on that film's number. When a card leaves its list or its
grid, focus goes to the same control on the card that follows, else the one before, else the picker's button, or its
field if open; where a card's controls are in a menu, to that card's menu button. Leaving a field leaves focus where
it went. A link before the row, shown on focus, skips to the grid.

**R35. Arrange** opens the whole list, numbered, with a drag handle, an editable number (as R31) and a remove button
for each film: a dialog on desktop, full screen on a phone. It is offered when the list has two films or more. Once
open, it stays open with one film and closes when none is left. When it closes, focus goes to "Arrange", or to the
picker's button if "Arrange" is gone. It is the only place to drag on a phone.

**R36. Dragging.** A hook of this project's own drags a film from anywhere on its card but its controls, with a mouse
in the desktop row, and from its handle in Arrange with a mouse or by touch. It scrolls at the edges, ends on Escape
leaving the order as it was, and cancels when the films listed or their order change under it. A drop is a move (R12).
The handle is out of the tab order, since the number does the same by keyboard, and the cards' links and posters don't
drag natively. A press that doesn't move is still a click.

**R37. A check in WebKit, in Firefox and on an iPhone before merge.** The ordering's browser test (R51) runs once in
WebKit and once in Firefox, by `stack-check.mjs`'s browser option or in Playwright's container, and dragging,
numbering and removing in Arrange are tried by hand on an iPhone. Outside Chromium the test's Arrange step drags the
handle by mouse, since only Chromium lets a test drag by touch; touch in WebKit is the iPhone's. CI stays on Chromium
alone (ADR-039). If dragging itself fails in any of them, `@dnd-kit/core` with `sortable` is the fallback; any other
failure is corrected where it is.

**R38. A hundred cards, measured first.** Before anything else is built on the row, a row of 100 films and its Arrange
are measured in a production build in Chromium with the CPU slowed 4 times, on desktop-wsl, CineXplorer's timing
machine, with 20 films in the pool, about as many cards as the grid draws at 1280 px. The row's first draw runs from
Next Up's answer until the row is drawn with its films in view whole, and holds the pool's grid, which waits for the
list and draws with it; Arrange's runs from its button's press until it is drawn the same way. Each figure is the
median of five runs, each in a fresh browser context, on a desktop-wsl that runs nothing else meanwhile. It is slow if
the row's first draw takes over 1,100 ms, Arrange's over 450 ms, a move until its next frame over 200 ms in the row or
225 ms in Arrange, or a drag's frames over 50 ms at the 95th percentile. The first draws' limits and Arrange's move's
guard against the pages getting slower: the Owner set them from measurements, with room for their spread. The row's
move's and the drags' were fixed before anything was measured.
Films out of view show only their poster: a card in the row keeps its poster's link, so its place in the tab order; an
Arrange row, whose poster has no link, keeps its poster, title and number. Either gets its other controls back when any
part of it comes into view, or when it takes focus. Render work that changes no behavior keeps films out of view from
being drawn again by a drag or a move, a poster-only film from running the card's own data, the pool's grid from being
drawn again by a move, and the first draw cheap. A figure measured over its limit after that work has its limit set by
the Owner from the measurement, as the first draws' were.

### The picker

**R39. One picker adds any film search offers, from either page:** a "+" button in the list's header, after "Arrange",
named for its list ("Add a film to Next Up", "Add a film to Favorites", its tooltip the same), opens in place into a
search field, focused in the same tap so a phone's keyboard comes up, with a magnifier at its start and its films in a
list that drops under it while it is used, on desktop and on a phone alike. The field is laid out at its full width at
once and revealed from the button outward over 0.2s, so nothing in it moves, and its list drops once it is fully open;
where the visitor asks for less motion it simply appears. On desktop it opens to 16rem; on a phone it takes the
header's line after the heading, and "Arrange" hides until it closes. It closes back to the button when focus leaves
it with nothing typed, or by Escape (below). The empty page's message keeps its field open (R44). The field reads
"Search for a film" while empty. Where the pointer can't hover its text is 16px, as the number field's is, since a
phone's browser zooms the page into a smaller field. It reads nothing until it is opened.

- Opening the field, a click or tap in it while empty, or Down in it lists the visitor's own films: the pool's ten
  newest on the Watchlist, and on the Library the ten highest rated watched films not in Favorites. From two
  characters it lists search's first ten (eight, once the suggestions endpoint feeds it, R41), with the visitor's own
  marked.
- Each film is one choice. On the Watchlist, choosing a film adds it to Next Up, a film not on the watchlist joining
  the watchlist with it; on the Library, to Favorites. A film already in the list says so with its number ("In Next Up
  at #3") and can't be chosen. When a film listed isn't yet watched, one line above the films says that adding a film
  not yet watched marks it watched, which takes it off the watchlist; its row doesn't repeat it.
- When the films can't be read, a message and Retry show in their place.
- Escape closes the list; with the list closed it clears the text, and with no text it closes the field to its button,
  which takes focus without showing its tooltip. Leaving the field closes the list.

**R40. After an add** the field clears and stays open, its list closes and focus stays in the field, so the next film
can be typed at once. Where the pointer can't hover, a choice instead closes the field to its button, which takes focus
without its tooltip or focus ring, so a phone's keyboard goes away and the toast and the row's scroll show; the next
film is a tap away. The add's toast says so, with its Undo (R19). Once the add is saved and the list has been read with
the film, the row scrolls to it, as Enter does (R31), and its number is changed on its card there; after several adds,
to the last one added, and not at all once the film has left the list. A failed add shows the save's error, as any
save's does, and scrolls nothing. The field belongs to the page: when a first film replaces the empty page's message
(R44), focus in the message's field moves to the list header's field, open, with what was typed in it and its list if
that was open. Where the pointer can't hover, a first film chosen in the message's own field moves focus to the header's
button instead, as any choice does there; a first film that arrives otherwise, as from another tab, still moves it to
the header's field, open.

**R41. Where its films come from.** From two characters the picker reads `GET /movies/search`, which already returns
the visitor's own state (`user_movie_data`), with the log picker's 300 ms pause, under a pagination context of its
own, so it never disturbs the catalog's or the log picker's. If `GET /movies/suggestions` is on `main` when the picker
is built, the picker reads that instead; if not, moving to it is later work.

- That endpoint is expected to answer up to eight films for a text of two characters or more (`tmdb_id`, `title`,
  `year`, `poster_path`), from a cache that holds films alone, with one hook in the browser that asks for it. This
  work then adds `user_movie_data` to each film, read for the requesting account after the cache, as `search_movies`
  does (null when signed out), and the hook passes it through. Nothing about an account enters the cache.
- The log dialog's `MoviePicker` keeps its own combobox and goes on calling that hook itself; the two share nothing
  else.

### The pages

**R42. Headers.** Each page keeps one `h1`: Watchlist, Library, History. Where the bar shows the page links (`lg` and
up) it is for screen readers only on those three pages; below `lg` it shows. The list's header is an `h2` ("Next Up",
"Favorites"), of the page name's size where that is hidden, with "Arrange" and the picker's button (R39). The grid has
a smaller `h2` on its sort line, with the number of films its read matches: "Later" on the Watchlist and "Watched" on
the Library, whichever filters are on. The Liked and Rated filters narrow the grid alone; Favorites stays.

**R43. An empty list** shows its header, with the picker's button, and a short strip saying what it is for. When every
watchlist film is ranked, the grid's place says that films added to the watchlist land there.

**R44. An empty page** (no film on the watchlist, or none watched with no filter on) shows one message in place of
both sections, with the picker's field, adding to Next Up on the Watchlist and Favorites on the Library, beside the
links it has now: Explore films on both, and Log a film on the Library.

- It appears once neither of the page's reads is under way and the last of each succeeded with nothing in it, and
  stays until one finds a film or fails. So ranking the only film doesn't show it, and a failed read brings back the
  sections with their Retry (R30).
- When filters match nothing, the Library's grid says "No films match" and offers Clear filters, as now, and Favorites
  stays.
- When the message and the sections replace each other, focus that was in the part that goes, or in Arrange, moves to
  the page's `h1`; this decides over R34 and R35. Focus in the message's field moves to the list header's field
  instead (R40). Nothing is dismissed, so nothing is stored.

**R45. History is its own page,** at `/history`, for signed-in visitors as the Library is (`ProtectedRoute`).
`/library/history` shows Not Found, as any other `/library/…` address does. The bar and the phone's menu read Explore,
Watchlist, Library, History while signed in, each the current link on its own address, and everything in the bar fits
at 1024px as before. The Library is its films alone, with no views and no "Library" navigation beneath its heading.
History's timeline, empty view, reads and scroll return are otherwise unchanged; a film opened from it still leads
"Back to History", at the new address, as Home's "Recently watched" does.

**R46. After logging from an empty page,** on the Library and History alike, focus goes to the page's `h1`, which is
there before and after the page fills, in place of the Library's current link (`LibraryLogButton`).

**R47. Home.** Home's watchlist section reads `sort=queue`, so its first, large film and its row follow Next Up, then
the pool newest first. Nothing on Home reorders or shows numbers.

### The policy, documents and tests

**R48. The privacy policy** (`PrivacyPolicy`) changes in the same pull request, with the merge's effective date:

- "Your movie lists" gains Next Up and Favorites, their order, and a film's last number in each; what the site
  operator can view in the admin area gains them, since `UserMovieDataAdmin`'s record page shows the four new fields.
- "Your Library shows your lists, and its History …" is rewritten, since History is its own page.
- Both statements that Undo can remove a film's latest recorded change, there and under "How long we keep things",
  also say that reversing a mark soon after making it does, and that the server keeps the film's state before a mark
  for two minutes for that.
- "Abuse limits" gains moves, counted by account. Home's signed-out disclosure (`HomeBand`) is checked against the
  text.

No advance notice is needed: it adds to what a list stores, for the purpose the policy already states.

**R49. Architecture records.** ADR-054, ADR-055 and ADR-056 (§ 8) are written with the work and read `Accepted` with
their date before it merges. The Status of ADR-048, ADR-050 and ADR-051 names the part superseded and by which.

**R50. Other documents.** Every living description of what changes is corrected: the charter (`META-PRD.md` § 2 and §
4), whose lines say the watchlist is reordered by dragging, says Next Up is; the README, the feature plan
(`plan-user-movie-data-features.md`) and the roadmap's launch entry, which describe History as the Library's;
TECHNICAL-OVERVIEW's account of writes and of the browser specs, with the lists and counts of specs in QUICK-REFERENCE
and the testing and quality-gates strategies. Everything that gives `/library/history` or `ROUTES.LIBRARY_HISTORY`,
uses the Library's two links, or lists the bar's or the menu's links changes too, found by a search when it is built:
a search for the address alone misses the lists in `NavBar.test.tsx`, `NavDrawer.test.tsx`, `sign-in.spec.ts` and
`phone-width.spec.ts`. Dated records stay as written.

**R51. Browser tests.** `library.spec.ts` follows History to its new address and the bar's new link. A new spec,
`list-order.spec.ts`, signed in on the seeded fixture films and skipped on staging: adds two films to Next Up from the
Watchlist, one by its number and one by the button; numbers the second 1, then drags it back in the row at 1280px, and
by touch in Arrange at 390px; finds the saved order after a reload and on Home; likes the first film, un-likes it, and
finds it back at its number; then, with both films marked watched and still in Next Up, favorites both from the
Library's picker, which lists them without a search, puts the second first in Favorites' Arrange, and finds Favorites
in that order and Next Up's unchanged after reloading each page; and scans every page it reaches for accessibility,
Home included (ADR-039), and Arrange and the picker's list while open. `phone-width.spec.ts` checks the bar at 1024px
with the fourth link.

## 5. Non-Goals

- **Ordering the pool by hand,** or one order for the whole watchlist: a place would have to be kept on every add and
  removal, and numbers on films nobody ranked would change whenever something above moved.
- **Dragging from the grid:** it is virtualized and pages by 100, so once it is scrolled the row is off screen.
- **A favorite control on cards or the film page's panel,** or a Next Up control there.
- **Reordering on Home,** and moving Home's rows to the new edge arrows.
- **A compact card, and three columns on a phone in portrait:** at 390px a card would be about 114px wide, under
  `MovieCard`'s 138px.
- **A History row for favoriting or moves.** Favoriting records the like it makes, and adding to Next Up the watchlist
  addition it makes.
- **Restoring a row's sideways scroll on return.** Home's rows don't either.
- **Reversing a log entry by pressing a control again,** or a mark older than two minutes.
- **Search suggestions, search-page filters, and lists or collections.**
- **Reserving the page scrollbar's space,** so that going between a long page and a short one doesn't shift it
  sideways. It affects every page and nothing here depends on it.
- **A redirect from `/library/history`:** the site hasn't launched.
- **Keeping a place across the deletion of a film's record.**

## 6. Technical Considerations

**What a move costs.** It locks and renumbers at most 100 rows of one user in one transaction. A list reads in one
page (`page_size` allows 100). Each save already refetches every loaded page of the grid (`libraryKey`); the list adds
one read of at most 100 films. No index is added: every query reads one user's rows first.

**Concurrency.** Joins, moves and presses of one user serialize on the user's row. A leave locks only the film's own
row and counts its number in the same transaction. A stale tab moves one film and never overwrites an order. The tests
cover two joins for one remaining place, a move against a leave, a move against `delete_records`, and a join in each
list at once, without a deadlock.

**Accepted limits.** Each is rare, nothing stored in the visitor's data is wrong, and the next read shows what is
saved:

- Two films moved within a moment of each other may be saved in either order.
- Two films leaving the same lists at the same moment each count the other as still there, since a leave locks only
  its own row, so an Undo or a reversal can bring one back a place from where it would come back had they left one
  after the other. It takes two tabs, or an entry write and an Undo, crossing in flight.
- A card shows this tab's own last save over a newer read, as now (`useUserMovieState`), so a refused move can leave
  it behind another tab's change.
- After a later read of a list fails, the picker counts a film in that list whenever the film's own state says so,
  though the list's last read left it out, as when another tab took it out after the search: its row says it is in
  the list and can't be chosen, the list's message and Retry show above the films, and Retry shows what is saved.
- A record save or an entry write whose answer is lost shows its failure, though it may have been saved. The lists can
  then stay as they were until the next read, and a card's marks until that film's next save in the tab or a reload,
  as now.
- A read made while the server is still working on a write, such as a move whose connection dropped, shows the order
  before it, until the next read.
- The row and the pool are read separately, so a film that has just moved between them can show in both, or in
  neither, until the next read. After a failed read, a film that has just left can still show until Retry; moving it
  is refused (R25).
- The empty page's message can show until the next read when another tab moves the only film between the page's two
  reads, or this one does while a list is first read.
- A save made after a log can still be undone with it, which ADR-051 accepts of an older Undo.
- A reversal that fails in the database after reading its memory has used it up: pressing again is an ordinary save,
  as when the cache loses the memory.
- An account deleted from the admin while its owner joins, moves or presses can deadlock with that write; PostgreSQL
  ends one of the two, which shows its failure. A single deletion that loses leaves nothing behind, since the admin
  logs and deletes it in one transaction. A bulk deletion through the admin's Delete selected action has by then
  written its log, which that action commits before deleting, so the log names accounts that still exist.
- The picker's search asks for two characters and offers the first few matches, so a film whose title is one
  character, or is far down its matches, can't be picked by its title.

**Migration and rollout.** The migration runs while the old containers still serve (`deploy.sh`). The flags' database
defaults (R4) keep the old code's saves working until the new ones start. A rollback reverses the migration and loses
the lists.

**Size.** About 6,600 changed lines, or 7,600 to 7,900 with the overrun recent work has had. It stays one change: its
parts share the storage, the row and the picker. Search suggestions stand apart, and are a separate change.

**Order of the build.** History's page comes first (R45). The row is measured (R38) before anything else is built on
it. The picker comes last, and never waits for the suggestions endpoint (R41).

**What else edits the same files.** A separate change adds search suggestions. Until it merges, `MoviePicker.tsx`,
`useMoviePickerItems.ts` and `SearchField.tsx` are its to change. Both changes edit `PrivacyPolicy.tsx`,
`sign-in.spec.ts`, `phone-width.spec.ts`, the lists of browser specs, and the regenerated `frontend/openapi.json` and
`frontend/src/types/api.ts`, and may both edit `lib/queries.ts`, `types/movie.ts` and `throttles.py`; whichever merges
second brings the other's in first. Search suggestions also changes `legal-pages.spec.ts`, `PhoneNavBar.tsx`, and the
tests that pick a film in the log dialog, `LibraryLogging.test.tsx` among them, which this change edits too. `node
scripts/worktree.mjs overlap` runs on all of these files before each of the two merges, since it also reports another
worktree's uncommitted edits. If search suggestions merges first, it removes `getMoviePickerPaginationContextId`, and
this work's counter for moves uses the base class it moves `SaveThrottle`'s counter to; otherwise it extends
`SaveThrottle`, so that the expiry that change corrects is corrected for both. Until then a move's count, like a
save's today, can outlive its minute if its key expires between the two commands that check and increment it; nothing
reads it again.

**Tests.** Backend tests use the real test database and cache, with no TMDB call beyond the client boundary. Frontend
tests mock the network with MSW, query by role and name and act through `userEvent`. A reversal's two minutes are
tested by controlling time, not by waiting.

**Privacy.** Both lists are private to their owner. The memory of a mark (R16) holds a record's ID, marks, join times
and ranks, and nothing that names its owner.

## 7. Design Considerations

- **Tokens and recipes.** The arrows, the number field, the strips and the handles use semantic tokens and existing
  recipes, never raw values. "Arrange" and the picker's "+" use button variants already there, and its field the input
  recipe.
- **Names.** The number field is named for its film and list ("Place of {title} in Next Up"), each remove button for
  its film, and the handle is hidden from assistive technology, since the number does its work. Targets are at least
  24 by 24px, and on touch no smaller than the card menu's 32px.
- **Motion.** The row's scrolling and a drop's settling are instant under `prefers-reduced-motion`.
- **The design study** for these pages is outside this repository; where it differs, this PRD holds.

## 8. Design Decisions

- **D1: a ranked head and a pool** (R1), over a pick capped at 6 or 12, where the seventh film has nowhere to go, and
  over one full order (§ 5). Joining the watchlist then needs no bookkeeping. _ADR:_ ADR-054 (new).
- **D2: Favorites shares Next Up's design** (R2, R26), over a separate capped pick: one row, one way to add, one way
  to move. Favoriting likes, so "favorite" always means a film seen and liked. _ADR:_ ADR-054 (new).
- **D3: a flag and a place on the film's record** (R4), over a table of placements, which the database can't hold to
  "in Next Up means on the watchlist" or "favorite means liked". _ADR:_ ADR-054 (new), extending ADR-047's record.
- **D4: joining and leaving are record saves; moving is its own operation** (R6, R12), over one operation that writes
  a whole order, which a stale tab would overwrite. A position in a save applies only to a join, so a save can't move
  a film by accident. _ADR:_ ADR-054 (new), extending ADR-051's supplied fields.
- **D5: a move goes through the film's own queue, and its list isn't read while moves are on their way** (R23, R24),
  over guessing from later reads what the server did with a move, which reads that overtake it get wrong, and over a
  queue for the whole list, which would let a move overtake the film's own add. _ADR:_ ADR-054 (new).
- **D6: a leaving film keeps its number, not its stored place** (R9): in a simulation of 2,000 returns after a
  renumbering, fewer than half came back at their number when the stored place was kept. _ADR:_ ADR-054 (new).
- **D7: 100 films, refused with 409** (R3), over no limit, which would need paging inside a row and a drag across
  pages. _ADR:_ ADR-054 (new); the message's words are `none`, tactical.
- **D8: filters and sorts on the Library endpoint** (R13), over routes of their own: the pages' reads, refetching and
  paging already go through it. A sort that can't apply is refused with 422, as other bad queries there are. _ADR:_
  ADR-054 (new). Home's order is covered by ADR-046.
- **D9: no new kind of History row** (§ 5). _ADR:_ ADR-054 (new).
- **D10: the server reverses a mark** (R14 to R18), over better toasts only, which still cost a film its place once
  the toast goes, and over working it out in the browser, which knows neither what a save still on its way will change
  nor what another tab saved. _ADR:_ ADR-055 (new), superseding ADR-051 in part (that a reversal writes a row and only
  an Undo removes them).
- **D11: the memory is a cache entry checked against `updated_at`** (R16), over a stored field, which would keep that
  state until the film's next change. Production's cache is 48 MB and shared, so an entry can be lost; the press is
  then ordinary. _ADR:_ ADR-055 (new).
- **D12: the answer is additive, and toasts read its `before`** (R17, R19, R21), over wrapping the record: the shipped
  `saveFeedback` would read a wrapped answer to a watchlist addition as a removal, and offer an Undo of every field.
  _ADR:_ ADR-055 (new), superseding ADR-048 in part (the state an Undo compares, an entry's included; when a save or
  an Undo shows a toast; which toasts offer Undo). ADR-048's rule that an Undo offers no further Undo stays. Which of
  a list's own changes show a toast extends ADR-048 and is recorded in ADR-054. A toast's length is `none`, tactical:
  the shared settings allow an override.
- **D13: "Don't restore" in place of Undo on a reversal** (R20), stated as the exact save it sends, since describing
  it by its outcome was wrong for several combinations of marks. _ADR:_ ADR-055 (new).
- **D14: one row that scrolls sideways** (R26 to R28), over a section that grows, which pushes the grid down and drags
  on two axes, and over showing a first row with the rest leading the grid, which cuts the list in two. _ADR:_ ADR-056
  (new); exact sizes and spacing are `none`, tactical.
- **D15: a number field, with dragging inside the ordered list** (R31 to R36), over dragging alone: typing works
  anywhere, by keyboard and by touch, and dragging needs a non-dragging equal in any case (WCAG 2.5.7). Values that
  aren't places restore the number, over an error message for a slip. _ADR:_ ADR-056 (new), superseding ADR-048 in
  part (a card's controls).
- **D16: a small drag hook of our own** (R36). In a trial over 17 cases in Chromium, with Firefox and WebKit without
  touch, it passed all but keyboard dragging. `@dnd-kit/core` passed all but needed much the same handling and has had
  no release since December 2024; `@dnd-kit/react` lost a drop at the list's end; Pragmatic drag and drop didn't start
  by touch on the handle and misplaced drops in WebKit. Safari itself and real phones weren't tried, so R37 checks
  them and names the fallback. _ADR:_ ADR-056 (new).
- **D17: films out of view show only a poster if 100 cards are slow** (R38), over virtualizing the row, which would
  put the films a drag passes out of the page. _ADR:_ `none`, tactical.
- **D18: any film search offers, in a plain list** (R39 to R41), over the page's own films only, which can't add a
  film just heard of; with the visitor's own first; and over a combobox, whose options can't hold two actions. _ADR:_
  ADR-056 (new). Where its films come from is `none`, tactical.
- **D19: headers, and one message for an empty page** (R42 to R44). _ADR:_ ADR-056 (new), superseding ADR-050 in part
  (the empty views); wording is `none`, tactical.
- **D20: History on its own page** (R45, R46), over the Library's second view, whose links put a line on the Library
  that the Watchlist lacks, and over tabs on the grid's header, below Favorites. History also covers more than the
  Library: additions to the watchlist, likes and ratings. The name stays: "Diary" would suggest only viewings. _ADR:_
  ADR-056 (new), superseding ADR-050 in part (the bar's links, the Library's two views, where focus goes after logging
  from an empty one, and the Library's browser journey).
- **D21: one more browser spec** (R51), over growing `library.spec.ts`, whose journey is already long, and one run in
  WebKit before merge over a WebKit tier in CI (R37). _ADR:_ ADR-056 (new) records the spec; the tier stays on
  Chromium, covered by ADR-039.
- **D22: the policy's text** (R48). _ADR:_ covered by ADR-052.
- **D23: the order of the build, and the files shared with search suggestions** (§ 6). _ADR:_ `none`; they order
  delivery and decide nothing about the system.

**ADRs this work delivers:** ADR-054 (new), ordered lists, extending ADR-047, ADR-048 and ADR-051; ADR-055 (new),
reversing a mark, superseding ADR-048 and ADR-051 in part; ADR-056 (new), the personal pages and the drag hook,
superseding ADR-048 and ADR-050 in part.

## 9. Success Criteria

### Implemented

1. **The journey.** `list-order.spec.ts` passes against a worktree's browsable stack and in CI: every step R51 names,
   the saved order after a reload and on Home included. Run against staging, it is skipped. `library.spec.ts`,
   `sign-in.spec.ts` and `phone-width.spec.ts` pass with the four links. (R26, R31 to R36, R39, R45, R47, R51)
2. **Stored form.** Model tests show the database refuses a ranked film off the watchlist, an unliked favorite, and a
   listed film with no rank; the migration test shows existing records in no list, and its reversal. (R4)
3. **Joining and leaving.** API tests show: each flag supplying its companion, with its change row once and none when
   nothing changed; every contradiction answering 400 and reading nothing from TMDB; a position, one past the end, and
   0 or text answering 422; a listed film not moved by a save; each path out of a list (a record save, a new entry, an
   edited entry's like) leaving it with its number kept; and the 101st refused with its message and none of the
   visitor's data changed, in each list, for a film already stored and one that isn't. (R1 to R3, R6 to R9)
4. **Returning.** Tests show an Undo and a reversal rejoining at the kept number after the list was renumbered
   meanwhile, and last when it is shorter; after the record was deleted, an Undo joining last with a new join time,
   and a press being an ordinary save with `reversed` false; an Undo and a reversal into a full list restoring the
   rest and naming it; and an Undo naming only the watchlist leaving the film in the pool. (R7, R9, R10, R18)
5. **Moving.** API tests show a move to each end, the middle and past the end; numbers of the other films closing up;
   no change to any flag, join time, `updated_at` or History; 409 for a film not listed, with no record, or another
   user's; 422 and 401; films in both lists, in different orders, keeping the other list's order when one is moved in
   either; and the 121st move in a minute answering 429 while saves still pass. The concurrency cases § 6 names pass
   with no deadlock. (R11, R12)
6. **Reading.** API tests show the pool, Next Up, Favorites and the watched films not in Favorites; `place` ascending
   whatever the direction, and refused with neither or both; `queue` in order, and refused without `watchlist`; the
   other sorts unchanged; and the flags wherever `UserMovieDataSchema` is served. The committed OpenAPI schema and
   types match. (R5, R13)
7. **Reversing.** API tests show, for each of the five marks, a press putting back every field the mark changed, join
   times and place included, with a join time and a rank from before an earlier removal back as they were, with the
   mark's History rows gone and none written; no reversal after two minutes, after another save, after an entry's
   create or edit, for another field or value, without `press`, or after a reversal; a reversal after an entry's
   deletion; a press with two fields, another field or `undo` answering 400; a lost entry and a failing cache making
   the press an ordinary save; and the answer's `before`, `reversed` and `full_lists`. (R14 to R18)
8. [~] **Toasts and Undo.** Component tests show each of R19's titles and descriptions with its Undo and length; Watched
   then Like before it returns then Undo restoring the watchlist; a reversal's toast with no Undo, and with "Don't
   restore" exactly when other fields were restored; "Don't restore" sending the save R20 states for a like, a rating,
   a favorite and an un-mark of Watched; a log's Undo leaving an earlier press alone; a failed restore's "Try again"
   sending only the restore and staying until dismissed; and a full list's message, after a reversal that restored
   nothing else included. (R19 to R22)
   _Replaced by 18, which carries R22's refused Undo of Watched (amendment of 2026-11-30)._
9. **Moves in the browser.** Tests show a move shown before its answer; a read under way dropped; no read of the list
   until the last of several moves settles, and then one; Home's watchlist refreshed after a Next Up move only; a move
   waiting for the film's own add; a failed move's message, and a refused one's with the Library refreshed; the order
   shown after a failed move being the one its read returned, whether or not it holds the move; the announcement; and
   nothing applied after the account changes. (R23 to R25)
10. **The row.** Tests show the row's films and the pool's apart; the counts at 390px, 768px and 1280px, with no card
    under 138px; arrows only on edges with more; the grid appearing with the list, and measured again when the section
    above changes; and each failure's message and Retry, with what was shown kept on a later one. (R26 to R30)
11. **Numbers, focus and Arrange.** Tests show Enter, leaving, Escape, past the end, and each value that isn't a
    place; ranking a pool film by number, button and menu; leaving by button and menu; focus after each of R34's
    cases, in the row, the grid and Arrange; the skip link; a move in Favorites' Arrange naming `favorites`, with
    films also in Next Up, and leaving Next Up as it was, and one in Next Up's naming `next_up`; Arrange not offered
    with one film, and, once open, staying with one, closing with none, and focus after closing with two, one and
    none; and a drag ending on Escape and cancelling when the list changes. (R31 to R36)
12. **The picker.** Tests show the "+" opening the field in place by a click, a tap, Enter and Space, focused,
    revealed at its full width with its list after, with the visitor's own films, and closing to the button when left
    empty and by Escape with no text, focus then on the button without its tooltip; "Arrange" hidden while it is open
    on a phone; both pages' own films and search results with their marks; choosing a film not on the watchlist, one
    in the pool and one not a favorite, and a film already in the list not chosen; the note on an unwatched film;
    after an add the field cleared and open, its list closed and focus kept, or on a touch screen closed to its
    button, its toast, and the row scrolled to the film once read, but not after a failed add or once the film has
    left; the field's 16px text where the pointer can't hover; nothing read until it is opened; focus moving to the
    header's open field as the empty page fills, and to the button where it went to the field; read failures with
    Retry; and its reads carrying a pagination context of its own, or the suggestions read's with the account's state
    and nothing of it in the cache. (R39 to R41)
13. **Pages.** Tests show the headers at each width with one `h1`; the grid's count; each empty view, with the message
    neither flashing when the only film is ranked nor hiding a failed read's Retry; focus when the message and the
    sections swap, on the heading after the last film on the watchlist is removed, and after logging from an empty
    Library and History; `/history` for a signed-in visitor, a signed-out one sent to sign in and back, and
    `/library/history` Not Found; the four links, each current on its own address; and "Back to History". (R42 to R46)
14. **The documents.** The three ADRs read `Accepted` with their date, and the Status of ADR-048, ADR-050 and ADR-051
    says what § 8 says. The policy reads as R48 says. A search finds `/library/history`, `LIBRARY_HISTORY` and the
    Library's two views in no route, link, list of links or living description; the Not Found tests, module paths such
    as `library/historyTimeline` and dated records may match. The documents R50 names read as it says. (R48 to R50)

### Proven before merge

15. **A hundred cards.** The measurement R38 describes is recorded, and every figure is within its limit, with the
    posters-only rule in place if it was needed. (R38)
16. [~] **WebKit and an iPhone.** `list-order.spec.ts` passes once in WebKit, and dragging, numbering and removing in
    Arrange work on an iPhone, both on the implementation that ships, the hook or the fallback, with the outcome
    recorded. (R37)
    _Replaced by 19, which adds Firefox (amendment of 2026-12-01)._
17. **The pages by hand.** On the local stack, signed in, at 1280px and 390px: a visitor with ten films in Next Up
    puts any of them at any number by typing and by dragging; adds a film just heard of from the picker, finds the row
    scrolled to it and numbers it 1 there; likes a ranked film, un-likes it, and finds it back at its number with no
    row in History; sees the same order on Home; and, with both lists holding films and both pages long enough to
    scroll, so that their content is equally wide, finds the two pages' headers, rows and grids at the same places.
    (R26 to R47)

### Implemented, replacing criterion 8

18. **Toasts and Undo.** Component tests show each of R19's titles and descriptions with its Undo and length;
    Watched then Like before it returns then Undo restoring the watchlist; a reversal's toast with no Undo, and with
    "Don't restore" exactly when other fields were restored; "Don't restore" sending the save R20 states for a like, a
    rating, a favorite and an un-mark of Watched; a log's Undo leaving an earlier press alone; a failed restore's "Try
    again" sending only the restore and staying until dismissed, except a refused un-mark of Watched, whose message
    gives the server's reason with no "Try again"; and a full list's message, after a reversal that restored nothing
    else included. (R19 to R22)

### Proven before merge, replacing criterion 16

19. **WebKit, Firefox and an iPhone.** `list-order.spec.ts` passes once in WebKit and once in Firefox, and dragging,
    numbering and removing in Arrange work on an iPhone, all on the implementation that ships, the hook or the
    fallback, with the outcome recorded. (R37)

## 10. Open Questions

None.

## Amendments

- **2026-11-25, the boundary:** the task list was forecast at about 1,000 lines, this project's size mark, and the
  change comes near 10,000 lines with the planning documents. It stays one work unit (Owner). An independent review of
  the server's part (R1 to R18) runs when that part is built, so the review of the whole change reads the browser's part
  against a contract already reviewed, and one review can hold it. Cutting at the server was weighed and declined: it
  leaves an API that nothing uses, and costs a second PRD, verification and close. _ADR:_ `none`, it settles no design.
- **2026-11-25, touch in WebKit (R37):** the WebKit run of R51's test drags Arrange's handle by mouse, since only
  Chromium lets a test drag by touch, and the iPhone check covers touch in WebKit. The task list's review found the test
  and R37 disagreeing. _ADR:_ `none`, it settles no design.
- **2026-11-27, two accepted limits (§ 6):** the independent review of the server's part found two rare cases at the
  edges of its locks and the mark's memory: a reversal failing in the database after reading its memory, which leaves
  the next press an ordinary save, and an account deleted from the admin during a list write, which can deadlock with
  it. § 6 accepts both, and its preamble now says the visitor's data, since a bulk admin deletion that loses leaves the
  admin's log naming accounts that still exist (Owner). A third case, a film leaving both lists while another of the
  account's films changes between its two counts, was fixed instead: `apply_list_leaves` counts both in one
  statement. _ADR:_ `none`, it settles no design.
- **2026-11-27, Arrange out of view (R38):** 100 cards measured slow on every figure, so films out of view show only
  their poster. A card in the row keeps its poster's link, and with it its place in the tab order, but an Arrange row's
  poster has no link. Out of view, an Arrange row keeps its poster, title and number, so Tab reaches every film in the
  same order, and its remove button and handle return when it comes into view or its number takes focus (Owner). _ADR:_
  `none`, tactical, as D17.
- **2026-11-27, render work (R38):** measured again with posters out of view, five figures were still over. The same
  build at 16 films put the drags and the row's move under their limits, so their excess lies in the films out of view,
  but both first draws and Arrange's move were over even there. Render work that changes no behavior follows, measured
  with the same limits; a figure still over gets its limit from the Owner (Owner). _ADR:_ `none`, tactical.
- **2026-11-27, the first draw's limit (R38):** after the render work, measured on desktop-wsl, the moves and drags
  passed (moves 170 and 188 ms, drags 16.8 ms at the 95th percentile), and the first draws read 323 ms for the row and
  364 ms for Arrange, 205 and 234 ms at 16 films. The Owner set a first draw's limit at 400 ms, leaving room for
  run-to-run variance, and R38 now states its machine, its limits and its remedies as they stand (Owner). _ADR:_
  `none`, tactical.
- **2026-11-29, the first draws' limits again (R38):** since the grid waits for the list, the row's first draw holds the
  pool's grid, so the 400 ms set on the row alone no longer measured the same span. After render work that keeps closed
  tooltips' portals and the sort's options from mounting and a move from drawing the grid again, measured on desktop-wsl
  with 20 films in the pool, the moves and drags passed (179 and 190 ms, drags 16.8 ms), and the first draws read
  916 ms for the row and 395 for Arrange, which read 402 once in a diagnostic run. The Owner set the row's first draw's
  limit at 1,000 ms and Arrange's at 450, as guards against regressions with room for their spread, and R38 now states
  each first draw's span and the pool's size (Owner). _ADR:_ `none`, tactical.
- **2026-11-30, how a figure is counted (R38):** each figure had been the worst of three runs, a rule set in 3.6 before
  any figure was seen. On a desktop-wsl held for the runs alone, one build's worst row first draw read 1,113 ms in one
  set of three and 954 in the next, its medians 946 and 927, and Arrange's worst move read 189 to 227 ms across three
  sets on builds with the same Arrange code, so the worst of three passed or failed the 1,000 and 200 ms limits by
  chance. Each figure is now the median of five runs, every limit unchanged, and R38 states it (Owner). _ADR:_ `none`,
  tactical.
- **2026-11-30, a refused Undo of Watched (R22):** an Undo that would un-mark Watched on a film with a rating or
  entries is refused by the server, so "Try again" could not succeed; since 4.3 its message shows the server's reason
  instead, as the shipped controls did before this work. The verification's independent pass found R22 silent on it,
  and R22 now states it (Owner). The fix check after it found criterion 8 still asking "Try again" of every failed
  restore: criterion 18 replaces it, carrying the exception. _ADR:_ `none`, it settles no design.
- **2026-11-30, the picker after a failed read (§ 6):** the fix check after the verification's fixes found the picker
  counting a film in a list after a failed read whenever the film's own state says so, though the list's last read
  left it out (R40's "the list decides" holds only while the list can be read). Telling a save of the film since that
  read from older state needs bookkeeping the code doesn't hold; the case needs another tab's change and a failed
  read, and the row shows the message and Retry. It is an accepted limit (Owner). _ADR:_ `none`, tactical.
- **2026-12-01, the Owner's check by hand (R31, R37, R39):** in Firefox at 2048px and on an iPhone. The iPhone's number
  pad has no Enter key, and its check key closes the keyboard by leaving the field, so a number typed there moved its
  film without scrolling to it: leaving the field for no other control now scrolls as Enter does. In Firefox the row's
  scroll after Enter stopped short of the moved film where Chromium's didn't, and no check ran in Firefox: R51's test
  now runs once in Firefox too, and criterion 19 replaces 16. The Library's picker said on every film not yet watched
  that adding it marks it watched: one line above the films says it now (Owner). _ADR:_ `none`, tactical.
- **2026-12-02, Arrange's move and the row's first draw (R38):** measured on desktop-wsl after the check by hand's
  fixes (`253c5741`), Arrange's move read 203 ms (193 to 208 over five runs), over its 200 ms limit, and every other
  figure was within. Against the build before those fixes, back to back, Arrange's move read 207 and 215 ms, 8 ms apart,
  within the 10 ms set before the runs, so the 203 is spread between sets, not the fixes' cost; since its reveal was
  deferred, Arrange's move has read 185 to 215 ms across sets. The row's first draw read 986 ms in the count and 1,068
  in the back-to-back run three minutes before. The Owner set Arrange's move's limit at 225 ms and the row's first
  draw's at 1,100, as guards against regressions with room for their spread (Owner). _ADR:_ `none`, tactical.
- **2026-12-02, the Owner's re-check (R40):** on the iPhone, after an add the picker left the visitor among its results,
  with no sign of where the film landed in the row. The picker still stays open after an add, as screens that add
  several items from a search do, and closing it now scrolls the row to the last film it added (Owner). _ADR:_ `none`,
  tactical.
- **2026-12-07, the picker as a search field, and the arrows (R28, R30, R34, R35, R39, R40, R42 to R44, R51, §§ 6 and
  7):** at the Owner's re-check the picker, a dropdown on desktop and a full-screen panel on a phone that stayed open
  after each add, still felt wrong: it left the visitor in a panel after adding one film. As Letterboxd's list editor
  does, a search field now sits ready in the list's header; choosing a film adds it, clears the field, closes its list
  and keeps focus there for the next, the add's toast confirms it, and the row scrolls to the film. Each film is one
  choice, so the Watchlist's field adds to Next Up and no longer to the watchlist alone, and a film's number is
  changed on its card. The field's text is 16px on touch screens, since the picker's 14px field zoomed an iPhone's
  page. The row's arrows fade in and out (Owner). _ADR:_ ADR-056's picker and header passages, still Proposed,
  rewritten.
- **2026-12-07, the picker's button (R34, R35, R39, R40, R42, R43, § 7, criterion 12):** at the re-check of the
  search field the Owner found it too wide on both, and its own line under the header on a phone awkward, and
  suggested a small control that opens into the field. A "+" button now sits after "Arrange" and opens in place into
  the field, focused in the same tap, so typing still starts after one tap; "+" rather than a magnifier, since the
  site's search already uses one, with a magnifier inside the open field (Owner). The row's arrows now fade over
  0.25s, the first 0.15s having read as instant (Owner). _ADR:_ ADR-056's picker and header passages, still Proposed.
- **2026-12-07, the "+" at the re-check (R39, R40, criterion 12):** the field's contents shifted as it grew, so it is
  now laid out at full width and revealed, its list dropping once it is open; Escape's return to the button showed its
  tooltip, which felt stuck, so the return shows none; on a phone the keyboard stayed up after a choice and hid the
  toast, so on a touch screen a choice closes the field to its button (Owner, "as recommended, agreed"). _ADR:_
  ADR-056's picker passage, still Proposed.
- **2026-12-07, the code review (R30, R40, § 6):** R30's rewrite for the search field had moved "where they take the
  number's place" from the picker onto the row and Arrange, which show the message and Retry beside their films with
  their numbers, as designed and built; the wording is restored. R40 now says what the empty page's hand-off carries
  (the typed text and the open list) and when it goes to the header's button on a touch screen: after the field's own
  choice, not when a film arrives otherwise, a rule 6.14 built from its brief but R40 never stated. § 6 accepts two
  films leaving the same lists at once each counting the other, the cost of a leave locking only its own row (Owner,
  "approved", with the review's dispositions). Criterion 12 unchanged: its tests still show both hand-offs. _ADR:_
  ADR-054's consequences gain the limit.
- **2026-12-07, the "+" after a typed search (R40):** at the Owner's check by hand, a choice made after typing left
  the "+" on the iPhone with its focus ring, which Safari shows for focus moved by code after keyboard input; on a
  touch screen the return now shows no ring, as it shows no tooltip (Owner, "yes, approved"). Escape's return on
  desktop keeps its ring, a keyboard user's. Criterion 12 unchanged.
