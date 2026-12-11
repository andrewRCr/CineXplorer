# PRD: Movie Detail Redesign

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Ready for Implementation
**Created:** 2026-12-10

---

## 1. Introduction/Overview

The film page (`/movie/:id`, `MovieDetail` in `frontend/src/pages/movie/MovieDetail.tsx`) is where a visitor decides
whether to watch a film, and where they mark one they have seen. Film cards open it in the catalog, on the personal
pages and on Home (`MovieCard`, and on Home also `LargeFilmCard` and `ReleaseCalendar`). So do Home's featured film
(`HomeHero`) and recent viewings (`RecentlyWatched`), History's rows (`HistoryEntryRow`, `HistoryChangesRow`) and the
search suggestions (`SearchField`). The page predates the palette, the navigation shell and Home, and it shows:

- a 180px poster beside a section-sized title, in one fixed row at every width;
- no still and no tagline, though `MovieDetailSchema` carries `backdrop_path` and `tagline`;
- five cast names without faces, though each cast and crew entry carries a `profile_path`;
- the director twice, and no name that is a link;
- genres, people and production companies as centered boxes under headings at the left edge.

This work gives the page a designed layout at desktop and phone widths:

- **The film's still,** in a band across the window on desktop and whole on phones.
- **Who made it and who is in it, at a glance:** one row of directors, writers and stars under the title.
- **One bar** to mark, rate, review or log the film.
- **A cast row and a crew row,** with photos. Every name opens that person's page on TMDB, which stands in for person
  pages of the app's own.

The design was settled in `draft-movie-detail-redesign.md`, which holds the alternatives weighed; every binding decision
is stated here.

**Terms.** "Wide" means from the theme's `lg` breakpoint (64rem, 1024px) up, and "narrow" below it. The **band** is the
wide layout's strip of the still. The **title line** is the line of facts under the title. The **payload** is the
`MovieDetailSchema` the page already reads through `movieDetailQuery`.

## 2. Goals

1. A visitor sees the film's still, its title and facts, and one bar to mark it from, in a layout made for their
   width, and the page never scrolls sideways.
2. A visitor sees who directed and wrote the film and who stars in it without hunting, and can open any person shown.
3. Each fact about the film appears once. People repeat on purpose: in brief under the title, in full in the rows.
4. A film missing a still, a poster, a tagline, photos or any fact still reads as a finished page.
5. The page works by keyboard, touch and screen reader, in both color modes.
6. Person pages can later replace the TMDB links by changing one component.

## 3. User Stories

- As a visitor choosing a film, I want to see its still, what it's about and who made it, so I can decide whether to
  watch it.
- As a signed-in visitor, I want one place to mark, rate, review or log the film.
- As a visitor curious about a person, I want their name to lead somewhere.
- As a phone user, I want the same page arranged for my screen, with the controls near the top.
- As a keyboard or screen-reader user, I want the page read and tabbed in the order it is seen, and every link in the
  film's content that leaves the site to say so.

## 4. Requirements

Every requirement is **P0**.

### The frame

**R1.** The film route renders outside the padded page container, as Home does. `AppLayout`, which leaves the container
out only for `ROUTES.HOME` today, does so for `ROUTES.MOVIE_DETAIL` too. The still spans the page: the window, less the
space `App.css` keeps for a scrollbar (`scrollbar-gutter`). Everything else sits in a container with
`pageContainerProps`, so its edges line up with the top bar's. Nothing uses a `100vw` width, which can take in that
space and make the page scroll sideways.

**R2.** The page has two arrangements, chosen by width alone:

- **Wide:** two columns under the band. The left holds the poster (220px) and the facts list (R9). The right holds the
  title block, the at-a-glance row, the tagline, the overview and the action bar, in that order.
- **Narrow:** one column under the whole still: the back link; the poster (92px) beside the title block; the action bar;
  the tagline; the overview; the facts list.

At both widths these follow: the cast row, the crew row, then the visitor's log (`FilmLog`, unchanged). Nothing comes
after the log.

