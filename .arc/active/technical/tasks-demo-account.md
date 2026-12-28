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

- [ ] **1.1 An account knows that it is a demo and when it ends — R1, R2, R15**

    **Goal:** One function gives the end of a demo, so what the pages promise and what the job deletes can't differ.

    - [ ] **1.1.a Write tests**
        - `users/tests/integration/test_user_model.py`: the flag is false by default, and also on a row inserted by SQL
          that leaves the column out, as the version before this one does
        - A unit test of the end: started at 10:30:00 UTC, a demo ends exactly 24 hours later; started a second after, a
          day later than that; an account that isn't a demo has none
        - `test_authentication_service_profile.py` and `test_user_api.py`: the profile gives a demo's `demo_ends_at`,
          and null for any other account
        - Expect tests to FAIL initially

    - [ ] **1.1.b Add `is_demo`, its migration and the end's function - tests should now PASS**
        - `BooleanField(default=False, db_default=False)` on `User`, in `users/migrations/0002_*`
        - The function lives in `backend/apps/users/`, beside the job's hour (10:30 UTC), so that authentication can use
          it without importing the demo app. A comment there names the timer in `bootstrap.sh`. One in `bootstrap.sh`
          names the function, above the `write_file` call: inside its text it would change the installed timer on every
          host
        - `demo_ends_at` on `UserProfileSchema`, filled in `get_user_profile`

    - [ ] **1.1.c Regenerate the API types** with the worktree's test stack up:
      `npm run generate-types --prefix frontend`, which updates `openapi.json` and `src/types/api.ts`

- [ ] **1.2 A demo's tokens carry its mark, and renewals keep it — R5**

    **Goal:** The browser can tell a demo's token from anyone else's after any number of renewals, with nothing new
    stored.

    - [ ] **1.2.a Write tests**
        - `test_password_sign_in_tokens.py`: a demo's refresh and access tokens carry `demo`; another account's carry
          none
        - `test_token_refresh_scenarios.py`: a demo renews with its unusable password, and the new tokens keep the mark
          and the choice to be remembered, with a 14-day cookie
        - Expect tests to FAIL initially

    - [ ] **1.2.b Set the mark in `SignInToken.for_user`, from the account's flag - tests should now PASS**
        - It copies into the access token by itself: only the claims in `no_copy_claims` stay out

    - [ ] **1.2.c Move the end of `obtain_token` into one method of `AuthenticationService`**
        - It issues the two tokens, sets the cookie and returns the body of `TokenResponseSchema`, given the user, the
          choice to be remembered and an earlier sign-in's ID or none. `obtain_token` calls it, and 1.5 will
        - The sign-in tests pass unchanged

- [ ] **1.3 The sample is written as the Appendix lists it — R9, R10**

    **Goal:** A demo looks like a person's own account on the day it is opened, wherever its visitor is.

    - [ ] **1.3.a Write tests in `backend/apps/demo/tests/integration/`, with the clock held**
        - In `Pacific/Kiritimati` at a moment when its day is ahead of UTC's, and in `Pacific/Honolulu` at one when it
          is behind, the services behind the pages return the Appendix's films in its order: Watchlist, Next Up,
          Favorites, Library, Home's recent viewings and History, with their days, ratings, likes, rewatch and reviews
        - The expected values are typed from the Appendix, never read from the data the code uses
        - Times are noon in the zone, and films of one day are a minute apart, counted once per day over the whole
          Appendix, the first listed latest: 71 days ago holds six additions and then nine marks
        - History has the 21 changes, none of them from an entry, and the 15 viewings
        - With Arrival's card missing, which is a Favorite with a rewatch and a review, that film alone is absent
          everywhere and the rest keep their order. The gap it leaves in Favorites' ranks is harmless: leaving a list
          leaves one too
        - With a Next Up card missing, nothing is written
        - Expect tests to FAIL initially

    - [ ] **1.3.b Add the app `backend/apps/demo/` and the sample's data**
        - One module of constants, with no imports from other apps: each film's TMDB ID, title and release date, and
          what the Appendix says of it. The Appendix gives no release dates, so take those and the titles from TMDB
        - Register the app in `INSTALLED_APPS`. It has no models

    - [ ] **1.3.c Write the sample's rows - tests should now PASS**
        - One service function takes the user and the zone and writes `UserMovieData`, `UserMovieEntry` and
          `UserMovieChange` with `bulk_create`, inside the caller's transaction. Ratings are stored doubled
        - It reads the stored cards once, and raises before it writes when one of Next Up's four is missing (1.6)

