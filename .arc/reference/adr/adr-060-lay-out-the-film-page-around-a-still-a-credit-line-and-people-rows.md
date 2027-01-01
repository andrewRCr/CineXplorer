# ADR-060: Lay Out the Film Page Around a Still, a Credit Line and People Rows

## Status

Accepted (2026-12-15); Supersedes ADR-048 in part (the film page's panel in view when signed out); Superseded in part by
ADR-064 (the band's default crop); Superseded in part by ADR-069 (people shown as text, and the people lists taking
focus); Superseded in part by ADR-071 (the pop-up's 48px stars and the 48px "Clear rating" below `lg` where the
pop-up's edge is nearer); Superseded in part by ADR-081 (the shared frame while a page loads, and which still Home's hero
takes on a phone).

## Context

The film page (`/movie/:id`) helps visitors decide whether to watch a film, see who made it, and mark or log a
viewing. The detail payload already carries the still, tagline and credits with profile photos. The page needs
room for that material and the visitor's controls, from a phone to a wide desktop.

[ADR-048](adr-048-expose-film-tracking-through-shared-controls.md) keeps the film page's panel in view when a
visitor is signed out. Below `lg`, the controls are behind a button, so the panel is out of view. Signed-out
visitors still see "Mark, rate or log", and pressing a control in the pop-up explains what signing in enables.

## Decision

**Open on a short still band at every width.** `FilmDetailStill` fades into the page background in both color
modes, with the poster overlapping its foot and the back link on a solid backing at the top left. Home's
`FilmHero` serves its own pitch with panels over a much taller image that would push the film's details down.
A short band gives the film page its own backdrop while leaving the text on the page background. Below `lg`
the back link shows just the arrow to cover less of the still. From `lg` it also shows the destination. Its
accessible name is the full label at every width.

**Crop the still on phones and tablets too.** The band is 180px on phones and 260px on tablets. On desktop
it is 300px up to 1280px, then grows with the window to 440px. The poster overlaps the band by 48px on phones,
108px on tablets and 132px on desktop. A whole 16:9 still pushed the title and controls down and put the back
link in a separate row. The shorter bands retain about 82% of a 16:9 still's height at
390px and 45–60% on tablets. The band reserves space on a dark background while the still loads. If the still
is missing or fails, the page starts with the back link on its own row above the poster.

**Use the default crop.** `HeroArtwork` positions the image 50% across and 28% down without mirroring. Server-side
face detection would take about a day, add an image library and require storage for focus points even on films
nobody has saved. In a check of 24 TMDB stills (16 older, 8 current) at the 1280px crop, about 20 kept their
subject well, two cut a face at the edge and none lost its subject. The existing focus input can take a point
later.

**Use three arrangements split at `md` and `lg`.** A single split at `lg` left tablets with the phone's stacked
layout. The shorter lines of whole names fit a tablet's right column, and a height-based split would add a
layout to test and make the controls jump on resize. `FilmDetail` chooses the arrangement by width alone.

| Width | Arrangement below the still |
| --- | --- |
| Phone, below `md` | The poster sits beside the title block. The tagline, overview, controls button and facts span both columns below. |
| Tablet, `md` to below `lg` | The poster and facts sit on the left. The title block, credits band, tagline, overview and controls button sit on the right. |
| Desktop, from `lg` | The poster and panel sit on the left. The title block and credits band span the middle and right columns. Below them the tagline and overview sit in the middle and the facts on the right. |

The document order stays the same: title block and any credits band, tagline and overview, controls, then
facts, followed by cast, crew and the visitor's log. The grid places the same elements across columns, so the
overview can stay open and focus can stay on an element as it moves. The controls change form at `lg`, and
their pop-up changes form at `md`.

**Give the facts their own space.** Released, languages and studios belong in the facts list with "More on
TMDB". A panel beside the title repeated the title line's facts, and a second bordered row crowded the controls.
Putting the facts under the poster on tablets uses the left column. On desktop the facts sit level with the
tagline, leaving the controls next to the poster of the film they act on. Swapping their positions would crowd
the left column with small text and separate the controls from the poster.

**Credit the director under the title and give cast and crew their own rows.** `FilmCreditLine` reads as part of
the title block. From `md`, `FilmCreditsBand` puts "Written by" and "Starring" on separate lines between two
rules below the title line. Combining the groups in one row shortened names to fit, and crew as text alone
would give faces only to the cast.

- The credit line names up to two directors. When the same one or two people wrote and directed the film, it
  reads "Written and directed by" and the band omits "Written by". The credits determine that label before
  measuring any names.
- The band names up to two writers and three stars. From `md`, the label, separators and any count are measured
  with the names. Directors and writers who cannot fit join the count. Stars who cannot fit are omitted. A line
  keeps its first name and wraps if that name, label and any count cannot fit together. The phone's credit line
  wraps between names.
- Each `PeopleRow` shows whole names with round photos or initials and scrolls sideways. Cast follows billing
  order and stops at 20. Crew groups the five credited roles and lists each person once, with all their roles.
  The list itself takes keyboard focus and scrolls with the arrow keys. From `md` the rows show whole people
  with paging arrows where more are available. On phones a partial next person signals that the row swipes.

**Choose credits once in the browser.** `filmCredits` trims names and drops blanks, groups crew by TMDB's job
names into director, writer, cinematography, editing and music, and keeps the first credit for each TMDB ID
within cast or a crew group before applying limits. Separate rules let a blank name take a director's place.
The shared rule keeps the title credits and rows in agreement while the server serves the same payload to
its other readers.

**Keep the controls under the poster on desktop and behind one button below `lg`.** `FilmPanel` puts the
panel beneath the poster on desktop and centers the button under the overview on phones and tablets. A bordered
bar framed empty space on wider screens and took a fifth of the phone's first screen. A button on the band
would cover the still and sit at a thumb's far reach. On all 27 films measured at 390 × 844px, the button was
on the first screen, with its bottom at most 754px down. The button shows the visitor's active marks and rating,
or "Mark, rate or log" when there is nothing to summarize.

**Open a sheet on phones and a menu on tablets.** `FilmControlsPopup` puts the phone sheet at the foot of the
screen within thumb reach. The tablet menu stays by its button, where a bottom sheet would open far from its
trigger. Each opens as a dialog named "Your film", with focus on Watched. Crossing `md` or `lg` closes the
pop-up and saves any pending rating, avoiding carrying a pop-up across a change of form. Focus within the
controls moves to the button below `lg` or the panel's first mark on desktop.

**Use "Review or log" and name the panel without a visible heading.** The panel's action agrees with the cards
and log dialog, where "Review" alone would name only part of the action. The panel uses the accessible name
"Your film". In the pop-up, "Log" fits alongside the three marks and retains the accessible name "Review or log".

**Show the rating as stars at every width.** `FilmRating` uses 32px stars in the panel and 48px stars in the pop-up.
A separate "Rate" sheet and visible rating labels crowded the controls. Empty stars show an unrated film. The stars
keep the accessible name "Your rating".

**Clear a rating by a × on hover or focus, and by pressing the rating again on touch.** Where the main pointer
hovers, a × named "Clear rating" sits just past the stars, outside their box, and shows while the rating is hovered
or holds keyboard focus: 24px from `lg` and 48px below it. A × always beside the stars moved them when a rating added
it, and in the phone's sheet sat alongside the sheet's own close. On touch there is no ×: a press on the value
already chosen clears it, and a press without a position, as a screen reader's activation may be, takes the whole
star, so a half-star rating clears in two activations. A slide past the first star would leave screen-reader users no
route. The rating group doesn't clear on a second press, so `FilmRating` resolves it, and stops a touch moving over
the stars from leaving a stale hover fill. The keyboard still clears a rating by taking the stars to zero.

**Show people as text through `PersonName`.** TMDB links on every name crowded the credits with external-link
marks. A single component serves the credit line, credits band and people rows so the app can link them all when
it has person pages of its own.

**Choose the still source by layout and density.** Phones always get TMDB's `w1280`, which covers a 390px screen
at 3×. From `md`, use `original` at 80rem or wider or at 2× density or higher, and `w1280` otherwise. Home's rule
would send dense phones the original, which measured 977 KB at the median versus 169 KB for `w1280`. Using only
`w1280` softens the image on a wide or dense desktop screen. Home's hero keeps its own source rule.

**Render the film route outside the padded page container.** Like Home, the route can use the body's full width
beside the scrollbar gutter. Keeping the route inside the shell's container would cap the band at the content
width. The page's inner containers still align its content with the top bar.

**Cut the overview at four lines.** A full overview would push the controls and people down by a different
amount on every film. "Read more" appears when the text overflows and becomes "Show less" after expansion.

**Share one frame for loading, error and not-found states.** `DetailPageState` puts each state's content and
back link in the page container. One frame replaces three copies and gives future person pages a frame to reuse.

## Consequences

### Positive

- The poster and still identify the film at every width while the text stays on the page background.
- Visitors can read the title credits quickly and find more people in the cast and crew rows.
- The compact button leaves room for the overview on phones and tablets, while the desktop panel exposes the
  controls at a glance.
- One credit selection rule and one name component keep the places that name people in agreement.

### Negative

- The default crop can cut a face at the band's edge. A failed still also moves the page up.
- Phone and tablet visitors open the pop-up before they can use the controls.
- Three arrangements and the transitions between the controls' forms need coverage.
- The page loads a still and up to 20 cast photos plus the photos for the crew it shows.