**R3.** The document's order matches the order on screen, so the Tab key and a screen reader meet things as they are
seen. The title block comes before the facts list at both widths; in the wide layout the facts list follows the action
bar in the document, and is placed under the poster by the layout. The action bar is rendered once, at its place for the
current width.

Crossing the breakpoint moves the parts that show at both widths and rebuilds none of them: each stays the same element
in React's tree, under the same parent, and only the order and the styles change. So keyboard focus stays where it is,
an opened overview stays open, and the bar keeps a note it is showing, a rating `FilmRating` has not saved yet, and the
button an open log dialog returns focus to.

**R4.** Each film's page starts afresh.

- It opens at the top of the page when the visitor arrives from another page, and when the film changes while they are
  on it, as when they choose another from the search suggestions (`SearchField`). The browser's Back and Forward count
  too, when they lead to a film from another page or another film. Nothing else moves the page: a second address for the
  same film, as when they choose it again from the suggestions, leaves it where it is. Today nothing sets its position,
  and `main.tsx` turns off the browser's own handling, so a film already in the query cache can appear partway down.
- The overview is cut again, both people rows are back at their start, and no image that failed for the last film counts
  against this one. Each film has an action bar of its own, as `MovieDetail` keys `FilmPanel` by film today.
- The back link still returns the visitor to their place in the results (`useScrollPersistence`).

### The still

**R5.** In the wide layout the band shows the still through `HeroArtwork`:

- It is 300px tall in windows up to 1280px wide, then grows in proportion to the window's width, to at most 440px.
- The still covers the band at `HeroArtwork`'s default place, 50% across and 28% down. The page passes no focus point
  and no mirroring.
- The band's foot fades into the page's background, in either color mode. The poster overlaps the foot by 132px.
- The back link (`BackToCollectionLink`) sits at the band's top left, on a solid backing that keeps it readable over any
  still. Nothing else is drawn over the band but the poster.
- The back link becomes one link styled as a button, here and wherever the page shows it. Today it is a button inside a
  link, which takes two Tab stops. Its destinations, labels and `restoreScroll` state are unchanged.

**R6.** In the narrow layout the still is shown whole, in a 16:9 area as wide as the page (`HeroArtwork`'s
`contained`). It has no fade, and nothing overlaps it. The back link takes a row of its own under it.

**R7.** While the still loads, its area keeps its size and shows the dark palette's background, as Home's hero does. A
film with no `backdrop_path`, or whose still fails to load, has no area for one: the page starts with the back link on a
row of its own, and the poster overlaps nothing. The page moving up when a still fails is accepted.

### The title, the facts and the overview

**R8.** The title block:

- The title is the page's only `h1`. It wraps and is never cut.
- The title is 24px in the narrow layout and 36px in the wide one: the heading recipe's `2xl` and `4xl`.
- Under it, the title line gives, in this order with a bullet between them: the year; the runtime ("2h 4m"); the
  certificate (`CertificationBadge`); the genres, comma-separated; and TMDB's score (`MovieUserScore`, in its "detailed"
  presentation, as today). The bullets are hidden from assistive technology.
- A missing fact is left out with its bullet. A runtime of 0 counts as missing: today's page prints the 0. The score
  always shows, and says "Not yet rated" when there are no votes.
- The line wraps between two facts or between two genres. It breaks inside one only when that one alone is wider than
  the line.
- In the narrow layout the genres take a line of their own under the other facts, and wrap between genres.
- Genres are text, not links.

**R9.** The facts list gives what the title line doesn't, each under its label: **Released**, the full date ("June 20,
1975", through `calendarDate`, so no time zone shifts the day); **Languages**, by their English names; and **Studios**,
the production companies. A label is singular for one. Languages and studios each name at most three and count the rest
("+2"). Blank names are left out first. A fact with nothing to show is left out with its label. The list ends with
**More on TMDB** (R19), which always shows.

**R10.** The tagline shows when the film has one. The overview follows it without a heading, cut at four lines.

