# ADR-067: Offer Sign Out in the Account Menu

## Status

Accepted (2026-12-15)

## Context

The account menu opens a Profile page that shows only a placeholder. The Settings page also shows a
placeholder and has no menu entry. Keeping those destinations would expose unfinished pages without
giving visitors a way to manage their accounts.

## Decision

Remove the Profile and Settings pages and their routes. Direct visits to `/profile` and `/settings`
render the existing not-found page.

The account control uses Chakra's Menu with Sign out as its only action on phone and desktop. The
menu retains keyboard operation. Escape closes it and returns focus to the account trigger. The
session still uses `/api/profile/` to identify the signed-in user.

## Consequences

- The account menu contains an action that visitors can complete.
- Bookmarks to the retired pages now open the not-found page.
