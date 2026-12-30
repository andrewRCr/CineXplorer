# PRD: Demo Account

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
**Created:** 2026-12-26

---

## 1. Introduction/Overview

Most of what CineXplorer does sits behind an account: the Watchlist, the Library, History, ratings, reviews and the
signed-in Home. A visitor who wants to see it has to sign in with Google or GitHub, or choose a username, give an
email address, wait for a message and verify it (`AuthenticationService.register_user`, `obtain_token`). Either way
they then meet an empty app: "Films you add to your watchlist will show up here" (`SettledHome`). Someone looking at
the site for two minutes does none of this.

This work lets a visitor try the signed-in app in one press. "Try the demo" makes them an account of their own, already
filled with 36 films, and signs them in to it with nothing to fill in. The account and everything in it are deleted one
to two days later.

The design was settled in `draft-demo-account.md`, which holds the alternatives in full; every binding decision is
stated here.

**Terms.**

- **A demo:** an account this work makes. **To start one** is to press "Try the demo", and **a start** is the request
  that press sends.
- **The sample:** the films, marks, viewings and reviews a demo begins with (R9).
- **A card:** a film's stored details (`Movie`), which the personal pages draw.
- **A password sign-in:** an access token in the browser's storage and a refresh token in a cookie, as ADR-040 has it. A
  demo is signed in this way too. **A provider's session** is what Google or GitHub sign-in leaves instead.
- **To load afresh:** the page reloads, and shows whoever is signed in by then.
- **The nightly job:** `maintenance.sh`, which the server runs at 10:30 UTC.

## 2. Goals

1. A visitor goes from any place that offers the demo to the full signed-in app in one press, with no form.
2. What they find looks like a person's own account, and works as anyone's does.
3. Nobody's demo touches anyone else's account, sign-in or data, in the same browser or another.
4. A demo is gone from the site's database after the day its visitor was told, and the visitor is told what happened.
5. Demos can't fill the database or be started without limit, and can be turned off.
6. The privacy policy and terms are true of a demo from the day one can be started.

## 3. User Stories

- As a visitor with two minutes, I want to see the app full of films, so that I can tell what it is for.
- As a visitor on a phone, I want to rate a film and rearrange my list, so that I can feel how it works.
- As a visitor in a demo, I want to open a film in a new tab and still be in the demo.
- As a visitor in a demo, I want to know how long it lasts.
- As a visitor who likes the demo, I want to make an account without losing the demo while I do.
- As a visitor who comes back later, I want to know why the demo is gone, and to start another.
- As someone with an account, I want a demo started in my browser never to act as me.
- As the site's operator, I want to cap demos, turn them off, and tell them apart from people's accounts.

## 4. Requirements

Every requirement is **P0**.

### The account

**R1.** A demo is an ordinary `User` with a flag, `is_demo`. The flag is false by default, in the database too, so
that the version before this one can still create accounts after a rollback. A demo has a username of `demo-` and
random characters, no email address, no first or last name, and an unusable password. Blank addresses don't clash: the
unique address leaves them out (`users_user_email_unique_ignoring_case`). Only the flag marks a demo: anyone may
register a username that begins `demo-`, and nothing reads that prefix.

**R2.** The profile (`UserProfileSchema`) gains `demo_ends_at`, the time R15 gives, and null for any other account. That
is how the pages know a demo. A provider's session never carries it.

**R3.** A demo can't be recovered or taken over. A password reset (`ResetPasswordForm`) and a first Google or GitHub
sign-in (`authenticate_by_email`) both find an account by its address. A demo has none, and nothing on the site can
give it one: the API only reads a profile (`get_user_profile`), and allauth's own routes need a session of its own,
which a demo doesn't have. `/api/token/` refuses it, since its password is unusable.

### Starting one

**R4.** `POST /api/demo/` starts a demo. It is public, and takes the visitor's `time_zone`, checked as the saves check
theirs (`TimeZoneName`). In one request it makes the account, writes the sample and signs the visitor in. It answers as
a password sign-in does: `200` with `TokenResponseSchema`, where `email_verified` is false, and the refresh cookie. The
account and the sample are written in one transaction, so a failure leaves neither. It is logged as a sign-in is, with
the user's ID.

**R5.** It signs in as "Remember me" does. The access token goes to local storage, where every tab finds it, and the
cookie lasts 14 days. Both tokens of a demo carry a mark, `demo`, which page scripts can read in the access token. The
mark is set from the account's flag whenever a token is issued (`SignInToken.for_user`), so renewed tokens carry it,
and they carry the choice to be remembered too. Renewal works without a usable password: a refresh token is checked
against a hash of the stored password field (`get_session_auth_hash`), which doesn't change. One function issues the
tokens and sets the cookie, for a demo and for a password sign-in.

**R6.** Starting a demo signs out whoever else is signed in in the browser.

- As the start's last step, once the account, the sample and the tokens exist, the server ends the browser's earlier
  sign-in as Sign out does (`AuthenticationService.logout`): a provider's session, and an earlier password sign-in or
  demo. The cookie in the answer is the demo's.
- A start that is refused, or fails before that step, leaves the earlier sign-in as it was.
- If only that step fails, it is logged and the demo starts all the same, since its cookie replaces the earlier one.
- The demo has a sign-in ID of its own, where a password sign-in joins the browser's last one (`current_sign_in`).

**R7.** The limits, and what a refusal answers. Errors take the API's shape, `{"detail": ...}`.