- When, and only when, four lines don't hold it, a **Read more** button shows the rest and becomes **Show less**. It
  carries `aria-expanded`.
- Whether the text fits is judged again when the width changes.
- A film with neither a tagline nor an overview leaves no gap.

### The people

**R11.** One function turns the payload's `cast` and `crew` into the people the page shows. Every place that names a
person reads its result. It works in this order:

1. A name is trimmed, and a credit whose name is then blank is left out.
2. The crew is sorted into groups by TMDB's job name. The groups come in this table's order, whatever order the payload
   gives their credits in. Other jobs are not shown.

   | Group | TMDB's job names |
   | --- | --- |
   | Director | Director |
   | Writer | Writer, Screenplay |
   | Cinematography | Director of Photography |
   | Editing | Editor |
   | Music | Original Music Composer, Composer |

3. Within the cast, and within each crew group, each person appears once, matched by TMDB ID, at their first credit.
   The payload's order is kept otherwise; for the cast it is TMDB's billing order.
4. Limits and counts (R12, R15, R16) apply to the result.

`extract_directors` already treats directors this way on the server, for Home's hero and the search suggestions.
`create_movie_detail_from_tmdb`, which builds this payload, keeps TMDB's order and copies names and IDs unchanged.

**R12.** The **at-a-glance row**, in the wide layout, sits under the title line and names up to three groups, each under
its label: **Directors** and **Writers**, at most two of each with the rest counted ("+2"); and **Stars**, the first
three of the cast, never counted.

- A label is singular for a group of one. A group with nobody is left out, and so is the row when all three are empty.
- The row is always one line. When a group is too long for its share of the row, its names are shortened, each with its
  own ellipsis. Every name stays at least partly visible, the count is never cut, and a focused name shows its whole
  focus outline.

**R13.** The narrow layout has no such row. "Directed by" and up to two directors, with the rest counted the same way,
sit under the genres and may wrap. The line is left out when there is no director.

**R14.** The **people rows** are one component, used for **Cast** and for **Crew**. Each is a section named by its `h2`,
holding a list that scrolls sideways.

- A person is a round photo, the name, and under it the character (cast) or the groups (crew). The name and the groups
  show in full, on as many lines as they need: a name shortened in the at-a-glance row is read in full here. A character
  takes at most two lines, and a blank one leaves no line.
- From `md` up, the row shows whole people, each at least 112px wide with a 96px photo, filling the row's width. A round
  arrow shows on each edge that has more, level with the photos, and moves by the number in view. The arrows are named
  "Previous cast" and "Next cast", and "Previous crew" and "Next crew".
- Below `md` there are no arrows. The row swipes, each person is at least 92px wide with an 80px photo, and part of the
  next one shows when there are more than fit.
- The row snaps to people and hides its scrollbar. Focus moving through it brings each person into view. Scrolling by
  arrow is instant under `prefers-reduced-motion`.
- It pages with `usePosterScroll`, given a layout function of its own, and draws its arrows with `rowArrowProps`. That
  helper moves out of `OrderedMovieRow` to where both can import it, with Next Up's and Favorites' rows unchanged. It
  reuses neither `PosterScroller`, which draws film cards, nor `OrderedMovieRow`, which carries ordering and dragging.
- A row with nobody is left out, heading included.

**R15.** The cast row shows the first 20 people of the cast. Its header carries **Full cast and crew** (R19).

**R16.** The crew row shows one entry for each person in the crew groups, group by group in the order of R11's table. A
person in several groups is placed by the first of them in the table, with the names of all their groups joined in the
same order ("Director, Writer"). The row has no limit. Directors and writers appear here as well as under the title.

**R17.** A photo is decoration beside the name (`alt=""`). A person with no `profile_path`, or whose photo fails to
load, shows their initials on a neutral field of the same round shape: the first letter of the first and last words of
the name, or one letter for a single word. Initials are hidden from assistive technology.

