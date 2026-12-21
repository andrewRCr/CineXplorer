# Completion: Film Cards

**Completed**: 2026-12-16
**Branch**: technical/film-cards
**Category**: Technical
**Context**: Make the film card mostly poster, with controls that cover less of it and one rule for its size, before
launch.

## Summary

Every film card in the app is now its poster and one 28px line with the year, the visitor's one mark and TMDB's score.
The full title opens over the poster on hover or keyboard focus, and in the touch menu. Every list sizes its cards by
one function, larger in rows and smaller in grids, so a phone shows two across in Explore. The controls cover less of
the poster, and Home's watchlist leads with the first film's still behind a panel fitted to its title.

## Key Deliverables

- **The card:** `MovieCard` is a plain `article`: the poster in a frame with 8px corners, and a line with the year (or a
  dash), one mark chosen by precedence less what its list leaves out (`cardMark`), and the score without its chip. A
  film with no poster, or whose poster fails, prints its title on the placeholder at the largest size that fits. The
  Library's date shows alone, only under its Last watched sort.
- **The title:** `MovieCardTitle` opens the film's full title over its poster after 1.5 seconds on hover, at once on
  the next poster or after a control's name, and at once on keyboard focus, with one timing shared by every card
  (`cardTitleTiming`). Only the pointer's own moves count (`pointerRest`), so a scroll or a page load that brings a
  poster under a resting mouse opens nothing, and the pointer opens no title while a mouse button is held down. The
  title stays open while the pointer is on it or its poster, or keyboard focus is on the poster. It closes on Escape
  and, unless keyboard focus holds it, on a scroll. It flips below when there is no room above, and slides over its
  poster when neither side has room.
- **One sizing rule:** `cardLayout(space, "row" | "grid", { narrow })` gives every list its count and card width: near
  194px in rows and 160px in grids, never under 138px, 16px apart, and 20px down in grids. Explore, Search, the
  Library, the Watchlist, Next Up, Favorites and Home's rows all use it; the old width modules and the catalog's
  second side padding are gone. A row on its last page stays there as the window resizes.
- **The controls:** one hover bar (Watched, Like, Watchlist, Review or log) with the list action in the poster's corner;
  a 28px round touch button in a 48px target, opening a menu with the film's title and year and each mark once, which
  stays open between marks, says why a locked Watched can't change (through the page's announcer too) and fits a 320px
  window; outlined and filled icon pairs (`markIcons`); and Next Up's place as a badge that opens its number field
  within the press, and keeps it in view when that press ends another film's edit. A card's controls come clear of the
  sticky header as Tab reaches them. A film added from the Watchlist's grid joins the end of Next Up. A new
  `on-backdrop` color token serves the touch button.
