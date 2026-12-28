# ADR-082: Keep the Footer to One Line, With TMDB's Notice in It

## Status

Proposed

## Context

The footer stacked four centered rows: the palette and mode buttons, the copyright, the two legal links, and TMDB's
logo and notice. It was 128px tall in a 1440px window, and 221px in a 390px one with the bottom bar's room. That is a
large part of a phone's window for a few links and controls.

TMDB sets terms for sites that use its data. They must say so with its notice, word for word. They must show one of its
approved logos, unaltered in color and shape, and less prominent than the site's own name. TMDB's terms, FAQ and logo
page give no smallest size and don't ask for the logo to link anywhere. The logo linked to TMDB's documentation for
developers.

### Alternatives considered

- **One line with outlined buttons.** On a phone the outlines take a third row, 125px in all.
- **Two lines in a wide window.** At 93px, and 125px on a phone, it takes more room than its content needs.
- **Keep the logo's link.** It is no use to a visitor. On a phone it would need a press area on the second row, and
  Tab would reach it out of the order the parts stand in.

## Decision

**Give the footer one row from `lg` and two short rows below it.** The wide row holds the year and the site's name with
the Privacy and Terms links on the left, TMDB's logo and notice in the middle, and the palette and mode buttons on the
right. Below `lg` TMDB's part takes the second row. The content lines up with the page's own column. What doesn't fit, at
320px or with large text, wraps, and nothing is cut off.

**Keep the footer quiet.** The two buttons have no box, and keep their focus rings. The palette's button shows a short
name, since three of the full ones would take a third row at 390px. The menu lists the full names, and the button is
named by the full one for a screen reader. Everything pressable keeps ADR-072's 48px area on touch.

**Show TMDB's logo 12px tall, at full strength, with its notice beside it, and link it nowhere.** Full strength leaves
its colors unaltered. The page's order, Tab's order and the order on screen are then the same in both layouts: the two
links, the palette, the mode.

ADR-052 covers what the two links lead to, and ADR-068 the room for the bottom bar.

## Consequences

### Positive

- The footer is less than half as tall as it was in a wide window, at 61px, and about a third shorter on a phone, at
  95px without the bottom bar's room.
- The notice and the logo stay on every page, as TMDB asks.
- Tab and the screen agree at every width.

### Negative

- A palette added later needs a short name that fits beside the links at 390px.
- The footer has little room left. A third link or another control means another row on a phone.
- A change to TMDB's rules for its logo or notice has to be brought in by hand.
