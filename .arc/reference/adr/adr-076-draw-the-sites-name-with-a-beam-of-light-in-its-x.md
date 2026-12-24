# ADR-076: Draw the Site's Name with a Beam of Light in Its X

## Status

Accepted (2026-12-23)

Supersedes [ADR-068](adr-068-navigate-phones-and-tablets-from-a-bottom-bar-that-folds.md) in part (its contrast checks
covering the whole wordmark on the narrow bars).

## Context

The site's name was plain text beside a stock picture of a film camera. The picture faded into the bar in dark mode and
its license asked for a credit on every page. The browser tab, a phone's home screen and a shared link had no picture
of the site at all. They need a mark that belongs to the site, holds at 16px and needs no credit.

The site has five palettes, each light and dark, and its accent changes with them. A phone's top bar lets the page show
through it, so what is behind a color there can be anything from black to white. That bar also runs out of room for the
name at large text sizes and in narrow windows.

### Alternatives considered

**The mark**

- **A plain joined CX.** The cleanest logo, but nothing in the full name sets its C and X apart. Its joined shape is the
  base of the chosen mark.
- **Film strip in the letters.** Its sprocket holes close up at 28px.
- **Red, green and blue printed out of line, as on worn tape.** At small sizes it reads as blur.
- **A projector's beam as one arm of the X (chosen).** It works inside the name and in a CX alone.

**The beam's color**

- **The palette's accent, with the three colors under the pointer.** It ties the name to the bar, but a phone has no
  pointer, so the site would have two versions of its own mark.
- **Colors light enough to hold 3:1 over any page.** In dark mode the red turns to salmon and the blue to pale sky, on
  every surface, for the sake of one.
- **Three fixed colors, always shown (chosen).** The same mark in every place.

## Decision

The site signs itself with a drawing of "CineXplorer". Light enters the foot of the X's rising arm in the text color and
leaves past the crossing as three stripes, red, green and blue. Its mark is a joined CX with the same X. The name shows
where it fits, and the mark stands in for it where it doesn't. They never sit side by side.

The letters take the text color. The stripes take three tokens of their own, `beam-red`, `beam-green` and `beam-blue`,
with one set of values for dark mode and one for light, the same in every palette. Nothing changes under the pointer.

The stripes hold 3:1 on the solid bar in every palette and mode, and the contrast check holds them to it. On the narrow
bars' see-through surface in dark mode they may fall below 3:1 over a near-white page. Only the stripes may. The parts
that identify the link keep the text color and its contrast: the ten other letters of the name, the C of the mark, and
in both the X's falling arm and the foot of its rising one. The logo exemption in WCAG isn't the reason, since it leaves
out low contrast that a site's own presentation causes.

This supersedes in part ADR-068, whose contrast checks cover the wordmark over black and over white. They now cover what
takes the text color. The stripes stay out of the pairs that set the bars' opacity, which would otherwise make the bars
more solid.

In a top bar the name or the mark is one link to Home, named "CineXplorer" either way. On a narrow bar the name gives way
to the mark before any control narrows.

The browser tab and a phone's home screen show the mark in its dark mode colors on a dark plate of its own. The site's
palette doesn't reach the browser's tab strip, where a mark with no plate would vanish on one of its two shades.

Where the name stands large with empty space above it, its three stripes may run on to the edge of the picture. The mark
itself never changes. The picture for shared links does this, and nothing in the app does.

## Consequences

### Positive

- The bars, the tab, the home screen, shared links and the repository's front page show one drawing.
- The drawing is original, so no page carries a credit for it.
- Screen readers and keyboards meet the same link whichever drawing shows.

### Negative

- The stripes don't follow a palette's accent, so they can sit beside colors they weren't chosen with.
- Over a white page, a visitor who sees contrast poorly may lose the stripes on a phone's dark bar and see the X without
  the top of its rising arm.
- The shapes are drawn, not typed. A change to the name means drawing it again, along with four image files.
