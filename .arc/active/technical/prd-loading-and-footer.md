# PRD: Page Loading and the Footer

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
**Created:** 2026-12-26

**Related Work** (what each provides, and what waits for it, is in § 6):

- ✅ Builds on: the responsive finish (`technical/responsive-finish`, ADR-071 to ADR-073), which changes most of the
  same files, merged 2026-12-29
- Stands without: two small fixes that were to merge just after it, one to `apiClient.ts` and one to what a failed
  refresh leaves on screen. Neither had when this work was finished
- ✅ Builds on: the bottom bar for phones and tablets (ADR-068), merged 2026-12-23
- ✅ Builds on: the pages for people and the steps back between films and people (ADR-069, ADR-070), merged 2026-12-22

---

## 1. Introduction/Overview

**Pages come in piece by piece.** On staging, in one look per page in Chromium on a fast line:

- **Home, signed out.** The bars show at about 0.7 s. Then come a spinner with the footer under it, the button, the
  text, the headline, the film's credit and the posters one at a time, and the hero's still last, at 1.3 s. On the slow
  line the still ends at 2.6 s. The footer's jump alone shifts the layout by 0.12 on a wide window and 0.27 on a phone,
  where 0.1 is the usual limit for a good page.
- **Opening a film.** The page gives way to a spinner and the footer comes up. Then the page comes without its still,
  and then the still. The poster and title that were just pressed had been on screen all along.
- **Explore** holds its shape best, through its placeholder cards (`GridSkeletonLoader`), but its posters pop in one by
  one.

**Four causes in the code:**

- Each step waits for the last. `Home` shows a spinner until the sign-in is known, only then does `HomeHero` ask for its
  film, and the still's address comes with that answer. `MovieDetail` starts from nothing.
- Loading states are short. `LoadingContent`'s content mode is 400px tall and `MovieDetail`'s pending state is 60vh, so
  the footer shows beneath both.
- The fonts in `App.css` are requested only when text first needs them, so the first text is invisible until they come.
- Pictures have no fade, and `MovieCard` draws nothing behind a poster that is still loading.

**The footer is large and plain.** `Footer` stacks four centered rows: 128px tall in a 1440px window, and 221px in a
390px one with the bottom bar's room.

This work makes pages open in one step, with nothing jumping or popping in, and gives the site a small, finished footer.
The two meet: today the footer shows under every loading spinner, then jumps away as the page arrives.

The design was settled in `draft-loading-and-footer.md`, which holds the alternatives in full. Every binding decision is
stated here. Code is named as it stands on `technical/responsive-finish`.

**Terms.**

- **The bars:** the site's top bar (`NavBar`) and, in a narrow window, the bottom bar (`BottomBar`).
- **A waiting page:** a page, or the main list on one, whose own first read has brought neither data nor an error yet,
  or whose code hasn't arrived and has no page before it to stay on screen.
- **A return:** the browser's Back or Forward, or the page's own Back link (`BackToCollectionLink`).
- **The details:** what `GET /movies/{tmdb_id}` answers for a film (`movieDetailQuery`). Only they carry all of its
  certificate, director, writers, stars, tagline, language, studio, cast and crew.
- **A poster card:** `MovieCard`, wherever it is drawn.
- **The note:** what a pressed link knew about its film, kept for the page it opens (R14).
- **An early request:** the details asked for before a press (R21).
- **Phone, tablet, wide:** below the theme's `md` (48rem), from `md` to below `lg` (64rem), and from `lg` up. At the
  usual text size those are 768px and 1024px, and they move with the browser's text, as the site's layouts do now.
  **Narrow** is phone and tablet together.
- **A phone's fold:** how the bars slide away as the page scrolls down (ADR-068). It covers a phone, and also a window
  below `lg` that is under 30rem tall, as a phone on its side is.
- **The fast line and the slow line:** the connection as it is, and one held to 9 Mbps down with 100 ms of delay.
- **Shows,** with a time: the first frame something is drawn in, even if it is still fading in.

## 2. Goals

1. The footer is never in view under a page that is waiting, unless the visitor scrolls or tabs to it, within the one
   limit R2 states.
2. A film opens on the poster and title that were pressed. Its text then comes in one step, with only a late still and
   the visitor's own log after it (R15).
3. On a computer, a pointer that has rested on a poster brings the film's text almost with the press if TMDB has
   answered for that film recently, and sooner than without the rest if it hasn't (criterion 22). Asking early never
   costs a visitor the film they press.
4. Home doesn't build up in pieces: its words show together as soon as the visitor is known and Home's code is in, and
   its still as soon as it can come.
5. No text is invisible while a font loads, and no picture from TMDB leaves a gap or pops in.
6. The bars stay where they are, on a first load and between pages, within the limits R33 states.
7. Nothing that moves or fades gets in the way of a press, and none of it plays for a visitor who asks for less motion.
8. The footer is one line on a wide window and two short rows on a phone, and still carries what TMDB asks for.

## 3. User Stories

- As a visitor, I want a page to arrive whole, so that nothing I'm reading or reaching for moves.
- As a visitor pressing a film, I want to see that film at once, not a spinner.
- As a visitor on a slow line, I want to see something of the page I asked for while the rest comes.
- As a visitor going back, I want the page I left at once, and my place on it wherever that page keeps one.
- As a visitor who asks for less motion, I want pages to change without any.
- As a keyboard or screen-reader user, I want to be told about a wait only when it is long enough to matter.
- As a phone user, I want the end of a page to be short, with its few links and controls in reach.

## 4. Requirements

Every requirement is **P0**.

### Waiting

**R1.** A waiting page is at least as tall as the window (`100svh`), measured below the top bar. So the footer starts
below the window and stays there unless the visitor scrolls or tabs to it. When the page's content comes, the page takes
its own height, and one that turns out shorter than the window brings the footer up with it in the same frame.

**R2.** A waiting page stands at its top, on a return too.

- A page that brings the visitor back to a place on it goes there once its content is in, by the rules it has today.
  `useDetailLanding` and `useScrollPersistence` keep the place until then. `useDetailLanding` leaves a visitor who has
  moved the focus meanwhile where they are.
- A returning grid in Explore or the Library no longer goes to the end of its placeholders while it waits, which put the
  footer in view. Standing at the top meanwhile doesn't replace the saved place.
- Home keeps no place to return to. It starts at its top on every visit, whether it waits or not. Today `Home` skips
  that on the browser's Back, and opens as far down as the page before had been scrolled. A press of Home's own link
  while on Home still isn't a visit.
- **The limit:** a return far down a grid that loads page by page, in Explore or Search, still follows it down when the
  browser has lost the list, so the footer can show between pages.

**R3.** The held area is empty at first. Once the page has waited 1 second, a quiet spinner fades in, with the words
that page has today.

- **The second counts the page's whole wait.** One loading component often gives way to another: signed-in Home has one
  each for its code, the sign-in and its lists. So they share one clock, and a spinner that is showing stays as one
  takes over from the next. The clock ends when the page shows its content or an error, or when the address's path
  changes, and the next wait starts it afresh.
