# ADR-081: Open Pages in One Step and Ask for a Film Early

## Status

Accepted (2026-12-29)

Supersedes [ADR-060](adr-060-lay-out-the-film-page-around-a-still-a-credit-line-and-people-rows.md) in part (the
loading state's part in the shared frame, and Home's hero keeping its own source rule on a phone) and
[ADR-064](adr-064-aim-film-stills-at-the-faces-in-them.md) in part (the limit of 60 film page reads a minute, and
looking for faces only where a frame is about to need them).

## Context

Pages arrived in pieces. Each step waited for the last: Home showed a spinner until the sign-in was known, asked for its
film only then, and got the still's address with that answer. Loading states were short, so the footer showed beneath
them and jumped away as the page came. Text stayed invisible until its font arrived. Pictures popped in, and a poster
card drew nothing behind a poster still on its way. Opening a film replaced the poster and title that had just been
pressed with a spinner.

Only a film's own details carry its certificate, credits, tagline, cast and crew. TMDB's lists don't, and nothing on
the server keeps its answers. The details take about 0.4 seconds from the press on a fast line and 0.65 on a slow one.

The server handles eight requests at a time, and each film page read is a request to TMDB. A read of a film whose still
has no record also downloads the still and looks for faces in it.

### Alternatives considered

- **Make the loading states of the pages that jump taller.** The next page added would repeat the fault, and a list of
  components misses redirects, a person's page and being offline.
- **Show a spinner at once.** Most waits end within a second, so it would mostly flash.
- **Give each loading component its own second.** A slow page passes through several, and could stay blank through all
  of them.
- **Hold Home back until everything is in.** The words would wait for a picture.
- **Show a film's text in pieces, what the card knew first.** The late lines pushed the overview down by 124 to 156px on
  a wide window and 26 to 113px on a phone. Exact room can't be held, since a film may have no tagline or two more
  lines of credits.
- **Put the missing facts in every list.** Each list of 20 films would cost 20 more requests.
- **Fetch the film page's code in the background.** A fetch that fails needs an exception to the rule that reloads the
  page when code is missing.
- **Count early requests with presses.** A visitor could be refused a film for others they only passed over.
- **Ask early for every poster in view.** That is 20 requests a screen.
- **Limit early requests in the browser.** Several tabs, or people sharing an address, would each have their own limit.
- **Fade alone.** The pressed poster vanishes and comes back somewhere else.
- **Crossfade with React's `ViewTransition`.** It needs no library, but the browser covers the page with a picture of
  itself meanwhile. Presses on the page were lost for about a third of a second, and halfway through the text of both
  pages showed at once.
- **Add a fade at each of the 13 places that draw a picture.** They would drift apart.
- **Show a blurred small copy first.** It costs a second download for each picture.
- **Keep room in the top bar for a signed-in visitor's controls.** Everyone else gets a gap.
- **Let the bar wait for the sign-in without a limit.** A check that keeps failing would leave a visitor without search.
- **Fade on every change of address.** The page would fade on each filter.

## Decision

**A waiting page keeps the window's height and stands at its top.** A page waits while its own first read has brought
neither data nor an error, whatever the reason, being offline included. It is at least `100svh` tall below the top bar,
so the footer stays out of view. An empty message shows only after a read that succeeded. A page that brings a visitor
back to a place goes there once its content is in. Home keeps no place, and starts at its top on every visit.

**The wait is silent for a second.** The held area is empty. After one second a quiet spinner fades in, and its words
are said once through the site's live region. The second counts the page's whole wait, however many loading components it
passes through. Lists with placeholders keep them and have no spinner. Errors and not-found pages keep ADR-060's frame.

**A page fades in once, and only what is late fades after it.** The new page's content fades in over 200 ms, and the old
page goes at once. Every link works from the first frame. A page change is a change of path, with Explore's three
release windows as one page. A return, by the browser or by the page's own Back link, shows at once. What takes an empty
area's place fades in. What takes placeholders' place doesn't, since each poster's box looks like the placeholder before
it. The bars and the footer stay outside what changes. With reduced motion on, nothing fades or moves, and a spinner
still turns. The times live in one file.

**One component draws every picture from TMDB.** It keeps a plain box behind the picture and fades it in over 400 ms
once it has loaded. A picture this tab has already shown is simply there. Each owner says what a failure leaves.

**A film opens on what was pressed.** The link notes in memory what it knows of its film: the title, and the poster and
still if it has them. The page opens on the back link, the poster and the title, with room for the still. Everything
else comes in one fade with the details, and the still joins it or fades in when it has loaded. The details win over the
note. A film page's larger poster lies over the card's smaller one until it has loaded. Without a note, as from an
address, the page opens on the back link and the poster's empty box. The film page's code ships with the app. ADR-060's
layout stands.

**The pressed poster travels to its place.** From a poster card whose poster has loaded, the page's own poster starts at
the card's place and moves to its own in 240 ms, on the bars' curve. Nothing else on the page moves.

**A resting pointer asks for a film early.** When a mouse or pen has stayed 80 ms on a poster, the browser asks for that
film's details, one request at a time, and only for a film it doesn't hold. Touch and the keyboard never do.

- The request carries `early=true`. The server counts these apart, 30 a minute for each account or address, and a press
  keeps its whole 60.
- It is silent: it shows no notice, renews no sign-in and reloads nothing.
- A press takes it over. If it fails while the page waits, it runs again at once as the page's own request.
- A film's still can now have its faces looked for before anyone opens the film.

**Home starts together.** Its film is asked for as the app starts, at `/` with no sign-in marker, without waiting for
the sign-in. The words show as soon as the visitor is known to be signed out and Home's code is in. The still and its
credit fade in together later. ADR-046's order holds: the pitch shows before the film, and the spaces stay reserved.
Below `md` Home's hero takes TMDB's `w1280` at every density, as the film page does, trading detail for time. Signed-in
Home waits for the watchlist and the activity, then arrives whole.

**The top bar shows its parts once.** The site's name and Explore show at once. Search, Log and the account control come
together once the sign-in is known, or after one second. ADR-068's fold is unchanged.

## Consequences

### Positive

- Nothing jumps or pops in on an ordinary visit, and the footer stays out of the way of a waiting page.
- A new page that waits in the shared area, and draws its pictures through the shared component, gets all of this.
- On a computer, a film's text is often there almost with the press.

### Negative

- Early requests add load for films nobody opens. An account or address can read 90 films in a minute, in place of 60,
  if a script marks some of them early.
- Search is missing from the top bar until the sign-in is known, a second at most.
- A page can still move to correct what it first showed: a film whose still is missing or fails, a stored title that is
  out of date, a row on Home that comes back empty.
- The film page's code is part of the app's first download, about 10 KB compressed.

### Risks

- The load is reasoned, not measured. With several visitors resting on posters while TMDB is slow, a press can wait for
  one of the server's eight places. The app's request log tells early requests apart. If film pages slow down, the first
  step is a longer rest before asking.
