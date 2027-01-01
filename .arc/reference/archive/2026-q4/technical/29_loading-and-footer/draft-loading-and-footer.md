# Draft: Page Loading and the Footer

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-26

**Purpose:** Make pages open in one step, with nothing jumping or popping in, and give the site a small, finished
footer. The two meet: today the footer shows under every loading spinner, then jumps away as the page arrives.

Code is named as it stands on `technical/responsive-finish`, which changes many of the same files. The build starts once
that has merged.

---

## Problem / Motivation

**Pages come in piece by piece.** On staging, in one look per page in Chromium on a fast line:

- **Home, signed out.** The bars show at about 0.7 s, then a spinner with the footer under it, the button, the text, the
  headline, the film's credit, the posters one at a time, and the hero's still last, at 1.3 s. On a simulated 9 Mbps
  line the still ends at 2.6 s. The footer's jump alone shifts the layout by 0.12 on a wide window and 0.27 on a phone,
  where 0.1 is the usual limit for a good page.
- **Opening a film.** The page gives way to a spinner and the footer comes up. Then the page comes without its still,
  and then the still. The poster and title that were just pressed had been on screen all along.
- **Explore** holds its shape best, through `GridSkeletonLoader`, but its posters pop in one by one.

**Four causes in the code:**

- Each step waits for the last. `Home` shows a spinner until the sign-in is known, only then does `HomeHero` ask for its
  film, and the still's address comes with that answer. `MovieDetail` starts from nothing.
- Loading states are short. `LoadingContent`'s content mode is 400px tall and `MovieDetail`'s pending state is 60vh, so
  the footer shows beneath both.
- The fonts in `App.css` are requested only when text first needs them, so the first text is invisible until they come.
- Pictures have no fade, and `MovieCard` draws nothing behind a poster that is still loading.

**The footer is large and plain.** `Footer` stacks four centered rows: 128px tall in a 1440px window, and 221px in a
390px one with the bottom bar's room.

## Alternatives

Each was drawn in a private working model of the site, at real size and speed. The page changes and the film's text were
also tried in a throwaway copy of the app, with staging's data.

**How one page gives way to the next.**

- **A fade, with only the poster moving (chosen).** The new page fades in, and the pressed poster travels from its card
  to its place. The page is live throughout.
- **A fade alone.** The plainest, but the pressed poster vanishes and comes back somewhere else.
- **A full crossfade, with React's `ViewTransition`.** It needs no new library, but the browser covers the page with a
  picture of itself while it runs, so presses on the page were lost for about a third of a second. Halfway through, both
  pages' text shows at once.

**How a film's text arrives.** A card from TMDB's lists has the title, poster, still, year, score, genre IDs, release
date and overview. The Watchlist and the Library also store the runtime and the still's aim (`backdrop_aim`). The
certificate, director, writers, stars, tagline, language, studio, cast and crew come only with the film's details.

- **All at once, asked for early (chosen).** The poster and title show first. The still and all the text come together
  once the details are in, and on a computer the details are asked for before the press.
- **In pieces.** What the card knew shows at once and the rest joins it. In the trial the late lines pushed the overview
  down by 124 to 156px on a wide window and 26 to 113px on a phone. Holding exact room isn't possible, since a film may
  have no tagline or two more credit lines.
- **Put the missing facts in every list.** TMDB's lists don't carry them, so each list of 20 films would cost 20 more
  requests.

**The footer.**

- **One line, with quiet buttons (chosen).** 61px tall on a wide window, and two short rows, 95px, on a phone.
- **One line with today's outlined buttons.** The same on a wide window, but a third row on a phone (125px).
- **Two lines.** 93px and 125px. More room than the content needs.

## Decisions

This stays one work unit. The footer can only stop jumping once pages hold their height, and the page changes can't be
judged with the old footer under them. The forecast is about 1,700 changed lines, tests included, with one small change
to the backend (D5). The footer is built first and could merge alone if it is wanted sooner.

### D1. A page holds its height until it's ready

