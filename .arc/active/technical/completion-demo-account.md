# Completion: Demo Account

**Completed**: 2026-12-30
**Branch**: technical/demo-account
**Category**: Technical
**Context**: Let a visitor see the signed-in app before launch without making an account, where they would otherwise meet
a form, an email to verify and then an empty app.

## Summary

A visitor presses "Try the demo" on Home, on a film page or on Sign in, and is in an account of their own that already
holds up to 36 films, those whose cards the site has, with ratings, viewings, reviews and a ranked Next Up. They can use
everything in it, in any tab. The account and all it holds are deleted at the first nightly job at least a day after it
started, and the site says so before and after.

## Key Deliverables

- **The start:** one request makes the account, fills it and signs it in, or leaves everything as it was
  (`backend/apps/demo/`, `POST /api/demo/`). On a local stack five starts had a median of 623 ms.
- **The limits:** 20 starts a day from one address, and 500 demos at once (`DEMO_LIMIT`, where 0 turns demos off). While
  Redis can't count, a start is refused.
- **The end:** `delete_demos` runs in the nightly job, before the card refresh. A demo that can't be deleted doesn't hold
  up the others, and the job raises its alert. One function gives the end to the pages and to the job (`demo_end.py`).
- **The sample's cards:** `store_demo_films` fetches them at each deploy, so no visitor waits for TMDB, and
  `seed_dev_data` gives a development database enough of them to start demos.
- **The pages:** the button on Home, in a film's controls and on Sign in; Home's greeting, which names the last day; the
  account menu, with "Create account" and how long the demo lasts; and Home's message once a demo has ended.
- **A page whose sign-in is gone:** for every password sign-in, a tab that shows someone who is no longer signed in
  there sends nothing more as them and loads afresh at its next request. A provider's session leaves nothing to check in
  the browser, so there the server refuses instead. A demo's sign-out ends the demo alone.
- **Running it:** a flag, a date and a filter in the admin's user list, and steps in the deployment guide for turning
  demos off, for a failed night, for a restore, and for a rollback, which deletes demos first.
- **Texts and records:** the privacy policy and terms; ADR-080, dated amendments to ADR-040, and ADR-052 and ADR-067
  superseded in part; and the setup, authentication and testing documents.
- **Tests:** `demo.spec.ts` follows a visitor from each of the three places, by touch and by keyboard, through a second
  tab, a new account, signing out and a deletion.

## Implementation Highlights

- A demo is an ordinary account with a flag, so everything that works for an account works in it, and only what must
  differ asks about the flag. Nothing reads the username, which anyone can choose.
- The token carries the mark, and the profile carries the end. Code that has only a token, such as the answer to a
  refused renewal, can still tell a demo from anyone else.
- A start ends the browser's earlier sign-in last, once the demo is stored, so a start that fails costs nothing.
- After a start the page isn't cleared. It showed nobody, so it stays drawn while it is read again, which is how a film's
  controls stay open and go on to work. A first read still under way has to be cancelled, or its answer would be kept.
- Whether a demo is being made belongs with the sign-in, not with the button. A visitor can follow a link before the
  answer comes, and each page's own button then knew nothing of it.
- An ended demo opens Home from three places: a refused request, the first read of the session and the idle check. All
  three ask one function, which leaves the visitor alone on the sign-in forms and the legal pages.
- A message that repeats is heard only if the earlier one has gone. Each place takes its last refusal away as the next
  start begins.
- An element with `role="status"` that arrives with its words in it may never be read out. The film page's notes go
  through the app's one announcer instead, which waits a moment before it speaks, so word of a start is taken back when
  the start ends.
- Playwright scrolls the page to press something a notice covers, and a scroll closes the menus here. A test that opens
  a menu waits for the notice to go first.
- Playwright's WebKit fires no click after a tap whose `pointerdown` was cancelled, as a star's is.

## Related Documentation

- Draft: `draft-demo-account.md`
- PRD: `prd-demo-account.md`
- Tasks: `tasks-demo-account.md`
- ADR-080: the demo account

## Follow-Up Work

- Criteria 19 and 20, on staging after the merge: a start from a phone with its pictures and its time in the request log,
  a star rated by a tap, and the night the demo ends.
- Two browser tests reach a time limit on a slow machine, `failed-sign-out.spec.ts` and the 404 page's largest text in
  `text-size.spec.ts`. They get room in later work on tests alone.
- Two small finds outside this work are captured: the users app's name in the technical overview, and a message on Sign
  in that nothing shows.
- No screen reader has been tried. What is announced was checked in the markup and in Chromium's accessibility tree.
- Left as they are: what someone types in a form as their demo ends can be lost when the page loads afresh; a start whose
  profile fails while another tab signs out can end without its message; and a form used in a fresh tab before the
  profile arrives doesn't know yet that it is in a demo.
