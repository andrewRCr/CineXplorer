# ADR-066: Confirm Entry Edits From Server State

## Status

Accepted (2026-12-15)

## Context

[ADR-063](adr-063-send-like-with-an-entry-only-when-it-changed.md) compares Like and Favorites with the marks
displayed in the edit form when an edit sends Like. Those marks can become stale. If another tab removes a film
from Favorites while keeping it liked, a later edit that unlikes it can incorrectly take credit for the removal.
Fetching the film again before saving leaves time for another write between that read and the edit.

## Decision

The entry edit response includes the updated entry, the resulting film record, and `before`, a snapshot of the
film's tracking state. The service captures `before` after acquiring the film record lock and before applying
the edit, within the same transaction.

The edit confirmation compares `before` with the resulting record. It reports a Favorites removal when the
film was in Favorites immediately before the edit and is out of Favorites afterward.

## Consequences

- The confirmation can attribute a removal to the edit even when a different tab changes the film while
  the form is open.
- The successful edit response carries an extra tracking-state object and its API types include that object.
