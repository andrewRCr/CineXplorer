# ADR-062: Lead Home's Watchlist with the Film's Still

## Status

Accepted (2026-12-16); Superseded in part by ADR-064 (the large card's crop at 50% across and 28% down) and
ADR-072 (the large card's fixed height of 320px from `lg` and 260px below).

## Context

Home gives the first film on the watchlist more room than the rest. A film still can fill that space, while the
card needs to stay readable in either color mode and remain one link. Home reads the watchlist from stored films,
and the availability of a still's path can be known before the image itself arrives.

This decision supersedes [ADR-046](adr-046-open-home-on-a-classic-film-and-sections-of-films.md) in part, making the
large card conditional on a stored still path. The case for storing the path comes from watchlist reads. Home's
hero uses a separate film read. This extends the stored film fields in [ADR-026](adr-026-store-tmdb-card-data-locally.md).

### Alternatives considered

- **Lead card.** A large text-led card uses a lot of screen for a short description. A wider poster in the row, or
  a row alone, leaves out the still as a way to feature the first film. A still behind a small text panel gives
  the large card useful artwork.
- **Still availability.** Read the film's details when Home opens to avoid a stored field, at the cost of a second
  read on a cold visit. Swapping to a poster both when the path is absent and when its image fails moves the page
  after it has drawn and can take focus with it.
- **Image resolution.** Home's hero rules can send the much larger original to a dense phone. Using `w1280` everywhere
  softens the still on a wide, dense screen.
- **Panel contents.** Even two lines of overview cover much of the still and repeat the film page. A full 500px panel
  leaves extra space beside short titles. CSS fit-to-content can keep the full width after wrapping. Measuring at the
  current width lets one film's panel affect the next. Plain wrapping keeps its breaks as the panel narrows, but
  can leave one long line and a nearly full-width panel.
- **Genres.** Ellipsis or clipping can leave a partial genre and put hidden genres in the link's name. Short labels
  such as “Sci-Fi” give the same genre a different name from the filters and film page.

## Decision

- Lead with the first film in Next Up, or the latest addition if Next Up is empty. When it has a still path, use a
  single link over a full-bleed still, with a hard-edged panel in the page's color mode on `background/90`. The card
  is 320px tall from `lg` up and 260px below. On wide screens the panel sits flush left, 24px above the foot, with
  16px vertical and 24px horizontal padding. On narrow screens it runs the full width along the foot with 12px
  vertical and 16px horizontal padding.
- Show “Next up” or “Latest addition”, the title, and one line of available facts. The facts are the year, runtime
  and up to two genres in TMDB order. Balance the title's lines. In the wide layout, lay the text out at the full
  500px for each film's text, then size the panel to the widest title line, label or year and runtime, plus padding.
  Keep the full width if balancing at the narrower width adds a line. Append genres one at a time while each fits
  whole, and omit an empty facts line. The link's name includes only the genres shown and the full title. Keep the
  overview on the film page.
- If the first film lacks a still path, start the row with its ordinary poster card. While a still loads, or if it
  fails, keep the large card's size, panel and link over `layer-01`. A different path gets its own load attempt.
  Crop the still at 50% across and 28% down. Serve `w1280` by default and the original only from `lg` up at 2x density
  or higher.
- Add a nullable `backdrop_path` to the stored `Movie` fields. Validate its 255-character limit alongside the
  poster path. The first save, film detail read and nightly refresh use the same field builder. Existing films
  get the path on the next successful detail read or refresh when TMDB supplies it. Both the personal and TMDB list
  builders return the path with the film, so Home can choose its layout from the watchlist response alone.

## Consequences

### Positive

- The film's still fills the space while a compact panel gives the visitor the title and reason it leads.
- Slow or failed images leave the card and keyboard focus in place. Dense phones can use the smaller image.
- Home can choose the card from the watchlist data without waiting for film details.

### Negative

- A film may lead with a poster until its stored details are refreshed. A broken image path leaves a plain field
  on the large card.
- Panel sizing depends on measuring rendered text. A short title can leave room for few or no genres, so visitors
  can open the film page for the full set.
- The still path joins the film fields maintained by all three writers and can lag TMDB between successful reads.
