# PRD: Person Pages

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Pending Dependencies
**Created:** 2026-12-18
**Updated:** 2026-12-21

**Related Work:**

- ⏳ Depends on: Film cards - the card, the row and grid sizes and the card's focus margins this page is built from (§ 6)
- ⏳ Depends on: Explore's paging after a refused page - a change to the same grid, which merges first (§ 6)

---

## 1. Introduction/Overview

The film page (`/movie/:id`) names up to twenty cast members and its main crew, with photos, and none of them leads
anywhere. `PersonName` (`frontend/src/components/movie/detail/PersonName.tsx`) draws every name as plain text, and
ADR-060 kept it so until the app had person pages of its own. A visitor who likes a film and wonders what else its
director made, or where they have seen an actor before, has to leave the site to find out.

Much of what a person page needs exists. The server has a people service with a popular list and a name search
(`PeopleService`), but no read for one person. The frontend has an unrouted placeholder (`PersonDetail`), and a shared
frame for a detail page's loading, error and not-found states (`DetailPageState`).

This work gives each person a page, and links to it:

- **A page for each person,** with who they are in a compact header, the films they are best known for in a row, and
  every film in a grid, newest first, as the cards used everywhere else.
- **Every name on the film page is a link** to that person's page.
- **"Back" retraces steps** from a film to a person to another film, each time to the link the visitor pressed.

The design was settled in `draft-person-pages.md`, which holds the measurements and the alternatives weighed. Every
binding decision is stated here.

**Terms.**

- **Role:** one of the six things the page credits a person with: acting, or one of five crew jobs (R10).
- **Acting credit** and **crew credit:** one entry in a person's film credits from TMDB, with a character and a billing
  order, or with a job.
- **Released:** a film whose release date is today or earlier, by the server's date in UTC. Any other film is
  **upcoming**.
- **Step:** one page behind the visitor on a walk between films and people, as "Back" keeps it (R28).
- **Row** and **grid:** the cards' two arrangements. A row is a short chosen list that scrolls sideways, and a grid is
  everything in a collection, and wraps (`cardLayout`).
- **Phone** means below the theme's `md` breakpoint (768px), and **wide** from it up.

## 2. Goals

1. Every name on the film page opens that person's page.
2. A visitor sees every film a person acted in or had a main crew job on, newest first, as the app's usual cards, with
   their own marks on them.
3. The films a person is best known for come first, and are the ones a reader would name.
4. A person who does several jobs can be narrowed to one, and each film says what they did on it.
5. A signed-in visitor can read how many of the films shown they have seen.
6. "Back" returns a visitor through each film and person they came by, to the link they pressed and the height it had.
7. A person with one film, no photo and no biography still has a page that reads as finished.
8. Once a person's films have arrived, the page draws and filters them as quickly for 600 as for 30.

## 3. User Stories

- As a visitor who liked a film, I want to see what else its director made, without leaving the site.
- As a visitor who recognizes an actor, I want to find where I have seen them.
- As a visitor looking at someone who acts and directs, I want to see only what they directed.
- As a signed-in visitor, I want to see which of a person's films I have seen, and mark more as I go.
- As a visitor going from film to person to film, I want "Back" to take me where I was, not to the start of a list.
- As a phone user, I want to see that a name opens something, with no hover to tell me.
- As a keyboard or screen-reader user, I want each person to be one link, and focus to return to where I left it.

## 4. Requirements

Every requirement is **P0**.

### The page

**R1.** `/person/:id` opens a person's page, where `:id` is TMDB's ID for the person. It is open to everyone, signed in
or not. The route renders outside the padded page container, as the film page does: `AppLayout` leaves the container out
for this route too, and the page puts its content, and `DetailPageState` its states, in a container with
`pageContainerProps`. So the page is as wide as the app's others, and it never scrolls sideways. Every link and button
on it has the scroll margins the film page gives its own (`clearOfTheBar` and `ringRoom`, in `FilmDetail`), so whatever
takes focus rests clear of the top bar with its ring whole, where the window has room for it. The cards bring theirs,
and `TextLink` has none.

**R2.** At every width the page reads, and tabs, in this order: the back link (R29), the header (R4 to R9), "Known for"
(R14), and the films (R16 to R20). The person's name is the page's only `h1`. "Known for" and "Films" are sections named
by their `h2`, each 36px below what comes before it, and 28px on a phone. Sizes and spaces that this document doesn't
give are the film page's and the cards', or left to the build.

**R3.** The page has the film page's states, through `DetailPageState`:

- **Loading** shows the spinner.
- **Not found,** when the read answers 404: "Person Not Found", and "The person you're looking for doesn't exist or has
  been removed."
- **Error,** for any other failure, an `:id` that isn't a number included: "Error Loading Person", and the message the
  server sent, or the failure's own where it sent none (`getErrorMessage`).
- Focus on one state's back link passes to the next state's, as it does on the film page.

Each person's page starts afresh. It opens at its top, unless R31 gives it a place, with the biography cut and the row
at its start. A second address for the same person, as after choosing a role, leaves the page where it is.

### The header

**R4.** The header holds the portrait, the name and facts, and the biography:

- **Wide:** the portrait is 200px across, with everything else in a column 32px to its right. The biography is at most
  860px wide.
- **Phone:** the portrait is 124px across, with the name and facts 16px to its right. The biography runs the full width
  under both.
- The portrait is 2:3 with the film poster's corners, cropped to fill at 50% across and 20% down, and is named "Photo of
  {name}". It is TMDB's `h632` size at every width, since the next one down, `w185`, is narrower than 200px.

