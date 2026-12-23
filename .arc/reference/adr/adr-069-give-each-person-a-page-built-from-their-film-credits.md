# ADR-069: Give Each Person a Page Built From Their Film Credits

## Status

Accepted (2026-12-22)

## Context

A film's page names up to twenty cast members and its main crew.
[ADR-060](adr-060-lay-out-the-film-page-around-a-still-a-credit-line-and-people-rows.md) kept those names as text until
the app had pages of its own for people. A visitor who wonders what else a director made has to leave the site.

TMDB gives a person's details and every film credit in one request. The credits need choosing before they read as
someone's films. They hold interviews, talk shows, reused footage and films the person only produced or is thanked in,
and TMDB marks such a part only by the text of its character and the film's genres. They also hold adult films, which
search and browse ask TMDB to leave out and a person's credits can't. Nothing in them says which films a person is
known for.

A page can hold one film or a thousand. Of the people on popular films, one in ten has 80 or more. On one machine
imitating a phone, drawing 604 film cards in full took 1,952 ms against 72 ms for the ones on screen.

## Decision

**The films are the page.** A compact header says who the person is, a row shows the films they are best known for, and
a grid shows every film, newest first, as the app's own cards. A page led by the biography pushes the films down, and
credits behind extra presses hide what visitors come for. A film's still behind the header would put one film over a
whole career and can show someone else. The portrait stands beside the name. Someone with no photo gets a small round
form with their initials, since a portrait's full box around two letters is a large empty block.

**A film counts for acting or for one of five crew jobs:** director, writer, cinematographer, editor and composer, by
the TMDB jobs the film page groups its crew by. Every credit would add dozens of films a prolific director only
produced. A film also has to pass the catalog's quality rules, with no minimum of votes, which would empty a
little-known person's page. An adult film is left out by its flag, and a person TMDB flags as adult gets the page
anyone gets.

**A part as oneself counts in fiction only, and a reused recording never.** Leaving out every such part would drop real
ones, such as Buster Keaton's in _Sunset Boulevard_. Keeping them all would list hundreds of interviews. The character's
text and the film's genres decide, since TMDB gives nothing more exact, and a few films land on the wrong side.

**Votes choose the best-known films, and a small part counts a quarter.** TMDB's popularity follows the news. A
person's main department would cost Greta Gerwig the films she directed. Votes alone put small parts in much seen films
first. The row shows only past 12 films, since up to that many it would repeat half the page.

**The same votes choose the roles in the header.** Each role is weighed by its own credit. TMDB's single department
says Acting for Greta Gerwig, and a count of films calls Quentin Tarantino an actor first. Upcoming films and
uncredited parts count here and not in the row, so someone with nothing else still has a role.

**A line under each card says what the person did,** and one button for each role filters the grid at every width. A
menu would hide the roles behind a press. The line is left out where every card would say the same word. A part as
oneself reads "Self", TMDB's usual word, and never "Himself" or "Herself", which would repeat a guess at someone's
pronouns.

**A biography links the films it names with their year.** A title alone would link "Donkey", a part in _Shrek_, to a
film of that name. The browser adds the links as it draws the page, and nothing of the text is stored, on the ground
[ADR-046](adr-046-open-home-on-a-classic-film-and-sections-of-films.md) gives for changing TMDB's content only at
display.

**A biography from Wikipedia says so in the app's own words,** linking the article and the license. TMDB leaves its
credit in the text, in several forms: mostly at the end, out of sight while the text is cut, and at times at the start.
The server recognizes them, since they are a rule about TMDB's data. Where the credit names no article the link is a
search for the person, which can open the wrong page. The links that leave the site are small and muted, at the right of
"Read more".

**Every name on the film page is a link, in its text's own color with a fine underline.** Names plain until hover tell a
phone nothing, and the app's gold would outweigh the overview. In the cast and crew rows the photo over a name is the
sign, so the name is underlined only on hover and focus. The people take focus and their lists don't: the lists took it
only because nothing in them could.

**One read, with no cache on the server.** One request to TMDB gives everything, and the server does the choosing.
[ADR-026](adr-026-store-tmdb-card-data-locally.md) turned down a cache for every TMDB read, and its reasons hold here:
production Redis is small and holds the request limits' counters, and a person is a single request. TMDB refusing
requests for being too many would reopen this for every read. Anyone can ask for any ID, so the read has a limit of its
own, on the counter [ADR-053](adr-053-suggest-films-from-one-cached-limited-endpoint.md) made. The browser keeps a read
as it keeps every other.

**The grid draws only the rows near the screen,** as
[ADR-020](adr-020-adopt-virtualized-infinite-scroll.md) decided for lists that load by the page, though this one
arrives whole. The browser's own way of skipping what is off screen saved about a tenth. A "Show all" button would stand
between a visitor and the films.

## Consequences

### Positive

- Visitors can follow a name to every film a person made, with their own marks on the cards.
- The person page, Explore and Home share their cards, rows and grid, so a change to one reaches the others.
- The rules for which films show are in one place on the server, with a test at each edge.

### Negative

- The rules read free text, so a filmed roast can show and a hosting part in a music film can't.
- A few biographies name someone else's article, or none, and the link follows them.
- The TMDB jobs behind each role are listed twice, on the server for a person and in the browser for a film.
- Every visit past the browser's own five minutes asks TMDB again.
