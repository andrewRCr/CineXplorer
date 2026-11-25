# Draft: Watchlist Queue and Favorites

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-11-24

**Purpose:** Let signed-in visitors put the films they care about most in their own order, as Next Up on the Watchlist
and Favorites on the Library, and undo a mistaken mark without losing a film's place.

---

## Problem / Motivation

The Watchlist (`Watchlist`, `frontend/src/pages/user/Watchlist.tsx`) and the Library's Films view (`LibraryFilms`)
sort by date added, title, release date and similar fields (`watchlistSorts`, `filmSorts`). Neither lets a visitor say
which films matter most: what to see next, or which films seen are favorites. `UserMovieData` stores no order.

A visitor cares about the order of a short head of the watchlist, changes it often, and treats the rest as a pool. The
head has no natural size: some weeks it holds three films, some weeks ten.

Neither page can add a film to its list. A visitor who hears of one leaves the Watchlist to search for it. On the
Library, the bar's Log can add a film, but nothing there makes it a favorite.

One mark can change several things: liking an unwatched film marks it watched and takes it off the watchlist
(`apply_record_save`). Pressing Like again removes only the like. The toast's Undo restores everything
(`saveFeedback`), but lasts 4 seconds, and none shows when the film wasn't on the watchlist. With an order to lose, a
misclick costs more.

**It worked when** a visitor with ten films in Next Up can put any of them at any number, by typing and by dragging,
on desktop and on a phone; add a film they just heard of and number it 1 without leaving the Watchlist's picker; like
a ranked film by mistake, un-like it, and find it back at its number; and see the same order on Home.

## Alternatives

**The watchlist's order.**

- **A capped pick:** Next Up holds at most 6 or 12 chosen films. Simple, but the seventh film a visitor cares about
  has nowhere to go.
- **One full order:** every watchlist film has a position. It needs a place maintained on every add, removal and Undo,
  and shows numbers on films nobody ranked, which change whenever something above moves.
- **A ranked head and a pool (chosen):** ranked films have positions, and the rest keep the page's sort. Joining the
  watchlist needs no bookkeeping.

**Moving a film.**

- **Dragging from the grid:** the grid is virtualized and pages by 100, so once it is scrolled the row being dragged
  to is off screen.
- **A number field, with dragging inside the ordered list (chosen):** typing a position works for a film anywhere, by
  keyboard and by touch. Dragging needs a non-dragging equal in any case (WCAG 2.5.7).

**How an ordered list shows many films.**

- **A section that grows:** every film added pushes the grid down, and dragging needs two axes.
- **The first row, with the rest leading the grid, or behind "Show all":** the list is cut in two.
- **One row that scrolls sideways (chosen):** the grid moves only when the list gets its first film or loses its last,
  one design serves every width, and dragging has one axis. It shows six films at a time on desktop, so a list of
  everything is a button away.

**Where a picked film can come from.** The page's own films only, which can't add a film just heard of; or **any film
search offers, with the visitor's own first (chosen)**.

**Where the order is stored.** A separate table of placements, which the database can't hold to "in Next Up means on
the watchlist" or "favorite means liked"; or **a flag and a place on the film's record (chosen)**.

**What does the dragging.** Four candidates were tried (see Unknowns and Assumptions). `@dnd-kit/core` with `sortable`
passed everything but needed much the same handling as code of our own, and has had no release since December 2024.
**A small hook of our own (chosen)** passed all but keyboard dragging, which the number field already replaces.

**Where History lives.** As the Library's second view, as now, whose links put a line on the Library that the
Watchlist lacks; as tabs on the grid's header, below Favorites; or as **its own page (chosen)**.

**Undoing a mark.**

- **Better toasts only:** Undo on every save that changes several fields, for longer. Once the toast goes, un-liking
  still costs a film its place.
- **Worked out in the browser:** it knows neither what an earlier save still on its way will change, nor what another
  tab saved, so it can undo the wrong thing.
- **Worked out by the server (chosen):** it knows what the mark changed and whether anything came after.

