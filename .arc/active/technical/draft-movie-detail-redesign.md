# Draft: Movie Detail Redesign

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-08

**Purpose:** Give the film page a designed layout at desktop and phone widths: the film's still, who made it and who
is in it at a glance, one place to mark it, and cast and crew who link to their TMDB pages. It is the roadmap's movie
detail redesign, with the cast and crew links that stand in for person pages at launch.

---

## Problem / Motivation

The film page (`MovieDetail`, `frontend/src/pages/movie/MovieDetail.tsx`) predates the palette, the navigation shell
and Home. It shows a 180px poster beside a section-sized title, then the tracking panel, an overview, and cast, crew
and production companies as centered boxes of text. It shows no still, though `MovieDetailSchema` already carries
`backdrop_path`, and no tagline, though the schema carries `tagline`. Its cast boxes list five names with no faces,
though each `CastMemberSchema` and `CrewMemberSchema` entry carries a `profile_path`. The director appears twice,
once beside the title and once in the crew boxes. No name on the page is a link, so a visitor who wants to know more
about a person has nowhere to go. Headings sit at the left edge while chips and boxes are centered, and the header is
one fixed row of poster and text at every width.

The film page is where a visitor decides whether to watch a film and where they mark one they have seen. Every film
card in the catalog, on Home and on the personal pages opens it (`MovieCard`, and on Home `LargeFilmCard` and
`ReleaseCalendar`), and so does Home's list of recent viewings (`RecentlyWatched`). It should read as part of the same
product as Home and the catalog.

**It worked when** a visitor who opens any film from the catalog sees the film's still, its title and facts, and one
bar to mark it from, and the page never scrolls sideways at 390px or at 1280px; when at 1280px a row under the title
line names who directed and wrote it and who stars in it, and at 390px the director sits under the title and the cast
and crew rows open with the stars and with the directors and writers; when every cast and crew name opens that
person's TMDB page; when the runtime, the certificate, the languages and the studios each appear once; and when a film
with no still, no poster, no tagline or no cast photos still reads as a finished page.

## Alternatives

Compared in the Film Page Study design reference (2026-12-08), a working mock at desktop and phone width, after a
survey of other sites' film pages. The survey read page text only and settled little about layout: most sites credit
the director beside the title as text, several repeat the title line's facts in a later section, and few show
cinematography, editing and music on the film page at all.

**The still.**

- **Home's hero, whole** (`FilmHero`): it is built for Home's pitch. In its wide form it is 73svh tall and places a
  credit panel and a pitch panel over the image, which pushes the film page's own content below the first screen. (On
  portrait screens below 1024px it already shows the whole still above its text, as this page does on phones.)
- **A band under the bar (chosen):** `HeroArtwork` alone, in a short band, with the poster overlapping its foot. The
  page's text sits on the page's own background, not on the image.
- **No still:** today's page. Rejected; the still is most of what makes the page the film's own.

**Where the still is cropped.**

- **A focus point for every film, found by face detection on the server:** about a day, an image library as a new
  backend dependency, and a place to keep the point for films nobody has saved (`get_movie_by_id` refreshes a stored
  `Movie` row but never creates one; `get_or_fetch_card` creates it when a visitor saves the film).
- **`HeroArtwork`'s default (chosen):** the image is placed 28% from its top, the same default Home uses for films
  without a chosen point, and phones show the whole frame. Detection can be added later behind the same input.

  Checked on 2026-12-08 against the stills TMDB gives for 24 films, 16 older and 8 current, each cropped as the band
  crops it at a 1280px window: about 20 kept their subject well, two cut a face at the band's edge (_Psycho_ and
  _The Good, the Bad and the Ugly_), and none lost its subject. That is good enough without detection.

**The film's facts.**

- **A details panel beside the title block:** it competed with the title block and repeated the title line's year,
  runtime and certificate.
- **A row of facts under the title:** cleaner, but two bordered rows then sat together (the facts and the action
  bar).
- **A list under the poster (chosen):** it uses space the poster's column otherwise leaves empty, and holds only what
  the title line doesn't say.

**Who made it.**

- **"Directed by" and "Written by" lines, with other crew as a text list:** common on other sites, but the page then
  showed cast with faces and crew without.
- **One at-a-glance row and two people rows (chosen):** a one-line row of directors, writers and top-billed stars
  under the title line, then a cast row and a crew row in the same form lower down. The first answers "who made this"
  at a glance; the rows below hold the fuller lists, and repeat those people on purpose.

**The action bar's place.**

- **Above the tagline:** the controls show without scrolling on any screen, but on desktop two bordered bars then sit
  together and the overview is pushed down.
