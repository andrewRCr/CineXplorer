# Draft: Film Cards

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-10

**Purpose:** Make the film card mostly poster: one thin line under it, controls that cover less of it, and one rule for
its size on every page. With it, Home's large watchlist card shows the film's still in place of a block of text.

---

## Problem / Motivation

The film card (`MovieCard`, `frontend/src/components/movie/MovieCard.tsx`) is how every list in the app shows a film:
Explore, Search, the Watchlist, the Library and Home's rows. Four things weigh on it.

- **The text block is large and mostly empty.** Every card reserves 128px under its poster (`CARD_TEXT_HEIGHT`): two
  title lines, a line for the year, the score and the watched mark, and a line for the visitor's stars, which is blank
  for a film they haven't rated. The title is usually on the poster already.
- **The controls cover the poster.** On a phone, a Next Up card carries a 44px number field (`MoviePlaceInput`) and a
  32px menu button (`MovieCardActions`), together half the top edge of a 152px card. On desktop, hovering a film in
  the Watchlist's grid opens two stacked rows of controls.
- **The touch menu says things twice.** A mark that is on shows a check in one column and its icon in another, and the
  icon looks the same on or off.
- **Cards have three sizes with no rule behind them.** At a 1280px window, Explore and Search draw 194px cards in
  fixed columns (`VirtualizedMovieGrid`), the personal grids 160px (`libraryColumnCount`), and rows 189px
  (`orderedMovieRowLayout`, `posterRowLayout`). The fixed columns also leave a 390px phone with one column in Explore,
  and empty space on both sides of it.

Home's large card (`LargeFilmCard`) has a related problem. It leads the watchlist section with a 320px-tall box that
holds a poster, a few facts and the overview: a lot of screen for a short description.

These are the first screens a new visitor sees, so they matter before launch.

**It worked when**, at a 1280px window, Explore and the personal grids all show seven 160px cards across and every row
six 189px cards; when a 390px phone shows two cards across in every grid, Explore included; when every card is its
poster and one 28px line, whose year, mark and score never overlap or wrap on a card as narrow as 138px; when a visitor
with a pointer or a keyboard, or signed in on a device whose main input is touch, can read any film's title without
opening it, and a film with no poster prints it for everyone; when Next Up can still be ordered by typing a number, by
keyboard and by touch; and when Home's watchlist leads with the first film's still.

## Alternatives

Compared in the Film Card Study design reference (2026-12-08 to 2026-12-10), a working mock of the Watchlist, the
Library, Explore and Home at desktop and phone width, after a survey of how ten film and streaming products build
their cards. The survey found that products commonly keep a shortcut on the card and the rest in a menu or on the film's
page, and that ordered lists show a position rather than a number field. It settled little about spacing.

**Under the poster.**

- **Today's 128px block:** the problem above.
- **Two title lines in an 88px block:** saves 40px, still repeats the poster, and has room for a rating only as a star
  and a number.
- **The poster alone, with the title on hover, as Letterboxd does:** the cleanest. But a phone has no hover, so the
  year, the score and the visitor's own rating would show nowhere while browsing.
- **A thin line with no title (chosen):** 28px. Without side padding or an outline around the score, the year, five
  12px stars and the score need about 135px, so they fit the narrowest card, 138px.

**Where the score sits in that line.**

- **Beside the year, the visitor's mark at the right:** the right side is empty on every film they haven't marked.
- **At the right until there is a mark, then beside the year:** balanced, but the score changes place from card to
  card, and jumps when a film is marked.
- **Always at the right, the mark between (chosen):** balanced either way, and nothing moves.

**Card size.**

- **One size everywhere, 189px:** simple, but a list picked by hand looks like everything below it.
- **Larger cards, 230px:** rejected; fewer films on every screen.
- **Smaller cards in Explore only:** the same kind of grid then changes size between pages.
- **By arrangement (chosen):** larger in a row, smaller in a grid, whatever the page.

**How the width sets the number of cards.** Two ways give the chosen sizes at 1280px.

