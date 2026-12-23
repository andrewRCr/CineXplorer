# ADR-078: Save Only What an Entry Edit Changed

## Status

Accepted (2026-12-23)

## Context

Editing an entry sent its date, rating, review and rewatch together, as the form showed them, and the server stored all
four. The form starts from the entry as its page last read it, and a page isn't read again when a visitor comes back to
it. So a page left open in another tab or on a phone put back everything changed elsewhere since: changing only the
rating there brought back an old review and lost the new one.
[ADR-063](adr-063-send-like-with-an-entry-only-when-it-changed.md) had settled this for the film's Like alone.

### Alternatives considered

- **Read the entry again when Edit is pressed.** The form would start from the current entry, but every edit would wait
  for a read, and a change made while the form is open would still be lost.
- **Version the entry and refuse any edit made on an older one.** Nothing is ever overwritten unseen, but a rating is
  then refused because the review changed, and the visitor has to sort out two changes that don't conflict.
- **Send only what changed, and nothing more.** Changes to different fields both survive. Two rewrites of the same
  review don't: the last save takes the other text away without a word.
- **Send only what changed, and check the review (chosen).** A review is the one field that takes work to write and
  can't be got back. A date, a rating or a rewatch is one press to set again, so for those the last save wins, as it
  does for a film's marks.

## Decision

**An edit carries only the fields the visitor changed.** The form compares each field with the entry it opened with. The
edit is a `PATCH`: the server leaves an omitted field as stored, and clears a date, rating or review sent as null. What
an entry must be (a date or a review, and a date for a rewatch) is checked on the result, under the film record's lock,
since the rest of it may have changed meanwhile. Taking the date off takes the rewatch off with it.

**A changed review is checked against the stored one.** The edit sends the review the form opened with beside the new
one, as `review_was`. When the stored review is neither of them, the server answers 409 and changes nothing. The form
keeps what was typed and says that the review was changed elsewhere and that saving again replaces it. Save stays off
for a second, so the second click of a double click isn't taken for an answer, and later saves go without the check. One
of those may lose its answer: once the log shows that it landed, the check is made again, against its text. If the form
was closed meanwhile, the notice says that the changes weren't saved. `review_was` is optional: a client that leaves it
out replaces the review.

**A save whose outcome is unknown may have landed.** Once one has sent a field, the form sends that field with every
later save while it stays open, as ADR-063 has it for Like. After an edit or a deletion that may have landed, or one for
an entry that is gone, the film's log, its lists and the marks on its page are read again. So they are after an edit
the server refuses for what the entry would become, and the notice gives the server's reason.

Creating an entry still sends all of it, and so does saving a lost log again
([ADR-059](adr-059-recognize-a-retried-log-by-its-drafts-id.md)).

## Consequences

### Positive

- Changes made to different fields of an entry, in different places, all survive.
- A rewritten review is never replaced unless the visitor was told and saved again.
- After a lost answer the film's log shows what the server has.

### Negative

- When the same date, rating or rewatch is changed in two places, the last save wins, and nothing says so.
- The notice says that the review changed, not what it says now. To read it, the visitor closes the form.
- An edit can be refused for what is stored and not shown: taking the date off fails when the review was removed
  elsewhere.
- After a lost answer, a review typed further can be told once that it was changed elsewhere, when the log couldn't be
  read again and the first save had landed.
- After a lost answer the film's panel can keep earlier marks, if this tab had saved the film before (ADR-059's limit).
- A tab opened before this change can't save an edit until it reloads.
