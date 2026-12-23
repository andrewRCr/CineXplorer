# ADR-075: Add to Next Up from Any Film, and Hold Each List to Ten

## Status

Accepted (2026-12-22)

Supersedes [ADR-054](adr-054-order-next-up-and-favorites-on-the-film-record.md) in part (each list's limit of 100, and
the refusal of a save into a full Next Up) and [ADR-061](adr-061-show-films-as-posters-with-one-line-under-them.md) in
part (which cards have a list action).

## Context

A film could join Next Up only from the Watchlist page: from a card in its grid, or from the "+" field in Next Up's
header. A visitor who found a film anywhere else put it on the watchlist, went to the Watchlist page, found it again
and moved it up. A film in Next Up is always on the watchlist and one save sets both (ADR-054), so nothing in the data
called for two steps.

Offering the action everywhere has a cost: Next Up could become where every film goes, in place of the watchlist, and
stop saying what comes next. Each list held 100 films, a number taken from one page's read and not from what the lists
are for. ADR-054 had turned down six or twelve because "the seventh film has nowhere to go", but a film left out of
Next Up is still on the watchlist, and one left out of Favorites is still liked. A limit is also easier to raise later
than to lower, which would take films from people.

### Alternatives considered

- **Where a desktop card shows it.** A fifth icon in the row at the poster's foot sits beside Watchlist, where the
  choice is easiest to compare, but five icons fill the narrowest card from edge to edge, which is why ADR-061 kept
  the list action out of that row. The poster's top corner, where the Watchlist page's cards have it (chosen), leaves
  the row alone, at the cost of a lone plus that draws more attention than the bookmark.
- **What a full Next Up does.** Refusing the save, as before, leaves the visitor to add the film to the watchlist
  themselves. Pushing the last film out changes an order the visitor made. Putting the film on the watchlist and
  saying so (chosen) keeps what they asked for as nearly as the list allows.
- **What a full Favorites does.** It could keep the like and leave the film out, as Next Up keeps the watchlist. But a
  like also marks a film watched and takes it off the watchlist, too much to do for a film that didn't get in.
- **Where a visitor learns that the film also joins the watchlist.** A second line on the button, there only while the
  film is off the watchlist, says so before the press, but repeats on every card and moves what is under it as it comes
  and goes. The notice after the press (chosen) says it once, and only when it happened.
- **What becomes of a list already over the limit.** Cutting it to ten would take films from people. Leaving it to
  shrink (chosen) keeps every film and its place.

## Decision

**Every film's page offers Next Up to a signed-in visitor, and so does every poster card, except a Favorites card on a
desktop, by mouse or keyboard.** A film outside it can be added, which also puts it on the watchlist, and a film in it
can be moved out, which leaves it there. On a card the action is ADR-061's list action: the control in the poster's top
corner with a mouse, and an item below the marks in the touch menu, which closes the menu at once. On a film's page it
is a button on its own line under the marks. Its words are the same wherever it is and don't mention the watchlist; when
the press put the film there, the notice adds "Also on your watchlist.", and its Undo takes both back.

A Favorites card keeps its corner for leaving Favorites, and its touch menu has both actions. A film there has been
watched already, so it is an unlikely one to want next. Home's large card
([ADR-062](adr-062-lead-homes-watchlist-with-the-films-still.md)) isn't a poster card: it stays one link to the film's
page, with no controls of its own.

**Next Up and Favorites hold ten films each.**

- A save that adds a film to a full Next Up goes on without it: the film goes on the watchlist, everything else sent
  is saved, and the answer names the list, as an Undo into a full list does (ADR-054). The notice says that the film
  went on the watchlist and that Next Up is full or, when it was there already, that Next Up is full and a film has to
  move out.
- A save that adds a film to a full Favorites is refused with 409 and changes nothing. The notice asks the visitor to
  remove a film first. An Undo, or a press that reverses the film's last mark
  ([ADR-055](adr-055-reverse-a-films-last-mark-on-the-server.md)), isn't refused: it restores the rest and leaves the
  film out of Favorites.
- A list that already holds more than ten keeps its films, their order and their moves. It takes no more, by a save or
  by an Undo, until it holds nine or fewer.

No message names the number, so it is set in one place.

The rest of ADR-054 stands: how the lists are stored, joined, left, moved and locked. So does the rest of ADR-061.
[ADR-056](adr-056-rank-films-in-rows-on-the-personal-pages.md)'s rows, designed for up to 100 films, are unchanged.

## Consequences

### Positive

- A film can go to the front of the watchlist from almost anywhere a visitor finds it, in one press.
- A short Next Up keeps saying what comes next, and a short Favorites which films matter most.
- A film that doesn't fit in Next Up is still saved to the watchlist, with nothing for the visitor to repeat.
- A move or a save renumbers and locks far fewer rows.

### Negative

- A visitor who wants more than ten films in order must leave the rest unordered.
- Nothing says before the first press that Next Up also puts a film on the watchlist.
- The same press has two results, depending on how full Next Up is, and only the notice tells them apart.
- A client that sends a film to a full Next Up gets a success and has to read the answer to learn that it isn't there.
- A film taken out of a list still over ten can't be put back with Undo.
- The plus in a card's corner is more prominent than the bookmark, though the watchlist is meant to be the usual
  choice.