- **The personal pages' two rules, used everywhere** (`libraryColumnCount`, and one card fewer in a row): the smaller
  change. But on tablets a row's cards stay large (229px at a 768px window, 228px at 1024px), Home's rows would grow to
  match, and a 320px phone gets one column.
- **Home's rule, with a target for each arrangement (chosen):** one function in place of four, and cards stay near
  their target at every width. It changes the personal pages on tablets (see Size).

**Next Up's number.**

- **A field on every card (today):** always ready, and the largest thing on the poster.
- **A number to read, changed only in Arrange:** the lightest, but ordering one film then takes a dialog.
- **A small badge that becomes the field when pressed (chosen).**

**The touch menu.** Today's list, the same list with filled icons in place of checks, or the marks in one row
(chosen): the row is the shortest, and the icon alone says what is on.

**Home's large card.** Today's card; a wide first card in the row; no large card; or the film's still behind a small
text panel (chosen), which gives the space something to show.

## Decisions

### Resolved

Settled 2026-12-08 to 2026-12-10. Each group ends with its ADR disposition.

#### The card

1. **A poster and one line.** The card has no background, shadow or accent line of its own: its poster, with 8px
   corners, sits on the page. Under it is one line, 28px in all, the same on every card: 8px of space, then 20px of
   text. A 160px card is 268px tall.
    - Under the pointer the poster grows 5% inside its frame, as today, and the frame gains a 2px outline in the accent
      color of today's line (`tertiary`). The outline is drawn just inside the frame's edge, where a row that scrolls
      can't cut it off, and doesn't grow with the poster. A visitor whose device asks for reduced motion gets the
      outline without the growth. Keyboard focus keeps the app's focus ring.
2. **The line** holds the year at the left, TMDB's score at the right and the visitor's one mark centered in the space
   between them. With no mark, the middle is empty and the other two stay where they are.
    - The score keeps its colored dot and number (`MovieUserScore`) without the outline. A film with too few votes
      shows the dash it shows today, without the filled chip. The film page's larger score is unchanged.
    - A film with no release date shows a dash in the year's place, whose accessible name is "Year unknown". Those two
      words, which the card prints today, don't fit beside five stars.
3. **One mark.** The first of these that is true, all in the stars' gold (`imdb-gold`):

    | Order | When | Mark |
    | --- | --- | --- |
    | 1 | Rated | Their stars (`RatingStars`), at 12px |
    | 2 | Liked | A filled heart |
    | 3 | Watched | A filled eye |
    | 4 | On the watchlist | A filled bookmark |

    - The database already requires a rated or liked film to be watched (`user_movie_rating_watched` and
      `user_movie_liked_watched` on `UserMovieData`), so stars or a heart hide nothing by replacing the eye.
    - A like on a rated film, and the watchlist on a film already seen, don't show in the line. The controls show both.
4. **A list leaves out the marks all its films share.** They would repeat what the page says on every card.

    | List | Leaves out | So a mark there means |
    | --- | --- | --- |
    | Next Up, the Watchlist's grid, Home's watchlist row | Bookmark | Already seen, and wanted again |
    | The Library's grid | Eye | Rated or liked |
    | Favorites | Heart and eye | Rated |

    The list that draws the cards tells them what to leave out. Its filters don't change that, so a film keeps its mark
    when a visitor filters: with the Library's Liked filter on, a liked film without a rating still shows its heart.
    Explore, Search and Home's other rows leave out nothing. A signed-out visitor's cards have no marks.
