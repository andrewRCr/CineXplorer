# PRD: Film Cards

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
**Created:** 2026-12-10

---

## 1. Introduction/Overview

The film card (`MovieCard` in `frontend/src/components/movie/MovieCard.tsx`) is how every list in the app shows a film:
Explore, Search, the Watchlist, the Library and Home's rows. Four things weigh on it.

- **A large, mostly empty text block.** Every card reserves 128px under its poster (`CARD_TEXT_HEIGHT`) for two title
  lines, a line with the year, the score and the watched mark, and a line for the visitor's stars, blank for a film they
  haven't rated. The title is usually on the poster already.
- **Controls that cover the poster.** On a phone, a Next Up card carries a 44px number field (`MoviePlaceInput`) and a
  32px menu button (`MovieCardActions`), together half the top edge of a 152px card. On desktop, hovering a film in the
  Watchlist's grid opens two stacked rows of controls.
- **A touch menu that says things twice.** A mark that is on shows a check in one column and its icon in another, and
  the icon looks the same on or off.
- **Three card sizes with no rule behind them.** In a 1280px window, Explore and Search draw 194px cards in fixed
  columns (`VirtualizedMovieGrid`), the personal grids 160px (`libraryColumnCount`), and rows 189px
  (`orderedMovieRowLayout`, `posterRowLayout`). The fixed columns also leave a 390px phone with one column in Explore,
  and empty space on both sides of it.

Home's large card (`LargeFilmCard`) leads the watchlist section with a 320px-tall box holding a poster, a few facts and
the overview: a lot of screen for a short description.

This work makes the card mostly poster and gives it one rule for its size:

- **A poster and one thin line** with the year, the visitor's one mark and TMDB's score. The full title opens over the
  poster on hover or keyboard focus, and in the touch menu.
- **Controls that cover less:** a small number badge in place of Next Up's field, a quiet touch button, one bar of hover
  controls with the list action in a corner, and a touch menu whose icons say what is on.
- **One sizing rule** for every page, by arrangement: larger cards in rows, smaller in grids.
- **Home's large card** as the film's still behind a small text panel.

These are among the first screens a visitor sees, so they matter before launch. The design was settled in
`draft-film-cards.md`, which holds the alternatives weighed and a comparison of ten film and streaming products; every
binding decision is stated here.

**Terms.**

- **Row:** a short list that scrolls sideways: Next Up, Favorites and Home's rows. **Grid:** a list that wraps: Explore,
  Search, the Library's grid and the Watchlist's grid.
- **The line:** the strip under a card's poster.
- **Mark:** one of the visitor's tracking states on a film: rated, liked, watched, on the watchlist.
- **List action:** a card's control that adds it to a list or takes it out: "Add to Next Up", "Move out of Next Up",
  "Remove from Favorites" (`getListAction` in `MovieCardActions`).
- **Hover controls** and **touch menu:** the two forms of a card's controls, chosen by whether the device's main input
  can hover (`(hover: hover)`, ADR-048).
- **Space:** the width a page gives its cards: the window, less the page's side padding and any scrollbar.
- **Wide** means from the theme's `lg` breakpoint (1024px) up, and **narrow** below it.

## 2. Goals

1. A card is its poster and one 28px line, and the year, the mark and the score fit on it at the narrowest card, 138px.
2. Any visitor with a pointer or a keyboard, or signed in on a device whose main input is touch, can read any film's
   full title without opening it; a film with no poster prints its title for everyone. The exceptions are a title too
   long for Home's large card (R26) and a full-length title of the widest letters in a very short window (R8).
3. A card's controls take less of its poster, and the touch menu shows each mark's state once.
4. Cards follow one sizing rule on every page: a row near 194px, a grid near 160px, never under 138px.
5. A 390px phone shows two cards across in every grid, Explore included.
6. Next Up can still be ordered by typing a number, by keyboard and by touch.
7. Home's watchlist leads with the first film's still.

## 3. User Stories

- As a visitor browsing, I want to see more films on each screen, with what matters about each at a glance.
- As a visitor whose posters don't show a film's title, I want to read it without opening the film.
- As a phone user, I want two films across in Explore, and controls that don't cover the poster.
- As a signed-in visitor, I want to see at a glance which films I've rated, liked, seen or saved, without the list
  repeating what its page already says.
- As a visitor ordering Next Up, I want to change a film's place by typing its number, without a field always open on
  every card.
- As a keyboard or screen-reader user, I want every title, mark and control named, and focus kept when a card leaves.
- As a returning visitor, I want Home to lead with a picture of the film I plan to watch next.

## 4. Requirements

Every requirement is **P0**.

### The card