## Decisions

### Resolved

Settled with the Owner, 2026-11-24 and 2026-11-25. Each group ends with its ADR disposition.

#### The lists

1. **The watchlist is a ranked head and a pool.**
   - Next Up is every ranked film, in order. The pool keeps the page's sorts, newest first by default.
   - A ranked film can go back to the pool without leaving the watchlist. One that leaves the watchlist leaves Next
     Up, and the rest close up.
   - A watched film can be in Next Up, as it can be on the watchlist, for seeing again.
   - Home's watchlist section shows Next Up's films first, then the pool newest first (ADR-046 hands it the queue's
     order).
2. **Favorites is an ordered list of liked films,** and shares Next Up's design. It replaces the earlier direction of
   6 or 12.
   - Favoriting a film likes it, and a like marks it watched (ADR-051), so any film can be favorited. An unwatched one
     leaves the watchlist by the existing rule (`apply_record_save`).
   - Un-favoriting keeps the like, unless it reverses the favoriting soon after (10). Un-liking, or un-marking
     Watched, drops the favorite.
   - Films are added only in the Library's Favorites section. Cards and the film page's panel gain no control for it.
3. **Each list holds at most 100 films,** enforced by the server, so it loads in one read (`page_size` allows 100). A
   101st is refused with "Next Up holds up to 100 films." (or Favorites).

#### Stored form and writes

4. **A flag and a place for each list** on `UserMovieData`: `user_next_up`, `next_up_rank`, `user_favorite` and
   `favorite_rank`.
   - The database requires a film in Next Up to be on the watchlist, a favorite to be liked, and a flagged film to
     have a place.
   - A shown number is the film's index in its list's order, so a film leaving changes no other row. Ties break by
     film. A film not in the list may hold the number it last had (7), which nothing shows.
   - The record's schema (`UserMovieDataSchema`) carries the flags. Places stay on the server.
5. **Joining and leaving are record saves** (`PATCH /user-movie-data/{tmdb_id}`).
   - Adding to Next Up supplies the watchlist, and favoriting supplies the like, so the change record has them.
     Contradictions answer 400, as a like with Watched cleared does.
   - A film joins last, or at a place the save gives (`next_up_position`, `favorite_position`, counted from 1).
   - Removing a film from a list shows a toast with Undo ("Moved out of Next Up", "Removed from Favorites"), and
     adding one does too.
   - Leaving the watchlist by any path, entry writes included (`apply_entry_create`), leaves Next Up. Losing the like
     by any path, entry writes included, drops the favorite.
6. **Moving is its own operation,** `PUT /user-movie-data/{tmdb_id}/place` with the list and a position: it puts one
   listed film at a place, and a place past the end means last.
   - It renumbers that list in one transaction, which serializes on the user's row (`select_for_update(no_key=True)`),
     as a join does. Each save locks the user's row, then every row it will renumber, in either list, and the film's
     own, in one ID order, as `delete_records` does, and renumbers only rows still listed, so a departing film's kept
     number isn't overwritten. It refuses a film that isn't listed (409). A stale tab moves one film and never
     overwrites an order.
   - **A move is one of the film's writes.** It goes through the film's own queue of saves (`movieWriteOptions`), so
     it never overtakes an add, a removal or another save of that film, and it belongs to the account that made it, as
     they do (`getChangeCount`, `getSaveSignal`). Its answer is the film's record, which `useUserMovieState` reads as
     it does a save's.
   - **It shows at once,** in the browser's copy of the list, and any read of that list under way is dropped. While
     moves are on their way the list isn't read; after the last it is read again, and after a Next Up move Home's
     watchlist is too. Nothing else a page shows changes with a move.
   - A move that fails says it couldn't be confirmed, since it may have been saved and only its answer lost, or, when
     the server refused it (409), that the film has left the list; the Library's other reads are then refreshed too
     (`libraryKey`). The read that follows shows what is saved; if that fails too, the order stays in view with Retry
     (11).
   - Two films moved within a moment of each other may be saved in either order, which the read then shows. Accepted.
     Accepted too: a card shows this tab's own last save over a newer read, as now (`useUserMovieState`), so a refused
     move can leave it behind another tab's change.
   - Moves have their own counter, 120 a minute, since they never reach TMDB.
