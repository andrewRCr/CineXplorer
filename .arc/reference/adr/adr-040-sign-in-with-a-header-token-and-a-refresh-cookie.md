# ADR-040: Sign In with a Header Token and a Refresh Cookie, and Sessions for Google and GitHub

## Status

Accepted (Owner, 2025-10-14; sessions for Google and GitHub 2025-10-15; refresh before sign-out 2026-11-03; refreshes
taking turns across tabs 2026-11-04; the refresh token only in its cookie, and revoked at sign-out, 2026-11-06)

Recorded 2026-11-10 from sources of the time.

Implemented by: PR #3 (`927cda65`, 2025-10-21); refresh before sign-out in PR #78 (`c08b977c`, 2026-11-05); the
refresh token kept only in its cookie in PR #122 (`f6f76b52`, 2026-11-06), and revoked at sign-out in PR #123
(`073d3bae`, 2026-11-07); the access token read only from its header in PR #125 (`ec4d7708`, 2026-11-07).

## Context

The API first authenticated with an access token held in an HttpOnly cookie, protected by a CSRF check, and the
authentication rewrite planned the same for users who sign in with Google. Moving to allauth's headless mode
([ADR-034](adr-034-use-django-allauth-in-headless-mode.md)) showed the limit of that: with the token in an HttpOnly
cookie, the "frontend can't detect OAuth success". A day later, allauth's browser mode turned out to issue a session for
Google and GitHub sign-in, and its token delivery serves only its `app` client. The detection problem that prompted the
hybrid no longer applied to them, and the hybrid stayed for password users on the reasons below.

Alternatives weighed:

- **Tokens only in HttpOnly cookies**, as before.
- **A hybrid: a short-lived access token the frontend holds and sends in a header, with the refresh token in an
  HttpOnly cookie (chosen).**
- **Tokens for Google and GitHub users too:** "Not recommended". It "would require overriding django-allauth's
  callback views", and four attempts through middleware and adapters had failed.
- **Sessions for Google and GitHub users, beside the tokens (chosen).**

The reasons recorded for the hybrid: "Instant auth checks (no network call needed), 'session expiring' warnings";
the access token is "vulnerable to XSS (mitigated by short expiration: 5 min)", and the refresh token's "HTTP-only
cookie prevents long-term compromise"; and it is an "Industry standard pattern (Auth0, Firebase, AWS Amplify)". For
two patterns: it is "the most pragmatic approach", since forcing tokens on provider sign-in would mean overriding
allauth's callbacks, "going against its design and making upgrades difficult", and "django-allauth browser mode is
designed for session cookies, and they're more secure than localStorage tokens anyway."

In 2026, password users were signed out after five idle minutes. A longer access-token lifetime was weighed and not
taken: "a 5-minute access token limits what a stolen one can do, and the 14-day refresh token in its HTTP-only cookie
exists to renew it". The frontend refreshes before signing a user out instead.

## Decision

We will sign password users in with two tokens. A 5-minute access token, the only token in the response body, comes back
to the frontend; the frontend keeps it in local storage when the user asks to be remembered, and in session storage
otherwise, and sends it as a `Bearer` header. A 14-day refresh token is kept only in an HttpOnly, Secure, SameSite=Lax
cookie, rotated on each use, with the old one blacklisted; signing out blacklists the current one. When the access
token has expired, the frontend renews it, one tab at a time, before treating the user as signed out. Users who sign
in with Google or GitHub get no tokens: the API falls back to allauth's session cookie for them, and the frontend
reads their state from allauth's session endpoint.

## Consequences

### Positive

- The frontend knows a password user's state from storage, without a request, while the access token is current.
- A stolen access token works for at most five minutes, and the refresh token sits where script on the page
  cannot read it.
- allauth's provider flows run as the library designs them, with no override of its callbacks.

### Negative

- The API and the frontend handle two patterns, and each sign-in path has its own way to read state and sign out.
- Script running on the page can read the access token, so the design leans on its short lifetime.
- A visitor whose access token has expired waits for a renewal request before the app knows their state
  ([ADR-028](adr-028-use-three-state-sign-in-status.md)).