- **Home's large card:** `LargeFilmCard` shows the first film's still (`w1280`, or the original on a 2x screen in the
  wide layout, through `HeroArtwork`'s `sources="card"`) behind a panel with "Next up" or "Latest addition", the title
  in balanced lines, giving way at its top only when too long for the card, and a facts line with at most two whole
  genres. A film with no still leads as an ordinary card. Focus on Home follows a film that leaves its watchlist, and
  shows inside its row and clear of the header wherever Home moves, keeps or returns it.
- **The stored still:** `Movie.backdrop_path` (migration `0011_movie_backdrop_path`), filled by every writer of a
  film's card fields and carried by every list of films; the privacy policy lists it.
- **Browser specs:** new are `card-title.spec.ts` (the title), `card-sizes.spec.ts` (columns and row pitch),
  `card-touch.spec.ts` (touch targets, the menu, the place field), `card-placeholder.spec.ts` (titles printed whole),
  `home-watchlist.spec.ts` (Home's focus, row and still) and `home-watchlist-panel.spec.ts` (the large card's panel).
  `card-layout.spec.ts` checks the line, the hover bar and the controls by mouse and keyboard, and `browse.spec.ts` that
  Search keeps its first row drawn under a tall heading on a phone. The specs share their readings of the page through
  `page-geometry.ts`. `card-layout`, `card-touch`, `card-placeholder`, `card-title`, `home-watchlist` and `list-order`
  also ran in WebKit and Firefox.
- **Records:** ADR-061 and ADR-062 accepted; ADR-042, ADR-046, ADR-050 and ADR-056 superseded in part; the strategies,
  the quick reference, the technical overview and the theme's development page describe the new card.

## Implementation Highlights

- The card alone opens and closes its title. The app's Chakra tooltip places and draws it, keeps one tooltip at a time,
  and asks to close it on Escape or as another opens. Leaving the opening to the library failed one case at a time: it
  reads content arriving under a resting pointer as the visitor's intent. The card reads at each event what holds the
  title instead (D38).
- The tooltip's own behavior was read from `@zag-js/tooltip`'s machine rather than assumed from its settings, and
  tested in a browser.
- A press on one Next Up number can end another film's edit, which reorders the row before the click lands. A mouse
  opens the field as its button goes down for that reason, and the row then shows the card at its new place, stopping
  any scroll already under way to the old one.
- A control that focus scrolls into view clears the sticky header, ring and all, through one pair of scroll margins
  (`theme/scroll-margin.ts`), which the film page shares.
- The large card's panel lays the title out in the full 500px, narrows to the widest of its balanced lines, and returns
  to 500px when narrowing would add a line; the genres are fitted to the width it settles on.
- The placeholder's title is measured as it draws and again when fonts load, taking the largest size from `5xl` to `xl`
  that fits, and shrinking further at larger browser text sizes.
- The touch-target checks needed each browser's quirks handled: Firefox's touch selection handles take taps on a
  selected field, so the spec turns them off; Playwright's WebKit fires no click after a cancelled `pointerdown`, so the
  menu's tap tests skip there, and an iPhone opens the menu.

## Related Documentation

- Draft: `draft-film-cards.md`
- PRD: `prd-film-cards.md`
- Tasks: `tasks-film-cards.md`
- ADR-061: Show Films as Posters with One Line Under Them
- ADR-062: Lead Home's Watchlist with the Film's Still

## Follow-Up Work

- Criterion 17 is proven on staging after the merge (Task 6.2): the card sizes, Home's still from a real film, the
  title on hover, the touch menu's title and year, and the privacy policy's date.
- Browser text sizes: 12px to 24px default text before launch and 32px after it, in the responsive finish, which starts
  from what this work measured. At 24px the header pushes "Sign in" off a 390px screen. At 20px on a 1920px screen,
  Explore and Search show fewer columns than the Library. Under 16px the badge's touch target falls below 48px (42px at
  14px, 36px at 12px). At 32px the card's line, the hover bar, the large card's label and title and the Library's date
  outgrow their space.
- Placing each still's crop on the faces in it is separate work (PRD § 5); it aims the large card through
  `HeroArtwork`.
- The app's other tooltips stay open while the pointer is on them, as the cards' titles do: captured, after this merges.
- Home's poster rows take Next Up's edge arrows: captured, after this merges.
- Captured from the code review: Explore keeps asking for a next page the server refused, and a film section's Retry
  drops keyboard focus while it reloads (both live on `main` before this work); the browser specs' catalogue fixtures
  don't match what the server sends; a title step in Firefox fails now and then, and a sign-in in the Next Up specs
  failed once; and test files past 800 lines are to be split.
- The server still accepts the save's `next_up_position`, which the app no longer sends (PRD § 5).
- Accepted as a limit (R8): a title with no room above or below its poster slides over it, and while open covers part
  of the poster and its controls; a press on a covered control reaches the title until Escape closes it, and the
  keyboard reaches every control.
- Accepted as limits: Firefox leaves a focused poster where it is while much of it shows, so its top can stay under the
  header; Escape returns focus to a place badge the visitor has scrolled behind the header.
- Accepted as a limit: the placeholder's title clears the corner controls at rest, but the open place field and the
  hover zoom cover a few letters while in use, when the title is in the field's name and the hover title.
- Accepted: Next Up's row has no rendering test of the marks it leaves out; the mark function's test covers the set.
