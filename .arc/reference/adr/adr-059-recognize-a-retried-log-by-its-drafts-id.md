# ADR-059: Recognize a Retried Log by Its Draft's ID

## Status

Accepted (2026-12-11); Superseded in part by ADR-063 (an unchanged draft's comparison of the film's current Like)

## Context

A log can be saved while its answer is lost, such as when a phone changes networks. The form can't tell that from a
save that never arrived, so it keeps the draft and offers Save again. Every valid create inserted an entry, so saving
again recorded a second viewing.

The server can't tell a retry from a new log by its content. Someone may log the same film twice on one day, with the
same rating and no review ([ADR-047](adr-047-track-film-facts-and-viewing-entries.md)).

Alternatives considered:

- **Compare a new log with the last one.** This refuses real second viewings, and misses a retry whose draft changed.
- **Have the form read the film's log before it saves again.** The read can run before the first save finishes, and
  the form still has to guess which entry is its own.
- **Remember recent IDs in the cache.** Production's cache is small, evicts under pressure and isn't saved to disk, so
  it can forget an ID while the form is still open.
- **Store the draft's ID with its entry (chosen).** The database holds the rule, for as long as the entry exists.

## Decision

Each opening of the log form makes one random ID and sends it with every attempt to create an entry. The server stores
it on the entry, unique within the film's record. It is optional, so a tab opened before this change still saves, and
no answer returns it.

The server looks for the ID under the record's row lock, so two attempts at once make one entry:

- **No entry has it:** the server creates one, as before. The same ID from another account or for another film is
  unrelated.
- **An entry has it and the draft is unchanged** (the entry's own fields match it, and the film's current Like does):
  the server writes nothing and answers with that entry. The record's `updated_at` stays put, so a mark made since can
  still be reversed ([ADR-055](adr-055-reverse-a-films-last-mark-on-the-server.md)).
- **An entry has it and the draft changed:** the server updates that entry by the rules of an edit.

When no answer comes, the form says the save couldn't be confirmed and that saving again won't log it twice. From then
on the draft may already be an entry, so it needs a date or a review, as an edit does. Once the form closes, the
promise no longer holds, because a new form is a new draft. The message then points to the film's log, and the log and
lists are read again. The film's page takes its marks from the reread log, so a failed read leaves the page as it was.

## Consequences

### Positive

- Saving again after a lost answer leaves one entry, even while the first attempt is still running.
- Two real viewings on one day still make two entries.

### Negative

- Every entry made from the form keeps an ID that has no use once its form closes.
- A retried log's `before` is the state just before the retry. Its Undo deletes the entry but leaves the film's marks
  as the earlier attempts set them.
- A changed retry follows an edit's rules, so it changes neither watched nor the watchlist. Adding a date to an
  undated review that was already saved leaves a rewatch on the watchlist.
- Closing the form and logging the film afresh can still record it twice.
- If this tab saved anything for the film before a lost answer, its marks for the film stay as that save left them
  until the tab saves the film again or reloads. An entry edited meanwhile sends that Like back, because every entry
  save sends Like as its form shows it. Editing an entry while a log is still saving already does the same. Sending
  Like only when the visitor changed it would close both.

### Risks

The server can't tell an attempt's age, and forgets an ID with its entry. Each of these was judged too rare to store
more for; a revision number on each draft would close the first two.

- A first attempt still running when a corrected one finishes, such as while TMDB stalls, overwrites the correction.
- A Like changed elsewhere between two attempts is set back to the draft's.
- A first attempt that finishes after a retry and its Undo records the entry again.

**Amendment (2026-12-11):** [ADR-063](adr-063-send-like-with-an-entry-only-when-it-changed.md) sends Like with an entry
only when the visitor changed it. An entry edited on a tab's older marks no longer sends that Like back, and an
unchanged retry whose draft leaves Like out no longer sets back a Like changed elsewhere, so the second risk above
remains only for a draft that changes Like. What stays of the last negative above is display: after a lost answer, the
tab's film panel and the form's starting marks can show the earlier marks until it saves the film again or reloads,
including when the reread on close fails or is cancelled, or an older read of the film's page lands after it.
