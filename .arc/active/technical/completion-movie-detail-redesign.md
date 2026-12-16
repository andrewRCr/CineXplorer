# Completion: Movie Detail Redesign

**Completed**: 2026-12-15
**Branch**: technical/movie-detail-redesign
**Category**: Technical
**Context**: Give the film page a layout made for phone, tablet and desktop widths, with the film's still, one place to
mark it from, and photos of its cast and crew, each named in full.

## Summary

The film page now takes one of three arrangements, split at `md` and `lg`: on a phone, a short still band with the
poster beside the title; on a tablet, a taller band with the facts under the poster and a credits band; on desktop,
the controls in a panel under the poster, the overview in the middle column and the facts on the right. Below `lg` the
controls sit behind one button that opens a sheet on phones and a menu on tablets. The cast and crew have rows of their
own, with photos and whole names, and no person on the page is a link.

## Key Deliverables

- The film route outside the padded page container, and the still through `HeroArtwork` in a band that fades into the
  page: 180px on phones, 260px on tablets, and on desktop 300px at 1280px, 375px at 1600px and 440px at 2560px. Phones
  load TMDB's `w1280`; from `md`, `original` at 80rem or wider or at 2× density, `w1280` otherwise.
- A title block with the page's one `h1`, 24px on phones and tablets and 36px on desktop, the credit line under it,
  and the title line (year, runtime, certificate, genres and TMDB's score). A facts list for the release date,
  languages and studios, with "More on TMDB". The tagline, and the overview cut at four lines with "Read more".
- `filmCredits`, which chooses the page's people once: names trimmed and blanks dropped, crew grouped by job, a person
  in two groups joined, and repeated people shown once. The credit line and the tablet and desktop credits band
  ("Written by", "Starring") fit whole names to the width: directors and writers who don't fit are counted, and stars
  who don't fit are left out.
- The cast and crew rows: photos or initials, whole names however long, arrows from `md`, and each row's list taking
  focus by its heading's name, so the arrow keys scroll it. `PersonName` draws every person as text.
- `FilmPanel`'s two forms: from `lg`, a panel of three marks, the stars and "Review or log"; below `lg`, a button
  showing the film's marks and rating, or "Mark, rate or log", that opens a dialog named "Your film" with four equal
  tiles and the stars. Crossing a breakpoint closes it, saves a waiting keyboard rating once and moves focus.
- The rating as stars at every width, cleared by a × on hover or focus with a mouse and by pressing the rating again
  on touch, without moving the stars. Notices raised from the open pop-up, the sheet or the menu, stay clear of its
  controls wherever the window holds them beside it.
- The back link as one link: the arrow alone below `lg`, the arrow and the place it returns to from `lg`. Each film's
  page opens at its top.
- Browser coverage: a full film in the tests' catalogue; `movie-detail.spec.ts` at 390px, 800px and 1280px, with
  touch at 1280px; the film page in `phone-width.spec.ts` and `page-width.spec.ts`; and `rating-selection.spec.ts`
  and `tracking-journey.spec.ts` opening the pop-up below `lg`.
- ADR-060 accepted; ADR-048 superseded in part. The privacy policy names photos of the cast and crew, and the three
  accounts of browser coverage describe the new cases.

## Implementation Highlights

- The plan was amended as the page took shape. Two arrangements became three after the first build left
  tablets with the phone's stacked layout. Clearing a rating moved to a × on hover or focus and a second press on
  touch, after a × always beside the stars moved them. The pop-up's tiles followed the study, and notices moved above
  the open sheet; code review then found one over the tablet's menu and, in short windows, over its button, so
  notices now take a side of the menu where they fit clear of it, its button and the bar. Where a short window leaves
  no such side, they give up their usual foot, their gap, the bar and the button in turn, and cover the menu only where
  no place beside it holds them, as little as they can.
- The credit line measures names in the browser and fits again on a resize and when fonts finish loading, so a name is
  never cut; the count changes instead.
- Saves still on their way are merged into the state the page shows, so a cleared rating shows at once.
- The pop-ups animate open, so browser checks wait for their animations to finish before measuring them.
- A test passing before its code existed was seen to fail against a narrow break of what it protects, restored after.
  The browser specs find what they measure by role, label or text.

## Related Documentation

- Draft: `draft-movie-detail-redesign.md`
- PRD: `prd-movie-detail-redesign.md`
- Tasks: `tasks-movie-detail-redesign.md`
- ADR-060: Lay Out the Film Page Around a Still, a Credit Line and People Rows

## Follow-Up Work

- Criterion 21 is proven on staging after the merge: three real films at a desktop, a tablet and a phone width, their
  images loading under the deployed Content Security Policy.
- When `main` is merged in, `retried-log.spec.ts` presses the film page's "Review": it takes the name "Review or log",
  and below `lg` opens the pop-up first. Both branches change the privacy policy, which keeps both, dated the merge
  day.
- Whichever of this and the film cards' redesign merges second reconciles the privacy policy, the ADR numbers,
  `HeroArtwork`'s sources, and `tracking-journey.spec.ts` and `MovieDetail.test.tsx`, which both change.
- At 1280px, signed in, the back link was drawn as a pill in 2 of 5 full-page screenshots and in none of 20 viewport
  captures, its computed style correct throughout. The cause wasn't found; captured.
