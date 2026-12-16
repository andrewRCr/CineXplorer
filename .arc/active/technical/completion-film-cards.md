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
  the next poster or after a control's name, and on keyboard focus, with one timing shared by every card
  (`cardTitleTiming`). It stays open with the pointer on it, closes on Escape and, when the pointer opened it, on
  scroll, flips below when there is no room above, and slides over its poster when neither side has room.
- **One sizing rule:** `cardLayout(space, "row" | "grid", { narrow })` gives every list its count and card width: near
  194px in rows and 160px in grids, never under 138px, 16px apart, and 20px down in grids. Explore, Search, the
  Library, the Watchlist, Next Up, Favorites and Home's rows all use it; the old width modules and the catalog's
  second side padding are gone.
- **The controls:** one hover bar (Watched, Like, Watchlist, Review or log) with the list action in the poster's corner;
  a 28px round touch button in a 48px target, opening a menu with the film's title and year and each mark once, which
  stays open between marks; outlined and filled icon pairs (`markIcons`); and Next Up's place as a badge that opens its
  number field within the press. A film added from the Watchlist's grid joins the end of Next Up. A new `on-backdrop`
  color token serves the touch button.
- **Home's large card:** `LargeFilmCard` shows the first film's still (`w1280`, or the original on a 2x screen in the
  wide layout, through `HeroArtwork`'s `sources="card"`) behind a panel with "Next up" or "Latest addition", the title
  in balanced lines, giving way at its top only when too long for the card, and a facts line with at most two whole
  genres. A film with no still leads as an ordinary card. Focus on Home follows a film that leaves its watchlist.
- **The stored still:** `Movie.backdrop_path` (migration `0011_movie_backdrop_path`), filled by every writer of a
  film's card fields and carried by every list of films; the privacy policy lists it.
- **Browser specs:** `card-title.spec.ts`, `card-sizes.spec.ts` and `home-watchlist.spec.ts` are new;
  `card-layout.spec.ts` checks the line, the controls, the touch targets and the placeholder's titles, in Chromium,
  WebKit and Firefox.
- **Records:** ADR-061 and ADR-062 accepted; ADR-042, ADR-046, ADR-050 and ADR-056 superseded in part; the strategies,
  the quick reference, the technical overview and the theme's development page describe the new card.

## Implementation Highlights

- The title is the app's Chakra tooltip, made interactive and opened by the card itself. Its closes and handovers were
  read from `@zag-js/tooltip`'s machine rather than assumed from its settings, and tested in a browser; races between
  one title closing and the next opening were found by tests and fixed.
- The shared hover wait takes its hold from the page's own pointer events. React's events count the portaled title as
  inside the card, which left the wait off once a title closed under the pointer.
- A scroll that cancels a title's wait marks it, and the pointer's next move starts a new wait, as the library's own
  tooltip would. The case came from an intermittent spec failure: the scroll's event arrived a frame after the pointer.
- The large card's panel lays the title out in the full 500px, narrows to the widest of its balanced lines, and returns
  to 500px when narrowing would add a line; the genres are fitted to the width it settles on.
- The placeholder's title is measured as it draws and again when fonts load, taking the largest size from `5xl` to `xl`
  that fits, and shrinking further at larger browser text sizes.
- The touch-target checks needed each browser's quirks handled: Firefox's touch selection handles take taps on a
  selected field, so the spec turns them off; Playwright's WebKit fires no click after a cancelled `pointerdown`, so the
  menu's tap test skips there, and an iPhone opens the menu.

## Related Documentation

- Draft: `draft-film-cards.md`
- PRD: `prd-film-cards.md`
- Tasks: `tasks-film-cards.md`
- ADR-061: Show Films as Posters with One Line Under Them
- ADR-062: Lead Home's Watchlist with the Film's Still

## Follow-Up Work

- Criterion 17 is proven on staging after the merge (Task 6.2): the card sizes, Home's still from a real film, the
  title on hover, the touch menu's title and year, and the privacy policy's date.
- Which browser text sizes the app holds up under: at 24px or 32px default text the touch menu, the line, the hover
  bar and the large card's label give way, as does the header, and at 12px the badge's touch target shrinks. Captured,
  to start from prior practice.
- Placing each still's crop on the faces in it is separate work (PRD § 5); it aims the large card through
  `HeroArtwork`.
- The app's other tooltips stay open while the pointer is on them, as the cards' titles do: captured, after this merges.
- Home's poster rows take Next Up's edge arrows: captured, after this and the film page's redesign merge.
- The film page's bar takes the new icon pairs in the film page's redesign.
- The server still accepts the save's `next_up_position`, which the app no longer sends (PRD § 5).
- Accepted as a limit (R8): a title with no room above or below its poster slides over it, and while open covers part
  of the poster and its controls; a press on a covered control reaches the title until Escape closes it, and the
  keyboard reaches every control.
- Accepted as a limit: the placeholder's title clears the corner controls at rest, but the open place field and the
  hover zoom cover a few letters while in use, when the title is in the field's name and the hover title.
- Accepted: Next Up's row has no rendering test of the marks it leaves out; the mark function's test covers the set.