- **For a screen reader,** the words are said once, at that moment, through the site's live region (`announce` in
  `lib/announcer.ts`). It is there from the start, and a status that arrives with its words may not be read out. A page
  whose spinner has no words has some for this, such as "Loading film". The spinner has no status of its own, as
  `PersonPage`'s has today, or it would be said twice. Nothing is said before then.
- **The limit:** a person's spinner stands below the page's Back link. In a window under about 280px tall, or 320px with
  24px text, the bottom bar can cover it, wholly or in part.
- **`index.html`'s overlay** has a loading status of its own, which on an ordinary visit is only transparent today, so a
  screen reader can still find it. One rule in its styles hides it from screen readers too whenever it isn't on screen.

**R4.** R1 and R2 hold for every waiting page. R3 holds wherever no placeholders stand in for the content; those keep
what they show and announce today:

| What waits | What it shows meanwhile |
| --- | --- |
| `LoadingContent`, wherever it is used | Nothing, then the spinner with its words |
| `MovieDetail` | R15 or R18 |
| `PersonPage` | Its Back link, as today, then the spinner |
| `LibraryHistory` and every grid (`GridSkeletonLoader`) | Today's placeholders and headings, with no spinner |

- `LoadingContent` stands in `BaseLayout`, `Home`, `SignedInHome`, `ProtectedRoute` and `Login`, and in `App`'s own
  fallback. Three redirects draw nothing today and will draw it too. `FeaturedRedirect` and a blank search in
  `SearchResults` go to Home, and on a first visit to either there is no page to keep while Home's code loads.
  `ProtectedRoute` keeps its held area while it sends a signed-out visitor to sign in.
- The small spinners inside a page or a dialog, such as the one for more films, stay as they are.
- An error or a not-found page keeps the height it has today.

**R5.** Being offline counts as waiting. A first read that the browser has paused because it is offline doesn't count as
`isLoading`. So today, offline, History says it is empty, Explore says no films match, and the Library, filtered or
sorted a new way, shows neither placeholders nor a message. The rule for a page's or a grid's own first read is by
state: with no data and no error it is waiting, whatever the reason, until the browser is back online and it is
answered. A page's empty message shows only after a read that succeeded.

**R6.** What stays as today:

- **While a page's own code is loading,** the page before it stays. The router makes each change a React transition,
  which keeps what is on screen until the next page can draw.
- **Opening or leaving the sign-in pages** rebuilds the page around them (`BaseLayout` gives `ShellProvider` a new
  frame), so the held area shows there.
- **Coming back from Google or GitHub** keeps what it shows. `index.html` draws its own spinner before the app starts,
  and `NavBar` removes it. Then `BaseLayout` or `Login` shows the provider's logo and a message at once, since they
  explain a longer wait. That area takes R1's height like any other.

### Fonts

**R7.** The three font files become WOFF2, each split in two by `unicode-range`: the characters Google Fonts serves as
"latin" (Latin-1 with common punctuation), and everything else the font has, which is mostly accented Latin letters.

- The six files are committed in place of the three TTF files `App.css` names, beside each font's licence (`OFL.txt`).
  The licence reserves no font name, so the split files may keep theirs.
- A short note beside them gives the command that made them. The tool runs once, by hand. It is no dependency and no
  build step.

**R8.** `index.html` preloads the two upright Latin files. The rest load when a page needs them, as film pages need the
italic. `font-display: swap` keeps text readable if a font is late.

| Font | Today, on the wire | Preloaded |
| --- | --- | --- |
| Work Sans | 151 KB | 78 KB |
| Space Grotesk | 58 KB | 27 KB |

- The preload links and the stylesheet name the same files, so in the built site they carry the same hashed addresses
  and nothing loads twice.
- The site's content policy (`Caddyfile.prod`) already allows the site's own fonts, through `default-src 'self'`.
- **The limit:** a font that still comes after the text swaps in and changes the text's width, which moves the top bar's
  links by about 11px. In the trial both fonts came before the bar was drawn, at 9 and at 1.6 Mbps.

### Home

**R9.** Signed out, Home's film is asked for as the app starts, together with Home's own code and without waiting for
the sign-in. That happens when the address is `/` and the browser holds no sign-in marker
(`getInitialAuthenticatedValue`). The request is the one `HomeHero` makes (`featuredFilmQuery`), so its answer is there
when the hero draws. A visitor signed in through Google or GitHub has no marker, so for them the request is wasted.

**R10.** The headline, text and buttons show as soon as the visitor is known to be signed out (ADR-046) and Home's code
is in, and wait for nothing else. The still and its credit fade in together once the still has loaded. A still that
fails leaves the hero as it does today.

**R11.** The credit's room fits the credit. Where the hero is stacked, the room `FilmHero` keeps for it goes from 96px
to 7rem on a phone and from 128px to 8rem on a tablet, so it grows with the browser's text. That adds 16px on a phone at
the usual text size. **The limit:** a longer credit pushes the headline down. Of the 135 films in the hero's list, with
their directors and taglines, from 320px to 820px wide and at 12px to 24px text, one doesn't fit: "The Assassination of
Jesse James by the Coward Robert Ford", with 24px text on a phone 360px wide or narrower.

**R12.** Below 48rem, `HeroArtwork` gives Home's hero TMDB's `w1280` at every screen density, as the film page's narrow
layout already does. In four samples that was 149 to 205 KB in place of 290 to 884 KB. From 48rem Home's rule stays.

**R13.** Signed in, Home keeps waiting for the watchlist and the activity (`SignedInHome`), so what those first show is
settled. The wait is R1's held area, then the whole page fades in. On a return Home waits the same way whenever either
list is being read again, as the watchlist is after a film is marked, and shows at once when neither is. They change
later only as today, when a list is read again (`useSteadyWatchlist`). The rows below them (`WhatsOn`) are read apart
and keep their placeholders until they come.

### Opening a film

**R14.** A press that opens a film in the same tab makes a note of what its link knows: the film's ID and title, and its
poster and still if it has them. Every link to a film page in the site makes one, but for the Back link:

| The link | What its note holds beside the ID and title |
| --- | --- |
| Poster cards, Home's large card, the release calendar, a film named in a person's biography | Poster and still |
| Search suggestions, the rows in History (a logged film and a change) and Recently watched | Poster |
| The hero's credit | Nothing more |

- The note lives in memory and holds only the last film pressed. It goes once that film's details are in. It isn't
  written to the browser's storage or its history.
- A press that opens a new tab or window makes none, so that tab opens as from an address (R18).
- The hero knows its still, but `FEATURED_FILMS` picks it by hand, so the film page's can be another, and the note
  leaves it out. It leaves out the directors and tagline a few links know too, since the text comes all at once (R15).
- A link knows that its film has no still when its data says so. That isn't the same as not knowing, as History's rows
  don't.
- `MovieCard` redraws only for the fields it compares, and the still isn't one of them, so it joins them.
- A biography's link keeps the step it records for Back (ADR-070).
- The Back link on a person's page can lead to a film, but it makes no note, since it is a return (R28). If that film's
  details are gone, the page opens as from an address (R18), unless a failed read left that film's note.
  `useDetailLanding` still puts the focus where the visitor left.

**R15.** The film page with the note's ID opens on it:

1. **At once:** the Back link, the poster in its place, the title, in the browser's tab too, and the empty room for the
   still. The still starts downloading unseen.
