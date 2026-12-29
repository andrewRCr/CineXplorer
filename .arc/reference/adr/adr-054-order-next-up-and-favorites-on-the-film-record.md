# ADR-054: Order Next Up and Favorites on the Film Record

## Status

Accepted (2026-12-07); Superseded in part by
[ADR-075](adr-075-add-to-next-up-from-any-film-and-hold-each-list-to-ten.md) (each list's limit of 100, and the refusal
of a save into a full Next Up) and [ADR-073](adr-073-say-what-a-press-did-in-one-line-and-let-the-keyboard-reach-it.md)
(naming each list a save takes a film out of when the visitor did not name that list).

Extends [ADR-047](adr-047-track-film-facts-and-viewing-entries.md)'s film record,
[ADR-051](adr-051-record-private-movie-changes.md)'s fields a save supplies, and
[ADR-048](adr-048-expose-film-tracking-through-shared-controls.md)'s rules for which saves show a toast.

## Context

The Watchlist and the Library list a visitor's films by date added, rating, title or release. Neither lets a visitor
say which watchlist films come next, or which liked films they hold dearest, in an order of their own.

Several shapes were weighed:

- **A small capped pick** of six or twelve films: the seventh film has nowhere to go.
- **One order for the whole watchlist:** every addition and removal would need a place, and the numbers of films
  nobody ranked would change whenever a film above them moved.
- **A ranked head and an unranked pool (chosen):** the visitor orders the films they care about, and joining the
  watchlist needs no bookkeeping.

Where the order lives was weighed too. A table of placements is the usual form, but the database couldn't hold it to
"a film in Next Up is on the watchlist" or "a favorite is liked". A whole order written in one request is simple, but
a stale tab would overwrite a newer order. A film that leaves and returns needs somewhere to come back to: in a
simulation of 2,000 returns after the list was renumbered meanwhile, fewer than half came back at their number when
the film kept its stored place, against all of them when it kept its number.

The Library endpoint already serves the pages' reads, their refetching and their paging, so new routes for list reads
would duplicate that path. A list without a limit would need paging inside a row and dragging across pages.

## Decision

We will keep two ordered lists of a visitor's films: **Next Up**, an ordered head of the watchlist, whose other films
are the pool, sorted as the page sorts them; and **Favorites**, an ordered list of liked films, built the same way: one
row, one way to add, one way to move. Favoriting likes a film, and a like marks it watched (ADR-051), so a favorite
is always a film seen and liked.

**Storage.** The film record gains `user_next_up` and `user_favorite`, false by default in the database as well as in
the model, so saves from code that predates them keep working while a deploy migrates first, and `next_up_rank` and
`favorite_rank`, positive and nullable. Check constraints hold that a film in Next Up is on the watchlist, a favorite
is liked, a listed film has its list's rank, and a rank is at least 1. A film's number is its index in its list,
ordered by rank and then film ID, so a film leaving changes no other row. The migration puts no existing film in a
list; reversing it drops the order. The ranks stay on the server; the flags are in every answer that carries a film's
state.

**Joining and leaving are record saves** (ADR-043's one PATCH). A list's flag supplies its companion, the watchlist or
the like, as if the caller had sent it, so the change record (ADR-051) records the addition or the like it makes;
there is no new kind of History row, and favoriting and moving record nothing of their own. A save that contradicts a
list's rules answers 400 before any request to TMDB. A position applies only to a join, at that number or last past
the end, so a save never moves a listed film by accident; a join without one is last. Each list holds at most 100
films: the 101st is refused with 409, and nothing of the visitor's changes. A film leaves a list by any path, a save
or an entry write, when it leaves the watchlist or loses the like, or when its own flag is sent false, which keeps the
like. It keeps the number it had then in its rank, and an Undo returns it there, or last if the list is now shorter
(an Undo into a full list restores the rest and names the list instead of failing).

**Moving is its own operation:** `PUT /user-movie-data/{tmdb_id}/place` with the list and a position puts a listed
film at that number. It changes ranks alone, never a flag, a join time, `updated_at` or History, reads nothing from
TMDB, and answers 409 for a film not in that list. Moves have their own counter, 120 a minute for each account, apart
from saves.

**Locks.** Joins, moves and presses of one user lock the user's row first, then the members of each list they may
renumber and the film's own row, in one ID order, and renumber only rows still listed once locked, so a departing
film's kept number is never overwritten. A leave locks only its own row and counts its number in the same
transaction.

**Reads** go through the Library endpoint, which gains `next_up` and `favorite` (a true one filters, a false one
narrows, so the pool is the watchlist without Next Up), `sort=place` for a list's own order, and `sort=queue` for Next
Up then the pool newest first. A sort that can't apply answers 422, as other bad queries there do.

**In the browser,** a move goes through the film's own queue of writes, so it never overtakes the film's add or
removal, and a list isn't read while its moves are on their way, so a read that overtakes a move can't undo it on
screen. Adding a film to a list or taking it out shows a toast with Undo ("Added to Next Up", "Moved out of Next Up",
"Added to Favorites", "Removed from Favorites"), and a save whose rules take a film out of a list the visitor didn't
name says so ("Also removed from Favorites."). A move shows no toast; it is announced to assistive technology.

## Consequences

### Positive

- The database itself refuses a list member off the watchlist or unliked, for every writer.
- A stale tab moves one film and never overwrites a newer order; a refused move leaves the order as saved.
- A film that leaves and returns by Undo comes back to its number, whatever was renumbered meanwhile.
- The pages' reads, refetching and paging stay on one endpoint, and a list reads in one page.
- History stays as it was: favoriting and adding to Next Up record the like or the addition they make.

### Negative

- A move renumbers up to 100 rows of one user in one transaction, and a save joining both lists up to 198; every
  press locks both lists' members, up to 200 rows, since which list it may rejoin is known only once it is locked.
- Two films moved within a moment of each other may be saved in either order.
- Two films leaving the same lists at the same moment each count the other as still there, so an Undo can bring one
  back a place from where it would come back had they left one after the other.
- A kept number is a number, not a place: a film returning after many changes lands where that number now is.
- Rolling the migration back loses every list; a film's place doesn't survive the deletion of its record.
- A visitor with more than 100 films they would rank must leave the rest in the pool.
