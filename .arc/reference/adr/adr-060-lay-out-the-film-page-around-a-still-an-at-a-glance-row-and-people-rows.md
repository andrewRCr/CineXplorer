# ADR-060: Lay Out the Film Page Around a Still, an At-a-Glance Row and People Rows

## Status

Proposed

## Context

The film page (`/movie/:id`) is where a visitor decides whether to watch a film and marks one they have seen. It
predates the palette, the navigation shell and Home: a 180px poster beside a section-sized title in one fixed row at
every width, no still and no tagline though the payload carries both, five cast names without faces, the director
shown twice, no name that leads anywhere, and genres, people and studios as boxes under headings. The payload
(`MovieDetailSchema`) already carries everything a fuller page needs, including a profile photo for each credit. The
layout was compared on a working mock at desktop and phone widths (2026-12-08).

**The still.** Home's hero (`FilmHero`) is built for Home's pitch: in its wide form it is 73svh tall, at least 480px,
and lays a credit panel and a pitch panel over the image, which pushes the page's own content below the first screen.
Showing no still, as before, leaves the page without what most makes it the film's own. A short band of the still
with the poster over its foot keeps the page's text on the page's background. On phones a cropped strip loses more of
the frame the narrower the screen; the whole 16:9 still does not.

**The crop.** `HeroArtwork` places a still 50% across and 28% down unless given a focus point. Finding a point per
film by face detection on the server would take about a day, a new image library, and somewhere to keep a point for
films nobody has saved. Checked against the stills TMDB gives for 24 films, 16 older and 8 current, cropped as a band
at a 1280px window crops them, about 20 kept their subject well, two cut a face at the band's edge, and none lost its
subject.

**The arrangement.** A split at `md` leaves the right column too narrow for a row of names; arrangements chosen by
screen height add a layout to test and make the controls jump when a window is resized.

**The facts.** A details panel beside the title competed with it and repeated the title line's year, runtime and
certificate. A row of facts under the title set two bordered rows together, the facts and the action bar. The poster's
column leaves room under the poster.

**Who made it.** Most film sites credit the director beside the title as text. "Directed by" and "Written by" lines
with the other crew as text would show the cast with faces and the crew without. Each place that named people chose
them by its own rule, so a blank name could take a director's place. The server already chooses directors one way
for Home's hero and the search suggestions (`extract_directors`).

**The action bar's place.** Above the tagline everywhere, the controls show without scrolling on any screen, but on
desktop they come before what the film is, and push the overview down. A different place on short screens means a
second desktop arrangement and a bar that jumps on resize.

**People's pages.** The app has no page for a person. A name that leads nowhere is a dead end; building person pages
now is a project of its own. TMDB has a page for every person the payload names.

**The still's image.** Home's hero asks for the original still on dense screens, which on a phone fetches a file far
larger than the screen. `w1280` everywhere is soft on a wide or dense desktop screen. TMDB offers `w300`, `w780`,
`w1280` and the original.

**Smaller choices weighed with these.** The page sat inside the app's page container, which caps its width, as Home
does not. The action bar's last button read "Review", while the film cards and the log dialog already call the action
"Review or log" ([ADR-048](adr-048-expose-film-tracking-through-shared-controls.md)). A whole overview pushes the rest
of the page down by a different amount on every film. The page's loading, error and not-found states were three
copies of one frame.

## Decision

**A band, and the still whole on phones.** From `lg` (1024px) up, the page opens on a band of the still across the
window: 300px tall up to a 1280px window, then growing with the window to at most 440px. Its foot fades into the
page's background in either color mode, and the 220px poster overlaps it by 132px. The back link sits at the band's
top left on a solid backing; nothing else is drawn over the band. Below `lg` the still is shown whole, 16:9 and as
wide as the page, with no fade and nothing over it, and the back link takes a row under it. While the still loads its
area keeps its size; a film with no still, or whose still fails, has no area for one, and the page moving up when a
still fails is accepted.

**The default crop.** The page passes no focus point and no mirroring. Detection can come later through
`HeroArtwork`'s existing focus input.

**One split, at `lg`.** The page has two arrangements and the document follows the screen in each. Wide: the poster
with the facts list under it on the left; on the right the title block, the at-a-glance row, the tagline and overview,
then the action bar. Narrow: the poster beside the title block and a "Directed by" line, then the action bar, the
tagline and overview, and the facts. Below both come the cast row, the crew row and the visitor's log. Parts move
between the arrangements without being rebuilt.

**Facts under the poster.** Released (the full date), languages and studios, each under its label, with three named
and the rest counted, then "More on TMDB". Each fact about the film appears once on the page.

**An at-a-glance row and two people rows.** Under the title line from `lg` up, one line names up to two directors and
two writers, with the rest counted, and the first three stars. The groups share the row's width in equal steps, so only
a group too long for its share is shortened, each name by its own ellipsis, and every name stays partly in view. Lower
down, a cast row and a crew row show each person with a round photo, or their initials, and their name in full, and
scroll sideways: from `md` up whole people fill the row, with round arrows on the edges that have more; below it the
row swipes, with part of the next person in view. The crew row names the directors, the writers and those credited
with cinematography, editing and music. People repeat on purpose: in brief under the title, in full in the rows.

**One rule for which credits show,** in the browser: names are trimmed and blank ones dropped, the crew is sorted into
those five groups by TMDB's job names, each person appears once per group at their first credit, and limits and
counts apply after that. The server's payload and its other readers don't change.

**The bar under the overview when wide, above the tagline when narrow.** On desktop the page reads from what the film
is to what the visitor does with it; on a small laptop the bar starts near the foot of the first screen, which is
accepted. On a phone the controls come near the top.

**People link to TMDB through one component.** Every person shown opens their page on TMDB in a new tab, and the link
says so. One component (`PersonLink`) builds a person's address, so person pages of the app's own can replace the
links by changing it. The links stand until then.

**The still's image by layout and density.** Wide, `w1280`, and the original from an 80rem window or a 2x screen;
narrow, `w1280` at any density. Home's hero keeps its own rule.

**The film route outside the page container,** as Home is, so the band runs across the window; the page's content
keeps the container's width and edges.

**"Review or log", and a label in place of the heading.** The bar's last button reads as the cards' and the dialog's
action does, and the bar is a region named "Your film" with no visible heading.

**The overview cut at four lines,** with "Read more" only when there is more to read.

**One frame for the loading, error and not-found states,** shared so that person pages can use it later.

## Consequences

### Positive

- The page opens on the film's own still at every width, and its text stays on the page's background in either color
  mode.
- A visitor learns who directed, wrote and stars in the film without scrolling, and can open any person shown.
- Each fact appears once, and every film's page gives the overview the same room.
- One function decides who is named, so the row under the title, the director line and the people rows agree.
- Moving to person pages later changes one component.

### Negative

- The default crop cuts some faces at the band's edge; about one still in twelve in the sample.
- On a small laptop the action bar starts near the foot of the first screen.
- Names leave the app for TMDB, and the browser now loads each person's photo from TMDB's image servers, which the
  privacy policy names.
- The page fetches more images: the still, and the photos of up to 20 cast and every crew member shown, with the page.
- Two arrangements of one page are two layouts to test.

### Risks

- TMDB's people pages, addresses or image sizes could change; the person's address is built in one place.