While a page has nothing to show, its area is at least as tall as the window (`100svh`), and the page stands at its top,
on the browser's Back too. So the footer starts below the window, and stays there unless the visitor scrolls or tabs to
it. A page that turns out shorter brings the footer up with it, in the same frame. A page that returns the visitor to a
place on it goes there once its content is in, by the rules it has today: `useDetailLanding` and `useScrollPersistence`
keep the place until then, and `useDetailLanding` leaves a visitor who has moved the focus meanwhile where they are. A
returning grid in Explore or the Library goes to the end of its placeholders while it waits today, with the footer in
view, and that stops. A return far down a grid that loads page by page, in Explore or Search, still follows it down when
the browser has lost the list, so the footer can show between pages. That belongs with the return to a place in Explore,
which has its own entry.

Home keeps no place to return to. Today it opens on Back as far down as the page before had been scrolled, since `Home`
skips its reset there. It starts at its top instead, whether it waits or not.

The held area is empty at first. If the wait passes 1 second, a quiet spinner fades in. Most waits end before that, so
most visitors never see one.

**This holds for every page that can wait:**

| What waits                                             | What it shows meanwhile                   |
| ------------------------------------------------------ | ----------------------------------------- |
| `LoadingContent`, wherever it is used                  | Nothing, then the spinner with its words  |
| `MovieDetail`                                          | D4                                        |
| `PersonPage`                                           | Its Back link, as today, then the spinner |
| `LibraryHistory` and every grid (`GridSkeletonLoader`) | Today's placeholders, with no spinner     |

`LoadingContent` stands in `BaseLayout`, `Home`, `SignedInHome`, `ProtectedRoute` and `Login`, and in `App`'s own
fallback. Two redirects to Home draw it too, `FeaturedRedirect` and a blank search in `SearchResults`: on a first visit
to either there is no page to keep while Home's code loads. The small spinners inside a page or a dialog, such as the
one for more films, stay as they are.

**Being offline counts as waiting.** A first read that is paused because the browser is offline doesn't count as
`isLoading`, so today History says it is empty and a grid says it found nothing. Both keep waiting until the browser is
back online.

**While a page's own code is loading,** the page before it stays, as today: the router makes each change a React
transition, which keeps what's on screen until the next page can draw. A film has no such wait, since its page's code
comes with the app (D4). Opening or leaving the sign-in pages is the exception, as today: the page around them is
rebuilt (D8), so the held page shows.

**Coming back from Google or GitHub** keeps what it shows today, but for one fade (D6). `index.html` draws its own
spinner before the app starts, and `NavBar` removes it. Then `BaseLayout` or `Login` shows the provider's logo and a
message at once, since they explain a longer wait.

_ADR: new. It records that pages hold their height, open in one step and fade in only what's late, and why: D1, and D3
to D8. It supersedes one part of ADR-060, the frame that a film's loading state shares with its error and not-found
states. Those two keep it, and so does a person's page._

### D2. The fonts come with the page

The three TTF files become WOFF2, each split in two by `unicode-range`: basic Latin, and everything else the font has.
`index.html` preloads the two upright Latin files. The rest load when a page needs them, as film pages need the italic.

| Font          | Today, on the wire | Preloaded |
| ------------- | ------------------ | --------- |
| Work Sans     | 151 KB             | 78 KB     |
| Space Grotesk | 58 KB              | 27 KB     |

`font-display: swap` keeps text readable if a font is late. In a trial build, Vite gave the preload links and the
stylesheet the same hashed addresses, so nothing loads twice. `Caddyfile.prod`'s content policy already allows the
site's own fonts, through `default-src 'self'`.

A font that still comes after the text swaps in and changes the text's width, which moves the top bar's links by about
11px. In the trial both fonts came before the bar was drawn, at 9 and at 1.6 Mbps.

_ADR: `none`, a tactical choice._

### D3. Home opens in one step

- **Its film is asked for as the app starts,** without waiting for the sign-in, and together with Home's own code, when
  the address is `/` and the browser holds no sign-in marker (`getInitialAuthenticatedValue`). `featuredFilmQuery` keeps
  that answer, so `HomeHero` finds it there. A visitor signed in through Google or GitHub has no marker, so for them the
  request is wasted.