2. **When the details are in:** everything else in one fade, the controls under the poster included. The still joins
   that fade if it has loaded, and otherwise fades in by itself when it has. Its framing comes with the details
   (`backdrop_aim`), so it isn't shown sooner.

- The fade waits for the details and nothing else. If they are already in the browser, the page is whole from the start.
- If they are late, R3's spinner shows in the text's place after 1 second. In a window with too little height for that
  place to show, as on a phone held sideways, it stands above the title instead: in the middle of what shows of the
  still's empty room, or in the Back link's row for a film with no still. That is a window at most 37em tall, 592px at
  the usual text size, or one at least two and a half times as wide as it is tall. On a phone at most 24em wide, 384px,
  where a long title takes the most lines, it is a window at most 45em tall, 720px. The still's room is dark in a light
  palette too, so the spinner has a round of the page's color behind it, as the Back link does. **The limit:** those
  heights follow the browser's text, and the still and the poster don't. In a short upright window, text under 16px or
  a title of about 100 characters can still leave the spinner behind the bottom bar, wholly or in part, or below the
  window.
- The controls act once the sign-in is known, as today. **The limit:** below `lg` their button reads "Mark, rate or log"
  until then, so on a film opened from an address it can change width after the text is in.
- "Your log" is a read of its own (`FilmLog`) at the end of the page, so it keeps today's placeholders there. Only the
  footer is below it, and may move.

**R16.** The still's band can still go. `FilmDetail` places the poster and title differently for a film with no still.

- A film known to have none opens in that layout.
- When the link doesn't say, the page opens with room for one, since nearly every film has one (all 20 in each of two
  lists on staging). If the details then say there is none, the poster and title move once, as the text comes in.
- If a still fails to load, its band goes and the page moves up (ADR-060). A note's still that fails keeps its room
  until the details are in.

**R17.** The details win over the note. Cards in the Watchlist and the Library carry stored addresses, which nightly
maintenance refreshes (`refresh_movie_cards`), so TMDB can have changed a film's title, poster or still since.

- The page takes the new title with the details, and a new picture once that picture has loaded.
- A film whose card had no still, and which has one now, gains the band, and the page moves once.
- `FEATURED_FILMS` also shortens one title: "Dr. Strangelove" grows to its full name when the details come.

**R18.** Without a note, and when a read fails:

- **From an address,** a reload or a new tab, the page draws the Back link, the still's room and the poster's empty box,
  with no title. Everything else comes in one fade, as in R15. The tab reads "Film" until then, as today. R3's spinner
  stands in the middle of the room between the bars, since nothing else yet says that a film is coming.
- **A failed first read** shows today's error page and "Try again". The note stays for that film until a read brings its
  details. A film TMDB doesn't have shows today's "Film not found" instead, which has no button.
- **A failed refresh** of a film already on screen leaves the film there. One of § 6's two fixes brings that rule, for a
  person and for Home's rows too. This work keeps it.

**R19.** The poster is never blank where the link had it. `MovieCard` shows TMDB's `w342`, which `FilmDetail` uses too,
below 2× density. From 2× `FilmDetail` uses `w500`, which isn't loaded yet, so it lies over the card's `w342` and fades
in on it. If the `w500` fails, the `w342` stays, or the placeholder shows where there was none under it. The posters in
`HistoryEntryRow`, `HistoryChangesRow`, `RecentlyWatched` and the suggestions are `w92`, and `LargeFilmCard` shows a
still, so a film opened from one of those shows the poster's plain box until its own picture has loaded. From the hero's
credit, which knows no poster, the box stays empty until the details bring one.

**R20.** The film page's code comes with the app: `App` imports `MovieDetail` directly, where it loads each other page's
code when it is first wanted. So the first film of a visit doesn't wait for it on the old page, and a film opened from
its address has one file less to wait for. In the trial build that adds 17 KB to the 405 KB of code Home loads, both
compressed: under 0.1 s even at 1.6 Mbps.

### Asking for a film early

**R21.** When a mouse or pen has moved onto a poster card's link, its poster, and stayed 80 ms, the browser asks for
that film's details. Touch and the keyboard never ask early, and neither does a card that comes under a pointer lying
still.

- **Only for a film the browser holds no copy of.** `queryClient` keeps one for 30 minutes. A film it holds opens whole,
  and a copy older than 5 minutes refreshes after the press, as today.
- **One at a time.** While the browser has an early request on its way, no other starts. When it ends, the next is for
  the poster the pointer has come to rest on since, if that is another one and the pointer is still there.
- **Once for each rest.** The same poster is asked for again only after the pointer has left it and come back.
- **Not when the sign-in needs attention.** It isn't sent while a password sign-in needs renewing, or when the person
  the page shows is no longer the one signed in there (`isSignInShown`).

**R22.** An early request never uses up a press's limit. It carries a query parameter, `early=true`, on
`GET /movies/{tmdb_id}`, off by default. `get_movie_detail` counts a request that has it under a counter of its own
(`MovieReadThrottle`): 30 a minute, by account or address like the other. A press keeps its whole 60. A request over the
limit is refused before anything is asked of TMDB, and the browser doesn't stop asking after one. In every other way the
answer is the same.

**R23.** An early request is silent. For an ordinary read, `apiClient` shows a notice when the server fails, renews an
old sign-in, going to the sign-in page if that is refused, and reloads the page when someone else has signed in. An
early request is marked, and for a marked request `apiClient` does none of these. It still names the person the page
shows (`X-Shown-User`), and an answer that someone else has signed in (412) is dropped with it. Any check `apiClient`
later makes before every request, such as the demo account's (§ 6), follows the same rule: a marked request that fails
it isn't sent, and nothing else happens. An early request isn't tried again unless a page is waiting for it.

**R24.** A press takes over. The early request runs under the film's own query key, so whatever cancels or clears that
film's data reaches it, a change of user included.

- If the answer is in, the page uses it. If it is on its way, the page waits for it.
- If it had failed before the press, the page asks for itself as it opens.
- If it fails while the page waits, whatever the failure, it runs again at once as the page's own request: unmarked,
  with the usual notices and a full count of the usual retries. Sharing the key isn't enough for this, since the page
  would be given the failure. The early request's own retry rule looks for a waiting page.

### Motion

**R25.** The times, which live in one file beside `shell-motion.ts`:

| What moves | Time | Curve |
| --- | --- | --- |
| A page's content, or what arrives late in it, fading in | 200 ms | `ease-out` |
| The pressed poster, from its card to its place | 240 ms | The bars' own (`shell-motion.ts`) |
| A picture fading in once loaded, and with Home's still its credit | 400 ms | `ease-out` |

**R26.** Once a new page can draw, the old one goes at once and the new one fades in. Every link and button works from
the first frame: nothing covers the page or blocks a press while it fades.

- A page change is a change of the address's path. The three release windows of Explore count as one page
  (`catalogWindow`), so a change of window, filters, sort or search on the same page doesn't fade.
- What takes the place of an empty held area fades in, on a first load too. What takes the place of placeholders shows
  at once, since each poster's box looks like the placeholder it replaces (R30).

**R27.** The poster travels from its card to its place when a poster card whose poster has loaded opens its film, by
pointer, touch or keyboard.

