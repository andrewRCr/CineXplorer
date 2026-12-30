# Task List: Demo Account

**PRD:** `prd-demo-account.md`
**Created:** 2026-12-26
**Branch:** `technical/demo-account`
**Base Branch:** `main`
**Status:** In Progress

## Overview

**Purpose:** Let a visitor try the signed-in app in one press, in an account of their own that is already filled with
films and is deleted one to two days later.

## Scope

### Will Do

- Mark demo accounts, start one in a single request with its 36 films, and limit how many can be started
- Store the sample's cards ahead of time, delete demos in the nightly job, and cover both in the deploy scripts and
  guide
- Send a page whose sign-in is gone somewhere sensible, and keep a demo's sign-out to the demo
- Offer the demo on Home, a film page and Sign in, and say in the app how long it lasts
- Bring the privacy policy, terms, reference documents, ADRs and browser specs up to date

### Won't Do

- Carry a demo's films into a real account, or add a tour
- Put "Try the demo" in the top bar, or hide it while demos are off or full
- Delete accounts whose address was never verified, or stored films no account uses

---

## Tasks

### **Phase 1:** One request makes a filled demo and signs it in

_Mode:_ `slice` — closes on one request answered with a filled, signed-in account, fast enough for the button that will
wait for it.

_Exit criterion:_ on a running stack with the sample's cards stored, five starts have a median under one second, and
each demo's Watchlist, Library and History read back as the PRD's Appendix has them.

- [x] **1.1 An account knows that it is a demo and when it ends — R1, R2, R15**

    **Goal:** One function gives the end of a demo, so what the pages promise and what the job deletes can't differ.

    - [x] **1.1.a Write tests**
        - The flag is false by default, and on a row inserted by SQL that leaves the column out; the end at 10:30:00 UTC,
          a second either side, and for a start written in another zone; the profile of a demo and of another account,
          in the service and through the API

    - [x] **1.1.b Add `is_demo`, its migration and the end's function**
        - `User.is_demo` has a database default (`users/migrations/0002_user_is_demo.py`)
        - `demo_ends_at` in `backend/apps/users/demo_end.py` takes the project's `User` and holds the job's hour. A
          comment there names the timer in `bootstrap.sh`, and one above that timer's `write_file` names the function
        - `UserProfileSchema.demo_ends_at`, filled in `get_user_profile`

    - [x] **1.1.c Regenerate the API types:** `openapi.json` and `src/types/api.ts`

- [x] **1.2 A demo's tokens carry its mark, and renewals keep it — R5**

    **Goal:** The browser can tell a demo's token from anyone else's after any number of renewals, with nothing new
    stored.

    - [x] **1.2.a Write tests**
        - `test_password_sign_in_tokens.py`: a demo's refresh and access tokens carry `demo`; another account's carry
          none
        - `test_token_refresh_scenarios.py`: a demo renews twice with its unusable password, and the new tokens keep the
          mark and the choice to be remembered, with a 14-day cookie

    - [x] **1.2.b Set the mark in `SignInToken.for_user`, from the account's flag**
        - It copies into the access token by itself: only the claims in `no_copy_claims` stay out

    - [x] **1.2.c Move the end of `obtain_token` into `AuthenticationService.sign_in`**
        - It issues the two tokens, sets the cookie and returns the body of `TokenResponseSchema`, given the user, the
          choice to be remembered, whether the address is verified, and an earlier sign-in's ID or none. The callers
          write their own log lines
        - The sign-in tests pass unchanged

- [x] **1.3 The sample is written as the Appendix lists it — R9, R10**

    **Goal:** A demo looks like a person's own account on the day it is opened, wherever its visitor is.

    - [x] **1.3.a Write tests in `backend/apps/demo/tests/integration/test_sample.py`, with the clock held**
        - In `Pacific/Kiritimati` while its day is ahead of UTC's, and in `Pacific/Honolulu` while its day is behind, the
          services behind the pages return the Appendix's films in its order: Watchlist, Next Up, Favorites, Library,
          Home's recent viewings and History, with their days, ratings, likes, rewatch and reviews
        - The expected values are typed from the Appendix in `tests/expected_sample.py`, never read from the data the
          code uses
        - Films of one day run back from noon in the zone a minute apart, counted once per day over the whole Appendix:
          71 days ago holds six additions and then nine marks
        - History has the 21 changes, none of them from an entry, and the 15 viewings
        - With Arrival's card missing, that film alone is absent everywhere and the rest keep their order. With any one
          of the Next Up cards missing, nothing is written

    - [x] **1.3.b Add the app `backend/apps/demo/` and the sample's data**
        - `sample.py` holds constants alone and imports no other app. Titles and release dates were read from TMDB, and
          every title is the Appendix's
        - The app is in `INSTALLED_APPS`. It has no models

    - [x] **1.3.c Write the sample's rows**
        - `write_sample` in `services/sample_writer.py` takes the user and the zone and writes `UserMovieData`,
          `UserMovieEntry` and `UserMovieChange` with `bulk_create`, inside the caller's transaction. Ratings are stored
          doubled
        - It reads the stored cards once, and raises `ServiceUnavailableError` before it writes when one of Next Up's
          four is missing

- [x] **1.4 The sample's cards are stored ahead of any visitor — R11, R12**

    **Goal:** No visitor waits for TMDB, and a development or CI database can start demos without it.

    - [x] **1.4.a Write tests**
        - `test_store_demo_films.py`, with `TMDBStub` and `StillStub`: it fetches the films with no card and those never
          filled, leaves filled ones alone, and finds the aims of Next Up's stills that have no record. Run again, it
          asks for nothing. With some films failing, a still failing, and TMDB down, it names each film it missed, stores
          the others and exits with success
        - `test_seed_dev_data.py`: every sample film has an unfilled card with its title and release date, and one
          already stored is left alone

    - [x] **1.4.b Write `store_demo_films`, and seed the films in `seed_dev_data`**
        - The command follows `refresh_movie_cards`, with each client handed in. It fills `refreshed_at`
        - Run on this worktree's stack against TMDB: all 36 films resolved in 3 seconds, their titles and dates match
          the data, and the four Next Up stills have aims. A second run fetched nothing

    - [x] **1.4.c Checks:** `list-order.spec.ts` and `library.spec.ts`, which use the seeded database, pass