**Amendment (2026-12-23):** Two people can sign in from different tabs of one browser, since a sign-in without "Remember
me" is kept for its tab alone and a new tab then shows nobody signed in. A tab with such a sign-in of its own acts only
as the person it shows. It uses its own access token before the one every tab shares, and never takes a renewed token
for someone else. The browser's one refresh cookie belongs to whoever signed in last, so an earlier person's tab works
until its access token needs renewing, at most five minutes, and then its sign-in ends: the page sends nothing more and
loads afresh, and if the later person chose to be remembered, the tab becomes theirs, as a new tab would be. The page
doesn't change to the later person in place, so everything on it belongs to the person it shows. A refresh cookie for
each tab, which would keep both signed in side by side, was not taken: it would change how the server issues, renews and
revokes sign-ins for the sake of two people using one browser at once. The server uses a provider's session only for a
request that sends no access token. One it refuses answers `401`, since the session can be someone else's.

**Amendment (2026-12-23):** The sign-in every tab shares, a remembered token or a provider's session, can become someone
else's while a page still shows the first person. Each API request now names the person its page shows, once the page
knows who that is, and the server refuses one that would act as anyone else, before reading or saving; the page then
loads afresh as whoever is signed in. The comparison was put on the server, not in the page, because a page can't tell
whose provider session the browser holds, and because the sign-in can change up to the moment a request leaves. What the
visitor was typing when that happens is lost, with no notice, where before it could be saved to the other person's
account. A request that names no one is answered as before, so other API clients need no change.

**Amendment (2026-12-23):** Signing out ends both kinds of sign-in at once: the browser's session, and its refresh token
and cookie. The frontend sent one of two requests, allauth's for a provider's session and the API's for a password
sign-in, so a browser holding both kept one, and the next load showed the visitor signed in again. One person can hold
both: a password sign-in without "Remember me" is kept for its tab alone, so a new tab asks them to sign in, and they
can use Google or GitHub there. `/api/logout/` now ends the session as well as revoking the refresh token, and the
frontend sends only that request. An access token already issued isn't revoked and works until it expires, at most five
minutes later, so a tab with someone else's password sign-in, or one that missed the sign-out, can go on working
meanwhile. Sending both requests from the frontend was not taken: one could fail and leave its sign-in behind.

**Amendment (2026-12-24):** A refresh token renews only under the password it was issued with. It carries the keyed
hash of the password that Django keeps in a session, and the server refuses a renewal once the account's no longer
matches, so a changed or removed password ends the account's password sign-ins, as it ends its other sessions. The hash
travels in the cookie, which page scripts can't read, and is left out of access tokens, which they can; without the
site's secret key it can't be used to guess a password. Revoking an account's stored tokens at each change was not
taken: every way of changing a password would have to do it, and one that didn't would go unnoticed. The server records
each token's ID and dates, to revoke it by, and not the token itself.

**Amendment (2026-12-24):** Signing out now ends access tokens already issued, where the amendment of 2026-12-23 let
them work until they expired. A tab on another site as the visitor signs out misses the message between tabs, and still
showed them signed in when it came back. Each password sign-in has a random ID, which its tokens carry, renewals keep
and a new password sign-in in the same browser joins. Signing out records the ID as ended, and the server refuses a
request or a renewal that carries it. The record is in Redis, at the cost of one lookup each time the server checks an
access token, which some routes do twice in a request; if Redis loses it, an access token works until it expires, as
before. A sign-in that another tab was renewing during the sign-out could then go on too, unless the server had already
refused to renew it as signed out, which revokes its refresh token in the database. Storing the time of the last
sign-out in the browser, for each tab to compare with its token, was not taken: it needs another storage key and leaves
a copied token working.