- What travels is the page's own poster, moved with the browser's animation (`Element.animate`), so there is no copy to
  clean up. It doesn't fade while it travels. It passes under the bars.
- Where the bars fold, it moves as one with them, since they slide back in as a page opens if scrolling had hidden them
  (ADR-068).
- A film opened from anywhere else only fades in. The calendar, the suggestions and the rows in History and Recently
  watched show thumbnails, and the large card, the hero's credit and a biography have no poster to move.

**R28.** A return shows the page at once, with no fade and no travel. Content that page has to read again takes the
place of an empty area, so it fades in as anywhere (R26).

**R29.** With reduced motion on, nothing fades or travels: everything shows at once.

- A spinner still turns, since it says the page is working.
- `index.html`'s overlay, on the way back from Google or GitHub, goes at once too, through one rule in its styles.
- The placeholders stop pulsing, through one rule in the theme for `Skeleton`.

### Pictures

**R30.** One shared picture component draws every poster, still and photo from TMDB. It keeps a plain box behind the
picture, and fades the picture in once it has loaded.

- The box is `layer-02`, except where a picture already has its own: `LargeFilmCard` keeps `layer-01` (ADR-062), and
  Home's hero and the film page's still keep the dark background (ADR-060).
- A picture this tab has already shown appears at once, as in a grid whose rows are drawn again on the way back up.
- A picture that fails: five places already say what it leaves, and keep that: `MovieCard`, `FilmDetail`, `HeroArtwork`,
  `PersonCard` and `PersonHeader`. The other eight leave what they show today for a film with no poster. That is
  `PosterPlaceholder` in seven of them, and nothing in `ArrangeMovieListDialog`, which keeps the box.
- Each picture keeps its sizes, sources and alternative text, but for R12 and R19.
- Home's rows and Explore keep their placeholder cards until their films arrive, and each poster's box then stays until
  its own picture shows, so there is no gap between the two.

**R31.** The places it serves: `MovieCard`, `FilmPoster`, `FilmDetail`, `HeroArtwork`, `PersonCard`, `PersonHeader`,
`MovieSuggestionRow`, `HistoryEntryRow`, `HistoryChangesRow`, `RecentlyWatched`, `OrderedListPickerRow`,
`ArrangeMovieListDialog` and `EntryForm`. The footer's logo isn't one of them.

### The bars

**R32.** Between pages the bars never move, fade or redraw, but for the current page's mark and a phone's fold
(ADR-068). They sit outside the part of the page that changes. So does the footer, which isn't redrawn and doesn't fade
either, and moves only as the page above it changes height. Opening or leaving the sign-in pages does rebuild them (R6).
They come back in the same place and look the same, so that stays.

**R33.** On a first load, nothing in the top bar moves once shown. Today the search field stands first at a guessed
place, then moves when the sign-in is known: 12px signed out, and about 200px signed in, as Log and the visitor's name
take their room.

- **At once:** the site's name and Explore. The links to the Watchlist, the Library and History join as soon as the
  visitor is known to be signed in, to the right of Explore, where they move nothing.
- **Together, already in place:** the search field, Log and the account control, once the sign-in is known and, for
  someone signed in, their name with it. Until then they aren't there for the keyboard or a screen reader either.
- **They wait 1 second at most.** `sessionQuery` retries a failing check without limit. After a second the bar shows
  what today's shows while it waits, and its parts may move once when the answer comes.
- **"Search again"** in an empty list (`GridEmptyState`) ends the wait just as the second does. The press puts the
  visitor in the search at once, since a phone opens its keyboard only for a press.
- **The phone's bar does the same,** and keeps the room for search and the account from the start, as today. So the name
  beside them keeps its size at the usual text size. With large text on a narrow phone it can still give way to the CX
  when Log arrives.

Search is missing for that time, which is the price of a bar that doesn't move. On staging, signed out, that is 0.1 to
0.2 s after the bar. Signed in, it takes as long as the sign-in check, which is usually one or two requests and
sometimes more.

**R34.** Signing in or out changes what the bar holds, so its parts move then, as they do today. That includes a sign-in
that happens without leaving the page.

### The footer

**R35.** The footer's parts:

| Part | From `lg` | Below `lg` |
| --- | --- | --- |
| © and the year, CineXplorer | Left | First row, left |
| Privacy, Terms | Beside it | Beside it |
| TMDB's logo and notice | Middle | Second row |
| Palette, light or dark | Right | First row, right |
| Height | About 61px | About 95px at 390px |

- The height leaves out the bottom bar's room and the debug links, which only a development build has.
- Its content lines up with the page's, at the same width and inset (`pageContainerProps`).
- The room for the bottom bar stays (ADR-068), and so do the debug links in development, on a row of their own that
  wraps.
- It keeps its landmark and its name.

**R36.** Its text and controls:

- **Text** is 0.875rem from `lg` and 0.8125rem below, 14px and 13px at the usual size, in `on-muted`. Where it can't
  fit, at 320px or with large text, items wrap and nothing is cut off.
- **The palette and mode buttons lose their boxes.** The palette keeps its menu, the mode button still switches on a
  press, and both keep their focus rings.
- **The palette's button shows a short name:** Marquee, Primer, Carbon, Pajamas or Material. Each theme's definition
  carries it beside the full one. The menu lists the full names, and the button's accessible name is the full one too,
  which contains the short one. At 390px "GitHub Primer", "GitLab Pajamas" and "Material Design 3" would take a third
  row. The short names all fit in two, though some still wrap at 360px.
- **The links read "Privacy" and "Terms",** and "All rights reserved" goes.
- **Everything pressable** keeps its 48px area on touch, with none overlapping (ADR-072). R35's heights come from a
  working model, so where this rule needs a few pixels more, this rule wins, within criterion 17.

**R37.** TMDB's part:

- **The notice stays word for word.**
- **The logo** is 12px tall in place of 18px, at full strength in place of 70%. TMDB's terms, FAQ and logo page give no
  smallest size. They ask for an approved logo, unaltered in color and shape, and less prominent than the site's own
  name.
- **The logo stops being a link.** It leads to TMDB's documentation for developers, which is no use to a visitor, and
  TMDB doesn't ask for a link. Without it, the keyboard's order matches the screen in both layouts, and the second row
  needs no press area.

**R43.** The back-to-top button never covers the footer. Only Explore draws it. As the footer comes into view, the
button stands just above it, at least 12px clear of its top edge, or in its usual place where that is higher. This holds
at every width, with a phone's bars open or folded.

- It goes up and down with the footer as the page scrolls, with no motion of its own.
- Routine notices stand 12px above the button in its open place (ADR-068), in the same corner. They rise with it, so
  neither covers the other. In a window too short for that, the gap shrinks first, and then they stand over the button,
  as high as the window lets them.
- **On every page,** a routine notice stands at least 12px above the footer once that is in view, or in its usual place
  where that is higher. A window too short for that gives up the gap first, as above. Beside an open pop-up, the
  pop-up's own rule still sets the notice's place (ADR-073).
- The button's size, its place across the page and when it shows stay as the responsive finish leaves them.
- **The limit:** in a window about 360px wide or narrower, or with large text, it can lie over the end of "No more
  results", the line above the footer.

### Tests and documents