- **Under the overview on desktop, above the tagline on phones (chosen):** on desktop the page reads from what the
  film is to what the visitor does with it. On a small laptop the bar starts near the bottom of the first screen,
  which is accepted.
- **A different place on short screens:** rejected. Moving the bar by screen height means a second desktop
  arrangement to build and test, and the bar would jump when a window is resized.

## Decisions

### Resolved

Settled 2026-12-08 to 2026-12-10. Each group ends with its ADR disposition.

#### The page's shape

1. **Two arrangements, split by width.** From `lg` up the page is two columns: the poster's column and the content
   beside it. Below `lg` it is one column, on phones and on tablets held upright, where the content column would be
   too narrow for the at-a-glance row. Nothing depends on the screen's height.
2. **A band holds the film's still.** From `lg` up, `HeroArtwork` fills a band across the full window under the top bar
   (the frame and the image sizes are below, under "The frame and the images"). The poster overlaps the band's foot,
   and the band fades into the page's background.
    - The band is 300px tall up to a 1280px window, then grows with the window's width to at most 440px, so a wider
      window shows about the same share of the still.
    - The still is placed by `HeroArtwork`'s default, 28% from the top. The page passes no focus point.
    - Nothing is written over the band except the back link, which sits on a solid backing at its top left.
    - Below `lg` there is no band: the still is shown whole, at 16:9 (`HeroArtwork`'s `contained`), with nothing over
      it. Under it come the back link, on a row of its own, and then the poster beside the title.
    - A film with no `backdrop_path`, or whose still fails to load, has neither: the back link takes a row of its own
      and the poster doesn't overlap anything.
3. **The poster's column.** The poster is 220px wide from `lg` up. Under it sits a list of the facts the title line
   doesn't give: the full release date, the languages and the studios (today's production companies), then "More on
   TMDB". A fact the film lacks is left out, and the languages and the studios each name at most three, then count
   the rest ("+2"). Below `lg` the poster is 92px wide beside the title, and the same list follows the overview.
4. **The title block.** The title is the page's one top-level heading. Under it, one line gives the year, the
   runtime, the certificate (`CertificationBadge`), the genres as a comma-separated list and TMDB's score
   (`MovieUserScore`), with a bullet between them. The line wraps between two facts or between two genres, never
   inside a single genre or any other fact. Below `lg` the genres take a line of their own under the other facts, and a
   long list wraps the same way. Genres are text, as they are today, not links.
5. **The at-a-glance row.** From `lg` up, a row under the title line names the directors, the writers and the stars,
   as "Which credits show" defines them (People, 1).
    - The row never wraps. It shows at most two directors and two writers, and counts the rest of each ("+2"). It shows
      the stars, at most three, with no count: the cast row below carries on from them. A group too long for its share
      of the row is cut with an ellipsis. A label is singular for one person.
    - A group with nobody in it is left out, and so is the row when all three are empty.
    - Below `lg` there is no such row: "Directed by" and up to two directors, with the rest counted the same way, sit
      under the genres, and the cast and crew rows carry the others.
6. **The tagline and overview.** The tagline shows when the film has one. The overview is cut at four lines with
   "Read more" and "Show less", so a long overview doesn't push the rest of the page down by a different amount on
   every film.
7. **The action bar.** `FilmPanel`'s controls sit in one bordered bar: under the overview from `lg` up, and above the
   tagline below `lg`, where the three marks take one row and the rating and the review button the next.
    - Its last button reads "Review or log", as the cards' action (`MovieCardActions`) and the dialog's title
      (`EntryDialogHost`) already do.
    - The bar has no visible heading. It stays a region named "Your film", which `rating-selection.spec.ts` and
      `tracking-journey.spec.ts` find it by.
    - What the bar does signed out is unchanged (ADR-048). Which controls the bar holds is not this work's to decide:
      it shows the shared tracking controls as they stand when it is built.
8. **The rest of the page, in order:** the cast row, the crew row, the visitor's log (`FilmLog`, unchanged), and
   nothing after it. Similar films, if they are built later, become the last section.

_ADR disposition, 1 to 8: a new ADR, "Lay out the film page around a still, an at-a-glance row and people rows",
which also records the alternatives above._

#### The frame and the images

1. **The page's frame.** The film page renders outside the page container, as Home does (`AppLayout` leaves the
   container out only for Home today). The band, and below `lg` the whole still, span the window at every width.
   Everything else sits within the container's width and padding (`pageContainerProps`), so the back link on the
   band, the poster and the text line up with the top bar. The loading, error and not-found frame uses the same width.