**Amendment (2026-12-28):** A demo account, which a visitor starts with one press and no form, is signed in with the same
two tokens. The server issues them itself, since a demo has no password to check. It is remembered without being asked:
the access token goes to local storage and the cookie lasts 14 days. A sign-in kept for its tab alone was not taken,
because a film opened in a new tab would then be signed out. Both tokens carry a mark, set from the account each time
one is issued, so page scripts can tell a demo from the access token alone. Starting a demo ends whatever other sign-in
the browser holds, a provider's session, a password sign-in or another demo, as signing out does, and the demo gets a
sign-in ID of its own instead of joining the last one. Leaving the other sign-in under the demo was not taken: a
provider's session could come back when the demo ends. It ends last, once the demo's account, films and tokens exist, so
a start that is refused or fails signs nobody out. If only that last step fails, it is logged and the demo goes on,
since its cookie has replaced the earlier one.

**Amendment (2026-12-29):** A page whose sign-in is gone now finds out before its next request. It compares the
browser's access token with the person it shows, and when the token is gone or someone else's it sends nothing and loads
afresh. This holds for every password sign-in. It matters most to a demo, whose tabs all share one token: once the demo
had ended, or its visitor had signed in to an account, the other tabs would have gone on showing it, with saves that
failed and searches answered as for someone signed out. The server's comparison of 2026-12-23 stays, since a page can't
tell whose provider session the browser holds, and since the sign-in can change up to the moment a request leaves. Telling
the other tabs with a sign-out's messages was not taken: those name the account, so a refusal in one tab would also end
another tab's own sign-in that still works, and a tab that missed the message would stay wrong.

A demo whose sign-in the server refuses opens Home, which says once that it has ended. Any other account goes to Sign
in, which would ask a demo's visitor for a password they never had. The mark in the access token tells the two apart, so
nothing new is stored. A visitor on a sign-in form or a legal page stays there, signed out and without the message, since
sending them away from what they came for could cost the site an account.

Signing out of a demo ends only the demo. A sign-out ends whatever sign-in the browser holds, so from a tab left over
from a demo it would end the account its visitor has signed in to since. That tab now makes the same check first, and
when the demo is no longer the browser's sign-in it loads afresh and signs nobody out. Every other account's sign-out
stays as it was, so that someone who signs out on a shared computer leaves nobody signed in.

**Amendment (2026-12-29):** Starting a demo keeps what is on screen, where a sign-in with a password empties the page
before it is read again. A demo starts from a page that shows nobody, so it stays drawn while it is read again as the
demo, and what isn't on screen is dropped. What it shows can carry someone's marks in one case: when another tab has
signed in since it opened, its later reads are answered as that account. Those marks go with the next read. A visitor
who starts one from a film's panel or pop-up keeps it open and goes on to rate the film. Emptying the page and
remembering what was open across the change was not taken, being more to build for the same result. The start reads the
demo's profile without renewing its sign-in, and until that read ends no other refused request can end the sign-in, so a
demo that can't be shown is a start that failed and not a demo that has ended. Its token is then cleared and its cookie
retired, unless someone else has signed in by then.

## References

- `.arc/reference/strategies/project/strategy-authentication.md`
- `.arc/reference/archive/2025-q4/incidental/09_oauth-headless-migration/` (tasks, notes and research)
- `.arc/reference/archive/2026-q4/technical/08_launch-readiness/prd-launch-readiness.md`: design decisions 23 and 24
- `backend/apps/authentication/auth_ninja.py` (`JWTSessionAuth`), `backend/apps/authentication/api.py`,
  `backend/config/settings.py` (`SIMPLE_JWT`)
- `frontend/src/hooks/auth/useAuth.ts`, `frontend/src/services/apiClient.ts`
- Commits `0f194222` (hybrid tokens), `b0affb37` (session fallback)
- Commit `9fd3b53b` (2025-10-14): the hybrid plan in the OAuth migration's task list, where the quoted reasons stand
- [ADR-028](adr-028-use-three-state-sign-in-status.md), [ADR-034](adr-034-use-django-allauth-in-headless-mode.md)
- PRs #3, #78, #122, #123 and #125