- [x] **1.5 A start makes the demo, signs it in and ends the earlier sign-in — R3 to R6, R12**

    **Goal:** After a start the browser holds one sign-in, the demo's, and after a start that failed it holds the one it
    had.

    - [x] **1.5.a Write tests in `backend/apps/demo/tests/integration/test_start.py`**
        - `POST /api/demo/` answers 200 with `TokenResponseSchema`, `email_verified` false and a 14-day cookie. The
          account has R1's shape, and the log has a line with its ID
        - The profile and each personal list work with its token, on a database that has only been seeded
        - A missing and an unknown time zone answer 422
        - Started over a password sign-in, over a provider's session and over another demo: the earlier sign-in's tokens
          and session no longer work, the cookie in the answer is the new demo's, and so is the sign-in ID
        - When the account, the sample or the tokens fail, there is no account and the earlier sign-in still works. When
          only ending the earlier sign-in fails, that is logged by type and the demo starts. The failures are real: the
          test database is made to refuse the rows
        - Nobody else reaches a demo: `/api/token/` answers its username as it does an unknown one, a reset asked with
          its blank address is refused and sends nothing, a first Google or GitHub sign-in makes an account of its own,
          and a `demo-` username made with the form has no `demo_ends_at`
        - Each guarantee was seen failing with the finished code broken one way at a time, nine in all: a usable
          password, an address, the flag on every account, no transaction, the earlier sign-in ended first, kept or
          joined, a demo not remembered, and the last step's failure not caught

    - [x] **1.5.b Split `AuthenticationService.logout`**
        - `end_browser_sign_in` ends the browser's session and its password sign-in; `logout` calls it and then clears
          the cookie. A start uses the first alone, since clearing the cookie would remove the demo's
        - `test_logout.py` and `test_ended_sign_ins.py` pass unchanged

    - [x] **1.5.c Write the start's service and its route**
        - `DemoService.start`: one transaction holds the account, the sample and the tokens. The earlier sign-in ends
          after it commits
        - The router joins `config/api.py` at `/demo`, with `auth=None` and `TimeZoneName` in its schema

    - [x] **1.5.d Regenerate the API types,** as in 1.1.c

    - [x] **1.5.e Amend ADR-040** with one dated amendment for D5 and D6: a demo is signed in as "Remember me" does, and
      a start ends the browser's other sign-in, last

- [x] **1.6 Each limit refuses a start and leaves everything as it was — R7**

    **Goal:** Demos can't fill the database, and a refusal costs the visitor nothing, whatever caused it.

    - [x] **1.6.a Write tests:** those that need the limiter in `test_rate_limiting.py`, which has its fixtures and the
      failing Redis, and the rest in `backend/apps/demo/tests/integration/test_limits.py`
        - The 21st start from one address within 24 hours answers 429 in the API's shape; another address starts one;
          and the first starts one again once 24 hours have passed, to the second
        - Starts that fail or are refused for another reason count too, one with no time zone included. Sign-ups from the
          address don't
        - With Redis down, in each way `test_rate_limiting.py` stages it, a start answers 429 in the API's shape with
          nothing made and no `Retry-After`, after a counted refusal in the same thread that had one
        - With `DEMO_LIMIT` demos stored, ended ones included, and with it at 0, a start answers 429. Other accounts
          don't count. With a Next Up card missing it answers 503
        - After each refusal there is no new account and the earlier sign-in still works
        - Each was seen failing with the finished code broken one way at a time, ten in all

    - [x] **1.6.b Add the limiter and the setting**
        - `DemoThrottle` in `authentication/throttles.py`, a subclass of `TestAwareAnonThrottle` with a `scope` of its
          own, used at `20/d`. While Redis is unavailable it logs the error's type and refuses, and `wait()` answers
          `None`, since the history it would read is unset or an earlier request's
        - `DEMO_LIMIT` in `settings.py`, 500 when unset, and in `backend/config/.env.example`. Production reads it from
          the backend's env file
        - `TooManyRequestsError` for the total and `ServiceUnavailableError` for the card. The API types carry the
          route's new 429

- [x] **1.7 Measure a start on a running stack — R8**

    **Goal:** The wait behind the button is known before the button is built.

    - On the browsable stack with `store_demo_films` run and no game running: five starts, each from a cookie jar of its
      own, took 671, 720, 531, 535 and 623 ms in the request log, a median of 623 ms. Each demo's Watchlist, Next Up,
      Favorites, Library, viewings and History matched the Appendix
    - The same start called in process, without the web server or the limiter, took 52 to 113 ms with `DEBUG` on and 7 to
      15 ms with it off, about 4 of those in its nine queries. So most of the 623 ms is outside the start's own work.
      Where it goes wasn't traced
    - The median is under a second, so the design stands. Criterion 19 measures the deployed site

### **Phase 2:** A demo ends on its day, and the site can be run with demos in it

_Mode:_ `slice` — closes on demos deleted by the nightly job, and on a rollback that leaves none behind.

_Exit criterion:_ on a local stack holding demos, the guide's rollback steps delete them and reverse the migration, and
the version before this one signs in and saves.

- [x] **2.1 `delete_demos` deletes each demo whose time has passed — R14 to R16**

    **Goal:** No demo goes before the time its visitor was told, none outlives a working night, and one that sticks
    doesn't hold up the others.

    - [x] **2.1.a Write tests in `backend/apps/demo/tests/integration/test_delete_demos.py`**
        - A second before its end a demo stays; at its end the user, films, entries and changes are gone, another account
          has its own, and the demo's refresh token record stays without a user
        - Two days past its end and before a run, a demo still renews its sign-in, saves and reads its profile
        - One that can't be deleted leaves the rest deleted, one tried after it included. The command then fails with the
          number left and the error's type, and that user's ID is in neither its output, its logs nor the error's
          context. A real foreign key in a table the test makes blocks the delete
        - `--all` deletes demos that aren't due, and no other account; a `demo-` username made with the form stays
        - Concurrency, in three orders: a first save for another film made during the deletion fails and leaves no row,
          one already under way finishes and is deleted, and so does a viewing being saved to a film already there
        - Each guarantee was seen failing with the finished command broken one way at a time, eleven in all

    - [x] **2.1.b Write the command**
        - For each demo, one transaction: lock the user with a plain `select_for_update()`, delete its records with
          `UserMovieDataService.delete_records`, then the user. A demo that something else has deleted since is skipped
        - A demo is due by 1.1's function alone
        - It prints the number deleted, and raises `CommandError` once it has tried them all