2. **The still's image.** From `lg` up the band takes TMDB's original image where the window is at least 1280px
   (80rem) wide or the screen is 2x or denser, and its 1280px-wide image otherwise. Below `lg` the whole still always
   takes the 1280px image, which covers a 390px screen at 3x.
    - On the 24 films checked above, the 1280px image is 169 KB at the median and the original 977 KB (2.4 MB at
      most); TMDB offers no size between them.
    - `HeroArtwork` gains an input for this. Today, when it crops the still, it takes the original from 80rem wide or
      from 987px tall, which suits Home's tall hero but not a short band. Cropped or whole, it also takes the original
      on any 2x screen through its `srcSet`, phones included.
3. **The poster** takes TMDB's 342px-wide image (`w342`, as `FilmPoster` does) and, from `lg` up on 2x screens, its
   500px one. With no `poster_path`, or when it fails to load, the poster keeps its 2:3 box and shows
   `PosterPlaceholder`, at both widths, as `FilmPoster` does for a film without one.
4. **Headshots** take TMDB's 185px-wide profile image (`w185`). Without one, or when it fails, the person shows
   initials (People, 5).

_ADR disposition: 1 and 2 are covered by the new ADR above, which records the still's image rule because the sizes
TMDB offers drive it; 3 and 4 `none`, as each meets none of the ADR strategy's five criteria._

#### People

1. **Which credits show.** One rule turns the payload's cast and crew into the people the page names, and the
   at-a-glance row, the phone's director line and both people rows all read its result.
    - Names are trimmed, and a credit whose name is then blank is left out. Within a group each person appears once,
      matched by TMDB ID, at their first credit. This comes before any limit or count. `extract_directors` already
      treats directors this way for Home's hero and the search suggestions; `create_movie_detail_from_tmdb`, which
      builds this page's payload, keeps TMDB's order and copies names and IDs unchanged.
    - The cast keeps the payload's order, which is TMDB's billing order. The stars are its first three people.
    - The crew groups, from TMDB's job names, in the order they show:

      | Group | TMDB's job names |
      | --- | --- |
      | Director | Director |
      | Writer | Writer, Screenplay |
      | Cinematography | Director of Photography |
      | Editing | Editor |
      | Music | Original Music Composer, Composer |

2. **Two rows in one form.** Cast and crew are each a row that scrolls sideways: a round photo, the person's name,
   and under it the character or the jobs. From `md` up a round arrow shows on each edge that has more people, as
   Next Up's row does; below `md` the row swipes. A row with nobody in it is left out.
    - The rows are one new component. It pages with `usePosterScroll`, which already reports which edges have more,
      and takes its arrows from the helper Next Up's row uses (`rowArrowProps`, private to `OrderedMovieRow` today),
      moved to where both can import it.
    - It reuses neither `PosterScroller`, which draws film cards, nor `OrderedMovieRow`, which carries ordering and
      dragging.
3. **The cast row** shows the first 20 people of the cast. Its heading carries "Full cast and crew", which opens the
   film's credits on TMDB.
4. **The crew row** shows one entry for each person in the crew groups, placed by the first group they are in, with
   the names of all their groups joined ("Director, Writer"). The directors and writers appear here as well as in the
   at-a-glance row.
5. **A person without a photo,** or whose photo fails to load, shows their initials on a neutral field of the same
   shape.
6. **Every person links to TMDB.** A name or photo, in either row or in the at-a-glance row, opens that person's TMDB
   page in a new tab. "More on TMDB" and "Full cast and crew" open the film's TMDB pages the same way. Each such link
   shows a small leaves-the-site mark, and its accessible name says it opens TMDB in a new tab.
7. **Three things are built so person pages can replace the links later,** at no extra cost now:
    - one component draws every link to a person: the address built from their TMDB ID, the new tab, the
      leaves-the-site mark and the accessible name. Every name and photo, in the rows, the at-a-glance row and the
      phone's director line, uses it, so pointing people at a page of the app's own changes one place;
    - the person card (photo, name, role) is a component of its own, which a list of people elsewhere can reuse;
    - the page's loading, error and not-found frame is one component, where `MovieDetail` repeats it three times
      today.

_ADR disposition, 1 to 7: covered by the new ADR above, which records that people link to TMDB until the app has
person pages._

#### States, texts and tests

1. **Loading, error and not found** keep today's behavior inside the shared frame: the back link shows in all three,
   and the headings stay "Movie Not Found" and "Error Loading Movie".
2. **The privacy policy** names posters and backdrops as the images a browser loads from TMDB (`PrivacyPolicy`). Its
   sentence gains cast and crew photos, with the policy's date, in the same pull request.
