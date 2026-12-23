# Draft: Person Pages

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-18

**Purpose:** Give each person a page of their own, with who they are and the films they made, and link people's names
on the film page to it. The film page shows names as plain text until these pages exist (ADR-060).

---

## Problem / Motivation

The film page names up to twenty cast members and its main crew, with photos, and none of them leads anywhere
(`PersonName`, `frontend/src/components/movie/detail/PersonName.tsx`). A visitor who likes a film and wonders what else
its director made, or where they have seen an actor before, has to leave the site to find out. Names linked to TMDB for
a while, and the links crowded the credits with leaves-the-site marks.

The app already has most of the parts. The server has a people service with a popular list and a name search
(`PeopleService`), but no read for one person. The frontend has an unrouted placeholder (`PersonDetail`), a shared frame
for a detail page's loading, error and not-found states (`DetailPageState`), and one component through which every name
on the film page is drawn (`PersonName`).

**It worked when:**

- every name on the film page opens that person's page;
- the page shows the person's films, newest first, as the cards used everywhere else, with the visitor's own marks;
- a signed-in visitor can read how many of those films they have seen;
- a person who both acts and directs can be narrowed to either;
- a person's best known films are the ones a reader would name, so that Greta Gerwig's include _Barbie_ and _Lady Bird_;
- "Back" retraces a walk from a film to a person to another film, each time to the place the visitor left;
- a person with one film, no photo and no biography still has a page that reads as finished.

## What TMDB Gives

Measured on 2026-12-18 from TMDB's own responses, for everyone the film page would name on two sets of films: 25 films
from TMDB's popular and most-voted lists (601 people), and 24 films with 3 to 60 votes (488 people). Two people are in
both sets and count in each. Film counts are after the rules in "Which films show".

| | 25 popular films | 24 little-known films |
| --- | --- | --- |
| Has a photo | 93% | 69% |
| Has a biography | 81% | 43% |
| Has a birthday | 86% | 61% |
| Has neither photo nor biography | 6% | 28% |
| Films, at the median | 27 | 13 |
| Films, at the 90th percentile | 80 | 63 |
| Films, at most | 604 | 181 |
| One film only | 21 people | 57 people |
| No films | 0 people | 4 people |
| More than one role | 32% | 23% |

- One request returns a person and all their film credits (`person/{id}` with `append_to_response=movie_credits`). It
  isn't paged. The median response was 29 KB and the largest 481 KB.
- A credit carries the film's title, poster, release date, overview, genres, score and vote count, with the character
  and billing order for cast, or the job and department for crew. It has no runtime, and neither does a card.
- TMDB doesn't give awards, trivia, stills of the person, or any editorial text.
- `known_for_department` is one word for the whole career, and can mislead: it is Acting for Greta Gerwig.

## Decisions

Settled 2026-12-18. The layout was compared in the Person Page Study design reference (2026-12-18), a working mock of six
real people at 1280px and 390px.

### What the page is for

1. **The films are the page.** A compact header says who the person is, and their films take the rest. Prior art agrees
   where it could be read: Letterboxd's person pages are a grid of films with role links and watched filters, while
   IMDb's 2022 redesign drew complaints for putting full credits behind extra clicks.
2. **A row, then a grid.** "Known for" is a row of at most ten films. Every film follows in a grid, newest first. This
   is the cards' own rule: a short chosen list is a row, and everything in a collection is a grid.
3. **Films only.** TV credits don't show, and neither does a note about them. Some people are better known for TV:
   Millie Bobby Brown's page has ten films and no _Stranger Things_. The app has no TV pages to send anyone to.
4. **A page like the film page around it.** It is at `/person/{id}`, open to everyone, signed in or not, as wide as the
   app's other pages (`pageContainerProps`). Its loading, not-found and error states are `DetailPageState`'s.

### Which films show