7. **A film that leaves a list keeps the number it had,** in its place field, as join times are kept
   (`stamp_list_joins`). Undo or a quick reversal joins it again at that number, or last if the list is now shorter;
   joining any other way takes a new place.
   - The number is counted when the film leaves, so a list that was renumbered in between doesn't move it. Keeping the
     stored place instead was set aside: in a simulation of 2,000 returns after a renumbering, fewer than half came
     back at their number.
   - An Undo into a list that has since reached 100 films restores everything but the place, and the toast says the
     list is full, which the answer names (10).
   - An Undo restores only what it names. A tab opened before the change names only the watchlist, so its Undo puts a
     ranked film back in the pool. Accepted.
8. **Reads:** the Library endpoint (`get_library`) gains:
   - `next_up` and `favorite` filters, each true or false. A false one only narrows what the others give: the pool is
     `watchlist` true with `next_up` false, and the watched films not in Favorites are `watched` true with `favorite`
     false.
   - a `place` sort, the list's own order, always ascending. It needs exactly one of the two lists true, since a film
     in both has two places, and is refused otherwise.
   - a `queue` sort, Next Up then newest, for Home. It is refused without `watchlist`.
9. **History gains no new kind of row.** Favoriting records the like it makes, adding to Next Up records the watchlist
   addition it makes, and moves record nothing.

_ADR disposition, 1 to 9: one new ADR on ordered lists, which extends ADR-047's record, ADR-048's list of changes that
show a toast, and ADR-051's supplied fields. Home's order is covered by ADR-046. The wording of messages: `none`,
tactical._

#### Undoing a mark