**R18.** Every person shown is a link to `https://www.themoviedb.org/person/{id}`, drawn by one component that owns the
address, the new tab, the mark and the accessible name (R19). The at-a-glance row, the narrow layout's director line
and the person in a row all use it. In a people row, one link holds both the photo and the name, so a person is one Tab
stop. The person in a row (photo, name and the line under it) is a component of its own.

**R19.** The links in the film's content that leave the site are the people (R18), **More on TMDB**
(`https://www.themoviedb.org/movie/{id}`) and **Full cast and crew** (`https://www.themoviedb.org/movie/{id}/cast`).
Each opens in a new tab with `rel="noopener noreferrer"`, shows a small leaves-the-site mark, and has an accessible name
that starts with its visible text and says it opens TMDB in a new tab. The footer's own link to TMDB (`Footer`) is
unchanged.

### The images

**R20.** The still's image depends on the layout:

- **Wide:** TMDB's `original` where the window is at least 80rem wide or the screen is 2x or denser; `w1280` otherwise.
- **Narrow:** always `w1280`, which covers a 390px screen at 3x.

`HeroArtwork` gains an input for this, and Home's hero keeps the sources it has. Today the component, when it crops,
takes `original` from 80rem wide or 987px tall, and, cropped or whole, on any 2x screen through its `srcSet`.

**R21.** The poster takes `w342`, and `w500` in the wide layout on 2x screens. It keeps today's alt text, "Poster for
{title}". With no `poster_path`, or when it fails to load, its 2:3 box shows `PosterPlaceholder`, named by the film's
title, at both widths. Photos take `w185`.

### The action bar

**R22.** `FilmPanel`'s controls sit in one bordered bar.

- In the narrow layout the three marks (Watched, Like, Watchlist) share one row, and the rating and the last button the
  next.
- The last button reads **Review or log** in place of "Review", as the cards' action (`MovieCardActions`) and the
  dialog's title (`EntryDialogHost`) already do.
- The visible heading goes. The bar stays a region named "Your film", through a label.
- Everything the controls do is unchanged, signed in, signed out and while sign-in resolves (ADR-048). The notes about
  signing in and about a locked Watched show under the controls.
- After the visitor deletes the film's only log entry, focus still returns to the last button. `MovieDetail` gives that
  button to `FilmLog` as its `fallbackFocus`, and now gives it only while the page shows the film the log belongs to.
  Today, going Back to another film with the log's Edit dialog open can focus that film's button.
- `FilmPanel`'s `direction` input, which nothing passes, is removed.

The bar holds the shared tracking controls as they stand when it is built. If those change first, the bar takes them as
changed.

### States and texts

**R23.** Loading, error and not found share one component, where `MovieDetail` repeats the frame three times today. Each
shows the back link, in the page's container. Their content is unchanged: a spinner with no heading; "Error Loading
Movie" with the error's message; "Movie Not Found" with its sentence.

**R24.** The privacy policy says the browser loads "posters and backdrops" from TMDB's image servers (`PrivacyPolicy`).
The sentence adds cast and crew photos, and the policy's effective date becomes the date the change merges. The Content
Security Policy needs no change: every image comes from `image.tmdb.org`, which `img-src` in
`infrastructure/Caddyfile.prod` allows, and links are not restricted by it.

### Tests and documents

**R25.** Component tests follow the new page:

- The page's own suites (`MovieDetail.test.tsx`, `MovieDetail.headings.test.tsx`, `MovieDetail.styles.test.tsx`) keep
  their checks on back links, states, reads and saves. The checks on dividers and tags go with what they describe.
- `FilmPanel.test.tsx` (its heading and "Review" button) and `FilmPageWriteRefresh.test.tsx` (its "Review" button)
  change with the bar.
- `BackToCollectionLink.test.tsx`, which expects the button inside the link, changes with it.

**R26.** Browser tests run against a film that has everything:

- The full film is new, beside `movieDetail` in `frontend/e2e/catalogue.ts`. `catalogueResponse`, which only local runs
  use, serves it for every film ID, under that film's own title. `movieDetail` stays bare for its other users: the
  restore catalogue, which `back-to-results.spec.ts` uses on staging too, `tracking-fixture.ts` and `library.spec.ts`.
