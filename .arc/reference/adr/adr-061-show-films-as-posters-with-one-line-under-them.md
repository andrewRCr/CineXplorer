# ADR-061: Show Films as Posters with One Line Under Them

## Status

Accepted (2026-12-16); Superseded in part by
[ADR-074](adr-074-show-a-mark-then-close-a-cards-touch-menu.md) (marks keeping the touch menu open),
[ADR-075](adr-075-add-to-next-up-from-any-film-and-hold-each-list-to-ten.md) (which cards have a list action) and
[ADR-071](adr-071-turn-a-films-marks-gold-when-they-are-on.md) (the lock icon for a Watched mark that cannot be
turned off, and the touch menu's one row of Watched, Like, Watchlist and Log at large text).

## Context

Posters already carry film titles and need room to be scanned in rows and grids. At 138px, the text under a poster
has to fit a four-digit year, five stars and a community score of 10.0. The same card has to work with a pointer,
keyboard or touch, and the controls have to fit over the narrowest poster.

[ADR-042](adr-042-mark-scores-with-a-colored-dot.md) gives TMDB scores an outline or a filled chip and reserves gold
for star icons. This decision supersedes those choices on cards in part. [ADR-048](adr-048-expose-film-tracking-through-shared-controls.md)
sets equal card heights at a given width, computed catalog row heights, and signed-in controls with one solid pointer
bar and a visible touch menu trigger. Those choices carry through at the dimensions below.

The shared sizing rule supersedes parts of [ADR-050](adr-050-separate-the-watchlist-from-the-library.md) (the personal
grids' 150px minimum and the catalog grid keeping its layout) and [ADR-056](adr-056-rank-films-in-rows-on-the-personal-pages.md)
(the number of cards visible in ordered rows). This decision also supersedes ADR-056's number field on Watchlist grid
cards and its always-open number on Next Up cards.

### Alternatives considered

- **Poster and metadata.** A 128px block takes room from the posters. An 88px block with two title lines still repeats
  the artwork and fits a personal rating only as a star and number. A poster alone with a hover title gives touch
  visitors no metadata to scan. A single line keeps the year, mark and score in view.
- **Score and marks.** Putting the score next to the year leaves the right edge empty on unmarked films. Moving the
  score there only after a mark is set makes it jump. Several marks compete for room with five stars. Repeating each
  list's shared marks adds noise, and suppressing marks by active filter makes them change when a filter is pressed.
- **Title and placeholder.** A title below the poster needs a taller block. Immediate hover titles flash over every
  poster a pointer crosses, and waiting for every title slows deliberate scanning. Cutting a title at the window's
  edge, when neither side of its poster has room for it, hides part of the name. A signed-out menu offers no usable
  tracking actions. A generic “No Image” placeholder leaves the film visually unnamed.
- **Hover and touch controls.** Zoom alone disappears under reduced motion, and an outline alone gives up motion.
  Checkmarks beside icons duplicate the state that fill can show. Adding the list action to the bar makes it wrap on
  a narrow Watchlist card. A 32px square touch trigger on `popover` covers more artwork. A vertical menu, with either
  checks or filled icons, takes more room than a row of actions.
- **Order and focus.** An always-open field is the most prominent control on the poster. A read-only number makes
  changing one film's place take a trip to Arrange. Leaving focus wherever it lands after a removal makes keyboard
  visitors find their place again.
- **Width, spacing and height.** A uniform 189px size gives a curated row the same scale as a collection grid. Using
  230px everywhere shows fewer films. Smaller cards only in Explore make equivalent grids differ. Applying the personal
  pages' former column rules everywhere makes tablet rows wide and gives 320px grids one column. An extra padded box
  makes cards narrower on Explore and Search, and centering the final row gives it a different starting edge.
  Measuring rendered catalog cards adds work when the width determines the height.
- **Last watched.** Reserving the date on every Library card makes the Library taller under every sort. A visible
  “Last watched” label and the date exceed the width of the narrowest cards.

## Decision

### Poster, title and metadata

- Set the 2:3 poster on the page with 8px corners. Under it, leave 8px of space and one 20px line, for a total card
  height of `width × 1.5 + 28px`. On hover, zoom the artwork 5% within the frame and draw a fixed 2px inset `tertiary`
  outline over it. Keep the outline under reduced motion and the focus ring for keyboard use.
- Put the year at the left, the TMDB score at the right and one visitor mark centered in the remaining space. Keep the
  line unwrapped and leave the middle empty when no mark applies. The year uses 13px `on-muted`, with a dash named
  “Year unknown” when the date is missing. TMDB's compact score uses a neutral number and a decorative tier dot on
  the page, with a plain dash for fewer than ten votes. The film page uses the detailed score presentation.
- For signed-in visitors, take the first eligible mark in order: their 12px rating stars, a filled heart for Like,
  a filled eye for Watched or a filled bookmark for the watchlist. Use `imdb-gold` for each, with an accessible name.
  Next Up, the Watchlist grid and Home's watchlist row omit the bookmark. The Library grid omits the eye. Favorites
  omits the heart and eye. Omission follows the list across all its filters. Explore, Search and other Home rows
  consider all four marks. The controls expose the underlying states.
- Use one film link per poster, named for the full title. Show the title in a wrapping tooltip above the poster,
  flipping below when needed, and sliding over the poster when neither side has room for it. Give the first pointer
  hover 1.5 seconds. After a title or control name opens, show subsequent titles immediately until the pointer has
  spent a second off the cards. The newest tooltip takes over. Keep the tooltip open across its gap and while the
  pointer is on it, including when focus moves to something without a tooltip. Keyboard focus opens the title
  immediately, including on a card that was only drawing its poster. The keyboard title follows the poster through
  scrolling, while a pointer title or pending hover closes on scroll.
- For touch, put the title and year in the signed-in menu. A signed-out visitor taps the poster to open the film,
  with the artwork carrying the title when it has one. The primary input's hover capability determines the controls.
  Show the centered, wrapped title on a missing or failed poster's placeholder and try a different image path afresh.
- Under the Library's Last watched sort, reserve a date line for each card and show the date alone when present.
  Keep “Last watched” in its accessible name. Other sorts use the common height.

### Tracking, order and focus

- Share Remix outline and filled icon pairs for Watched, Like and Watchlist between the card controls and the mark.
  Use the lock icon for a Watched mark that cannot be turned off.
- Keep Watched, Like, Watchlist and Review or log together in the solid pointer bar at the foot of the poster. Put the
  28px list action at the top right, 6px in, with a plus to append to Next Up or an X to leave Next Up or Favorites.
  A Watchlist grid card joins at the end of Next Up in one action. Ordering happens in Next Up or Arrange.
- On touch, use a 28px round trigger inset 6px, with `on-backdrop` dots over a translucent `backdrop` and a 48px
  square target. Open the title and year above a row of Watched, Like, Watchlist and Log, with the list action below
  when available. Give each item a 48px minimum in both directions and keep menu keyboard navigation and checkable
  marks. Marks keep the menu open and show their new state. Log and the list action close it. Pressing a locked
  Watched mark reveals its explanation.
- In Next Up, show the place in a 24px badge at the upper left. Name it for the film, list and place. Activating it
  replaces it with a number field and selects the number within the same event, so a touch can open the keypad.
  Enter or blur moves the film, with a position past the end placing it last. An invalid value or Escape keeps its
  place. Restore the badge and return focus if the visitor is still there. Both controls have a 48px touch target.
- On Home, when a focused watchlist film leaves, give focus to the equivalent control on the next surviving film or
  the preceding one, using the menu trigger for a menu action and the link for the large card. If all previously
  shown films leave, use the first film's link, or Home's heading when the section empties. Focus follows a film's
  link when it moves between the row and the large card. For Log, restore focus after the dialog closes, preserving
  any place the visitor has already moved to.

### Layout and sizing

- Use one width calculation for every page. Rows aim for 194px and grids for 160px. Divide available width plus one
  16px gap by target width plus one gap, round to the nearest whole count, and reduce that count as needed to keep
  cards at least 138px wide. Let the cards fill the available width. Below `md`, a row aims for the grid's whole-card
  count plus a quarter card. Reduce the whole count to preserve the minimum, or show one whole card alone when a
  quarter cannot fit. Below 138px of space that card keeps its width and the row scrolls.
- Give cards the same page content width, including in Explore and Search. Keep 16px gaps across and 20px gaps down,
  and start a grid's final row at the left. Compute catalog row height from the current poster width and the 28px
  line. Invalidate the virtual list's cached heights whenever width changes, even when the column count is stable.

## Consequences

### Positive

- The same line fits narrow cards, keeps community scores aligned and leaves room to scan more posters.
- The poster supplies one clear film link, and signed-in visitors can still track and order films from their lists.
- Shared sizing gives equivalent arrangements the same columns and keeps scroll positions based on current geometry.

### Negative

- The visible mark conveys one state at a time. The controls carry the rest, and a visitor who wants a title may
  need to hover, focus, open the touch menu or follow the link.
- A narrow row may use smaller cards than a grid, or a single larger card with a glimpse of the next. Some tablet
  widths give the two arrangements the same size.
- Poster edges can match the inset outline. The keyboard ring stays visible outside the frame.
- A long title in a short window covers part of its poster, and any controls there, until Escape or the pointer
  closes it. Keyboard focus still reaches each control.