| Why | Answer |
| --- | --- |
| This IP address has started 20 demos in the last 24 hours | 429 |
| 500 demos exist | 429 |
| Redis is unavailable, so starts can't be counted | 429 |
| A film of Next Up has no card (R10) | 503 |
| The time zone is missing or unknown | 422 |

- The first is a rolling window on the limiter sign-up uses (`TestAwareAnonThrottle`), counted apart from it (its own
  `scope`). Every start it allows counts, even one that then fails or finds 500 demos. While Redis is unavailable it
  refuses every start, so nothing is made and the earlier sign-in stays. Sign-up's limiter raises an error there
  instead, which the API answers with a 503.
- The second counts the demos in the database, ended ones included until the nightly job deletes them. The number is a
  setting read from the environment, `DEMO_LIMIT`, 500 when unset, and 0 turns new demos off.

**R8.** The server answers a start in under one second. It is measured on a running stack once the server's part works,
before the button that waits for it is built. A slower start is a question for the design, since the button's words
assume a short wait.

### What it holds

**R9.** The sample is the 36 films of the [Appendix](#appendix-the-sample): 12 on the Watchlist, four of them in Next
Up, and 24 watched, six of them Favorites. Both ordered lists stay under their ten (`LIST_CAPACITY`), so that a visitor
can add to them.

- **Dates count back from today in the visitor's time zone.** A viewing's day is `watched_on` and `made_on` on its
  `UserMovieEntry`.
- **Times are noon in that zone.** Films that share a day are a minute apart, the first listed latest, so that lists by
  date added keep the Appendix's order: Next Up before the rest of the Watchlist.
- **Join times.** `watchlist_added_at` is the day a film was added; `watched_added_at` the day of its viewing, or the
  day it was marked watched; and `liked_added_at` the same as `watched_added_at`. These order the lists (`get_library`).
- **Ratings.** The film's current rating and its viewing's are the same.
- **History** gets 21 rows of `UserMovieChange`: one for each of the 12 films joining the Watchlist, and one for each
  of the nine marked watched. Each has the time and day of the join it records, so History groups those of one day and
  kind (`TIMELINE`). No others are written, so History lists no likes or ratings apart from the viewings'.
- The sample writes these rows directly, since the save services would date everything now. A record's and an entry's
  own `created_at` stay at the moment of the start. Neither orders the sample: an entry's only breaks ties within a
  day, and no two viewings share one; a record's orders only a list by date added with no Watchlist, watched or liked
  filter, which no page asks for.

**R10.** A start asks TMDB for nothing. It needs the cards of the four Next Up films, so that Home has a Watchlist and
there is something to rearrange, and is refused without them (R7). Any other film with no card is left out, and the
rest keep their order.

**R11.** A command, `store_demo_films`, stores the cards before the first visitor.

- It fetches the card of each sample film that has none, or has one never filled (`refreshed_at` is null). It then finds
  where the subject is in the stills of the four Next Up films that have no record of it (`StillAimService`), since any
  of them can lead Home.
- A TMDB failure is reported by film, and the command goes on and exits with success, so that it doesn't stop a deploy.
- Each deploy runs it after `sync_blacklist` (`deploy.sh`). So do the README's setup steps and the development
  database's reset steps, and the deployment guide's restore steps, wherever they run or list `sync_blacklist`. The
  guide's steps for a version without the deploy script leave it out, since no such version has demos.

**R12.** Development and CI start demos without TMDB: `seed_dev_data` stores each sample film that has no card, with its
title and release date alone, as it does its fixture films. The command fills those in when it runs (R11).

### Ending one

**R13.** "Sign out" ends a demo for its visitor, since nothing can sign in to it again. The nightly job deletes it.

- **Signing a demo out never ends anyone else's sign-in.** It goes through one step, wherever it is asked for: the
  account menu (R27), the form's link (R28), and the clean-up after a start that failed (R24). The step first checks
  that the demo is still the browser's sign-in: by R20's check on a page that shows the demo, and by the stored token
  after a failed start. When it isn't, nobody is signed out. A page that shows the demo then loads afresh, and a
  failed start gives its message.
- **Other accounts' "Sign out"** still ends whatever sign-in the browser holds, as today (`logout`).

**R14.** Deletion is what ends a demo. Nothing else checks its time: after a night the job missed, or a restored
backup, a demo goes on until the first run after its time is up. The deployment guide's restore steps have the
operator delete again, before the site reopens, any account whose deletion the backup undid. They leave demos out of
that, and no record of a demo's deletion is needed: every demo the job deleted was due, so the maintenance run that
ends a restore deletes it again. One that a rollback deleted early (R18) comes back until its own day.

**R15.** A demo is due to end at the first 10:30 UTC at least 24 hours after it started, so it lasts one to two days,
and its last day is known from the start. One function works that out from the account's `date_joined` and the job's
hour, for the profile (R2) and the deletion (R16) alike.

**R16.** A command, `delete_demos`, deletes the demos whose time has passed, so a job that runs late or twice never
takes one before the time its visitor was told.

- It deletes each one on its own. It locks the user in full, so that no new record can name it, then its film records,
  as film deletion does (`delete_records`), before anything else, so a save under way fails or finishes first. The
  lock on the user that adding a film to a list takes (`lock_join_records`) is too light: it lets a first save for
  another film through.
- Deleting the user deletes its films, entries and changes. Its refresh token records stay, without the user, until they
  expire (`OutstandingToken.user`), and hold only an ID and dates.
- One that can't be deleted doesn't stop the others, and is tried again the next night. The command says how many it
  couldn't delete and the types of the errors, and exits with failure once it has tried them all. It names no user, in
  its output or its logs: the nightly job sends the last lines of a failed step to Healthchecks.io (`maintenance.sh`),
  which the privacy policy doesn't name. The admin's list shows which are left (R30).
- `--all` deletes every demo, whatever its time.

**R17.** The nightly job runs `delete_demos` after it clears sessions and before every other step,
`refresh_movie_cards` included, since a failed step skips those after it. If it fails, the job sends its alert, and
that night's `refresh_movie_cards` is skipped: the refresh, its report of stale cards, and its deletion of old still
records. The alert comes every night until the deletion succeeds, and the next run that gets past it starts with the
oldest cards. A deletion that keeps failing is put right, and the job run again, within two months, the guide's limit
for old still records that can't be deleted.

**R18.** The deployment guide's rollback steps cover a target version without demos, which has no such command. Where
the migration that adds the flag has run, which the guide has the operator check: stop the backend, so that no start
is under way; delete every demo with `--all`, in a one-off container of a version that has the command; and only then
switch, or reverse the migration. Where it hasn't run, as after a deploy that failed before it, there are no demos and
the deletion is skipped. A version that has a nightly job brings its own. The oldest one the guide supports has none,
so the installed job stays and fails at `delete_demos`, as it fails today at `refresh_movie_cards`. The guide says so.

### When a sign-in is gone

**R19.** A demo whose sign-in the server refuses opens Home, which says "Your demo has ended. You can start a new one."

- The app ends a refused password sign-in in three places: around a request (`refreshRequestToken`), when a page reads
  its session (`readSession`), and at the idle check (`useAuth`). All three go through one function. When the refused
  token has the demo's mark, and the page isn't still starting that demo (R24), it holds the page's requests
  (`retirePage`), clears the token as today (`clearEndedSignIn`), and loads Home with `demo_ended=true` in the
  address. For any other token, each place does what it does today.
- Home shows the message once, to someone signed out, in the hero's line (R21), and removes the marker from the address
  either way.
- On Sign in, its email links included, on Create account and Forgot password, and on the legal pages, the visitor stays
  where they are and the page shows them signed out, without the message. What they came for matters more, and a
  verification link can outlive the demo (`EMAIL_VERIFICATION_EXPIRY_DAYS`).
- This covers a deleted demo, and a visitor who returns after the cookie has expired. The browser's tabs share the
  demo's token, so only the first one refused shows the message; the others load afresh signed out (R20). A sign-out
  shows no message, in any tab: it clears the token, and the visitor ended the demo themselves.

**R20.** A page whose sign-in is gone loads afresh when it next asks for anything. Before each request through
`apiClient`, before the idle check renews, and before a demo is signed out (R13), the page makes the check that one
restored by Back makes (`isSignInShown`). When the person it shows is no longer signed in there, the request isn't
sent and the page loads afresh, with no message. Whoever has signed in since stays signed in.

- It holds for every password sign-in. Today a tab whose shared token another tab has cleared goes on showing the person
  while its saves fail and its searches are answered as for someone signed out (`get_current_user_optional`).
- A provider's session leaves no token to miss, so its pages pass the check. When a demo starts in another tab, they
  find the demo's token in its place, and load afresh as the demo.
- A sign-in kept for its own tab (without "Remember me") still finds its token there, ahead of the shared one
  (`getAuthTokens`), so it passes the check. When a demo has replaced it, the server refuses its next signed-in
  request, as today, and the page goes by way of Sign in, which sends it on as the demo. A request that needs no
  sign-in, such as registering (`register`), is answered first and harms nothing.
- A film asked for only because the pointer rests on its poster is left out, since such a request must stay silent.
  When the check fails it isn't sent, and the page stays as it is. Pressing the film opens it, and that page's next
  request makes the check, whether or not the film's details were already in the browser.
- It also covers a Sign in page already open in another tab when a demo starts. Signing in there replaces the demo, and
  the demo's tabs load afresh.

### What a visitor sees

**R21.** Home's hero (`HomeHero`) leads with "Try the demo" as its solid button. "Create account" follows as an outline
button, and "Sign in" stays a link. A line under them reads "The demo needs no sign-up." The ended message (R19) and a
refusal (R24) take that line's place, so nothing moves.

**R22.** A film page's note for a signed-out visitor (`FilmPanel`) ends "Sign in or try the demo." in place of its one
link, in the panel and in the pop-up.

**R23.** The Sign in page (`Login`) has "Just looking? Try the demo" under "Create account". A signed-out visitor who
opens the Watchlist, the Library or History is sent to this page (`ProtectedRoute`). The button waits while a sign-out
is being sent again, as the page's other ways to sign in do (`isSigningOut`), since that answer clears the cookie of a
newer sign-in; and they wait while a start runs. The button also waits while a password sign-in is under way, which a
start would replace.

**R24.** While a start runs, the button that was pressed keeps its focus and ignores another press, and the page says
"Making your demo…". On Home the hero's line says it (R21), so nothing moves, and the button keeps its words. On Sign in
the button itself reads it, as it does within R22's sentence, there in lower case. A screen reader hears it.

- **A limit (429)** says "The demo is busy. Try again later."
- **Anything else** says "The demo couldn't start. Try again later." That includes a demo that was made but whose
  profile the page then can't read, a refusal included. As after a password sign-in that ends this way (`useAuth`),
  its token and cookie are cleared, so nobody is left signed in, and it isn't treated as an ended demo. If someone
  else has signed in meanwhile, their sign-in is left alone (R13). If the request that clears the cookie fails too,
  the cookie stays until it expires or the next sign-in replaces it, and signs no one in.
- **Where:** in the hero's line on Home, in the alert above the form on Sign in (`showGeneralError`), and as an error
  notice on a film page. A screen reader hears each. It is the only message: the start, and the profile read that
  follows it, opt out of `apiClient`'s general notice for a server error (`shouldReportServerError`).

**R25.** After a start the visitor stays on the page they started from, or goes on to the one they asked for before
Sign in (`returnPathFrom`). One who has moved on by then, to a legal page or any other, stays where they are. Sign in
is the exception: it sends them on, as it does anyone signed in.

- **What is on screen stays while it is read again as the demo.** Any other sign-in empties the page first
  (`resetUserQueries`). A start needn't, since nobody was signed in and nothing shown is anyone's. What isn't on
  screen is dropped, as today. Home is the exception: the signed-in page takes the signed-out one's place, and waits
  for the demo's lists (§ 6). So a film page's panel or pop-up stays open, and a start that fails leaves the pressed
  button where it was. If the second read fails, the page shows what it shows for any refresh that fails.
- **Focus.** After a start the pressed button is gone. On Home, focus goes to the greeting once it shows, unless the
  visitor has moved it meanwhile. On a film page it goes to Watched, in the panel or the pop-up. After Sign in it is
  where any change of page leaves it, as after a password sign-in.

**R26.** Home greets a demo with "Welcome to the demo" and, under it, "Rate, log and rearrange anything you like. It's
all yours until Monday." The day is the one R2's time falls on in the browser's time zone. On that day, or past it when
the job missed a night, the line ends "until later today." Both show on arrival only, as today's greeting does
(`greetedAt`), so there is nothing to dismiss.

**R27.** The account control says "Demo" in place of the username, with "D" as its initial, and its accessible name is
"Demo account" at every width. Its menu opens with "Your demo lasts until Monday. Signing out ends it now.", with the
day named as in R26, then "Create account" and "Sign out". The line is the menu's description, so a screen reader says
it as the menu opens. Other accounts' menus don't change.

**R28.** Making an account leaves the demo running, and signing in ends it.

- **"Create account"** opens the form (`Register`), which doesn't turn away someone signed in.
- **When the account is made,** Home opens, still in the demo, with the form's own message as a notice in the place
  for important ones (`priorityToaster`): "Account created! Check your email to verify your account before signing
  in." Sign in would send a signed-in visitor on (`Login`), its message unread. A visitor who has left the form by
  then stays where they are and gets the notice there, as today (`Register`).
- **The form's "Sign in" link** signs the demo out (R13). That opens Sign in, where the visitor can use a password,
  Google or GitHub.
- **A verification link opened during the demo** verifies the address, as it does for anyone signed in, and signs nobody
  in. Its notice, in the same place, reads "Email verified. Sign out of the demo to sign in."

### The policy, admin, documents and tests

**R29.** The privacy policy and terms describe the demo in the same change, with the effective date of the merge.

- **The privacy policy** says, each under the heading that covers it: what a demo stores, and that it needs no name,
  address or password; when it is deleted, and that a failed night delays that and a restored backup can bring a demo
  back until the first run after its time is up; that backups keep a copy for 30 days and lose it within about a day
  after; that starts are counted by IP address; that error reports carry a demo's user ID (`getCurrentUserId`); that
  account events are logged for a demo; that the refresh cookie, the stored sign-in token and the ID kept after a
  sign-out serve a demo too; that a demo is remembered without being asked, so its cookie and token last as they do
  after "Remember me"; and, among a person's choices, that a demo has no address to write from and no password to
  reset, that signing out ends it, and that it is deleted without a request.
- **The terms** say that a demo is a temporary account, that it and what is in it are deleted without a request, and
  that the terms for accounts, the age rule included, apply to it, and that what they say of a password and of asking
  for deletion doesn't apply to it.
- Signed-out Home's own disclosure (`HomeBand`) is about accounts and provider sign-ins, and stays true as it is.
- No agreement notice (`SignUpNotice`) goes beside "Try the demo": the terms cover any use of the site, the footer
  (`Footer`) links both documents on every page, and a demo asks for no personal details.

**R30.** The admin's user list shows the flag and when each account was made, and filters by the flag. The list's own
total includes demos, and the filter gives the count without them.

**R31.** The documents that describe what this work changes are brought up to date: the authentication strategy, the
technical overview, the quick reference's commands and browser specs, the testing strategy's list of specs, the README's
setup, and the deployment guide's deploy, nightly, rollback and restore steps. ADR-080 is written, ADR-040 amended, and
ADR-052's and ADR-067's status lines name what ADR-080 replaces.

**R32.** Tests.

- **Backend:** the real test database, with TMDB replaced at its client and time controlled. They cover each refusal
  of R7, a start over a password sign-in, over a provider's session and over another demo, a renewal that keeps the
  mark, each date of the sample in a zone ahead of UTC and one behind it, the deletion's time to the second, a first
  save made during a deletion, and what the real command prints and logs when a demo can't be deleted.
- **The nightly job's test** (`test_nightly.py`) covers the new step's place, and what its failure skips.
- **Frontend:** component tests with the network mocked, for R13 and R19 to R28.
- **Tests that change.** `two-sign-ins.spec.ts` and `useAuth.two-people.test.tsx` wait for a save that R20 now stops,
  so they expect the page to load afresh without one. Two cases still reach the server and its 412, and stay tested:
  one provider's session replacing another, and a save before the page's first read of its person has ended.
  `test_deploy.py` gains R11's command, and `test_installed_operations.py` expects the oldest version's job to fail at
  `delete_demos` (R18).
- **A browser spec,** `demo.spec.ts`, follows a visitor through a demo on a phone and in a wide window, with a second
  tab, and scans the pages it reaches with axe. It runs in CI in Chromium, and once each in WebKit and Firefox before
  merge. It skips staging, where it would leave demos behind and use up the runner's 20 starts. A stack that stays up
  counts its starts too, so there the spec may need the limiter's count cleared.

## 5. Non-Goals

- **Carrying a demo's films into a real account.** Someone who signs up starts empty, as today.
- **Deleting accounts whose address was never verified.** It changes what the privacy policy tells people who already
  have one, who would need notice, so it is a change of its own.
- **Deleting stored films that no account uses any more.** Demos leave some, as other accounts do. The nightly refresh
  has room for them, and deleting one as someone saves it would delete their save.
- **A tour, tips or a checklist** for new visitors.
- **Deleting one's own account,** and new ways to sign in.
- **"Try the demo" in the top bar,** which keeps "Sign in" alone.
- **Hiding "Try the demo" while demos are off or full.** The visitor reads that it is busy.
- **The README's pictures.**

## 6. Technical Considerations

**What waits, and for what.** Two changes come first to the files the browser's part edits. The responsive finish
changes `HomeHero`, `SignedInHome`, `Login`, `Register`, `AccountControl`, `FilmPanel`, `useAuth`, `session.ts`,
`apiClient.ts` and the legal pages. Page loading and the footer then changes `HomeHero`, `Home`, `SignedInHome`,
`Login`, `ProtectedRoute` and `apiClient.ts`. The browser's part builds on `technical/loading-and-footer`, which
has both, and this work's pull request waits until that branch is in `main`. The server's part waits for nothing.

| Requirements | Wait for |
| --- | --- |
| R1 to R12, R14 to R18, R30 | Nothing |
| R13, R19, R20 | Both changes. Page loading adds the early film request that R20 leaves out |
| R21 to R28 | Both changes. The responsive finish brings the shared press area for small controls (`pressArea`), the text size of the sign-in forms, the one-line shape of notices, and the alert in the card above each sign-in form. Page loading settles when Home's hero shows, and what a page shows while it waits |
| R29 | The responsive finish, whose layout of both documents the new text goes into |

**Order of the build.** The server's part first, with R8's measurement. Then R13, R19 and R20, which every page
depends on. Then the pages, the policy and the documents. All of it ships in one change (D21).

**With page loading.** Home's headline, text and buttons show as soon as the visitor is known to be signed out. R21's
button and line come with Home's own code, so they show then too, and wait for no film. After a start, Home holds an
empty page until the demo's lists are in, which is why R25's focus waits.

**Handing the check in.** `session.ts` imports `apiClient.ts`, so R20's check has to be handed in, as `setShownUser` is.
R19's function holds the page's requests before it clears the token. Otherwise another request can make R20's check in
between and reload the page in place, losing Home's message.

**What else edits the same files.** Each is checked for before the part it touches is built, with
`node scripts/worktree.mjs overlap`:

- **The restore steps** (#394) rewrite the deployment guide's restore. It then lists the commands that follow a
  migration in two blocks, a restore and the recovery from a failed one, and in the text on rehearsing and on
  reconnecting. R11's command joins each, and R14's line goes with the check of account deletions.
- **The notice of a password reset** (#399) changes the privacy policy's part on email.
- **A fix for pages that ask a failing server again and again** edits `apiClient.ts`, where R20 puts its check.
- **A cleanup of old images and deploy logs** adds a step to the nightly job. R17's step goes before it.

**Accepted limits.**

- **A demo can end mid-use.** The job runs late in the morning in Europe, and in the evening in East Asia and Australia.
  Home and the menu name the day, and Home says what happened.
- **Neither limit is exact when starts overlap.** Two at once from one address can count as one, and several can pass
  the 500 by a few.
- **A start whose answer is lost** leaves a demo nobody can reach, until the nightly job.
- **A page that loads while a provider's session can't be checked** shows nobody (`checkOAuthSession`), and a start
  there ends that session.
- **"Try again" after a sign-out that couldn't be confirmed** ends whatever sign-in the browser holds by then, after a
  demo as after any account.
- **What a visitor was typing** when their page loads afresh is lost, as ADR-040 already accepts.
- **A sign-in sent within the same moment as a sign-out or a renewal** can lose its cookie, as today. The visitor
  signs in again.
- **A backup can hold a demo after it is deleted,** since the nightly backup runs half an hour before the job. The
  policy says how long backups last.
- **The job's hour is written twice,** in the server's timer (`bootstrap.sh`) and beside R15's function. If only the
  timer moved, a demo would go up to a day later than its visitor was told, never earlier. A comment at each names the
  other.
- **A deploy that fails after it installs its scripts** leaves the new nightly job calling a command the old version
  lacks. That night's job then raises its alert.

**Rollout.** The migration adds one column with a database default, and runs while the old containers still serve
(`deploy.sh`). The first deploy fetches up to 36 cards and finds four aims, which adds seconds to it; later ones find
nothing to do. No existing person's data is used in a new way, so nobody needs notice before the merge.

**Size.** About 3,500 changed lines, tests and documents included.

## 7. Design Considerations

- **Tokens and recipes.** The buttons use the solid, outline and link styles already there, and the menu's items its
  own. No color token is new.
- **Large text and small windows.** The hero's third action, its line, the Sign in page's line and the menu hold at
  every text size and width the site supports. The menu's line wraps inside the menu, which stays inside the window.
- **The hero's line** keeps its room for the longest of its messages at each width, so a message doesn't move what
  follows.
- **The sample** is meant to look like a person's account: ratings run from two stars to five, and Home's five viewings
  from two and a half to five.
- **The design study** for this work is outside this repository; where it differs, this PRD holds.

## 8. Design Decisions

This work delivers one new ADR, **ADR-080**. It supersedes **ADR-052** in part (the agreement notice wherever a visitor
can create an account, for a demo's button alone) and **ADR-067** in part (Sign out as the account menu's only action).
It also delivers dated amendments to **ADR-040**.

- **D1: an account of the visitor's own, filled and later deleted** (R1, R4), over one shared account, where visitors
  would see and overwrite each other's marks, and over a read-only tour or a demo kept in the browser, either of which
  would be a second version of the app's pages to build and keep in step. _ADR:_ ADR-080 (new).
- **D2: a flag, not a kind of username** (R1, R2), since anyone can register a name. The profile carries the end time,
  so one field says both that an account is a demo and when it ends. _ADR:_ ADR-080 (new).
- **D3: no address and an unusable password** (R1, R3), over a made-up address, which a reset or a provider's sign-in
  could match. _ADR:_ ADR-080 (new).
- **D4: the start issues the two tokens itself** (R4, R5), over a generated password sent to `/api/token/`, which
  refuses an account with no verified address, and over a Django session, which the pages would need a second way to
  recognize as a demo's. Renewal, tabs and sign-out then follow the rules already there. _ADR:_ ADR-080 (new).
- **D5: signed in as "Remember me" does** (R5), over a sign-in kept for its tab, which would leave a film opened in a
  new tab signed out. _ADR:_ ADR-040 (amendment).
- **D6: a start ends the browser's other sign-in, last** (R6), over leaving it under the demo, where a provider's
  session could come back when the demo ends. Ending it first would sign someone out for a start that then failed.
  Only a page that shows nobody offers a demo, so this meets people whose sign-in was kept for another tab, or who
  signed in after the page was opened. _ADR:_ ADR-040 (amendment).
- **D7: 20 starts a day for each address, and 500 demos** (R7), numbers to change once there is traffic to judge by.
  Twenty lets several people behind one address in, and keeps one address far from filling the 500. The total is a
  setting because it is also the switch. _ADR:_ ADR-080 (new). Which status each refusal answers is `none`, tactical.
- **D8: under a second** (R8), over leaving the wait unmeasured. _ADR:_ `none`: a target to check, which meets none of
  the ADR criteria.
- **D9: these 36 films** (R9, Appendix). _ADR:_ `none`: sample content, which meets none of the ADR criteria.
- **D10: dates from the visitor's own today, written directly** (R9), over the save services, which would date
  everything now, and over fixed dates, which would age. Noon keeps each time on its own day in every zone. _ADR:_
  ADR-080 (new); the minute between films is `none`, tactical.
- **D11: History gets additions and watched marks only** (R9), over rows for likes and ratings as well, which would
  fill one day with groups that say little. _ADR:_ `none`: sample content, which meets none of the ADR criteria.
- **D12: cards stored by each deploy** (R10 to R12), over fetching them at a start, which would make every visitor wait
  for TMDB and fail with it. _ADR:_ ADR-080 (new).
- **D13: the nightly job deletes them, once a day old** (R13 to R17), over an hourly job, a second one to watch for a
  difference of hours, and over deleting at sign-out, which makes a sign-out delete data and still needs the job for
  demos nobody signs out of. The end time is known from the start, so the pages can name the day. _ADR:_ ADR-080
  (new).
- **D14: a demo that can't be deleted fails the job** (R16, R17), over only logging it, where a promise the policy
  makes could go unkept unnoticed. The price is the movie-card step on each night it fails. _ADR:_ ADR-080 (new).
- **D15: a rollback deletes every demo first** (R18), since the older version would keep them for good. _ADR:_ ADR-080
  (new).
- **D16: Home says that a demo has ended** (R19), over saying nothing, where its visitor would usually land on Sign in
  with "Session expired" for an account they can't sign in to. The mark is in the token the browser already keeps, so
  nothing new is stored. The visitor stays on every page of the sign-in forms, since sending someone away from the form
  they came to fill in would cost the site an account. _ADR:_ ADR-040 (amendment).
- **D17: each tab finds out at its next request** (R20), over the tab that finds out telling the others with a
  sign-out's messages (`useSharedSignOut`). Those name the account, so one tab's refusal would also end another tab's
  own sign-in that still works, and a tab that missed the message would stay wrong. _ADR:_ ADR-040 (amendment).
- **D18: "Try the demo" in three places, first and solid on Home** (R21 to R25), where a signed-out visitor meets what
  they can't do yet, over the top bar as well, which has no room for it. No agreement notice goes beside it (R29).
  _ADR:_ ADR-080 (new), superseding ADR-052 in part. Its wording and where focus goes are `none`, tactical.
- **D19: Home and the menu say how long it lasts** (R26, R27), over a banner on every page, which a visitor would have
  to look past or dismiss. _ADR:_ ADR-080 (new), superseding ADR-067 in part; Home's wording is `none`, tactical.
- **D20: making an account keeps the demo, and signing in ends it** (R28), over signing the demo out as the form
  opens, where someone who only looks at it loses the demo, and over letting a sign-in take over a running demo, whose
  other tabs and cookie would each need rules of their own. _ADR:_ ADR-080 (new).
- **D21: one change** (§ 6), over shipping the server's part first: a public route that makes accounts has to be in the
  policy from the day it answers, and the policy would describe a demo nobody could find. _ADR:_ `none`: how the work is
  delivered, which meets none of the ADR criteria.
- **D22: the policy's and terms' text** (R29). _ADR:_ covered by ADR-052.
- **D23: the flag in the admin's list** (R30). _ADR:_ `none`: standard admin configuration, obvious from code.
- **D24: one browser spec, on the local target** (R32), over running it on staging too, where each run would leave
  demos behind. _ADR:_ covered by ADR-039 for the two targets and Chromium in CI; otherwise `none`, tactical.
- **D25: a demo's sign-out ends only the demo** (R13), over today's, which ends whatever sign-in the browser holds.
  From a demo's leftover tab, that would be the account its visitor has just signed in to. Other accounts keep
  today's, so that someone who signs out on a shared computer leaves nobody signed in. _ADR:_ ADR-040 (amendment).
- **D26: after a start, what is on screen stays** (R25), over emptying the page as any other sign-in does. On a film
  page that would take away the panel or pop-up the visitor started from, and remembering it across the change is more
  to build for the same result. _ADR:_ ADR-040 (amendment).

## 9. Success Criteria

### Implemented

1. **One press.** `demo.spec.ts` passes: at 390px and 1280px wide, a signed-out visitor presses "Try the demo" on Home
   and, with no form between, sees "Welcome to the demo" over a Watchlist led by a Next Up film; rates a film, and
   moves another in Next Up; opens a film in a second tab and is signed in there; and after a reload finds both
   changes kept. (R4, R5, R21, R25, R26)
2. **From the other two places.** A start on a film page stays on it, with Watched in focus and the marks ready to
   use, in the panel and in the pop-up, which stays open. A start on Sign in, reached from the Library's link, opens
   the Library. (R22, R23, R25)
3. **The sample.** In a zone ahead of UTC and in one behind it, a new demo's Watchlist, Next Up, Favorites, Library,
   recent viewings and History match the Appendix, film by film, in its order and with its days. With the card of a film
   outside Next Up missing, the rest match and that film is absent. (R9, R10)
4. **Its own sign-in.** After five minutes and a renewal, a demo is still known as one and still remembered. Started
   over a password sign-in, a provider's session or another demo, that sign-in no longer works, and its tab shows the
   new demo once it next makes a signed-in request. A start that is refused leaves the earlier sign-in working. (R5,
   R6, R20)
5. **The limits.** The 21st start from an address within 24 hours, and a start with `DEMO_LIMIT` demos in the database
   or with it set to 0, answer 429, and each of the three places says "The demo is busy. Try again later." once, with
   no second notice. A start without a Next Up card answers 503 and leaves no account behind. A start while Redis is
   down answers 429 too, in the API's shape, and ends no one's sign-in. When the new demo's profile can't be read, the
   page says that the demo couldn't start, once, and nobody is left signed in, unless someone signed in from another
   tab meanwhile. (R4, R7, R24)
6. **Deleted on time.** With the clock one second before a demo's end, `delete_demos` leaves it; at its end, the user,
   its films, entries and changes are gone, and other accounts' are untouched. Until the command runs, a demo past its
   end still works. A demo that can't be deleted doesn't stop the rest, and the command fails, with that user's ID in
   neither its output nor its logs. `--all` leaves no demo. (R14, R15, R16)
7. **The nightly job.** `test_nightly.py` shows the deletion between the session cleanup and the card refresh, and its
   failure sending the alert. (R17)
8. **When it has ended.** With its demo deleted, a tab left on the Library opens Home with "Your demo has ended. You
   can start a new one.", and a reload no longer shows it. So does a film page opened after the deletion, in a browser
   with no other tab open. With two tabs on one deleted demo, the first refused shows the message, and the other then
   loads afresh signed out, without it. On Sign in with a verification link, on Create account and on the privacy
   policy, the visitor stays and can go on. After Sign out, no tab shows the message. (R13, R19)
9. **No tab left behind.** With two tabs on one remembered account, and with two on one demo, once the first tab's
   sign-in is cleared, the second sends nothing more as that person and loads afresh at its next request. Resting the
   pointer on a poster there neither sends a request nor reloads the page; pressing one the browser holds no details
   of does reload it. (R20)
10. **The words for the day.** On each day of a demo that starts just before 10:30 UTC, and one that starts just
    after, in three time zones, Home and the menu name the day R15 gives, and "later today" on that day and after it.
    (R15, R26, R27)
11. **Making an account.** From the menu, a visitor makes an account and is on Home, still in the demo, with the
    form's message. The verification link's notice says to sign out of the demo. The form's "Sign in" link ends the
    demo and opens Sign in. When someone has signed in from another tab since, that link and the menu's "Sign out"
    each load the page afresh and leave them signed in. (R13, R20, R27, R28)
12. **By keyboard and screen reader.** Each start and refusal can be made and heard without a mouse. A refusal leaves
    focus on the button, a start on Home or a film page moves it as R25 says, and the menu's line is read as it opens.
    The scans pass with no new baseline entry. At 12px and 24px text, at 320px wide, the hero, the note, the Sign in
    page and the menu keep their words inside the window. (R21 to R27)
13. **TMDB down.** With TMDB failing, `store_demo_films` names the films it missed and exits with success, and a demo
    starts on a seeded development database. (R11, R12)
14. **The texts.** The privacy policy and terms carry each statement of R29, and each is checked against the code or
    setting behind it. (R29)
15. **Operating it.** The admin's list filters demos out. The admin's list shows when each was made. The rollback
    steps are run on a local stack: with demos in it, the flag's migration reverses, no demo is left, and the version
    before this one signs in and saves. The guide skips the deletion where the migration never ran. (R18, R30)
16. **Documents.** R31's are up to date, and ADR-080 is accepted. (R31)
17. **Closed to anyone else.** `/api/token/` refuses a demo's username with any password. A password reset, and a first
    Google or GitHub sign-in, never reach one. An account named `demo-` something, made with the form, is no demo to the
    pages, the deletion or the admin's filter. (R1, R2, R3)
18. **The tests of R32** exist and pass, the browser spec once each in WebKit and Firefox too. (R32)

### Proven live

19. **On staging after the merge,** from a phone: a demo starts in one press, its films show their posters, and the
    film that leads Home shows its still, placed by its stored record, or at the usual place when that record found no
    subject. Five starts, taken from the request log, have a median under one second. (R4, R8, R11)
20. **On staging, the night a demo ends:** the job reports success, the admin's list no longer has the demo, and the
    phone's next visit to Home says that it has ended. (R16, R17, R19)

## 10. Open Questions

None.

## Amendments

- **2026-12-29: two facts, no change of design.** The browser's part builds on the branch of page loading and the footer
  before that is in `main`, so that it needn't wait for that branch's review (§ 6). And sign-up answers 503 while Redis
  is unavailable, since a fix in `main`, where it answered a plain 500 (R7). A start still answers 429 then.
- **2026-12-30: one line in R23, no change of design.** On Sign in, the demo's button waits while a password sign-in is
  under way. Without that, a second press would replace the sign-in its visitor had just asked for. It needs no ADR,
  being tactical.
- **2026-12-30: where Home says that a demo is being made (R24).** The longer words in the button pushed "Sign in" to a
  row of its own on most phones, and the page moved while the demo was made. The hero's line has room for them, so it
  says them there. It needs no ADR of its own: ADR-080 describes the three places.

## Appendix: The Sample

Days count back from the visitor's today. Ratings are stars out of five; the app stores them doubled.

**Next Up, in order:** Blade Runner 2049 (335984), Past Lives (666277), Seven Samurai (346), In the Mood for Love (843).

**Rest of the Watchlist, newest first:** Dune: Part Two (693134), Aftersun (965150), Heat (949), The Third Man (1092),
Paris, Texas (655), Barry Lyndon (3175), Fargo (275), Roma (426426).

**Added to the Watchlist:** Dune: Part Two 3 days ago; Past Lives and Aftersun 8; Heat 15; In the Mood for Love and The
Third Man 33; the other six 71.

**Favorites, in order, all liked:** Spirited Away (129), Mad Max: Fury Road (76341), Parasite (496243), Arrival
(329865), Before Sunrise (76), Eternal Sunshine of the Spotless Mind (38). No other film is liked.

**Viewings**

| Film                                       | Days ago | Stars | Notes           |
| ------------------------------------------ | -------- | ----- | --------------- |
| Paddington 2 (346648)                      | 2        | 5     | Review          |
| Twisters (718821)                          | 5        | 3     |                 |
| Arrival (329865)                           | 9        | 4.5   | Rewatch, review |
| Knives Out (546554)                        | 12       | 3.5   |                 |
| Uncharted (335787)                         | 16       | 2.5   |                 |
| No Country for Old Men (6977)              | 20       | 4.5   | Review          |
| The Grand Budapest Hotel (120467)          | 24       | 3.5   |                 |
| Now You See Me (75656)                     | 30       | 3     |                 |
| Rear Window (567)                          | 34       | 4.5   |                 |
| Oppenheimer (872585)                       | 41       | 3.5   |                 |
| Mad Max: Fury Road (76341)                 | 45       | 5     |                 |
| Casablanca (289)                           | 51       | 3.5   |                 |
| Jurassic World Dominion (507086)           | 57       | 2     |                 |
| Spider-Man: Into the Spider-Verse (324857) | 63       | 4     |                 |
| The Princess Bride (2493)                  | 69       | 3.5   |                 |

**Marked watched 71 days ago, with no viewing, in this order:** Spirited Away 5, Parasite 5, Before Sunrise 4.5,
Eternal Sunshine of the Spotless Mind 4.5, Alien (348) 4, Jurassic Park (329) 3.5, Interstellar (157336) 3, and The
Social Network (37799) and Amélie (194) with no rating.

**Reviews**

- **Paddington 2:** "The prison kitchen is the best set in any family film, and the ending got me. I cried at a small
  bear in a duffle coat and I'd do it again."
- **Arrival:** "I knew the ending this time, and it changes every scene before it. Not many films get better on the
  second go."
- **No Country for Old Men:** "There's almost no music, so you hear everything: boots, wind, a wrapper uncurling on a
  counter. I held my breath for most of it."