5. **The title shows on demand.**
    - With a pointer over the poster, or keyboard focus on its link, the full title opens in the app's tooltip
      (`Tooltip`) above the poster, pointing at it, so it covers the space between rows and not the film. It wraps and
      is never cut. Where there is no room above, it opens below. Its text is 12px, and it fades in and out over 200 ms.
      It stays open while the pointer is on it, as WCAG 1.4.13 asks of content shown on hover (the library's
      `interactive` setting), including when keyboard focus then leaves the poster, and Escape closes it. The app's
      other tooltips keep their size and timing.
    - The first title waits until the pointer has rested on a poster for 1.5 seconds, so crossing a page shows nothing.
      Once a title or the name of a card's control has shown, each title opens as soon as the pointer reaches its
      poster, until the pointer has been off the cards for 1 second; then the wait is back. Keyboard focus opens a title
      at once, on every device, whatever its main input, including on a card out of view that draws only its poster
      until that focus arrives (`posterOnly`). The cards keep this state themselves and set the tooltip's delay from it,
      since the library behind `Tooltip` remembers for only 150 ms. Within that time of any other tooltip in the app, a
      title also opens at once. Accepted.
    - One tooltip shows at a time: over a control, the control's own name shows in place of the title.
    - By touch, a signed-in visitor's card menu opens with the title and year. A signed-out visitor has no menu
      (ADR-048), so on a touch screen the poster carries the title and a tap opens the film. A menu button on
      signed-out cards was the alternative; it would offer only controls they can't use.
    - For a pointer or a touch, the device's main input decides which of these a visitor gets, as it decides the
      controls (ADR-048). On a laptop with a touch screen that is the pointer, so a tap on a poster opens the film
      without showing its title first. Accepted: the pointer is there to show it.
    - The poster's link is named for the film, as today, so a screen reader hears the title on every card.
6. **No poster.** A film without a poster, or whose poster fails to load, shows its title on the placeholder's plain
   field, where the card prints "No Image" today (`PosterPlaceholder`). Other places that use the placeholder keep it.
7. **The Library's date.** Today every Library card has a second line for "Last watched" and the date, reserved even
   when it is empty (`cellFooter` in `LibraryGrid`). It shows only while the Library is sorted by Last watched, where it
   explains the order, and there it shows the date alone. The sort names it, and the accessible name keeps "Last
   watched". With that label the line is about 157px at 12px and doesn't wrap, wider than a 144px or 147px card.
   Otherwise the Library's cards match every other card, and the date is on the film's page and in History.

_ADR disposition, 1 to 7: a new ADR, "Show films as posters with one line under them", which records the alternatives
above. It supersedes in part ADR-042 (on cards, the score's outline and the filled chip for few votes; and gold for
star icons only). ADR-048's one fixed height for every card stands, at a new value._

#### The controls

Which controls a card has, who sees them and the choice between hover controls and a menu by the pointer's ability to
hover all stand (ADR-048). What changes is how they look and where they sit.

1. **One set of icons, outlined when off and filled when on:** an eye for Watched, a heart for Like and a bookmark for
   Watchlist, from the Remix set the app already draws its watchlist icon from. Today's eye and heart (Lucide) have no
   filled form, and today's two watchlist icons are different drawings.
    - The hover controls, the menu, the card's mark and the film page's bar (`FilmPanel`) all use them.
    - A Watched mark that can't be turned off keeps its lock icon (`isWatchedLocked`).
2. **Hover controls.** Watched, Like, Watchlist and Review or log stay in one bar at the poster's foot. The list
   action moves out of that bar to the poster's top right corner: a plus to add a film to Next Up, an X to take one out
   of Next Up or Favorites.
    - The number field a Watchlist grid card shows on hover goes. A film added from its card joins the end of Next Up,
      and its number is changed there. This also removes the code that keeps a typed number and the add button from
      saving twice (`hasPendingNumberedJoin`, and the press tracking in `MovieCardActions`).
3. **The touch button** is a 28px round button with three dots on a dark, see-through backing, in the poster's top right
   corner. It answers touches in a 48px square from that corner, the project's minimum for touch.