- [x] **2.2 The nightly job deletes demos before it refreshes cards — R17, R18, R32**

    **Goal:** A failed deletion raises the alert that night, and never waits behind a slower step.

    - [x] **2.2.a Write tests, run by hand**
        - `test_nightly.py`: the `docker` stand-in knows `delete_demos`, with the "Unknown command" failure
          `refresh_movie_cards` has when the version lacks it. The deletion comes between the session cleanup and the
          refresh, and its failure sends the alert and skips the refresh
        - `test_installed_operations.py`: the oldest supported version's job now fails at `delete_demos`, and the
          fixture's newer version carries both commands

    - [x] **2.2.b Add the step to `maintenance.sh`**
        - No other branch touches the script. The cleanup of old images and deploy logs, when it comes, goes after it
        - The settings template's note on the nightly job lists all four of its commands

- [x] **2.3 Each deploy stores the sample's cards — R11, R32**

    **Goal:** The first visitor after any deploy finds the demo ready, and a TMDB failure doesn't stop the deploy.

    - [x] **2.3.a Change `test_deploy.py`:** its `docker` stand-in knows `store_demo_films` and expects it between
      `sync_blacklist` and `configure_site`

    - [x] **2.3.b Add the command to `deploy.sh`,** inside the step that migrates, so CI's six markers stay as they are

- [x] **2.4 The admin tells demos from people's accounts — R30**

    **Goal:** The operator can count people without demos, and see which demos are left after a failed night.

    - [x] **2.4.a Write tests in `backend/apps/users/tests/integration/test_user_admin.py`:** the user list shows the flag
      and when each account was made, and its filter gives the accounts that aren't demos, one named `demo-by-name`
      included, or the demos alone

    - [x] **2.4.b Subclass `UserAdmin` in `users/admin.py`:** both columns, with the demo filter first

- [x] **2.5 The guide covers demos, and a rollback deletes them first — R11, R14, R17, R18, R31**

    **Goal:** An operator who follows the guide never leaves demos in a version that can't delete them, and a restored
    site can start new ones.

    - [x] **2.5.a Edit the deploy, nightly and rollback steps in `infrastructure/deploy/README.md`**
        - Deploys: what `store_demo_films` does, that TMDB's failures don't stop one, and what visitors see meanwhile
        - Turning demos off: `DEMO_LIMIT=0` in the backend's env file, then a redeploy. A restart keeps the old number,
          as a throwaway container showed
        - Nightly jobs: the deletion, its place, what a failure skips, how to put it right and run the job again within
          two months, and that the admin's list shows which are left
        - Rollback, for a target without demos: a block that runs after the migrations are collected and before any
          reversal or switch. Where the flag's migration was applied it stops the backend and deletes with `--all` in a
          one-off container of `migration_tag`. Where it wasn't, it says there are no demos and changes nothing. The
          block reads that from the collected list itself, so a skipped deletion never rests on a misread line
        - The manual steps for a version without the deploy script: from a version with demos, go by the rollback steps,
          which delete them and lead back
        - The oldest supported version keeps the installed job, which now fails at `delete_demos`

    - [x] **2.5.b Edit the restore steps in the same guide**
        - `store_demo_films` after `sync_blacklist` in each place that runs or lists it, with the counts beside them: what
          a compatible release provides, the rehearsal, both restoring blocks and their lead-ins, and reconnecting
        - Demos are left out wherever the guide asks which accounts were deleted since the archive or the copy: said once
          for all of them where the restore begins, and again in the recovery and in the check before restarting. The
          maintenance run that ends a restore deletes every demo that was due

- [x] **2.6 ADR-080 records the demo — R31**

    **Goal:** The next person to change demos can see why they are accounts, and why the job deletes them.

    - Written reading `Proposed`, for D1 to D4, D7, D10 and D12 to D15, with the alternatives each was chosen over. 4.8
      adds what a visitor sees

- [x] **2.7 Rehearse a rollback on a local stack — R1, R18**

    **Goal:** The rollback has been done once before anyone needs it.

    - Run on the browsable stack with the guide's own blocks, taken from the file and pointed at this stack's Compose
      files. The older version was the backend of the commit this branch left `main` at, mounted over `/backend`
    - Code only: the block stopped the backend and deleted the demo. The older version's migration plan was empty with the
      flag's column still there, and it signed in, saved a film and made an account
    - Migration reversed: the block deleted the demo, the preview named the one migration, and the reversal removed the
      column. The older version did the same three things. Applied again afterwards, the migration let a demo start
    - Migration never applied: the block said so and changed nothing
    - A demo that couldn't be deleted: the block ended with its `STOP` line, the number left and the error's type. Run
      again once the cause was gone, it deleted the demo
    - Not rehearsed here, since they need a server with published images: the switch by `cinexplorer-deploy`, and the
      guide's collection function as a whole. Its query and listings ran as written

### **Phase 3:** A page whose sign-in is gone goes somewhere sensible

_Mode:_ `slice` — closes on a visitor who starts a demo, uses it in two tabs, makes an account or signs out, and comes
back after it has ended.

**Note:** Phases 3 to 5 were planned against `technical/responsive-finish` at `f4424747`. They are built on
`technical/loading-and-footer`, which has the finished version of it from `main`.

- [x] **3.1 Check the browser half against the merged code — R13, R19 to R29**

    **Goal:** Nothing is built on what two unmerged branches were expected to do.

    - [x] **3.1.a Merge `technical/loading-and-footer`, which has the responsive finish from `main` in it**
        - The Owner allowed building on that branch before it is in `main`. It is merged again as its review's fixes land,
          and this work's pull request waits until it is in `main`
        - `test_rate_limiting.py` was the one conflict. Two more places met: the guide's nightly steps now name the cleanup
          of old images and logs, which runs even after a failed step, and that cleanup's test lists the demo deletion
        - `overlap` over the files Phases 3 and 4 name: the sign-up, sign-in and reset messages change `useAuth.ts`,
          `authService.ts`, `Login.tsx` and `Register.tsx`. A fix for pages that ask a failing server again and again
          will edit `apiClient.ts`

    - [x] **3.1.b Read R13 and R19 to R29 against the merged code, and page loading's PRD**
        - Unchanged since the plan: the three places that end a refused sign-in, `isSignInShown`, `retirePage` and
          `setShownUser`; the hero's `actions`, Sign in's last lines, the film page's note and the account menu
        - The film request a resting pointer makes goes through `apiClient`, marked `noOneWaiting`.
          `lib/earlyMovieDetail.ts` already makes R20's check before it asks. Page loading's own PRD has a marked request
          that fails a check in `apiClient` go unsent, with nothing else happening, which is what 3.2 needs
        - Home holds an empty page until both lists are in, and its greeting comes with them. 4.2's focus waits for that
        - A film page already keeps its film when a second read fails, so R25 holds as written. The fix still to come
          does the same for a person and for Home's rows

    - [x] **3.1.c Settle what differs**
        - No requirement has a gap. The PRD's Amendments correct two facts: what the browser's part is built on, and how
          sign-up answers while Redis is down
        - In Phases 3 to 5 no name or file has moved, apart from the note below on what they build on

