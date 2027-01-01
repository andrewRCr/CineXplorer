# ADR-082: Keep the Footer to One Line, With TMDB's Notice in It

## Status

Accepted (2026-12-29)

## Context

The footer stacked four centered rows: the palette and mode buttons, the copyright, the two legal links, and TMDB's
logo and notice. It was 128px tall in a 1440px window, and 221px in a 390px one with the bottom bar's room. That is a
large part of a phone's window for a few links and controls.

The Back to top button floats over the end of Explore, in from the page's edge so that it covers no card's corner. At
the page's end that puts it over a one-line footer's palette button, or over TMDB's notice on a phone, and the page
can't scroll any further to clear them.

TMDB sets terms for sites that use its data. They must say so with its notice, word for word. They must show one of its
approved logos, unaltered in color and shape, and less prominent than the site's own name. TMDB's terms, FAQ and logo
page give no smallest size and don't ask for the logo to link anywhere. The logo linked to TMDB's documentation for
developers.

### Alternatives considered

- **One line with outlined buttons.** On a phone the outlines take a third row, 125px in all.
- **Two lines in a wide window.** At 93px, and 125px on a phone, it takes more room than its content needs.
- **Keep the logo's link.** It is no use to a visitor. On a phone it would need a press area on the second row, and
  Tab would reach it out of the order the parts stand in.
- **Room for Back to top under the footer.** The footer would be 129px tall in a wide window at the end of Explore, half
  of it empty.
- **Hide Back to top at the page's end.** The way back up is longest there.
- **Lift notices in Explore alone, where Back to top is.** At the end of every other page they would lie over the
  palette and mode buttons, which stand in the notices' corner.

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

**Stand Back to top above the footer as it comes into view, and routine notices above both, on every page.** The button
is the last thing in the page's own column and sticks to the window's foot until that column ends, so the browser moves
it with the page. Notices are drawn outside the page and share the corner of the button and of the footer's own buttons.
So the button and the footer each report how far up the window they reach, and a notice keeps its gap from the higher.
In a window too short for that, the gap shrinks first, and then a notice stands over them. Beside an open pop-up,
ADR-073 still sets a notice's place. This changes where ADR-068 puts both, only while the footer is in view.

ADR-052 covers what the two links lead to, and ADR-068 the room for the bottom bar.

## Consequences

### Positive

- The footer is less than half as tall as it was in a wide window, at 61px, and about a third shorter on a phone, at
  95px without the bottom bar's room.
- The notice and the logo stay on every page, as TMDB asks.
- Tab and the screen agree at every width.
- Nothing floats over the footer's controls or TMDB's notice at any page's end, for a pointer or for keyboard focus,
  where the window has room for it above them.

### Negative

- A palette added later needs a short name that fits beside the links at 390px.
- The footer has little room left. A third link or another control means another row on a phone.
- A change to TMDB's rules for its logo or notice has to be brought in by hand.
- In a window about 360px wide or narrower, or with large text, Back to top can lie over the end of "No more results",
  the line above the footer.
- A notice that shows as a visitor reaches a page's end moves up with the footer, and on a page shorter than the window
  it stands higher than elsewhere.

**Amendment (2027-01-01):** Below `lg`, Back to top stands 12px from the window's right edge, matching the folded
navigation's inset on the left. The page's scroll margins give keyboard focus room above it while it shows. At
`lg` and above, the button keeps its 56px inset from the page's content edge and clears the cards' corner controls.
