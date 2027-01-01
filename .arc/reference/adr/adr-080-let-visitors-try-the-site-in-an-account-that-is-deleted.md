# ADR-080: Let Visitors Try the Site in an Account That Is Deleted

## Status

Accepted (2026-12-30); Supersedes ADR-052 in part (the notice where a visitor can create an account, beside the button
that starts a demo) and ADR-067 in part (Sign out as the menu's only action, in a demo's menu)

## Context

Most of what the site does sits behind an account: the Watchlist, the Library, History, ratings, reviews and the
signed-in Home. A visitor who wants to see it has to sign in with a provider, or register and verify an address, and
then meets an empty app. Someone looking at the site for two minutes does neither.

A demo has to show the signed-in app already full of films, in one press and with no form. It must not touch anyone
else's account or data, and since anyone can start one, demos can't be left to fill a small server's database. The site
runs one nightly job, which already clears expired sign-ins and refreshes the stored film cards.

### Alternatives considered

**What a demo is:**

- **One account that every visitor shares.** Nothing to make or delete, but visitors would see and overwrite each
  other's marks and reviews.
- **A read-only tour, or a demo kept in the browser.** Neither stores anything on the server, but each is a second
  version of the app's pages, to build and then keep in step with the first.
- **An account of the visitor's own, filled when it is made and deleted later (chosen).** Every page works in it as it
  does for anyone, with no code of its own.

**How the site knows one:**

- **A kind of username,** such as a prefix. Anyone can register a name, so a person's account could be deleted as a
  demo.
- **A flag on the account (chosen).**

**How it is signed in:**

- **A generated password, sent to the usual sign-in.** That refuses an account with no verified address. Making one up
  would let a password reset or a provider's sign-in match it.
- **A session, as a provider's sign-in has.** The pages would need a second way to tell that it is a demo's.
- **The two tokens of a password sign-in, issued by the server (chosen).** Renewal, other tabs and signing out then
  follow the rules that already exist
  ([ADR-040](adr-040-sign-in-with-a-header-token-and-a-refresh-cookie.md)).

**Where its films come from:**

- **TMDB, when a demo starts.** Every visitor would wait for TMDB, and a start would fail with it.
- **Cards stored by each deploy (chosen).**

**When it is deleted:**

- **By an hourly job.** A second job to watch, for a difference of hours.
- **When its visitor signs out.** Signing out would then delete data, and demos nobody signs out of would still need a
  job.
- **By the nightly job, once a day old (chosen).** The end is known from the start, so the site can name the day.

**Where it is offered:**

- **In the top bar, on every page.** A phone's has no room for it.
- **On Home, on a film page and on Sign in (chosen).** Those are where a signed-out visitor meets what they can't do
  yet.

**How its visitor learns how long it lasts:**

- **A banner on every page.** There would be something to look past, or to dismiss, on each one.
- **Home's greeting and the account menu (chosen).**

**How they move on to an account of their own:**

- **Sign the demo out as the sign-up form opens.** Someone who only looks at the form would lose the demo.
- **Let a sign-in take over a running demo.** The demo's other tabs and its cookie would each need rules of their own.
- **Making an account keeps the demo, and signing in ends it (chosen).**

## Decision

**A demo is an ordinary account with a flag.** `User.is_demo` is set only by the request that starts one. The account
has no address and an unusable password, so no reset, provider's sign-in or guessed password can reach it. The server
signs its visitor in by issuing the tokens itself. The profile carries `demo_ends_at`, which is null for any other
account, so one field says both that an account is a demo and when it ends.

**It starts with 36 films, dated back from the visitor's own today.** The rows are written directly, in the same
transaction as the account and its tokens. The services that save a visitor's changes would date everything now, and
fixed dates would grow old. Times are set around noon in the visitor's time zone, which keeps each on its own day in
every zone.

**Each deploy stores the films' cards** with `store_demo_films`, and so does a restore. A start reads only the database.
When TMDB fails on a film, the command names it and the deploy goes on. If the film has no card at all, a demo then
starts without it, unless it is one of the four in Next Up, which a demo's Home is built on: then no demo starts.

**Demos are limited twice.** An address can start 20 a day, which lets several people behind one address in. Each start
makes an account, so while starts can't be counted none is allowed. The site holds at most `DEMO_LIMIT` demos, 500
unless set, and setting it to 0 turns new ones off. A refused start makes nothing.

**The nightly job deletes each demo at the first 10:30 am UTC at least a day after it started.** One function gives that
time to the profile and to the deletion, so a demo never goes before the time its visitor was told. Nothing else checks
it: a demo works until it is deleted. The user is locked in full before its films are, so a save under way finishes and
is deleted too, or fails.

**A demo that can't be deleted fails the job.** The others are still deleted, and the alert comes that night and every
night until the deletion succeeds. The job's output says how many are left and the types of the errors, and names no
account, since it is sent to the monitoring service.

**A rollback to a version without demos deletes every demo first.** That version has no way to delete them, so they
would stay for good.

**It is offered in three places.** "Try the demo" is signed-out Home's one solid button, ahead of "Create account". A
film page offers it in the note that a signed-out visitor's press on a mark brings up, and Sign in under its link to
create an account. While the demo is made, the place that was pressed says so: the button itself, or on Home the line
under it. A refusal is said once, in the same place. No agreement notice stands beside it, as one does where an account
is created: a demo asks for no personal details, and the terms, which cover any use of the site, are linked with the
privacy policy from every page's footer.

**Its visitor is told the day it ends, twice.** Home greets a demo as one, with the day, on arrival only. From any page,
the account menu opens with the same day and says that signing out ends the demo now. The menu then has two actions,
"Create account" and "Sign out". Other accounts' menus keep the one.

**Making an account leaves the demo running, and signing in ends it.** The sign-up form opens in a demo, and the new
account is made beside it. Its address has to be verified before it can sign in, so until then the visitor goes on in
the demo. The form's "Sign in" link signs the demo out first, and nothing moves from the demo to the account.

## Consequences

### Positive

- A visitor is in the full app after one press, and what they see there is the app itself.
- A new page or feature works in a demo without more work.
- A demo's data has a known end, and one that outlasts it raises an alert.
- Demos can be turned off by changing a setting and deploying the running version again.

### Negative

- Demos are rows among people's accounts. A count of people has to leave them out, which the admin's filter does.
- On a night a demo can't be deleted, the film cards aren't refreshed.
- The job's hour is written in two places, the server's timer and the code that works out a demo's end. If only the
  timer moves, demos outlast the time their visitors were told.
- While Redis, which counts the requests, is down, no demo starts. Password sign-in and registering stop then too.
- A rollback that crosses this change has one more step, and ends every demo early.
- The films age. One that TMDB removes keeps its stored card, and the nightly check reports it until the demo has
  another film in its place and the old card is deleted.

### Risks

- The two limits are guesses until there is traffic to judge by. Many visitors behind one address could meet the first,
  and a busy day the second.