- The full film has a still, a poster, a tagline, and an overview that takes more than four lines at 390px and no more
  than four at 800px and 1280px. It has a genre list too long for one line on a phone, languages, and a studio whose
  name is one very long word. Its cast and its crew are each longer than a row shows at once at 1280px. Its directors
  and writers have names too long for the at-a-glance row, and one of those names takes more than two lines in a people
  row at either size (R14).
- A helper serves stand-in images for the still, the poster and the photos, as `servePosters` does for suggestions,
  since local runs refuse every request to another site (`fixtures.ts`). A spec that opens the film page without the
  helper sees its fallbacks.
- `movie-detail.spec.ts` gains four cases, on the local target only (§ 9, 1, 2 and 9): desktop at 1280px, scanned in
  both color modes; phone at 390px on a 3x screen, scanned too; a change of film at 1280px; and touch targets at 1280px
  with touch input. On a 1x screen today's `srcSet` would pick `w1280` as well, and prove nothing.
- The desktop and phone cases compare the still's edges, and the page's scroll width, with the page's body, as
  `phone-width.spec.ts` does for the top bar. The test browser hides its scrollbar but keeps the space for it, so a
  `100vw` still is wider than the body and fails. The phone case therefore sets the viewport and the density alone:
  Playwright's `isMobile` keeps no such space.
- The existing journey's accessibility scan then covers both people rows.
- `phone-width.spec.ts` opens the film page at its own 360px, with the helper on the local target, checks it doesn't
  scroll sideways, and scans it.

**R27.** The work delivers one new ADR (§ 8) and updates the accounts of browser coverage in `TECHNICAL-OVERVIEW.md`,
`QUICK-REFERENCE.md` and `strategy-testing-methodology.md`.

## 5. Non-Goals

- **Person pages,** a person route or a person endpoint. Names link to TMDB until the app has its own.
- **Similar films.** If they are built later they become the last section, which moves nothing above them.
- **A focus point per film,** by face detection or by hand. The default crop kept the subject in all 24 films checked.
- **The full cast and crew in the page.** "Full cast and crew" opens TMDB's.
- **Trailers, photos, where to watch, other people's reviews, and statistics.**
- **Which controls the action bar holds,** and any Next Up or Favorites control on the film page.
- **Changes to the log dialog, the rating sheet or the visitor's log.**
- **Server changes,** including caching the detail read. The payload already carries every field used here.
- **Genres as links into the catalog.**
- **A layout that changes with the screen's height.**
- **Loading skeletons, page titles and sharing tags.** The page keeps its spinner, and the site's title and tags.
- **The top bar and the phone's navigation.**

## 6. Technical Considerations

**What the still costs.** Over the 24 films checked, `w1280` is 169 KB at the median, and `original` 977 KB, at most
2.4 MB. TMDB offers no size between them. A wide window or a dense desktop screen would visibly soften `w1280`, so it
gets the original; a phone never does.

**The band's crop** was checked on those 24 films' stills (16 older, 8 current), cropped as the band crops them at a
1280px window: about 20 kept their subject well, two cut a face at the edge, and none lost its subject. A 300px band at
1280px shows about 42% of a 16:9 still's height. The check did not show the fade, the poster over the foot, or windows
wider than 1920px. The build looks at the real page at 1024, 1280, 1920 and 2560px.

**Job names and billing order** were read from four films' credits, not from a contract. If TMDB names a job another
way, that person is missing from the crew row and nothing else breaks.

**TMDB's addresses** in R18 and R19 were checked on 2026-12-10: each answers, redirecting to the same address with the
name added.