- **The headline, text and buttons show as soon as the visitor is known to be signed out,** as ADR-046 has it, and wait
  for nothing else. On staging that is 0.1 to 0.2 s after the bars. The still and its credit fade in together when the
  still has loaded. A still that fails leaves the hero as it does today.
- **The credit's room fits the credit.** Where the hero is stacked, `FilmHero` keeps 96px for it on a phone and 128px on
  a tablet, and a longer credit pushes the headline down. These become 7rem and 8rem, so they grow with the browser's
  text. That adds 16px on a phone at the usual text size. Of the 135 films in the hero's list, measured with their
  directors and taglines from 320px to 820px wide and 12px to 24px text, one doesn't fit: "The Assassination of Jesse
  James by the Coward Robert Ford", with 24px text on a phone 360px wide or narrower.
- **Phones get a lighter still.** Below 768px, `HeroArtwork` gives Home's hero TMDB's `w1280` at every density, as the
  film page's narrow layout already does. In four samples that was 149 to 205 KB in place of 290 to 884 KB.
- **Signed in,** Home keeps waiting for the watchlist and the activity (`SignedInHome`), so what those first show is
  settled. They change later only as today, when a list is read again (`useSteadyWatchlist`). The rows below them
  (`WhatsOn`) are read apart and keep their placeholders until they come. The wait is D1's held page, then the whole
  page fades in.

_ADR: in D1's new ADR, the phone's lighter still included, since it trades detail for time. ADR-046 holds unchanged: the
pitch shows before the film, and the spaces stay reserved._

### D4. A film opens on its poster and title

**From a press.** The press notes what the link knows: the film's ID and title, and its poster and still if it has them.
The film page with that ID opens on the note:

