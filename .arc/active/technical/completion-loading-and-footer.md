# Completion: Page Loading and the Footer

**Completed**: 2026-12-29
**Branch**: technical/loading-and-footer
**Category**: Technical
**Context**: Make every page open in one step before launch, where pages had arrived in pieces and the footer showed
beneath them and jumped away.

## Summary

Every page now opens in one step. A page that waits keeps the window's height, so the footer stays out of view, and
nothing jumps or pops in as it fills. A film opens at once on the poster and title that were pressed, and the rest comes
in one fade. The footer is one line, less than half as tall as it was, or two short rows on a phone and a tablet.

## Key Deliverables

- **The footer:** 61px tall in a wide window and 95px on a phone, in all five palettes, with quiet controls and TMDB's
  logo and notice. At the end of Explore, back to top stands above it, and on every page notices stand above both
  (`Footer.tsx`, `BackToTopButton.tsx`, `noticePlacement.ts`, `toaster.tsx`).
- **Waiting pages:** at least the window's height, at the page's top, and empty for a second before a spinner shows and
  is announced once. Lists keep their placeholders and never say they are empty before they know, offline included
  (`LoadingContent.tsx`, `HeldPageArea.tsx`, `usePageWait.ts`).
- **Fades:** a new page fades in once and a return shows at once, with every link working from the first frame and none
  of it with reduced motion on (`PageFade.tsx`, `page-motion.ts`).
- **Pictures:** all 13 places that draw one from TMDB go through one component, which draws a box first, fades the
  picture in, and shows one already seen at once (`TmdbPicture.tsx`).
- **Fonts:** six smaller WOFF2 files in place of three TTF files. Home asks for two, 108 KB together, and text shows in
  a stand-in font until they come.
- **Opening a film:** the poster and title are there about 40 ms after the press, on a fast line and a slow one. The
  pressed poster travels to its place, and a larger copy covers it once loaded (`filmOpeningNote.ts`,
  `MovieDetail.tsx`, `FilmDetail.tsx`).
- **Asking early:** a mouse or pen resting on a poster asks for that film's details, so the text of a film TMDB has
  answered lately is there about 75 ms after the press. These requests are silent and have a limit of their own, 30 a
  minute, so a press keeps its whole 60 (`earlyMovieDetail.ts`, `backend/apps/movie/api.py`).
- **Home and the top bar:** signed-out Home shows its words without waiting for its film, and a phone takes a lighter
  still. The top bar shows search, Log and the account together, once the sign-in is known or after a second.
- **Tests and records:** three browser specs (`page-opening.spec.ts`, `footer.spec.ts`, `film-early.spec.ts`), ADR-081
  and ADR-082 accepted, three earlier records marked where they are changed, and "Building Pages That Load" in the
  component styling strategy.

## Implementation Highlights

- One clock counts a page's whole wait. A wait passes through several loading components, and one gives way to the next
  within a commit, so the wait ends when a finished commit leaves none, not when one of them goes.
- A child's layout effects run before its wrapper's. So a page can say that it opens itself before the wrapper would
  have faded it, which the film page needs, since a poster that travels can't sit inside something that fades.
- React's development build mounts each component twice. A query watched by one component then loses its watcher for a
  moment, and one that read its `signal` is cancelled. The early request and Home's film leave it unread.
- WebKit starts an image's own download as React makes it, before the image has its sources. An image that names one
  file under a source that names another downloads both, so Home's hero chooses through `sizes`.
- Browsers differ on when a `picture` knows its pick. A microtask later is soon enough in all three, before the first
  frame is drawn.
- With `font-display: swap`, a development server that has fonts checked again makes the text fall back and move the
  page whenever a style is added. Letting the browser keep them, as the live site does, ended failures that some
  machines alone had seen.
- A list whose rows are all as tall as their estimate has no recorded heights. That is a place saved, not a missing
  one.
- Sticky inside Explore's own column, back to top is moved by the browser with the page, and stops above the footer
  without a script. Notices are drawn outside the page, so the button and the footer each report where their top edge is.
- A test that presses something still moving has to read what it needs at the press itself. Playwright scrolls a link
  that is settling before it presses, and a slow machine can bring a tap after the motion it was meant to meet.
- The production build, not the development one, has to be measured for times, layout shift and files requested.
- The browser's layout-shift score missed a move in content that had just come in with its page's fade, while that fade
  ran. It does count one in content that was there before. Delay the pictures past the fade when measuring, and compare
  positions in the browser specs.

## Related Documentation

- Draft: `draft-loading-and-footer.md`
- PRD: `prd-loading-and-footer.md`
- Tasks: `tasks-loading-and-footer.md`
- ADR-081: Open Pages in One Step and Ask for a Film Early
- ADR-082: Keep the Footer to One Line, With TMDB's Notice in It

## Follow-Up Work

- Criterion 21, on staging after the merge: the same measurements, a film opened from the Watchlist, and the request
  log for early requests.
- The load that early requests add is reasoned, not measured. If film pages slow down, the first step is a longer rest
  before asking.
- Returning to the same place in Home with the browser's Back, planned with Explore's version of the same fault.
- Left as they are: a larger poster that fails after a zoom takes the smaller one with it until the page is reloaded,
  and a film opened from its address and picked again in search while it loads waits for its title.