1. **Acting and the film page's five crew groups:** Director, Writer, Cinematography, Editing and Music, from the same
   TMDB job names the film page uses (`crewJobs` in `filmCredits.ts`). A film the person only produced doesn't show,
   and nor does one whose only credit is thanks. That leaves out 64 of Martin Scorsese's films and 25 of Tom Hanks's.
2. **A part as oneself counts in a fiction film only.** It is left out where TMDB's genres make the film a documentary,
   a TV movie or a music film. A reused recording stays out of any film, and so does a blank character on a
   documentary. Of Scorsese's 415 films, 251 credit him as himself, and with these two rules he has 84.
    - A part is as oneself when the character is "Self", "Himself", "Herself" or "Themselves", or the person's whole
      name, with nothing after it but a separator. Matching only the start would take in Giovanni Ribisi's Selfridge in
      _Avatar: Fire and Ash_.
    - A recording is reused when the character has a word that starts with "archiv", other than "archivist" and
      "archives". "Archive footage" is the usual form, and "archival footage", "archive sound", "material de archivo" and
      others are on 32 more credits that would show. The two exceptions leave alone a character such as "The Archivist".
      One recording in the samples, put in other words, still shows: "Martin Scorsese (Footage)". That is accepted, since
      matching "footage" too would drop Jerzy Skolimowski's real part in _Hands Up!_, "(1967 footage)".
    - _Leaving out every such part_ would drop parts like any other: Buster Keaton in _Sunset Boulevard_, Larry King in
      _Contact_. The genres give back 260 films across 111 of the 601 people, and 77 across 39 of the 488.
    - It isn't exact. A roast or a brand's short film that TMDB files under Comedy or Family comes in, and Penn
      Jillette's hosting in _Fantasia 2000_, filed under Music, stays out.
    - The film page still names everyone in a documentary. A name clicked there opens a page without that documentary,
      and a few people have no films at all.
3. **The catalog's quality rules.** A film needs a poster, an overview, a genre and a valid date, and isn't on the
   blacklist (`apply_data_quality_filters`). There is no minimum number of votes, as in search, since a little-known
   person's films have few.
4. **No film TMDB flags as adult.** Search (`MovieService.search_movies`) and browse (`build_tmdb_params`) ask TMDB to
   leave these out with `include_adult`, and no later step checks for them. A person's credits arrive with them: 7 of the
   601 people and 8 of the 488 have one that these rules would otherwise show. So this read drops them itself, by TMDB's
   `adult` and `softcore` flags.
5. **A person TMDB flags as adult** gets the page anyone gets, without the adult films. Two of the 488 are flagged, and
   each has at least six films that pass these rules.
6. **One entry for each film,** with every role the person had on it. Of the 601 people, 174 have a film that
   credits them more than once.

### Known for

1. **The films with the most votes, small parts counting less.** Each released film scores its vote count, whole if the
   person was in one of the five crew groups or among the first five billed, and a quarter otherwise. An uncredited
   part doesn't count here, though its film stays in the grid.
    - It gives Gerwig _Barbie_, _Lady Bird_ and _Little Women_ first, Scorsese _The Wolf of Wall Street_, _Shutter
      Island_ and _The Departed_, and Toshirō Mifune _Seven Samurai_, _Rashomon_ and _Yojimbo_.
2. **Why not TMDB's other signals.** Checked on 24 well-known people:
    - _Popularity_ follows the news: two films out that week led Florence Pugh's list, and one a year away came fifth.
    - _Only the person's main department_ drops what people do best outside it: Gerwig lost _Barbie_, _Lady Bird_ and
      _Little Women_ for films she had parts in.
    - _Votes alone_ put Meryl Streep's small voice part in _A.I. Artificial Intelligence_ among her best known.
3. **A part as oneself scores like any other.** _To Hell and Back_, where Audie Murphy plays himself, is fifth in his
   row. The cost is a walk-on in a much seen film now and then, such as _Sunset Boulevard_ third for Keaton: 14 of the
   first sample's 437 rows have one, and 6 of the second's 254.