**R38.** Backend tests show that early and ordinary requests are counted apart, by account and by address: the 31st
early request in a minute is refused without a request to TMDB while a press is still answered, and early ones leave a
press's 60 whole. The API's exported schema and the frontend's types are generated again for the new parameter.

**R39.** Component tests, through MSW, cover what a browser spec can't hold still for or needn't:

- each waiting page in R4: held; with a spinner, silent for a second and then said once, across two loading components
  in turn as well; with placeholders, shown and announced as today; on the way back from Google or GitHub, its logo at
  once (R6); and offline (R5);
- the note: each link in R14, a new tab, details that differ from it, a film with no still, and a failed read (R14 to
  R18);
- the early request: when it asks and doesn't, its silence for each of R23's cases, and the hand-over for a success, a
  429 and a 503, before, during and after the press, and for a change of user (R21 to R24);
- the shared picture: its box, a picture already shown, and one that fails (R30);
- the bar's wait, its second, and "Search again" (R33);
- the footer's words, names and order (R35 to R37).

**R40.** Browser specs, local only, cover what only a browser shows, with held and stand-in answers:

- **`page-opening.spec.ts`:** the footer out of view and the layout still while each kind of page waits, at 1280×800 and
  390×844, on a press and on a return; a film's poster and title there at once and unmoved as the rest comes, the
  poster's own travel aside, with the details let through during that travel as well as after it; the bars and the
  footer the same elements between pages; the page's place on a return; and no animation with reduced motion. Sixty
  milliseconds after a film's title shows, it also taps a link, once on the page and once on the bottom bar as it slides
  back in, at the place the link has then, since Playwright's own tap waits for it to stop. It runs once each in WebKit
  and Firefox before merge too, by `scripts/stack-check.mjs`'s `--browser` option, since CI runs Chromium alone. Its
  phone cases set the size and touch alone, since Firefox can't imitate a phone in full.
- **`film-early.spec.ts`:** a rest that asks once, a pointer passing over that doesn't, one request at a time, a press
  during a request that fails, and a refused one that changes nothing.
- **`footer.spec.ts`:** its rows, which change at `lg` at each text size, its line with the page's edges, its fit from
  320px to 1920px and from 12px to 24px text, and its height, in every palette, with a scan by axe. At the end of
  Explore, also the back-to-top button and a notice clear of it. At the end of the Library, and of a one-film Explore
  result, a notice clear of its controls (R43).

A scan waits for motion that ends (`scanWhenSettled`), but can run between a film's title and its text, so each test
waits for the text first.

**R41.** Existing tests that change with this work:

- `page-titles.spec.ts` holds back the film page's code to see what the tab reads meanwhile. That code now comes with
  the app, so the check moves to a page that still loads its own, and the film's case reads its title from the note.
- The specs that find the footer's links by "Privacy Policy" and "Terms of Service", or its logo's link, use the new
  names: `legal-pages`, `phone-notices`, `phone-width`, `press-areas` and `text-size`, with `Footer.test.tsx` and
  `App.test.tsx`. "Privacy Policy" elsewhere on the site, as on sign-up and signed-out Home, keeps its words.
- Tests that expect a spinner or its words at once take R3's timing: nothing in a short wait, and the spinner and its
  words after a second. They are `ProtectedRoute.test.tsx`, `Home.test.tsx`, `BaseLayout.test.tsx`, `App.test.tsx`,
  `App.page-titles.test.tsx`, `MovieDetail.headings.test.tsx`, `PersonDetail.test.tsx` and `back-steps.spec.ts`. The
  last two find the person's spinner by a status it no longer has, so they look for the spinner itself. The cases in
  `BaseLayout.test.tsx` for the way back from Google and GitHub stay as they are.
- `useScrollPersistence.test.tsx` takes a waiting grid's new place (R2). `NavBar.test.tsx`, `WideNavBar.test.tsx` and
  `BottomBar.test.tsx` take what the bars show before the sign-in is known (R33).
- Any other test that changes does so because of a requirement here, and its new expectation is that requirement's.

**R42.** Documents:

- **ADR-081 and ADR-082** (§ 8), the status lines of ADR-060 and ADR-064 for what ADR-081 replaces, and ADR-068's for
  what ADR-082 adds (R43).
- **The component styling strategy** says how a page waits, how what is late comes in, and that TMDB's pictures go
  through the shared component. **The layout tokens strategy** gives the footer's rows and what stands
  above it.