- [x] **3.2 A page whose sign-in is gone loads afresh at its next request — R20, R32**

    **Goal:** No tab goes on showing someone who is no longer signed in there, and none acts as whoever is.

    - [x] **3.2.a Change and add tests**
        - `useAuth.two-people.test.tsx` and `two-sign-ins.spec.ts`: a save on a page whose shared sign-in was replaced
          or cleared is never sent, and the page loads afresh with no notice about the save. One provider's session
          replacing another still reaches the server and its 412, as does a save before the first session read ends
        - `apiClient.two-people.test.ts`: nothing is sent and the page reloads once, also for requests that waited out a
          sign-out; a page signed in for its own tab, a provider's page and a page that shows nobody send theirs
        - `earlyMovieDetail.test.tsx`: a resting pointer leaves the page alone, and the press reloads it, by its details
          or by its viewings; a rest stopped on its way is handed to the page the press opened
        - The idle check reloads the page before it renews anything
        - **Changed as well:** in `useAuth.other-tabs.test.tsx`, a tab whose own sign-in went with someone else's
          sign-out loads afresh instead of clearing in place. Four tests there paired one person's token with another's
          profile, which the server never does, and now use the right token. In `Home.test.tsx` a second person signs in
          after a sign-out: the server already refuses a page that shows one person and signs in another

    - [x] **3.2.b Make the check in the request interceptor and at the idle check**
        - `useAuth` hands `isSignInShown` to `apiClient.ts` (`setSignInCheck`). It runs after the wait for held requests
          and before a token is read or renewed
        - `reloadPage` moved to `apiClient.ts`, beside `retirePage`, which the 412's answer now shares
        - A request that waited out one hold waits again if the page was retired meanwhile, so the page reloads once
        - The stopped request is left unanswered; a resting pointer's film request is cancelled

    - [x] **3.2.c Checks:** `two-sign-ins`, `sign-out-tabs`, `failed-sign-out`, `sign-in`, `sign-in-log-redirect`,
      `movie-detail` and `film-early`, and the whole frontend suite, since every request passes through the check

- [x] **3.3 A demo that has ended opens Home, which says so — R19**

    **Goal:** A visitor who comes back learns why their films are gone, and isn't asked to sign in to an account they
    never had a password for.

    - [x] **3.3.a Write tests**
        - `useAuth.ended-demo.test.tsx` (new): a refused token met by a request, by the session read and by the idle
          check. A demo's opens Home and sends nothing more; any other account's is dealt with as before in each place
        - On Sign in (alone, and with a verification or reset link), Create account, Forgot password and the legal pages,
          the visitor stays, signed out, at the same address
        - No message when another tab has cleared or replaced the token first, or after a sign-out
        - `Home.test.tsx`: shown and announced once to someone signed out; the marker leaves the address for everyone, and
          the rest of the address stays

    - [x] **3.3.b Write the one function in `apiClient.ts`, and call it from the three places**
        - `openHomeForEndedDemo` returns false when the page should deal with the refusal as it does any other: another
          account's, a token another tab has cleared or replaced, and the pages whose visitor stays. The session read and
          the idle check already keep those pages where they are
        - A refused request on a sign-in form reloads it, and is left unanswered: the verification form would take a
          failure for its own answer and drop its link
        - `isDemoToken` in `tokenUtils.ts`; the marker's name, `DEMO_ENDED_PARAM`, beside the routes

    - [x] **3.3.c Give Home's hero its line under the actions, and show the message there**
        - `HomeHero` takes a `notice`, and announces it. Home reads the marker and removes it

    - [x] **3.3.d Checks:** the whole frontend suite, `page-opening`, `sign-in`, `legal-pages` and `background`

- [x] **3.4 Signing a demo out ends only the demo — R13**

    **Goal:** A tab left over from a demo can't sign its visitor out of the account they have just signed in to.

    - [x] **3.4.a Write tests in `useAuth.test.tsx` and `useAuth.other-tabs.test.tsx`**
        - A demo still signed in signs out as before, and tells the other tabs
        - When its token is gone or is someone else's, the page loads afresh, no sign-out is sent, no tab is told, and the
          other sign-in stays
        - Any other account's sign-out is sent whatever the browser holds

    - [x] **3.4.b Put the check in `useAuth`'s `logout`, for a demo alone,** told by the profile's `demo_ends_at`

    - [x] **3.4.c Amend ADR-040** with one dated amendment for D16, D17 and D25: where an ended demo goes, that each tab
      finds out at its next request, and that a demo's sign-out ends only the demo

### **Phase 4:** A visitor starts a demo, uses it and moves on from it

- [x] **4.1 A start signs the browser in, or leaves it as it was — R13, R24, R25**

    **Goal:** The three places that offer the demo share one start, so they can't differ in what they keep, clear or
    say.

    - [x] **4.1.a Write tests beside the hook's others, with the network mocked:** `useDemoStart.test.tsx`
        - A start sends the browser's time zone, stores the token for every tab, and reads the profile. What is on screen
          stays drawn while it is read again, once, and what isn't is dropped
        - A 429 gives the busy message, and anything else the other, once, with no general notice for a server error
        - A profile that can't be read clears the token and the cookie, and isn't treated as an ended demo, by the start
          or by anything else the page reads meanwhile. Someone who has signed in by then, in this tab or another, stays
        - A second press while one runs does nothing

    - [x] **4.1.b Add `startDemo` to `authService` and `useAuth`**
        - `showStartedDemo` in `session.ts` reads the profile itself, without renewal, so its refusal comes straight back
          to the start and never reaches 3.3's three places. It holds the switch a provider's return already uses
          (`beginSessionResolution`), so no other refused request ends the sign-in meanwhile, and
          `openHomeForEndedDemo` heeds it too
        - Off-screen queries are removed and the rest invalidated. That keeps the page drawn, as planned but not tried
        - `useDemoStart` holds the running state and the two messages, and hands a refusal's to the place that shows it.
          The buttons' `aria-disabled` comes with each button

    - [x] **4.1.c Amend ADR-040** with a dated amendment for D26: after a start, what is on screen stays