10. **Reversing a mark soon after making it restores what it changed, and the server does it.**
    - **A mark** is a one-field save from a control on a card, the film page or the Favorites section: Like, Watched,
      rating, the watchlist or Favorites. The control says so in the save (`press`), so a dialog's save, an Undo and
      any other caller of the endpoint never reverse anything. A press with more than one field, or another field,
      answers 400.
    - **A press reverses the film's last mark** when it puts that mark's field back to its value before it, within two
      minutes, with no other save of the film and no entry created or edited in between. The server puts back every
      field the mark changed, as an Undo does: join times are kept (`stamp_list_joins`), and a list is rejoined at the
      kept number (7). It records no History rows and deletes those the mark wrote. They share one `created_at`, by
      which History already groups a save (`history_queries.py`).
    - **A reversal is not a mark:** it uses up the memory and leaves none. The next press is a new mark, so liking a
      film again records the like.
    - Any other press is an ordinary save and a new mark. "Clear rating" reverses a first rating, but not a change
      from 6 to 8; choosing 6 again does.
    - Next Up's own controls are not marks. Taking a film out always leaves it on the watchlist, and the add's toast
      can undo the whole add.
    - **The server's memory** is a cache entry for two minutes, written under the record's lock: the field, the state
      before, the time, and the record's `updated_at` after the save. It is ignored once `updated_at` has changed,
      which any save and any entry create or edit does (`record.save()`). Renumbering a list for a move or another
      film's join updates only the places (`QuerySet.update`), so it changes no film's `updated_at`. Deleting an entry
      saves no record, so it doesn't end the two minutes. Un-marking Watched can't meet one: a mark made on an
      unwatched film had none, and a new one ends the two minutes.
    - If the cache loses the entry, as production's shared 48 MB may, the press is ordinary. A cache fault never fails
      a save. A stored field was set aside: it would keep that state until the film's next change.
    - A press locks the user's row first, as a join does (6), since reversing may put a film back in a list.
    - **The answer** to a save keeps the record's fields at its top level, so a tab opened before the change still
      reads it, and adds the film's state just before the save, whether it reversed a mark, and any list that was
      full, so the film didn't rejoin it. Wrapping the record instead was set aside: the shipped `saveFeedback` reads
      the wrapped answer to a watchlist addition as a removal, and offers an Undo of every field. The additions are
      the save's own schema, and none is named `record`, by which `useUserMovieState` knows an entry's answer;
      `UserMovieDataSchema`, which films embed, gains only the flags (4). The toast's words and Undo come from that
      state rather than the one shown at the press (`saveFeedback`). That also mends today's toast: pressing Watched,
      then Like before it returns, then Undo, puts the film back on the watchlist.
    - **A full list:** a reversal that can't put a film back in a list restores the rest, and the toast says which
      list is full. A press on the list's own control, such as favoriting again, is refused as any add is (3).
    - A toast says what else was restored, with **"Don't restore"**. It is an ordinary save, not a mark, of every
      other field the reversal changed, at its value just before the press; the pressed field stays. When that save
      marks the film watched, it leaves the watchlist out, and the rule that takes a newly watched film off clears it
      (`apply_record_save`), as for the mark, so no removal is recorded. Un-liking a film and then not restoring it
      leaves it watched, off the watchlist and unliked, and History shows it watched. It offers no further Undo.
    - A reversal's toast offers no Undo, since the mark's History rows are gone: pressing the control again makes the
      mark again and records it. Which reversals show a toast, when nothing else was restored, is as now.
    - A toast for a save that changed more than one field lasts 8 seconds. When an Undo's restore fails, a log's or a
      save's, its message offers "Try again", which sends only the restore, and stays until it is dismissed. If a
      log's deletion fails, or its answer is lost, the Undo stops there, as now. Accepted. So is that a restore brings
      back a record deleted meanwhile, as any save does, and it joins as new: last, with a new join time. Only the
      admin area and the API can delete one.
    - **A log's toast** keeps its Undo, which deletes the entry first. A new entry's answer, which already wraps its
      record, also gains the film's state just before it, and the toast's words and Undo come from that state
      (`showEntryFeedback`), so undoing a log never undoes a press made before it. A save made after it can still be
      undone with it, which ADR-051 accepts of an older Undo. A dialog's save of the record alone uses its own
      answer's. An edit's toast, which has no Undo, stays as it is.

_ADR disposition, 10: one new ADR, which supersedes part of ADR-048 (the state an Undo compares, an entry's included,
when a save or an Undo shows a toast, and which toasts offer Undo) and part of ADR-051 (that a reversal writes a row
and only an Undo removes them). ADR-048's rule that an Undo offers no further Undo stays. A toast's length is the
shared settings' (`statusDurations`), which a toast may override: `none`, tactical._

#### The pages

11. **One row that scrolls sideways,** at every width, with every film in it. "Desktop" here means `md` and up for the
    row's layout, its arrows, the picker and Arrange, as `EntryDialogHost` splits; a card's controls follow hover, as
    ADR-048 does, so a touch tablet gets the menu's.
    - On desktop it holds one film fewer than the grid's, so six larger films at full width, the size of Home's rows
      (`posterRowLayout`). A round, solid arrow sits on each edge that has more films, in place of arrows in the
      header. A line separates the row from the grid.
    - Below `md` the grid keeps its own columns (`libraryColumnCount`), and the row shows as many films as the grid
      has columns, and part of the next: two and part on most phones. Its cards are at least 138px wide (`MovieCard`'s
      `minW`).
    - A ranked film isn't repeated in the Watchlist's grid. The two are read separately, so a film that has just moved
      between them can show in both, or in neither, until the next read. Accepted. A favorite stays in the Library's
      grid.
    - It composes `usePosterScroll` with its own column rule. Home's `PosterScroller` stays as it is, at 20 films. The
      row's posters load as they come into view.
    - On a first load the grid waits for the list, so the two appear together, whether the list has films or is a
      short strip. Ranking a first film, or removing the last, moves the grid once. `LibraryGrid`, which measures its
      distance from the top only when its own size changes, also measures when the section above does. If the list
      can't load, a message and Retry take its place and the grid is unaffected. If it can't be read again, what is
      shown stays in view with the two, as the grid does now (`LibraryGrid`), so a film that has just left can still
      show until Retry; moving it is refused as having left (6). That holds wherever the list shows: the row, Arrange,
      and the picker, where they take the number's place.
