# ADR-053: Suggest Films from One Cached, Limited Endpoint

## Status

Accepted (2026-11-28); Superseded in part by ADR-057 (the response's four fields, and a pause in typing costing
one TMDB page at most)

## Context

Two fields search films by title. The top bar's search field, on every page, suggested nothing: reaching a known film
took a results page and a second choice. The log dialog's film picker suggested films by calling
`GET /movies/search` after each pause in typing. That endpoint serves a results page, not typing:

- One call can read six TMDB pages, since it reads up to five more to fill a page its filters left short.
- It creates a session for a signed-out visitor and records the films it returned, so the picker carried a
  pagination context of its own to keep from disturbing the catalog's.
- It has no cache and no limit.

Behind the bar, every visitor would pay all three on every pause. Two constraints bound the choice. Production Redis
is capped at 48 MB with `allkeys-lru` eviction and also holds limit counts and verification-resend tokens, which is why
ADR-026 kept it to small caches. TMDB's terms allow its content to be cached for up to six months.

- **Reuse `GET /movies/search` behind the bar.** No new endpoint, but each pause costs up to six TMDB pages, a session
  and a recorded result set, with nothing bounding what one visitor asks of TMDB.
- **Cache in the browser only.** No server change, but each visitor still reads TMDB for each new text, and nothing
  limits it.
- **One small endpoint with a server cache and a limit (chosen).**

The bar's field needs a list under it, and the installed combobox (Zag through Chakra) focuses its field and moves the
caret to the end each time it opens, with no setting to stop it. A list that opens after a pause would move the caret
of a visitor editing the middle of a title, and pull back one who had left the field.

## Decision

We will answer a partly typed title from `GET /movies/suggestions?query=`, a public route that returns at most eight
films (TMDB ID, title, year and poster path, none null), and feed both fields from it through one hook.

- **The service** reads page 1 of TMDB's search with search's own parameters, validator, recording filter,
  data-quality filters and de-duplication, which the two services share rather than copy, and keeps the first eight in
  TMDB's order. It reads no second page, starts no session and records nothing about the films it returned. Its TMDB
  client waits three seconds for each connection attempt and each read. A text under two characters once normalized
  answers an empty list without the cache or TMDB, and a TMDB failure answers as search's does.
- **The cache.** The text is trimmed, each run of whitespace inside it becomes one space, and it is lowercased, so
  texts that differ only in case and spacing share one answer, which is also what TMDB is sent. The key is a fixed
  prefix and the SHA-256 of that text; nothing records who typed it. The value is the list as plain data, an empty list
  included, kept for an hour, validated when read and replaced when it no longer fits. The blacklist is applied again
  after reading. A failed TMDB request stores nothing. A Redis error counts as a miss on reading, and on writing the
  films already obtained are returned.
- **The counter and the limit.** The save limit's fixed-window counter moves to a base class; a subclass says whom a
  request counts against and names its keys. The base keeps the counter's atomic increments, its retry when a key
  vanishes, its wait that ends with the window, its bypass under tests and its letting requests through when Redis
  fails, and a count that starts at one sets its key's expiry again. Suggestions allow 60 requests in a fixed minute
  for each account, or each address when signed out. Every request that reaches the limit counts, and past it the
  answer is 429 with `Retry-After`. The route resolves an optional sign-in before the limit, so it can count by
  account.
- **One hook for both fields.** `useMovieSuggestions(text)` normalizes as the server does and asks 300 ms after the
  last change to the normalized text, from two characters. A text read in the last five minutes is answered from the
  browser. It doesn't retry or show the server-error toast, and renews an expired sign-in as any read does. Until a
  text's own films arrive it keeps the films of the last text the field had an answer for, when one text begins with
  the other. A text whose latest completed read failed has none while the browser keeps that read, 30 minutes after
  its last use; after that, films a field kept for it can show until a new read of it answers. Fields share reads
  through the query cache, so a field follows the text it last asked for until its next pause ends. It returns the
  films, whether it is searching, whether the read failed, and whether the failure was the limit.
- **The picker** shows the hook's films with its own searching, limit, failure and empty messages.
- **The bar's field** becomes a combobox with a list of its own under it, at every width, built without a combobox
  component. The list is open while the visitor wants it (typing, or an arrow key while there are films) and the hook
  has a film. Escape, choosing, searching, leaving the field before the list opens, and, once it has opened, focus
  moving to another element or a press outside the form end that; dismissing a phone's keyboard or switching windows
  with it open doesn't. It never moves the focus or the caret. The arrow keys and a moving mouse highlight a row, touch
  never does, and the highlight belongs to its film. Enter chooses the highlighted row, and with nothing highlighted
  searches; a click or tap chooses its row. Choosing a film clears the field and opens the film's page with the
  search's text, so "Back to Results" returns to it; choosing the last row searches as submitting the form does. The
  list is a listbox named "Suggestions" that announces how many films it shows, sits under its field inside its own
  form, and uses semantic tokens. The phone bar leaves an Escape the list handled, or one an input method is composing,
  to the list.

This extends ADR-043's counter and ADR-044's search field, and replaces neither. It supersedes ADR-026's "Redis keeps
small caches only": an entry is eight films for one text, about a kilobyte, and lasts an hour. What a full Redis
evicts can be made again, is a limit's count, which starts again as ADR-043 accepts for saves, or is the record of the
films a catalog list has shown, which can then show one twice.

## Consequences

### Positive

- A visitor reaches a known film from the bar without a results page, signed in or out, by keyboard, pointer or
  touch, and a visitor who ignores the list searches as before.
- A pause in typing costs one TMDB page at most, none while its text's films are kept, and no session.
- What one visitor can ask of TMDB by typing is bounded while Redis answers and keeps the visitor's count, and a
  Redis error never takes suggestions down.
- A later limit on search, or a further film picker, can use the counter, the endpoint and the hook as they are.

### Negative

- Redis holds a cache that grows with the texts typed: about 55 KB an hour for an ordinary visitor and 4 MB for one at
  the limit throughout. A full Redis evicts sooner, limit counts and resend tokens included.
- While Redis is unavailable the limit lets every request through and every text misses the cache, so nothing bounds
  what one visitor asks of TMDB.
- A Redis that hangs slows a suggestion: each call waits a second before failing, so a text not in the cache waits
  about five seconds besides TMDB, as search does.
- A newly blacklisted film is left out once the server's blacklist is current, but an answer can then hold fewer than
  eight until its hour ends, and a film taken off the blacklist can take as long to appear.
- A request the browser abandons keeps its server thread until TMDB answers. With three-second waits, a few visitors
  typing while TMDB stalls can hold all of production's threads for seconds at a time.
- The fixed window lets up to twice the limit through across its boundary, as with saves.
- The bar's list carries its own keyboard, pointer, focus and announcing code, which no component maintains for it.
- A field shows another field's newer answer, or failure, for the text it follows.

### Risks

- The browser counts UTF-16 units and the server code points, so a text of one supplementary-plane character asks the
  server, which answers an empty list.