- [x] **4.2 Home offers the demo and greets it — R21, R24 to R26**

    **Goal:** One press on Home shows a stranger the whole app, and tells them how long they have it.

    - [x] **4.2.a Write component tests**
        - `HomeHero.test.tsx`: the button, "Create account", the "Sign in" link and the line. While a start runs the
          button says so, keeps focus and ignores another press. Each refusal takes the line's place and is announced each
          time; word of an ended demo goes once a new one is asked for
        - `Home.test.tsx`: after a start, focus goes to the greeting once it shows, unless the visitor has moved it. The
          greeting and its line show on arrival only
        - `demoEnd.test.ts`: demos started just before and just after 10:30 UTC, on each of their days, in Los Angeles,
          London and Kiritimati, where 10:30 UTC is already the next day; and a night the job missed

    - [x] **4.2.b Begin `frontend/e2e/demo.spec.ts`, skipping staging**
        - By touch at 390px and by keyboard at 1280px: from Home to the greeting with no form, a rating, a move in Next
          Up, a film opened in a second tab that is signed in, and both changes kept after a reload. Each page it reaches
          is scanned. A film's details are served by the test, with what the server has saved for the visitor
        - A refusal, answered by the test, leaves focus on the button and moves nothing

    - [x] **4.2.c Build the hero's button and line**
        - The longest message is drawn unseen behind the line, so nothing below moves when the words change

    - [x] **4.2.d Build the greeting and the one function that names the day,** `demoEndDay` in `utilities/demoEnd.ts`

    - [x] **4.2.e Checks:** a signed-out Home case in `text-size.spec.ts` at 12px, 16px and 24px default text and 320px
      wide. 16px was added, since only there does the longest message take a line more than the resting words. Then
      `background`, `home-watchlist` and `legal-pages`, which open Home, and the whole frontend suite

- [x] **4.3 A film page starts a demo without closing its controls — R22, R24, R25**

    **Goal:** A visitor who wanted to rate a film goes on to rate it.

    - [x] **4.3.a Write tests**
        - `FilmPanel.test.tsx`, in the panel, the menu and the sheet: the note's two ways on; the running words; after a
          start the controls stay open and work, with focus on Watched, unless the visitor has moved it or closed them.
          A refusal is one error notice and leaves focus on the button
        - `MovieDetail.change.test.tsx`: with the second read held back, a mark the sample doesn't give the film is saved,
          and once the read answers the film shows that mark and the sample's own
        - `demo.spec.ts`: a start at each of the two widths, then a rating from there

    - [x] **4.3.b Build it**
        - The note stays for the render that signs the visitor in, so focus can leave it for Watched before it goes
        - `useDemoStart` counts as running until the page shows who is signed in. It ended a moment too soon, and "try the
          demo" came back on its way out
        - `DemoTextButton` takes focus when pressed, which Safari doesn't do by itself
        - It and `TextLink` share one style (`textLinkStyle`). The note's "Sign in" is a `TextLink` now: it was drawn as
          plain text, beside words that were underlined
        - Focus on a star is lost if a start ends while the visitor is there, since the stars are drawn anew for someone
          signed in. Left as it is: it takes several key presses within the second a start lasts

    - [x] **4.3.c Checks:** the note's case in `text-size.spec.ts`; `movie-detail`, `rating-selection`; the whole frontend
      suite

- [x] **4.4 Sign in offers the demo and goes on to the page asked for — R23 to R25**

    **Goal:** A visitor sent to Sign in by the Library ends up in a Library with films in it.

    - [x] **4.4.a Write tests**
        - `Login.test.tsx`: the line under "Create account"; the demo's button waits while a sign-out is sent again, and
          the form, Google and GitHub wait while a start runs; a refusal shows in the alert above the form, is announced
          once each time and leaves focus on the button; a start goes on to `next`, or Home; a visitor who left for another
          page stays there
        - `demo.spec.ts`: from the Library's link, through Sign in, to the demo's Library, with Back passing Sign in by;
          and a refusal seen above the form in a short window

    - [x] **4.4.b Build it**
        - The page's own effect sends the visitor on once the start ends, so it needs no code of its own, and it replaces
          Sign in in the history
        - The demo's button also waits while a password sign-in is under way, which a start would replace (R23, amended
          for it)
        - Checks: the page's case in `text-size.spec.ts`; `sign-in`, `sign-in-log-redirect` and `sign-up`

- [x] **4.5 The account menu says how long the demo lasts — R27**

    **Goal:** From any page, a visitor can find out how long they have, and leave or stay for good.

    - [x] **4.5.a Write tests**
        - `AccountControl.test.tsx`: "Demo", "D" and the name "Demo account" at both widths; the line as the menu's
          description, with 4.2's day worked out at each opening; "Create account" and then "Sign out", by key and by
          press; another account's menu unchanged
        - `text-size.spec.ts`, with the profile answered by the test: the line wraps and the menu stays in the window at
          320px

    - [x] **4.5.b Build it**
        - "Create account" is a link, the first in a menu here. Two things keep it right by keyboard: the menu's own click
          on a link reloads the page, so `navigate` sends one the router sees; and Tab stays on the menu, since Enter acts
          on the highlighted item and not on the focused link
        - Seen in Chromium and Firefox: by mouse, by Enter and by touch, focus lands in the form's first field and nothing
          reloads
        - Checks: `phone-top-bar` and `phone-fold-holds`, which open the menu

- [x] **4.6 Making an account keeps the demo, and signing in ends it — R13, R28**

    **Goal:** A visitor who likes the demo gets to a real account without losing the demo on the way.

    - [x] **4.6.a Write tests**
        - `Register.test.tsx`, in a demo: a new account opens Home, still in the demo, with the form's message as a
          notice; a visitor who has moved on gets it where they are; the "Sign in" link signs the demo out and opens
          Sign in; with someone else signed in since, it loads the page afresh and leaves them signed in. Signed out,
          all of it is as before
        - `LoginEmailLinkDialogs.integration.test.tsx`: a verification link in a demo ends with "Email verified. Sign
          out of the demo to sign in.", and so it does for a visitor who opened a legal page meanwhile
        - `demo.spec.ts`: from the menu to a new account, Home still in the demo, and out by the form's link

    - [x] **4.6.b Build it**
        - The link and the menu's "Sign out" both go through 3.4's step
        - `main` was merged first, with its clearer sign-up, sign-in and reset messages. A failed sign-up says the same
          in a demo as anywhere
        - Checks: `sign-up.spec.ts`, `sign-in.spec.ts`