4. **The role filter leaves the row alone.** It filters the grid under it.
5. **Only for people with more than 12 films.** Up to that many fill about two lines of the grid on desktop, where the
   row would repeat half the page. That leaves it off for 27% of the first sample and 48% of the second.

### The header

1. **A portrait beside the name and biography.** From `md`, so on tablets and desktops, the portrait is 200px wide and
   everything else in the header is beside it. On a phone it is 124px wide with the name and facts beside it, and the
   biography runs under both. Distances are from the top of Gerwig's page to "Known for".

    | Header | At 1280px | At 390px |
    | --- | --- | --- |
    | The film page's frame: a still from the best known film, the portrait over its foot | 662px | 565px |
    | **A portrait beside the name and biography, no still** | 472px | 513px |
    | A small round portrait, the biography under it | 435px | 430px |

    - _The still_ puts one film over a whole career, and for an actor it can show someone else: Cillian Murphy over
      Pugh's page. A montage of several films' stills would avoid that, and would repeat the "known for" row under it.
    - _The small portrait_ brings the films up most, and costs the page its one picture of the person.
2. **A small round form with initials for a person with no photo.** Initials in a portrait's full box are a large empty
   block, and 31% of the people in little-known films have no photo.
3. **The facts under the name:** up to three roles, then born (date and place) and died. No age and no gender.
    - The roles come from the films. Each film adds its vote count once to each role the person had on it: whole for a
      crew role or a part billed in the first five, and a quarter for a lower part. A role with under a fifth of the top
      role's total is left out, and roles with the same total go by their number of films.
    - Each role goes by its own credit. A small part in a film the person also directed counts a quarter as acting, though
      "known for" counts the film whole. Counted whole here too, such parts would make Scorsese "Director, Actor, Writer".
    - Every film the page shows counts here, upcoming ones and uncredited parts too. Without those, two of the 601
      people would have no role at all.
    - On the 24 well-known people that gives Gerwig and Tarantino "Writer, Director, Actor", Scorsese "Director, Writer"
      and Hans Zimmer "Composer". Counting films instead calls Tarantino an actor first.
4. **The biography** is cut at four lines with "Read more", as a film's overview is (`FilmOverview`).
    - _One line under it,_ with "Read more" at the left in the gold of the app's ghost button, its label level with the
      text, and the links that leave the site at the far right, small and muted: the Wikipedia credit, where there is one,
      then "More on TMDB". On a phone, where the two don't fit, the links take a second line, still at the right.
    - _Why apart:_ side by side, with "More on TMDB" in its usual gold and underlined, the eye went to it first, and a
      visitor who wanted to keep reading would leave the site.
    - A person with no biography has "More on TMDB" alone.
5. **Film titles in a biography link when their year follows them,** as in "_Lady Bird_ (2017)", and the film is one the
   page shows, its year the same as TMDB's or one away.
    - A film with the very year comes before one a year away. Where two still fit, there is no link. J.K. Simmons was in
      _Whiplash_ (2014) and in the short of the same name from 2013, the one such case in about 2,300 dated titles.
    - Only the first mention of a film that fits links, so that "Back" has one place in the text to return to. Across
      both samples, a biography names a film with its year more than once 27 times, as Gerwig's does _Lady Bird_.
    - 412 of the first sample's 487 biographies name one of the person's own films, and 262 name one with its year. In
      the second it is 107 and 63 of 212.
    - _Linking a title without its year_ would reach the other third of the mentions, and make wrong links: "Donkey" in
      Eddie Murphy's is his part in _Shrek_, and "Rainbow" in Mark Camacho's is the game _Rainbow Six_.
    - The links are there when the text is whole, opened by "Read more" or short enough not to be cut, so that none can
      take focus where it can't be seen.
    - Other people a biography names aren't linked. TMDB gives no IDs for them, and a name alone can be someone else.