- [ ] **1.4 The sample's cards are stored ahead of any visitor — R11, R12**

    **Goal:** No visitor waits for TMDB, and a development or CI database can start demos without it.

    - [ ] **1.4.a Write tests**
        - `store_demo_films`, with `TMDBStub` and `StillStub`: it fetches the films with no card and those never filled,
          leaves filled ones alone, and finds the aims of Next Up's four stills that have no record. Run again, it asks
          for nothing
        - With some films failing, and with TMDB down, it names each film it missed, stores the others and exits with
          success
        - `test_seed_dev_data.py`: every sample film has a card with its title and release date, and one already stored
          is left alone
        - Expect tests to FAIL initially

    - [ ] **1.4.b Write `store_demo_films`, and seed the films in `seed_dev_data` - tests should now PASS**
        - The command follows `refresh_movie_cards`: `TMDBApiClient`, `movie_card_fields`, `handle_tmdb_api_error` and
          `StillAimService.aim_for`, each client handed in. It fills `refreshed_at`
        - Run it once on this worktree's stack with a TMDB key: all 36 films resolve, and their titles and dates match
          the data. This is the only check of 1.3.b's data against TMDB

    - [ ] **1.4.c Checks:** `list-order.spec.ts` and `library.spec.ts`, which use the seeded database

- [ ] **1.5 A start makes the demo, signs it in and ends the earlier sign-in — R3 to R6, R12**

    **Goal:** After a start the browser holds one sign-in, the demo's, and after a start that failed it holds the one it
    had.

    - [ ] **1.5.a Write tests in `backend/apps/demo/tests/integration/`**
        - `POST /api/demo/` answers 200 with `TokenResponseSchema`, `email_verified` false and a 14-day cookie. The
          account has R1's shape, and the log has a line with its ID
        - The profile and each personal list work with its token, on a database that has only been seeded
        - A missing and an unknown time zone answer 422
        - Started over a password sign-in, over a provider's session and over another demo: the earlier sign-in's tokens
          and session no longer work, and the cookie in the answer is the new demo's
        - The new demo has a sign-in ID of its own
        - When the account, the sample or the tokens fail, there is no account and the earlier sign-in still works. When
          only ending the earlier sign-in fails, that is logged by type and the demo starts
        - Nobody else reaches a demo. `/api/token/` answers its username as it does a wrong password, 401. A password
          reset asked with the account's own stored address, which is blank, is refused and sends nothing. A first Google
          or GitHub sign-in makes an account of its own. A `demo-` username made with the form has no `demo_ends_at`
        - Expect tests to FAIL initially, that last group excepted. Show each of its tests failing once: the first
          against a demo given a usable password, which answers 403 for the address it hasn't verified; the reset against
          one given an address, which is sent a reset link; the provider's sign-in against one given that sign-in's
          address; and the last against an account given the flag

    - [ ] **1.5.b Split `AuthenticationService.logout`**
        - One method ends the browser's session and its password sign-in; `logout` calls it and then clears the cookie.
          A start uses the first alone, since clearing the cookie would remove the demo's
        - `test_logout.py` and `test_ended_sign_ins.py` pass unchanged

    - [ ] **1.5.c Write the start's service and its route - tests should now PASS**
        - One transaction holds the account, the sample and the tokens. The earlier sign-in ends after it commits
        - The router joins `config/api.py` at `/demo`, with `auth=None` and `TimeZoneName` in its schema

    - [ ] **1.5.d Regenerate the API types,** as in 1.1.c

    - [ ] **1.5.e Amend ADR-040** with one dated amendment for D5 and D6: a demo is signed in as "Remember me" does, and
      a start ends the browser's other sign-in, last

- [ ] **1.6 Each limit refuses a start and leaves everything as it was — R7**

    **Goal:** Demos can't fill the database, and a refusal costs the visitor nothing, whatever caused it.

    - [ ] **1.6.a Write tests:** those that need the limiter in `test_rate_limiting.py`, which has its fixtures and the
      failing Redis, and the rest in `backend/apps/demo/tests/integration/`
        - Counting needs `TESTING=False`. The `enable_throttling` marker, with the `clear_throttle_cache` fixture, only
          gives a test a cache of its own
        - The 21st start from one address within 24 hours answers 429 in the API's shape; another address starts one;
          and the first starts one again once 24 hours have passed
        - Starts that fail or are refused for another reason count too, one with no time zone included. Sign-ups from the
          address don't
        - With Redis down, in each way `test_rate_limiting.py` stages it, a start answers 429 in the API's shape with
          nothing made and no `Retry-After`, also when an earlier refusal in the same thread was counted and had one.
          These run without the marker, since `failing_redis` copies the cache settings in force. That earlier refusal
          is counted on the stack's own Redis, from an address no other test uses
        - With `DEMO_LIMIT` demos stored, ended ones included, and with it at 0, a start answers 429. Other accounts
          don't count
        - With a Next Up card missing it answers 503
        - After each, there is no new account and the earlier sign-in still works
        - Expect tests to FAIL initially

    - [ ] **1.6.b Add the limiter and the setting - tests should now PASS**
        - A subclass of `TestAwareAnonThrottle` in `authentication/throttles.py` with a `scope` of its own, at `20/d`
        - While Redis is unavailable it logs the error's type and refuses, and `wait()` then answers `None`. Ninja asks
          for the wait after every refusal, and the inherited one would read a `history` that is unset or left from an
          earlier request
        - `DEMO_LIMIT` in `settings.py`, 500 when unset, and in `backend/config/.env.example`
        - `TooManyRequestsError` for the total and `ServiceUnavailableError` for the card