- [x] **4.7 A demo's end and its other tabs hold in a browser — R6, R13, R19, R20, R32**

    **Goal:** What Phase 3 built is seen working with real tabs, a real deletion and the real job's command.

    - `demo.spec.ts` deletes demos with `delete_demos --all`, through `demo-accounts.ts`
    - Two tabs on one demo: the first refused opens Home with the message, and a reload shows none. The other stays as it
      is while its pointer rests on a poster, and loads afresh, without the message, when it is pressed
    - A film page opened later, with no other tab, opens Home with the message
    - A demo started over a sign-in kept for its own tab shows in that tab after its next signed-in request
    - No message after a sign-out, in either tab. A tab left over from a demo leaves a newer sign-in alone
    - Each case failed with the part it covers taken out. Two parts have a second one behind them, and the case fails when
      both are gone: the check before an early film request, and the word to other tabs of a sign-out. The poster's case
      passed at first with neither, since its pointer never came to rest; it now waits for the title a rest brings up

- [x] **4.8 ADR-080 takes in what a visitor sees — R31**

    **Goal:** The two older records that say otherwise point to the one that now holds.

    - D18 to D20 are in ADR-080, each with the choices not taken
    - ADR-052 is superseded in part (the agreement notice beside a demo's button) and ADR-067 in part (Sign out as the
      menu's only action, in a demo's menu), and ADR-080's status names both

### **Phase 5:** The texts are true, and a whole demo runs in each browser

_Exit criterion:_ `demo.spec.ts` passes in Chromium, WebKit and Firefox: a demo started from each place, used in two
tabs, left for an account, signed out and ended, with every page it reaches scanned.

- [x] **5.1 The privacy policy and terms describe a demo — R29**

    **Goal:** Each sentence a visitor could hold the site to is true of what this branch does.

    - [x] **5.1.a Add R29's statements,** each under the heading that covers it, in `PrivacyPolicy.tsx` and
      `TermsOfService.tsx`, with a test for each in their test files
        - Both carry the day they were written, and take the merge's at 6.1
        - One other branch changes the policy, in the list of what the browser stores, away from these sentences

    - [x] **5.1.b Check every statement against the code or setting behind it**
        - A random username, the mark, no name or address, no password: `DemoService.start`. When it started and was last
          saved: `date_joined` and `updated_at` on `User`
        - The time zone is sent and not kept: `DemoStartSchema`; `write_sample` only dates the rows with it
        - One to two days, at a nightly cleanup: `demo_ends_at` and the maintenance timer in `bootstrap.sh`. A failed night
          leaves it for the next: `delete_demos`. A restored one goes at the first run after its time: the same command,
          at the end of the guide's restore steps
        - Backups for 30 days and about a day more: the bucket's expiry rule, as the policy already says of every account
        - Sign-in records until they expire: `OutstandingToken` keeps its row when the user goes, and `flushexpiredtokens`
          runs nightly
        - The log line: `DemoService.start` writes the user ID, the request ID and the browser's string
        - Error reports carry the ID in the stored token, a demo's too: `getCurrentUserId` in `logger.ts`
        - Starts counted by address for a day: `DemoThrottle("20/d")`. Renewals counted by account: the refresh throttle
          reads the cookie, which a demo has too
        - The cookie for 14 days and the token in the browser's lasting storage: a start signs in as remembered
        - The random ID after a sign-out, for 14 days: `logout`, which a demo's sign-out calls
        - No way to reset or sign in again: R3's tests
        - Sentences a demo made untrue, and now corrected: the user ID in error reports, the cookie's and token's
          lifetimes, the basis given to visitors in the EU and UK, and in the terms who may use the site, and notice by
          email. `HomeBand` speaks only of accounts and providers and stays true

    - [x] **5.1.c Checks:** `legal-pages.spec.ts`