4. **The touch menu** opens from that button. From the top it has the film's title and year; Watched, Like, Watchlist
   and Log in one row, each an icon over its name; and, on a card that has one, the list action with its plus or X.
    - A mark fills in when pressed and the menu stays open, so a visitor can see the change and set another. The list
      action and Log close it. Each item is at least 48px in both directions.
    - When a mark takes the film out of the list being shown, the menu closes with its card. On the Watchlist and the
      Library focus then moves as it does today: to the same control on the next film, or the one before it
      (`neighborAfterRemoval`), and from a menu to that card's menu button (`describeMovieListControl`). With no film
      left, it goes to that list's add button, or its field if open, or, when the page is empty, to the page's heading
      (ADR-056).
    - Home's watchlist has no such step today and gains it. Whenever the film that had focus, or that opened a dialog,
      leaves the list, focus moves in the same way, whatever removed it, if focus is still on that film or was lost with
      it. A visitor who has moved on keeps their place, the same film in another of Home's sections included. If the
      film that gets focus now leads as the large card, focus goes to its link. If no film is left, the section goes,
      and focus moves to Home's main heading. After a save in Log's dialog, focus moves once the dialog has closed,
      whether the list refreshes before that or after.
    - It stays a menu to assistive technology: the marks are checkable items, and the arrow keys walk the items in the
      order they are read. Log's accessible name stays "Review or log", which is too long to print under an icon.
    - The reason a Watched mark is locked shows under the row once that mark is pressed, as it does on the film page.
      Today it always shows, which on the Library would be nearly every film.
5. **Next Up's number** is a 24px badge in the poster's top left corner. Pressing it, by pointer, touch or keyboard,
   puts today's field in its place, focused with the number selected, and on a phone opens the keypad in the same tap.
    - The field follows today's rules (`MoviePlaceInput`): Enter or leaving it moves the film, a number past the end
      puts it last, and anything that isn't a place, or Escape, changes nothing. The badge then returns, with focus on
      it unless the visitor moved on.
    - The badge is a button whose name gives the film, the list and the place. By touch it answers in a 48px square from
      its corner, and so does the field while it is open; today's field is 44px by 36px.
    - Favorites' cards have no number, as today. Arrange keeps its number fields, handles and dragging.

_ADR disposition, 1 to 5: covered by the new ADR above. It supersedes in part ADR-056 (the number always open on Next
Up's cards, and the number field on a Watchlist grid card). ADR-048's controls, their one solid bar and the menu's
visible trigger stand._

#### Size

1. **The arrangement sets the size, never the page.** A row is a short, chosen set that scrolls sideways. A grid is
   everything in a collection, and wraps.

    | | Row | Grid |
    | --- | --- | --- |
    | Now | Next Up, Favorites, Home's rows | Explore, Search, the Library, the Watchlist's grid |
    | Later, if built | Similar films | A person's films, custom lists |

2. **One rule with two targets.** A row aims for 194px cards and a grid for 160px. The number across is the space plus
   one gap, divided by the target plus one gap, and rounded to the nearest whole number, or fewer where cards would be
   under 138px. The cards then fill the space. This is Home's calculation today (`posterRowLayout`), whose one target is
   194px. So 768px of space holds four 180px cards in a grid, though five of 141px would be slightly nearer 160px. It
   replaces the fixed columns in Explore and Search (`CARD_WIDTH`, `calculateColumnCount`), the personal grids' 150px
   minimum (`libraryColumnCount`) and the ordered rows' "one fewer than the grid" (`orderedMovieRowLayout`).
3. **Below `md` a row shows part of the next card,** as Next Up and Favorites do today, so it reads as something to
   scroll. It shows as many whole cards as the grid and a quarter of one more, or one whole card fewer where that
   would take cards under 138px. Home's rows, which show only whole cards today, follow.

    | Window | Grid | Row |
    | --- | --- | --- |
    | 320px | 2 of 144px | 1 of 230px, and part of the next |
    | 360px | 2 of 164px | 2 of 139px, and part of the next |
    | 390px | 2 of 179px | 2 of 152px, and part of the next |
    | 768px | 4 of 168px | 4 of 168px |
    | 1024px | 6 of 147px | 5 of 179px |
    | 1280px | 7 of 160px | 6 of 189px |
    | 1440px and wider | 8 of 158px | 7 of 183px |

    The space for cards is the window less the page's side padding (`pageContainerProps`: 8px a side, 24px from `md` and
    32px from `lg`). The page stops widening at 1440px, the default of Chakra's `Container`. A scrollbar that takes room
    leaves slightly less: at 1280px with a 15px one, 7 of 158px and 6 of 187px.

    So a phone's row cards are smaller than its grid cards, and on some tablet widths the two are equal. Both are
    accepted: what a narrow screen needs is a card wide enough for its line. The personal pages change below 1280px
    too. At 1024px their grids go from five 179px cards to six of 147px, and Next Up from four of 228px to five of
    179px; at 768px Next Up goes from three of 229px to four of 168px; at 320px their grids go from one column to two.