- [ ] **1.7 Measure a start on a running stack — R8**

    **Goal:** The wait behind the button is known before the button is built.

    **Note:** Take the timings while no game runs on this machine, since one would slow them.

    - This is the check that proves the segment
    - On the browsable stack with `store_demo_films` run, make five starts, each from a cookie jar of its own, since a
      start ends the browser's earlier demo. Read each one's duration from the request log, and each demo's lists
    - Record the five times, the median and how the lists compared with the Appendix here. Criterion 19 measures the
      deployed site
    - A median of a second or more stops the work: it is a question for the design (`1_create-prd.md`, "Amending a
      PRD"), not a fix to make here

### **Phase 2:** A demo ends on its day, and the site can be run with demos in it

_Mode:_ `slice` — closes on demos deleted by the nightly job, and on a rollback that leaves none behind.

_Exit criterion:_ on a local stack holding demos, the guide's rollback steps delete them and reverse the migration, and
the version before this one signs in and saves.

- [ ] **2.1 `delete_demos` deletes each demo whose time has passed — R14 to R16**

    **Goal:** No demo goes before the time its visitor was told, none outlives a working night, and one that sticks
    doesn't hold up the others.

    - [ ] **2.1.a Write tests in `backend/apps/demo/tests/integration/`**
        - A second before its end a demo stays; at its end the user, films, entries and changes are gone, other accounts
          have theirs, and its refresh token records stay without a user
        - Past its end and before a run, a demo still signs in, renews and saves
        - One that can't be deleted leaves the rest deleted. The command then fails with the number left and the errors'
          types, and that user's ID is in neither its output nor its logs. Block the delete with a real foreign key, in
          a table the test makes, since the database's error then quotes the ID
        - `--all` deletes demos that aren't due, and no other account; a `demo-` username made with the form stays
        - Concurrency, as `test_delete_concurrency.py` stages it: a first save for another film, made while a demo is
          being deleted, fails or finishes first, and leaves no row behind
        - Expect tests to FAIL initially

    - [ ] **2.1.b Write the command - tests should now PASS**
        - For each demo, one transaction: lock the user with a plain `select_for_update()`, delete its records with
          `UserMovieDataService.delete_records`, then the user
        - A demo is due by 1.1's function, never by a second rule in the query
        - It prints the number deleted, and raises `CommandError` once it has tried them all

- [ ] **2.2 The nightly job deletes demos before it refreshes cards — R17, R18, R32**

    **Goal:** A failed deletion raises the alert that night, and never waits behind a slower step.

    - [ ] **2.2.a Write tests, run by hand**
        - `test_nightly.py`: the `docker` stand-in learns `delete_demos`, with the "Unknown command" failure
          `refresh_movie_cards` has when the version lacks it, and `run_job` creates the command's file. The deletion
          comes between the session cleanup and the refresh, and its failure sends the alert and skips the refresh
        - `test_installed_operations.py`: the oldest supported version's job now fails at `delete_demos`, and the
          fixture's newer version carries both commands
        - Expect tests to FAIL initially

    - [ ] **2.2.b Add the step to `maintenance.sh` - tests should now PASS**
        - Run each file with `python3 -m unittest discover -s infrastructure/deploy/tests -p <file> -v`
        - `node scripts/worktree.mjs overlap infrastructure/deploy/maintenance.sh` first: a cleanup of old images and
          deploy logs adds a step there too, and this one goes before it

- [ ] **2.3 Each deploy stores the sample's cards — R11, R32**

    **Goal:** The first visitor after any deploy finds the demo ready, and a TMDB failure doesn't stop the deploy.

    - [ ] **2.3.a Change `test_deploy.py`:** its `docker` stand-in learns `store_demo_films` and expects it between
      `sync_blacklist` and `configure_site`
        - Expect tests to FAIL initially

    - [ ] **2.3.b Add the command to `deploy.sh` - tests should now PASS** (run by hand, as in 2.2.b)

- [ ] **2.4 The admin tells demos from people's accounts — R30**

    **Goal:** The operator can count people without demos, and see which demos are left after a failed night.

    - [ ] **2.4.a Write a test in `backend/apps/users/tests/integration/`:** the user list shows the flag and when each
      account was made, and its filter gives the accounts that aren't demos, one named `demo-` something included
        - Expect it to FAIL initially

    - [ ] **2.4.b Subclass `UserAdmin` in `users/admin.py` - test should now PASS**

- [ ] **2.5 The guide covers demos, and a rollback deletes them first — R11, R14, R17, R18, R31**

    **Goal:** An operator who follows the guide never leaves demos in a version that can't delete them, and a restored
    site can start new ones.

    **Note:** Run `node scripts/worktree.mjs overlap infrastructure/deploy/README.md` before the first edit.

    - [ ] **2.5.a Edit the deploy, nightly and rollback steps in `infrastructure/deploy/README.md`**
        - Deploys: what `store_demo_films` does, and that its failures don't stop one
        - Nightly jobs: the deletion, its place, what a failure skips, how to put it right and run the job again within
          two months, and that the admin's list shows which are left
        - Rollback, for a target without demos. Where the flag's migration has been applied: stop the backend, delete
          with `--all` in a one-off container of `migration_tag`, and only then reverse the migration or switch. Where
          it hasn't, skip the deletion. It comes after the migrations are collected, which is how the operator knows
        - The manual steps for a version without the deploy script, where that script's own refusal sends an operator:
          from a version with demos, go by the rollback steps, which delete them first
        - The oldest supported version keeps the installed job, which now fails at `delete_demos`

    - [ ] **2.5.b Edit the restore steps in the same guide**
        - `store_demo_films` after `sync_blacklist` in each place that runs or lists it: what a compatible release
          provides, the rehearsal, the two blocks that restore an archive and a recovery copy with the sentence that
          leads into each, and the steps for reconnecting. Where the text counts the commands, the count changes too
        - Demos are left out wherever the guide asks which accounts were deleted since the archive or the copy: before
          the schema is replaced, in the recovery from a failed restore, and in the check before restarting. The
          maintenance run that ends a restore deletes every demo that was due

- [ ] **2.6 ADR-080 records the demo — R31**

    **Goal:** The next person to change demos can see why they are accounts, and why the job deletes them.

    - Write it reading `Proposed`, for D1 to D4, D7, D10 and D12 to D15, with the alternatives each was chosen over. 4.8
      adds what a visitor sees
    - The number is reserved for this work, so don't take the next free one

- [ ] **2.7 Rehearse a rollback on a local stack — R1, R18**

    **Goal:** The rollback has been done once before anyone needs it.

    - This is the check that proves the segment, with the guide's own commands where they apply
    - Extract the backend of the commit this branch left `main` at into the scratchpad with `git archive`, and mount it
      over `/backend` with a small Compose override kept there
    - Code only: with demos in the database, stop the backend, delete them with `--all`, and start the old version with
      the column still there. It signs in, saves a film, and makes an account
    - With the migration reversed: the same, after `migrate users 0001`. Apply it again afterwards
    - With the migration never applied, the guide's steps skip the deletion
    - Record what ran and the result here. A step that doesn't work as written stops the check: the guide is corrected
      under 2.5, and the check runs again

### **Phase 3:** A page whose sign-in is gone goes somewhere sensible

_Mode:_ `slice` — closes on a visitor who starts a demo, uses it in two tabs, makes an account or signs out, and comes
back after it has ended.

**Note:** Phases 3 to 5 were planned against `technical/responsive-finish` at `f4424747`, which `main` didn't have yet.
Nothing here starts before 3.1, and Phases 1 and 2 don't wait for it.

- [ ] **3.1 Check the browser half against the merged code — R13, R19 to R29**

    **Goal:** Nothing is built on what two unmerged branches were expected to do.

    - [ ] **3.1.a Merge `main` once the responsive finish and then page loading and the footer are in it**
        - Then `node scripts/worktree.mjs overlap` over the files Phases 3 and 4 name. A fix for pages that ask a
          failing server again and again edits `apiClient.ts`

    - [ ] **3.1.b Read R13 and R19 to R29 against the merged code, and page loading's PRD**
        - The three places that end a refused sign-in, `isSignInShown`, `retirePage` and `setShownUser` still work as
          R19 and R20 describe
        - The film request a resting pointer makes: whether it goes through `apiClient`, and what marks it, so that 3.2
          can keep it silent
        - Home's empty wait and when its greeting shows, which 4.2's focus follows
        - Where the hero's actions, Sign in's lines, the film page's note and the menu now stand
        - Whether a film page still shows its error page when a second read fails. The inbox entry on keeping a page
          through a failed refresh changes that

    - [ ] **3.1.c Settle what differs**
        - A gap in a requirement goes through the PRD (`1_create-prd.md`, "Amending a PRD") before it is built
        - A name or a file that moved is corrected in Phases 3 to 5 here. Report both lists

- [ ] **3.2 A page whose sign-in is gone loads afresh at its next request — R20, R32**

    **Goal:** No tab goes on showing someone who is no longer signed in there, and none acts as whoever is.

    - [ ] **3.2.a Change and add tests**
        - `useAuth.two-people.test.tsx` and `two-sign-ins.spec.ts`: a save on a page whose shared sign-in was replaced
          is never sent, and the page loads afresh with no notice about the save. Two cases still reach the server and
          its 412: one provider's session replacing another, and a save before the page's first read of its person ends
        - `apiClient.two-people.test.ts`: with the shared token cleared, and with it replaced, a request isn't sent and
          the page reloads once; a page signed in for its own tab, a provider's page and a page that shows nobody send
          theirs; a provider's page that finds a demo's token reloads
        - The film request of a resting pointer isn't sent and the page stays. Pressing that film opens it, and that
          page's next request reloads it: the one for its details or, when the browser has those, for its viewings
        - The idle check reloads the page before it renews anything
        - Expect tests to FAIL initially

    - [ ] **3.2.b Make the check in the request interceptor and at the idle check - tests should now PASS**
        - `session.ts` imports `apiClient.ts`, so `isSignInShown` is handed in, as `setShownUser` is
        - It runs after the wait for held requests and before a token is read or renewed. A page that fails it is
          retired and reloaded, as `reloadPage` does
        - The stopped request is left unanswered, as a 412's is. A cancellation would reach the error handlers of saves,
          list moves and viewings, which show a notice unless the user has changed in this tab
        - A resting pointer's film request is cancelled instead, since its page stays and a later press can be waiting on
          it
        - Error reports (`logger.ts`) go through `apiClient` too, and are checked like any other request

    - [ ] **3.2.c Checks:** `two-sign-ins`, `sign-out-tabs`, `failed-sign-out`, `sign-in`, `sign-in-log-redirect` and
      `movie-detail`

- [ ] **3.3 A demo that has ended opens Home, which says so — R19**

    **Goal:** A visitor who comes back learns why their films are gone, and isn't asked to sign in to an account they
    never had a password for.

    - [ ] **3.3.a Write tests**
        - A refused token with the demo's mark, met by a request, by a session read and by the idle check: each holds
          the page's requests, then clears the token, then loads Home with `demo_ended=true`. A refused token without it
          does what it does today in each place
        - On Sign in, with and without a verification or reset link, Create account, Forgot password, the privacy policy
          and the terms, the visitor stays, signed out, with no message, and the link still works. The case without a
          link has an expired token: while one is still good, Sign in sends its visitor on before any refusal
        - A refusal that arrives once another tab has cleared the token gives no message: a page on its first session read
          ends up signed out, and one that shows the demo loads afresh at its next request
        - `Home.test.tsx`: the message shows once to someone signed out and is announced; the marker leaves the address
          for someone signed in too, who sees no message; a reload shows none
        - A sign-out leaves no message in any tab
        - Expect tests to FAIL initially

    - [ ] **3.3.b Write the one function in `apiClient.ts`, and call it from the three places**
        - All but Home's own tests should now PASS
        - `refreshRequestToken`, `readSession` and `useAuth`'s idle check. `retirePage` comes before `clearEndedSignIn`:
          in between, another request could fail 3.2's check and reload the page in place
        - It gives the message only while the stored token is still the refused demo's. Two of the places already check
          that a token is stored (`canHandlePasswordFailure`); `readSession` doesn't

    - [ ] **3.3.c Give Home's hero its line under the actions, and show the message there - tests should now PASS**
        - Its resting words and the other messages come with 4.2. Home removes the marker, not the hero, which someone
          signed in never sees

- [ ] **3.4 Signing a demo out ends only the demo — R13**

    **Goal:** A tab left over from a demo can't sign its visitor out of the account they have just signed in to.

    - [ ] **3.4.a Write tests in `useAuth.test.tsx` and `useAuth.other-tabs.test.tsx`**
        - A demo still signed in signs out as today, and its other tabs with it
        - When its token is gone or is someone else's, the page loads afresh, no sign-out is sent, and the other sign-in
          stays
        - Any other account's sign-out is as today, whatever the browser holds
        - Expect tests to FAIL initially

    - [ ] **3.4.b Put the check in `useAuth`'s `logout`, for a demo alone - tests should now PASS**

    - [ ] **3.4.c Amend ADR-040** with one dated amendment for D16, D17 and D25: where an ended demo goes, that each tab
      finds out at its next request, and that a demo's sign-out ends only the demo

### **Phase 4:** A visitor starts a demo, uses it and moves on from it

- [ ] **4.1 A start signs the browser in, or leaves it as it was — R13, R24, R25**

    **Goal:** The three places that offer the demo share one start, so they can't differ in what they keep, clear or
    say.

    - [ ] **4.1.a Write tests beside the hook's others, with the network mocked**
        - A start sends the browser's time zone, stores the token for every tab, and reads the profile
        - What is on screen stays drawn while it is read again, and what isn't is dropped
        - A 429 gives the busy message, and anything else the other. Neither the start nor the profile read raises the
          general notice for a server error
        - A profile that can't be read, a refusal included, clears the token and asks for the cookie to be cleared, and
          isn't treated as an ended demo. If someone else has signed in by then, their sign-in is left alone
        - A second press while one runs does nothing
        - Expect tests to FAIL initially

    - [ ] **4.1.b Add `startDemo` to `authService` and `useAuth` - tests should now PASS**
        - It follows `login`, with two differences. The user changes (`beginUserChange`), but the page isn't emptied
          with `resetUserQueries`. Resetting inactive queries and fetching active ones again should do it: that was
          worked out from the code and not tried, so 4.1.a's cases decide. And a refusal of the start's own profile read
          comes back to the start, from each of 3.3's three places, with the token still stored
        - The start then clears the token and asks for the cookie to be cleared only if the stored token is still the
          demo's (R13). `retireRefreshCookie` can't tell: it knows only this tab's own sign-ins
        - One small hook holds the running state and the message for the three places. A running button is
          `aria-disabled`, never `disabled`, so it keeps its focus

    - [ ] **4.1.c Amend ADR-040** with a dated amendment for D26: after a start, what is on screen stays

- [ ] **4.2 Home offers the demo and greets it — R21, R24 to R26**

    **Goal:** One press on Home shows a stranger the whole app, and tells them how long they have it.

    - [ ] **4.2.a Write component tests**
        - `HomeHero.test.tsx`: the solid button, "Create account" outlined, the "Sign in" link and the line. While a
          start runs the button says so and keeps focus. Each refusal takes the line's place, once, and is announced
        - `Home.test.tsx`: after a start, focus goes to the greeting once it shows, unless the visitor has moved it. The
          greeting and its line show on arrival only
        - The day: for a demo started just before 10:30 UTC and one just after, on each of its days, in three time
          zones, the weekday of its end, and "later today" on that day and after it
        - Expect tests to FAIL initially

    - [ ] **4.2.b Begin `frontend/e2e/demo.spec.ts`, skipping staging**
        - By touch at 390px and by keyboard at 1280px: from Home to "Welcome to the demo" with no form, a Watchlist led
          by a Next Up film, a rating, a move in Next Up, a film opened in a second tab that is signed in, and both
          changes kept after a reload. Each page it reaches is scanned
        - A refusal, answered by the test and not the server, leaves focus on the button
        - Expect it to FAIL initially

    - [ ] **4.2.c Build the hero's button and line - the hero's tests should now PASS**
        - The line keeps room for its longest message at each width, so nothing below moves
        - No agreement notice goes beside the button

    - [ ] **4.2.d Build the greeting and the one function that names the day - the rest should now PASS**
        - `SettledHome` in `SignedInHome.tsx` greets a demo by its own words when the profile has `demo_ends_at`. 4.5
          uses the same function. The site's dates are written in `en-US`

    - [ ] **4.2.e Checks:** a signed-out Home case in `text-size.spec.ts` at 12px and 24px default text and 320px wide;
      `background`, `home-watchlist` and `legal-pages`, which open Home

- [ ] **4.3 A film page starts a demo without closing its controls — R22, R24, R25**

    **Goal:** A visitor who wanted to rate a film goes on to rate it.

    - [ ] **4.3.a Write tests**
        - `FilmPanel.test.tsx`, in the panel and the pop-up: the note ends "Sign in or try the demo."; the running
          words; after a start the controls stay open and work, with focus on Watched; a refusal is an error notice,
          once, and leaves focus on the button
        - `MovieDetail.change.test.tsx`, which reads the film itself: a start on a film the sample has, with the second
          read held back. A mark the sample doesn't give that film is pressed and its save is sent, and once the read
          answers the film shows that mark and its own
        - `demo.spec.ts`: a start at each of the two widths, then a rating from there
        - Expect tests to FAIL initially

    - [ ] **4.3.b Build it - tests should now PASS**
        - The note unmounts as the visitor becomes signed in, so focus moves to `firstMark` in the same commit
        - The note's case in `text-size.spec.ts`

- [ ] **4.4 Sign in offers the demo and goes on to the page asked for — R23 to R25**

    **Goal:** A visitor sent to Sign in by the Library ends up in a Library with films in it.

    - [ ] **4.4.a Write tests**
        - `Login.test.tsx`: the line under "Create account"; the demo's button waits while a sign-out is sent again, and
          the form, Google and GitHub wait while a start runs; a refusal shows in the alert above the form, is announced
          once and leaves focus on the button; a start goes on to `next`, or Home; a visitor who left for another page
          stays there
        - `demo.spec.ts`: from the Library's link, through Sign in, to the demo's Library
        - Expect tests to FAIL initially

    - [ ] **4.4.b Build it - tests should now PASS**
        - The page's own effect sends on anyone signed in, so a running start holds it, as `isLoggingIn` does for a
          password
        - The page's case in `text-size.spec.ts`. Then run `sign-in`, `sign-in-log-redirect` and `sign-up`

- [ ] **4.5 The account menu says how long the demo lasts — R27**

    **Goal:** From any page, a visitor can find out how long they have, and leave or stay for good.

    - [ ] **4.5.a Write tests**
        - `AccountControl.test.tsx`: "Demo", "D" and the name "Demo account" at both widths; the line as the menu's
          description, with 4.2's day; "Create account" and then "Sign out"; another account's menu unchanged
        - A menu case in `text-size.spec.ts`, with the profile answered by the test: the line wraps and the menu stays
          in the window at 320px
        - Expect tests to FAIL initially

    - [ ] **4.5.b Build it - tests should now PASS**
        - Run `phone-top-bar` and `phone-fold-holds`, which open the menu

- [ ] **4.6 Making an account keeps the demo, and signing in ends it — R13, R28**

    **Goal:** A visitor who likes the demo gets to a real account without losing the demo on the way.

    - [ ] **4.6.a Write tests**
        - `Register.test.tsx`, in a demo: a new account opens Home, still in the demo, with the form's message as a
          notice; a visitor who has moved on gets it where they are; the "Sign in" link signs the demo out and opens
          Sign in; with someone else signed in since, it loads the page afresh and leaves them signed in. Signed out,
          all of it is as today
        - `LoginEmailLinkDialogs.integration.test.tsx`: a verification link in a demo ends with "Email verified. Sign
          out of the demo to sign in."
        - `demo.spec.ts`: from the menu to a new account, Home still in the demo, and out by the form's link
        - Expect tests to FAIL initially

    - [ ] **4.6.b Build it - tests should now PASS**
        - The link and the menu's "Sign out" both go through 3.4's step
        - Run `sign-up.spec.ts`

- [ ] **4.7 A demo's end and its other tabs hold in a browser — R6, R13, R19, R20, R32**

    **Goal:** What Phase 3 built is seen working with real tabs, a real deletion and the real job's command.

    - Add the cases to `demo.spec.ts`, deleting demos with `delete_demos --all` through a helper like
      `list-order-account.ts`
    - A tab left on the Library opens Home with the message, and a reload shows none. So does a film page opened later
      with no other tab. With two tabs, the first refused shows it; the other, asking after that, loads afresh without
    - A page resting its pointer on a poster stays as it is. Pressing one whose details the browser doesn't have reloads
      it
    - A demo started over a password sign-in kept for another tab: that tab shows the demo after its next signed-in
      request
    - After a sign-out no tab shows the message. A demo's leftover tab leaves a newer sign-in alone
    - Show each case failing once with the part it covers taken out, since the code is already there

- [ ] **4.8 ADR-080 takes in what a visitor sees — R31**

    **Goal:** The two older records that say otherwise point to the one that now holds.

    - Add D18 to D20 to ADR-080
    - Set the status lines: ADR-052 is superseded in part (the agreement notice beside a demo's button) and ADR-067 in
      part (Sign out as the menu's only action)

### **Phase 5:** The texts are true, and a whole demo runs in each browser

_Exit criterion:_ `demo.spec.ts` passes in Chromium, WebKit and Firefox: a demo started from each place, used in two
tabs, left for an account, signed out and ended, with every page it reaches scanned.

- [ ] **5.1 The privacy policy and terms describe a demo — R29**

    **Goal:** Each sentence a visitor could hold the site to is true of what this branch does.

    - [ ] **5.1.a Add R29's statements,** each under the heading that covers it, in `PrivacyPolicy.tsx` and
      `TermsOfService.tsx`, with the effective date of the merge
        - Run `overlap` on both files first: other work changes the parts on sign-in and email
        - Extend `PrivacyPolicy.test.tsx` and `TermsOfService.test.tsx` as they check other statements

    - [ ] **5.1.b Check every statement against the code or setting behind it,** and record each pair here
        - Read the whole of both texts for a sentence that a demo makes untrue, such as what every account has, and
          signed-out Home's disclosure (`HomeBand`)

    - [ ] **5.1.c Checks:** `legal-pages.spec.ts`

- [ ] **5.2 The reference documents describe demos — R11, R31**

    **Goal:** Someone new can set the project up, and find how a demo signs in, without reading the code.

    - [ ] **5.2.a Setup and commands:** `store_demo_films` after `sync_blacklist` in the root `README.md`'s Quick Start
      and in the steps that reset the development database in `QUICK-REFERENCE.md`
        - The README's Details list the demo under "In development, for launch". It moves to "Built", and the movie page
          that shares its line keeps the status it has by then

    - [ ] **5.2.b Reference:** the authentication strategy (the mark, the start, an ended demo, the check before each
      request, a demo's sign-out); `TECHNICAL-OVERVIEW.md` where it lists the apps and what finds a still's aim, and
      `strategy-service-layer.md` where it lists the services; `demo.spec.ts` in the quick reference and the testing
      strategy, with how to clear the limiter's count on a stack that stays up, and what `seed_dev_data` now stores

- [ ] **5.3 Follow a whole demo in three browsers — R32**

    **Goal:** The visitor's whole path has been walked in every engine the site supports, on the code that will merge.

    - This is the check that proves the segment
    - `arc-offload node scripts/stack-check.mjs e2e e2e/demo.spec.ts`, then the same with `--browser=webkit` and with
      `--browser=firefox`, one at a time
    - Record what ran and the results here

### **Phase 6:** Verification

- [ ] **6.1 Verify the work** (load `archive-completed.md` § 1; criteria 19 and 20 are proven after the merge)
    - ADR-080 is set `Accepted` with its date, and the effective date of both texts is the merge's
    - `node scripts/worktree.mjs overlap` runs before the merge on `frontend/src/services/apiClient.ts`,
      `frontend/src/hooks/auth/useAuth.ts`, `infrastructure/deploy/maintenance.sh` and `infrastructure/deploy/README.md`

- [ ] **6.2 Prove criteria 19 and 20 on staging** (after the merge; load `archive-completed.md` § 9)
    - Reading the request log and the job's journal is work on staging by hand, so declare it first. Criterion 20 needs
      a demo left overnight, and a second visit from the same phone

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
- Sign-up allows 3 an hour from one address (`RegistrationThrottle`). `sign-up.spec.ts` uses one in CI's stack, so 4.6's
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

- [ ] 1. **One press.** `demo.spec.ts` passes: at 390px and 1280px wide, a signed-out visitor presses "Try the demo" on
  Home and, with no form between, sees "Welcome to the demo" over a Watchlist led by a Next Up film; rates a film, and
  moves another in Next Up; opens a film in a second tab and is signed in there; and after a reload finds both changes
  kept. (R4, R5, R21, R25, R26)
- [ ] 2. **From the other two places.** A start on a film page stays on it, with Watched in focus and the marks ready to
  use, in the panel and in the pop-up, which stays open. A start on Sign in, reached from the Library's link, opens the
  Library. (R22, R23, R25)
- [ ] 3. **The sample.** In a zone ahead of UTC and in one behind it, a new demo's Watchlist, Next Up, Favorites,
  Library, recent viewings and History match the Appendix, film by film, in its order and with its days. With the card
  of a film outside Next Up missing, the rest match and that film is absent. (R9, R10)
- [ ] 4. **Its own sign-in.** After five minutes and a renewal, a demo is still known as one and still remembered.
  Started over a password sign-in, a provider's session or another demo, that sign-in no longer works, and its tab shows
  the new demo once it next makes a signed-in request. A start that is refused leaves the earlier sign-in working. (R5,
  R6, R20)
- [ ] 5. **The limits.** The 21st start from an address within 24 hours, and a start with `DEMO_LIMIT` demos in the
  database or with it set to 0, answer 429, and each of the three places says "The demo is busy. Try again later." once,
  with no second notice. A start without a Next Up card answers 503 and leaves no account behind. A start while Redis is
  down answers 429 too, in the API's shape, and ends no one's sign-in. When the new demo's profile can't be read, the
  page says that the demo couldn't start, once, and nobody is left signed in, unless someone signed in from another tab
  meanwhile. (R4, R7, R24)
- [ ] 6. **Deleted on time.** With the clock one second before a demo's end, `delete_demos` leaves it; at its end, the
  user, its films, entries and changes are gone, and other accounts' are untouched. Until the command runs, a demo past
  its end still works. A demo that can't be deleted doesn't stop the rest, and the command fails, with that user's ID in
  neither its output nor its logs. `--all` leaves no demo. (R14, R15, R16)
- [ ] 7. **The nightly job.** `test_nightly.py` shows the deletion between the session cleanup and the card refresh, and
  its failure sending the alert. (R17)
- [ ] 8. **When it has ended.** With its demo deleted, a tab left on the Library opens Home with "Your demo has ended.
  You can start a new one.", and a reload no longer shows it. So does a film page opened after the deletion, in a
  browser with no other tab open. With two tabs on one deleted demo, the first refused shows the message, and the other
  then loads afresh signed out, without it. On Sign in with a verification link, on Create account and on the privacy
  policy, the visitor stays and can go on. After Sign out, no tab shows the message. (R13, R19)
- [ ] 9. **No tab left behind.** With two tabs on one remembered account, and with two on one demo, once the first tab's
  sign-in is cleared, the second sends nothing more as that person and loads afresh at its next request. Resting the
  pointer on a poster there neither sends a request nor reloads the page; pressing one the browser holds no details of
  does reload it. (R20)
- [ ] 10. **The words for the day.** On each day of a demo that starts just before 10:30 UTC, and one that starts just
  after, in three time zones, Home and the menu name the day R15 gives, and "later today" on that day and after it.
  (R15, R26, R27)
- [ ] 11. **Making an account.** From the menu, a visitor makes an account and is on Home, still in the demo, with the
  form's message. The verification link's notice says to sign out of the demo. The form's "Sign in" link ends the demo
  and opens Sign in. When someone has signed in from another tab since, that link and the menu's "Sign out" each load
  the page afresh and leave them signed in. (R13, R20, R27, R28)
- [ ] 12. **By keyboard and screen reader.** Each start and refusal can be made and heard without a mouse. A refusal
  leaves focus on the button, a start on Home or a film page moves it as R25 says, and the menu's line is read as it
  opens. The scans pass with no new baseline entry. At 12px and 24px text, at 320px wide, the hero, the note, the Sign
  in page and the menu keep their words inside the window. (R21 to R27)
- [ ] 13. **TMDB down.** With TMDB failing, `store_demo_films` names the films it missed and exits with success, and a
  demo starts on a seeded development database. (R11, R12)
- [ ] 14. **The texts.** The privacy policy and terms carry each statement of R29, and each is checked against the code
  or setting behind it. (R29)
- [ ] 15. **Operating it.** The admin's list filters demos out. The admin's list shows when each was made. The rollback
  steps are run on a local stack: with demos in it, the flag's migration reverses, no demo is left, and the version
  before this one signs in and saves. The guide skips the deletion where the migration never ran. (R18, R30)
- [ ] 16. **Documents.** R31's are up to date, and ADR-080 is accepted. (R31)
- [ ] 17. **Closed to anyone else.** `/api/token/` refuses a demo's username with any password. A password reset, and a
  first Google or GitHub sign-in, never reach one. An account named `demo-` something, made with the form, is no demo to
  the pages, the deletion or the admin's filter. (R1, R2, R3)
- [ ] 18. **The tests of R32** exist and pass, the browser spec once each in WebKit and Firefox too. (R32)

### Proven live

- [ ] 19. **On staging after the merge,** from a phone: a demo starts in one press, its films show their posters, and
  the film that leads Home shows its still, placed by its stored record, or at the usual place when that record found no
  subject. Five starts, taken from the request log, have a median under one second. (R4, R8, R11)
- [ ] 20. **On staging, the night a demo ends:** the job reports success, the admin's list no longer has the demo, and
  the phone's next visit to Home says that it has ended. (R16, R17, R19)