**R5.** A person with no photo, or whose photo fails to load, gets a small round form in the portrait's place: their
initials on the neutral field `PersonCard` uses, by the same rule, hidden from assistive technology. It is 112px across
when wide, with the name and facts 24px to its right, and 88px on a phone, 16px from them. They are centered on its
height. The biography runs under both at every width, at most 980px wide. A failure counts against that photo's path
only.

**R6.** The name is 36px when wide and 24px on a phone, and breaks inside a word only where it has to. Under it, each
fact has its own line, the roles in the page's text color and the rest `on-muted`, and a missing one leaves no line:

- **Roles:** up to three, joined by commas, in the order R15 gives ("Writer, Director, Actor").
- **Born:** "Born August 4, 1983 in Sacramento, California". With only a date, "Born August 4, 1983", and with only a
  place, "Born in Sacramento, California". The place is TMDB's text as it stands.
- **Died:** "Died March 1, 2001".

Dates are read as calendar dates, as the film page's are (`calendarDate`), so they don't shift with the visitor's time
zone. The page shows no age and no gender.

**R7.** The biography is cut at four lines with "Read more", which becomes "Show less", by the film overview's rules
(`FilmOverview`): the button shows only when the text is longer than four lines, and a key press keeps it in view as it
moves. Line breaks in the text are kept.

Under the text is one line. "Read more" is at its left, as the app's ghost button, with its label in line with the text.
The links that leave the site are at its right, in small `on-muted` text: the Wikipedia credit (R9), where there is one,
then **More on TMDB** (`https://www.themoviedb.org/person/{id}`), with a "·" between them. Where they don't fit beside
the button, the links take a second line, still at the right.

- Each link opens in a new tab with `rel="noopener noreferrer"`, and has an accessible name that starts with its visible
  text and says what it opens in a new tab.
- A person with no biography has "More on TMDB" alone, under the facts.

**R8.** When the biography is whole, opened by "Read more" or short enough not to be cut, film titles in it link to
their films:

- A title links where its release year follows it in parentheses, as in "_Lady Bird_ (2017)", and the page shows a film
  of that exact title whose year is the same or one away. The title has to stand as whole words, and a longer title
  comes before a shorter one inside it.
- A film with the very year comes before one a year away. If two still fit, there is no link.
- Only the first mention of each film links, so "Back" has one place in the text to return to.
- A link is in the color of the text around it, with the fine underline names have on the film page (R22).
- The browser finds them from the biography and films it has read, and adds them only as the page is drawn. The one
  change to TMDB's words is R9's.

Cut text holds no link, so none can take focus where it can't be seen. Other people a biography names are not linked:
TMDB gives no IDs for them, and a name alone can be someone else.

**R9.** A biography TMDB took from Wikipedia says so, in place of TMDB's own words: "From Wikipedia, CC BY-SA", with
"Wikipedia" linking the article and "CC BY-SA" the license. It shows whether the text is cut or whole. The server finds
the credit, takes it out of the text and returns where it leads. That is the one change made to TMDB's words, and
nothing of the text is stored:

| Where in TMDB's text | What it looks like | The article |
| --- | --- | --- |
| The end | A sentence that starts "Description above from the Wikipedia" or "Description above is from the Wikipedia", and ends with "Wikipedia" | What it names, up to "licensed under" |
| The end | `Source: Article "…" from Wikipedia`, and whatever follows on that line | What is in the quotation marks |
| The start | "From Wikipedia", with or without ", the free encyclopedia" | None |
| The end | "From Wikipedia" the same way, "Wikipedia" alone after the last sentence, or a note in square brackets that ends "from Wikipedia" | None |

- In the first form the word "article" usually comes before the name. It can also be missing, run into the name, or come
  after it. It is not part of the name, and neither are a leading "about" or the spaces and commas around it.
- A text can have an opening credit and a closing one. Both come out, and the one that names an article decides.
- An article links to `https://en.wikipedia.org/wiki/{article}`. With none named, the link is Wikipedia's search for the
  person's name (`https://en.wikipedia.org/w/index.php?search={name}`), which opens the article when the name is its
  title.
- The license is version 4.0 (`https://creativecommons.org/licenses/by-sa/4.0/`), which Wikipedia's text is under today,
  or 3.0 where the credit says 3.0.
- A period or colon that closes the credit goes with it, and so do the spaces and empty lines it leaves at either end of
  the text, no-break and zero-width spaces included.

Over the 258 biographies that mention Wikipedia in the responses saved for the draft, these forms take out every credit.

### Which films show

**R10.** A person's films come from their acting credits and from five crew jobs, by the same TMDB job names the film
page groups its crew by (`crewJobs` in `filmCredits.ts`). A film with no other credit doesn't show, such as one the
person only produced or is only thanked in. TV credits never show, and the page doesn't mention them.

| Role | TMDB credits | Its value in the address |
| --- | --- | --- |
| Actor | Any acting credit R12 keeps | `actor` |
| Director | Director | `director` |
| Writer | Writer, Screenplay | `writer` |
| Cinematographer | Director of Photography | `cinematographer` |
| Editor | Editor | `editor` |
| Composer | Original Music Composer, Composer | `composer` |

The page uses these six names in the header, on the buttons and in the captions. Where two roles tie, this table's order
decides.

**R11.** A film shows when it passes the catalog's quality rules (`apply_data_quality_filters`: the blacklist, a poster,
a title, a genre and an overview, and a valid release year), with no minimum number of votes, as in search, since a
little-known person's films have few. A film that TMDB flags `adult` or `softcore` never shows. Search
(`MovieService.search_movies`) and browse (`build_tmdb_params`) ask TMDB to leave adult films out, and a person's
credits come with them, so this read drops them itself. A person TMDB flags as adult gets the page anyone gets, since
they can have films that pass like anyone's.