12. **Numbers and dragging.**
    - Next Up's cards always carry an editable number. Enter or leaving the field moves the film, a number past the
      end puts it last, and Escape restores it. "{title}, 3 of 9 in Next Up" is announced (`announce`). Enter scrolls
      the row to the film. Leaving the field doesn't, and what has focus stays in view. The page doesn't scroll.
    - **Focus:** Enter on a ranked film's number keeps focus on that film's number. When a card leaves its list or its
      grid, focus goes to the same control on the card that follows, else the one before, else the list's add button.
      Where a card's controls are in a menu, it goes to that card's menu button. Leaving a field leaves focus where it
      went.
    - On desktop a pool film is ranked by a number on its card, shown on hover or focus, or by a button that adds it
      last. On a phone its card's menu adds it.
    - A film leaves its list by a button on its card in the row (on a phone, in its menu) or in Arrange.
    - A link before the row, shown on focus, skips to the grid.
    - "Arrange" opens the whole list, numbered, with drag handles: a dialog on desktop, full screen on a phone. It is
      the only place Favorites shows numbers, and the only place to drag on a phone. It needs two films to show.
    - On desktop a film can also be dragged in the row.
    - The hook starts from a mouse in the row and from the handle in Arrange, scrolls at the edges, ends on Escape,
      and cancels when the films listed or their order change under it. The handle is out of the tab order. Scroll
      snap is off during a drag, and the cards' links and posters don't drag natively.
    - Before merge the ordering's browser test runs once in WebKit, in Playwright's container, and the Owner checks it
      on an iPhone. CI and `stack-check.mjs` stay on Chromium alone (ADR-039). If either check fails, `@dnd-kit/core`
      with `sortable` is the fallback.
13. **One picker adds any film search offers, from either page:** a dropdown under its button on desktop, full screen
    on a phone.
    - Under two characters it lists the visitor's own films, newest in the pool or highest rated. From two it lists
      search's first ten (eight, from suggestions), with theirs marked. On the Watchlist it offers Next Up or just the
      watchlist. In Favorites, a film not yet watched says that adding it marks it watched.
    - It stays open after an add. The row then shows the film's new state. In Next Up it says so, then shows the
      film's number, editable in place, once the add is saved and the list has been read (6), so a film just heard of
      can go straight to #1. Once read after the add, the list decides: a film it lacks offers Add again. A film added
      while the picker is open keeps its row until the text changes or the picker closes, though it no longer belongs
      among the films not yet added. When the picker's own films or results can't be read, they show a message and
      Retry too.
    - It belongs to the page, not to a button, so it stays open when a first film puts the sections in place of the
      empty page's message (15). Closing it returns focus to the add button then shown.
    - Its rows have two actions, which a combobox's options can't hold, so it is a search field over a plain list. It
      shares only the fetching hook with the log dialog's `MoviePicker`, which goes on calling the hook itself.
    - It marks the visitor's own films, so it reads their state with the results. It is the last build phase. If the
      suggestions endpoint has merged, this phase adds that state to it (the film's schema, `user_movie_data`,
      regenerated types) and the shared hook passes it through. The cache holds films alone; each request's state is
      added after it, for that account, as `search_movies` does. If not, the picker has its own query on `GET
      /movies/search`, which returns the state already, under a pagination context of its own, and moves later. The
      log picker's (`getMoviePickerPaginationContextId`) goes with suggestions, and its query (`moviePickerQuery`)
      drops the state.
14. **Headers.** Where the bar shows the page links (`lg` and up), the page's name is kept for screen readers only, on
    the Watchlist, Library and History, and the ordered list's header takes its size. Below `lg` the name stays, since
    the links are in the drawer. The grid has a smaller header on its sort line, with its count: "Later" on the
    Watchlist, "Watched" on the Library, whichever filters are on.
