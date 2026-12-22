# ADR-074: Show a Mark, Then Close a Card's Touch Menu

## Status

Accepted (2026-12-22)

## Context

[ADR-061](adr-061-show-films-as-posters-with-one-line-under-them.md) had Watched, Like and Watchlist keep a card's
touch menu open, so a visitor could see the mark fill and set another. Log and the list action closed it. In use on a
phone, a menu that stays after a choice reads as one that didn't take it, and the visitor has to dismiss it before going
on.

Closing it at once has the opposite fault: nothing says the press worked. A card shows one mark at most, and leaves out
the one its list is about, so the card can look the same after a press. A notice shows only for some marks.

Dismissing the menu had a second effect. The menu library closes a menu on the click that ends a tap outside it, after
the page has already heard the same click. So the tap also followed the link or pressed the button under the finger.

### Alternatives considered

- **Keep the menu open for marks.** The change shows where the finger is, and two marks take one visit to the menu, but
  every single mark needs a second tap to leave it.
- **Close it at once.** It is what menus elsewhere do, but the visitor has to open the menu again to see whether the
  press worked.
- **Close it at once and show a notice for every mark.** The notice is at the other end of the screen from the film, and
  marking several films stacks them.
- **Show the mark in the menu, close it, then show the mark on the poster (chosen).** The change shows where the finger
  is and then on the film it belongs to.
- **An invisible layer over the page to catch a dismissing tap.** It would also stop a finger from swiping the row the
  card is in, which closes the menu today.

## Decision

A pressed mark shows its new state in the touch menu, and the menu closes by itself half a second later. Another press
in that time counts too, and starts the wait again. A finger on the menu holds the wait until it lifts, so a press that
began in time isn't lost. Focus returns to the menu's button. A badge then shows the last mark, with its icon and a word
or two, over the middle of the film's poster for about a second, and screen readers hear the same words. With reduced
motion the menu and the badge come and go at the same times with no animation.

A mark whose save fails is taken back wherever it shows. The menu stays open if it hasn't closed yet, a badge already on
the poster goes, and the error notice says what happened.

In the menu each action's icon sits in a circle, gold for a mark that is on, and an action under a finger shrinks a
little.

Log and the list action close the menu at once, as before. A locked Watched mark changes nothing, and its explanation
shows in the menu, which stays open for it, even just after another mark.

A tap outside the open menu closes it and does nothing else. The menu takes that tap before the page hears of it, to its
end, even if the menu closes by itself while the finger is down. A scroll or a swipe that starts outside goes on as
before, and closes the menu once the page or the row has moved.

This supersedes in part ADR-061: marks no longer keep the menu open. The rest of its touch menu stands.

## Consequences

### Positive

- One tap sets a mark, shows that it worked, and returns the visitor to the page.
- Two marks can still be set in one visit to the menu.
- Dismissing a menu can't open a film or change pages by accident.

### Negative

- The menu stays for half a second after a single mark, and a visitor who waits longer than that before a second mark
  opens it again.
- A film that leaves its list as it is marked takes its poster with it, so only the notice and the list show the change.
- A mark that also shows a notice is confirmed twice, on screen and to a screen reader.
- Pressing something outside an open menu, another card's menu button included, takes a second tap.