- **The lists of browser specs** in `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and the testing strategy gain the
  three new ones.
- **The privacy policy and the terms don't change** (§ 6).

## 5. Non-Goals

- **Returning to the same place in Home with the browser's Back.** Home starts at its top (R2). Its return is planned
  with Explore's version of the same fault, which also covers R2's limit.
- **What Home, Explore and the landing page show,** the hero's list of films, and new sections.
- **Keeping TMDB's answers on the server.** TMDB allows it for up to six months, but the browser's own copy covers most
  repeat visits. Early requests add some for films nobody opens, within R22's limit.
- **Asking early for anything but films:** people, pages, or Home's rows.
- **Preventing the moves § 6 lists.** Elsewhere a page may move to correct what it first showed.
- **An opening animation,** an animation library, or a change of router.
- **Other speed work,** such as smaller code files or a different image host.

## 6. Technical Considerations

**What the build waits for.** All of it waits for the responsive finish to merge, since it changes `Footer`,
`BaseLayout`, `LoadingContent`'s callers, `HomeHero`, `FilmHero`, `MovieDetail`, `FilmDetail`, `MovieCard`,
`apiClient.ts`, the bars and many of their tests.

**The back-to-top button and the notices' place are the finish's code** (`BackToTopButton`, `toaster.tsx`), which R43
changes. It is built on the finish's last changes to both.

**Two small fixes merge just after it** and before this work reaches their files. Neither is written yet, so what this
work expects of each is said here, and checked when it starts:

- **A page stops asking a failing server again and again.** It edits `apiClient.ts`, where R23's mark also goes. The
  two don't depend on each other.
- **A film, a person or a Home row stays on screen when its refresh fails.** It edits the error states of `MovieDetail`
  and `PersonPage`. R18 relies on it. If it hasn't merged by then, this work's change to those states is made so that an
  error page still shows only where today's does.

**What builds after this,** on the files it leaves:

- **Explore's filters** change `useScrollPersistence` and Explore's bar. That design also makes a grid's paused first
  read count as waiting, which R5 now brings for every page.
- **The demo account's pages** add a button and a line of small text under the hero's buttons, which come with Home's
  own code, so they show with the headline (R10). They also make `apiClient` check, before every request, that the
  person the page shows is still signed in, and load the page afresh if not. R23 says what an early request does there:
  it isn't sent, and nothing reloads.

`node scripts/worktree.mjs overlap` is run before the build is planned and again before each shared file is touched.

**Order of the build.** The footer first, since it could merge alone if it is wanted sooner. Then what every page
shares: the held area, the fonts, the motion file and the shared picture. Then the film's opening, the early request,
Home and the bar.

**What an early request costs the server.** Each is one request to TMDB, whose documents put the limit near 40 a second
for the whole site. Nothing on the server keeps the answer.

- `get_movie_by_id` also refreshes the stored card of a film someone has saved, as opening the film does. A still with
  no record yet makes `StillAimService` download it and look for faces, whose result it then keeps.
- The server handles eight requests at a time (`gunicorn.conf.py`: two workers of four threads). A tab's early requests
  take up one of them, or more while the server finishes one the visitor has left.
- An account or an address can now read 90 films in each minute the server counts, in place of 60, if a script marks
  some of them early.
- **The load is reasoned, not measured.** With several visitors resting on posters while TMDB is slow, a press can wait
  for one of the eight places. The app's own request log tells early requests apart by their parameter
  (`RequestLoggingMiddleware`); the web server's leaves the query out. If staging's film details slow down once early
  requests are on, the first step is a longer rest before asking. Reading that log on staging (criterion 21) is a
  command run by hand on its server, so it is done while nothing else is being deployed there.

**The privacy policy and the terms were read against this work and stay accurate.** The policy says the server logs the
address of every request it handles, and counts requests for film pages by account or by IP address for a short time.
Both hold for early requests, which add no new field, party or purpose. The note is in memory only, and no cookie or
storage key is new. Pictures come from TMDB as before.

**The pages' content policy names two inline scripts by their hashes** (`Caddyfile.prod`). This work changes
`index.html`'s links and styles, never those scripts. Changing one would mean a new hash.

**What "nothing moves" covers.** The checks in § 9 run on named cases, and on them nothing that has shown moves, but for
the footer under "Your log" and a poster on its way from its card (R27):

- Home, signed out, and signed in with films in every row.
- A film with a still, opened from a poster card that matches TMDB's details, by a visitor whose sign-in is already
  known.
- A first load whose fonts come before the text.

Text is at its usual size unless a check names another, and the visitor neither scrolls nor tabs while the page waits.

Elsewhere a page may move to correct what it first showed, and nothing is built to prevent it. The cases known so far:

- **A film page,** when it has no still and opened with room for one, when its still fails, when TMDB's title or still
  isn't the one its card or the hero showed, and when the sign-in comes after the details (R15 to R17).
- **Home,** when a row comes back empty or fails, when a list is read again, and under a credit that doesn't fit its
  room (R11, R13).
- **The top bar,** its links when a font comes late (R8), and its other parts when the sign-in takes over a second or
  changes, or "Search again" comes before it, or with large text on a narrow phone (R33, R34).
- **The footer,** when the visitor scrolls or tabs to it, when a page turns out shorter than the window, or on a return
  far down a grid (R1, R2).

**Measured in a trial.** The numbers behind R20 to R27 come from a throwaway copy of the app with staging's data.

| From the press to the whole text | Fast line | Slow line |
| --- | --- | --- |
| No early request | 0.43 s | 0.65 s |
| Pointer rested 150 ms first | 0.23 s | 0.36 s |
| Pointer rested 300 ms first | 0.08 s | 0.19 s |

- Touch has no pointer to rest, so phones always get the first row.
- The trial timed the same few popular films over and over, which TMDB answers in about 0.13 s. For a film it hasn't
  answered recently it takes about 0.7 s, so the text comes at about 0.55 s after a 0.3 s rest, and 0.78 s with none.
- The hand-over in R24 was probed in the locked version of the query library. A press got its film each time: during and
  after an early success, a 429 and a 503.
- The top bar stayed the same element through Home, a film, Explore and Back, frame by frame at three window sizes.
- At a phone's size, 40 of 40 presses landed 60 ms after the film's title appeared, half of them on the bottom bar as it
  slid in. That was in Chromium only, so the build repeats it in Firefox and WebKit (criterion 11).

**Not yet known: how long search is missing for someone signed in.** The bar's 200px shift was measured in the trial
copy with stand-in replies. The build measures it on staging before the bar changes. R33 holds whatever it shows, since
a second is the most search can be missing.

**Size.** About 3,500 changed lines, estimated from the parts: some 1,300 of code, 1,800 of tests and 400 of documents.
It is one change: the footer can only stop jumping once pages hold their height, and the page changes can't be judged
with the old footer under them.

## 7. Design Considerations

- **Tokens.** Colors come from semantic tokens in both color modes. The sizes, times and distances this PRD names are
  the exceptions.
- **Touch targets.** 48px by 48px on touch, through the finish's shared press area (`pressArea`).
- **Focus.** A control that is replaced as the details come, such as the Back link, hands its focus on as today
  (`useDetailPageState`). Opening a film moves focus nowhere new.
- **The design study** for the motion and the footer is outside this repository. It predates two decisions here: the
  palettes' short names, and posters traveling from poster cards alone. Where it differs, this PRD holds.

## 8. Design Decisions

- **D1: a page holds its height until it is ready, and stands at its top** (R1 to R6), over taller loading states for
  the pages that jump today, which leaves the next page to repeat the fault. The held area is empty for a second, over a
  spinner at once, since most waits end before that. The second counts the whole wait, over one for each loading
  component, which could leave a slow page blank for several. The rule is by state and for every page, over a list of
  components, which missed the redirects, a person's page and being offline. Home starts at its top on Back, over the
  place the page before it had, which was never Home's. _ADR:_ ADR-081. It supersedes the loading state's part in the
  frame ADR-060 gives loading, error and not-found states; the other two keep it, on a person's page too.
- **D2: fonts split, compressed and preloaded** (R7, R8), over preloading whole files, which would send accents most
  pages never draw. The files are committed, over making them in the build, which adds a tool for files that never
  change. _ADR:_ `none`, a tactical choice.
- **D3: Home asks for its film before it knows the visitor, and shows its words without it** (R9 to R13), over waiting
  for one page of everything, which holds the words back for a picture. A phone gets the lighter still, trading detail
  for time. _ADR:_ ADR-081. On a phone it supersedes ADR-060's line that Home's hero keeps its own source rule. ADR-046
  holds unchanged: the pitch shows before the film, and the spaces stay reserved.
- **D4: a film opens on its poster and title, then everything else at once** (R14 to R20).
    - Over **text in pieces**, where what the card knew shows first and the rest joins it. In the trial the late lines
      pushed the overview down by 124 to 156px on a wide window and 26 to 113px on a phone. Holding exact room isn't
      possible, since a film may have no tagline or two more credit lines.
    - Over **putting the missing facts in every list**. TMDB's lists don't carry them, so each list of 20 films would
      cost 20 more requests.
    - The film page's code ships with the app, over fetching it in the background, since a failed fetch would need an
      exception to `preloadRecovery`, which reloads the page when code is missing.
    - _ADR:_ ADR-081. ADR-060's layout is unchanged, its loading frame aside.
- **D5: a resting pointer asks early, under a limit of its own, silently** (R21 to R24), over the same counter as a
  press, which could leave a visitor refused for films they only passed over, and over asking for every poster in view,
  which costs 20 requests a screen. A limit on the server holds however many tabs or people share an address, over one
  the browser keeps for itself. _ADR:_ ADR-081, since the limits are what someone would ask about later. It supersedes
  two parts of ADR-064: its limit of 60 film page reads a minute, and looking for faces only where a frame is about to
  need them, since an early request can look before anyone opens the film.
- **D6: a fade, with only the poster moving** (R25 to R29).
    - Over **a fade alone**, where the pressed poster vanishes and comes back somewhere else.
    - Over **a full crossfade with React's `ViewTransition`**. It needs no new library, but the browser covers the page
      with a picture of itself while it runs, so presses on the page were lost for about a third of a second, and
      halfway through both pages' text shows at once.
    - _ADR:_ ADR-081, with the crossfade and why it was turned down.
- **D7: one picture component, with a plain box and a fade** (R30, R31), over a fade added at each of 13 places, which
  drift apart, and over a blurred small copy first, which costs a second download. _ADR:_ ADR-081.
- **D8: the bar waits for the sign-in, a second at most** (R32 to R34), over keeping room for a signed-in visitor's
  controls, which leaves a gap for everyone else, and over waiting without a limit, which can leave a visitor without
  search while a check keeps failing. _ADR:_ ADR-081. ADR-068's fold is unchanged.
- **D9: a footer of one line, with quiet buttons** (R35 to R37), over one line with today's outlined buttons, which
  takes a third row on a phone (125px), and over two lines (93px and 125px), more room than the content needs. _ADR:_
  ADR-082: the one line, what TMDB's rules ask of its logo and notice, and why the logo is no link. ADR-052 covers the
  two legal links.
- **D10: what a page change is** (R26, R28). It is a change of path, with Explore's three windows as one page, over
  every change of address, which would fade the page on each filter. A return doesn't fade, but content it must read
  again does, over a return where nothing fades, which would make late text pop in on that one path. What replaces
  placeholders doesn't fade, over fading it, which would dim each poster's box between the two. _ADR:_ ADR-081, with D6.
- **D11: times are proven on a production build with staging's data before merge, and on staging after it** (§ 9), over
  staging alone, which would find a miss only after the merge, and over holding staging for this branch, which stops
  every other merge meanwhile. _ADR:_ `none`, a one-time check.
- **D12: the back-to-top button rises above the footer** (R43), over room kept under the footer, which would make it
  129px tall on a desktop at the end of Explore, and over hiding the button there, where the way back up is longest.
  Notices rise above the footer on every page, over doing so in Explore alone, which would leave them over its buttons
  everywhere else. _ADR:_ ADR-082, which this work delivers. ADR-068's status line names it, since that ADR says where
  the button and the notices stand.

**ADRs this work delivers:**

- **ADR-081,** on how pages load: they hold their height, open in one step and fade in only what is late, and a resting
  pointer asks for a film early. It supersedes ADR-060 and ADR-064 in part, as D1, D3 and D5 say.
- **ADR-082,** on the footer, and on what stands above it.

## 9. Success Criteria

Times are medians of at least four films or loads. "At both sizes" is 1280×800 and 390×844. What "nothing moves" covers
is in § 6.

### Implemented

1. **The footer stays away.** At both sizes, with each answer held back, the footer is out of view from the new page's
   first frame until that page is ready, on Home signed out and signed in, a film, a person, Explore, Search, the
   Watchlist, the Library and History. The same holds for a signed-out visitor sent from the Watchlist to sign in, and
   on Back to each of those pages from far down another, but for R2's limit. (R1, R2, R4, R13)
2. **A wait is quiet, then said.** On each page in R4 that has a spinner, none shows in the first second of its wait,
   and after it the spinner shows and the site's live region says once what is loading, however many loading components
   the wait passes through. On an ordinary visit a screen reader can't find the overlay's status. The way back from
   Google or GitHub still shows its logo at once. (R3, R6)
3. **Offline waits.** With the browser offline before the first read, History, Explore, the Watchlist and the Library
   keep their placeholders and say nothing is empty, and fill in once it is back online. (R5)
4. **Text is never invisible.** The built page preloads two WOFF2 files under the addresses its stylesheet uses, each is
   requested once, and with both held back the text shows in a stand-in font. (R7, R8)
5. **Home starts together.** On a first load of `/` with no sign-in marker, Home's film and Home's code are requested
   before the sign-in check answers. With the film held back, the headline and buttons show once that check has answered
   and Home's code is in, tried with each of the two last. At 390px and 3× density the hero loads `w1280` alone. (R9,
   R10, R12)
6. **A film opens on what was pressed.** From each kind of link in R14's table, with the details held back, the title
   shows at once on the page and in the tab. From a poster card or the calendar whose poster has loaded, so does the
   poster, and from the rest R19 says what stands in its place. When the details come, everything else fades in
   together, and neither the poster nor the title moves in the case § 6 names, the poster's own way there aside (R27).
   (R14, R15, R19)
7. **The details win, and a failure is plain.** A title, poster or still that differs from the note's is replaced once
   the details are in. A film with no still settles into that layout. A failed first read shows today's error page, and
   "Try again" opens the film. One that finds no such film shows "Film not found". (R16 to R18)
8. **Asking early never costs a press.** With an account's 30 early requests spent, a pressed film opens. A press during
   an early request that then fails opens its film. No early request shows a notice, renews a sign-in, leaves the page
   or reloads it. A pointer left on a poster asks once, and one passing over asks for nothing. (R21 to R24)
9. **Nothing moves between pages.** Through Home, a film, Explore and Back, the top bar, the bottom bar and the footer
   stay the same elements, unfaded, and the bars stay in the same place, a phone's fold aside. A return to a page with
   nothing to read again shows it with no animation, at the place R2 gives it. Signed-in Home, returned to after a film
   is marked, waits and then fades in. (R2, R13, R28, R32)
10. **The bar settles once.** On a first load, signed in and signed out, no part of the top bar moves once shown when
    the sign-in is known within a second. With the sign-in held back, search shows after a second. "Search again" before
    that puts the visitor in the search at once. (R33)
11. **A press is never lost.** A link tapped 60 ms after a film's title shows, at a phone's size, opens its page 20
    times in 20 on the page and 20 in 20 on a bottom bar still sliding in, in Chromium, Firefox and WebKit. (R26, R27)
12. **Less motion means none.** With reduced motion on, no page, poster or picture is animated, no placeholder pulses,
    and a spinner still turns. (R29)
13. **No picture pops.** Every place in R31 shows its box until its picture has loaded, then the picture fades in. One
    already shown in the tab appears at once. One that fails leaves what R30 says, and a film's larger poster that fails
    leaves the smaller one if it was there. (R19, R30, R31)
14. **Accessibility scans.** The browser specs' scans pass on the new states, with no new baseline entry.
15. **The footer says what it must.** It holds the year and the site's name, Privacy, Terms, TMDB's logo and its notice
    word for word, and the two controls. Tab reaches them in the order they stand. The palette button shows its short
    name and is named by the full one. (R35 to R37)
16. **Documents.** ADR-081 and ADR-082 are accepted, the status lines of ADR-060 and ADR-064 name what ADR-081 replaces,
    and R42's documents describe what is built.
17. **The footer's height,** measured without the bottom bar's room and the debug links, is at most 64px at 1280px and
    104px at 390px in every palette, and nothing in it is cut off from 320px to 1920px wide or from 12px to 24px
    browser text. (R35, R36)

24. **Back to top stays off the footer.** At the end of Explore, at 390px, 820px and 1280px wide, and with a phone's
    bars open and folded, the button lies over no part of the footer and each of the footer's controls can be pressed. A
    notice showing there covers neither the button nor any of the footer's controls. (R43)
25. [~] **Notices stay off the footer.** At the end of the Library, and of an Explore result too short for the
    back-to-top button, at 390px and 1280px wide, a routine notice covers none of the footer's controls. (R43)
    _Replaced by criterion 26 (amendment of 2026-12-30)._
26. **Notices stay off the footer.** At the end of the Library and of a one-film Explore result, at 390px and 1280px
    wide, a routine notice covers none of the footer's controls. (R43)

### Proven before merge

Measured on a production build of the branch, served on this work's own machine with staging's data behind it. Each film
timed is one its tab hasn't read yet, so no answer comes from the browser's own copy:

18. [~] **Layout shift** is under 0.02 at both sizes, on the cases § 6 names, opening Home and opening a film. It is
    also under 0.02 on Back, from far down another page, to every page criterion 1 names, each when it has to be read
    again, but for R2's limit. It adds up every shift the browser reports, those just after a press included, which the
    usual score leaves out. It runs from the press, the Back or the page load until the page has its content, or its
    error, and every picture then in view has shown or failed. (R1, R2, R11, R13, R15)
    _Replaced by criterion 23 (amendment of 2026-12-29)._
19. **A film's poster and title** show within 0.2 s of the press on a fast line and 0.3 s on the slow one, from a card
    whose poster has loaded, the first film of a visit included. (R15, R20)
20. [~] **A film's whole text** shows within 0.2 s of the press on a fast line, in a wide window, after the pointer has
    rested on its poster for 0.3 s. Each film's early request is seen to be sent and to bring that text. (R21)
    _Replaced by criterion 22 (amendment of 2026-12-28)._

22. **A film's whole text,** on a fast line in a wide window, after the pointer has rested on its poster for 0.3 s,
    shows within 0.2 s of the press for a film TMDB has answered recently, and sooner than with no rest for any other.
    Each film's early request is seen to be sent and to bring that text. (R21)
23. **Layout shift** is under 0.02 at both sizes, on the cases § 6 names, opening Home and opening a film. It is also
    under 0.02 on Back, from far down another page, to every page criterion 1 names, each when it has to be read again,
    but for R2's limit. On a page that turns out shorter than the window, the footer's arrival with the page's content
    isn't counted, since R1 asks for it. It adds up every other shift the browser reports, those just after a press
    included, which the usual score leaves out. It runs from the press, the Back or the page load until the page has its
    content, or its error, and every picture then in view has shown or failed. (R1, R2, R11, R13, R15)

### Proven live

21. **On staging after the merge,** the measurements of criteria 18 to 20 hold with the same scripts, on a wide window
    and a phone's. Read frame by frame, the footer is never in view between the new page's first frame and that page
    being ready, on criterion 18's openings and returns, but for R2's limit. A film opened from a card in the Watchlist,
    signed in, opens the same way. The request log shows early requests marked and none refused in ordinary browsing.
    (R1, R15, R21, R22)

## 10. Open Questions

None.

## Amendments

- **2026-12-28, how soon a rested film's text comes:** criterion 20 gave every film 0.2 s after a 0.3 s rest. Timed on
  the build, that holds only for a film TMDB has answered recently. Its first answer for any other takes about 0.7 s,
  longer than the rest and the 0.2 s together, so no way of asking early could meet it, and keeping TMDB's answers on
  the server stays a non-goal. Criterion 22 replaces it, criterion 21 takes 22's measurement in place of 20's, and goal
  3 and the trial's notes in § 6 say which films they mean (Owner, 2026-12-28). No requirement and nothing built
  changes. ADR disposition: covered by ADR-081.
- **2026-12-29, the footer under a short page:** R1 has a page shorter than the window bring its footer up in the same
  frame as its content, and criterion 18 counted that as a shift. Measured on the build, Back to a History of two films
  is 0.08 on a phone, of which the footer is 0.0728. All that moves otherwise is the bottom bar, sliding back in.
  Keeping the footer down would leave a gap under every short page. Criterion 23 replaces 18 and leaves the footer's
  arrival out there, criterion 21 takes 23's measurement in place of 18's, and § 6 names the case (Owner, 2026-12-29).
  No requirement and nothing built changes. ADR disposition: covered by ADR-081.
- **2026-12-29, back to top over the footer:** the responsive finish moved the button in from the window's edge. At the
  end of Explore that puts it over the shorter footer's palette button, middle included, from 820px up, and over TMDB's
  notice on a phone with its bars open, and the page can't scroll further to clear them. R43 has the button stand above
  the footer and the notices rise with it (Owner, 2026-12-29). D12, criterion 24, R40's `footer.spec.ts`, R42's
  documents and § 6 follow from it. ADR disposition: ADR-082, with ADR-068's status line.
- **2026-12-29, a notice in a short window at the end of Explore:** R43 had a notice keep its ordinary place where the
  window is too short for it above the raised button. As built it stands as high as the window allows, 34px higher in a
  window 275px tall. It lies over the button in either place, so R43 now says what is built (Owner, 2026-12-29). Nothing
  built changes. ADR disposition: covered by ADR-082.
- **2026-12-29, notices over the footer on every page:** code review found a notice over the footer's palette and mode
  buttons wherever the back-to-top button doesn't show. That is at the end of a short Explore result, which criterion 24
  rules out, and at the end of every other page. The old footer had those buttons in the middle, clear of a notice in a
  wide window. R43 now has routine notices stand above the footer on every page (Owner, 2026-12-29). D12, R40's
  `footer.spec.ts` and the new criterion 25 follow from it, and criterion 24 stands as it is. ADR disposition: ADR-082.
- **2026-12-30, a short Explore result on a phone:** criterion 25 named an Explore result too short for the back-to-top
  button at 390px. None is: with one film the page still scrolls far enough to show the button, since it is at least the
  window's height without the footer. Criterion 26 replaces it and names a one-film result at both widths, and R40's
  `footer.spec.ts` says the same (Owner, 2026-12-30). No requirement and nothing built changes. ADR disposition: covered
  by ADR-082.
- **2026-12-30, a film's spinner on a phone held sideways:** R15 put the spinner in the text's place however a film was
  opened. On a phone held sideways that place is under the bottom bar or below the window, so a long wait showed no sign
  of itself. R18 now has it in the middle of the room between the bars for a film opened from an address. For one opened
  from a link, R15 has it above the title in a window with that little height. Either can be over the still's dark
  room, so R15 gives the spinner a background of its own (Owner, 2026-12-30). ADR disposition: covered by ADR-081.
- **2026-12-31, a film's spinner on a narrow phone:** R15 put the spinner under the title in any upright window over
  37em tall. On a phone 320px wide a 68-character title takes eight lines, so in a window from 596px to at least 630px
  tall its spinner was behind the bottom bar, wholly or in part. R15 now has it above the title in a window at most
  24em wide and 45em tall, and states what it leaves: text under 16px, and titles of about 100 characters (Owner,
  2026-12-31). ADR disposition: covered by ADR-081.
- **2026-12-31, a person's spinner in a very short window:** R3 asks for a spinner after a second, and the bottom bar
  can cover a person's where the window is too short to hold it between the Back link and the bar. R3 now states that
  as a limit (Owner, 2026-12-31). ADR disposition: covered by ADR-081.
