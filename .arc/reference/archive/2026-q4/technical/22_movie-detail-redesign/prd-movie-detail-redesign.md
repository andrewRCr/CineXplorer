# PRD: Movie Detail Redesign

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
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

This work gives the page a designed layout at phone, tablet and desktop widths:

- **The film's still,** in a band across the window at every width, with the poster over its foot.
- **Who made it and who is in it:** the director under the title, and from tablet width the writers and stars under
  the title line.
- **One place** to mark, rate, review or log the film: a panel under the poster on desktop, and behind one button on
  phones and tablets.
- **A cast row and a crew row,** with photos. Names are text until the app has person pages of its own.

The design was settled in `draft-movie-detail-redesign.md`, which holds the alternatives weighed; every binding decision
is stated here. Where a requirement written before the amendment named "three arrangements" says "today", it means the
page before this work. That amendment changes the page as this work first built it, and says so where it relies on what
that build already does.

**Terms.** The page has three arrangements, chosen by width alone: **phone** below the theme's `md` breakpoint (48rem,
768px), **tablet** from `md` to `lg`, and **desktop** from `lg` (64rem, 1024px) up. "Wide" means tablet and desktop
together, from `md` up. The **band** is the strip of the still across the top of the page. The **credit line** is the
line of directors under the title, and the **title line** the line of facts under that. The **controls** are
`FilmPanel`'s: the marks, the rating and "Review or log". The **payload** is the `MovieDetailSchema` the page already
reads through `movieDetailQuery`.

## 2. Goals

1. A visitor sees the film's still, its title and facts, and one bar to mark it from, in a layout made for their
   width, and the page never scrolls sideways.
2. A visitor sees who directed and wrote the film and who stars in it without hunting, each by their whole name.
3. Each fact about the film appears once. People repeat on purpose: in brief under the title, in full in the rows.
4. A film missing a still, a poster, a tagline, photos or any fact still reads as a finished page.
5. The page works by keyboard, touch and screen reader, in both color modes.
6. Person pages can later make every name a link by changing one component.

## 3. User Stories

- As a visitor choosing a film, I want to see its still, what it's about and who made it, so I can decide whether to
  watch it.
- As a signed-in visitor, I want one place to mark, rate, review or log the film.
- As a visitor curious about a person, I want their whole name and their part in the film.
- As a phone user, I want the same page arranged for my screen, with the controls on its first screen on a common phone
  (390 by 844px).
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

**R2.** The page has three arrangements, chosen by width alone:

- **Desktop:** three columns under the band. The title block and the credits band (R12) span the middle and right
  columns. Under them, the middle column holds the tagline and the overview, and the right column the facts list (R9),
  its top level with the tagline's. The left column holds the poster (220px) and, under it, the controls' panel (R22).
- **Tablet:** two columns under the band. The left holds the poster (180px) and, under it, the facts list. The right
  holds the title block, the credits band, the tagline, the overview and the controls' button (R22), in that order.
- **Phone:** under the band, the poster (124px) beside the title block, 16px apart; then, across the page, the tagline,
  the overview, the controls' button and the facts list.

At every width these follow: the cast row, the crew row, then the visitor's log (`FilmLog`, unchanged). Nothing comes
after the log.

**R3.** The document's order matches the order of reading, so the Tab key and a screen reader meet things as they are
seen. At every width it is: the title block, with the credits band where it shows; the tagline and the overview; the
controls (the panel on desktop, the button on phones and tablets); the facts list. The layout places the panel and the
facts in their columns. The controls are rendered once, in their form for the current width. Crossing `md` or `lg` moves
the parts that show in both arrangements and rebuilds none of them: each stays the same element in React's tree, under
the same parent, and only the order and the styles change. So keyboard focus stays where it is and an opened overview
stays open. The controls are the exception, since they change form at `lg`, and their pop-up changes form at `md` (R22).
Crossing either breakpoint closes an open pop-up, which exists only below `lg`, and crossing `lg` replaces the panel
with the button or the button with the panel. On any of these:

- A rating still waiting to save, in the pop-up or the panel, is saved, once, as closing the pop-up saves it.
- Focus inside the pop-up or the panel, or on the button whether the pop-up is open or not, moves to the control that
  holds the controls in the new arrangement: the button below `lg`, the panel's first mark from `lg`.
- A note open in the pop-up or the panel closes with it.
- An open log dialog, opened from the controls or from the log's Edit button, stays open. On closing, it returns focus
  to the control that opened it while that control is on the page, such as the log's Edit button, and otherwise to the
  controls' place in the new arrangement: the panel's "Review or log" from `lg`, the button below it.

**R4.** Each film's page starts afresh.

- It opens at the top of the page when the visitor arrives from another page, and when the film changes while they are
  on it, as when they choose another from the search suggestions (`SearchField`). The browser's Back and Forward count
  too, when they lead to a film from another page or another film. Nothing else moves the page: a second address for the
  same film, as when they choose it again from the suggestions, leaves it where it is. Today nothing sets its position,
  and `main.tsx` turns off the browser's own handling, so a film already in the query cache can appear partway down.
- The overview is cut again, both people rows are back at their start, and no image that failed for the last film counts
  against this one. Each film has controls of their own, as `MovieDetail` keys `FilmDetail` by film.
- The back link still returns the visitor to their place in the results (`useScrollPersistence`).

### The still

**R5.** At every width the band shows the still through `HeroArtwork`:

- On desktop it is 300px tall in windows up to 1280px wide, then grows in proportion to the window's width, to at most
  440px. On tablets it is 260px tall, and on phones 180px.
- The still covers the band at `HeroArtwork`'s default place, 50% across and 28% down, at every width. The page passes
  no focus point and no mirroring.
- The band's foot fades into the page's background, in either color mode. The poster overlaps the foot by 132px on
  desktop, 108px on tablets and 48px on phones.
- The back link (`BackToCollectionLink`) sits at the band's top left, on a solid backing that keeps it readable over any
  still. Nothing else is drawn over the band but the poster.
- The back link becomes one link styled as a button, here and wherever the page shows it. Today it is a button inside a
  link, which takes two Tab stops. Its destinations and `restoreScroll` state are unchanged.
