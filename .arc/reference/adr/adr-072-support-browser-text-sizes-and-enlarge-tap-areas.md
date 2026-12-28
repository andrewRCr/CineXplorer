# ADR-072: Support Browser Text Sizes and Enlarge Tap Areas

## Status

Accepted (2026-12-26)

Supersedes [ADR-056](adr-056-rank-films-in-rows-on-the-personal-pages.md) in part (the grid's heading and count on
its sort line on a phone) and [ADR-062](adr-062-lead-homes-watchlist-with-the-films-still.md) in part (the large
card's fixed height).

## Context

A visitor can change the browser's default text size. Pixel-sized text gives that setting no effect, and a fixed
height can cut a title as it grows. On a phone, the Library's heading, filters and sort menu compete for one line.
At small text sizes, controls sized in `rem` can also become too small to press comfortably. Five 48px star targets
side by side would exceed the room under the poster on a film's page.

### Alternatives considered

- **Support only 16px text.** This leaves visitors who change the browser default with broken layouts.
- **Support up to 32px now.** This extends the layout work beyond the range of 12px to 24px.
- **Fix text in pixels.** This ignores the browser's text setting.
- **Convert every width to `rem`.** This would leave a phone with one column of posters at 24px.
- **Keep the large card's height fixed.** At 24px it can cut an ordinary title.
- **Draw every touch control at 48px.** This makes the sort menu and filters visually heavy.
- **Widen the poster column for a row of 48px stars.** This takes space from the rest of the film page.

## Decision

**Support 12px to 24px browser text from 320px to 1920px wide.** Let text follow the browser setting, keeping the
same sizes at a 16px default. The fixed-height lines under posters keep their compact year, stars and score, or
film credit. Where the main pointer cannot hover, text fields have a 16px floor to avoid Safari's focus zoom.
Keep existing line limits, and let each layout wrap or grow where it needs room. Allow horizontal scrolling in film
and people rows. At 16px, support wider text spacing and 200% page zoom in a 1280px window. Give links and buttons
outside running text a minimum height of 24px throughout the range.

**Give the sort menu its own line below `md`.** The heading keeps its count beside it, the Library's filters can
wrap, and the sort menu fits the text of the current choice without a line limit. The Watchlist shares the layout.

**Let Home's large watchlist card grow with the text.** Use the greater of 260px and 16.25rem below `lg`, and the
greater of 320px and 20rem from `lg`. Scale the title's line height with the text and clamp it at the end.

**Give small controls a 48px tap area below `lg` and whenever the main pointer cannot hover.** Keep a control's
appearance with an invisible layer reaching 24px from its center on each side. Set each side's reach independently
so it can stop halfway to a closer neighbor. Use a fixed 48px minimum for controls sized by the shared touch target.
Menu items and choices in a list that opens grow themselves where their container would clip the layer. Film rows
in those lists keep their own size. The narrow bars' controls and the narrow Back to top button keep their 3rem sizing.

**Fit the controls that need their own dimensions.** Arrange's remove button and drag handle have press areas
at least 40px across and 48px down. The password recovery link's extra area extends downward. In the log dialog,
the checkboxes and switch take a press at least 36px tall across their width. Its five 40px stars each have a
48px square area on a line below the label and clear button. In the panel under the poster, the stars stay 32px
and on touch each takes 40px by 48px, with its left half choosing a half star. In the pop-up, each star has a 48px
square area and the clear button's reach stops at the edge. The sign-out menu item is itself at least 48px tall.

## Consequences

### Positive

- Text can grow while posters keep room in the grid. The sort choice stays readable on a phone.
- Small controls can keep a compact appearance and give a finger more room.

### Negative

- The fixed-height poster captions keep the same text size as surrounding text grows.
- Nearby controls need their spacing or press areas checked together, especially as text shrinks.
- The film panel's star targets are narrower than the usual touch target.