15. **Empty states.** An empty list shows its header, a short strip saying what it is for, and its add button. When
    every watchlist film is ranked, the grid says that added films land there. A page with no films at all (none on
    the watchlist, or none watched with no filter on) shows one message in place of both sections, with "Add a film",
    which opens the picker, beside the links it has now: Explore, and the Library's Log. It appears once neither of
    the page's reads is under way and the last of each succeeded with nothing in it, and stays until one finds a film
    or fails, so ranking the only film doesn't show it, and a failed read brings back the sections with their Retry
    (11). It can still show until the next read when another tab moves the only film between the two reads, or this
    one does while a list is first read. Accepted. When filters match nothing, the Library's grid says so and offers
    Clear filters, as now, and Favorites stays. When the message and the sections replace each other, focus that was
    in the part that goes moves to the page's heading, as after logging from an empty page (16). Nothing is dismissed,
    so nothing is stored.
16. **History is its own page,** at `/history`, with its link after Library in the bar and the phone's menu.
    - The Library is its films alone, so the Watchlist and Library line up exactly when switching. History also covers
      more than the Library: additions to the watchlist, likes and ratings (ADR-050).
    - `/library/history` goes, with no redirect, as the site hasn't launched. Everything that gives it or its constant
      (`ROUTES.LIBRARY_HISTORY`), uses the Library's two links, lists the bar's or the menu's links, or describes
      History as the Library's (`README.md`, `plan-user-movie-data-features.md` and the roadmap's launch entry)
      changes with it, found by a search at the build. Dated records stay as written. A search for the address alone
      misses the lists of links in `NavBar.test.tsx`, `NavDrawer.test.tsx`, `sign-in.spec.ts` and
      `phone-width.spec.ts`, which also checks that the bar fits at 1024px. The name stays: "Diary" would suggest only
      viewings.
    - After logging from an empty page, focus goes to the page's heading, on the Library and History alike, in place
      of the Library's own link (`LibraryLogButton`). It is there before and after the page fills, which the empty
      page's controls aren't.
    - It is the work's first step.