1. **At once:** the Back link, the poster in its place, the title (in the browser's tab too), and the empty room for the
   still. The still starts downloading unseen.
2. **When the details are in:** everything else in one fade, the controls under the poster included. The still joins
   that fade if it has loaded, and otherwise fades in by itself when it has. Its framing comes with the details, so it
   isn't shown sooner.

The fade waits for the film's details and nothing else. The controls act once the sign-in is known, as today. Below
1024px their button reads "Mark, rate or log" until then, so on a film opened from an address it can change width after
the text is in. "Your log" is a read of its own (`FilmLog`) at the end of the page, so it keeps today's placeholders
there, and only the footer is below it.

If the details are already in the browser, the page is whole from the start. If they are late, D1's spinner shows in the
text's place after 1 second. A failed read shows today's error page and "Try again".

**The still's band can still go.** `FilmDetail` places the poster and title differently for a film with no still, and a
film known to have none opens in that layout. When the link doesn't say, the page opens with room for one, since nearly
every film has one (all 20 in each of two lists on staging). If the details then say there is none, the poster and title
move once, as the text comes in. If a still fails to load, its band goes and the page moves up, as ADR-060 has it.

**The page's own code comes with the app.** `App` loads each page's code when it is first wanted, so the first film of a
visit would wait for it on the old page. `App` imports `MovieDetail` directly instead. In the trial build that adds 17
KB to the 405 KB of code Home loads, both compressed: under 0.1 s even at 1.6 Mbps. A film opened from its address has
one file less to wait for. Fetching the code in the background was turned down, since a failed fetch would need an
exception to `preloadRecovery`, which reloads the page when code is missing. `e2e/page-titles.spec.ts` holds that code
back to see what the tab reads meanwhile, so that check moves to a page that still loads its own.

**The note** lives in memory, holds only the last film pressed, and goes once the details are in. It isn't written to
the browser's storage or history, so the privacy policy needs no change. Only a press that opens the film in the same
tab makes one, so a new tab opens as from an address. Every link to a film makes one:

| The link                                                                  | What it knows beside the ID and title |
| ------------------------------------------------------------------------- | ------------------------------------- |
| Cards, the large card, the calendar, a film named in a person's biography | Poster and still                      |
| Search suggestions, the rows in History and Recently watched              | Poster                                |
| The hero's credit                                                         | Nothing more                          |

Where the poster isn't known, its box stays empty until the details come. The hero knows its still, but `FEATURED_FILMS`
picks it by hand, so the film page's can be another, and the note leaves it out. That list also shortens one title: "Dr.
Strangelove" grows to its full name when the details come.

**The details win over the note.** Cards in the Watchlist and the Library carry stored addresses, which nightly
maintenance refreshes (`refresh_movie_cards`), so TMDB can have changed a film's title, poster or still since. The page
then takes the new title with the details, and the new picture once it has loaded. A film whose card had no still, and
which has one now, gains the band, and the page moves once. A note's still that fails keeps its room until the details
are in. `MovieCard` redraws only for the fields it compares, and the still isn't one of them, so it joins them.

A biography's link keeps the step it records for Back (ADR-070).

**From an address,** a reload or a new tab there is no note. The page draws the Back link, the still's room and the
poster's empty box, with no title, and everything else comes in one fade. The tab reads "Film" until then, as today.

**The poster's sizes.** `MovieCard` shows TMDB's `w342`, which `FilmDetail` uses too, below 2x. On denser screens
`FilmDetail` uses `w500`, which isn't loaded yet, so it lies over the card's `w342` and the poster is never blank. The
posters in `HistoryEntryRow` and `RecentlyWatched` are `w92`, and `LargeFilmCard` shows a still, so a film opened from
one of those shows the poster's plain box until its own picture has loaded.

_ADR: in D1's new ADR. ADR-060's layout is unchanged, its loading frame aside._

### D5. A resting pointer asks for the film early

When a mouse or pen has moved onto a poster card and stayed 80 ms, the browser asks for that film's details. The press
then finds the answer there or on its way. In the trial:

| From the press to the whole text | Fast line | Slow line |
| -------------------------------- | --------- | --------- |
| No early request                 | 0.43 s    | 0.65 s    |
| Pointer rested 150 ms first      | 0.23 s    | 0.36 s    |
| Pointer rested 300 ms first      | 0.08 s    | 0.19 s    |

Touch has no pointer to rest, so phones always get the first row.

**When it asks.** Only for a film the browser holds no copy of, once for each rest, and one at a time. While the browser
has one on its way no other starts. When it ends, the next is for the poster the pointer has come to rest on since, if
that's another one and the pointer is still there. The same poster is asked for again only after the pointer has left it
and come back. `queryClient` keeps a film for 30 minutes. One it holds opens whole, and a copy older than 5 minutes
refreshes after the press, as today.

**It never uses up a press's limit.** `MovieReadThrottle` allows 60 film details a minute for an account or an address,
however many tabs or people share it. So an early request says what it is, with a query parameter, and
`get_movie_detail` counts it under a counter of its own: 30 a minute, by account or address like the other. A press
keeps its whole 60. The privacy policy already says film page requests are logged and counted this way, so it stays
accurate.

**It is silent.** For an ordinary read, `apiClient` shows a notice when the server fails, renews an old sign-in (and
goes to the sign-in page if that is refused), and reloads the page if someone else has signed in. An early request does
none of these. It isn't tried again unless a page is waiting for it, and it isn't sent at all while a password sign-in
needs renewing.

**A press takes over.** The early request runs under the film's own query key (`movieDetailQuery`), so whatever cancels
or clears that film's data reaches it, a change of user included. If the answer is in, the page uses it. If it's on its
way, the page waits for it. If it had failed before the press, the page asks for itself as it opens. If it fails while
the page waits, sharing the key isn't enough, since the page would be given the failure. So the early request's own
retry rule looks for a waiting page, and with one there runs again at once as the page's request: unmarked, with the
usual notices and a full count of the usual retries. In a probe of the locked query library, a press got its film each
time: during and after an early success, a 429 and a 503.

**What it costs the server.** Each request is one request to TMDB, whose documents put the limit near 40 a second for
the whole site. Nothing on the server keeps the answer. `get_movie_by_id` also refreshes the stored card of a film
someone has saved, as opening the film does. A still with no record yet makes `StillAimService` download it and look for
faces, whose result it then keeps. The server handles eight requests at a time (`gunicorn.conf.py`: two workers of four
threads), and a tab's early requests take up one of them, or more while the server finishes one the visitor has left. An
account or an address can now read 90 films in each minute the server counts, in place of 60, if a script marks some of
them early. A refused early request costs the server a count and nothing at TMDB, so the browser doesn't stop asking
after one.

_ADR: in D1's new ADR, since the limits are what someone would ask about later. It supersedes two parts of ADR-064: its
limit of 60 film page reads a minute, and looking for faces only where a frame is about to need them, since an early
request can look before anyone opens the film._

### D6. The new page fades in, and the poster travels

| What moves                                              | Time   |
| ------------------------------------------------------- | ------ |
| A page's content, or what arrives late in it, fading in | 200 ms |
| The pressed poster, from its card to its place          | 240 ms |
| A picture fading in once loaded                         | 400 ms |

Once the new page can draw, the old one goes at once and the new one fades in. The poster moves with the bars' own time
and curve (`shell-motion.ts`), so on a phone they move as one. The times live in one file beside it.

- **The poster travels** only when a poster card (`MovieCard`) whose poster has loaded opens its film, by pointer, touch
  or keyboard. What travels is the page's real poster, moved with the browser's own animation, so there is no copy to
  clean up. The calendar, search suggestions and the rows in History and Recently watched show thumbnails, and the large
  card and the hero's credit have no poster to move, so a film opened from those only fades in.
- **Nothing is covered or blocked.** Every link and button works from the first frame.
- **Coming back shows the page at once,** with no fade and no travel. That covers the browser's Back and Forward and the
  page's own Back link.
- **A change of filters or search on the same page** isn't a page change, and doesn't fade.
- **With reduced motion** on, nothing fades or travels: everything shows at once. A spinner still turns, since it says
  the page is working. `index.html`'s overlay, on the way back from Google or GitHub, goes at once too, through one rule
  in its styles, and the placeholders stop pulsing, through one in the theme for `Skeleton`.

_ADR: in D1's new ADR, with the crossfade and why it was turned down._

### D7. Pictures wait behind a plain box, then fade in

One shared picture component draws posters, stills and people's photos. It keeps a plain box behind the picture and
fades the picture in once it has loaded. The box is `layer-02`, except where a picture already has its own:
`LargeFilmCard` keeps `layer-01` (ADR-062), and Home's hero and the film page's still keep the dark background
(ADR-060). A picture this tab has already shown appears at once. A picture that fails keeps today's fallback.

Home's rows and Explore keep their placeholder cards until their films arrive, and each poster's box then stays until
its own picture shows, so there is no gap between the two.

_ADR: in D1's new ADR._

### D8. The bars and the footer stay put

**Between pages** they never move, fade or redraw. They sit outside the part of the page that changes. In the trial,
frame by frame at three window sizes, the top bar stayed the same element through Home, a film, Explore and Back, and
only the current page's mark changed. On a phone the bars slide back in when a page opens, if scrolling had hidden them.
That is ADR-068's fold, and it is the same with these changes. Opening a film brings the footer into view today, for 15
to 27 of about 70 frames. With D1 it never came.

Opening or leaving the sign-in pages does rebuild the bars, because `BaseLayout` gives `ShellProvider` a new key there.
They come back in the same place and look the same, so this stays.

**On the first load** the top bar does shift today. The search field stands first at a guessed place, then moves when
the sign-in is known: 12px signed out, and about 200px signed in, as Log and the visitor's name take their room.

So the bar's name and links show at once. The search field, Log and the account control appear together, already in
place, once the sign-in is known and, for someone signed in, their name with it. On staging, signed out, that is 0.1 to
0.2 s after the bar. Signed in, it takes as long as the sign-in check, which is one or two requests. Search is missing
for that time, which is the price of a bar that doesn't move.

- **They wait 1 second at most.** `sessionQuery` retries a failing check without limit. After a second the bar shows
  what today's shows while it waits, and its parts may move once when the answer comes.
- **"Search again"** in an empty list (`GridEmptyState`) ends the wait just as the second does: the bar shows what
  today's shows, and may move once. The press puts the visitor in the search at once, since a phone opens its keyboard
  only for a press.
- **The phone's bar does the same,** and keeps the room for search and the account from the start, as today. So the name
  beside them keeps its size at the usual text size. With large text on a narrow phone it can still give way to the CX
  when Log arrives.

**Signing in or out** changes what the bar holds, so its parts move then, as they do today. That includes a sign-in that
happens without leaving the page.

_ADR: in D1's new ADR. ADR-068's fold is unchanged._

### D9. The footer

| Part                                  | From 1024px | Below 1024px        |
| ------------------------------------- | ----------- | ------------------- |
| © and the year, CineXplorer           | Left        | First row, left     |
| Privacy, Terms                        | Beside it   | Beside it           |
| TMDB's logo and notice                | Middle      | Second row          |
| Palette, light or dark                | Right       | First row, right    |
| Height, without the bottom bar's room | About 61px  | About 95px at 390px |

- **Its content lines up with the page's,** at the same width and inset (`pageContainerProps`).
- **Text** is 14px from 1024px and 13px below, set in `rem`, in `on-muted`. Where it can't fit, at 320px or with large
  text, items wrap and nothing is cut off.
- **The palette and mode buttons lose their boxes.** They keep their menus and focus rings.
- **The palette's button shows a short name:** Marquee, Primer, Carbon, Pajamas or Material. The menu lists the full
  ones, and the button's accessible name is the full one too, which contains the short one. At 390px "GitHub Primer",
  "GitLab Pajamas" and "Material Design 3" would take a third row. The short names all fit in two, though some still
  wrap at 360px.
- **The links read "Privacy" and "Terms",** and "All rights reserved" goes.
- **TMDB's notice stays word for word.** Its logo is 12px tall in place of 18px, at full strength in place of 70%.
  TMDB's terms, FAQ and logo page give no smallest size. They ask for an approved logo, unaltered in color and shape,
  and less prominent than the site's own name.
- **The logo stops being a link.** It leads to TMDB's documentation for developers, which is no use to a visitor, and
  TMDB doesn't ask for a link. Without it, the keyboard's order matches the screen in both layouts, and the second row
  needs no press area.
- **Everything pressable** keeps its 48px area on touch, with none overlapping. The heights above come from the working
  model, so where that rule needs a few pixels more, the rule wins.
- **The room for the phone's bottom bar** stays (ADR-068), and so do the debug links in development, on a row of their
  own.

_ADR: new, a short one of its own: the one line, what TMDB's rules ask of its logo and notice, and why the logo is no
link. The two legal links are covered by ADR-052._

### How we'll know it worked

Measured on staging in a wide window and a phone's, by reading each frame's layout from the press or the page load.
Times are medians of at least four films:

- Opening Home or a film, the footer is never in view before the page is ready, and layout shift is under 0.02. The same
  holds on Back to a waiting page from far down another, but for a return far down a grid (D1).
- From a press on a card whose poster has loaded, the film's poster and title show within 0.2 s on a fast line and 0.3 s
  on the 9 Mbps one, the first film of a visit included. After that nothing that has shown moves, except the poster on
  its way.
- On a wide window, resting the pointer for 0.3 s brings the whole text within 0.2 s of the press on a fast line.
- With an account's 30 early requests spent, a pressed film still opens. A press during an early request that then fails
  opens its film too. No early request shows a notice, leaves the page or reloads it, and a pointer left on a poster
  asks once.
- Home's film and Home's code are requested at the same time. A phone's hero loads `w1280`.
- No text is ever invisible, and no spinner shows on a page's own wait under 1 second, except on the way back from
  Google or GitHub.
- The top bar's parts never move once shown, on a first load signed in or out, or between pages, when the sign-in is
  known within a second and "Search again" hasn't ended the wait.
- A link pressed 60 ms after a film's title appears opens its page 20 times in 20, in Chromium, Firefox and WebKit.
- With reduced motion on, nothing fades or travels.
- The footer is at most 64px tall on a wide window and 104px at 390px, without the bottom bar's room, in every palette,
  and nothing in it is cut off from 320px to 1920px wide or from 12px to 24px browser text.

**What "nothing moves" covers.** These checks run on named cases, and on them nothing that has shown moves, but for the
footer under "Your log":

- Home, signed out, and signed in with films in every row.
- A film with a still, opened from a poster card that matches TMDB's details, by a visitor whose sign-in is already
  known.
- A first load whose fonts come before the text.

Text is at its usual size unless a check names another, and the visitor neither scrolls nor tabs while the page waits.

Elsewhere a page may move to correct what it first showed, and nothing is built to prevent it. The cases known so far:

- **A film page,** when it has no still and opened with room for one, when its still fails, when TMDB's title or still
  isn't the one its card or the hero showed, and when the sign-in comes after the details (D4).
- **Home,** when a row comes back empty or fails, when a list is read again, and under a credit that doesn't fit its
  room (D3).
- **The top bar,** its links when a font comes late (D2), and its other parts when the sign-in takes over a second or
  changes, or "Search again" comes before it, or with large text on a narrow phone (D8).
- **The footer,** when the visitor scrolls or tabs to it, or on a return far down a grid (D1).

### State

- **Resolved:** how pages wait, open and change, what a film shows first, the early request and its limits, the bars,
  the footer, the fonts and the phone's hero. Two new ADRs: loading (D1), and the footer (D9).
- **Open:** nothing that changes the design.
- **Next:** the PRD, then the build once the responsive finish has merged.

## Unknowns and Assumptions

- **Presses were tried in Chromium only.** At a phone's size, 40 of 40 landed 60 ms after the film's title appeared,
  half of them on the bottom bar as it slid in. Today's app and a plain fade did the same. The build repeats this in
  Firefox and WebKit.
- **Signed-in pages were read, not watched on staging.** The bar's 200px shift was measured in the trial copy with
  stand-in replies, so how long search is missing for someone signed in isn't known. The build measures it first.
- **The load of early requests is reasoned, not measured.** The query parameter tells them apart in the app's own
  request log (`RequestLoggingMiddleware`); the web server's leaves it out. With several visitors resting on posters
  while TMDB is slow, a press can wait for one of the server's eight places. If staging's film details slow down once
  early requests are on, the first step is a longer rest before asking.
- **Text caught mid-fade can fail the contrast scans.** `scanWhenSettled` in `e2e/axe.ts` already waits for motion that
  ends. A scan can also run between the title and the text, so tests wait for the text first.
- **A separate fix keeps a film on screen when its refresh fails.** It is planned for after the responsive finish and
  also changes `MovieDetail`, so whichever is built second starts from the other. D4's error page is for a first read
  only.
- **A demo account is being designed.** It adds a button and a line of small text under the hero's buttons, always
  there. Both come with Home's own code, so they show with the headline and nothing in D3 changes. It also changes
  `HomeHero` and waits for the responsive finish, so the order of the two is agreed first.
- **Explore's filters** change `useScrollPersistence` and Explore's bar, and also build after the responsive finish. D1
  changes where that hook's pages stand while they wait. The order is agreed before either starts.

## Scope Boundary (Won't Do)

- **Returning to the same place in Home with the browser's Back.** Home starts at its top (D1). It has its own entry,
  beside Explore's version of the same fault.
- **What Home, Explore and the landing page show,** the hero's list of films, and new sections.
- **Keeping TMDB's answers on the server.** TMDB allows it for up to six months, but the browser's own copy covers most
  repeat visits. Early requests add some for films nobody opens, within D5's limits.
- **Asking early for anything but films:** people, pages, or Home's rows.
- **An opening animation,** an animation library, or a change of router.
- **Other speed work,** such as smaller code files or a different image host.