- From `lg` it shows an arrow and the place it returns to, without "Back to" ("Results", "Watchlist"). Below `lg` it is
  a round button with the arrow alone. At every width its accessible name is its full label, as today ("Back to
  Results").

**R6.** No arrangement shows the still whole: phones and tablets crop it into their band as desktop does (R5), and
`HeroArtwork`'s `contained` form goes unused here.

**R7.** While the still loads, its area keeps its size and shows the dark palette's background, as Home's hero does. A
film with no `backdrop_path`, or whose still fails to load, has no area for one: the page starts with the back link on a
row of its own, and the poster overlaps nothing. The page moving up when a still fails is accepted.

### The title, the facts and the overview

**R8.** The title block:

- The title is the page's only `h1`. It wraps and is never cut.
- The title is 24px on phones and tablets and 36px on desktop: the heading recipe's `2xl` and `4xl`.
- Under it comes the credit line (R13), and under that the title line, which gives, in this order with a bullet between
  them: the year; the runtime ("2h 4m"); the certificate (`CertificationBadge`); the genres, comma-separated; and TMDB's
  score (`MovieUserScore`, in its "detailed" presentation, as today). The bullets are hidden from assistive technology.
- A missing fact is left out with its bullet. A runtime of 0 counts as missing: today's page prints the 0. The score
  always shows, and says "Not yet rated" when there are no votes.
- The line wraps between two facts or between two genres. It breaks inside one only when that one alone is wider than
  the line.
- On phones the genres take a line of their own under the other facts, and wrap between genres.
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
4. Limits and counts (R12, R13, R15, R16) apply to the result.

`extract_directors` already treats directors this way on the server, for Home's hero and the search suggestions.
`create_movie_detail_from_tmdb`, which builds this payload, keeps TMDB's order and copies names and IDs unchanged.

**R12.** The **credits band**, from `md` up, sits under the title line between two rules (`border-subtle-01`). It names
the writers and the stars, each on a line of its own:

- **Written by** and at most two writers, with the rest counted ("+2"); then **Starring** and the first three of the
  cast, never counted.
- Each line is one line of whole names, in order. A writer who doesn't fit joins the count; a star who doesn't fit is
  left out. Whether a name fits is measured with the line's label, the separators and the count included. A line keeps
  its first name: when the label and that name, with any count, are wider than the line, the line wraps between words
  rather than leave the name out. No name is shortened.
- A line with nobody is left out, and so is the band when both are. The writers' line is also left out when the credit
  line names them (R13).
- Phones have no band: the cast row names the stars.

**R13.** The **credit line**, at every width, sits under the title: "Directed by" and at most two directors, with the
rest counted the same way.

- When the film's directors and writers are the same people, at most two of them, it reads "Written and directed by",
  and the credits band leaves out its writers' line. This is decided from the credits alone, before any name is fitted
  to the line, so the label doesn't change with the window's width; a merged line that doesn't fit counts its last
  name as any other line does.
- From `md` it is one line of whole names, fitted as R12's lines are. On phones it wraps between names, and breaks
  inside one only when that one alone is wider than the line.
- The line is left out when there is no director.

**R14.** The **people rows** are one component, used for **Cast** and for **Crew**. Each is a section named by its `h2`,
holding a list that scrolls sideways.

- A person is a round photo, the name, and under it the character (cast) or the groups (crew). The name and the groups
  show in full, on as many lines as they need. A character takes at most two lines, and a blank one leaves no line.
- From `md` up, the row shows whole people, each at least 112px wide with a 96px photo, filling the row's width. A round
  arrow shows on each edge that has more, level with the photos, and moves by the number in view. The arrows are named
  "Previous cast" and "Next cast", and "Previous crew" and "Next crew".
- Below `md` there are no arrows. The row swipes, each person is at least 92px wide with an 80px photo, 8px from the
  next, and about a third of the next person shows when there are more than fit: three people and part of a fourth at
  360px to 430px.
- The row snaps to people and hides its scrollbar. Scrolling by arrow is instant under `prefers-reduced-motion`.
- Its people hold no links (R18), so the list itself takes focus, named by the row's heading, and a keyboard scrolls it.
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

**R18.** Every person shown is plain text, drawn by one component that owns how a person's name is shown, so person
pages can later make every name a link by changing it. The credit line, the credits band and the person in a row all
use it. No person is a link or a Tab stop. The person in a row (photo, name and the line under it) is a component of its
own.

**R19.** The links in the film's content that leave the site are **More on TMDB**
(`https://www.themoviedb.org/movie/{id}`) and **Full cast and crew** (`https://www.themoviedb.org/movie/{id}/cast`).
Each opens in a new tab with `rel="noopener noreferrer"`, shows a small leaves-the-site mark, and has an accessible name
that starts with its visible text and says it opens TMDB in a new tab. The footer's own link to TMDB (`Footer`) is
unchanged.

### The images

**R20.** The still's image depends on the layout:

- **Tablet and desktop:** TMDB's `original` where the window is at least 80rem wide or the screen is 2x or denser;
  `w1280` otherwise.
- **Phone:** always `w1280`, which covers a 390px screen at 3x.

`HeroArtwork` gains an input for this, and Home's hero keeps the sources it has. Today the component, when it crops,
takes `original` from 80rem wide or 987px tall, and, cropped or whole, on any 2x screen through its `srcSet`.

**R21.** The poster takes `w342`, and `w500` on 2x screens and denser, at every width. It keeps today's alt text,
"Poster for {title}". With no `poster_path`, or when it fails to load, its 2:3 box shows `PosterPlaceholder`, named by
the film's title, at every width. Photos take `w185`.

### The controls

**R22.** `FilmPanel`'s controls take one of two forms, by width.

- **On desktop, a panel** under the poster, as wide as it, on the `layer-01` surface with no border. The three marks
  (Watched, Like, Watchlist) share one row equally, each a tile of its icon over its name as in the pop-up; under them
  the rating; under that **Review or
  log**, as wide as the panel. The panel is a region named "Your film", through a label, with no visible heading.
- **On phones and tablets, a button** centred under the overview, 12px below it, opens the controls in a pop-up.
    - The button shows the visitor's marks that are on, as icons, and their rating, as stars, then a chevron. With
      nothing marked or rated, and when signed out, it reads **Mark, rate or log**. Its accessible name says the same
      in words ("Your film: watched, liked, rated 3½ stars" or "Mark, rate or log"), and it carries `aria-expanded`.
    - On phones the pop-up is a sheet from the foot of the screen; on tablets, a menu under the button, 360px wide or
      the window less 16px, inside the window. Either is a dialog named "Your film", holding, from the top: the film's
      title, and its year in a muted tone; **Watched**, **Like**, **Watchlist** and **Log** in one row, sharing its
      width equally, each its icon over its name, Log drawn as the marks are, and each at least 48px wide and tall; the
      rating; and the notes.
    - Opening it puts focus on the first mark. A mark keeps it open. **Log**, named "Review or log", closes it and opens
      the log dialog. Escape, a press outside, or the sheet's close closes it and returns focus to the button, saving a
      rating still waiting to save.
    - While the pop-up is open, as the sheet or the menu, the notices its controls raise sit clear of its controls and
      stay clear as the page scrolls. Above the sheet, whose backdrop already covers the navigation bar, they keep as
      much of their gap from it as the window allows; where the sheet leaves them too little room above it, as when it
      fills the window, they sit at the window's top, over the sheet's top, where its close sits, rather than at its
      foot, where its stars sit. Several stacked can still reach its stars in the shortest windows, until they close.
      Beside the menu and its button, they take a side where they fit clear of the two and of the navigation bar, the
      roomier side when both do; just above them, or at the window's foot below them. Where neither side fits them so,
      as in a short window, they give up, in this order, their usual foot, as little of their gap from the two as they
      can, the bar and the button; they cover the menu only where the window holds them beside it nowhere, and then as
      little of it as they can. Their Undo takes a press there; from the keyboard, Escape closes the sheet and Alt+T and
      Tab reach it, as for any notice (D32).
- **The marks** show an outlined icon when off and a filled one when on, from the Remix set the app already uses:
  `RiEyeLine` and `RiEyeFill` for Watched, `RiHeart3Line` and `RiHeart3Fill` for Like, and `RiBookmarkLine` and
  `RiBookmarkFill` for Watchlist. A locked Watched shows the lock, as today.
- **The rating** is its stars at every width, 32px in the panel and 48px in the pop-up, with no visible label ("Your
  rating" stays its accessible name) and no "Not rated" text. Signed out, the stars show at half opacity. The rating
  sheet below `md`, and its "Rate" button, go. The lowest rating is half a star; no rating is not a score.
- **Clearing a rating** depends on the main input, as the touch targets do (§ 7). Either way the clear saves as any
  clear does today (`useUserMovieState`'s press, with `saveFeedback`), so whether it is taken back or offers Undo
  follows ADR-055 and that feedback, unchanged. The keyboard can also clear a rating by taking the stars to zero.
  This is the film page's rating (`FilmRating`) only; the log dialog keeps its own "Clear".
    - Where the main input hovers, a × button named "Clear rating" sits just past the stars' right end, outside their
      box, so the stars stay centred on their own and never move; it may reach into its container's padding. It is
      24px (the button recipe's `2xs`) from `lg`, and 48px below `lg` as § 7 gives, which fits beside the pop-up's
      48px stars at every width from 360px, the narrowest the page is laid out for. It is on the page while there is a
      rating, and shows while the rating is hovered or holds keyboard focus, its own included; Tab and screen readers
      reach it whenever it is there.
    - Where touch is the main input (`hover: none`), there is no ×. A press that would choose the value the stars
      show clears it. A press with a position picks a half by where it lands, as `HalfStarRatingItem` does; a press
      without one, as a screen reader's activation may be, picks the whole star. `FilmRating` resolves that press
      itself, since the rating group would reuse the last touched position. So a screen-reader user clears a
      whole-star rating in one activation and a half-star one in two, the first moving it up to the whole star.
    - A press that clears saves only the clear: it discards a keyboard rating still waiting to save, and nothing else
      saves after it. On touch the stars never show a value held over from an earlier touch.
- **The last button** reads **Review or log**, as the cards' action (`MovieCardActions`) and the dialog's title
  (`EntryDialogHost`) do.
- Everything the controls do is unchanged, signed in, signed out and while sign-in resolves (ADR-048). Below `lg` a
  signed-out visitor sees the button, reading "Mark, rate or log", and a press on a control in its pop-up explains
  signing in. The notes about signing in and about a locked Watched show under the controls, in the panel or the
  pop-up.
- **Focus after the log dialog.** Opened from the controls or from the log's Edit button, the dialog returns focus to
  the control that opened it while that control is on the page, and otherwise to the controls' place: the panel's
  "Review or log" from `lg`, the button below it. After the visitor deletes the film's only log entry, focus goes to
  that place. `FilmDetail` gives it to `FilmLog` as its `fallbackFocus`, keyed by film as it is now, so going Back to
  another film with the log's Edit dialog open never focuses that film's controls. Opened from the navigation's "Log a
  film", the dialog keeps the return `NavDrawer` gives it: its "Open menu" button.

The controls are the shared tracking controls as they stand when this is built. If those change first, the controls
take them as changed.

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

- The page's own suites (`MovieDetail.test.tsx`, `MovieDetail.headings.test.tsx`) keep their checks on back links,
  states, reads and saves. `MovieDetail.styles.test.tsx`, which checked the dividers and tags, went with them.
- `FilmPanel.test.tsx` (its marks' icons) and `FilmRating.test.tsx` (its sheet, "Rate" and "Not rated") change with the
  controls. `FilmPageWriteRefresh.test.tsx`, which mounts `FilmPanel` itself at a desktop width, is unchanged.
- `PersonLink.test.tsx`, `PersonCard.test.tsx`, `FilmGlance.test.tsx`, `MovieDetail.glance.test.tsx` and
  `MovieDetail.credits.test.tsx` change with plain-text names, the credit line and the credits band;
  `PeopleRow.test.tsx` and `peopleRowLayout.test.ts` with the phone's spacing and the focusable list; and
  `MovieDetail.layout.test.tsx` with the three arrangements and the controls.
- `BackToCollectionLink.test.tsx` changes with the arrow-only form, and `MovieDetail.test.tsx`'s three checks that
  find "Back to Results" as text find the link by that name.
- `MovieDetail.test.tsx` and `MovieDetail.change.test.tsx`, which press the controls on a page drawn at jsdom's
  default width (the phone arrangement, since no media query matches), open the pop-up first or set a desktop width.
  `MovieDetail.layout.test.tsx`'s crossings between 800px and 1280px, which keep the same controls today, become R3's
  cases.
- Every other test or spec that finds something the work removes, renames or moves checks the same thing on the new
  page, updated in the same change.
- In the browser: `rating-selection.spec.ts`'s touch case, which opens the controls' button where it pressed "Rate",
  rates with the stars in the pop-up, finds no × after rating and clears the rating with a second press, and reads the
  stars' state where it read "Not rated", the sheet's "Done" and the old rating display; a touch run at 1280px and
  mouse runs at 360px and 800px join it (criterion 22); `tracking-journey.spec.ts`'s touch case, which presses the
  page's Watchlist and reads it again on its return, opens the pop-up each time and closes it before using the
  navigation menu (its rating is in the log dialog, unchanged); `phone-width.spec.ts`, which waits for the bar at 360px,
  checks the button and the open pop-up; and `movie-detail.spec.ts` drops its measure of "Rate" and its expectation of a
  visible "Your rating", measures the bar's rows by the stars, moves the phone's order check to R3's order, turns its
  checks of the at-a-glance row and the linked director into the credit line's and the band's, and finds people by their
  names as text.

**R26.** Browser tests run against a film that has everything:

- The full film is new, beside `movieDetail` in `frontend/e2e/catalogue.ts`. `catalogueResponse`, which only local runs
  use, serves it for every film ID, under that film's own title. `movieDetail` stays bare for its other users: the
  restore catalogue, which `back-to-results.spec.ts` uses on staging too, `tracking-fixture.ts` and `library.spec.ts`.
- The full film has a still, a poster, a tagline, and an overview that takes more than four lines at 390px and at 800px,
  in the tablet's column, and no more than four at 1280px. It has a genre list too long for one line on a phone,
  languages, and a studio whose name is one very long word. Its cast and its crew are each longer than a row shows at
  once at 1280px. Its directors and writers have names too long for the credit line and the band to hold them all on one
  line at 1280px, and one of those names takes more than two lines in a people row at either size (R14).
- A helper serves stand-in images for the still, the poster and the photos, as `servePosters` does for suggestions,
  since local runs refuse every request to another site (`fixtures.ts`). A spec that opens the film page without the
  helper sees its fallbacks.
- `movie-detail.spec.ts` gains four cases, on the local target only (§ 9's criteria 9, 15 and 16): desktop at 1280px,
  scanned in both color modes; phone at 390px on a 3x screen, scanned, widened to the tablet arrangement at 800px and
  scanned again; a change of film at 1280px; and touch targets at 1280px with touch input. On a 1x screen today's
  `srcSet` would pick `w1280` as well, and prove nothing.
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

- **Person pages,** a person route or a person endpoint. Names are text until the app has its own, which is planned as
  its own work.
- **Similar films.** If they are built later they become the last section, which moves nothing above them.
- **A focus point per film,** by face detection or by hand. The default crop kept the subject in all 24 films checked at
  1280px; face detection on the server is planned as its own work before launch.
- **The full cast and crew in the page.** "Full cast and crew" opens TMDB's.
- **Trailers, photos, where to watch, other people's reviews, and statistics.**
- **Which controls the film page holds,** and any Next Up or Favorites control on it.
- **Changes to the log dialog or the visitor's log.** The rating sheet goes (R22).
- **The light mode's surfaces,** where `layer-01` (the panel, the top bar) is lighter than the page. That is planned as
  its own work, and the panel takes whatever it decides.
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
wider than 1920px. The build looks at the real page at 1024, 1280, 1920 and 2560px. A phone's 180px band shows about 82%
of the still's height at 390px. A tablet's 260px band shows about 60% at 768px, 58% at 800px and 45% at 1023px, and
desktop's 300px band about 52% at 1024px: the tablet band at its widest cuts more than desktop's just past it, and
nearly as much as desktop's at 1280px.

**Job names and billing order** were read from four films' credits, not from a contract. If TMDB names a job another
way, that person is missing from the crew row and nothing else breaks.

**TMDB's addresses** in R19 were checked on 2026-12-10: each answers, redirecting to the same address with the
name added.

**Shared code this touches.** `AppLayout`, `HeroArtwork`, `OrderedMovieRow` (its arrow helper only), and `FilmPanel`
with the `FilmRating` inside it and `BackToCollectionLink`, which no other page uses. The tests for Home's hero and for
the ordered rows pass unchanged. Work on the film cards, not yet merged, keeps the same icon pairs in one shared map;
whichever of the two merges second points `FilmPanel` at that map. Their touch menu stays theirs: the pop-up here is
built from `FilmPanel`'s own buttons.

**Size.** About 4,600 changed lines and 4 to 5 days, from the parts, not measured: the page 950, the people 600,
component tests 1,000, browser tests 350, documents 200, and the amendment named "three arrangements" about 1,500 more
(the three arrangements and the controls' two forms 600, the credits 200, component and browser tests 600, documents
100). It stays one change: its parts share one payload, one layout and one review.

## 7. Design Considerations

- **Tokens and recipes.** Colors, type and spacing come from semantic tokens and existing recipes, in both color modes.
  Sizes this PRD names are the exceptions.
- **Contrast.** Text meets 4.5:1, and 3:1 for large text and the marks and arrows. A mark's state shows in its icon,
  outlined or filled, not in color alone.
- **Touch targets.** The color token strategy asks for 48 by 48px. These are at least that on phones and tablets, and at
  any width where touch is the main input (`hover: none`), which is how ADR-048 chooses the cards' controls: the back
  link, "Read more", "More on TMDB", "Full cast and crew", the controls' button, and the controls themselves (the three
  marks, "Clear rating" where it shows, and "Review or log" or "Log"). The people rows' arrows are 48px wherever they
  show, as `rowArrowProps` makes them.
    - On desktop with a main input that hovers, a laptop with a touch screen included, buttons keep their recipes'
      sizes, except the panel's marks, which are tiles (R22), and links that stand alone are at least 24px tall.
    - Links inside a line of text are exempt: the sign-in note's.
    - Two things stay as they are at every width: the panel's 32px stars, and the visitor's log. The pop-up's stars are
      48px.
- **Long words.** A title, name, fact, studio or genre breaks inside a word only when that word is wider than its line,
  and never widens the page. Names in the credit line and the band are never shortened: those that don't fit are counted
  or left out, except a line's first name, which stays and wraps the line between words when it doesn't fit beside the
  label and any count (R12, R13).
- **The design study** for this page is outside this repository; where it differs, this PRD holds.

## 8. Design Decisions

- **D1: a short band with the poster over its foot, at every width** (R5), over Home's whole hero (`FilmHero`), which in
  its wide form is 73svh tall, and at least 480px, and lays panels over the image, and over no still. Text sits on the
  page, not on the image. _ADR:_ the new ADR.
- **D2: the band on phones and tablets too** (R5, R6), over the still whole in a 16:9 area under the top bar, which
  pushed the title and the controls down a phone's first screen and kept the back link off the image. Amended
  2026-12-11; it was "the still whole in the narrow layout", over a cropped strip, which loses more of the frame the
  narrower the screen. The shorter bands keep 82% of a 16:9 still's height on a 390px phone, and 45 to 60% on a tablet,
  about what desktop's keeps (§ 6). _ADR:_ the new ADR.
- **D3: the default crop** (R5), over face detection on the server: about a day, a new image library, and somewhere to
  keep a point for films nobody has saved. Detection could come later through `HeroArtwork`'s existing focus input.
  _ADR:_ the new ADR.
- **D4: three arrangements, split at `md` and `lg`** (R2), over one split at `lg`, which gave a tablet the phone's
  single column, and over arrangements that depend on height, which add a layout to test and make the controls jump on
  resize. Amended 2026-12-11; with the credits on lines of whole names there is no longer a row too wide for a tablet's
  right column. _ADR:_ the new ADR.
- **D5: the facts in a column of their own** (R2, R9): under the poster on tablets, on the right on desktop, over a
  panel beside the title, which repeated the title line, over a second bordered row beside the action bar's, and, on
  desktop, over the facts under the poster with the controls on the right, which stacked two blocks of small text in the
  left column and left the right column's controls apart from the poster they act on. Amended
  2026-12-11. _ADR:_ the new ADR.
- **D6: the director under the title, the writers and stars between rules, and two people rows** (R12 to R17), over an
  at-a-glance row of labelled groups, which shortened names to a letter or two to keep one line, over billing lines
  together under the title line, and over "Directed by" and "Written by" lines with the other crew as text, which gave
  the cast faces and the crew none. The director, the title and the title line read as one header, as Letterboxd's
  "Directed by" after the title does. Amended 2026-12-11. _ADR:_ the new ADR.
- **D7: one rule for which credits show** (R11), in the browser, over a rule in each place, which let a blank name take
  a director's place. The server keeps its payload, and no other reader of it changes. _ADR:_ the new ADR.
- **D8: whole names, the rest counted or left out** (R12, R13), over names shortened one by one, which cut a name to its
  first letter, and over cutting the whole group with one ellipsis. Amended 2026-12-11; it was "names shortened one by
  one". _ADR:_ `none`, tactical.
- **D9: the controls in a panel under the poster on desktop, and behind one button under the overview below `lg`** (R2,
  R22). Over one bordered bar, under the overview when wide and above the tagline when narrow, which framed empty space
  on desktop and tablets and took a fifth of a phone's first screen. Over the panel in the left column above the facts,
  which left the space under the overview empty. Over a button on the band opposite the back link, which covers the
  still and sits at a phone's far reach. Over a button under the phone's poster, which only moved the empty space.
  On 27 films measured at 390 by 844px, the button sat on the first screen for all of them, its foot at most 754px
  down. Amended 2026-12-11. _ADR:_ the new ADR; ADR-048, whose film page keeps its panel in view when signed out, is
  superseded by it in that part, since below `lg` the controls are behind the button.
- **D10: the document follows the screen** (R3), over orders that differ by width. With the controls after the overview
  in all three arrangements, one order reads as each is seen, and the layout places the panel and the facts in their
  columns. Parts move when the layout changes, over being rebuilt, which drops keyboard focus and input not yet saved;
  the controls alone change form, at `lg`, and R3 says what crossing it does to them. Amended 2026-12-11; it was "over
  one fixed order rearranged by styles", when the narrow layout put the controls above the tagline. _ADR:_ `none`,
  tactical.
- **D11: people as text, through one component** (R18), over a link to TMDB on every name, whose leaves-the-site marks
  crowded every credit, and over person pages now, which are planned as their own work. Amended 2026-12-11; it was
  "people link to TMDB". _ADR:_ the new ADR, which records that names stay text until the app has person pages.
- **D12: the still's image by layout and density** (R20), over Home's rule, which sends dense phones the original, and
  over `w1280` everywhere, which is soft on a wide or dense desktop screen. The sizes TMDB offers drive it. _ADR:_ the
  new ADR.
- **D13: the film route outside the page container** (R1), as Home is. _ADR:_ the new ADR.
- **D14: "Review or log", and a label in place of the heading** (R22), over "Review", when the cards and the dialog
  already call the action "Review or log" (ADR-048). In the pop-up's row of four 48px tiles the tile reads "Log", which
  fits, and keeps the name "Review or log". _ADR:_ the new ADR.
- **D15: the overview cut at four lines** (R10), over the whole text, which pushes the rest of the page down by a
  different amount on every film. _ADR:_ the new ADR.
- **D16: the poster's and photos' image sizes, and the poster's fallback** (R21). _ADR:_ `none`; they meet none of the
  ADR strategy's five criteria.
- **D17: the policy's sentence** (R24). _ADR:_ `none`; it corrects a text ADR-052 already publishes.
- **D18: one frame for the page's loading, error and not-found states** (R23), over the three copies `MovieDetail` has,
  so that person pages can use it later. _ADR:_ the new ADR.
- **D19: each film's page starts at its top** (R4), over leaving the position alone, and over resetting it on every
  route, which would cut across the places the collections restore. _ADR:_ `none`, tactical.
- **D20: 48px touch targets on phones and tablets, and at any width where touch is the main input** (§ 7), over the
  recipes' sizes there, where most buttons are 40px, and over 48px for a mouse on desktop too, where the page's buttons
  would outgrow the rest of the app's. _ADR:_ `none`, tactical: it applies the color token strategy's 48px minimum, and
  the touch signal ADR-048 uses for the cards, to this page's controls.
- **D21: the tests** (R25, R26). _ADR:_ `none`, tactical.
- **D22: the back link as one link** (R5), over a button inside a link, which takes two Tab stops. _ADR:_ `none`,
  tactical.
- **D23: the title at 24px on phones and tablets and 36px on desktop** (R8), over the heading recipe's section size
  (18px), which read as a section's title, and over 30px and 48px, at which a long title such as Dr. Strangelove's takes
  five lines on a phone and pushes the bar down. _ADR:_ `none`, tactical.
- **D24: the pop-up as a sheet on phones and a menu on tablets** (R22), over one form at both: a sheet on a tablet
  opens far below the button that opened it, and a menu on a phone is nearly the screen's width, mid-screen and out of
  a thumb's reach. `ArrangeMovieListDialog` already switches from a sheet to a dialog at `md`. _ADR:_ the new ADR.
- **D25: the rating as its stars at every width, unlabelled** (R22), over the rating sheet behind "Rate" on phones and
  the visible "Your rating" and "Not rated", which crowded the controls: stars left empty say the film isn't rated. A ×
  clears a rating where "Clear rating" was a text button; where the × shows, and how touch clears a rating, is D30.
  _ADR:_ the new ADR.
- **D26: the film cards' outlined and filled icons** (R22), over today's icons, whose watchlist icon ("add to playlist")
  reads as an action when it is shown as a mark, and whose icon, in `FilmPanel`, keeps its shape when an unlocked mark
  is on, so its state shows only in the button's colors. _ADR:_ `none`, tactical: icons within the controls ADR-048
  defines.
- **D27: the back link as an arrow below `lg`, and the arrow and the place from `lg`** (R5), over "Back to Results" at
  every width, which covers more of the still. _ADR:_ `none`, tactical.
- **D28: the phone's poster at 124px with 16px beside it, and its people 8px apart** (R2, R14), over 92px and 32px,
  which left 27 to 91px empty under the poster on all 27 films measured (51px at the median; 3px with the larger
  poster), and over people 16px apart, which at 390px fit two people and stretched each card to 136px around its 80px
  photo. _ADR:_ `none`, tactical.
- **D29: crossing a breakpoint closes the pop-up** (R3), over carrying an open pop-up across a change of form, from a
  sheet to a menu or into the panel. Its rating is saved, as any close saves it, and the panel's is saved the same way
  when narrowing past `lg` replaces it with the button. _ADR:_ `none`, tactical.
- **D30: clearing a rating by a × on hover or focus, and by pressing the rating again on touch** (R22), over a × always
  beside the stars, which moved them 22px when a rating added it and in the phone's sheet stood beside the sheet's own
  close button; and over a slide past the first star, which only one user report attributes to Letterboxd's apps and
  which leaves screen-reader users no route. Letterboxd's site shows its × only on hover, beside stars that don't
  move, and none of the sites checked (Letterboxd, IMDb, Goodreads) takes 0 as a score. A second press on touch is
  undiscoverable until tried, and a mistaken one clears a rating that one more press puts back. Zag's rating group,
  behind Chakra's `RatingGroup`, doesn't clear on a second press, so `FilmRating` adds it. A screen reader on touch
  needs two activations for a half-star rating. How VoiceOver and TalkBack press a star is not tested on a device; the
  tests stand in for them with a press that has no position. _ADR:_ the new ADR, with D25.
- **D31: the pop-up's tiles as the study drew them** (R22): one width each, Log drawn as the marks are, and the year
  muted, over tiles as wide as their labels with Log outlined, as `FilmPanel` first drew them. The panel's marks are the
  same tiles, three to its row, over buttons of the recipe's 40px with full-size labels and no room around them.
  _ADR:_ `none`, tactical.
- **D32: notices clear of the open pop-up** (R22), over leaving them over the sheet's tiles and close button and the
  menu's stars, where they sat while shown, and over showing them inside the pop-up, which would change how every notice
  is raised. The sheet holds focus, so the keyboard reaches Undo after closing it, by the route every notice has. Just
  above the menu, a notice would cover the button the menu opens under, so notices clear the two together; when they sit
  high on the screen, a notice above them would also cover the navigation bar, so there notices keep the window's foot,
  below them. Whether notices fit on a side is measured with their own height. In a window too short for them on either
  side, such as a phone turned sideways, they give things up by what each costs a visitor: their usual foot first, since
  the footer scrolls with the page; then their gap from the menu and button, which only crowds them, keeping as much of
  it as the window allows; then the bar, hiding navigation for a moment; then the button, which Escape or a press
  outside the menu stands in for. The menu's controls come last: notices cover them only where the window holds them
  beside the menu nowhere, as with several stacked, or one beside a menu lengthened by a very long title, in the
  shortest windows, and then cover as little of them as they can. The sheet's backdrop already covers the bar, so above
  the sheet the bar costs nothing. Where the sheet leaves notices too little room above it, as when it fills the window
  at heavy zoom, they sit at the window's top, over the sheet's top, where its close sits, which Escape stands in for,
  rather than at its foot, over its stars, which can't be scrolled out from under them. Several stacked can still reach
  the stars, which sit about 21 to 69px above the window's foot, where no place keeps the stack clear of them: two in a
  window under about 217px tall, three under about 328px, until they close; a stack taller than the window keeps its
  newest notice in view at the window's foot. _ADR:_ `none`, tactical.

**ADR this work delivers:** one new ADR, "Lay out the film page around a still, a credit line and people rows", which
records D1 to D7, D9, D11 to D15, D18, D24, D25 and D30 with their alternatives, and supersedes ADR-048 in part: its film
page's panel in view when signed out (D9).

## 9. Success Criteria

### Implemented

1. [~] **Desktop.** In `movie-detail.spec.ts` at 1280px, once the still, the poster and a photo have decoded: the
    still's edges are the page body's, the poster overlaps its foot, the at-a-glance row is one line and names the
    fixture's directors, writers and stars, "Read more" doesn't show, and the page is no wider than its body. The band
    is 300px tall there, 375px at 1600px and 440px at 2560px. (R1, R2, R5, R10, R12, R26) _Replaced by 15 (amendment of
    2026-12-11, three arrangements)._
2. [~] **Phone.** In `movie-detail.spec.ts` at 390px on a 3x screen, once the same images have decoded: the still is
    whole, has the page body's edges and is the `w1280` image by its `currentSrc`; nothing overlaps it; the director
    sits under the genres; the genres run onto a second line and stay inside the title block; the action bar comes
    before the tagline; each control § 7 lists that shows at this width is at least 48px wide and 48px tall; and the
    page is no wider than its body. "Read more" shows, and goes when the same loaded page is widened to 800px, where the
    people rows' arrows are measured the same way. `phone-width.spec.ts` shows the page no wider than its body at 360px.
    At 1280px with touch input, the controls § 7 lists that show there are also at least 48px wide and 48px tall. (R1,
    R2, R6, R8, R10, R13, R20, R22, R26, § 7) _Replaced by 16 (amendment of 2026-12-11, three arrangements)._
3. [~] **Order.** Tests show the document's order at each width as R3 gives it, with one `h1` and one action bar.
    Crossing `lg` in each direction keeps focus on a focused "More on TMDB", and an overview opened in the narrow layout
    is still open on the return to it. (R2, R3, R8) _Replaced by 17 (amendment of 2026-12-11, three arrangements)._
4. **What's missing.** Component tests show the page for a film with no still, a still that fails, no poster, a poster
   that fails, no tagline, no overview, no cast, no crew, and no date, runtime, certificate, genres, languages or
   studios: no empty label, stray bullet, printed 0 or gap where each would be. (R7 to R10, R12 to R14, R21)
5. **Facts once.** A test shows the runtime, the certificate, each language and each studio once in the page, with three
   languages and three studios named and the rest counted. (R8, R9)
6. **Credits.** Tests of the credit function show a blank name left out; a person repeated in a group shown once; a
   blank or repeated director taking neither a place nor a count; each job name in R11 in its group; a person in two
   groups joined and placed by R11's table, even when the payload gives the later group first; three stars with no
   count; and 20 cast. (R11, R12, R15, R16)
7. [~] **People links.** Tests show every person in both rows, the at-a-glance row and the director line linking to
    their TMDB address, and R19's two film links to theirs, each in a new tab with its `rel` and an accessible name that
    says so; and one Tab stop for each person in a row, and for the back link. (R5, R18, R19) _Replaced by 18 (amendment
    of 2026-12-11, three arrangements)._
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
10. [~] **The bar.** Tests show "Review or log" opening the dialog for this film, the region's name with no visible
    heading, the signed-out and locked notes, and focus returning to the button after the only entry is deleted.
    Crossing `lg` in each direction keeps focus on a focused mark, keeps an open note, saves once a keyboard rating that
    was still waiting to save, and leaves an open dialog returning focus to the bar's button. Going Back to a film
    already read, with a dialog open from the bar or from the log's Edit button, doesn't focus that film's button.
    `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass. (R3, R22) _Replaced by 19 (amendment of 2026-12-11,
    three arrangements)._
11. **Image sources.** Tests show the wide layout's sources as R20 gives them, and Home's hero with the sources it has
    today. (R20)
12. [~] **Keyboard and accessibility.** The scans in `movie-detail.spec.ts`, in both color modes, and in
    `phone-width.spec.ts` pass with no new baseline entry. Checked by hand at 1024px and 1280px with the fixture's long
    names: tabbing through the at-a-glance row shows each name's whole focus outline. Checked by hand at 800px, and at
    1280px with touch input, signed in on a rated film with a long overview: "Clear rating" and "Read more" are each at
    least 48px wide and 48px tall. (R12, R19, § 7) _Replaced by 20 (amendment of 2026-12-11, three arrangements)._
13. **The policy and the documents.** The privacy policy names cast and crew photos. The new ADR is among the numbered
    ADRs. `TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md` and `strategy-testing-methodology.md` describe the new browser
    coverage. (R24, R27)

Added by the amendment named "three arrangements", in place of criteria 1, 2, 3, 7, 10 and 12:

15. **Desktop.** In `movie-detail.spec.ts` at 1280px, once the still, the poster and a photo have decoded: the still's
    edges are the page body's, and the poster overlaps its foot; the credit line sits under the title; the band's
    "Written by" and "Starring" lines are each one line of whole names, naming the fixture's writers and stars as many
    as fit; the controls' panel sits under the poster, the overview in the middle column and the facts list in the
    right, its top level with the tagline's; "Read more" doesn't show; and the page is no wider than its body. The band
    is 300px tall there, 375px at 1600px and 440px at 2560px. (R1, R2, R5, R10, R12, R13, R22, R26)
16. **Phone and tablet.** In `movie-detail.spec.ts` at 390px on a 3x screen, once the same images have decoded: the band
    is 180px tall with the page body's edges, and its still is the `w1280` image by its `currentSrc`; the poster, 124px
    wide, overlaps its foot beside the title block; the credit line sits under the title and there is no credits band;
    the title is 24px; the genres run onto a second line and stay inside the title block; the tagline, the overview, the
    controls' button and the facts list follow in that order, and on a screen 844px tall the button's foot is on the
    first screen; the cast row shows three people and part of a fourth; each control § 7 lists that shows at this width
    is at least 48px wide and 48px tall; and the page is no wider than its body. "Read more" shows. Widened to 800px,
    the same loaded page takes the tablet arrangement: a 260px band, the title still 24px, the poster 180px wide with
    the facts list under it, the credits band, and the button under the overview; "Read more" still shows; the writers'
    line leaves out a writer that it names at 1280px, counting them, and names them again when the window is widened
    back; and the people rows' arrows are measured as the controls were. `phone-width.spec.ts` shows the page no wider
    than its body at 360px, and on the full film the cast row showing three whole people and part of a fourth. At 1280px
    with touch input, the controls § 7 lists that show there are also at least 48px wide and 48px tall. (R1, R2, R5, R8,
    R10, R12 to R14, R20, R22, R26, § 7)
17. **Order.** Tests show the document's order in each of the three arrangements as R3 gives it, with one `h1` and the
    controls rendered once. Crossing `md` and `lg` in each direction keeps focus on a focused "More on TMDB", and an
    overview opened on a phone is still open on the return to it. (R2, R3, R8)
18. **People as text.** Tests show no person as a link or a Tab stop, in either row, the credit line or the band, and
    R19's two film links to their TMDB addresses, each in a new tab with its `rel` and an accessible name that says so;
    one Tab stop for the back link, named by its full label at every width while it shows the arrow alone below `lg`;
    and each people row's list taking focus by its heading's name. In `movie-detail.spec.ts` at 1280px, each people
    row's list, focused, scrolls further on a press of the right arrow key. (R5, R14, R18, R19)
19. [~] **The controls.** Tests show:
    - From `lg`, the panel: the region "Your film" with no visible heading, the three marks with their outlined and
      filled icons, the stars, and "Review or log" opening the dialog for this film.
    - Below `lg`, the button: its marks and stars or "Mark, rate or log", its name in words and `aria-expanded`; a sheet
      below `md` and a menu from `md`, each a dialog named "Your film" holding the title and year, the four tiles and
      the stars; focus on the first mark when it opens; a mark keeping it open; Log closing it and opening the dialog;
      and Escape closing it and returning focus to the button.
    - At both, × clearing a rating; the stars dimmed when signed out, and the sign-in note on a press; the locked note;
      and focus returning to the controls' place after the only entry is deleted.
    - With the pop-up open, crossing `md` in each direction and `lg` upward closes it, saves once a keyboard rating that
      was still waiting to save, and moves focus as R3 gives it; crossing `lg` downward from desktop does the same for a
      rating waiting in the panel, a note open in it and focus inside it; and crossing `lg` upward from a tablet moves
      focus on the closed button to the panel's first mark. With the log dialog open from the controls or the log's Edit
      button, from either side of `lg`, crossing it leaves the dialog open, and closing it returns focus as R3 gives it.
      Going Back to a film already read, with a dialog open from the controls or from the log's Edit button, doesn't
      focus that film's controls.
    - `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass, their touch cases opening the pop-up. (R3, R22)
      _Replaced by 22 (amendment of 2026-12-14, clearing a rating)._
20. [~] **Keyboard and accessibility.** The scans pass with no new baseline entry: in `movie-detail.spec.ts`, the desktop
    case's at 1280px in both color modes, and the phone case's at 390px and again at 800px in the color mode the page
    opens in; and `phone-width.spec.ts`'s at 360px, in that mode too. Checked by hand, signed in on a rated film with a
    long overview: at 800px the controls' button, "Read more", and "Clear rating" in the open pop-up; at 1280px with
    touch input the panel's marks, "Review or log", "Clear rating" and "Read more"; each at least 48px wide and 48px
    tall. (R14, R19, R22, § 7) _Replaced by 23 (amendment of 2026-12-14, clearing a rating)._

Added by the amendment named "clearing a rating", in place of criteria 19 and 20:

22. **The controls.** Tests show:
    - From `lg`, the panel: the region "Your film" with no visible heading, the three marks with their outlined and
      filled icons, the stars, and "Review or log" opening the dialog for this film.
    - Below `lg`, the button: its marks and stars or "Mark, rate or log", its name in words and `aria-expanded`; a sheet
      below `md` and a menu from `md`, each a dialog named "Your film" holding the title and its muted year, the four
      tiles one width each with Log drawn as the marks are, and the stars; focus on the first mark when it opens; a mark
      keeping it open; Log closing it and opening the dialog; and Escape closing it and returning focus to the button.
    - Clearing a rating. With a mouse, "Clear rating" is there only while there is a rating; the stars' box doesn't move
      when it appears; it shows on hover, and in each form on Tab before any hover, with a visible focus outline, and
      Enter on it clears; it is 24px inside the panel's box at 1280px, and 48px inside the pop-up's box in the sheet at
      360px and the menu at 800px. With touch input, in the sheet at 390px and in the panel at 1280px, there is no
      "Clear rating", and a second press on the rated half or whole star sends one save, of no rating; the stars show it
      at once, and after a reload no star is checked. A first rating cleared at once is taken back; a replacement rating
      cleared shows "Rating cleared" with Undo, which restores it; with the sheet open the notice stays exposed in its
      live region. A press with no position on the checked star clears a whole-star rating and moves 3½ up to 4, after
      an earlier touch on the stars too. A keyboard rating waiting to save when a press clears is never saved. A press
      on another value still saves it, and the keyboard taking the stars to zero clears.
    - At both, the stars dimmed when signed out, and the sign-in note on a press; the locked note; and focus returning
      to the controls' place after the only entry is deleted.
    - With the pop-up open, crossing `md` in each direction and `lg` upward closes it, saves once a keyboard rating that
      was still waiting to save, and moves focus as R3 gives it; crossing `lg` downward from desktop does the same for a
      rating waiting in the panel, a note open in it and focus inside it; and crossing `lg` upward from a tablet moves
      focus on the closed button to the panel's first mark. With the log dialog open from the controls or the log's Edit
      button, from either side of `lg`, crossing it leaves the dialog open, and closing it returns focus as R3 gives it.
      Going Back to a film already read, with a dialog open from the controls or from the log's Edit button, doesn't
      focus that film's controls.
    - `tracking-journey.spec.ts` and `rating-selection.spec.ts` pass, their touch cases opening the pop-up below `lg`.
      (R3, R22)
23. **Keyboard and accessibility.** The scans pass with no new baseline entry: in `movie-detail.spec.ts`, the desktop
    case's at 1280px in both color modes, and the phone case's at 390px and again at 800px in the color mode the page
    opens in; and `phone-width.spec.ts`'s at 360px, in that mode too. Checked by hand, signed in on a rated film with a
    long overview: at 800px with touch input the controls' button, "Read more", and the open pop-up's tiles; at 1280px
    with touch input the panel's marks, "Review or log" and "Read more"; each at least 48px wide and 48px tall. (R14,
    R19, R22, § 7)

### Proven live

14. [~] **On staging after the merge,** three real films (one recent, one older, and one with no still) are opened at a
    desktop and a phone width. Every image the film has loads from TMDB, with nothing blocked by the Content Security
    Policy, and a person's link, "More on TMDB" and "Full cast and crew" each open the right page. The first two show
    their still. The third has no area for one: the back link is on a row of its own and the poster overlaps nothing.
    The privacy policy there gives the date of the merge. (R5 to R7, R18 to R21, R24) _Replaced by 21 (amendment of
    2026-12-11, three arrangements)._

Added by the same amendment, in place of criterion 14:

21. **On staging after the merge,** three real films (one recent, one older, and one with no still) are opened at a
    desktop, a tablet and a phone width. Every image the film has loads from TMDB, with nothing blocked by the Content
    Security Policy, and "More on TMDB" and "Full cast and crew" each open the right page. The first two show their
    still in the band. The third has no area for one: the back link is on a row of its own and the poster overlaps
    nothing. The privacy policy there gives the date of the merge. (R5, R7, R19 to R21, R24)

## 10. Open Questions

None.

## Amendments

- **2026-12-11, the title's size:** R8 now names the title's size, 24px in the narrow layout and 36px in the wide one
  (D23), where the build had kept the heading recipe's section size, the fault § 1 names. Settled after
  comparing it with 30px and 48px on real films; no success criterion changes. ADR disposition: `none` (D23).
- **2026-12-11, three arrangements, the controls, the credits and the people's names:** settled over the day's studies
  of the credits, the page's shape and crop, and four rounds on the controls, rendered on real films at 390 to 1920px in
  both color modes. The page gains a tablet arrangement (R2, D4) and the band at every width (R5, R6, D1, D2). The facts
  take a column of their own (D5). The controls become a panel under the poster on desktop and a button with a pop-up
  below `lg`, after the overview in one order at every width (R3, R22, D9, D10, D24, D29), with the stars at every width
  (D25), the film cards' icons (D26) and the back link as an arrow below `lg` (D27). The director moves under the title,
  and the writers and stars to a band between rules, all whole names (R12, R13, D6, D8). Names become text (R18, R19,
  D11), and the phone's poster and people rows are resized (R14, D28). The rating sheet leaves the non-goals; the light
  mode's surfaces, face detection and person pages are planned as their own work. Criteria 1, 2, 3, 7, 10, 12 and 14 are
  replaced by 15 to 21. ADR dispositions: the new ADR records D1, D2, D4 to D6, D9, D11, D14, D24 and D25 as amended,
  and supersedes ADR-048 in part (its film page's panel in view when signed out, D9); D8, D10 and D26 to D29 `none`.
- **2026-12-14, clearing a rating:** settled after comparing the built page with the study's renders, and on a
  research pass on how rating sites clear a rating. With a mouse the × shows on hover or focus, just past stars that
  don't move; on touch there is no ×, and a second press on the rating clears it (R22, § 7, D30). The pop-up's tiles
  take one width each, Log is drawn as the marks are, and the year is muted, as the study drew them (R22, D31).
  Criteria 19 and 20 are replaced by 22 and 23. ADR dispositions: the new ADR records D30 with D25; D31 `none`.
- **2026-12-15, the panel's tiles and the notices over the sheet:** settled in verification. The panel's marks become
  tiles as the study drew them, an exception to § 7's recipe sizes (R22, § 7, D31). A hand check found the notices
  covering the open sheet's tiles and close button, with Undo out of the keyboard's reach while it is open; they now
  sit above it (R22, D32). No success criterion changes. ADR dispositions: D31 and D32 `none`.
- **2026-12-15, the notices over the menu:** settled in code review, which found a notice raised from the tablet's
  menu resting over its stars, so the next press rated nothing until the notice went. The notices now clear the open
  pop-up in either form: above the sheet, and on the roomier side of the menu and its button (R22, D32). No success
  criterion changes. ADR disposition: D32 `none`.
- **2026-12-16, notices in short windows:** settled in code review's fix check, which found a notice in an 800×460
  window covering the menu's button or the navigation bar as the page scrolled: the side was chosen without the bar or
  the notice's height. Notices now take a side where they fit clear of the menu, its button and the bar. In a window
  too short for either, where the menu can open above its button, they stay whole and clear of the two, lower than
  their usual foot or over the bar, and failing that cover the button, never the menu (R22, D32). No success criterion
  changes. ADR disposition: D32 `none`.
- **2026-12-16, what notices give up in short windows:** settled in code review's second fix check, which found a
  notice over the menu where the window's other edge held it clear, and over the bar or the button where a place a
  little closer to the menu covered nothing: the notices kept their gap before all but the menu. They now give up
  their usual foot, their gap, the bar and the button in that order, and cover the menu only where no place beside it
  holds them, as little as they can (R22, D32). No success criterion changes. ADR disposition: D32 `none`.
- **2026-12-17, notices over a sheet that fills the window:** settled in code review's third fix check, which found a
  notice over the stars of a sheet filling a short window, as at heavy zoom: the order set for the menu kept notices off
  the bar beside the sheet, whose backdrop already covers it, and so sent them to the sheet's foot. Above the sheet the
  bar no longer counts; where the sheet leaves too little room above it, notices sit at the window's top, over the
  sheet's top, where its close sits, rather than at its foot, where its stars sit. R22 and D32 also state that notices
  keep as much of their gap as the window allows (R22, D32). No success criterion changes. ADR disposition: D32 `none`.
- **2026-12-17, stacked notices over the sheet:** settled in code review's fourth fix check, which found three notices
  pressed in quick succession covering the stars of a sheet that fills a 390×205 window. No place keeps a stack that
  tall clear of them, so R22 and D32 state the limit, as D32 does for the menu: two stacked notices reach the stars in a
  window under about 217px tall, three under about 328px, until they close (R22, D32). No success criterion changes. ADR
  disposition: D32 `none`.