_ADR disposition, 11 to 16: one new ADR on the personal pages, which supersedes parts of ADR-050 (the bar's links, the
Library's two views, the empty views, where focus goes after logging from one, and the Library's browser journey) and
of ADR-048 (a card's controls), and records the hook. Exact sizes, spacing and wording: `none`, tactical._

#### The privacy policy

17. **The policy's text changes with the work,** with the merge's effective date (`PrivacyPolicy`, DEVELOPMENT-RULES §
    Keep the Privacy Policy and Terms Current):
    - "Your movie lists" gains Next Up and Favorites, their order, a film's last number, and their view in the admin
      area, where `UserMovieDataAdmin` shows every field of a record.
    - "Your Library shows your lists, and its History ..." is rewritten, since History is its own page.
    - Both statements that Undo can remove the latest recorded change, there and under "How long we keep things", also
      say that reversing a mark soon after making it does, and that the server keeps the film's state before a mark
      for two minutes for that.
    - "Abuse limits" gains moves. Home's disclosure is checked against the policy.
    - It is an addition to what a list stores, for the purpose the policy already states, so no advance notice is
      needed.

_ADR disposition, 17: covered by ADR-052._

#### Boundary

18. **The boundary: cut in two, with search suggestions as their own work, built first and in parallel.** Decided by
    the Owner on 2026-11-24, with the plan's owner agreeing.
    - **Evidence:** with them, this work was roughly 7,600 changed lines, about 9,000 with the overrun recent work has
      had, against a mark of about 10,000 for one review. They are a separate subsystem (an endpoint, its cache and
      limit, and the bar's field), can be delivered alone, and are big enough to be their own work.
    - **The cut:** `search-suggestions` takes the endpoint, its cache and throttle, the bar's list, the log dialog's
      picker, its policy text and its ADR (053). `watchlist-queue` keeps the rest, with ADRs from 054.
    - **Order:** this work never waits on suggestions (13). Until they merge, `MoviePicker.tsx`,
      `useMoviePickerItems.ts` and `SearchField.tsx` are theirs. Both edit `PrivacyPolicy.tsx`, `sign-in.spec.ts` and
      `phone-width.spec.ts`, both regenerate `frontend/openapi.json` and `frontend/src/types/api.ts`, and both may
      edit `lib/queries.ts` and `types/movie.ts`. Suggestions also edits `legal-pages.spec.ts`, `PhoneNavBar.tsx` and
      the lists of browser specs in QUICK-REFERENCE, TECHNICAL-OVERVIEW and the testing and quality-gates strategies.
      `overlap` runs on all of these before each merge.
    - Reversing a mark (10) and History's page (16) stay: each is too small to stand alone.

_ADR disposition, 18: `none`, as it records no design._

### Open

- **The page scrollbar's space:** whether to reserve it, so going between a long page and a short one doesn't shift
  everything sideways. It affects every page, so it is tried during the build and added only if the shift is real.

### Next

The PRD.

## Size

Rough, from the parts and the changed lines of recent work; not measured.

| Part | Days | Changed lines |
| --- | --- | --- |
| Next Up, with the storage, row, Arrange, dragging and picker that Favorites shares | 3.75 | 4,000 |
| Favorites, on top of it | 0.75 | 800 |
| Reversing a mark | 1 | 800 |
| History's page | 0.5 | 400 |
| Home's order, the policy, ADRs and browser tests | 0.75 | 600 |
| **Total** | **6.75** | **6,600** |

With the 15 to 20% overrun of recent work, about 7,600 to 7,900 lines. The picker's marks, in the last phase, are
about 100 of them. Search suggestions, on their own, are about 1.5 to 1.75 days and 1,800 lines.

## Unknowns and Assumptions

- **Drag-and-drop trial** (2026-11-24; React 19.3, a 16-film row and a 30-film list, driven headless in Chromium with
  its touch emulation, and without touch in Firefox and WebKit). Four candidates, after tuning, over 17 cases:
    - A hook of our own (81 lines, 1.5 kB gzipped) passed all but keyboard dragging, which it leaves to the number
      field.
    - `@dnd-kit/core` 6.3.1 with `sortable` (15 kB) passed all, with a sensor of our own, an axis limit and an
      autoscroll rule. No release since December 2024.
    - `@dnd-kit/react` 0.5.3 (38 kB), before 1.0: a drag held at the end of the list scrolled the page and lost the
      drop.
    - Pragmatic drag and drop 4.0.0 (10 kB) has no keyboard path, an emulated touch drag on the handle didn't start,
      and in WebKit its drops after edge scrolling landed in the wrong place.
    - Every `@dnd-kit` row ran away until scroll snap was off during a drag.
    - Not tried: Safari itself, and real phones.
- **The row's size is unmeasured.** A row or Arrange can hold 100 full cards, and the trial stopped at 30. The build
  measures 100 before anything else is built on the row; if that is slow, films out of view show only their poster.
- **The study wasn't checked for accessibility.** Its names and target sizes are the build's to settle.
- **The picker's search** is `GET /movies/search` until suggestions merge, with no cache or limit of its own. Either
  way it asks for two characters and offers the first few matches, so a film whose title is one character, or is far
  down its matches, can't be picked by its title. Accepted.

## Scope Boundary (Won't Do)

- Ordering the pool by hand.
- Dragging from the grid.
- A favorite control on cards or the film page's panel.
- Reordering on Home, and moving Home's rows to the edge arrows.
- A compact card, and three columns on a phone in portrait: at 390px a card would be about 114px wide, and `MovieCard`
  is at least 138px (`minW`).
- A History row for favoriting or moves.
- Restoring a row's sideways scroll on return; Home's rows don't either.
- Reversing a log entry by pressing a control again.
- Search-page filters, and lists or collections.
