# ADR-074: Close a Card's Touch Menu After Any Choice

## Status

Accepted (2026-12-22)

## Context

[ADR-061](adr-061-show-films-as-posters-with-one-line-under-them.md) had Watched, Like and Watchlist keep a card's
touch menu open, so a visitor could see the mark fill and set another. Log and the list action closed it. In use on a
phone, a menu that stays after a choice reads as one that didn't take it. The notice that confirms the mark also
arrives while the menu is still up, and the visitor has to dismiss the menu before going on.

That dismissing tap had a second effect. The menu library closes a menu on the click that ends a tap outside it, after
the page has already heard the same click. So the tap also followed the link or pressed the button under the finger.

### Alternatives considered

- **Keep the menu open for marks.** Setting two marks takes one visit to the menu, but every single mark needs a
  second tap to leave it.
- **Close it only when a notice shows.** The same press would sometimes close the menu and sometimes not.
- **Close it after any choice (chosen).** It is what menus elsewhere do, and one rule covers every item.
- **An invisible layer over the page to catch the tap.** It would also stop a finger from swiping the row the card is
  in, which closes the menu today.

## Decision

Close the touch menu after any choice and return focus to its button. The mark on the card and the notice show what
changed. A locked Watched mark is the exception: it changes nothing, and its explanation shows in the menu, which stays
open for it.

A tap outside the open menu closes it and does nothing else. The menu takes that tap before the page hears of it. A
scroll or a swipe that starts outside goes on as before, and closes the menu once the page or the row has moved.

This supersedes in part ADR-061: marks no longer keep the menu open. The rest of its touch menu stands.

## Consequences

### Positive

- One tap sets a mark and returns the visitor to the page, with the notice in clear view.
- Dismissing a menu can't open a film or change pages by accident.

### Negative

- Setting two marks on one film opens the menu twice.
- Pressing something outside an open menu, another card's menu button included, takes a second tap.