6. **A biography from Wikipedia says so in a few small words:** "From Wikipedia, CC BY-SA", with the article and the
   license linked.
    - Wikipedia's text is free to reuse if the page links the article, names and links the license, and says where the
      text was changed, which it isn't. The license link goes to version 4.0, which Wikipedia's text is under today, or
      to 3.0 in the few biographies that say so.
    - _Where TMDB names the article,_ as it does in 226 of the 252 biographies that mention Wikipedia, the link goes to
      the article named and not to one with the person's name: Chris Evans's is "Chris Evans (actor)", and 23 of the 226
      differ in some way. TMDB names it in a last sentence of one of two forms ("Description above from the Wikipedia
      article …", "Source: Article … from Wikipedia"), a few of them worded a little differently.
    - _Where TMDB credits Wikipedia and names no article,_ at the start or the end, as in the other 26, the link is a
      search on Wikipedia for the person's name, which opens the article when the name is its title. The words are "From
      Wikipedia" in 22 of them, "Wikipedia" alone in three, and "[biography (excerpted) from Wikipedia]" in one.
    - _Neither is always right,_ and that is accepted. TMDB's sentence is taken at its word, since nothing else says where
      a text came from, and at least two of the 226 name someone else's article: Jack Haley's names Jeff Imada's. A search
      helps a reader find the article, and doesn't show that the text came from it.
    - The credit takes the place of TMDB's words and is in view when the text is cut.

### The films

1. **A caption under each film says what the person did:** the jobs first, then the character, so _Barbie_ reads
   "Director, Writer" on Gerwig's page. A card's one line has no room for it, so the row and the grid add it underneath,
   as the Library does for the last viewing.
    - It is one line, cut where it doesn't fit. Two characters in one film are joined by a comma, which happens 25
      times across both samples. A blank name is skipped, and so is one that repeats another but for its capitals.
    - Under the Actor filter the caption is the character alone. Under a crew filter there is none, since every film
      would say the same word, and the same holds for a person whose only role is one of the five crew groups. The "known
      for" row isn't filtered, and keeps its whole captions.
    - Every part as oneself reads "Self", TMDB's own usual word, with anything after it kept ("Self - Host"). Both
      samples and the 24 well-known people have 406 such parts that show, each person counted once. TMDB gives the
      person's name for 157 of them, where "Greta Gerwig" under a film on her own page explains nothing, and "Himself" or
      "Herself" for 49. One word needs no guess at anyone's pronouns.
2. **The role filter is buttons at every width,** each role with its count, for a person with more than one role.
    - At 390px and 360px the buttons need a second line for 4% of the first sample and 3% of the second, nearly all with
      four roles or more. At 320px it is 18% and 12%.
    - _A menu on phones_ would hide what a person does behind a press for the 32% who have a filter, to spare 4% one
      line. _A menu only when the buttons don't fit_ needs both controls built and tested, and a measurement to choose
      between them.
3. **The chosen role is in the address** (`?role=director`), as Explore's filters are, so a refresh, a shared link and
   "Back" keep it. Choosing one replaces the address, so the browser's own Back leaves the page and doesn't step through
   roles.
4. **The cards carry the visitor's marks,** as they do in every list, and their controls work in place.
5. **A count of films seen,** "Seen 12 of 38", for a signed-in visitor, at the right of the grid's heading. It counts the
   released films the page is showing, so it follows the role filter, and it changes as the visitor marks a film there.
   There is no filter to hide films already seen.
6. **Upcoming films** come first in the grid, since it runs newest first, and stay out of the count.
7. **A person with no films to show** gets the page with one line saying so. The film page can't know beforehand, so every
   name links.

### The grid

1. **It draws only the rows near the screen,** as Explore's and the Library's do (ADR-020).
    - Timed with the film card as built, on a 390px phone slowed four times, the median of three runs:

        | Films | Every card drawn: to open | To change role | Near rows only: to open | To change role |
        | --- | --- | --- | --- | --- |
        | 27 | 166 ms | 43 ms | 71 ms | 35 ms |
        | 80 | 378 ms | 109 ms | 75 ms | 36 ms |
        | 200 | 834 ms | 248 ms | 75 ms | 34 ms |
        | 604 | 1,952 ms | 707 ms | 72 ms | 36 ms |

    - One in ten people on popular films has 80 films or more. The browser's own way of skipping what is off screen
      (`content-visibility`) saved about a tenth, since most of the time goes to building the cards.
    - _"Show all" after the first 60_ would keep every card cheap to draw, and put a press between a visitor and the
      rest of the films on the page whose subject is the films.
2. **The drawing comes out of Explore's grid and serves both.** `VirtualizedMovieGrid` measures its width, works out the
   rows and draws them, and also reads Explore's pages. The first part becomes a component that takes a list of films, a
   caption for each and the row's height, and Explore's grid keeps the reading.
    - It measures its distance from the top of the page again whenever anything above it changes height, as the biography
      does when it opens. The rows to draw follow from that distance, and Explore's grid watches only its own box, so rows
      in view could stay empty. The phone's bottom bar needs the same of Explore's grid, for its filters.
    - _A third grid written beside the two_ would leave Explore alone, and repeat about sixty lines that have to agree.
    - The Library's grid stays as it is, since it measures its rows and moves focus when a film leaves. A caption is one
      line of fixed height, so this grid has nothing to measure.

### Names as links

1. **Every name on the film page links,** through `PersonName`: the credit line, the writers and stars, and the cast and
   crew rows. "Full cast and crew" and "More on TMDB" stay links to TMDB.
2. **In the credit lines, a fine underline in the text's own color,** with no mark for leaving the site, since they no
   longer do. On a cast or crew card the whole card is one link, photo and name, and the name is underlined on hover and
   focus.
    - The underline is what tells a phone, which has no hover, that a name opens something.
    - They are drawn by the app's own text link (`TextLink`), whose default is gold with an underline. Film titles in
      History already set its color to the text around them. Up to seven names sit together above the overview, and in
      gold they would outweigh it, and look the same as the film page's links to TMDB.
    - A name a line has no room for is in the rows below, as it is today. A line of directors or writers counts the names
      it leaves out ("+2"), and the line of stars doesn't (`FilmCreditLines`).
3. **The cast and crew lists stop taking focus themselves.** They do today because nothing in them does. The links in
   them take it, and the row brings a focused person into view, as it did before the names became text.
    - The row's arrows hand focus to the list today when they go out of reach, at the row's end or below `md`
      (`PeopleRow`). They hand it to the first person wholly in view instead, once the row has settled, so that
      taking focus doesn't move the row. They still don't when the visitor has moved focus elsewhere.
4. Directors' names on Home's hero (`HeroCredit`) and in the search suggestions (`MovieSuggestionRow`) stay text. Only
   the film page's names link for now.

### Getting there and back

1. **"Back" retraces steps between films and people.** Today the link reads a `from` in the address and always leads to
   a collection (`BackToCollectionLink`), which would skip the person. A link from a film to a person, or from a person
   to a film, carries the pages behind it in the navigation's state: each one's address and name. "Back" goes to the last
   of them, named for it ("Back to Greta Gerwig"), and takes it off.
    - `BackToCollectionLink` reads the list itself. The loading, not-found and error states draw that link too
      (`DetailPageState`), so "Back" leads the same way from them as from the finished page.
    - `TextLink` and the film card (`MovieCard`, `MovieCardTitle`) hand only an address to the router's link today. Both
      gain the state, which is made as the link is pressed, since its height isn't known before.
    - The state stays with the page through a refresh. A link opened in a new tab or from outside has none, and "Back"
      then does what it does today.
    - _In the address, as `from` is today,_ the list would show in every shared link and grow with each step.
    - _One step back in the browser's history_ needs no list. But it carries nothing to say that it is a return, so a page
      would have to tell it from a refresh, and the place to land would have to be written into the page being left. The
      list is a small addition to the link the app has.
    - _One page behind, with no list,_ loses the way at the second step: back on the person, "Back" would go to Explore
      and not to the film they came from.
2. **It lands on the link that was pressed, at the height it had.** Each step in the list also holds which link was
   pressed and how far down the window it was. Which link means where it is as well as whose: a person's "known for" row,
   grid or biography, and a film's director line, writers, stars, cast or crew. Gerwig is in three of those on _Barbie_.
    - Once the page has what it needs, "Back" brings the link to that height and focuses it. A biography is opened first
      if the link is in it, a row is moved to it, and the grid draws its row.
    - Where that height would leave the link partly or wholly out of view, as after a phone is turned on its side, the
      link goes just inside the window, clear of the bars at its top and bottom. A poster too tall for the room between
      them shows its top.
    - If the link is gone, as when a narrower window has dropped a name from its line, the first other link to the same
      person or film on the page stands in for it. With none, the page opens at its top.
    - The place is taken out of the state as the page opens, loaded or not, as Explore's grid takes its own. So a refresh,
      or a later return by the browser's own Back, opens the page at its top. The list stays.
    - The film page opens each film at its top today (`MovieDetail`). Opening one cast member, going back and opening
      the next would mean finding the row, and the place in it, again each time.
    - _The grids' own hook_ (`useScrollPersistence`) keeps one position for each list. A person met twice in a walk would
      have the later one both times, and a position doesn't say that a row was moved or a biography open.
3. **Choosing a role keeps the list.** It replaces the address, which drops the navigation's state unless it is passed on.
   `MovieCard` copies the page's filters into its film's link, and `BackToCollectionLink` into its collection's. Both
   have to leave the role out.
4. **The browser's own Back** opens another film or person at the top, as it does another film today. Between two
   addresses of the same film, as after choosing the open film in the search suggestions, the page stays where it is, also
   as today.

### Reading from TMDB

1. **One read returns the person and every film,** already filtered, each with its roles and characters, the "known for"
   order and the header's roles. The browser filters by role without another request, and counts films seen from the
   marks sent and those saved since (`useConfirmedMovieRecords`). The job names are then known in two places, the server
   here and `filmCredits` for the film page.
    - In the shape lists use today (`MovieListItemSchema`), the films come to 15 KB at the median and 324 KB at most. That
      is for the people in the 25 popular films and a visitor who isn't signed in, before compression and without the
      roles.
2. **No cache on the server.** ADR-026 weighed a cache for every TMDB read and turned it down, and its reasons hold here:
    - Redis has 48 MB in production and drops the least used keys when full. It also holds the request limits' counters
      and the sign-up mail's resend state, which a large cache would push out. At the median response of 29 KB, about
      1,600 people fill it.
    - The server caches only where one action costs many requests, or repeats as someone types: suggested films and
      their directors (`MovieSuggestionService`; ADR-053, ADR-057). A person is one request: of 12 timed, the median
      was 39 ms over an open connection and 99 ms over a new one.
    - The browser uses a read for five minutes before asking again, and keeps it for thirty (`queryClient`), so "Back"
      shows a person at once. Marking a film repeats only the library's reads (`invalidateWatchlistAfterWrite`).
    - TMDB refusing requests for being too many, which `TMDBApiClient` logs, would reopen it, for every read from
      TMDB and not for this page alone.
3. **The limit search and browse use** (`MovieReadThrottle`), with a counter of its own, since anyone can ask for any
   ID. The privacy policy lists what these limits count, by account or by address, and person pages join that list in
   the same pull request, with the policy's new effective date.
4. **Errors follow the film page's:** a person TMDB doesn't have is not found, and TMDB failing is an upstream error
   (`handle_tmdb_api_error`, read as a lookup).

### Size and order

1. **One piece of work,** about 4,100 to 5,700 changed lines with tests. The read, the page and the links are no use
   without each other: the names need a page to open, and the page has no other way in. The grid's shared part could land
   first, and would change nothing a visitor sees.

    | Part | Changed lines, with tests |
    | --- | --- |
    | The read: which films, roles, "known for", errors, the limit | 1,200 to 1,500 |
    | The page: header, biography, filter, captions, count, states | 1,300 to 1,800 |
    | Explore's grid split, and the person's grid | 400 to 600 |
    | Names as links, the rows' focus, "Back" and where it lands | 800 to 1,200 |
    | Browser specs and their fixtures | 400 to 600 |

    Search suggestions, also a read with a new piece of interface over it, came to about 6,500.
2. **Built as soon as the film cards merge.** Launch doesn't wait for it.

### ADR dispositions

1. **A new ADR, "Give Each Person a Page Built From Their Film Credits":** everything under "What the page is for", "Which
   films show", "Known for", "The header", "The films", "Names as links" and "Reading from TMDB", but for the items named
   in 4. It supersedes ADR-060 in part: people shown as text through `PersonName`, and the cast and crew lists taking
   focus and scrolling with the arrow keys.
2. **A new ADR, "Retrace Steps Between Films and People":** "Getting there and back". It changes the film page and every
   later page that links onward, so it stands apart from the person page.
3. **Recorded in the first, with the earlier ADR named as its ground:** no server cache (ADR-026's rejected cache for
   every TMDB read), the read's limit (the counter ADR-053 made for suggestions), and drawing only the rows near the
   screen (ADR-020 decided it for lists that load by the page).
4. **None,** as tactical or plain from the code: the role in the address (as Explore's filters are), the shared part of
   Explore's grid, upcoming films first, the line for a person with no films, errors, and the size and order.

## Unknowns and Assumptions

- **TMDB's terms** (§ 1.C, read 2026-12-18) forbid derivatives of its content. Links in a biography are taken as allowed
  on the ground ADR-046 gives for mirroring a still: they are added only at display, and the biography's words aren't
  changed or stored.
- **Survey limits.** Other sites' person pages were read as text, not seen, and IMDb's and TMDB's refused the read. No
  claim here rests on how another site's page looks.
- **The cards** are the film cards design's (ADR-061), which merges before this is built. The grid, the row, the sizes
  and the timings are taken from it as it stands on its branch.
- **The privacy policy** needs two changes, and the terms none that was found. Person pages join what the request limits
  count, as above. The list "Back" follows joins what the site keeps in the browser: the films and people a visitor came
  through and their place on each, kept with the tab's history until it closes. The policy already says that the browser
  loads cast and crew photos from TMDB, and that nothing sent to TMDB identifies a visitor. This is checked again when
  the work is built.
- **The timings** are from one machine with a simulated slower processor, not a phone. They are good for comparing the
  two ways of drawing, and not as what a visitor will see.

## Scope Boundary (Won't Do)

- TV credits, awards, trivia, photo galleries, links to a person's social accounts, age and gender.
- Filters other than role, sorting other than newest first, and hiding films already seen.
- Searching for people, a list of popular people, following a person, or statistics about the people a visitor watches.
- Genres, studios or any other fact as a link.
- The phone's bottom bar. A person page isn't one of its five, and the bar already handles a page it doesn't hold, such
  as a film page.
- The film page's own read from TMDB (`MovieService.get_movie_by_id`), which makes two requests where one would do. It is
  a separate fix.

**Depends on** the film cards (ADR-061) for the card and the grid's and row's sizes. The film page's redesign, which gives
the frame and the names, has merged.