**R12.** An acting credit doesn't count in three cases. A rule here drops the credit and not the film, which still shows
if the person has another role on it.

- **As oneself, outside fiction.** The character means the person, and TMDB's genres include Documentary (99), TV Movie
  (10770) or Music (10402). The character means the person when it is "Self", "Himself", "Herself", "Themself",
  "Themselves" or the person's whole name, in any case, and what follows is nothing or a separator: a hyphen or dash, a
  slash, a comma, a colon, a semicolon, an ampersand, or an opening parenthesis or bracket. So "Self - Host" and "Self
  (uncredited)" do, and "Selfridge" doesn't.
- **A reused recording, in any film.** The character has a word that starts with "archiv", other than "archivist" and
  "archives".
- **A blank character, in a documentary.**

A part as oneself in a fiction film counts like any other, in the grid, in "Known for" (R14) and toward the header's
roles (R15). The rules aren't exact, and that is accepted: a filmed roast that TMDB files under Comedy shows, a hosting
part in a film it files under Music doesn't, and a recording credited as "(Footage)" alone does, since that word is in
the names of real parts too.

**R13.** Each film is one entry, however many credits the person has on it, with every role they had, in R10's order,
and their characters in TMDB's order. A blank character is skipped, and so is one that repeats another but for its
capitals. In a character that means the person (R12), the name or word at its start becomes "Self", with the rest kept,
so "Himself - Host" reads "Self - Host".

Films run newest first by release date, upcoming ones included, so those come first. Films with the same date go by the
most votes, then by the lower TMDB ID.

### Known for

**R14.** A person with more than 12 films on the page, upcoming ones included, has a row of the films they are best
known for, at most ten, under the heading "Known for".