**Shared code this touches.** `AppLayout`, `HeroArtwork`, `OrderedMovieRow` (its arrow helper only), and `FilmPanel`
with the `FilmRating` inside it (its buttons' height only) and `BackToCollectionLink`, which no other page uses. The
tests for Home's hero and for the ordered rows pass unchanged. Work on the film cards may change the shared tracking
controls; whichever lands second adapts.

**Size.** About 3,100 changed lines and 2.5 to 3.5 days, from the parts, not measured: the page 950, the people 600,
component tests 1,000, browser tests 350, documents 200. It stays one change: its parts share one payload, one layout
and one review.

## 7. Design Considerations

- **Tokens and recipes.** Colors, type and spacing come from semantic tokens and existing recipes, in both color modes.
  Sizes this PRD names are the exceptions.
- **Contrast.** Text meets 4.5:1, and 3:1 for large text and the marks and arrows.
- **Touch targets.** The color token strategy asks for 48 by 48px. These are at least that in the narrow layout, and at
  any width where touch is the main input (`hover: none`), which is how ADR-048 chooses the cards' controls: the back
  link, "Read more", "More on TMDB", "Full cast and crew", and the bar's own buttons (the three marks, "Rate" or "Clear
  rating", and "Review or log"). The people rows' arrows are 48px wherever they show, as `rowArrowProps` makes them.
    - In the wide layout with a main input that hovers, a laptop with a touch screen included, buttons keep their
      recipes' sizes, and links that stand alone are at least 24px tall.
    - Links inside a line of text are exempt: names in the at-a-glance row and the director line, and the sign-in
      note's.
    - Three things stay as they are at every width: the rating's stars, which the bar shows from `md` up; the rating
      sheet; and the visitor's log.
- **Long words.** A title, name, fact, studio or genre breaks inside a word only when that word is wider than its line,
  and never widens the page. Names in the at-a-glance row are shortened instead (R12).
- **The design study** for this page is outside this repository; where it differs, this PRD holds.

## 8. Design Decisions

- **D1: a short band with the poster over its foot** (R5), over Home's whole hero (`FilmHero`), which in its wide form
  is 73svh tall, and at least 480px, and lays panels over the image, and over no still. Text sits on the page, not on
  the image. _ADR:_ the new ADR.
- **D2: the still whole in the narrow layout** (R6), over a cropped strip, which loses more of the frame the narrower
  the screen. _ADR:_ the new ADR.
- **D3: the default crop** (R5), over face detection on the server: about a day, a new image library, and somewhere to
  keep a point for films nobody has saved. Detection could come later through `HeroArtwork`'s existing focus input.
  _ADR:_ the new ADR.
- **D4: one split, at `lg`** (R2), over `md`, where the right column is too narrow for the at-a-glance row, and over
  arrangements that depend on height, which add a layout to test and make the bar jump on resize. _ADR:_ the new ADR.
- **D5: facts under the poster** (R9), over a panel beside the title, which repeated the title line, and over a second
  bordered row beside the action bar's. _ADR:_ the new ADR.
- **D6: an at-a-glance row and two people rows** (R12 to R17), over "Directed by" and "Written by" lines with the other
  crew as text, which gave the cast faces and the crew none. _ADR:_ the new ADR.
- **D7: one rule for which credits show** (R11), in the browser, over a rule in each place, which let a blank name take
  a director's place. The server keeps its payload, and no other reader of it changes. _ADR:_ the new ADR.
- **D8: names shortened one by one** (R12), over cutting the whole group with one ellipsis, which can hide a name that
  the Tab key still reaches. The people rows give every name in full (R14). _ADR:_ `none`, tactical.
- **D9: the action bar under the overview when wide, above the tagline when narrow** (R2), over above the tagline
  everywhere, which puts two bordered rows together on desktop. On a small laptop the bar starts near the foot of the
  first screen, which is accepted. _ADR:_ the new ADR.
- **D10: the document follows the screen** (R3), over one fixed order rearranged by styles, which would send the Tab key
  past the overview and back. Parts move when the layout changes, over being rebuilt, which drops keyboard focus and
  input not yet saved. _ADR:_ `none`, tactical.
- **D11: people link to TMDB, through one component** (R18, R19), over names that lead nowhere and over person pages
  now. _ADR:_ the new ADR, which records that the links stand until the app has person pages.
- **D12: the still's image by layout and density** (R20), over Home's rule, which sends dense phones the original, and
  over `w1280` everywhere, which is soft on a wide or dense desktop screen. The sizes TMDB offers drive it. _ADR:_ the
  new ADR.
- **D13: the film route outside the page container** (R1), as Home is. _ADR:_ the new ADR.
- **D14: "Review or log", and a label in place of the heading** (R22), over "Review", when the cards and the dialog
  already call the action "Review or log" (ADR-048). _ADR:_ the new ADR.
- **D15: the overview cut at four lines** (R10), over the whole text, which pushes the rest of the page down by a
  different amount on every film. _ADR:_ the new ADR.
- **D16: the poster's and photos' image sizes, and the poster's fallback** (R21). _ADR:_ `none`; they meet none of the
  ADR strategy's five criteria.
- **D17: the policy's sentence** (R24). _ADR:_ `none`; it corrects a text ADR-052 already publishes.
- **D18: one frame for the page's loading, error and not-found states** (R23), over the three copies `MovieDetail` has,
  so that person pages can use it later. _ADR:_ the new ADR.
- **D19: each film's page starts at its top** (R4), over leaving the position alone, and over resetting it on every
  route, which would cut across the places the collections restore. _ADR:_ `none`, tactical.
- **D20: 48px touch targets in the narrow layout, and at any width where touch is the main input** (§ 7), over the
  recipes' sizes there, where most buttons are 40px, and over 48px for a mouse on desktop too, where the page's buttons
  would outgrow the rest of the app's. _ADR:_ `none`; it follows the color token strategy and ADR-048.
- **D21: the tests** (R25, R26). _ADR:_ `none`, tactical.
- **D22: the back link as one link** (R5), over a button inside a link, which takes two Tab stops. _ADR:_ `none`,
  tactical.
- **D23: the title at 24px narrow and 36px wide** (R8), over the heading recipe's section size (18px), which read as a
  section's title, and over 30px and 48px, at which a long title such as Dr. Strangelove's takes five lines on a phone
  and pushes the bar down. _ADR:_ `none`, tactical.

**ADR this work delivers:** one new ADR, "Lay out the film page around a still, an at-a-glance row and people rows",
which records D1 to D7, D9, D11 to D15 and D18 with their alternatives.

## 9. Success Criteria

### Implemented

1. **Desktop.** In `movie-detail.spec.ts` at 1280px, once the still, the poster and a photo have decoded: the still's
   edges are the page body's, the poster overlaps its foot, the at-a-glance row is one line and names the fixture's
   directors, writers and stars, "Read more" doesn't show, and the page is no wider than its body. The band is 300px
   tall there, 375px at 1600px and 440px at 2560px. (R1, R2, R5, R10, R12, R26)
2. **Phone.** In `movie-detail.spec.ts` at 390px on a 3x screen, once the same images have decoded: the still is whole,
   has the page body's edges and is the `w1280` image by its `currentSrc`; nothing overlaps it; the director sits under
   the genres; the genres run onto a second line and stay inside the title block; the action bar comes before the
   tagline; each control § 7 lists that shows at this width is at least 48px wide and 48px tall; and the page is no
   wider than its body. "Read more" shows, and goes when the same loaded page is widened to 800px, where the people
   rows' arrows are measured the same way. `phone-width.spec.ts` shows the page no wider than its body at 360px. At
   1280px with touch input, the controls § 7 lists that show there are also at least 48px wide and 48px tall. (R1, R2,
   R6, R8, R10, R13, R20, R22, R26, § 7)
3. **Order.** Tests show the document's order at each width as R3 gives it, with one `h1` and one action bar. Crossing
   `lg` in each direction keeps focus on a focused "More on TMDB", and an overview opened in the narrow layout is still
   open on the return to it. (R2, R3, R8)
4. **What's missing.** Component tests show the page for a film with no still, a still that fails, no poster, a poster
   that fails, no tagline, no overview, no cast, no crew, and no date, runtime, certificate, genres, languages or
   studios: no empty label, stray bullet, printed 0 or gap where each would be. (R7 to R10, R12 to R14, R21)
5. **Facts once.** A test shows the runtime, the certificate, each language and each studio once in the page, with three
   languages and three studios named and the rest counted. (R8, R9)
6. **Credits.** Tests of the credit function show a blank name left out; a person repeated in a group shown once; a
   blank or repeated director taking neither a place nor a count; each job name in R11 in its group; a person in two
   groups joined and placed by R11's table, even when the payload gives the later group first; three stars with no
   count; and 20 cast. (R11, R12, R15, R16)
7. **People links.** Tests show every person in both rows, the at-a-glance row and the director line linking to their
   TMDB address, and R19's two film links to theirs, each in a new tab with its `rel` and an accessible name that says
   so; and one Tab stop for each person in a row, and for the back link. (R5, R18, R19)
8. **Rows.** Tests show arrows only on edges with more, from `md` up only; each arrow moving by the number in view; and
   initials for a person with no photo and for one whose photo fails. The desktop and phone cases show the fixture's
   longest name on more than two lines in the crew row, with none of it cut. Next Up's and Favorites' own tests pass
   unchanged. (R14, R17)
9. **Overview and a change of film.** Tests show "Read more" only when the text is cut, its two states, and the text cut
   again for the next film; a still that failed for one film is tried for the next. In `movie-detail.spec.ts` at 1280px,
   a film opened from partway down the results opens at its top. Then, with the page scrolled down and both people rows
   scrolled, choosing a film already read from the search suggestions opens it at its top, with both rows at their first
   person. Choosing the film already shown, from partway down its page, changes the address and leaves the page where it
   is. `back-to-results.spec.ts` passes unchanged. (R4, R10)
10. **The bar.** Tests show "Review or log" opening the dialog for this film, the region's name with no visible heading,
    the signed-out and locked notes, and focus returning to the button after the only entry is deleted. Crossing `lg` in
    each direction keeps focus on a focused mark, keeps an open note, saves once a keyboard rating that was still
    waiting to save, and leaves an open dialog returning focus to the bar's button. Going Back to a film already read,
    with a dialog open from the bar or from the log's Edit button, doesn't focus that film's button.
    `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass. (R3, R22)
11. **Image sources.** Tests show the wide layout's sources as R20 gives them, and Home's hero with the sources it has
    today. (R20)
12. **Keyboard and accessibility.** The scans in `movie-detail.spec.ts`, in both color modes, and in
    `phone-width.spec.ts` pass with no new baseline entry. Checked by hand at 1024px and 1280px with the fixture's long
    names: tabbing through the at-a-glance row shows each name's whole focus outline. Checked by hand at 800px, and at
    1280px with touch input, signed in on a rated film with a long overview: "Clear rating" and "Read more" are each at
    least 48px wide and 48px tall. (R12, R19, § 7)
13. **The policy and the documents.** The privacy policy names cast and crew photos. The new ADR is among the numbered
    ADRs. `TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` describe the new browser
    coverage. (R24, R27)

### Proven live

14. **On staging after the merge,** three real films (one recent, one older, and one with no still) are opened at a
    desktop and a phone width. Every image the film has loads from TMDB, with nothing blocked by the Content Security
    Policy, and a person's link, "More on TMDB" and "Full cast and crew" each open the right page. The first two show
    their still. The third has no area for one: the back link is on a row of its own and the poster overlaps nothing.
    The privacy policy there gives the date of the merge. (R5 to R7, R18 to R21, R24)

## 10. Open Questions

None.

## Amendments

- **2026-12-11, the title's size:** R8 now names the title's size, 24px in the narrow layout and 36px in the wide one
  (D23), where the build had kept the heading recipe's section size, the fault § 1 names. Settled with the Owner after
  comparing it with 30px and 48px on real films; no success criterion changes. ADR disposition: `none` (D23). Reviewed
  as a low-depth amendment: the author's spec review over R8, § 1, § 7's rule on named sizes and D23; the independent
  pass omitted at that depth.