**R1.** A card has no background, shadow or accent line of its own. Its poster, 2:3 with 8px corners, sits on the page.
Under it is one line, 28px in all: 8px of space, then 20px of text. Every card has the same height, its width × 1.5 +
28px: a 160px card is 268px tall (ADR-048's fixed height, at a new value). `MovieCardContainer`, which only draws a
shadow around the card, is removed.

**R2.** Under the pointer, the poster grows 5% inside its frame, as today (`scale(1.05)`), clipped to the frame's 8px
corners. The frame gains a 2px outline in `tertiary`, drawn just inside its edge, so a row that scrolls can't cut it off,
and the outline doesn't grow with the poster. When the device asks for reduced motion the outline shows without the
growth. Keyboard focus keeps the app's focus ring. The card's background change and its sliding accent line go. The
outline is drawn over the artwork, so on a poster whose edge matches `tertiary` it doesn't show; that is accepted, since
keyboard focus keeps its ring and the title and the controls still open.

**R3.** The line holds the year at the left, TMDB's score at the right, and the visitor's one mark (R4) centered in the
space between them. With no mark the middle is empty, and the year and score stay where they are.

- The year is 13px, in `on-muted`.
- The score keeps its colored dot and number (`MovieUserScore`) without its outline. A film with too few votes shows
  today's dash without its filled chip. The film page's larger score is unchanged.
- A film with no release date shows a dash in the year's place, whose accessible name is "Year unknown". The card
  prints those words today; they don't fit beside five stars.
- At 138px, a four-digit year, five 12px stars and a score of 10.0 fit on one line without overlapping. The gaps between
  them give way first. Nothing in the line wraps.

**R4.** The mark is the first of these that is true, in the stars' gold (`imdb-gold`):

| Order | When | Mark | Accessible name |
| --- | --- | --- | --- |
| 1 | Rated | Their stars (`RatingStars`), 12px | "Rated 3.5 out of 5 stars", as today |
| 2 | Liked | A filled heart | "Liked" |
| 3 | Watched | A filled eye | "Watched" |
| 4 | On the watchlist | A filled bookmark | "On your watchlist" |

The database already requires a rated or liked film to be watched (`user_movie_rating_watched` and
`user_movie_liked_watched` on `UserMovieData`), so stars or a heart in place of the eye hide nothing. A like on a rated
film doesn't show in the line. Nor does the watchlist on a film already seen, except where a list leaves the eye out
(R5). The controls show both.

**R5.** A list leaves out the marks all its films share:

| List | Leaves out | So a mark there means |
| --- | --- | --- |
| Next Up, the Watchlist's grid, Home's watchlist row | Bookmark | Already seen, and wanted again |
| The Library's grid | Eye | Rated, liked or wanted again |
| Favorites | Heart and eye | Rated or wanted again |

A left-out mark gives way to the next in R4's order that is true, or to none. The list that draws the cards passes what
to leave out; its filters don't change it, so with the Library's Liked filter on, a liked film with no rating still
shows its heart. A film seen and back on the watchlist, with no rating or like, shows the bookmark in the Library, and
an unrated favorite on the watchlist shows it in Favorites. Explore, Search and Home's other rows leave out nothing. A
signed-out visitor's cards have no marks.

**R6.** A film without a poster, or whose poster fails to load, shows its title, wrapped and centered, on the
placeholder's plain field, where the card prints "No Image" today (`PosterPlaceholder`). Other users of the placeholder
keep "No Image". A failure is remembered for that image's path only, so a card given another film, or a new path for the
same film, tries the new image; Home's large card does the same with its still (R29).

**R7.** The Library's date line (`cellFooter` in `LibraryGrid`, from `LibraryFilms`) shows only while the Library is
sorted by Last watched, in either direction. It shows the date alone, as "Nov 14, 2026", and its accessible name is
"Last watched Nov 14, 2026": with its label the line is about 157px at 12px and doesn't wrap, wider than a 144px or 147px
card. Under that sort every card keeps the line's space, dated or not, so the grid's rows stay one height. Under any other
sort the Library's cards match every other card.

### The title

**R8.** With a pointer resting on a poster, or keyboard focus on its link, the film's full title opens in the app's
tooltip (`Tooltip`), above the poster with its arrow pointing at it, so it covers the space between rows rather than the
film. Where there is no room above, it opens below. A title too tall for the room on either side, as a long title can be
in a short window, slides over its poster instead (the library's `overlap`) and shows whole inside the window; a title
of the widest letters at the full 255 characters can still run past a very short window, as one 340px high (D37). That
title covers part of the film while it is open, and takes the presses meant for what lies under it, the poster's
controls included; Escape closes it, and the keyboard reaches every control.

- It wraps and is never cut, short of the limit above. Its text is 12px, and it fades in and out over 200 ms. The
  app's other tooltips keep their size and timing.
- It stays open while the pointer is on it, as WCAG 1.4.13 asks of content shown on hover. The space between the poster
  and the title counts as the title, so a pointer that crosses it slowly keeps it open: the title closes 150 ms after
  the pointer leaves the poster, and it sits 8px away, more beside its arrow.
- The card alone opens and closes its title (D38). What holds an open title is read at each moment: keyboard focus on
  the poster holds it; otherwise the pointer on the poster or the title does. It closes:
    - When the pointer leaves the poster and the title, after 150 ms (R9), unless keyboard focus is on the poster, which
      keeps it once the pointer is off both, in either order.
    - When focus leaves the poster, unless the pointer is on the title and focus went to something that opens no tooltip
      of its own.
    - On Escape. One already closing, in the 150 ms after the pointer leaves it, finishes its close.
    - As another tooltip opens (below).
    - On a press on the poster, or Enter on its link, as the film opens; a drag that takes the pointer ends its hold.
      The pointer opens no title while a mouse button is held down, so none comes between a press and its click: it
      opens one by moving again after the release. Keyboard focus reaching a poster still opens its title then.
    - As the page or the poster's row scrolls, unless keyboard focus holds it: then it stays open and moves with its
      poster, since a Tab onto a poster out of view scrolls it into view, whether the keyboard or the pointer opened it.
      A title only the pointer holds closes, as the app's other tooltips do, and one still waiting to open under the
      pointer is cancelled.
- One tooltip shows at a time, and the newest wins: a title or a control's name that opens closes any title already
  open, including one the pointer is on. The one giving way fades out as the new one fades in. Over a control, the
  control's own name shows in place of the title. A title or a name that shows also ends a wait still running under
  another poster, so a pointer resting there opens that poster's title by moving again (D38).

**R9.** The title's timing:

- The first title waits until the pointer has rested on a poster for 1.5 seconds, so crossing a page shows nothing.
- Once a title, or the name of a card's control, has shown, each title opens as soon as the pointer reaches its poster,
  until the pointer has been off the cards for 1 second; then the wait is back. The cards keep this state themselves and
  run each title's wait. Only the cards' titles and their controls' names shorten it; the app's other tooltips don't.
  A title closed by Escape, or by focus leaving with nothing else holding it, closes at once.
- Keyboard focus opens a title at once, on every device, whatever its main input. That includes a card that draws only
  its poster until it comes into view or takes focus (`posterOnly`, ADR-056): the focus that makes it whole opens its
  title on that same visit. The title stays open as the page or the row scrolls its poster into view (R8).
- A poster or a card's control that comes under a pointer at rest, as the page loads or scrolls, a row scrolls or a
  title over it closes, opens nothing until the pointer moves: a title keyboard focus holds stays as Tab scrolls another
  poster under a resting mouse, even one resting since the page loaded, and a title Escape closes over its poster stays
  closed. Only a move of the pointer counts, never its arrival over something new.
- A touch never opens the title tooltip.

**R10.** By touch, a signed-in visitor's touch menu shows the title and year at its top (R14). A signed-out visitor has
no controls and no menu (ADR-048), so on a touch screen the poster carries the title and a tap opens the film. The poster's
link is named for the film, as today, so a screen reader hears the title on every card. For a pointer or a touch, the
device's main input decides between the hover controls and the touch menu, as ADR-048 does: on a laptop with a touch
screen that is the pointer, so a tap on a poster opens the film without showing its title first. That is accepted.

### The controls

Which controls a card has, who sees them, and the choice between hover controls and a touch menu all stand (ADR-048).
What changes is how they look and where they sit.

**R11.** Watched, Like and Watchlist use one icon set, outlined when off and filled when on, from the Remix icons the
app already draws its watchlist icon from: an eye (`RiEyeLine`, `RiEyeFill`), a heart (`RiHeart3Line`, `RiHeart3Fill`)
and a bookmark (`RiBookmarkLine`, `RiBookmarkFill`). They replace Lucide's eye and heart (`LuEye`, `LuHeart`), which
have no filled form, and today's two different watchlist drawings (`RiPlayListAddLine`, `RiPlayListFill`). The hover
controls, the touch menu and the card's mark (R4) use them. A Watched mark that can't be turned off keeps its lock icon
(`isWatchedLocked`). The film page's bar (`FilmPanel`) keeps its icons in this work: the film page's redesign, which is
reworking that bar, takes the same pairs into it.

**R12.** The hover controls:

- Watched, Like, Watchlist and Review or log stay in one solid bar at the poster's foot, as today.
- The list action moves out of that bar to the poster's top right corner, 6px in: a 28px square button on the bar's
  surface, with a plus to add the film to Next Up or an X to take it out of Next Up or Favorites. Its accessible names
  stay as they are. It shows with the bar, on hover or keyboard focus.
- A card's controls, Next Up's badge and field among them, show clear of the page's sticky header, with room for the
  focus ring, as they take focus, on every page (D40). So does its poster, except that Firefox leaves a poster where it
  is while much of it shows.
- The number field a Watchlist grid card shows on hover goes. A film added from its card joins the end of Next Up, and
  its place is changed there. With it go the code that kept a typed number and the add button from saving twice
  (`hasPendingNumberedJoin`, and the press tracking in `MovieCardActions`) and the client's use of the save's
  `next_up_position` field. The server keeps the field.

**R13.** The touch button is a 28px round button with three dots on a dark, see-through backing, 6px in from the
poster's top right corner, in place of today's 32px square on the `popover` surface. It answers touches in a 48px square
from that corner.

- The backing is the theme's `backdrop` token, the dialogs' 70% black, the same in every palette and both modes.
- The dots take a new semantic token, `on-backdrop`, white in every palette. The contrast checks (`contrast-checks.ts`)
  hold it at 3:1 on `backdrop` laid over white, the lightest a poster can be; it is about 8.5:1 there. The checks read
  only solid colors today (`contrast.ts`), so this one blends `backdrop`'s transparency over white itself.

**R14.** The touch menu opens from that button:

- From the top: the film's title and year; Watched, Like, Watchlist and Log in one row, each an icon over its name; and,
  on a card that has one, the list action with its plus or X.
- Each item is at least 48px wide and 48px tall.
- A mark fills in when pressed and the menu stays open, so a visitor can see the change and set another. The list action
  and Log close it.
- To assistive technology it stays a menu: the marks are checkable items (`menuitemcheckbox`), and the arrow keys walk
  the items in the order they are read. Log's accessible name stays "Review or log", which is too long to print under
  an icon.
- The reason a Watched mark is locked shows under the row once that mark is pressed, as it does on the film page. Today
  it always shows, which in the Library would be nearly every film.

**R15.** When a film leaves the list being shown, focus follows:

- When a mark takes a film out of the list, its menu closes with its card.
- On the Watchlist and the Library, focus moves as it does today: to the same control on the next film, or the one
  before it (`neighborAfterRemoval`), and from a menu to that card's menu button (`describeMovieListControl`). With no film
  left in a list, it goes to that list's add button, or its field if open; when the page becomes empty, to the page's
  heading (ADR-056).
- Home's watchlist gains the same step. Whenever the film that had focus, or that opened a dialog, leaves the list,
  whatever removed it, focus moves to the same control on the next film, or the one before it, if focus is still on that
  film or was lost with it. A visitor who has moved on keeps their place, on the same film in another of Home's sections
  too. If the film that gets focus now leads as the large card, focus goes to its link. If none of the films the section
  showed remain but others do, as after another tab changes the watchlist, focus goes to the first film's link, the
  large card's when it leads. If no film is left, the section goes, and focus moves to Home's main heading, which shows
  while keyboard focus is on it even where a return keeps it hidden (ADR-046, D39). After a save in Log's dialog, focus
  moves once the dialog has closed, whether the list refreshes before or after. If the section can't load the list once
  the film has left, focus lost with it goes to the section's Retry button.
- When the film that has focus, or that opened a dialog, stays in Home's watchlist but moves between the large card and
  the row, as when its still arrives on a later read, focus moves to its link in its new place, once any dialog has
  closed, unless the visitor has moved on.
- Focus Home's watchlist moves, keeps or returns shows clear of the page's sticky header, and inside the row when it is
  on a film, including a control that keeps focus while a later refresh moves its film along the row, or moves the
  row as the large card comes or goes (D39).
- The personal pages restore focus by the kind of control that had it (`describeMovieListControl` looks for an `input`
  first). The badge (R16) is a button, so that lookup knows it.

**R16.** Next Up's number is a badge in the poster's top left corner, 6px in: 24px tall and at least 24px wide, in
today's ranked field's colors (`primary`, `on-primary`), its number 13px semibold with tabular figures.

- It is a button named "Place of {title} in Next Up: {place}".
- Pressing it, by pointer, touch or keyboard, puts today's field (`MoviePlaceInput`) in its place, focused within the
  press's own event with its number selected, so a phone opens its keypad in the same tap. A mouse opens it as its
  button goes down: that press can end another film's edit, whose move would take this badge from under the pointer
  before a click. The open field keeps its number, renumbered or not, selected, and its card shows whole in the row, at
  its new place when that edit's move renumbers it.
- Its focus ring lies on the poster, so the ring has a halo of the page's color behind it, which keeps it visible over
  any artwork, as the film page's back link has.
- The field follows today's rules: Enter, or leaving it, moves the film; a number past the end puts it last; anything
  that isn't a place, or Escape, changes nothing. The badge then returns, with focus on it unless the visitor moved on.
  One Escape does this even with a title or a tooltip open over the page, which it closes too.
- By touch the badge answers in a 48px square from its corner, and so does the field while it is open; today's field is
  44px by 36px.
- Favorites' cards have no number, as today. Arrange keeps its number fields, handles and dragging.

### Size

**R17.** The arrangement sets a card's size, never the page. A row is a short, chosen set that scrolls sideways; a grid
is everything in a collection, and wraps.

| | Row | Grid |
| --- | --- | --- |
| Now | Next Up, Favorites, Home's rows | Explore, Search, the Library's grid, the Watchlist's grid |
| Later, if built | Similar films | A person's films, custom lists |

**R18.** One function sets every card's width. A row aims for 194px and a grid for 160px. The number across is the space
plus one 16px gap, divided by the target plus one gap, rounded to the nearest whole number, and fewer where cards would
be under 138px; the cards then fill the space. This is `posterRowLayout`'s calculation today, given a target. So 768px of
space holds four 180px cards in a grid, though five of 141px would be slightly nearer 160px. It replaces
the fixed columns in Explore and Search (`CARD_WIDTH`, `calculateColumnCount`), the personal grids' 150px minimum
(`libraryColumnCount`) and the ordered rows' "one fewer than the grid" (`orderedMovieRowLayout`).

**R19.** Below `md`, a row shows part of the next card, as Next Up and Favorites do today, so it reads as something to
scroll: as many whole cards as the grid shows, and a quarter of one more, or one whole card fewer where that would take
cards under 138px. A row with at least 138px of space always shows at least one whole card: where one card and a quarter
of the next don't fit, the one card fills the space alone. Below 138px of space, the one card stays 138px wide and the
row scrolls, as today (`orderedMovieRowLayout`). Home's rows, which show only whole cards today, follow.

**R20.** The sizes that follow, by window, with no scrollbar taking room:

| Window | Grid | Row |
| --- | --- | --- |
| 320px | 2 of 144px | 1 of 230px, and part of the next |
| 360px | 2 of 164px | 2 of 139px, and part of the next |
| 390px | 2 of 179px | 2 of 152px, and part of the next |
| 768px | 4 of 168px | 4 of 168px |
| 1024px | 6 of 147px | 5 of 179px |
| 1280px | 7 of 160px | 6 of 189px |
| 1440px and wider | 8 of 158px | 7 of 183px |

- The space is the window less the page's side padding (`pageContainerProps`: 8px a side, 24px from `md` and 32px from
  `lg`). The page stops widening at 1440px, the default limit of Chakra's `Container`. A scrollbar that takes room leaves
  slightly less: with a 15px one, 1280px gives 7 of 158px and 6 of 187px.
- If the page's maximum width changes, the widest row of the table follows the rule at the new width.
- So at 360px and 390px a phone's row cards are smaller than its grid cards, at 320px larger, and at some tablet widths
  the two are equal. All are accepted: a narrow screen needs a card wide enough for its line, and a row with at least
  138px of space at least one whole card.
- The personal pages change below 1280px too. At 1024px their grids go from five 179px cards to six of 147px, and Next
  Up from four of 228px to five of 179px; at 768px Next Up goes from three of 229px to four of 168px; at 320px their
  grids go from one column to two.

**R21.** Every page gives its cards the same space. Explore and Search sit in a second padded box
(`MovieCollectionLayout`), 16px a side, which would make their cards 155px at 1280px and leave a 320px phone one column.
That box's side padding goes, so their content lines up with every other page's.

**R22.** Cards are 16px apart across and, in a grid, 20px down, since the line has no card edge under it. A grid's last
row starts at the left; Explore and Search center theirs today.

**R23.** Explore's and Search's row heights stay computed, not measured (ADR-048): from the card's width, with the
poster's 2:3 shape and the 28px line. Whenever that width changes, the rows' positions and the grid's total height change
with it, including when the number of cards across stays the same. The virtual list (`useWindowVirtualizer`) doesn't do
this alone: it keeps the heights it has until it is told to measure again. Returning to a saved scroll position
(`useScrollPersistence`) scrolls again once the rows have drawn and as later pages arrive, so it needs those positions to
be right for the current width.

**R24.** Everything that assumes today's card follows the new size: the catalog grid and its development-only paged twin
(`VirtualizedMovieGrid`, `SequentialMovieGrid`); the loading placeholders (`GridSkeletonLoader`, and the 360px blocks in
`PosterScroller`); an ordered row before it is measured (`OrderedMovieRow`); the space under a card out of view
(`posterOnly` in `MovieCard`); and the personal grids' 449px first guess at a row's height (`LibraryGrid`).

### Home's large card

**R25.** The large card stays at the head of Home's watchlist section and is still one link to the film. It is 320px tall
in the wide layout and 260px in the narrow one, filled by the film's still, with a text panel in the hero's style
(`textPanel` in `FilmHero`: hard-edged, the page's background at 90%), in the page's own light or dark mode.

- In the wide layout the panel sits at the left edge, 24px above the foot, as wide as its text (R26) and at most 500px,
  with 16px above and below its text and 24px at its sides. In the narrow layout it runs the card's full width along
  the foot, with 12px above and below and 16px at its sides.

**R26.** The panel holds a label (R27), the title, and one line of facts: the year, the runtime, and at most two of the
film's genres, in TMDB's order. A fact the film lacks is left out, and so is the line when nothing in it shows. The
panel holds no overview: that is the film page's. As built, with two lines of it and 24px of padding, the panel's top
sat 25% to 37% of the way down the card, over much of the still.

- The title is in `foreground`; the label and the facts line, genres included, are in `on-muted`. Today's genres are
  `tertiary`, which falls below 4.5:1 on the panel over a dark still in three light palettes (§ 6).
- The title sets the panel's width. Its lines are balanced (`text-wrap: balance`), and in the wide layout the panel is
  as wide as the widest of the title's lines, the label, and the year with the runtime, so a wrapped title leaves no
  empty space beside its lines. The title's lines are those it takes in the full 500px, whatever width the panel had
  before, so a film that follows another on the same card gets the panel a fresh card would give it (§ 6). Balanced
  again in the narrower panel, the lines usually even out further, leaving a few pixels to spare. If they would take one
  more line than in the full 500px, as balancing can in some scripts, the panel stays at the full 500px. In the narrow
  layout the panel keeps the card's width.
- Genres are taken in order, each with its separator, while the line stays within the panel's width less its padding,
  stopping at the first that doesn't fit. Those left out are not drawn, so the link's accessible name leaves them out
  too, and none is cut. With no year or runtime and a first genre too wide, the line is left out. A short title, such as
  Dune's, may show no genre: the film's page lists them.
- The title is never cut, since the card has no tooltip or menu to show the rest, except when it is too long for the
  card: when it needs more lines than the room between the label and the facts line holds, or between the label and the
  panel's foot when there is no facts line. With a facts line that room holds five lines in the wide layout and six on a
  phone; without one, a line more. Then the title's top lines give way, cut at the top of the title's own box. The
  label, the facts line and the panel's padding always show, and the link's accessible name and the film's page keep the
  whole title. That is accepted for the handful of films it affects.

**R27.** The label reads "Next up" when the film is in Next Up. With Next Up empty, Home leads with the newest film on
the watchlist (the `queue` sort in `ordered_for_library`), and it reads "Latest addition". The section's heading, "Your
watchlist", already names the list.

**R28.** `HeroArtwork` draws the still at its default place, 50% across and 28% down. It takes TMDB's 1280px image
(`w1280`), and the original only in the wide layout on screens of 2x density or more. In a 1280px window the card shows
just under half of a 16:9 still's height, and at the page's widest about two fifths.

- Today, cropping a still, `HeroArtwork` takes the original in any window from 80rem wide or 987px tall, and on every 2x
  screen, phones included. So it gains an optional input, `sources`, a union of named rules for its image sources. Left
  out, it keeps today's sources, so Home's hero is unchanged. The large card passes `"card"`, the rule above.
- The film page's redesign, built at the same time, introduces this input with values of its own (`"wide"` and
  `"narrow"`), and neither change waits for the other. If that input is on `main` when this work changes `HeroArtwork`,
  this work adds `"card"` to it. If not, this work introduces `sources` with the same name and shape, holding `"card"`,
  or brings in the redesign's version of it; the change that merges second joins the two unions into one input.

**R29.** When the first film has no still stored, it takes its place at the head of the row as an ordinary card. A still
that fails to load leaves the large card in place, with its panel and its link, over a plain field (`layer-01`), which
also shows while the still loads. A failure is remembered for that still's path only, as for a poster (R6): the next
film to lead, or a new path for the same film, gets its own try. Home's hero keeps its space the same way (`FilmHero`),
though it drops the film's credit; giving way to an ordinary card would move the page, and take keyboard focus with it.

**R30.** The server stores each film's still.

- `Movie` (`backend/apps/core/models.py`) gains a nullable `backdrop_path`, with a migration. `movie_card_fields`
  fills it, so all three places that write a stored film do: the first save (`get_or_fetch_card`), the film page's read
  (`get_movie_by_id`) and the nightly refresh (`refresh_movie_cards`).
- It has `poster_path`'s bound and checks: at most 255 characters, checked in `movie_card_fields` beside the poster's
  path. A longer one fails the read as a bad reply from TMDB, as a poster's does, and the nightly refresh passes over
  that film.
- `MovieListItemSchema` gains the field. Both places that build a list's films fill it: the personal lists' read in
  `UserMovieDataService.get_library`, which Home's watchlist uses, and `create_movie_base_from_tmdb`, for TMDB's lists.
  The frontend's generated types (`types/api.ts`) follow.
- A film already stored gets its path, if TMDB has one, the next time the server reads its details successfully, for its
  page or in a nightly refresh. A refresh stops after 20 minutes and passes over a film whose read fails, so one run may
  not reach every film. Until then, R29's ordinary card applies.

**R31.** The privacy policy lists the film details the site saves from TMDB (`PrivacyPolicy`: "its TMDB ID, title,
poster, release date, score, vote count, runtime, overview and genres"). The still joins that list, and the policy's
effective date becomes the date the change merges.

### Tests and documents

**R32.** `card-layout.spec.ts` keeps its purpose with new measures:

- At 138px, a card with a four-digit year, five stars and a score of 10.0, and one with no year, each keep their year,
  mark and score inside the line and apart. The five-star case signs in, since only a signed-in visitor's cards have
  marks (R5).
- A Next Up card's badge, list action and bar stay at least 24px, inside the poster and clear of each other, on hover and
  on focus.
- In Next Up and in the Watchlist's grid, on a card whose top the sticky header covers, the link, the badge and the list
  action each settle below the header, ring and all, as Tab reaches them; in Firefox, the badge and the list action do.
  A focused badge has its halo.
- A mouse press on another film's badge, ending an edit that moves a film past it either way, leaves that badge's field
  open, focused and with its new number selected, and a typed place moves its film.
- In `card-touch.spec.ts`, split from it, by touch: the menu button, the badge, the field once open, and every item in
  the open menu (the marks, Log and the list action) each answer in at least 48px by 48px. One tap on the badge focuses
  the field within the tap's own event, with its number selected, as `list-order.spec.ts` checks Next Up's add field. A
  tap on the number of a card the row's edge cuts brings the card whole into the row as the field opens, and where that
  tap ends an edit moving another film past the card, the field stays in the row. In a row narrower than a card, which
  no page from 320px makes, the card shows from its start; no spec covers that.

Both specs run in Chromium, and once each in WebKit and Firefox before merge, as `list-order.spec.ts` does (ADR-056), so
the line is measured in each browser (§ 6).

**R33.** Browser specs that assert today's card change with it. What each has to prove:

- `list-order.spec.ts`: Next Up's order reads from its badges and Arrange's from its fields. Both films join from the
  corner's plus and leave from its X. A typed number moves a film; after Enter focus returns to its badge, and a visitor
  who moved on keeps the focus and the view they moved to. Home shows the saved order as ordinary cards, since neither
  seeded film has a still. In the Library, a liked film shows a heart.
- `tracking-journey.spec.ts`: the marks and Log work by mouse, keyboard and touch, with the menu staying open between
  marks; at both its widths the card has the width the shared function gives for its space, and that width × 1.5 + 28px
  for its height, not today's 194px by 419px; a rated film shows its stars alone.
- `library.spec.ts`: under the Last watched sort, a card at its narrowest with a dated viewing shows the date alone,
  inside the card, with "Last watched" in its accessible name, and each row makes room for the line.
- `back-to-results.spec.ts`: a return restores the position, both within the first response and past it. At seven
  across, today's positions lie beyond the rows its films fill (39 films make 6 rows, 120 make 18). One response holds
  at most 39 films (`apply_buffer_if_needed` tops up a short page only while it holds fewer than 20), so the first case
  moves its position beyond what the 20-card loading grid can scroll to and within the 39 films' rows. The second serves
  more pages, so its films reach past its position.

**R34.** New browser checks, on the local target:

- Explore at 390px shows two cards across, both wholly inside the window. Its filter row, which runs off a phone's edges
  today, is other work.
- At 1280px, Explore's cards are as wide as the Library's grid cards, seven across, at the width the shared function
  gives for the page's content width.
- After a resize that keeps the number across, Explore's rows are exactly one card and one 20px gap apart, and the
  grid's height matches them.
- A title opens above its poster after the wait on hover, at once on the next poster and after a control's name, and at
  once on keyboard focus. It stays open while the pointer moves onto it, and while focus moves from its poster to
  something with no tooltip, until Escape; focus moving to another poster opens that poster's title in its place, and
  the first is gone by the end of its fade. By keyboard alone, a Tab that scrolls Explore's page to a poster, and the
  first Tab onto a Next Up card out of view, leave that poster's title open once the scrolling stops. A pointer that
  spends more than 150 ms between leaving a poster and reaching its title keeps the title open throughout. Where a title
  overlaps its poster, a press on the poster once Escape has closed the title opens the film, though the mouse moves
  before its release.
- On Home, focus the watchlist moves, keeps or returns shows clear of the sticky header, and inside the row when it is
  on a film: after the lead and the focused film leave, after the lead leaves or a refresh fails while Log is open,
  and after a refresh that moves Log's opener along the row once Log has closed, or gives the first film its still while
  focus stays on a later one; and Home's heading, the greeting or the hidden one, given keyboard focus as the last film
  leaves, shows clear of the header, on a page scrolled past it or only a little, while a click that takes the last film
  leaves the hidden one hidden.
- Home's row, on its last page, stays there as the window widens from 376px to 490px and narrows back, its cards
  changing width with it.

**R35.** Local browser runs refuse every request to another site (`fixtures.ts`), so a still or a poster there fails to
load: the large card shows its plain field, and posters print titles. Specs that need images serve a stand-in, as
`servePosters` does for the suggestion rows. One spec does so for Home and checks the large card after its still has
decoded: at 1280px on a 1x and on a 2x screen, and at 390px on a 3x screen. At 1280px, for a title on one line, one that
wraps, and one whose lines wrap differently once the panel narrows, the panel is as wide as the widest of the title's
lines as they wrap in the full 500px, the label, and the year with the runtime, with its padding; a title whose balanced
lines would gain a line in the narrowed panel keeps the panel at 500px and shows whole; on one card, a short title
followed by a long one, and the reverse, ends with the panel a fresh card gives it. A genre that fits shows, one that
doesn't is absent, not cut, a first genre too wide for a film with no year or runtime leaves no facts line, and the
link's name holds only the genres shown. At 1280px and at 390px, for the longest title that fits and the first that
doesn't, one of them short with long words, the label and the facts line show whole inside the panel's padding, and the
title that doesn't fit loses only its top lines; at 1280px, a film with no facts line holds one line more. A title's
lines count as shown only inside the title's own box. The seeded films have no still, so the spec supplies Home's
watchlist itself.

**R36.** Component tests cover:

- the order of the four marks, what each list leaves out, with a filter on, and the bookmark on an unrated film wanted
  again in the Library and in Favorites;
- the line with no year, and a film with no poster, a poster that fails, and after a failure a new path for the same
  film, with nothing else about it changed, on the same mounted card, that loads;
- the sizes in R20's table, from the shared function, and a row in 138px of space: one card alone, with no part of a
  second, its arrows moving one card at a time; and one in 120px, whose card stays 138px;
- the title's wait, its return after a second off the cards, keyboard focus, a card made whole by focus, a title kept
  open as focus leaves for something with no tooltip, the newest title closing one under the pointer, a title keyboard
  focus holds staying open through a scroll while one only the pointer holds closes, including a pointer reopening a
  title after a keyboard visit to the same poster while another tooltip still shows, and a scroll of the page and of a
  row each, a pointer first seen on a poster opening nothing until it moves away from where it arrived, a title
  keyboard focus opens ending the wait under another poster or control, and the pointer opening no title while a mouse
  button is held;
- the touch menu's row, its items' states, the menu staying open after a mark and closing after Log and the list action;
- the badge's swap to the field and back, and by a mouse press that ends another film's edit; the field staying in the
  row when that press, or a tap, is on a card the row's edge cuts; and a row's scroll under way stopping when the film
  to show is already in view;
- Home's two labels, a film with no still, a still that fails and keeps its card, and after a failure a new path for the
  same film, with nothing else about it changed, and the next film's still, each loading on that same card;
- the large card's panel text, `foreground` and `on-muted` on the page's background at 90% over black and over white, at
  4.5:1 or more in every palette and mode;
- the large card's image sources, and Home's hero with the sources it has today;
- where focus goes when a film leaves Home's watchlist: to the next card, to the large card, to the first film's link
  when none of those shown remain, and to the heading, after a mark and after Log with the list refreshing before and
  after the dialog closes; and a late refresh leaving focus where a visitor moved it, on the same film in another
  section too; and focus following a film that moves between the row and the large card, including one that moves while
  its Log dialog is open.

**R37.** Server tests show the migration, `movie_card_fields` filling `backdrop_path` (and leaving it empty when TMDB has
none), accepting a path of 255 characters and failing one of 256, each of the three writers storing it, and both list
builders returning it.

**R38.** The work delivers two new ADRs (§ 8). `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
`strategy-testing-methodology.md` describe the new card-layout check, which they give as 194px and 138px widths today,
and the browser checks R34 and R35 add. The color token strategy (`strategy-color-tokens.md`) lists `on-backdrop`. Every
passage that describes the card's score, its links or its surface changes with the card, found by searching the
strategies, the reference documents, the theme's code comments and its development page for "movie card" and the score's
chip wording; the film page's score stays as it is. That search finds these today, and no others outside file listings:
the color token strategy's score rows, decision flow and outlined-chip example; the component styling strategy's
decision tree, badge table, `Badge` notes, Movie Ratings section, its layer example labeled "Movie Card", and its drag
example, which gives a "Draggable movie card" in Next Up and Favorites `layer-01` at rest; the data quality strategy's
note on few votes; the testing strategy's note that a card's two links share its title; the score comments in
`badge.ts`, `types.ts` and `extensions.ts`, and `layer-01`'s usage notes in `types.ts`, which name movie cards among its
users; and on the development page, the score captions (`CineXplorerExtensionsSection`, `FeedbackStatusSection`) and the
"Movie Card" layer example (`LayerSystemSection`).

## 5. Non-Goals

- **Arrange's rows, the pickers that add a film to a list, and dragging.**
- **The film page's bar (`FilmPanel`).** It keeps its controls, their order, its place and its icons here; the film
  page's redesign takes the new icon pairs into it (R11).
- **A rating control on the card, or any new action on it.**
- **Numbers on Favorites' cards.**
- **A long press, a swipe or any other gesture on a card.**
- **A setting for card size, or a list view beside the grid.**
- **The calendar, the recently watched list and History's rows,** which draw their own posters, and their loading
  blocks (`FilmSection`'s default).
- **A focus point per film for Home's large card, and controls on it.** Placing each still on the faces in it is
  separate work, which aims this card through `HeroArtwork` once this work has merged (§ 6).
- **Removing the save's `next_up_position` field from the server.** The server keeps accepting it; only the app stops
  sending it.
- **The phone's navigation, toasts, Explore's filter row on a phone, and the wider polish of phone layouts.** They stay
  as they are.
- **The app's other tooltips,** which keep closing when the pointer moves onto them, and **the page container's width,**
  which names a size Chakra 3 doesn't have (`container.xl`). That is separate work; whatever width it sets, the cards
  follow R18 (R20).

## 6. Technical Considerations

**Shared code this touches.** `MovieCard`, `MovieCardActions`, `MoviePlaceInput`, `PosterPlaceholder`, `RatingStars`
(its size only), `MovieUserScore` (its outline and chip only), `Tooltip` (through its props only, one of them new: it
draws a tooltip against an element its owner opens and closes itself, D38), `HeroArtwork`,
`LargeFilmCard`, `WatchlistSection`, `SignedInHome` (its heading only), `FilmSection` (its Retry only),
`PosterScroller`, `usePosterScroll`, `posterRowLayout`, `OrderedMovieRow`,
`orderedMovieRowLayout`, `LibraryGrid`, `libraryGrid`, `LibraryFilms`, `VirtualizedMovieGrid`, `SequentialMovieGrid`,
`GridSkeletonLoader`, `gridConstants`, `MovieCollectionLayout`, `movieListFocus`,
`PrivacyPolicy`, the theme's semantic tokens (`on-backdrop`) and `contrast-checks.ts`, and on the server `Movie`,
`movie_card_fields`, `MovieListItemSchema`, `UserMovieDataService.get_library` and `create_movie_base_from_tmdb`.

**The film page's redesign** is built at the same time, and neither waits for the other to merge. Both touch
`HeroArtwork`, `OrderedMovieRow`, `PrivacyPolicy` and the three accounts of browser coverage
(`TECHNICAL-OVERVIEW.md`, `QUICK-REFERENCE.md`, `strategy-testing-methodology.md`), and the redesign calls
`usePosterScroll`, which this work changes. The designs were read together:

- The redesign switches its bar (`FilmPanel`) to this work's icon pairs itself, so this work leaves `FilmPanel` alone
  (R11).
- The redesign introduces `HeroArtwork`'s `sources` input, and this work adds `"card"` to it, in either order (R28).
- The redesign's people rows page with `usePosterScroll` through a layout function of their own, and take their arrows
  from `rowArrowProps`, which it moves out of `OrderedMovieRow` into a file of its own. This work keeps
  `usePosterScroll`'s input for a layout function, and changes `OrderedMovieRow`'s sizes, not its arrows.
- Home's large card comes last in this build, so it builds on the redesign's `HeroArtwork` if it has merged by then. It
  doesn't wait for it.
- Other changes in flight edit the privacy policy too, and take ADR numbers. The change that merges second reconciles
  the policy's list and its effective date. The two ADRs take the next free numbers on `main` and the open branches when
  they are written: ADR-061 and ADR-062 as of 2026-12-11, since ADR-059 is the retried log's (PR #315) and ADR-060 the
  film page's.

**Posters that don't show their title.** Some print it small, or in another language. The title is one hover or one menu
away, or for a signed-out visitor on a touch screen, one tap. That is accepted.

**What the sizes gain.** At 1280px a grid shows about 24 films in each 1,000px of scrolling, against about 12 today in
Explore, 18 on the Watchlist and 17 in the Library.

**The large card's crop was checked.** The default crop kept its subject in about 20 of 24 stills checked for the film
page's band, a similar shape; the phone's card is closer to square. Twelve real stills, shot on the large card at 1280px
and 390px, kept the default crop (Owner, 2026-12-14). At 390px the still fills the card's height, so only its place
across applies.

**The panel's width is measured.** A box that fits its text takes its width before the text wraps, so CSS alone leaves a
wrapped title's panel at the full 500px. The card lays the title out in the full 500px, measures its lines, and sets the
panel's width from the widest of them, the label and the year with the runtime (R26). It then counts the title's lines
once in the narrowed panel: balancing again there can add a line in some scripts, and then the panel goes back to the
full 500px. It does all this after layout, and again whenever the title, the label or the facts change, the card's size
changes, or the fonts load; nothing else measures again. Measuring at the width the panel already has would keep a
previous film's narrow panel and squeeze a longer title into it, since `WatchlistSection` keeps the same large card
mounted while successive leading films have stills. The genres are then fitted to the width set, taken in order while
they fit it less the padding, and only those are drawn, in both layouts.

**The still's aim comes later.** Separate work, still being designed, is to place each still on the faces in it,
building on this card and `HeroArtwork` once this work has merged; until then the default place holds (R28). Measured
over real stills, the panel as built, with the overview's two lines and 24px of padding, had its top 35% to 37% of the
way down the card for a one-line title and 25% for a two-line one. This panel, with no overview and its smaller padding,
has it 56% to 62% and 44% to 51% down, leaving more of the still above it.

**The line's widths** were measured from the app's font, glyph by glyph, not on a rendered card. A score of 10.0 beside
five stars is about 2px over the narrowest card's room at the gaps' widest, so the gaps give way (R3). The browser check
(R32) measures the real line in Chromium, and once each in WebKit and Firefox before merge.

**Contrast.** The gold marks and the score's dots now sit on the page itself, not on a card's surface. Both colors are
already held to contrast on `background` in every palette (`contrast-checks.ts`). Two pairings are new: the touch
button's backing (R13), and the large card's panel, text on the page's background at 90% over the still (R26). Over
black and over white, `foreground` keeps at least 9.22:1 and `on-muted` at least 4.57:1 in every palette and mode;
`tertiary`, today's genre color, falls to 3.99:1.

**Tooltips on 100 cards.** Next Up can draw 100 cards; those out of view draw only a poster and gain their title when
they come into view or take focus (R9). The tooltip is set against every poster's link from its first draw, closed and
drawing nothing, so the link stays the same element when its card becomes whole and keeps the focus that made it whole.

**Size.** About 4,500 to 5,400 changed lines and 3.5 to 5 days, from the parts, not measured: the card 650, the controls
600, sizes 350, Home's large card with the stored still 300, component and server tests 1,800 to 2,500, browser specs 550
to 750, documents 250. The tests are the widest part of the range: about 25 test files, some 11,000 lines, name the card,
its controls or its sizes. It stays one change: the line's contents set the narrowest card, and the controls have to fit
on it. Home's large card sits on the row it leads and falls back to that row's card.

## 7. Design Considerations

- **Tokens and recipes.** Colors, type and spacing come from semantic tokens and existing recipes, in both color modes;
  the sizes this PRD names are the exceptions. One token is new: `on-backdrop`, for the touch button's dots (R13).
- **Contrast.** Text meets 4.5:1. The marks, the score's dot and the touch button's dots meet 3:1. The outline (R2) is
  drawn over artwork and has no contrast floor.
- **Touch targets.** 48px by 48px, the color token strategy's minimum: the touch button, the badge and its open field,
  and the touch menu's items. The hover controls, used with a pointer, keep at least 24px.
- **Reduced motion.** The poster's growth (R2) doesn't run. The title's fade (R8) is a change of opacity and stays.
- **The design study** for the card is outside this repository; where it differs, this PRD holds.

## 8. Design Decisions

- **D1: the poster and one thin line** (R1, R3), over today's 128px block; over two title lines in an 88px block, which
  saves 40px, still repeats the poster, and has room for a rating only as a star and a number; and over the poster alone
  with its title on hover, which shows a phone nothing while browsing. _ADR:_ new ADR A.
- **D2: the score always at the right, the mark between** (R3), over the score beside the year with the mark at the
  right, which leaves the right empty on every film not marked, and over the score moving beside the year once a film is
  marked, which jumps when a mark is set. _ADR:_ new ADR A.
- **D3: one mark, by precedence** (R4), over a row of marks, which doesn't fit 138px beside five stars. _ADR:_ new ADR A.
- **D4: lists leave out the marks all their films share, by list and not by filter** (R5), over every mark everywhere,
  which repeats the page on every card, and over leaving out by the active filter, which changes a film's mark when a
  filter is pressed. _ADR:_ new ADR A.
- **D5: the title in a tooltip above the poster, with a first wait and then none** (R8, R9), over the title under the
  poster, which is D1's 128px block; over no wait, which flashes a title at every poster a pointer crosses; and over a
  wait on every title, which slows a visitor who has shown they want titles. _ADR:_ new ADR A.
- **D6: no title control for signed-out touch visitors** (R10), over a menu button on signed-out cards, which would offer
  only controls they can't use. _ADR:_ new ADR A.
- **D7: the outline and the zoom under the pointer** (R2), over the zoom alone, which shows nothing when the device asks
  for reduced motion, and over the outline alone, which drops the movement the card has today. Both stand in for the
  card's background change and accent line, which go with the card's surface. _ADR:_ new ADR A.
- **D8: one icon set, outlined and filled** (R11), over today's icons with a check beside them, which show a mark's state
  twice. _ADR:_ new ADR A.
- **D9: the list action in the corner, and the grid's number field removed** (R12), over the list action in the bar,
  which makes the bar two rows on a Watchlist grid card. A film then joins Next Up at its end. _ADR:_ new ADR A, which
  supersedes in part ADR-056 (the number field on a Watchlist grid card).
- **D10: a quiet round touch button** (R13), over today's 32px square on the `popover` surface, which covers more of the
  poster and draws more of the eye. _ADR:_ new ADR A.
- **D11: the touch menu's marks in one row, staying open** (R14), over today's list with checks, and the same list with
  filled icons, both taller. _ADR:_ new ADR A.
- **D12: a badge that becomes the field** (R16), over a field on every card, the largest thing on the poster, and over a
  number to read, changed only in Arrange, which makes ordering one film take a dialog. _ADR:_ new ADR A, which
  supersedes in part ADR-056 (the number always open on Next Up's cards).
- **D13: the arrangement sets the size** (R17), over one size everywhere, 189px, which makes a list chosen by hand look
  like everything under it; over larger cards, 230px, which show fewer films on every screen; and over smaller cards in
  Explore only, which change the same kind of grid between pages. _ADR:_ new ADR A.
- **D14: Home's calculation with a target for each arrangement** (R18 to R20), over the personal pages' two rules used
  everywhere, which keep a row's cards large on tablets (229px at 768px, 228px at 1024px), grow Home's rows to match,
  and give a 320px phone one column. It changes the personal pages below 1280px. _ADR:_ new ADR A, which supersedes in
  part ADR-050 (the personal grids' 150px minimum, and the catalog grid keeping its layout) and ADR-056 (how many cards
  an ordered row shows).
- **D15: one space for every page's cards** (R21), over Explore's and Search's second padding, which makes their cards
  narrower than the rule gives. _ADR:_ new ADR A.
- **D16: computed row heights that follow the width** (R23), over measuring rendered cards, which ADR-048 set aside for
  the catalog. _ADR:_ new ADR A, which keeps ADR-048's computed heights.
- **D17: the Library's date only under its sort, as the date alone** (R7), over a line reserved on every Library card,
  which makes its cards taller than every other, and over the label and the date, which overflow the narrower cards.
  _ADR:_ new ADR A.
- **D18: the title on the placeholder for a missing poster** (R6), over today's "No Image", which leaves a card with no
  title line unnamed to anyone looking at it. _ADR:_ new ADR A.
- **D19: cards 16px apart across and 20px down, a grid's last row starting at the left** (R22), over a centered last
  row, as Explore and Search have today while the personal grids start theirs at the left. The 20px down keeps the line,
  which has no card edge under it, apart from the next row's posters. _ADR:_ new ADR A.
- **D20: focus on Home follows the film that left** (R15), as the personal pages do, over leaving focus where it lands.
  _ADR:_ new ADR A.
- **D21: the still behind a text panel** (R25 to R27), over today's card, a lot of screen for a short description; over
  a wide first card in the row; and over no large card. The still gives the space something to show. _ADR:_ new ADR B,
  which supersedes in part ADR-046 (the watchlist's first film always shown large).
- **D22: the still's path stored on the server** (R30), over reading the film's details when Home opens, which needs no
  column but makes the card wait for a second read on a visit without those details cached. It revisits ADR-046's
  reason for not storing stills, which was weighed for the hero alone. _ADR:_ new ADR B, which extends ADR-026's stored
  fields.
- **D23: a failed still keeps the card, a missing one gives way** (R29), over giving way in both cases, which moves the
  page and takes focus with it. _ADR:_ new ADR B.
- **D24: the still's image by layout and density** (R28): `w1280`, and the original only in the wide layout on dense
  screens, over `HeroArtwork`'s rule today, which sends every 2x phone the original, several times the size, and over
  `w1280` everywhere, which softens on a wide, dense screen. _ADR:_ new ADR B.
- **D25: `HeroArtwork`'s sources as one input with a value per use** (R28), over a second input for the card. _ADR:_
  `none`, tactical.
- **D26: the policy's list** (R31). _ADR:_ `none`; it corrects a text ADR-052 already publishes.
- **D27: the tests** (R32 to R37). _ADR:_ `none`, tactical.
- **D28: no overview on the large card** (R26), over two lines of it, with which the panel as built had its top 25% to
  37% of the way down the card, over much of the still, and which repeat the film's page. _ADR:_ new ADR B.
- **D29: the title sets the panel's width** (R25, R26): its lines balanced, the panel measured to the widest of them,
  the label and the year with the runtime, laid out in the full 500px each time its text changes, the full 500px kept
  when balancing in the narrowed panel would add a line, and at most two genres, taken in order while each fits whole.
  Over a 500px panel, which leaves a short title in empty space; over CSS's fit to the text alone, which keeps the room
  offered once the title wraps; over measuring at the panel's current width, which keeps a previous film's narrow panel;
  over plain wrapping, which keeps its breaks when narrowed but leaves a two-line title's first line long and its panel
  near the full width; over cutting the genres with an ellipsis, or clipping those that overflow, which can show part of
  one and keeps hidden ones in the link's name; and over shortened genre names ("Sci-Fi"), which would name a genre
  differently from the filters and the film page. _ADR:_ new ADR B.
- **D30: the labels "Next up" and "Latest addition"** (R27), over "Next up on your watchlist" and "On your watchlist",
  which repeat the section's heading and widen the panel. _ADR:_ `none`, tactical: wording.
- **D31: the film page's bar takes the new icons in the film page's redesign** (R11), over this work switching them,
  since the redesign is reworking that bar. _ADR:_ `none`; it moves a change between two pieces of work and meets none
  of the five criteria, and ADR A's icon set stands.
- **D32: a title too long for the large card gives way at its top, inside its own box** (R26), over the panel's
  overflow, which gives up the padding above the label first and then the label, and with it whether the film is next
  up. _ADR:_ `none`, tactical: a layout rule inside D21's panel.
- **D33: a title with no room above or below its poster slides over it** (R8), over a title cut at the window's edge,
  which breaks R8's "never cut". It covers part of the poster and its controls while open. _ADR:_ new ADR A.
- **D34: keyboard focus keeps a title the pointer leaves** (R8), over closing it 150 ms after the pointer leaves, as a
  title the pointer opened closes, which takes the title from a keyboard visitor whose focus is still on its poster.
  _ADR:_ `none`, tactical: a close rule inside D5's tooltip.
- **D35: a poster or a control that comes under a resting pointer opens nothing** (R9), over the library reading the
  browser's report that the pointer arrived, which opens a title or a control's name at once after another, closing
  the title keyboard focus holds, and reopens a title Escape closed over its poster. _ADR:_ `none`, tactical: a rule
  inside D5's tooltip.
- **D36: focus lost with a film when Home's watchlist can't load goes to its Retry** (R15), over leaving it on the
  page, which strands a keyboard visitor. _ADR:_ `none`, tactical: a step in D20's focus rule.
- **D37: a title of the widest letters at full length may run past a very short window** (R8), over widening a title
  too tall for the window, a new rule for every long title, when the 255-character title in ordinary capitals is 156px
  tall and fits a 340px window. The widest is 348px tall at the title's 288px width: held 8px from the window's top, its
  box ends at 356px, and in a 340px window its last line ends 9px past the edge. _ADR:_ `none`, tactical: a limit of
  D33.
- **D38: the card alone opens and closes its title** (R8, R9), over the card answering the library's opening, which
  read a pointer arriving as content moved as the visitor's intent, and over the card's own rule that closed a title on
  a scroll by what opened it. The library places and draws the title, keeps one tooltip at a time, and asks to close a
  title on Escape, as another tooltip opens and on pointer lock, which the card grants; the card opens and closes it
  from the pointer's moves, keyboard focus, a press and scrolling, reading at each event what holds the title, and a
  title that shows ends any other card's wait. The pointer opens no title while a mouse button is held down, since one
  opening over its poster would take the click; keyboard focus returning to a poster during a press still opens one, a
  case too unlikely to guard. A field being edited takes Escape on the document before any tooltip can stop it (R16).
  _ADR:_ `none`, tactical: how the card drives D5's tooltip; ADR-061 states only the behavior, which holds.
- **D39: Home shows the focus it moves, keeps or returns** (R15), over leaving it where the change put it, under the
  sticky header or out of the row, where a keyboard visitor can't see it (WCAG 2.4.11). Its links and buttons take
  the film page's margins (`theme/scroll-margin.ts`), so one scrolled into view, by focus or the section's reveal, shows
  its whole focus ring, below the header and above the window's foot. Home's main heading, hidden on a return (ADR-046),
  shows over the page's top while keyboard focus is on it, as a skip link does, without pushing the content down. The
  heading, greeting or hidden, takes the same margins, so a page scrolled past it, or only far enough to put it
  behind the header, scrolls up until it shows. Focus a click leaves there keeps it hidden. _ADR:_ `none`, tactical: a
  step in D20's focus rule; ADR-046's heading stays hidden at rest.
- **D40: a card's controls show below the sticky header as they take focus** (R12, R16), over leaving them where the
  browser finds them already in the window: this work puts controls at the poster's top, where the header can hide two
  keyboard stops in a row. The card sets the film page's margins on its link and controls, so every list has them.
  Firefox doesn't scroll to a focused poster while much of it shows, margins or not; the poster is in view either way,
  so no script moves it. _ADR:_ `none`, tactical: D39's rule, applied to the card.

**ADRs this work delivers:**

- **A:** "Show films as posters with one line under them", recording D1 to D20 and D33 with their alternatives. It
  supersedes in part ADR-042 (on cards, the score's outline and its filled chip for few votes; and gold for star icons
  only), ADR-050 and ADR-056 as D9, D12 and D14 say. ADR-048's one fixed height for every card stands, at a new value, and
  so do its controls, their one solid bar and the touch menu's visible trigger.
- **B:** "Lead Home's watchlist with the film's still", recording D21 to D24, D28 and D29. It supersedes in part
  ADR-046 and extends ADR-026.

## 9. Success Criteria

### Implemented

1. **The line.** In `card-layout.spec.ts` at 138px, a card with a four-digit year, five stars and a 10.0 score, and one
   with no year, keep the year, the mark and the score inside the line and apart, and each card is its width × 1.5 +
   28px tall: signed in, in Chromium, and once each in WebKit and Firefox. (R1, R3, R32)
2. **Two across on a phone, one space for every page.** At 390px, Explore shows two cards across, both wholly inside the
   window, and every grid on the personal pages shows two. At 1280px, Explore's cards are as wide as the Library's grid
   cards, seven across, at the width the shared function gives for the page's content width. (R18 to R21, R34)
3. **One rule.** Tests of the shared function give every size in R20's table, for 768px of space four 180px grid cards,
   for 138px of row space one card alone, and for 120px one 138px card. Explore, Search, the Library, the Watchlist,
   Next Up, Favorites and Home's rows all take their widths from it; no other function sets a card's width. (R18 to R20,
   R24)
4. **Resizing.** After a resize that keeps the number across, Explore's rows are one card and one gap apart and the
   grid's height matches; `back-to-results.spec.ts` restores a position within the first response and past it. (R23,
   R33)
5. **Marks.** Tests show R4's order, each list leaving out its marks with a filter on, the bookmark on an unrated film
   wanted again in the Library and in Favorites, and a signed-out card with none. `list-order.spec.ts` shows a heart on
   the Library's liked film; `tracking-journey.spec.ts` shows a rated film's stars alone. (R4, R5, R33)
6. [~] **The title.** In the browser check, a title opens above its poster after 1.5 seconds on hover, at once on the
   next poster, at once after a control's name and on keyboard focus; it stays open with the pointer on it as focus
   moves to something with no tooltip, gives way to the next poster's title when focus moves there, the first gone by
   the end of its fade, and closes on Escape. A pointer that spends more than 150 ms between leaving a poster and
   reaching its title keeps the title open. A Tab that scrolls Explore's page, and the first Tab onto a Next Up card out
   of view, leave the title open once the scrolling stops. Component tests show the wait back after a second off the
   cards, and a title opened by the pointer closing on scroll, after a keyboard visit too. (R8, R9)
   _Replaced by 20, by what holds a title rather than what opened it (amendment of 2026-12-18)._
7. **No poster.** Tests show the title on the placeholder for a film with no poster and for one whose poster fails, a
   new path for the same film, and nothing else changed, loading on the same card after a failure, and "No Image" kept
   elsewhere. (R6)
8. [~] **Controls.** Tests show the three icon pairs (Watched, Like, Watchlist) on and off, the lock in Watched's place
   when it is locked, and Log's icon, in the hover controls, the touch menu and `FilmPanel`; the list action in the
   corner; no number field on a Watchlist grid card; a film added there joining the end of Next Up; the touch menu's
   row, staying open after a mark and closing after Log and the list action; and the lock's reason shown only once
   Watched is pressed. Once both this work and the film page's redesign are in, the redesign's 360px check
   (`phone-width.spec.ts`) passes with the new icons in `FilmPanel`. (R11 to R14)
   _Replaced by 18, without `FilmPanel`, whose icons the film page's redesign changes (amendment of 2026-12-14)._
9. **Touch targets.** In `card-touch.spec.ts`, the touch button, the badge, the open field and each item of the open
   menu answer in at least 48px by 48px, and in `card-layout.spec.ts` the hover controls stay at least 24px, inside the
   poster and apart. (R12 to R14, R16, R32)
10. **Next Up's number.** By pointer, keyboard and touch, pressing a badge opens the field within the press's own event
    with its number selected; typing a place and Enter moves the film and returns focus to its badge; Escape changes
    nothing; a visitor who tabs on keeps their place. (R16, R33)
11. **Focus when a film leaves.** Tests show Home moving focus to the next card, to the large card's link, to the first
    film's link when none of those shown remain, and to its heading, after a mark and after Log in both orders of close
    and refresh, following a film that moves between the row and the large card, with focus or while its Log dialog is
    open, and leaving it where a visitor moved it. The personal pages' focus tests pass, with the menu now staying open.
    (R15)
12. [~] **Home's large card.** In a browser spec with a stand-in still, the card shows the still behind its panel with the
    right label and the panel's title uncut. By its `currentSrc`, the still is the `w1280` image at 1280px on a 1x
    screen and at 390px on a 3x screen, and the original at 1280px on a 2x screen. At 390px a title that fits only by
    taking the overview's lines shows whole. Component tests show Home's hero with the sources it has today, the
    ordinary card for a film with no still, the plain field for a still that fails, and after a failure a new path for
    the same film, with nothing else changed, and the next film's still, each loading on that same card. (R25 to R29,
    R35)
    _Replaced by 19, with the panel's new contents and width (amendment of 2026-12-14)._
13. **The stored still.** Server tests show the migration, the 255-character bound, each writer storing `backdrop_path`,
    and both list builders returning it; the generated types carry it. (R30, R37)
14. **The Library's date.** In `library.spec.ts`, under the Last watched sort, a narrow card shows the date alone inside
    the card with "Last watched" in its accessible name; under another sort no card has the line. (R7, R33)
15. **Accessibility.** The browser specs' scans pass with no new baseline entry, in both color modes where they run
    both. A component test holds the large card's panel text at 4.5:1 or more over black and over white in every
    palette. (R26, § 6, § 7)
16. **Documents.** The two ADRs are among the numbered ADRs; the privacy policy lists the still with a new effective
    date; the three accounts of browser coverage describe the new checks; the color token strategy lists `on-backdrop`;
    and R38's search of the strategies, the reference documents, the theme's comments and its development page finds no
    passage still describing the old card's score, links or surface. (R31, R38)

### Proven live

17. **On staging after the merge,** at 1280px and on a phone: Explore, the Watchlist and the Library show the card sizes
    in R20; Home's watchlist leads with the still of a real film known to have one on TMDB, after that film has been
    opened or refreshed and Home is reloaded; a poster's title opens on hover at 1280px; and on the phone, the touch
    menu shows the film's title and year. The privacy policy there gives the date of the merge. (R20, R25 to R31)

### Implemented, replacing criteria 6, 8 and 12

18. **Controls.** Tests show the three icon pairs (Watched, Like, Watchlist) on and off, the lock in Watched's place when
    it is locked, and Log's icon, in the hover controls and the touch menu; the list action in the corner; no number
    field on a Watchlist grid card; a film added there joining the end of Next Up; the touch menu's row, staying open
    after a mark and closing after Log and the list action; and the lock's reason shown only once Watched is pressed.
    (R11 to R14)
19. **Home's large card.** In a browser spec with a stand-in still, the card shows the still behind its panel with the
    right label, the title uncut and no overview. By its `currentSrc`, the still is the `w1280` image at 1280px on a 1x
    screen and at 390px on a 3x screen, and the original at 1280px on a 2x screen. At 1280px, for a title on one line,
    one that wraps, and one whose lines wrap differently once the panel narrows, the panel is as wide as the widest of
    the title's lines as they wrap in the full 500px, the label, and the year with the runtime, with its padding; a
    title whose balanced lines would gain a line in the narrowed panel keeps the panel at 500px and shows whole; on one
    card, a short title followed by a long one, and the reverse, ends with the panel a fresh card gives it. A genre that
    fits shows, one that doesn't is absent, not cut, a first genre too wide for a film with no year or runtime leaves no
    facts line, and the link's name holds only the genres shown. At 1280px and at 390px, for the longest title that fits
    and the first that doesn't, one of them short with long words, the label and the facts line show whole inside the
    panel's padding, and the title that doesn't fit loses only its top lines; at 1280px, a film with no facts line holds
    one line more. Component tests show both labels, at most two genres, Home's hero with the sources it has today, the
    ordinary card for a film with no still, the plain field for a still that fails, and after a failure a new path for
    the same film, with nothing else changed, and the next film's still, each loading on that same card. (R25 to R29,
    R35)
20. **The title.** In the browser check, a title opens above its poster after 1.5 seconds on hover, at once on the
    next poster, at once after a control's name and on keyboard focus; it stays open with the pointer on it as focus
    moves to something with no tooltip, gives way to the next poster's title when focus moves there, the first gone by
    the end of its fade, and closes on Escape. A pointer that spends more than 150 ms between leaving a poster and
    reaching its title keeps the title open. A Tab that scrolls Explore's page, and the first Tab onto a Next Up card
    out of view, leave the title open once the scrolling stops. Component tests show the wait back after a second off
    the cards; a title only the pointer holds closing on scroll, one it reopened after a keyboard visit included; a
    title keyboard focus holds staying open through a scroll; and a title that opens ending another poster's wait.
    (R8, R9)

## 10. Open Questions

None.

## Amendments

- **2026-12-14, the large card's panel and the film page's icons:** A look at twelve real stills at 1280px and 390px
  kept the default crop, and showed the panel covering too much of them: as built, its top sat 25% to 37% of the way
  down the card. The panel drops the overview. The title now sets the panel's width: its lines balanced, the panel
  measured to the widest in the full 500px, at most two genres, each shown whole where it fits, and the labels shortened
  to "Next up" and "Latest addition", with less padding above and below (R25 to R27, R35, D28 to D30). Goal 2's
  exception for a title too long for the card covers the wide layout too: such a title loses its top lines, while the
  label, the facts line and the padding stay (D32). The film page's bar takes the new icons in the film page's redesign,
  which is reworking it, so R11, the non-goals and § 6 leave `FilmPanel` out (D31). Criteria 8 and 12 are replaced by 18
  and 19 (Owner, 2026-12-11 and 2026-12-14).
- **2026-12-16, a title with no room above or below its poster:** A 255-character title in capitals, in a window 460px
  high, opened partly past the window's top, against R8's "never cut". Such a title now slides over its poster and shows
  whole. While open it covers part of the poster: in a window 340px high, the hover bar, so a press on Review or log
  reaches the title. Escape closes it, and the keyboard reaches every control. Accepted over a title cut at the
  window's edge: a title with no room on either side has to cover part of its poster to show whole (R8, D33; Owner,
  2026-12-15 and 2026-12-16).
- **2026-12-16, the large card measures again on any change of its size:** A resize across 1024px that kept the card's
  width changed its height and the panel's rules, and in WebKit and Firefox the panel kept the other layout's width and
  genres. § 6's account of when the panel measures now says the card's size rather than its width; the design is
  unchanged (code review; Owner, 2026-12-16).
- **2026-12-17, keyboard focus keeps a title the pointer leaves:** R8 said a title closes 150 ms after the pointer leaves
  its poster and title, while the card keeps one keyboard focus holds, in either order of pointer and focus, as the
  code review's fixes made it. R8 now states the exception, and D34 records it (code review; Owner, 2026-12-16 and
  2026-12-17).
- **2026-12-17, a poster or a control that comes under a resting pointer opens nothing:** A Tab that scrolled another
  poster under a resting mouse opened that poster's title and closed the one keyboard focus held, and Escape on a title
  covering its poster reopened it under a resting pointer. R9 now says nothing opens until the pointer moves, and D35
  records it (code review; Owner, 2026-12-17).
- **2026-12-17, Home's Retry takes focus lost with a film:** A save whose refresh failed left Home's focus on the page.
  R15 now sends it to the section's Retry, and D36 records it (code review; Owner, 2026-12-17).
- **2026-12-17, the longest titles in a very short window:** A title of 255 of the widest capitals is 348px tall; held
  8px from the top of a 340px window, its last line ends 9px past the edge. R8 and Goal 2 state the limit, accepted
  over widening long titles, and D37 records it (code review; Owner, 2026-12-17).
- **2026-12-17, the card alone opens and closes its title:** The library opened and closed titles from events that
  weren't the visitor's: a mouse resting since the page loaded displaced a keyboard title as Tab scrolled, Tab closed a
  title already open under the pointer as it scrolled into view, and Escape over a title or a control's name left a
  Next Up number's edit to be saved. R8 now closes a title on a scroll by what holds it rather than what opened it; R9
  counts only the pointer's moves, away from where it was first seen, a mouse resting since the page loaded included,
  and no longer lets the app's other tooltips shorten the wait; R16 cancels the edit with the same Escape. R36 names
  the test for a pointer first seen on a poster.
  D38 records it (code review; Owner, 2026-12-17).
- **2026-12-17, Home's focus in view:** Focus Home's watchlist moved or returned could land under the sticky header
  after the lead left or a refresh failed, and a refresh after Log closed could move the focused opener out of the
  row. R15 now shows that focus inside the row and clear of the header, and D39 records it (code review; Owner,
  2026-12-17).
- **2026-12-18, the fix check and the amendments' review:** A hover's wait could open its title over a keyboard
  title opened after the wait began, Home's hidden heading took focus unseen as the last film left, a change of lead
  could move a focused film out of view, and the title's success criterion still went by what opened a title. R8 ends
  another poster's wait when a title shows; R15 and D39 show the heading while keyboard focus is on it (the Owner's
  choice over any focus, since a click would leave it shown) and reveal a control the large card's coming or going
  moves; D38 names the closes the library still asks for; R32 moves the touch checks to
  their own spec and names a row narrower than a card; R34 names the new Home checks; criterion 6 gives way to 20 (code
  review; Owner, 2026-12-18).
- **2026-12-18, the second fix check:** The documents said more than the work did. D39 says the hidden heading covers
  the page's top without pushing the content down, and that a scrolled page scrolls up to it; R32 says no spec covers a
  row narrower than a card; criterion 9 names the spec each of its checks is in (code review; Owner, 2026-12-18).
- **2026-12-18, the film page's margins on Home:** The film page brought margins that leave room for a control's focus
  ring. Home's watchlist and a film section's Retry stopped at the header's edge, which hid part of the ring. D39 takes
  the shared margins, and R34's steps check the whole ring (the merge of `main`; Owner, 2026-12-18).
- **2026-12-18, the last review pass:** The header could hide the controls at a poster's top as Tab reached them, a
  press on a second badge was lost as the first edit moved its film, the badge's focus ring could vanish on its poster,
  Home's heading took focus behind the header on a page scrolled a little, and a title reopening during a press could
  take the click. D40 and R12 show a card's focus below the header; R16 opens the field as a mouse button goes down and
  gives the ring a halo; D39's margins take in Home's heading; R8 and D38 open no title while a mouse button is held.
  R32, R34 and R36 name the checks (code review; Owner, 2026-12-18).
- **2026-12-18, the last fix check:** A press on the number of a card the row's edge cuts opened its field, but where
  that press ended an edit moving another film past the card, the row scrolled to the card's old place and took the
  field out of sight. R16 shows the card at its new place. R8, D38 and R36 hold the pointer alone to the rule on a held
  button. R32 and R36 name the checks (code review; Owner, 2026-12-18).