- Each released film scores its number of votes: whole if the person has a crew role on it or is among its first five
  billed (TMDB's `order` 0 to 4), and a quarter otherwise. The highest scores come first. A film with several credits
  scores by the one that gives it most. Films with the same score go by the newest release date, then by the lower TMDB
  ID.
- An acting credit whose character contains "uncredited", in any case, doesn't count here. Its film can still be in the
  row by another credit, and shows in the grid either way.
- A small part in a much seen film can reach the row now and then. That is accepted.
- A film with no votes scores zero and comes last. The row holds fewer than ten where upcoming films and uncredited
  parts leave fewer, and is left out where they leave none.
- It follows the cards' row rules: whole cards when wide, with a round arrow on each edge that has more, as Next Up and
  Favorites have. On a phone it swipes, with part of the next card in view.
- It is built from Home's row of cards (`PosterScroller`), which gains one thing, what to draw under each card, with
  `usePosterScroll`, `useRowCardLayout` and the edge arrows (`rowArrowProps`). It doesn't use Home's header arrows
  (`PosterScrollButtons`), or `OrderedMovieRow`, which carries ordering and dragging. Home's rows don't change.
- An arrow that goes out of reach while it has focus passes focus to the first film wholly in view, once the row has
  settled, as the people rows do (R24).
- Choosing a role (R17) doesn't change the row.

**R15.** The header's roles (R6) come from every film the page shows, upcoming ones and uncredited parts included:

- Each film adds its votes once to each role the person had on it: whole for a crew role or a part billed in the first
  five, and a quarter for a lower part. The quarter goes by the role's own credit, so a small part in a film the person
  also directed adds a quarter as acting. Of several parts in one film, the one that adds most counts, uncredited ones
  included.
- The roles go by their totals, and the line shows the first three. A role with less than a fifth of the first one's
  total is left out. Roles with the same total go by their number of films.

### The films

**R16.** Under the heading "Films", every film shows in a grid of the app's film cards (`MovieCard`), with the visitor's
marks and the card's own controls, working in place as they do in any list. Marking a film never takes it off the page.
A person with no films to show has the heading, and "No films to show." under it.

**R17.** A person with more than one role has a filter beside the heading: "All", then each role with its number of
films, the most films first. They are buttons at every width, in a group named "Role", each saying whether it is pressed
(`aria-pressed`), and at least 48px tall where a finger is likely to press them (`touchTarget`). When wide, the heading,
the buttons and the count (R20) share a line, and wrap where they have to. On a phone the buttons have the line under
the heading and the count.

- Choosing a role filters the grid without another request to the server.
- The choice is in the address (`?role=director`), so a refresh, a shared link and "Back" keep it. "All" takes it out.
  Choosing replaces the address, so the browser's own Back leaves the page instead of stepping through roles, and it
  keeps the steps behind the page (R28).
- A value that isn't one of the person's roles shows every film, with "All" pressed.
- The role stays with this page: no link to a film, a person or a collection carries it, except in the step that brings
  the visitor back (R28). The top bar's sign-in link still returns to the page as it was, role included
  (`signInPathFor`), as it does everywhere. Coming back that way, the page has no steps behind it.

**R18.** Under each card, in the grid and in "Known for", one line says what the person did: their crew roles, then
their characters, joined by commas, as in "Director, Writer". It is in the card line's small `on-muted` text, 20px tall,
and is cut with an ellipsis where it doesn't fit.

- For a person with more than one role, a film they acted in with no character named says "Actor" in its place. Under
  the Actor filter the line is the characters alone. There, and for a person whose only role is acting, a film with no
  character keeps the line's space empty.
- Under a crew role's filter the cards have no line, since every one would say the same word. Nor do the cards of a
  person whose only role is a crew one, in either place.
- "Known for" isn't filtered, so its lines don't change with the filter.

**R19.** The grid draws only the rows near the screen, as Explore's and the Library's do:

- The part of `VirtualizedMovieGrid` that measures its width, works out its rows and draws them becomes a component that
  Explore's grid and this one share. It takes the films, what to draw under each card and how tall that is. Explore's
  grid keeps its reading, paging, header and states, and what a visitor sees there doesn't change.
- Its row height is computed and not measured: the card's, plus 20px where the cards have R18's line. When that height
  changes, as when a role takes the line away or brings it back, it works out every row again, even where the number of
  rows stays the same. `@tanstack/react-virtual` keeps the heights it had unless it is told to, and Explore's grid tells
  it only when its width changes.
- It measures its distance from the top of the page again whenever anything above it changes height, as the biography
  does when it opens, or the buttons when they wrap. Until then, the rows in view could be left undrawn.
- It can bring the row of a given film to a given height in the window, for R31.

The Library's grid is unchanged.

**R20.** A signed-in visitor reads how many of the films in the grid they have seen, at the right of its heading: "Seen
12 of 38". A film is seen when it has the visitor's Watched mark. The count takes in released films only, follows the
filter, and is left out when there are none. It uses the marks the cards show: the latest save confirmed in this tab
(`useConfirmedMovieRecords`), however old, and the read's mark where there is none. So the two agree whenever no save is
on its way. A mark pressed on a card shows there at once, and in the count once it is saved. A viewing logged from a
card shows in both once it is saved. A save that fails leaves both as they were.

### Names as links

**R21.** Every name on the film page links to that person's page, through `PersonName`: the credit line, the writers and
stars, and the cast and crew rows. The address carries the film page's own query, by R28's rule. The film page still
names everyone in a documentary, so a name there can open a page without that film, or with no films at all. It can't
know that beforehand, and the name links all the same. "Full cast and crew" and "More on TMDB" still lead to TMDB.
Directors' names in Home's hero (`HeroCredit`) and in the search suggestions (`MovieSuggestionRow`) stay text.

**R22.** In the credit line and the credits band, a name is the app's text link (`TextLink`), with its color set to the
text around it, as film titles in History have (`HistoryEntryRow`), and a fine underline. It has no mark for leaving the
site. The comma after a name is outside its link. The lines keep their fitting rules: which names show, and which are
counted, doesn't change.

**R23.** In the cast and crew rows each person is one link and one Tab stop, named by their name alone. The link holds
the photo and the name, and answers a press anywhere on the card, the character or groups under the name included. The
name is underlined on hover and keyboard focus, and the focus ring shows whole inside the row.

**R24.** The cast and crew lists no longer take focus themselves, since the people in them do. The row brings a person
who takes focus into view. An arrow that goes out of reach while it has focus, at the row's end or on narrowing below
`md`, passes focus to the first person wholly in view, once the row has settled, so taking focus doesn't move the row.
Today it passes it to the list (`PeopleRow`). As today, it passes nothing on when the visitor has moved focus elsewhere.

### Getting there and back

**R25.** "Back" retraces steps between films and people. `BackToCollectionLink` leads to the page the visitor came
through, named for it ("Back to Greta Gerwig"), then to the one before that, and, when no step is left, to the
collection its address names, as today.

**R26.** Four kinds of link add a step: a name on the film page (R21), and on a person's page a film in "Known for", in
the grid or in the biography. Every other link works as it does today. A film chosen in the search suggestions, for
example, has no steps behind it, and its "Back" leads where it does today.

**R27.** The steps travel in the browser's navigation state, not in the address:

- They are added as the link is pressed, by a plain click, a tap or Enter. A press that opens a new tab or window is
  left to the browser, and carries none, "Back" included. `TextLink` and the film card (`MovieCard`, `MovieCardTitle`)
  pass only an address to the router's link today, and both gain this.
- They stay with the page through a refresh, and can come back with it when a closed tab is reopened. A duplicated tab
  has them too. A link opened in a new tab, or an address opened from outside, has none, so "Back" there reads the
  address alone: a person's page whose address names no collection leads to the same one a film page does today, as
  "Back to Results".
- A state the page can't read counts as none. The number of steps has no limit.

**R28.** A step holds the page's address with its query, the name "Back" shows for it, which link was pressed, and how
far that link's top was from the top of the window.

- **Which link** is its place on the page and the film or person it leads to. The places are "Known for", the grid and
  the biography on a person's page, and the directors, the writers, the stars, the cast and the crew on a film's. One
  person can be in three of those on one film.
- **The address a link leads to** carries the current page's query, as a film card's does today, so that the collection
  behind the walk isn't lost. It leaves out the role, `page` and `tmdb_page_start`. `BackToCollectionLink` leaves the
  role out of the collection's address too.

**R29.** The back link stands on a row of its own at the top of a person's page, in the film page's form: the arrow
alone below `lg`, and the arrow with the place's name from it. It reads the steps itself, so it leads the same way from
the loading, not-found and error states, on both pages. Its accessible name is its full label at every width. From `lg`,
a name wider than 320px is cut with an ellipsis.

**R30.** Pressing "Back" opens the last step's address, with the steps before it, and with the place to land on: the
link and its height. The page takes the place out of the state as it opens, loaded or not, and leaves the steps. So a
refresh, or a later return by the browser's own Back, opens the page at its top, and "Back" still works.

**R31.** Once the page has what it needs to draw the link, it brings the link to the height it had and gives it focus,
without animation:

- A biography the link is in is opened first. A row is moved at once to bring the link wholly into view, where the rows'
  own `reveal` (`usePosterScroll`) glides unless the visitor prefers reduced motion. The grid draws the film's row.
- Where that height would leave the link partly or wholly out of view, as after a phone is turned on its side, the link
  goes just inside the window, clear of what covers its top and foot by its scroll margins, which the film page and R1
  give every link. A link too tall for that room shows its top. Where the page can't scroll that far, it goes as near as
  it can.
- If the link isn't there, as when a narrower window has dropped a name from its line, the first other link on the page
  to the same film or person stands in for it. With none, the page opens at its top.
- If the visitor has put focus anywhere by then, the page doesn't land: it stays where it is, and so does focus.
- Landing happens once. A later change of layout, such as an image that fails to load, isn't corrected.

This takes the place of the film page's own start at its top (`MovieDetail`) when there is a place to land on.

**R32.** The browser's own Back and Forward open another film or person at the top, as they do another film today.
Between two addresses of the same film or person the page stays where it is, also as today.

### Reading a person

**R33.** `GET /api/people/{person_id}` returns a person and their films. `PeopleService` makes one request to TMDB,
`person/{id}` with `append_to_response=movie_credits`, and does the choosing: R9 to R15 are its work, and the browser is
left with the filter, the captions, the biography's links and the count. It returns:

- The person's ID, name, photo path, birth date, birthplace and death date.
- The biography without its Wikipedia credit, and, where there was one, the article it names, if any, and the license's
  version.
- The header's roles, in order, and the "Known for" films' IDs, in order.
- Every film, in R13's order, in the shape lists use today (`MovieListItemSchema`), with its roles, its characters and
  whether it is released. A signed-in visitor's films carry their marks, added as every list's are
  (`MovieEnrichmentService`), from that visitor's records only.

Nothing is stored or cached on the server.

**R34.** It fails as the film page's read does (`get_movie_by_id`): 404 for a person TMDB doesn't have, 400 when TMDB
rejects the request, 503 when it is busy, 504 when it times out, and 502 for any other failure or a reply that isn't
valid. A reply is valid when it has a name and both lists of credits, and each credit has an ID and a title, with
whatever else it carries of the right type. Anything else can be missing, empty or null, as a release date often is: R11
then drops the film, a missing `softcore` counts as not flagged, a missing `order` as a lower part, and a missing vote
count as none. No TMDB text or status reaches the client.

**R35.** The read is limited as search and browse are: 60 requests a minute (`MovieReadThrottle`) for each account, or
each address when signed out, on a counter of its own. Past it, the answer is 429 with `Retry-After`.

**R36.** The browser reads it through a query from `lib/queries.ts`, with the app's usual times (`queryClient`): a page
opened within five minutes of a read uses it, and one opened later shows it and asks again. A read no page is using is
kept for thirty minutes, so "Back" shows a person at once. A page left open doesn't ask again by itself. Signing in or
out clears the read, as it does every one but the session's (`resetUserQueries`): a person's page that is open asks
again at once, and any other when it is next opened. Marking a film asks for nothing.

### The privacy policy

**R37.** `PrivacyPolicy` changes in the same pull request, with its effective date set to the day the change merges:

- The requests it counts ("film suggestions, searches and film lists") gain person pages.
- What the site keeps in the browser gains the films and people a visitor came through and their place on each,
  including any search text in those pages' addresses, until they close the tab.
- One sentence beside that list says that reopening a closed tab, or restoring the browser's last session, can bring
  back what is kept until the tab closes. It holds for the items already there as well as this one.

The policy and the terms are read against the finished work before it merges, for anything else it made untrue.

### Tests and documents

**R38.** Server tests cover each rule in R9 to R15 with its exceptions, R34's failures, the limit, and the marks for the
visitor, for another user and for no user. The credits and biographies in them are made up, in the shapes TMDB sends.

**R39.** Component tests cover the header with each fact and its absence, a missing and a failed photo, the biography's
cut and links, the filter and its address, the captions, the count as a film is marked, the four kinds of link's steps,
and landing: each place, each fallback, focus the visitor has moved, and a change of layout after it. Explore's grid
keeps its tests, with no change to what they assert.

**R40.** Browser specs, on the local target, with a made-up person in the catalogue (`e2e/catalogue.ts`, for
`/api/people/{id}`) and stand-in images:

- A person's page at 1280px, 800px, 390px and 360px, with axe scans in both color modes at 1280px and 390px, for a
  person with everything and for one with a single film, no photo and no biography. `axe-baseline.ts` learns the route
  and gains no entry.
- The grid with 200 films, all of them with one crew role and one with a part as well: only the rows near the screen are
  drawn, at the top, in the middle after the biography opens, and after a role is chosen.
- A comparison run by hand once before merge, and not in CI: two made-up people alike but for having 600 films and 30,
  at 390px on a processor slowed four times.
- A walk from Explore to a film, a person, a second film and back through each to Explore, with pointer, keyboard and
  touch. It checks each landing's link, its height to within 2px, and focus. Run it once each in WebKit and Firefox
  before merge.

**R41.** The film page's specs change with the names. In `movie-detail.spec.ts`, the people rows' keyboard scrolling,
the lists' focus ring and the arrow that hands focus to its list are replaced by what R23 and R24 say, and names are
found as links. The tests of `PersonName`, `PersonCard`, `PeopleRow` and the film page's credits follow.

**R42.** The work delivers two new ADRs (§ 8), and updates the documents that describe what it changes:

- The three accounts of browser coverage: `QUICK-REFERENCE.md`, `TECHNICAL-OVERVIEW.md` and
  `strategy-testing-methodology.md`.
- `strategy-component-styling.md` and the comment on `TextLink` itself, which both say a link in the color of its text
  isn't `TextLink`. The app already sets `TextLink`'s color for that, and both will say so.
- `TECHNICAL-OVERVIEW.md`'s routes and services, `strategy-data-quality.md` with what a person's credits add to the
  quality rules, and `strategy-pagination.md` with the grid's shared part.

## 5. Non-Goals

- **TV credits,** and any note about them. The app has no TV pages to send anyone to.
- **Awards, trivia, photo galleries, social accounts, age and gender.** TMDB doesn't give the first two, and the rest
  aren't what the page is for.
- **Filters other than role, sorting other than newest first, and hiding films already seen.**
- **Finding people:** a search for people, a list of popular people, following a person, or statistics about the people
  a visitor watches.
- **Links for names outside the film page,** in Home's hero and the search suggestions, and links for genres, studios or
  any other fact.
- **The Library's grid** (`LibraryGrid`), which measures its own rows (`useMeasuredLibrary`) and moves focus when a film
  leaves (`useGridCardFocus`), and Home's rows.
- **The phone's bottom bar.** A person's page isn't one of its destinations.

## 6. Technical Considerations

**Film cards come first.** The card this page shows, its sizes and its controls are decided in ADR-061, whose change is
complete and not yet on `main`. This work expects from it, under these names: `cardLayout` for a row's and a grid's
sizes, `useRowCardLayout`, the card's fixed height of its width × 1.5 + 28px (`CARD_TEXT_HEIGHT`), and `clearOfTheBar`
and `ringRoom` on a card's link. If a name differs once it merges, this work follows what merged.

**Two other changes touch Explore's grid** (`VirtualizedMovieGrid`):

- One stops its automatic paging after the server refuses a page, and puts the error and its Retry at the grid's foot.
  It merges first, and this work starts from a `main` that has it.
- The phone's bottom bar also needs the grid to measure its distance from the top again, for the filters above it.
  Whichever of the two is built second uses the first's. The bar also plans scroll margins for every page's content,
  clear of both bars. Once both have merged, those serve this page in place of R1's.

**The job names live in two places:** on the server for this read, and in `filmCredits.ts` for the film page. Each names
the other in a comment.

**The size of a read.** For the people on 25 popular films, the films come to 15 KB at the median and 324 KB at most,
before the roles and the visitor's marks. The site sends its replies uncompressed today (`Caddyfile.prod` has no
`encode`, and Django's `MIDDLEWARE` nothing that compresses them), so on a slow connection the longest lists take longer
to arrive.

**TMDB's terms** (§ 1.C) forbid derivatives of its content. Links in a biography are taken as allowed on the ground
ADR-046 gives for mirroring a still: they are added only as the page is drawn, and nothing is stored. The one change to
the words is TMDB's own credit to Wikipedia, which gives way to a credit that links the article and the license (R9).
That is taken as allowed too, since the words credited are Wikipedia's, whose license asks for the credit and not for
its wording.

**No new dependency.** The shared grid uses `@tanstack/react-virtual`, which Explore's grid already does.

**Size.** About 4,100 to 5,700 changed lines with tests, as one pull request. The read, the page and the links are no
use without each other. The grid's shared part could land first, and would change nothing a visitor sees. The work is
built as soon as what it waits for has merged, and launch doesn't wait for it.

## 7. Design Considerations

- The header was compared as a working mock of six real people at 1280px and 390px. Against a film still with the
  portrait over its foot, the portrait alone brings the films up 190px on desktop and 52px on a phone.
- **Touch.** The filter's buttons, "Read more", the back link and the rows' arrows are touch targets (`touchTarget`).
  Names in a line of text, and the links under the biography, are inline links and keep their text's size.
- **Contrast.** The links under the biography and the caption lines are `on-muted` on the page, a pair the contrast
  checks already hold (`textOnSurfaces` in `contrast-checks.ts`).
- **Motion.** Rows scroll by arrow without animation under `prefers-reduced-motion`, as the app's other rows do
  (`usePosterScroll`).

## 8. Design Decisions

- **D1: the films are the page** (R2, R4, R16), over a page that leads with the biography. A compact header leaves the
  screen to the films, as Letterboxd's person pages do. Full credits behind extra presses drew complaints when IMDb did
  it. _ADR:_ 069.
- **D2: a row, then a grid** (R14, R16), by the cards' own rule: a short chosen list is a row, and everything in a
  collection is a grid. _ADR:_ 069.
- **D3: acting and five crew jobs** (R10), over every credit, which for a prolific director adds dozens of films they
  only produced or were thanked in. _ADR:_ 069.
- **D4: parts as oneself in fiction only, and no reused recordings** (R12), over leaving every such part out, which
  would drop parts like Buster Keaton's in _Sunset Boulevard_, and over keeping them all, which would list hundreds of
  interviews. TMDB gives nothing more exact than the character's text and the film's genres. _ADR:_ 069.
- **D5: votes, with small parts counting a quarter** (R14), over TMDB's popularity, which follows the news, over the
  person's main department, which cost Greta Gerwig the films she directed, and over votes alone, which put small parts
  in much seen films among the best known. _ADR:_ 069.
- **D6: "Known for" only past 12 films** (R14). Up to that many fill about two lines of the grid on desktop, where the
  row would repeat half the page. _ADR:_ 069.
- **D7: a portrait beside the name, and no still** (R4), over the film page's frame, which puts one film over a whole
  career and can show someone else, and over a small round portrait, which costs the page its one picture of the person.
  Someone with no photo gets the small form, since initials in a portrait's full box are a large empty block. _ADR:_
  069.
- **D8: the header's roles from the films, weighed by votes** (R15), over TMDB's one department, which says Acting for
  Greta Gerwig, and over counting films, which calls Quentin Tarantino an actor first. Each role is weighed by its own
  credit, over counting a film whole for every role on it, which puts Martin Scorsese's acting ahead of his writing.
  Upcoming films and uncredited parts count here, since someone who has no others would be left with no role. _ADR:_
  069.
- **D9: film titles in a biography link only with their year** (R8), over any title, which would link "Donkey", Eddie
  Murphy's part in _Shrek_, to a film of that name. _ADR:_ 069.
- **D10: the Wikipedia credit, short and muted, found on the server** (R9), over TMDB's sentence at the end of the text,
  which is out of sight while the text is cut. Wikipedia's license asks for the article, the license and any change to
  be named. The server recognizes the forms because that is a rule about TMDB's data, and the links are drawn in the
  browser. Where TMDB names no article the search can open the wrong page or none, and in a few biographies TMDB names
  someone else's article. Both are accepted, since nothing else says where a text came from. _ADR:_ 069.
- **D11: the links that leave the site at the right of "Read more", small and muted** (R7), over beside it in the usual
  gold, where the eye went to them first. _ADR:_ 069.
- **D12: a line under each card for what the person did** (R18), over the card's one line, which has no room for it. It
  is left out where it would say one word on every card. A part as oneself reads "Self", TMDB's own usual word, over the
  person's name, which explains nothing on their own page, and over "Himself" or "Herself", which would repeat a guess
  at someone's pronouns. _ADR:_ 069.
- **D13: buttons for the role at every width** (R17), over a menu on phones, which would hide what a person does behind
  a press, and over a menu only where the buttons don't fit, which needs both controls and a measurement to choose
  between them. At 390px the buttons need a second line for about 4% of people. _ADR:_ 069.
- **D14: the role in the address, replacing it** (R17), as Explore's filters do (`useMovieCollectionUrl`). _ADR:_
  `none`, plain from the code.
- **D15: one name for each role** (R10), "Cinematographer" on a button as in the header, over the film page's group
  names ("Cinematography"), which name a kind of work and not a person. _ADR:_ `none`, tactical.
- **D16: one server date for "released"** (R14, R20, R33), over the browser's own date, which could disagree with the
  row the server chose. A page left open keeps the dates it was read with until it asks again (R36), so a film released
  meanwhile still reads as upcoming. That is accepted, as it is on the app's other pages. _ADR:_ `none`, tactical.
- **D17: only the rows near the screen** (R19), on ADR-020's ground, though this list comes in one read. On one machine
  imitating a phone slowed four times, which is good for comparing the two and not for what a visitor will see, 80 films
  took 378 ms to draw in full against 75 ms, and 604 took 1,952 ms against 72 ms. One person in ten on popular films has
  80 or more. The browser's own way of skipping what is off screen (`content-visibility`) saved about a tenth, and "Show
  all" after the first 60 would put a press between a visitor and the films. _ADR:_ 069.
- **D18: the drawing shared with Explore's grid, and the row with Home's** (R14, R19), over a third grid beside
  Explore's and the Library's, which would repeat about sixty lines that have to agree, and over a row written for this
  page. _ADR:_ `none`, tactical.
- **D19: every name links, underlined in the text's own color** (R21, R22), over plain names until hover, which tell a
  phone nothing, and over the app's gold, which would outweigh the overview and look like the links to TMDB. In the cast
  and crew rows the card is the sign: a photo over a name reads as something to press, as a film's poster does, so a
  name there is underlined only on hover and focus. This supersedes ADR-060 where it shows people as text. _ADR:_ 069.
- **D20: people take focus, and their lists don't** (R23, R24). This supersedes ADR-060 where the cast and crew lists
  take focus and scroll with the arrow keys, which they did because nothing in them could. _ADR:_ 069.
- **D21: "Back" retraces steps** (R25 to R28), kept in the navigation's state. Over the address, where the list would
  show in every shared link and grow with each step. Over one step back in the browser's history, which carries nothing
  to say that it is a return. Over one page behind with no list, which loses the way at the second step. _ADR:_ 070.
- **D22: it lands on the link pressed** (R28, R30, R31), over the grids' saved position (`useScrollPersistence`), which
  keeps one for each list, so a person met twice in a walk would have the later one both times, and which can't say that
  a row was moved or a biography open. It lands once, over correcting for each later change of layout, which would move
  the page under a visitor who has started to read. _ADR:_ 070.
- **D23: no cache on the server** (R33). ADR-026 weighed a cache for every TMDB read and turned it down, and its reasons
  hold here: production Redis has 48 MB (`docker-compose.prod.yml`), shared with the request limits' counters
  (`FixedWindowThrottle`) and the sign-up mail's resend state (`AuthenticationService`), and at the median reply of 29
  KB about 1,600 people would fill it. A person is one request, 39 ms at the median over an open connection. TMDB
  refusing requests for being too many would reopen it, for every read and not this one alone. _ADR:_ 069, with ADR-026
  named as its ground.
- **D24: a limit with its own counter** (R35), since anyone can ask for any ID. ADR-053 made the counter. _ADR:_ 069,
  with ADR-053 named as its ground.
- **D25: an invalid reply fails the whole read** (R34), as it does on the film page (`MovieService.get_movie_by_id`) and
  in the film lists (`validate_tmdb_paginated_response`), over leaving out the credits that don't validate. In the more
  than 50,000 credits sampled, no date, title or genre list was invalid. _ADR:_ `none`, plain from the code.
- **D26: upcoming films first in the grid, and one line for a person with no films** (R13, R16), which follow from
  newest first and from every name being a link. With them, the smaller rules: how ties are settled, the portrait's
  image size, and where the row's arrows pass focus. _ADR:_ `none`, tactical.
- **D27: the catalog's quality rules, with no minimum of votes and no adult film** (R11), over a minimum, which would
  empty a little-known person's page, over the credits as they come, which bring adult films that search and browse have
  TMDB leave out, and over no page for a person TMDB flags as adult, who can have many films that pass. _ADR:_ 069.

**ADRs this work delivers:**

- **ADR-069, "Give Each Person a Page Built From Their Film Credits".** It supersedes ADR-060 in part (people shown as
  text, and the people lists taking focus), and ADR-060's Status line says so.
- **ADR-070, "Retrace Steps Between Films and People".** It stands apart because it changes the film page, and every
  later page that links onward.

## 9. Success Criteria

### Implemented

1. **Which films.** Server tests over made-up credits show each row of R10's table, a film with only a producer's credit
   left out, an adult and a softcore film left out, a film with no votes kept, R12's three cases each with a near miss
   that stays ("Selfridge", "The Archivist", "Self" in a drama), a documentary kept for its director when their part as
   themselves is dropped, and one entry for a film with three credits. (R10 to R13)
2. **Best known.** Server tests show a film the person directed ahead of one with more votes and a small part in it, an
   upcoming film and an uncredited part absent from the row and present in the grid, a film with a part billed first and
   another billed tenth counted whole, one whose first-billed part is uncredited counted a quarter by its credited
   tenth, a film with no votes last in the row, no row at 12 films and one at 13, and the header's roles with a minor
   one left out, a tie settled, and a person whose films have no votes. (R14, R15)
3. **The Wikipedia credit.** Server tests show every form in R9's table, its variants, a text with two credits, a
   version 3.0 license, and a biography with no credit returned unchanged. (R9)
4. **The read.** Tests show one TMDB request for a person, each of R34's statuses with no TMDB text in it, 429 with
   `Retry-After` past the limit on a counter no other read shares, and a visitor's marks on their own read and not on
   another user's or a signed-out one. Component tests show an open page asking again when the visitor signs in or out,
   one opened after that showing none of the marks of whoever was there before, and marking a film asking for nothing.
   (R33 to R36)
5. **Every name opens its page.** In `movie-detail.spec.ts`, each name in the credit line, the band and both rows is a
   link to that person's page, each person in a row is one Tab stop with a whole focus ring, and the lines show the same
   names and counts as before. (R21 to R23, R41)
6. **The rows' focus.** At 1280px, an arrow reached by Tab that goes out of reach hands focus to the first person wholly
   in view, and the row doesn't move. Narrowing to 390px does the same. (R24)
7. **The page.** At 1280px, 800px, 390px and 360px the person's page shows its sections in R2's order and is no wider
   than the window. Every film is a card in the grid, with the visitor's marks. With one film, no photo and no biography
   it has no empty label, row or gap, and with no films it says "No films to show." The scans pass in both color modes
   with no baseline entry. (R1 to R7, R16, R40)
8. **The biography.** Tests show it cut at four lines with no link in it, and whole with a link at the first dated
   mention of a film the page shows, none for a film it doesn't, the very year chosen over the next, and none where two
   fit. (R7, R8)
9. **The filter.** Tests show a role filtering the grid with no request, its address kept through a refresh, an unknown
   value showing every film, the browser's Back leaving the page, the role in no link to a film, a person or a
   collection but the "Back" that returns to it, and, after signing in from the page partway through a walk, the role
   still chosen and no steps left. Captions match R18 in each case. (R17, R18)
10. **The count.** Tests show "Seen 1 of 3" become "Seen 2 of 3" as a film is marked in the grid, follow the filter,
    leave out an upcoming film, agree with the cards where an earlier save in the tab and a later read differ, stay as
    it was while a pressed mark's save is held and when it fails, with the card's Watched button on at once and off
    again after the failure, change along with that button once a logged viewing is saved, and not show when signed out.
    (R20)
11. **The grid.** With 200 films at 390px, the page holds fewer than 40 film cards in the grid at any time. Every row in
    view is drawn after the biography opens with the page scrolled, and after a role is chosen. Choosing a crew role
    that has every film, and then All again, leaves 20px between rows each time, and changes the page's height to match.
    Explore's grid tests pass unchanged. (R18, R19)
12. **Speed.** In the comparison R40 describes, the median of three runs with 600 films is within 100 ms of that with
    30, both from the read's reply to the first films drawn and from a press on a role to its films drawn. (Goal 8, R19)
13. **Back.** In a browser spec, a walk from a filtered Explore to a film, a person, a second film, and back by "Back"
    each time returns to the person at the poster pressed and to the first film at the name pressed, each within 2px of
    its old height and with focus, then to Explore with its filters and position. It does so from "Known for", the grid,
    an opened biography, the credit line and the cast row, and from a person's page filtered to a role. It passes in
    Chromium, and once each in WebKit and Firefox. (R25 to R31)
14. **Back's edges.** Tests show a refresh in the middle of a walk keeping the steps and opening at the top, a new tab
    with no steps leading to the collection, a link gone from a narrower page giving way to another to the same person,
    a turned phone landing with the link wholly in view, a biography link landing clear of the top bar, Shift+Tab up a
    person's page leaving each control clear of it where the window has room, an image that fails after landing causing
    no second landing, "Back" leading the same way from the loading and error states, and no landing once a visitor has
    moved focus, to the loading state's back link or to the footer. (R1, R3, R27, R29 to R32)
15. **The documents.** The two ADRs are among the numbered ADRs, ADR-060's Status names ADR-069, the privacy policy
    counts person pages, lists the steps with any search text in them, says what reopening a closed tab or restoring the
    last session can bring back, and has a new effective date, and R42's documents describe what merged. (R37, R42)

### Proven live

16. **On staging after the merge,** at 1280px and on a phone: Greta Gerwig's page, opened from _Barbie_'s credit line,
    has _Barbie_, _Lady Bird_ and _Little Women_ first in "Known for", and reads "Writer, Director, Actor". Martin
    Scorsese's films number in the tens and not the hundreds. A biography from Wikipedia links its article. A person
    with several hundred films opens, filters and scrolls without a blank row. A walk of film, person, film returns by
    "Back" to each link pressed. The privacy policy there gives the date of the merge. (Goals 1 to 8)

## 10. Open Questions

None.
