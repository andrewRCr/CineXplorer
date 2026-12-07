# ADR-057: Show Suggested Films' Directors from Cached TMDB Credits

## Status

Accepted (2026-12-07)

Supersedes ADR-053 in part: a suggestion carries its film's directors, and a pause in typing can cost TMDB a credits
read for each film whose directors aren't cached, besides the search page.

## Context

ADR-053 answers a partly typed title with each film's TMDB ID, title, year and poster path. Films that share a title
and a year, or a title and a poster style, look alike in both lists, and a screen reader hears the same name for
each. A film's director tells them apart, but TMDB's search results carry no credits: each film's directors take a
read of its own credits.

- **A second request**: the page asks another endpoint for the directors once the films show. That needs another
  route and limit, and rows change as names arrive.
- **Directors in the suggestion cache**: the hour-long rows gain directors. Every text then reads the credits of its
  films again within the hour, and rows already cached no longer fit.
- **Directors attached on each answer from a cache per film (chosen)**: a film's directors are read once and serve
  every text that finds it.

## Decision

We will give each suggestion `directors`: its film's directors in TMDB's credit order, once per person, or an empty
list.

- **The cache.** A film's directors are kept under its TMDB ID for seven days. A credits answer that lists no director
  is kept as an empty list; a failed read keeps nothing. The suggestion cache keeps its four fields for an hour, and
  directors are attached on every answer, so rows cached before still read.
- **The lookups.** Films whose directors aren't cached are read from TMDB's credits through the suggestions client,
  which waits three seconds for each connection attempt and each read, in parallel on a pool each server process
  shares across requests. A lookup takes one of eight slots per process before it is queued and gives it back when it
  ends, so at most eight lookups that can still reach TMDB are queued or running at once; a film that finds every slot
  taken goes without directors that time. The answer waits at most one second for its lookups, after the search and
  the cache reads and before the cache writes. A lookup still running then carries on until TMDB answers or times out,
  and its result is dropped; one that hasn't started by then never reaches TMDB. A lookup whose worker fails to start
  stays queued that way, and gives its slot back at once, so the next lookup tries to start a worker again.
- **Failures.** A slow, refused, failed or invalid lookup leaves its film's list empty, keeps nothing, and never
  changes the answer's status. The client logs its own record for each failed call, and the service adds one warning
  per answer naming the films.
- **The rows.** Both lists show the first two directors after the year, then "et al.", in smaller muted text on one
  line, ending in "…" when they don't fit. An option's accessible name says the same: "Alien (1979), Ridley Scott",
  or "Alien 1979" with no director listed.

This replaces ADR-053's four fields and its "a pause in typing costs one TMDB page at most"; the rest of ADR-053
stands.

## Consequences

### Positive

- Films that share a title can be told apart in both lists, by sight and by the name a screen reader announces.
- A film's directors are read from TMDB about once a week while Redis keeps them, whichever text finds the film.
- While TMDB is slow, an answer waits at most a second for its lookups beyond its search, and overlapping requests
  can't build up lookups past eight per server process.

### Negative

- A pause in typing can cost up to eight credits reads besides the search page, and a text whose films are kept for
  the hour still reads the credits of films whose directors aren't cached.
- A first-time answer waits for its lookups: on a local stack against TMDB, five of six took 128 to 177 ms and one
  882 ms, against 62 to 87 ms without them.
- Each server process keeps up to eight lookup threads besides its request threads, and a lookup can hold one for
  seconds while TMDB stalls.
- While TMDB is slow, or every slot is taken, films show no directors, and nothing tells the visitor that names are
  missing.
- Redis keeps a short list of names for each film looked up, for a week.

### Risks

- Credits reads count against TMDB's request limit with everything else the app asks, so many first-time texts at once
  reach it sooner.