4. **Every page gives its cards the same space.** Explore and Search sit in a second padded box
   (`MovieCollectionLayout`), 16px a side, which would make their cards 155px at 1280px and leave a 320px phone one
   column. Its side padding goes, so their content lines up with every other page's.
5. **Spacing.** Cards are 16px apart across and, in a grid, 20px down, since the line now has no card edge under it. A
   grid's last row starts at the left. Explore and Search center theirs today.
6. **Row heights stay computed, not measured, in Explore and Search** (ADR-048): from the card's width, now that it
   varies, with the poster's 2:3 shape and the 28px line. Whenever that width changes, the rows' positions and the
   grid's total height change with it, including when the number of cards across stays the same. The virtual list
   (`useWindowVirtualizer`) doesn't do this alone: it keeps the heights it has until it is told to measure again.
7. **Everything that assumes today's card follows the new size.** That is the catalog grid and its development-only
   paged twin (`VirtualizedMovieGrid`, `SequentialMovieGrid`); the loading placeholders (`GridSkeletonLoader`, and the
   360px blocks in `PosterScroller`); an ordered row before it is measured (`OrderedMovieRow`); the space under a card
   out of view (`posterOnly` in `MovieCard`); and the personal grids' 449px first guess at a row's height
   (`LibraryGrid`). `MovieCardContainer`, which only draws a shadow around the card, goes.

At 1280px a grid then shows about 24 films in each 1,000px of scrolling, against about 12 today in Explore, 18 on the
Watchlist and 17 in the Library.

_ADR disposition, 1 to 7: covered by the new ADR above, which supersedes in part ADR-050 (the personal grids' 150px
minimum, and the catalog grid keeping its layout) and ADR-056 (how many cards an ordered row shows)._

#### Home's large card