3. **Images** all come from `image.tmdb.org`, which the Content Security Policy already allows (`img-src` in
   `infrastructure/Caddyfile.prod`; ADR-058): no policy change.
4. **Tests.** The page's tests are rewritten around the new structure, and cover the band, a film without a still, a
   still that fails to load, a film without a poster, and credits with a blank name and a repeated person.
    - Two suites outside the page name the panel's heading or button and change with it: `FilmPanel.test.tsx` (the
      visible heading and the "Review" button) and `FilmPageWriteRefresh.test.tsx` (the "Review" button). The panel
      keeps its region name, "Your film", as a label.
    - The browser fixture's film (`movieDetail` in `frontend/e2e/catalogue.ts`) gains a poster, a still, cast, crew and
      a genre list too long for one line on a phone. Local browser runs refuse every request to another site
      (`fixtures.ts`), so they serve stand-in images for the still, the poster and the headshots, as `servePosters`
      does for the suggestion rows.
    - A desktop case at 1280px and a phone case at 390px check the loaded page. Both first wait for the still, the
      poster and a headshot to decode (as `expectLongCreditInside` does for a suggestion's poster), since each keeps its
      box while it loads, and the poster and the headshot keep theirs when they fail. Then the still spans the window
      and the page doesn't scroll sideways.
    - On desktop the poster overlaps the band's foot. On the phone nothing overlaps the still, and the genres run onto
      a second line and stay inside the title block. The phone case runs on a 3x screen and checks that the still's
      `currentSrc` is the 1280px image; on a 1x screen today's `srcSet` would pass too.
    - The detail spec's accessibility scan covers both people rows, and the phone-width spec gains the film page at its
      own 360px.
5. **The server is unchanged.** The film page's read (`get_movie_detail`, through `get_movie_by_id`) already returns
   every film and credit field the page uses; the visitor's marks and log come as they do today.

_ADR disposition, 1 to 5: `none`; each meets none of the ADR strategy's five criteria. 2 corrects a text ADR-052
already publishes._

#### One work unit

The page is one concern: its parts share one payload, one layout and one review. Face detection was the only piece
that could have landed apart, and it is not built. The forecast below is well under the size at which a split is
weighed.

_ADR disposition: `none`; it records no design and meets none of the ADR strategy's five criteria._

### Open

Nothing that blocks the PRD.

### Next

The PRD.

## Size

About 3,100 changed lines and 2.5 to 3.5 days; from the parts, not measured.

| Part | Changed lines |
| --- | --- |
| The page: frame, band, images, poster column, title block, at-a-glance row, overview, states | 950 |
| The people rows, the person card and the person link | 600 |
| The page's and components' tests | 1,000 |
| Browser specs, their fixture and stand-in images | 350 |
| The policy, the ADR and other documents | 200 |

## Unknowns and Assumptions

- **The band was checked on 24 stills, not in the page.** A 300px band at 1280px shows about 42% of a 16:9 still's
  height. The check above cropped stills to that shape; it didn't show the fade, the poster over the band's foot or
  a window wider than 1920px, where the band stops growing and shows less.
- **Billing order and job names** were read from four films' credits: the first three cast members were the films'
  stars, and the jobs were named Director, Writer or Screenplay, Director of Photography, Editor and Original Music
  Composer. Today's page filters for "Composer", which none of the four used; the Music group takes both names.
- **TMDB's page addresses** are assumed to be `themoviedb.org/movie/{id}`, `/movie/{id}/cast` and `/person/{id}`.
  The build checks each resolves.
- **The one-line row cuts its overflow,** so its links' focus outlines must stay visible inside it. The build checks
  this by keyboard.
- **The study wasn't checked for accessibility,** and its spacing and type sizes are a first pass. Names, target
  sizes and contrast are the build's to settle against the app's existing checks.
- **The shared tracking controls may change** before or after this page is built. The bar takes them as they are;
  whichever change lands second adapts to the first.
- **A cut-off name** in the at-a-glance row is readable in full in the row below it. Accepted.

## Scope Boundary (Won't Do)

- Person pages, a single-person endpoint or a person route. Names link to TMDB.
- Similar films.
- A focus point per film, by face detection or by hand.
- The full cast and crew in the page.
- Trailers, photos, where to watch, reviews by other people, statistics.
- Which controls the action bar holds, and any control for Next Up or Favorites on the film page.
- Changes to the log dialog, the rating sheet or the visitor's log.
- Server changes, including caching the detail read.
- Genres as links into the catalog.
- A layout that changes with the screen's height.
- Loading skeletons, page titles and sharing tags, which belong to the responsive and global finish.
- The phone's navigation, which is unchanged above the page.