- [x] **5.2 The reference documents describe demos — R11, R31**

    **Goal:** Someone new can set the project up, and find how a demo signs in, without reading the code.

    - [x] **5.2.a Setup and commands:** `store_demo_films` after `sync_blacklist` in the root `README.md`'s Quick Start
      and in the steps that reset the development database in `QUICK-REFERENCE.md`
        - The README's Details list the demo under "Built". The movie page that shared its line stays "In development,
          for launch"

    - [x] **5.2.b Reference:** the authentication strategy (the mark, the start, an ended demo, the check before each
      request, a demo's sign-out); `TECHNICAL-OVERVIEW.md` where it lists the apps and what finds a still's aim, and
      `strategy-service-layer.md` where it lists the services; `demo.spec.ts` in the quick reference and the testing
      strategy, with how to clear the limiter's count on a stack that stays up, and what `seed_dev_data` now stores

- [x] **5.3 Follow a whole demo in three browsers — R32**

    **Goal:** The visitor's whole path has been walked in every engine the site supports, on the code that will merge.

    - `demo.spec.ts`, each run on a stack of its own: Chromium 14 of 14, Firefox 14 of 14, WebKit 14 of 14
    - WebKit's first run failed the two cases that rate by touch. Playwright's WebKit fires no click after a tap whose
      `pointerdown` was cancelled, as a star's is, and a bare page with one such button did the same. The spec clicks the
      star there, as other specs do for such buttons, so no run here taps a star in WebKit
    - Also run on the merged code, as CI will: the sign-in renewal check in a real browser, formatting, contrast, the
      production build, and the whole backend and frontend suites
    - The code can still change before it merges: fixes from the review of page loading and the footer come in through
      its branch. Run the three again if one touches sign-in, Home, a film page or the account menu

### **Phase 6:** Verification

- [ ] **6.1 Verify the work** (load `archive-completed.md` § 1; criteria 19 and 20 are proven after the merge)
    - ADR-080 is set `Accepted` with its date, and the effective date of both texts is the merge's
    - The film page's note is a `status`, which Chromium exposes as one to read out whole at any change, so each start
      and refusal would have had a screen reader repeat all of it. `aria-atomic="false"` limits that to the words that
      changed. No screen reader has been tried
    - The independent pass found that criteria 2, 5, 8, 12, 14, 16 and 18 weren't fully met as first marked. Fixed: Sign
      in now waits for a start made on another page (`isDemoStarting` in the auth context); Home drops its message about
      an ended demo as a new one starts; a film page takes its last refusal away before the next; `demo.spec.ts` starts
      from Sign in by touch and by keyboard, and scans Explore in a demo and the film page left after one; the privacy
      policy says what a cleanup that can't delete a demo means for that demo
    - Two cases it found stay as they are. A start whose own profile read fails while another tab's sign-out has the
      page read the same profile successfully loads the page afresh without a message. A form used in a fresh tab before
      the profile arrives doesn't know yet that it is in a demo
    - `node scripts/worktree.mjs overlap` runs before the merge on `frontend/src/services/apiClient.ts`,
      `frontend/src/hooks/auth/useAuth.ts`, `infrastructure/deploy/maintenance.sh` and `infrastructure/deploy/README.md`

- [ ] **6.2 Prove criteria 19 and 20 on staging** (after the merge; load `archive-completed.md` § 9)
    - Reading the request log and the job's journal is work on staging by hand, so declare it first. Criterion 20 needs
      a demo left overnight, and a second visit from the same phone
    - During the first visit, rate a film with a tap on a star. No automated run taps a star in WebKit, so this is the
      only check of it

## Implementation Notes

**Interfaces the tasks share.** The names can change as the code is written; what each side can rely on can't.

- **The end of a demo** comes from one function in `backend/apps/users/`, given an account: a time, or none for an
  account that isn't a demo. The profile (1.1) and the deletion (2.1) both call it
- **`AuthenticationService` gains two methods.** One signs a user in on a response, given the choice to be remembered
  and perhaps an earlier sign-in's ID (1.2). The other ends whatever the browser is signed in with and leaves the cookie
  alone (1.5). `obtain_token`, `logout` and the start are their callers
- **`backend/apps/demo/`** holds the route, the start, the sample and both commands. It imports from `authentication`,
  `users`, `user_movie_data`, `movie` and `core`. None of those imports it, except `seed_dev_data`, which reads the
  sample's constants. Pyright fails on an import cycle
- **The mark is in the token and the end is in the profile.** Code that only has a token asks for the mark (3.3); a page
  asks the profile for `demo_ends_at` (3.4, and Phase 4). Nothing asks the username
- **One function names the day** (4.2), for Home's greeting and the menu
- **One start** (4.1), which Home, the film page and Sign in each call and give their own place for its message

**Pitfalls**

- **`logout` clears the refresh cookie on the response it is given.** Called at the end of a start as it stands, it
  would remove the cookie the demo was just given
- **The limiter runs before the body is checked,** so a start with a bad time zone counts too. That is what R7 says
- **Limits are off in tests** until one sets `TESTING=False`. The `enable_throttling` marker and `clear_throttle_cache`
  only swap the cache, so with those alone the 21st start is let through
- **`refreshAccessToken` doesn't go through `apiClient`,** so the interceptor's check never sees it. The idle check
  calls it directly, which is why it makes the check itself
- **A page has no person until its first session read ends,** and `isSignInShown` answers true until then. That is the
  save that still reaches the server's 412
- **A second read that fails after a start** replaces a film page with its error page today. The inbox entry on keeping
  a page through a failed refresh owns that; 3.1 looks at whether it has landed
- **The development and CI databases have cards without posters** (`seed_dev_data`), so a spec can't wait for a picture

**Running the checks**

- `demo.spec.ts` makes real starts, and one address has 20 a day. `stack-check` begins each run with an empty count, so
  one run of the spec has to stay under 20. The cases planned here make about 12, with refusals answered by the test. On
  a stack that stays up, clear the limiter's keys as the testing strategy does for sign-up
- Sign-up allows 10 an hour from one address (`RegistrationThrottle`). `sign-up.spec.ts` uses one in CI's stack, so 4.6's
  case makes one account
- A test that fails because its module or export doesn't exist hasn't failed on behavior. Add an empty stub first, so
  that each test is seen failing on what it asserts: the end's function, the demo app, both commands and `startDemo`
- CI runs the deploy scripts' tests on each pull request. 2.2 and 2.3 also run theirs by hand, to see them fail and pass
- One backend test run at a time across this machine's stacks, and one Playwright run at a time in this checkout
- In each task the browser cases are written before the code they cover, and the sub-task that lands the code ends with
  them passing
- Comments, test names and documents outside `.arc/` say what the code does: no requirement, decision or task numbers

---

## Success Criteria

### Implemented

- [x] 1. **One press.** `demo.spec.ts` passes: at 390px and 1280px wide, a signed-out visitor presses "Try the demo" on
  Home and, with no form between, sees "Welcome to the demo" over a Watchlist led by a Next Up film; rates a film, and
  moves another in Next Up; opens a film in a second tab and is signed in there; and after a reload finds both changes
  kept. (R4, R5, R21, R25, R26)
    - _Evidence:_ `demo.spec.ts`, "a visitor starts a demo on Home and makes it their own", at both widths and in all
      three browsers
- [x] 2. **From the other two places.** A start on a film page stays on it, with Watched in focus and the marks ready to
  use, in the panel and in the pop-up, which stays open. A start on Sign in, reached from the Library's link, opens the
  Library. (R22, R23, R25)
    - _Evidence:_ `demo.spec.ts` (a film's controls, and the Library through Sign in, each at both widths);
      `FilmPanel.test.tsx`, in the panel, the menu and the sheet; `Login.test.tsx` (a start made on Home holds the ways
      to sign in too)
- [x] 3. **The sample.** In a zone ahead of UTC and in one behind it, a new demo's Watchlist, Next Up, Favorites,
  Library, recent viewings and History match the Appendix, film by film, in its order and with its days. With the card
  of a film outside Next Up missing, the rest match and that film is absent. (R9, R10)
    - _Evidence:_ `test_sample.py`, in a zone on each side of UTC, against `expected_sample.py`;
      `test_a_film_with_no_card_is_left_out_and_the_rest_keep_their_order`
- [x] 4. **Its own sign-in.** After five minutes and a renewal, a demo is still known as one and still remembered.
  Started over a password sign-in, a provider's session or another demo, that sign-in no longer works, and its tab shows
  the new demo once it next makes a signed-in request. A start that is refused leaves the earlier sign-in working. (R5,
  R6, R20)
    - _Evidence:_ `test_token_refresh_scenarios.py` (renewed twice), `test_start.py` (over each kind of sign-in, and
      starts that fail), `demo.spec.ts` (a sign-in kept for its own tab). `two-sign-ins.spec.ts` shows a provider's tab,
      and a remembered one, showing whoever signed in after them; a demo is signed in as a remembered account is
- [x] 5. **The limits.** The 21st start from an address within 24 hours, and a start with `DEMO_LIMIT` demos in the
  database or with it set to 0, answer 429, and each of the three places says "The demo is busy. Try again later." once,
  with no second notice. A start without a Next Up card answers 503 and leaves no account behind. A start while Redis is
  down answers 429 too, in the API's shape, and ends no one's sign-in. When the new demo's profile can't be read, the
  page says that the demo couldn't start, once, and nobody is left signed in, unless someone signed in from another tab
  meanwhile. (R4, R7, R24)
    - _Evidence:_ `test_rate_limiting.py` (the 21st start, Redis down), `test_limits.py` (the site's limit and 0, no
      Next Up card), `useDemoStart.test.tsx` (a profile that can't be read, and someone signed in meanwhile), and the
      refusal's tests for `HomeHero`, `FilmPanel` and `Login`, each refused twice
- [x] 6. **Deleted on time.** With the clock one second before a demo's end, `delete_demos` leaves it; at its end, the
  user, its films, entries and changes are gone, and other accounts' are untouched. Until the command runs, a demo past
  its end still works. A demo that can't be deleted doesn't stop the rest, and the command fails, with that user's ID in
  neither its output nor its logs. `--all` leaves no demo. (R14, R15, R16)
    - _Evidence:_ `test_delete_demos.py`
- [x] 7. **The nightly job.** `test_nightly.py` shows the deletion between the session cleanup and the card refresh, and
  its failure sending the alert. (R17)
    - _Evidence:_ `test_nightly.py`
- [x] 8. **When it has ended.** With its demo deleted, a tab left on the Library opens Home with "Your demo has ended.
  You can start a new one.", and a reload no longer shows it. So does a film page opened after the deletion, in a
  browser with no other tab open. With two tabs on one deleted demo, the first refused shows the message, and the other
  then loads afresh signed out, without it. On Sign in with a verification link, on Create account and on the privacy
  policy, the visitor stays and can go on. After Sign out, no tab shows the message. (R13, R19)
    - _Evidence:_ `demo.spec.ts` (two tabs, a film page opened later, both sign-out cases);
      `useAuth.ended-demo.test.tsx` (the pages whose visitor stays); `Home.test.tsx` (the message doesn't return after a
      later demo's sign-out)
- [x] 9. **No tab left behind.** With two tabs on one remembered account, and with two on one demo, once the first tab's
  sign-in is cleared, the second sends nothing more as that person and loads afresh at its next request. Resting the
  pointer on a poster there neither sends a request nor reloads the page; pressing one the browser holds no details of
  does reload it. (R20)
    - _Evidence:_ `useAuth.two-people.test.tsx` and `two-sign-ins.spec.ts` (a remembered account), `demo.spec.ts` (two
      tabs on one demo), `earlyMovieDetail.test.tsx` (the rest and the press)
- [x] 10. **The words for the day.** On each day of a demo that starts just before 10:30 UTC, and one that starts just
  after, in three time zones, Home and the menu name the day R15 gives, and "later today" on that day and after it.
  (R15, R26, R27)
    - _Evidence:_ `demoEnd.test.ts`, in three zones; `Home.test.tsx` and `AccountControl.test.tsx` for the two places
      that use it
- [x] 11. **Making an account.** From the menu, a visitor makes an account and is on Home, still in the demo, with the
  form's message. The verification link's notice says to sign out of the demo. The form's "Sign in" link ends the demo
  and opens Sign in. When someone has signed in from another tab since, that link and the menu's "Sign out" each load
  the page afresh and leave them signed in. (R13, R20, R27, R28)
    - _Evidence:_ `demo.spec.ts` (from the menu to an account, then out by the form's link); `Register.test.tsx` and
      `useAuth.test.tsx` (someone signed in since); `LoginEmailLinkDialogs.integration.test.tsx` (the notice)
- [x] 12. **By keyboard and screen reader.** Each start and refusal can be made and heard without a mouse. A refusal
  leaves focus on the button, a start on Home or a film page moves it as R25 says, and the menu's line is read as it
  opens. The scans pass with no new baseline entry. At 12px and 24px text, at 320px wide, the hero, the note, the Sign
  in page and the menu keep their words inside the window. (R21 to R27)
    - _Evidence:_ `demo.spec.ts` by keyboard at 1280px from all three places, with each page scanned; `HomeHero`,
      `FilmPanel`, `Login` and `AccountControl` tests for focus and what is announced; `text-size.spec.ts` at 320px.
      `axe-baseline.ts` is unchanged. What is announced was checked in the markup and in Chromium's accessibility tree,
      and not heard in a screen reader
- [x] 13. **TMDB down.** With TMDB failing, `store_demo_films` names the films it missed and exits with success, and a
  demo starts on a seeded development database. (R11, R12)
    - _Evidence:_ `test_store_demo_films.py` with TMDB down; `test_start.py` on a database that was only seeded
- [x] 14. **The texts.** The privacy policy and terms carry each statement of R29, and each is checked against the code
  or setting behind it. (R29)
    - _Evidence:_ 5.1.b pairs each statement with its code; `PrivacyPolicy.test.tsx` and `TermsOfService.test.tsx`
- [x] 15. **Operating it.** The admin's list filters demos out. The admin's list shows when each was made. The rollback
  steps are run on a local stack: with demos in it, the flag's migration reverses, no demo is left, and the version
  before this one signs in and saves. The guide skips the deletion where the migration never ran. (R18, R30)
    - _Evidence:_ `test_user_admin.py`; 2.7 records the rehearsed rollback, the case where the migration never ran
      included
- [x] 16. **Documents.** R31's are up to date, and ADR-080 is accepted. (R31)
    - _Evidence:_ 4.8, 5.2 and 2.5 list the documents. ADR-080 is accepted, ADR-040 has its amendments, and ADR-052 and
      ADR-067 name ADR-080
- [x] 17. **Closed to anyone else.** `/api/token/` refuses a demo's username with any password. A password reset, and a
  first Google or GitHub sign-in, never reach one. An account named `demo-` something, made with the form, is no demo to
  the pages, the deletion or the admin's filter. (R1, R2, R3)
    - _Evidence:_ `test_start.py` (a password, a reset, a first provider sign-in, a `demo-` name),
      `test_delete_demos.py` and `test_user_admin.py` (such a name again)
- [x] 18. **The tests of R32** exist and pass, the browser spec once each in WebKit and Firefox too. (R32)
    - _Evidence:_ Each test R32 names is in the change. The backend, frontend and deploy suites pass, and `demo.spec.ts`
      passes 16 of 16 in Chromium, Firefox and WebKit

### Proven live

- [ ] 19. **On staging after the merge,** from a phone: a demo starts in one press, its films show their posters, and
  the film that leads Home shows its still, placed by its stored record, or at the usual place when that record found no
  subject. Five starts, taken from the request log, have a median under one second. (R4, R8, R11)
- [ ] 20. **On staging, the night a demo ends:** the job reports success, the admin's list no longer has the demo, and
  the phone's next visit to Home says that it has ended. (R16, R17, R19)
