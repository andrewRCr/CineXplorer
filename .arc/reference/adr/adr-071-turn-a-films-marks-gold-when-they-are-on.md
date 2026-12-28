# ADR-071: Turn a Film's Marks Gold When They Are On

## Status

Accepted (2026-12-26)

Supersedes [ADR-061](adr-061-show-films-as-posters-with-one-line-under-them.md) in part (the lock icon, and the touch
menu's one row of marks, which wraps to two at large text),
[ADR-060](adr-060-lay-out-the-film-page-around-a-still-a-credit-line-and-people-rows.md) in part (the pop-up's 48px
stars, and its 48px "Clear rating" where the edge is nearer), [ADR-042](adr-042-mark-scores-with-a-colored-dot.md) in
part (gold for star icons only) and [ADR-012](adr-012-separate-button-pattern-semantics.md) in part (the colors of a
subtle button that can be selected).

## Context

A film's page draws Watched, Like and Watchlist as subtle buttons. A subtle button's own fill is strong, and its
selected fill is a pale layer color, so in several palettes the mark that was off stood out more than the one that was
on. The filters on the Library, built the same way, had the same fault. Under a poster the marks that are on are gold;
on the film's page, and in a card's hover bar, they weren't.

A rated or logged film's Watched can't be turned off, and showed a padlock in place of its eye. The padlock hid
whether the film was watched, and didn't say why it was there. Empty stars were a pale fill, hard to tell from rated
ones in some palettes, and a signed-out visitor's were drawn at half strength.

### Alternatives considered

- **Gold icons over the tiles as they were** leave the mark that is off the bolder one.
- **Square gold tiles** are bulky, and tight against each other.
- **A circle behind each icon (chosen)** separates the marks, and is what a card's touch menu already draws.
- **The same circles on a card's hover bar** need a taller bar. A gold icon alone has more contrast there, 5.8 to 1
  against 3.8.
- **Deepening the gold under the pointer** takes its icon from 3.4 to 1 down to 3.0, and the subtle button's own hover
  color leaves an icon in the text color at 1.6 to 1 in one palette. Only what is off answers the pointer (chosen).
- **For Watched, keeping the padlock** says that something is locked and not what. Keeping the eye, and giving the
  reason when it is pressed (chosen), shows the state first.

## Decision

**A mark that is on is gold, and one that is off is quiet.** On a film's page each mark's icon sits on a circle with
its label under it, and nothing lies behind both. On, the circle is a pale gold fill and the icon is gold. Off, the
circle is no stronger than 6% of the text color, and the icon takes the text color. The label is in the text color
either way. The whole of it is one button. With a mouse, the circle of a mark that is off deepens under the pointer,
and one that is on doesn't change. Log takes the off circle where it stands among the marks.

**Where there is no circle, the icon alone turns gold:** on a card's hover bar, and on the button that opens the film
pop-up, as under a poster.

**A subtle button that can be selected takes the same two colors,** with a gold edge when it is on, since the pale fill
alone hardly differs from the page. The filters on the Library and the roles on a person's page are such buttons. A
subtle button that can't be selected keeps its look.

**Watched keeps its eye when it can't be turned off.** It shows as on, at full strength, with no padlock and no answer
to the pointer. Pressed, it says why it stays on.

**Where a visitor sets a rating, an empty star is an outline.** The pop-up draws its stars at 40px, to balance the
marks above them, and each still takes a 48px press. A signed-out visitor's stars are at full strength.

**At large text the pop-up's marks, and those of a card's touch menu, wrap to two rows.**

The contrast check covers these pairs in every palette and both modes: text at 4.5 to 1, icons and edges at 3 to 1.

## Consequences

### Positive

- On and off read at a glance, and alike on a card, a film's page and a filter.
- A rated or logged film plainly reads as watched.
- The colors come from tokens that every palette already has.

### Negative

- Gold now means "on" as well as a rating's stars, so it can't be used for something else beside them.
- Nothing shows before the press that Watched can't be turned off, except to assistive technology and in a card's
  tooltip.
- `imdb-gold`, named for a rating's star, carries a second meaning.
