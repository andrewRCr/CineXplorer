# Draft: Demo Account

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-26

**Purpose:** Let a visitor try the signed-in app in one press, with films already in it and nothing to fill in. The
landing page's design left the first place among the hero's actions for this work, and the public launch counts a demo
sign-in among what it needs.

---

## Problem / Motivation

Most of what CineXplorer does sits behind an account: the Watchlist, the Library, History, ratings, reviews and the
signed-in Home. A visitor who wants to see it has to choose a username, give an email address, wait for a message and
verify it (`AuthenticationService.register_user`, `obtain_token`), and then meets an empty app ("Films you add to your
watchlist will show up here", `SettledHome`). Someone looking at the site for two minutes does neither.

**It worked when** a visitor on a phone presses "Try the demo" on Home, sees a full signed-in Home a moment later with
no form in between, rates a film and moves another in Next Up, opens a film in a new tab and is still signed in there;
and when, two days later, the account and everything in it are gone from the database, and that visitor's next visit
to Home says the demo has ended and offers a new one.

## Alternatives

**Whose account a visitor gets.**

- **One shared account.** Nothing to create or delete. Rejected: visitors would see and overwrite each other's marks
  and reviews.
- **A read-only tour,** or a demo kept in the browser. Nothing stored on the server. Rejected: the app's own pages
  read and save through the API, so either would be a second version of them to build and keep in step.
- **An account of their own, filled and later deleted (chosen).** The app works as it does for anyone, on the code
  that already runs.

**How it signs in.**

- **A generated password the browser sends to `/api/token/`.** Uses the route as it is. Rejected: that route refuses
  an account with no verified address (`obtain_token`), so a demo would need a made-up one, and the password would
  pass through the page for nothing.
- **A Django session,** as Google and GitHub sign-ins use. Rejected: the frontend learns of one only through allauth's
  session endpoint (`checkOAuthSession`), with no token to say that it is a demo's, so the pages would need a second
  way to know one and to say that it ended.
- **The password sign-in's two tokens, issued by the start itself (chosen).** One request makes the account and signs
  it in, and renewal, tabs and sign-out follow the rules already in ADR-040.

**When it is deleted.**

- **An hourly job.** Closer to a day exactly. Rejected: it adds a second scheduled job to watch, for a difference of
  hours that no one would notice.
- **At sign-out.** Rejected: it makes a sign-out delete data, and the nightly job is needed anyway for demos nobody
  signs out of.
- **The nightly job, once a demo is a day old (chosen).**

**What a visitor is told afterwards.**

- **Nothing.** Home already offers a new demo. Rejected: a demo deleted while in use would usually take its visitor to
  Sign in with "Session expired", for an account they can't sign in to.
- **One line beside "Try the demo" (chosen).** The sign-in token the browser already keeps can say it was a demo's, so
  nothing new is stored.

**How a tab learns that its sign-in has ended elsewhere.**

- **The tab that finds out tells the others,** with the messages a sign-out sends (`useSharedSignOut`). Rejected: they
  name the account, so one tab's refusal would also end another tab's own sign-in to it that still works, and a tab
  that misses the message stays wrong.
- **Each tab finds out at its next request (chosen).** One check that the app already has covers every way a sign-in
  can go.

**What signing up or signing in does to a demo.**

- **Sign the demo out, then open the sign-up form.** Rejected: someone who only looks at the form loses the demo.
- **Let a sign-in take over a running demo,** with a Sign in page that treats a demo as signed out. Rejected: the
  demo's other tabs and its refresh cookie would each need rules of their own, for a change of person that signing out
  already handles.
- **Keep the demo while an account is made, and end it to sign in (chosen).** Both use what the app has: its notices,
  and Sign out.

## Decisions

### Resolved

**The account**

1. **A demo is an ordinary `User` with a flag.** `User` gains `is_demo`, false by default in the database too, as
   `user_next_up` is, so the version before it can still create accounts after a rollback. A demo has a random
   username (`demo-` and random characters), no email address, no name and an unusable password. Accounts without an
   address are exempt from the unique address (`users_user_email_unique_ignoring_case`). Nothing reads the username's
   prefix: anyone may register a name that starts that way, so only the flag marks a demo. `UserProfileSchema` carries
   the time a demo is due to end (decision 11), and nothing for any other account; a provider's session never has it.
   That is how the pages know a demo. ADR disposition: new ADR-080.
2. **It can't be recovered or taken over.** allauth finds an account by its address both for a password reset
   (`ResetPasswordForm`) and for a first Google or GitHub sign-in (`authenticate_by_email`), and a demo has none. With
   no usable password, `/api/token/` refuses it. The site's own routes let no one change a profile. ADR disposition:
   covered by ADR-080.

**Starting one**

3. **One request makes it, fills it and signs it in.** A new public route takes the visitor's time zone, checked as
   the saves check theirs (`TimeZoneName`), and answers as a password sign-in does (`TokenResponseSchema`, with the
   refresh cookie). The account and its films are written in one transaction, so a failure leaves nothing behind. The
   part of `obtain_token` that issues the tokens and sets the cookie moves into one function that both use. ADR
   disposition: covered by ADR-080.
4. **It signs in as "Remember me" does.** The access token goes to local storage and the cookie lasts 14 days, so a
   film opened in a new tab is still in the demo, and so is a visitor who closes the browser and returns that evening.
   Renewal works for an unusable password: a refresh token carries the keyed hash of the stored password field
   (`SignInToken.for_user`, `get_session_auth_hash`), which doesn't change. ADR disposition: a dated amendment to
   ADR-040.
5. **Starting a demo signs out whoever else is signed in in the browser.** As the start's last step, once the demo is
   saved and its tokens are made, the server ends the browser's earlier sign-in as Sign out does
   (`AuthenticationService.logout`), a provider's session included. A start that is refused, or fails before then,
   leaves the earlier sign-in alone. If only that last step fails, it is logged and the demo starts all the same,
   since its cookie replaces the earlier one. The demo has a sign-in ID of its own, where a password sign-in joins the
   last one (`current_sign_in`). So no other sign-in is left under a demo, unless that last step fails. Only a page
   that shows nobody offers one, and two cases are usual:

   - **A password sign-in kept for its tab alone.** A new tab shows nobody. When it starts a demo, the first tab's
     next request is refused, and that tab loads afresh as the demo.
   - **A remembered password, or Google or GitHub.** Every tab shows that person, except a page left open from before
     they signed in. When that page starts a demo, the other tabs load afresh as the demo at their next request.

   A page that loads while a provider's session can't be checked shows nobody too (`checkOAuthSession`), and a start
   there ends that session. ADR disposition: a dated amendment to ADR-040.
6. **Limits:** 20 starts a day for each IP address, and 500 demos at a time. Twenty lets several people behind one
   address in, and keeps any one address far from filling the 500 and shutting everyone else out. It is a rolling
   window on the limiter sign-up uses (`TestAwareAnonThrottle`): every start it allows counts, even one that then
   fails or finds the 500 reached, and starts fail while Redis is unavailable. The 500 counts the demos in the
   database, ended ones included until the nightly job. It is a setting, and 0 turns new demos off. Neither number is
   exact when starts overlap, which does no harm: two at once from one address can count as one, and several can pass
   the 500 by a few. Past either limit the visitor reads "The demo is busy. Try again later." ADR disposition: covered
   by ADR-080.

**What it holds**

7. **36 films, listed under [The Sample](#the-sample):** 12 on the Watchlist, four of them in Next Up, and 24 watched,
   six of them Favorites. Next Up and Favorites stay well under their ten (`LIST_CAPACITY`), since a full Favorites
   refuses another film. Ratings run from two stars to five, and the five viewings on Home from two and a half to
   five, so the account looks like a person's. ADR disposition: `none`: sample content, which meets none of the ADR
   criteria.
8. **Dates count back from the visitor's own today.** Fifteen viewings fall on the last ten weeks, and the first films
   were added 71 days ago. The sample writes its rows directly: the save services would date everything now. It sets
   what the pages read: `watched_on` and `made_on` on `UserMovieEntry`, `created_at` and `made_on` on
   `UserMovieChange`, and the three join times on `UserMovieData`, which order the lists (`get_library`). A record's
   and an entry's own `created_at` stay at the moment of the start. An entry's only breaks ties within a day, and a
   record's orders only a list by date added with no Watchlist, watched or liked filter, which no page asks for. ADR
   disposition: covered by ADR-080.
9. **History gets the additions and marks a person would have left:** a `UserMovieChange` for each film's joining the
   Watchlist, and for the nine films marked watched on the first day. Films added or marked together share a day, so
   History groups them (`TIMELINE`) and lists a group of up to three film by film (`HistoryChangesRow`). ADR
   disposition: `none`: sample content, which meets none of the ADR criteria.
10. **The films' cards are stored before the first visitor.** A command stores any sample film whose card is missing,
    and finds where the subject is in the stills of the four Next Up films, since any of them can lead Home. Each
    deploy runs it after `sync_blacklist`. A TMDB failure is reported and doesn't stop the deploy. Development and CI
    have no deploy, so `seed_dev_data` stores these films with a title and a date alone, as it does its fixture films,
    and a start works there without TMDB. The command fills those in as it does a missing one, since neither has a
    `refreshed_at`. The README's setup steps and the deployment guide's restore steps run it too. A start asks TMDB
    for nothing. It needs the cards of the four Next Up films, so that Home has a Watchlist and there is something to
    rearrange, and answers that the demo isn't available without them. Any other film with no card is left out. ADR
    disposition: covered by ADR-080.

**Ending one**

11. **A demo ends at the first nightly maintenance at least 24 hours after it started,** so it lasts one to two days,
    and its last day is known from the start. One function works out that time from the start and the job's hour,
    10:30 UTC, for the pages and the job alike. A new command deletes the demos whose time has passed, so a job that
    runs late or twice never takes one before the day its visitor was told. It deletes each one on its own, locking
    the user and then its film records before anything else, as film deletion does (`delete_records`): a save under
    way then fails or finishes first. One that can't be deleted is reported and tried again the next night, and
    doesn't stop the others. It runs before `refresh_movie_cards`, because a failed step skips those after it and
    stale cards fail that one (`maintenance.sh`, `_report_stale_cards`). Deleting the user deletes its films, entries
    and changes. Its refresh token records stay, without the user, until they expire (`OutstandingToken.user`), and
    hold only an ID and dates.

    Deletion is what ends a demo; nothing else checks its time. After a night the job missed, which raises an alert,
    or a restored backup, a demo goes on until the next run.

    A version without demos has no such command, and deploying it puts its own maintenance script back. So the
    deployment guide's rollback steps stop the backend, so that no start is under way, delete every demo with the
    command's `--all` option in a one-off container, and only then switch or reverse the migration that adds the flag.
    ADR disposition: covered by ADR-080.
12. **"Sign out" ends the demo for the visitor,** since nothing can sign in to it again, and the nightly job deletes
    it. ADR disposition: covered by ADR-080.
13. **A demo whose sign-in is refused opens Home with "Your demo has ended. You can start a new one."** Its tokens
    carry a demo mark, which page scripts can read in the access token. The app ends a refused sign-in in three
    places: around a request (`refreshRequestToken`), when a page reads its session (`readSession`), and at the idle
    check (`useAuth`). All three go through one function, which clears the token as today. When that was a demo's, it
    loads Home with a marker in the address. Home shows the message once, to someone signed out, and removes the
    marker, as Sign in does with `signed_out`. On Sign in, one of its email links, or a legal page, the visitor stays
    there without the message: what they came for matters more, and a verification link can outlive the demo
    (`EMAIL_VERIFICATION_EXPIRY_DAYS`).

    That covers a deleted demo and a visitor who returns after the cookie expired. A sign-out shows no message, in any
    tab: it clears the token, and that visitor ended the demo themselves. ADR disposition: a dated amendment to
    ADR-040.
14. **A page whose sign-in is gone loads afresh when it next asks for anything.** The demo's other tabs share its
    token, so once one tab clears it the others have none. Today such a tab goes on showing the person: its saves
    fail, and its searches are answered as for someone signed out (`get_current_user_optional`). Now every request,
    and the idle check before it renews, first makes the check that a page restored by Back makes (`isSignInShown`),
    where they all pass (`apiClient`). When the person the page shows is no longer signed in there, the request isn't
    sent and the page loads afresh. It shows no message.

    This holds for every password sign-in, since a remembered account's tabs have the same flaw. A provider's session
    leaves no token to miss, so its pages pass the check. It also covers a Sign in page already open in another tab
    when a demo starts: signing in there replaces the demo, and the demo's tabs load afresh. ADR disposition: a dated
    amendment to ADR-040.

**What a visitor sees**

15. **"Try the demo" is in three places.**
    - **Home's hero** (`HomeHero`): first and solid. "Create account" follows as an outline button and "Sign in" stays
      a link. A line under them reads "The demo needs no sign-up."; the ended and busy messages take the same line, so
      nothing moves.
    - **The film page's signed-out note** (`FilmPanel`): "Sign in or try the demo". The film controls left this place
      for it.
    - **The Sign in page** (`Login`): "Just looking? Try the demo" under "Create account". A signed-out visitor who
      opens the Watchlist, the Library or History is sent there (`ProtectedRoute`).

    A visitor stays on the page they started from, or goes on to the one they asked for. While the request runs the
    button reads "Making your demo…" and ignores another press. A refusal shows in the hero's line on Home, in the
    alert above the form on Sign in (`showGeneralError`), and as a toast on the film page. One that isn't about a
    limit reads "The demo couldn't start. Try again later." That includes a demo that was made but whose profile the
    page then can't read, which a password sign-in also counts as failed (`useAuth`) and clears in the same way, so
    nothing is left signed in; the nightly job deletes what it left.

    No agreement notice goes beside the button, as one does where an account is created with a form (`SignUpNotice`):
    the Terms cover any use of the site, the footer links both documents on every page, and a demo asks for no
    personal details. ADR disposition: ADR-080, which supersedes ADR-052 in part (the notice where a visitor can
    create an account, for a demo's button alone).
16. **Home greets a demo with "Welcome to the demo"** and, under it, "Rate, log and rearrange anything you like. It's
    all yours until Monday." The day is the one the demo ends on, in the visitor's time zone; on that day, or past it
    when the job missed a night, it reads "until later today". Both lines show on arrival only, as today's greeting
    does (`greetedAt`), so there is nothing to dismiss. ADR disposition: `none`: wording, which meets none of the ADR
    criteria.
17. **The account menu says "Demo", not the username.** It opens with "Your demo lasts until Monday. Signing out ends
    it now.", with the day named as on Home, then "Create account" and "Sign out". Other accounts' menus don't change.
    ADR disposition: ADR-080, which supersedes ADR-067 in part (Sign out as the menu's only action).
18. **Making an account leaves the demo running; signing in ends it.** "Create account" opens the form as it does for
    anyone (`Register`). The Sign in page sends every signed-in visitor on to another page (`Login`), someone in a
    demo included, so what it would tell them comes as a notice over the demo instead (`priorityToaster`).

    - **When the account is made,** Home opens, still in the demo, with the form's own message: "Account created!
      Check your email to verify your account before signing in."
    - **The form's "Sign in" link** signs the demo out (`logout`). That opens Sign in, where the visitor can use a
      password, Google or GitHub.
    - **A verification link opened during the demo** verifies the address as it does for anyone signed in, and its
      notice reads "Email verified. Sign out of the demo to sign in."

    ADR disposition: covered by ADR-080.

**Around it**

19. **The privacy policy and terms describe the demo in the same change:** what it stores; that it needs no name,
    address or password; when it is deleted, and that a failed night delays it or a restored backup brings it back
    until the next run; that backups keep a copy for 30 days and lose it within about a day after; that starts are
    counted by IP address; that error reports carry its user ID, as they do after a password sign-in
    (`getCurrentUserId`); and that the refresh cookie and stored sign-in token serve a demo too. ADR disposition:
    covered by ADR-052.
20. **The admin's user list shows and filters by the flag.** The list's own total includes demos, the filter gives the
    count without them, and the admin shows no other count of users. ADR disposition: `none`: standard admin
    configuration, obvious from code.
21. **One work unit and one pull request.** The server's half stands apart in code, and is built first. It isn't
    shipped alone: a public route that makes accounts has to be in the privacy policy from the day it answers, and the
    policy would describe a demo nobody could find. The forecast is about 3,500 changed lines, tests and documents
    included, against the 10,000 that would ask for a split. ADR disposition: `none`: how the work is delivered, which
    meets none of the ADR criteria.

### Open

None.

### Next

Formalize the requirements. The browser's half builds on the responsive finish, which changes the same pages.

## The Sample

Days count back from the visitor's today. Ratings are stars out of five; the app stores them doubled.

**Next Up, in order:** Blade Runner 2049 (335984), Past Lives (666277), Seven Samurai (346), In the Mood for Love
(843).

**Rest of the Watchlist, newest first:** Dune: Part Two (693134), Aftersun (965150), Heat (949), The Third Man (1092),
Paris, Texas (655), Barry Lyndon (3175), Fargo (275), Roma (426426).

**Added to the Watchlist:** Dune: Part Two 3 days ago; Past Lives and Aftersun 8; Heat 15; In the Mood for Love and
The Third Man 33; the other six 71.

**Favorites, in order, all liked:** Spirited Away (129), Mad Max: Fury Road (76341), Parasite (496243), Arrival
(329865), Before Sunrise (76), Eternal Sunshine of the Spotless Mind (38).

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

**Marked watched 71 days ago, with no date of their own:** Spirited Away 5, Parasite 5, Before Sunrise 4.5, Eternal
Sunshine of the Spotless Mind 4.5, Alien (348) 4, Jurassic Park (329) 3.5, Interstellar (157336) 3, and The Social
Network (37799) and Amélie (194) with no rating.

**Reviews**

- **Paddington 2:** "The prison kitchen is the best set in any family film, and the ending got me. I cried at a small
  bear in a duffle coat and I'd do it again."
- **Arrival:** "I knew the ending this time, and it changes every scene before it. Not many films get better on the
  second go."
- **No Country for Old Men:** "There's almost no music, so you hear everything: boots, wind, a wrapper uncurling on a
  counter. I held my breath for most of it."

## Unknowns and Assumptions

- **The limits are estimates.** No real traffic has been seen. Each is a number to change, and the 500 is a setting.
- **How long a start takes.** It writes about 36 records, 15 entries and 21 changes in bulk. That should be well under
  a second, and is measured before the button's wording is settled.
- **A demo open when the nightly job runs ends mid-use.** The job runs at 10:30 UTC, late morning in Europe and
  evening in East Asia and Australia. Accepted: Home and the menu name the day, the visitor is usually told when it
  happens (decision 13), and can start another.
- **A backup can hold a demo after it is deleted,** since the nightly backup runs half an hour before maintenance. The
  policy already describes how long backups last.
- **The deploy brings its own maintenance script.** `cinexplorer-deploy` installs the target's copy before it switches
  versions, so nothing is installed by hand. A deploy that failed between the two would leave the new script calling a
  command the old version lacks, and that night's maintenance would raise its alert.
- **The job's hour is then written twice,** in the server's timer (`bootstrap.sh`) and beside the function. If only
  the timer moved, a demo would go up to a day later than its visitor was told, never earlier.

## Scope Boundary (Won't Do)

- **Carrying a demo's films into a real account.** Someone who signs up starts empty, as today.
- **Deleting accounts whose address was never verified.** It changes what the privacy policy tells people who already
  have one, who would need notice, so it is a change of its own.
- **Deleting stored films that no account uses any more.** Demos leave some, as other accounts do. The nightly refresh
  covers about 35,000 a week and raises an alert when it falls behind (ADR-043), and deleting one as someone saves it
  would delete their save.
- **A tour, tips or a checklist** for new visitors.
- **Deleting one's own account,** and new ways to sign in.
- **"Try the demo" in the top bar,** which keeps "Sign in" alone.
- **The README's pictures.**

**Depends on:** the responsive finish, which changes `HomeHero`, `SignedInHome`, `Login`, `Register`,
`AccountControl`, `useAuth`, `session.ts` and the legal pages.
