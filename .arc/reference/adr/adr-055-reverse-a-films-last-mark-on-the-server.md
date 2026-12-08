# ADR-055: Reverse a Film's Last Mark on the Server

## Status

Accepted (2026-12-07)

Supersedes [ADR-048](adr-048-expose-film-tracking-through-shared-controls.md) in part (the state an Undo compares, an
entry's included; when a save or an Undo shows a toast; which toasts offer Undo), and
[ADR-051](adr-051-record-private-movie-changes.md) in part (that a reversal records a new change and only an Undo
removes recorded ones). ADR-048's rule that an Undo offers no further Undo stands.

## Context

A visitor who presses Like by mistake presses it again. Under ADR-051 that second press is a new action: History
records an un-like, and a film that the like marked watched stays watched. With ordered lists
([ADR-054](adr-054-order-next-up-and-favorites-on-the-film-record.md)) the cost grows: marking a film watched takes it
off the watchlist and so out of Next Up, and pressing Watched again un-marks it but leaves it off both, its place
lost. The toast's Undo restores the film and its place, but only while the toast is on screen.

Better toasts alone would still cost the film its place once the toast goes. Working the reversal out in the browser
fails in practice: the browser knows neither what a save still on its way will change, nor what another tab has
saved. The server holds the record's lock and sees every save.

The toast's Undo today compares the state shown when the visitor pressed with the server's answer. With a save still
pending that is wrong: pressing Watched, then Like before Watched returns, then Undo, leaves the film off the
watchlist. Only the server knows the state just before each save.

How the server remembers a mark was weighed. A field on the record would keep that state until the film's next change,
long after it could be used. A cache entry expires by itself; production's cache is small (48 MB) and shared, so an
entry can be lost, and the press then has to work as an ordinary save.

How the save's answer carries the extra state was weighed too. Wrapping the record would break the toasts already
shipped, which would read a wrapped answer to a watchlist addition as a removal and offer an Undo of every field.

## Decision

**A mark** is a one-field save from a control on a card, on the film page or in the Favorites section: Like, Watched,
the rating, the watchlist or Favorites. The control says so with `press: true`. A press carries one of those fields,
and may carry the visitor's time zone; any other shape answers 400. A save without `press`, a dialog's, an Undo's or
any other caller's, never reverses anything.

**A press reverses the film's last mark** when it sets that mark's field back to its value before the mark, within two
minutes of it, with no other save of the film and no entry created or edited in between. The server puts back every
field the mark changed and each field's join time as it was before the mark. A list the mark took the film out of is
rejoined at the number it kept, or the list is named as full and the rest restored; a list the mark put it in leaves it
with the rank it held before, if it held one. In any list whose membership the mark didn't change, the film keeps its
place now. The reversal records no change rows and deletes those the mark wrote, which share one timestamp. A reversal
uses up the memory and leaves none, so the next press is a new mark and liking the film again records the like. Any
other press is an ordinary save and a new mark.

**The memory** is one cache entry per record, kept two minutes and written under the record's lock after the save: the
field, the six values before the mark (watched, watchlist, like, rating, Next Up, Favorites) with the three join times
and two ranks, the mark's time, and the record's `updated_at` after the save. It is ignored once the record's
`updated_at` differs or two minutes have passed. Deleting an entry or moving a film saves no record, so neither ends
the two minutes. If the cache loses the entry or fails, the press is an ordinary save: a cache fault never fails a
save and is logged by its type alone. The entry holds the record's ID and its marks, and nothing that names its owner.

**The answer is additive.** A record save's answer keeps the record's fields at its top level, so a tab opened before
this change still reads it, and adds `before` (those six values just before the save), `reversed`, and `full_lists`
(the lists a return found full). A new entry's answer, which already wraps its record, gains `before`. No added field
is named `record`, by which the browser tells an entry's answer from a save's.

**Toasts read `before`.** A save's toast compares the server's `before` with its answer, in place of the state shown
at the press, and an Undo restores from it. An Undo shows a toast when it changes watchlist membership, either list,
or found a list full, and offers no further Undo. A log's toast takes its words and its Undo from its own answer's
`before`, so undoing a log never undoes a press made before it. A reversal's toast offers no Undo, since the mark's
rows are gone; when the reversal changed another field besides the pressed one, it offers **"Don't restore"**: an
ordinary save of every other field the reversal changed, at its value just before the press, with the pressed field
left as it is. It is described by the save it sends, since describing it by its outcome was wrong for several
combinations of marks.

## Consequences

### Positive

- A mistaken press costs nothing: the film's other marks, join times and places come back, and History never shows it.
- Toasts and Undo agree with what the server did, even with saves still on their way or made in another tab.
- Older tabs keep reading the save's answer, and the shipped toasts keep working until they change.
- No stored state outlives its use; the cache entry expires on its own.

### Negative

- Every press writes a cache entry, and a reversal reads and deletes one.
- A lost or failed cache entry turns a reversal into an ordinary save, which records the press as a new action. So
  does a reversal that fails in the database after reading its entry, for the press that follows it.
- The two-minute window and "no other save in between" are rules a visitor can't see; a press just outside them
  behaves differently from one just inside.
- "Don't restore" can leave a film in a state no single control produces, such as watched, unliked and off the
  watchlist.