1. **The film's still behind a panel.** The card stays at the head of Home's watchlist section and is still one link to
   the film. It is 320px tall from `lg` up and 260px below, filled by the still, with a text panel in the hero's style
   (`textPanel` in `FilmHero`: hard-edged, the page's background at 90%), in the page's own light or dark mode.
    - From `lg` up the panel sits at the left edge, 24px above the foot, at most 500px wide. Below `lg` it runs the
      card's full width along the foot.
    - It holds a label, the title, one line with the year, the runtime and the genres, cut where it doesn't fit, and at
      most two lines of the overview. The title is never cut: the card has no tooltip or menu to show the rest, so a
      long one takes lines from the overview, and all of it if it needs them. A title too long even for the whole panel,
      over about 150 characters on a phone, is cut at the panel's top; the link's accessible name and the film's page
      keep all of it. Accepted: a handful of films. A fact the film lacks is left out.
2. **The label is true.** It reads "Next up on your watchlist" when the film is in Next Up. With Next Up empty, Home
   leads with the newest film on the watchlist (the `queue` sort in `ordered_for_library`), and it reads "On your
   watchlist".
3. **The still itself.** `HeroArtwork` draws it with its default crop, 28% from the top. In a 1280px window the card
   shows just under half of a 16:9 still's height, and at the page's widest about two fifths.
    - It takes TMDB's 1280px image, and the original only from `lg` up on 2x screens. `HeroArtwork` needs an input for
      this: today, cropping a still, it takes the original in any window from 80rem wide or 987px tall, and on every 2x
      screen, phones included. The film page's redesign needs the same input, and whichever lands second reuses it.
4. **No still, no large card.** When the first film has no still stored, the film takes its place at the head of the row
   as an ordinary card.
    - A still that fails to load doesn't change the card. It keeps its place, its panel and its link, over a plain field
      (`layer-01`, today's card) that also shows while a still loads. Home's hero keeps its space in the same way
      (`FilmHero`), though it drops the film's credit. Giving way to an ordinary card would move the page, and take
      keyboard focus with it.
5. **The server stores the still's path.** Home's watchlist is read from stored `Movie` rows, which have no
   `backdrop_path`. The row gains that column, and `movie_card_fields` fills it, so all three places that write a stored
   film do: the first save, the film page's read and the nightly refresh (`refresh_movie_cards`). A film already stored
   gets its path, if TMDB has one, the next time the server reads its details successfully, for its page or in a nightly
   refresh. A refresh stops after 20 minutes and passes over a film whose read fails, so one run may not reach every
   film. Until then, 4 applies.
    - The privacy policy lists the film details the site saves from TMDB (`PrivacyPolicy`). The still joins that list,
      with a new effective date, in the same change.
    - `MovieListItemSchema` gains the field. Both places that build a list's films fill it: the personal lists' read in
      `UserMovieDataService`, which Home's watchlist uses, and `create_movie_base_from_tmdb`, for TMDB's lists.
    - Reading the film's details when Home opens was the alternative. It needs no column, but on a visit without the
      film's details cached, the card would wait for a second read.

_ADR disposition, 1 to 5: a new ADR, "Lead Home's watchlist with the film's still". It supersedes in part ADR-046 (the
watchlist's first film always shown large) and revisits that ADR's reason for not storing stills, which was weighed for
the hero alone. It extends ADR-026's stored fields._

#### Tests

1. **`card-layout.spec.ts` keeps its purpose with new measures:** at 138px, a card with a year, five stars and a score
   of 10.0, the widest line, and one with no year each keep their year, mark and score inside the line and apart; and a
   Next Up card's badge, list action and bar stay at least 24px, inside the poster and clear of each other, on hover and
   on focus. By touch, the menu button, the badge and every item in the open menu (the marks, Log and the list action)
   each answer in 48px, and so does the field once open; one tap on the badge focuses the field within the tap's own
   event, which a phone needs to open its keypad, with its number selected. `list-order.spec.ts` checks Next Up's add
   field in that way.
2. **Specs that assert the old card change with it.** These are the ones it reaches and what each has to prove; the task
   list works out which of their assertions change.
    - `list-order.spec.ts`: Next Up's order reads from its badges and Arrange's from its fields. Both films join from
      the corner's plus and leave from its X. A typed number moves a film; after Enter focus returns to its badge, and a
      visitor who moved on keeps the focus and the view they moved to. Home shows the saved order as ordinary cards,
      since neither seeded film has a still. In the Library, a liked film shows a heart.
    - `tracking-journey.spec.ts`: the marks and Log work by mouse, keyboard and touch, with the menu staying open
      between marks; the card has the size the rule gives at each width; a rated film shows its stars alone.
    - `library.spec.ts`: under the Last watched sort, a card at its narrowest with a dated viewing shows the date alone,
      inside the card, with "Last watched" in its accessible name; and each row makes room for the line.
    - `back-to-results.spec.ts`: a return restores the position, both within the first response and past it. Its 39 and
      120 films fill only 6 and 18 rows at seven across, and its scroll positions need about 12 and 26.
3. **New browser checks:** Explore at 390px shows two cards across, both wholly inside the window; after a resize that
   keeps the number across, Explore's rows are exactly one card and one gap apart and the grid's height matches them; a
   title opens above its poster after the wait on hover, at once on the next poster or after a control's name, and at
   once on keyboard focus, and stays open while the pointer moves onto it, even as focus moves on, until Escape. By
   keyboard alone, the first Tab onto a Next Up card out of view opens its title.
4. **Images in local browser runs.** Those runs refuse every request to another site (`fixtures.ts`), so a still or a
   poster there fails to load, and by the rules above the large card shows its plain field and posters print titles.
   Specs that need either serve a stand-in, as `servePosters` does for the suggestion rows. One spec does so for Home
   and checks the large card at 1280px and 390px, after its still has decoded. The two seeded films have no still, so it
   supplies Home's watchlist itself.
5. **Component tests** cover the order of the four marks, what each list leaves out, the two labels on Home, a film with
   no still, a still that fails and keeps its card, a film with no poster and a poster that fails, the sizes in the
   table above, the title's wait and its return, and where focus goes when a film leaves Home's watchlist: to the next
   card, to the large card and to the heading, after a mark and after Log in both orders; and that a late refresh leaves
   focus where a visitor moved it, on the same film in another section too.

_ADR disposition: `none`; tests meet none of the ADR strategy's five criteria._

#### One work unit

The card, its controls and its size are one design: the line's contents set the narrowest card, and the controls have
to fit on it. Home's large card could land apart, but it sits on the row it leads, falls back to that row's card, and is
too small to plan alone. The forecast below is well under the size at which a split is weighed.

_ADR disposition: `none`; it records no design and meets none of the ADR strategy's five criteria._

### Open

Nothing that blocks the PRD.

### Next

The PRD.

## Size

About 4,500 to 5,400 changed lines and 3.5 to 5 days; from the parts, not measured. The tests are the widest part of the
range: about 25 test files, some 11,000 lines, name the card, its controls or its sizes, and how many of those lines
change is a guess until the build.

| Part | Changed lines |
| --- | --- |
| The card: poster, line, marks, title and its timing, missing poster | 650 |
| The controls: icons, hover bar, menu, badge, Home's focus | 600 |
| Sizes: the shared rule, the grids and rows, placeholders | 350 |
| Home's large card, the stored still and its migration | 300 |
| Component and server tests | 1,800 to 2,500 |
| Browser specs | 550 to 750 |
| The two ADRs, the privacy policy and other documents | 250 |

## Unknowns and Assumptions

- **The study is a mock, and its looks are a first pass.** Widths come from the app's font measured glyph by glyph, not
  from a rendered card. The build checks the line at 138px in each browser. A score of 10.0 beside five stars is about
  2px too wide for the narrowest card; the gaps give way.
- **Posters that don't show their title.** Some print it small, or in another language. The title is one hover or one
  menu away, or for a signed-out visitor on a touch screen, one tap. Accepted.
- **The large card's crop is unchecked.** The default crop kept its subject in about 20 of 24 stills in a check for the
  film page's band, which is a similar shape. The phone's card is closer to square, and the panel covers part of both.
  The build looks at a sample at each width before the crop is kept.
- **The badge and the field trade places, and focus has to follow.** The personal pages restore focus by the kind of
  control that had it (`describeMovieListControl` looks for an `input` first). The badge is a button, so that lookup
  has to know it. A phone opens its keypad only if the field takes focus within the tap.
- **Fluid columns change Explore's row heights with the window.** Returning from a film restores a saved scroll position
  (`useScrollPersistence`). It scrolls again once the rows have drawn and as later pages arrive, so what it needs is
  rows placed for the current width (Size, 6). `back-to-results.spec.ts` covers the return, with more films (Tests, 2).
- **Tooltips add to each card's cost.** Next Up can draw 100 cards; those out of view draw only a poster, and gain their
  title when they come into view or take focus; the tooltip wraps every poster's link from its first draw, so the link
  keeps the focus that makes its card whole. A card made whole by focus opens its title on that same visit (The
  card, 5).
- **Gold marks and score dots now sit on the page itself.** Both colors are already held to contrast on `background` in
  every palette (`contrast-checks.ts`). The touch button's backing has to hold over the lightest poster.
- **The film page is being redesigned separately.** Its bar takes these icons whichever lands first.

## Scope Boundary (Won't Do)

- Arrange's rows, the pickers that add a film to a list, and dragging.
- The film page's bar, beyond its icons: its controls, order and place belong to that page's redesign.
- A rating control on the card, or any new action on it.
- Numbers on Favorites' cards.
- A long press, a swipe or any other gesture on a card.
- A setting for card size, or a list view beside the grid.
- The calendar, the recently watched list and History's rows, which draw their own posters.
- A focus point per film for Home's large card, and controls on it.
- The save's `next_up_position` field on the server. The app stops sending it; removing it is separate work.
- The phone's navigation, toasts and the wider polish of phone layouts.
