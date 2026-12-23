# ADR-063: Send Like With an Entry Only When It Changed

## Status

Accepted (2026-12-11); Superseded in part by ADR-066 (entry edit confirmation)

Supersedes ADR-059 in part (an unchanged draft's comparison of the film's current Like).

## Context

The log form shows the film's Like beside an entry's own fields, and every entry create and edit sent Like as the
form showed it. The server set the film's Like from it ([ADR-047](adr-047-track-film-facts-and-viewing-entries.md)),
so a form that opened on older marks wrote the old Like back over one made since: in another tab, while a log was
still saving, or after a lost answer ([ADR-059](adr-059-recognize-a-retried-log-by-its-drafts-id.md)). An unchanged
retry of a lost log also counted the film's Like as part of its draft, so it set back a Like changed elsewhere between
attempts.

Alternatives considered:

- **Read the film's marks again before each save.** A read can still lose to a save made a moment later, and the form
  would have to tell the visitor's change from the refreshed value.
- **Version each record and refuse a stale write.** It closes the race for every mark, but turns a stale save into an
  error the visitor must resolve, over a mark they didn't touch.
- **Send Like only when the visitor changed it (chosen).** A save carries only the visitor's own decision, and what
  they didn't touch stays as stored.

## Decision

An entry create or edit carries Like only when the visitor changed it from what the form opened with. Without it, the
server leaves the film's Like as stored; a Like that is sent still sets it, and Favorites follow it as before. A Like
sent as null is refused. Tabs opened before this change still send Like with every entry, and the server applies it as
before.

The form's save without an entry (no date or review) sends Like and the rating the same way, through the record
save's rule that an omitted field stays as it is.

The form counts Like and the rating as changed against what it opened with, so a change saved elsewhere while it is open
neither enables Save nor goes out with the visitor's save. A save whose outcome is unknown (no answer, or a server or
gateway error) may still have landed, so once one has sent a film's Like, or its rating in a save without an entry, the
form sends that mark with every later save of the film while it stays open, and counts it as changed, as it did before
this decision. A save the server refused, or one whose sign-in couldn't be renewed, changes nothing.

An edit's confirmation takes the film's marks from the server's answer, except that when the edit sends Like, Like
and Favorites are compared with the marks the form showed.

An unchanged retry of a lost log counts Like only when the draft carries it. This replaces the part of ADR-059's
unchanged-draft rule that also compared the film's current Like.

## Consequences

### Positive

- A Like made in another tab, or by a save still finishing, survives an entry edited on older marks.
- An unchanged retry whose draft leaves Like out no longer sets back a Like changed elsewhere between attempts. A
  retry that carries Like still sets it, as any write that sends Like does.
- An edit that leaves Like out no longer reports another tab's changes as its own.
- The API publishes Like as an optional boolean, so a client can't mistake null for "leave it".

### Negative

- A new entry's rating still starts at the film's rating as the tab last saw it, and a new latest entry with a
  rating sets the film's rating. A tab with older marks can write an older rating back with a new log. The form shows
  that rating as the viewing's own, so saving it is a visible choice; telling an omitted rating from "no rating" when
  creating an entry would close this.
- A tab's displayed marks can still lag a change made elsewhere until it reads the film again; only what it sends has
  changed.
- An edit that unlikes the film can report "Also removed from Favorites." when another tab already took it out of
  Favorites, since the edit's answer carries no state from before it.

**Amendment (2026-12-15):** [ADR-066](adr-066-confirm-entry-edits-from-server-state.md) records the edit response's
`before` snapshot and the confirmation rule that uses it.

**Amendment (2026-12-23):** [ADR-078](adr-078-save-only-what-an-entry-edit-changed.md) extends this rule to every field
of an entry edit, and checks a changed review against the stored one.
