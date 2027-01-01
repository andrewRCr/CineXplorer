# Review Log: loading-and-footer

## Design review, pass 1 (2026-12-26)

- **Stage and artifact:** the design draft, before its capture commit.
- **Rubric:** draft readiness, design proportionality, design audit and source grounding.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 1 critical, 9 major, 10 minor; none unsupported. The reviewer graded 6, 13 and 1. Graded
  down to major: the shared request limit, the early request's silence, and the film page's code. Graded down to minor:
  a still that fails, a long credit, the hero's still and title, the poster's time target, biography links, the early
  request's costs, the wordmark with large text, a late font, and the spinner on the way back from Google or GitHub.
- **Shared causes:** rules written for named components in place of every page that can wait (F1, F4, F5, F6, F7); the
  early request sharing the press's own path (F2, F3, F16); promises made without their exceptions (F11 to F14, F17 to
  F19).
- **Dispositions:** 20 fixes, approved and made. New design: F1 (a waiting page stands at its top), F2 (early requests
  have a counter of their own), F3 (they are silent, and a press takes over), F4 (the film page's code comes ahead of
  time), F6 (the bar waits a second at most), F8 (short palette names). The rest are local corrections.
- **Corrections made with them:** an early request asks only for a film the browser holds no copy of, since a failed
  refresh of an old copy would open the error page on the next press; it doesn't reload the page when someone else has
  signed in; the tablet's credit room grows with the text as the phone's does; a person's page and a film opened from an
  address show their Back link while they wait; what may still move is listed in one place; a returning grid no longer
  waits at the end of its placeholders; the most films an account or an address can read a minute is stated (90); the
  spinner rule covers a page's own wait and leaves the small spinners inside pages.
- **Stop reason:** none yet; material fixes withhold convergence.
- **Elapsed:** 18 minutes.

## Design review, fix check, round 1 since pass 1 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** 13 of pass 1's 20 fixes resolved, 7 partly.
- **Findings by verified grade:** 2 major, 7 minor; none unsupported. The reviewer graded 8 and 1. Graded down to minor: the
  server's shared capacity, a press during a failing background download, a saved card's old pictures, the request
  totals, focus on a return, and "Search again".
- **Shared cause:** the early request's rules, where pass 1's fixes added most (F1, F2, F3, F6).
- **Dispositions:** 9 fixes, approved and made, all local corrections. Made with them: a noted still that fails keeps its
  room until the details are in.
- **Elapsed:** 8 minutes.

## Design review, fix check, round 2 since pass 1 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since round 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** of round 1's 9 fixes, 4 resolved (F1, F3, F7, F9) and 5 partly, by the report's numbers.
- **Findings by verified grade:** 1 major, 5 minor; none unsupported. The reviewer graded 4 and 2. Graded down to minor: the
  retry count, ADR-064's limit, and a newly found still that then fails to load.
- **Recurring cause:** fetching the film page's code in the background, in pass 1 (F4), round 1 (F4) and here (F1).
- **Dispositions:** 5 fixes, approved and made; 1 won't fix (a card saved with no still, whose film has gained one that then
  fails to load). New design: F1, the film page's code ships with the app, which removes the background fetch and its
  exceptions.
- **Elapsed:** 6 minutes.

## Design review, fix check, round 3 since pass 1 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since round 2.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 4 minor; none unsupported. The reviewer graded 3 major and 1 minor. Graded down: a retry
  that waits in a hidden tab, a browser test that holds back the film page's code, and limits while the counter is down.
- **Dispositions:** 2 fixes, approved and made; 2 won't fix (the hidden tab, and the counter, which every limit on the site
  shares). Made with them: the browser's tab names the film from the start.
- **Stop reason for the rounds:** converged; nothing material left.
- **Elapsed:** 5 minutes.

## Design review, pass 2, limit reached (2026-12-26)

- **Rubric:** draft readiness, design proportionality, design audit and source grounding, over the whole draft.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 5 major, 11 minor; none unsupported. The reviewer graded 2 critical, 13 and 1. Both
  criticals were graded down to minor: a deep return to Explore that shows the footer as today, and an old address that
  forwards to Home.
- **Shared causes across both passes:** promises with no stated conditions (F2, F6, F10, F11 and F13 here; F11 to F14, F17
  and F18 in pass 1); waiting states D1's list missed (F1, F7 and F8 here; F7 in pass 1).
- **Dispositions:** 16 fixes, approved and made. New design: F2, which states once when "nothing moves" holds and that
  nothing is built to prevent the rest. The rest are local corrections.
- **Corrections made with them:** a film with no still whose link couldn't say so is one of the ordinary exceptions; the
  inbox's note on Home and the browser's Back says what happens today.
- **Stop reason:** the limit was reached. A fix check follows, with no further pass.
- **Elapsed:** 19 minutes.

## Design review, fix check, round 1 since pass 2 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 2.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** 11 of pass 2's 16 fixes resolved, 5 partly.
- **Findings by verified grade:** 8 minor; none unsupported. The reviewer graded 5 major and 3 minor. Graded down, since each
  corrects the draft's wording and changes nothing that is built or only a line of it: a card's title that isn't a link, the
  grids a deep return covers, a blank search's redirect, and two gaps in when "nothing moves" holds.
- **Dispositions:** 7 fixes, approved and made; 1 won't fix (repeat work after a still that failed). "Nothing moves" is now
  checked on named cases in place of listed conditions.
- **Stop reason:** converged; the limit on full passes was reached.
- **Author's reread:** the poster's travel is said in a clearer order, and the forecast goes from about 1,500 to about 1,700
  changed lines, for the work the reviews added.
- **Elapsed:** 7 minutes.

## PRD review, pass 1 (2026-12-26)

- **Stage and artifact:** the PRD, before its commit.
- **Rubric:** design proportionality, design audit, and spec review with source grounding, at the detailed form.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 2 major, 9 minor; none unsupported. The reviewer graded 1 critical, 9 and 1. Graded down
  to minor: the footer on the redirect to sign in, the person's Back link, a failed picture, the overlay's loading
  status, the breakpoints' units, a missing film, the development links' row, and the limit while the counter is down.
- **Shared causes:** lists called complete that weren't (the redirects, the film links, the picture fallbacks), and
  conditions the draft had that the PRD left out or stated against each other (signed-in Home, the shift on Back).
- **Dispositions:** 10 fixes, approved and made, all local corrections; 1 won't fix (the counter, as in the design review).
- **Stop reason:** none yet; material fixes withhold convergence.
- **Elapsed:** 9 minutes.

## PRD review, fix check, round 1 since pass 1 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** 4 of pass 1's 10 fixes resolved, 6 partly.
- **Findings by verified grade:** 1 major, 6 minor; none unsupported. The reviewer graded 3 and 4. Graded down to minor: the
  Back link's two rules, and the placeholders a failed picture can use.
- **Shared cause:** pass 1's fixes were made where the finding pointed and not carried through to every line that states
  the same rule.
- **Dispositions:** 7 fixes, approved and made, all local corrections. Made with them: the five places that already handle a
  failed picture keep what they do, since Home's large card keeps its size when its still fails (ADR-062).
- **Elapsed:** 5 minutes.

## PRD review, fix check, round 2 since pass 1 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since round 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** 6 of round 1's 7 fixes resolved, 1 partly.
- **Findings by verified grade:** 1 major, 2 minor; none unsupported. The reviewer graded 2 and 1. Graded down to minor: the
  pages the layout-shift check leaves out.
- **Recurring cause:** the layout-shift criterion, in pass 1 (F2), round 1 (F1) and here (F1, F2). It is now stated by rule
  and refers to criterion 1's pages in place of a list of its own.
- **Dispositions:** 3 fixes, approved and made, all local corrections. The last full pass reads them; no third fix check.
- **Elapsed:** 4 minutes.

## PRD review, pass 2, limit reached (2026-12-26)

- **Rubric:** design proportionality, design audit, and spec review with source grounding, at the detailed form.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 2 major, 11 minor; none unsupported. The reviewer graded 10 and 3. Graded down to minor: a
  connection lost as the app starts, Home's code after the sign-in, the poster's travel, timings on films already read,
  the test line that asks for spinners everywhere, the tests that expect loading words at once, the footer between
  pages, and the footer on staging.
- **Shared cause:** conditions and exceptions the draft states that were dropped or loosened in turning it into
  requirements (F4, F9, F10 in the report), as in pass 1 (F2, F4), and checks whose set-up wasn't said (F5, F6, F7).
- **Dispositions:** 12 fixes, approved and made; 1 won't fix (a connection lost between the app's code arriving and its
  first read). New design: F2, one clock for a page's whole wait, with its words said through the site's live region. The
  rest are local corrections. Made with them: the spinner has no status of its own, so it isn't said twice.
- **Stop reason:** the limit was reached. A fix check follows, with no further pass.
- **Elapsed:** 10 minutes.

## PRD review, fix check, round 1 since pass 2 (2026-12-26)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 2.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 8 minor; none unsupported. The reviewer graded 5 major and 3 minor. Graded down, since the
  requirements were already clear and what was missing is how a check is set up: details that arrive while the poster
  travels, the previous page's footer, the tests' shared instruction, which request brought the text, and a loading
  message said a moment late.
- **Dispositions:** 7 fixes, approved and made, all wording; 1 won't fix (a loading message said within a tenth of a second
  of the page's arrival, which would need cancelling in the site's announcer).
- **Stop reason:** converged; the limit on full passes was reached.
- **Author's reread:** the settled PRD agrees with itself and with the draft. Its forecast is about 3,500 changed lines, where
  the draft said about 1,700: the draft left out the documents and counted too few tests.
- **Elapsed:** 4 minutes.

## Task-list review, pass 1 (2026-12-28)

- **Rubric:** task audit at full depth, with source grounding.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 3 major, 7 minor; none unsupported. The reviewer graded 9 and 1. Graded down to minor,
  since each is a small correction the build's own checks would show at once, or costs a fade too many or too few: which
  copy of a picture was shown, the footer's specs, the legal pages' font tests, the hero's tests, the top bar's tests,
  and a film's heading before its details.
- **Shared cause:** existing tests and helpers that a change reaches, which the tasks didn't name (F2, F4, F5, F6, F8,
  F9 in the report). Behavior of the development build and of an offline read was the rest.
- **Dispositions:** 10 fixes, approved and made. New design: F1, a request made before its page exists leaves the query's
  cancel signal alone; and F3, a picture is remembered by the address the browser drew. The rest are local corrections.
  Made with them: the list's lines on a fix that has since merged to `main`.
- **Elapsed:** 13 minutes.

## Task-list review, fix check, round 1 since pass 1 (2026-12-28)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** 8 of pass 1's 10 fixes resolved, 2 partly.
- **Findings by verified grade:** 1 major, 6 minor; none unsupported. The reviewer graded 5 and 2. Graded down to minor: the
  scan of the lists, a lazily loaded picture in Firefox, and two sets of existing tests.
- **Shared cause:** as in pass 1, existing tests the tasks didn't name (F4, F5, F6 in the report). A note in the list now says
  how to treat one that isn't named, so the reviews needn't find each. The major one, a phone in WebKit that downloads
  the hero's largest still as well, was there before pass 1 and missed by it.
- **Dispositions:** 7 fixes, approved and made, all local corrections. The last full pass reads them; no second fix check.
- **Elapsed:** 11 minutes.

## Task-list review, pass 2, limit reached (2026-12-28)

- **Rubric:** task audit at full depth, with source grounding.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 1 major, 7 minor; 1 not supported. The reviewer graded 8 and 1. Graded down to minor: a lost
  connection after a first save, an early request made offline, a poster TMDB has changed, the missing check that a
  waiting page stays still, the count of requests for Home's film, and the results text's fade.
- **Shared cause:** none across the set. The major one was caused by round 1's fix for the hero's still, which had been tried
  at a phone's size only. Its replacement was tried at nine sizes and densities in three browsers.
- **Dispositions:** 7 fixes, approved and made; 1 won't fix (Home keeps its page for an account with nothing saved until it
  next opens, after a first save and a connection lost before it opens); 1 not supported (an empty Library's message
  while another sort loads stays true). New design: F1, the hero's image chooses by width and density through `sizes`.
- **Stop reason:** the limit was reached. One fix check follows, with no further pass.
- **Elapsed:** 16 minutes.

## Task-list review, fix check, round 1 since pass 2 (2026-12-28)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 2.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 6 minor; none unsupported. The reviewer graded 4 major and 2 minor. Graded down, since each
  is one number or a test's set-up: the hero's still above 4x density, a check that ran before the bar's fix, a film
  opened from a thumbnail, and the offline test.
- **Dispositions:** 6 fixes, approved and made, all local corrections. The hero's image was tried again in three browsers, up
  to 15x density.
- **Stop reason:** converged; the limit on full passes was reached.
- **Author's reread:** the settled list agrees with itself and with the PRD. One sentence was reworded.
- **Elapsed:** 9 minutes.

## PRD amendment, back to top over the footer (2026-12-29)

- **Artifact:** R43, D12 and criterion 24, with task 1.4. A contained change.
- **Author's checks:** the amendment read against the requirements and ADRs it touches, and its readiness; ready, with its
  decision recorded in ADR-082.
- **Independent pass:** offered and declined, since the verification pass that follows covers the rule and its code.

## PRD amendment, notices over the footer on every page (2026-12-29)

- **Artifact:** R43, R40, D12 and criterion 26 (first written as 25), with task 1.5 and ADR-082. It adds a rule, so it changes design.
- **Author's checks:** made after the commit, not before it as they should have been. The amendment was read against the
  requirements it touches and ADR-068, ADR-073 and ADR-082, and against the code; its decision is recorded in ADR-082. One
  mismatch, settled by replacing criterion 25 with 26: it named an Explore result too short for back to top at 390px, and
  none is, since the page always scrolls far enough on a phone to show the button.
- **Independent pass:** recommended and approved, in one call with the fix check of the code review's pass 1.

## Criteria verification, pass 1 (2026-12-29)

- **Rubric:** the Success Criteria over the whole branch, with the criterion marks removed.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 1 major, 3 minor; 1 not supported. The reviewer graded 3 major and 2 minor. Graded down to
  minor: a larger poster that fails after a zoom, and a film picked in search while it loads.
- **Shared cause:** none across the set.
- **Dispositions:** 2 fixes, approved and made, neither to the site's code: the tap cases behind criterion 11 now count a
  tap only while the title or the bar is moving, and R43 says where a notice stands in a window too short for it. 2 won't
  fix: a larger poster that fails after a zoom or a move to a sharper screen takes the smaller one with it until the page
  is reloaded (unusual, and the same before this work); a film opened from its address and picked again in search while it
  loads waits for its title (contrived). 1 not supported: Explore's first results share the page's own fade.
- **Checks after the fixes:** 20 taps in 20 on the page and on the bottom bar in Chromium, WebKit and Firefox, and both cases
  fail with every tap made late.
- **Elapsed:** 21 minutes.

## Criteria verification, fix check, round 1 since pass 1 (2026-12-29)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 3 minor; none unsupported. The reviewer graded 1 major and 2 minor. Graded down: the note
  under criterion 11, whose runs exist and weren't in the reviewer's brief.
- **Dispositions:** 2 fixes, approved and made, both wording: criterion 11's note gives the result and how it was run, and
  R43 and ADR-082 say that a notice's gap shrinks before it stands over the button. 1 won't fix: the tap cases would count
  another movement of the bottom bar as its slide (contrived, since the slide is the only one it has).
- **Stop reason:** converged.
- **Elapsed:** 49 minutes, much of it waiting for a test machine.

## Code review, the author's own read (2026-12-29)

- **Rubric:** implementation audit, over the whole branch: the site's code, the tests and the changed documents.
- **Runner:** the author, not independent. The independent pass follows.
- **Findings by verified grade:** 1 major, 2 minor.
- **Dispositions:** 1 fix, approved and made: back to top kept its place on the document, so every frame of a scroll
  restyled the whole page. It is on the notices' own group now. A frame at the end of Explore, with a notice up and the
  processor slowed four times, takes 3.6 ms to style where it took 15.1 ms. 1 deferred: `page-opening.spec.ts` and
  `MovieCardTitle.test.tsx` join the inbox's item on splitting long test files. 1 won't fix: each font's own README, as
  its maker ships it, lists files this repository doesn't hold, and `SUBSETS.md` beside it says what is there.
- **Checks after the fix:** a new test fails without it. The end of Explore passes in Chromium, WebKit and Firefox.

## Code review, pass 1 (2026-12-29)

- **Rubric:** implementation audit over the whole branch, after `main` was merged in: coherence, correctness, scope, trust
  and compatibility, verification quality, and the repository's own rules.
- **Runner:** independent, in local sessions of another model on throwaway copies. Five each read one part of the change, so
  that every changed file had one reader. A sixth then read the seams, the documents and the whole. Counted as one pass.
- **Findings by verified grade:** 2 major, 18 minor; none unsupported. The last reviewer graded 1 critical, 4 major and 15
  minor. Graded down: the notice over the footer's controls, from critical to major, since a notice goes by itself after a
  few seconds; and three to minor that need a press within a quarter of a second, a very short window, or a read that
  failed before. Graded up to major: posters that shrink in the search suggestions, since every long credit shows it.
- **Shared cause:** back to top's rule, added late, covered Explore alone, though the footer's new place for its buttons put
  them under notices on every page. The test gaps share one cause: a check that reads less than its name says.
- **Dispositions:** 18 fixes, approved and made; 2 won't fix.
    - New design: routine notices stand above the footer on every page. The PRD's R43 is amended for it, with a new criterion
      25, and ADR-082 holds the decision.
    - One fix is narrower than the reviewer's. A picture replacing another now waits until the browser has it again. The
      reviewer asked that of every picture, which would hide one for a frame each time its page is returned to.
    - One is timed. A second copy of a picture fades in if it loads while the first copy's fade still runs. One that loads
      later, such as a photo further along a row, shows at once, as any picture already shown does.
    - One took the other form it was approved in. A waiting page's Back link fades in by itself, where fading the whole page
      would have run twice on every page that waits.
    - Won't fix: a sign-out in another tab that brings an out-of-date title back while the film is read again (contrived), and
      layout tests that count fades without reading their opacity, which the browser spec reads.
- **Checks after the fixes:** each new or changed test was seen to fail with its fault put back, but for the lists' stand-in
  films, which changed data alone. The whole component, backend and Chromium suites ran on the fixed code, and
  the touched browser specs in WebKit and Firefox too. They found one fault in the new design: above a footer that ends
  on part of a pixel, a notice's button took a press on the last row of its text. Notices keep to whole pixels now, with
  a test for it; the press-area spec fails every time without that and passes every time with it. After it, the specs on
  notices, the footer and the film page ran again, not the whole suites. One browser spec had to allow for a still that
  waits under its replacement.
- **A case added after the fixes:** a notice on a page that fits its window, where no scroll ever reports the footer's place.

## Code review, fix check, round 1 since pass 1 (2026-12-30)

- **Rubric:** closure, grounding, propagation and new failure over the 18 fixes; and, in the same call, the independent pass over
  the PRD amendment on notices: proportionality, design audit, specification review and the task audit's grounding floor.
- **Runner:** independent, one local session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 8 minor; none unsupported. The reviewer graded 1 major and 7 minor. Graded down: a notice too low
  once the footer wraps, which needs a narrow phone, a page that fits its window and a change of palette on it.
- **The amendment:** holds on all four rubrics. Its only finding was the task's wording, which left out the rule's exceptions.
- **Shared cause:** the one from pass 1, a check that reads less than its name says, behind two of the eight.
- **Dispositions:** 6 fixes, approved and made; 2 won't fix.
    - Fixed: the footer's own size moves the notice; the list checks fail if the placeholders go before the first film; saved films'
      stand-ins follow the API; two guides and the task corrected, with an unused waiting state removed from the detail page.
    - Won't fix: three copies of one picture arriving within its fade while the first goes, where one shows at once (contrived), and
      the app fallback's test not reading what a screen reader is told, which the component's own test does.
- **Checks after the fixes:** the notice's case and all 20 list cases fail with their faults put back, and pass in Chromium,
  WebKit and Firefox.
- **Stop reason:** converged. No further fix check, since each fix is small and a complete pass follows.
- **Elapsed:** 14 minutes.

## Code review, pass 2 (2026-12-30)

- **Rubric:** implementation audit over the whole branch, after the fixes of pass 1 and its fix check and another merge of
  `main`: coherence, correctness, scope, trust and compatibility, verification quality, and the repository's own rules.
- **Runner:** independent, in local sessions of another model on throwaway copies: five parts and a last reader over the
  seams, the documents and the whole, as in pass 1. Counted as one pass.
- **Findings by verified grade:** 2 major, 15 minor; none unsupported. The reviewers graded 2 critical, 4 major and 11 minor.
  Graded down to major: a film's poster, on its way to its place, taking a press meant for a credit, which needs the
  details to be in the browser already and a press within a quarter of a second. It stays major because criterion 11
  promises that press. Graded down to minor: filters under the bottom bar during a page's fade in a short window, back to
  top reached by keyboard in a very short one, the top bar's wait starting over after the sign-in pages, and a film gone
  from TMDB.
- **Shared causes:** both majors are siblings of pass 1's: the traveling poster over Back, and a notice over the footer's
  buttons. Two causes run through pass 1, its fix check and this pass, in the tests alone: checks that leave out the very
  frames that would show the fault, and stand-in answers the server would never send. Earlier fixes covered the places
  named, so this time every frame check in `page-opening.spec.ts` was gone through, and the saved and empty lists in every
  test this work changed.
- **Dispositions:** 13 fixes, approved and made; 4 won't fix.
    - Fixed in the site: the poster takes no presses on its way; the footer's palette menu tells the notices its place, as a
      film's pop-up does; the bottom bar leaves presses to filters that cover it; keyboard focus brings back to top out from
      under the bars; the top bar's wait is the visit's, whatever is drawn afresh; a missing poster's placeholder fades in
      with the details.
    - Fixed in the tests and documents: private lists are held to a placeholder inside their box; a film's parts have to be
      in every frame from its first; saved lists, empty lists, browse items and film details answer as the server does; the
      layout guide gives the notices' 12px with its exceptions; comments' final periods.
    - Won't fix: a film gone from TMDB that shows again when a third read fails another way (contrived); two posters failing
      one after the other and leaving an empty box (contrived); Home's credit ahead of a still the browser has dropped,
      seen in a component test alone; and loading words said as a page becomes ready at just over a second, as R3 has it.
- **Checks after the fixes:** each fix's test was seen to fail on the code before it, and each strengthened check with a fault
  put back: an empty placeholder box, a part missing for one frame, a queued film asked for twice, a placeholder that fades
  twice. The corrected stand-ins changed data alone. A tap on a credit under the traveling poster lands 60 of 60, 20 in each of
  Chromium, WebKit and Firefox. The component tests, both changed browser specs in all three browsers and their nearest
  neighbors passed. The whole browser suite is left to CI, as this repository now does after a unit's verification.
- **Found while checking, all in the tests:** a card's placeholder hides what it holds, so its box is what a check can see; the
  sign-in page's own spinner had been taken for the last page's, still up as the address changed; and a click that a browser
  tool retries can scroll the page, so the palette is pressed where it stands.
- **Trend:** 2 majors in pass 1, none in its fix check, 2 in this pass. A third complete pass follows the check of these fixes.

## Code review, fix check, round 1 since pass 2 (2026-12-30)

- **Rubric:** closure, grounding, propagation and new failure over the 13 fixes and the merge of `main` after them.
- **Runner:** independent, one local session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 7 minor; none unsupported. The reviewer graded 1 major and 6 minor. Graded down: a notice over the
  footer's open palette menu once the window gets shorter, which needs a resize or a turned phone in the few seconds that both are up.
- **Closure:** 6 of the 13 resolved, 7 in part. These findings are what was left of the seven.
- **Shared causes:** the two from pass 2, in the tests alone and minor: a check that passes with the thing not showing (two
  findings), and stand-in answers the server would never send (one).
- **Dispositions:** 5 fixes, approved and made; 2 won't fix.
    - Fixed: the palette menu is watched where its place is set, as a film's pop-up is; both helpers for the lists' and History's
      placeholders need every one to be visible; a Library test's Favorites and films come from one set of records, through the
      server's own filters; the PRD's R6 and a task's note say what is built.
    - Won't fix: the placeholder of a film that has just lost its poster slides in from its card, where it could fade (unusual); and
      no check reads whether a style has made a film's poster transparent in place, since a fade on it fails the same case.
- **Checks after the fixes:** the new resize case fails 10 of 10 on the code before the fix. Its first two forms didn't: a menu or a
  notice still arriving has the menu measured again as its motion ends, which hid the fault, so the case lets both arrive first. With
  every placeholder hidden, 11 component tests fail. With the fixes, the resize case passes 10 of 10 in each of Chromium, WebKit and
  Firefox, and the rest of the footer spec and the whole component suite pass. The corrected stand-ins changed data alone.
- **Stop reason:** converged. No further fix check, since each fix is small and a complete pass follows.
- **Elapsed:** 15 minutes.

## Code review, pass 3 (2026-12-30)

- **Rubric:** implementation audit over the whole branch, after the fixes of pass 2 and its fix check and another merge of
  `main`: the dimensions of passes 1 and 2.
- **Runner:** independent, in local sessions of another model on throwaway copies: five parts and a last reader over the seams,
  the documents and the whole. Counted as one pass.
- **Findings by verified grade:** 3 major, 10 minor; none unsupported. The reviewers graded 2 critical, 1 major and 10 minor. Graded
  down to major: a tap on a visible link of the bottom bar that opened a film behind it, which needs the open filters to end within
  the bar's height; and a watched film's row that grew by up to 72px as its poster came.
- **Shared causes:** one layer over another, or taking its press, for the third look with a material finding: a link of the bottom
  bar under open filters, which the fix of pass 2 had made, and a waiting page's spinner behind that bar on a phone held sideways.
  The rule was in the PRD already, so what was missing was a check at every size. Every page and every waiting page was read at 15
  window sizes for siblings, 16 of them in all; the two faults showed at four and six sizes, and nothing else of the kind did.
  Notices, menus, dialogs and the traveling poster weren't in that reading, and have specs of their own.
- **Dispositions:** 11 fixes, approved and made; 2 won't fix.
    - Fixed in the site: the bottom bar is cut to what open filters leave showing, for drawing and presses both; a watched film's
      poster keeps its room whether or not it was rated; a waiting page's spinner stays between the bars, with the PRD amended to say
      where a film's stands and which limit stays; what surrounds a person's wait fades in as the page's code comes.
    - Fixed in the tests: placeholders and missing posters have to be visible, not only present; the poster's overlap with the top
      bar is read by presses it takes; the title, the poster and the top bar's parts are compared by their whole boxes; a person's
      wait is said once; two stand-in answers agree with the server.
    - Won't fix: a poster that travels twice when a read fails and another tab signs out while the error shows (contrived); and a
      first ordinary request that waits for a tab to be looked at again (unusual, and the page loads on return).
- **Checks after the fixes:** each fix's new cases failed on the code before it: 12 browser cases and 6 component tests, each for its
  own reason. Each strengthened check failed with a fault put back: a muted wait, hidden placeholders, posters and lettering, a poster
  over the top bar, a title that moves as the details arrive, and a wordmark that shrinks. The corrected stand-ins changed data alone.
  With the fixes, 6,068 component tests and both changed browser specs passed in Chromium, and the changed cases in WebKit and Firefox.
  Layout shift was measured again with films watched without a rating and every picture held back until the page's fade is over, since
  the score had missed a row that grew while the page was fading in: 0.0152 on opening Home before the fix and 0 after it, and at most
  0.0075 on any case. The whole browser suite is left to CI.
- **Found while checking, in the tests:** in WebKit an older case for the links under open filters failed in up to half its runs, and on
  `main`'s code too. Its helper put focus on a body that could hold it only for a moment. With a frame drawn before the key it failed 10
  of 10, and it passes 10 of 10 now that the body keeps the focus until it is left.
- **Trend:** majors by complete pass: 2, 2, 3. Neither pass 1's nor pass 2's fix check found one. The Owner decided to go on: an
  independent check of these fixes, then a fourth complete pass if it is clean.

## Code review, fix check, round 1 since pass 3 (2026-12-30)

- **Scope:** pass 3's 11 fixes, the test helper corrected beside them, and the merge of `main` after them.
- **Runner:** independent, in a local session of another model on a throwaway copy.
- **Findings by verified grade:** 1 major, 8 minor; none unsupported. The reviewer graded 3 major and 6 minor. Graded down: two documents
  that said too widely what the browser's layout-shift score leaves out, whose numbers stand; and a new test that could measure another
  row's links.
- **Material finding:** a film opened from a link had its spinner out of sight on every phone held sideways. The PRD had accepted that as
  a limit under 768px of width. Measured, it was so at all six sizes tried, up to 932px.
- **Dispositions:** 7 fixes, approved and made; 2 won't fix.
    - Fixed in the site: in a window with too little height for the text's place, the spinner stands above the title, and the PRD's limit is
      gone; a film opened from an address has its spinner in the true middle in a wide window, which the fix of pass 3 had put 36px high.
    - Fixed in the documents: what the layout-shift score leaves out, and a note that claimed a provider's spinner was clear of the bar.
    - Fixed in the tests: the watched films' rows are read in their own section, with both posters' boxes; matching details arrive while the
      poster travels; a blank row on Home, a box with no size, a hidden lettering and a collapsed box fail.
    - Won't fix: a sign-in provider's spinner partly behind the bottom bar on a phone held sideways, under a logo and words that show
      (minor, and better than `main`); a person's words said twice, which the shared clock's own test catches.
- **Checks after the fixes:** measuring before the fix found more than was reported: a film with no still had the same fault at three of the
  six sizes, and a title that wraps needs more height than the first trial allowed. The spinner was then read at 62 window sizes, at 16px and
  24px text, with a short and a long title, with and without a still: always in sight, and never over the title or the Back link. The new
  cases failed on the code before the fixes, and each strengthened check failed with its fault put back (7 browser cases, 3 component
  tests). With the fixes, 6,068 component tests, `page-opening.spec.ts` in Chromium and the changed cases in WebKit and Firefox passed.
- **Trend:** the first material finding in a fix check of this review. Another independent check follows before the fourth complete pass.

## Code review, fix check, round 2 since pass 3 (2026-12-30)

- **Scope:** the 7 fixes of round 1, and another merge of `main` after them.
- **Runner:** independent, in a local session of another model on a throwaway copy.
- **Findings by verified grade:** 1 major, 2 minor, 1 unsupported. The reviewer graded 1 major and 3 minor.
- **Material finding:** in light palettes a film's spinner stood on the dark room kept for the still, below the contrast a drawing needs. It
  was wider than reported: a film opened from an address had it too, since pass 3's fix, in short laptop windows and on phones held
  sideways, where part of the ring matched what was behind it. `main` has neither.
- **Shared cause:** a waiting page's spinner in a window with little height, for the third look running. Each fix moved it to a place whose
  surroundings hadn't all been checked. With a background of its own it no longer depends on what it stands on.
- **Dispositions:** 2 fixes, approved and made; 1 won't fix; 1 unsupported.
    - Fixed: a disc of the page's color behind the spinner, as the Back link has; three passages of documents about where it stands.
    - Won't fix: the letters inside the shared "No Image" drawing given no color would pass the tests (contrived; the branch doesn't change
      that drawing).
    - Unsupported: transparent placeholders on Home and in History pass the browser cases, but 15 component tests fail on them.
- **Checks after the fixes:** the browser case for waiting pages in short windows now measures the ring's contrast with what is drawn behind it,
  all the way round, and failed on the code before the fix for a film opened either way. It also caught the fix's first form, which left a
  hairline in Firefox. With the fix: at least 5 to 1 in all five palettes, light and dark, at ten window sizes; the spinner's place unchanged
  at 62 sizes; 6,068 component tests; `page-opening.spec.ts` in Chromium; the changed cases 40 of 40 in Firefox and 20 of 20 in WebKit.
- **Trend:** one material finding in each of the two fix checks since pass 3, both about this spinner. Another independent check follows.

## Code review, fix check, round 3 since pass 3 (2026-12-30)

- **Scope:** the 2 fixes of round 2.
- **Runner:** independent, in a local session of another model on a throwaway copy.
- **Findings by verified grade:** 1 minor, 1 unsupported. The reviewer graded both minor. The disc behind the spinner held up on both ways in.
- **Dispositions:** 1 fix, approved and made: a task's note that named the wrong component for a person's wait. Unsupported: the new contrast
  case passes with a transparent spinner, but two component tests of the film page fail on one.
- **Stop reason:** no material finding. The fourth complete pass follows without another check.

## Code review, pass 4 (2026-12-30)

- **Rubric:** implementation audit over the whole branch, after pass 3's fixes, their three fix checks and two more merges of `main`: the
  dimensions of passes 1 to 3.
- **Runner:** independent, in local sessions of another model on throwaway copies: five parts and a last reader over the seams, the
  documents and the whole. Counted as one pass.
- **Findings by verified grade:** 2 major, 8 minor; none unsupported. The reviewers graded 3 major and 7 minor. Graded down to minor: a
  return to a saved film past the first 100 after more than 30 minutes, which `main` loses every time.
- **Material findings:** a Home poster cut off by its row's end made the page about 100px wider as it traveled, and where scrollbars take
  room the bottom bar jumped 15px; and a leaving notice slid over the footer's buttons, inside an unseen layer that took their presses for
  about 0.2 s.
- **Shared causes:** a notice over the footer's controls, for the third complete pass: where it stands (1), over the palette's menu (2) and
  as it leaves (4). The case for it now reads every frame of a notice's leaving. An arriving notice still slides up past the controls,
  and lets presses through.
- **Dispositions:** 7 fixes, approved and made; 1 deferred; 2 won't fix.
    - Fixed in the site: the film page clips what passes the window's sides; a notice fades where it stands, and the layer keeps to its
      box; a film's spinner stands above a long title on a narrow phone, with the PRD's R15 amended.
    - Fixed in the tests: each waiting list is held past its first second and may show no spinner; the footer's whole height is measured;
      an added text size no longer gives six cases one name.
    - Fixed in the documents: what the footer's and the early request's browser specs check.
    - Deferred to an errand of its own: the return past the first 100, which is outside this change.
    - Won't fix: a blank Home where session storage alone is denied, and a development server's rule for fonts that matches a search
      ending in `.woff2` (both contrived).
- **Checks after the fixes:** each fix's new cases failed on the code before it (9 browser cases), and each strengthened check failed with
  its fault put back: padding under the footer at either width, a late spinner beside placeholders, a notice that slides, and the
  unseen layer. With the fixes: 6,068 component tests; `page-opening`, `footer`, the notices' specs, `button-contrast`, `movie-detail`,
  `press-areas` and `page-width` in Chromium; the changed cases in WebKit and Firefox; and `footer.spec.ts` with an added text size of
  12px and of 24px. A stack of three notices and one at the top were read as they left, too. The whole browser suite is left to CI.
- **Found while checking, in the tests:** the case for waiting spinners could read the page before a new width's layout had come, and once
  measured where the spinner had just been. With that layout made 40 ms late it failed 5 of 5, and it passes 10 of 10 now that it waits
  for the spinner to stand still.
- **Trend:** majors by complete pass: 2, 2, 3, 2. An independent check of these fixes follows, then a fifth complete pass if that finds
  nothing material.

## Code review, fix check, round 1 since pass 4 (2026-12-31)

- **Scope:** pass 4's 7 fixes.
- **Runner:** independent, in a local session of another model on a throwaway copy.
- **Findings by verified grade:** 1 major, 3 minor; none unsupported, and graded as the reviewer had them.
- **Material finding:** made by the fix for a leaving notice. The unseen layer that catches presses as a notice goes had been cut to the
  notice's own box, and the close button's press area passes that by 7 to 9px. A second press there within 0.2 s opened the film behind.
- **Dispositions:** 3 fixes, approved and made; 1 won't fix.
    - Fixed: the layer reaches 10px above the notice and to its right, and no further below; the documents say a leaving notice moves
      with its stack; the lists' new check no longer counts the spinner that may show while a page's code is still coming.
    - Won't fix: with browser text under 16px, a long title in a short upright window can still leave a film's spinner behind the bottom
      bar. The heights follow the text, and the still and the poster don't. The PRD's R15 states it as a limit.
- **Shared causes:** a waiting film's spinner, for the fifth look with a finding, minor in the last two. A trial of pixel limits beside the
  ones in em cleared all 114 window sizes tried at 12px and 14px text, if the limit is ever to go.
- **Checks after the fixes:** a new case reads every frame of a notice's leaving at the reach of its close button, and failed on the code
  before the fix. The lists' check fails with a late spinner put in, and passes with each page's code held for 1.5 s, where all ten cases
  had failed. With the fixes: 6,068 component tests; the notices' specs, `button-contrast`, `footer` and the lists' cases in Chromium; the
  footer's notice cases and the lists' in WebKit and Firefox. Two taps at the button's upper edge met the notice in all three browsers.
- **Trend:** pass 4: 2 → 1. Another independent check follows, then the fifth complete pass if it finds nothing material.

## Code review, fix check, round 2 since pass 4 (2026-12-31)

- **Scope:** the fixes of round 1 since pass 4.
- **Runner:** independent, in a local session of another model on a throwaway copy.
- **Findings by verified grade:** 5 minor. The reviewer graded the first major; it was lowered because `main` does the same with the same
  presses, and it takes three presses at two places in under 0.4 s.
- **Dispositions:** 4 fixes, approved and made; 1 won't fix.
    - Fixed: a closing notice moved along with its stack, out from under a further press at its button's place, which opened the film
      behind. Its move now waits until it has gone. The new close-button case holds at added text sizes. R15's limit for a film's spinner
      is stated without sizes, since a title of about 100 characters reaches the bottom bar at the usual text size too. The lists' check
      counts spinners from the page's heading on, not from its placeholders.
    - Won't fix: for the 0.2 s it takes to leave, a notice with no close button takes a press in the 10px above it. `main` took such
      presses over a larger area for most of that time.
- **Shared causes:** presses around a leaving notice, for the third look running with a finding (major, major, then major by the reviewer's
  grade and minor by the verified one). Their cause was a leaving notice that moved, and it no longer does once it has come to rest. One
  that is pressed while the stack is still moving finishes that move as it leaves.
- **Checks after the fixes:** two new cases raise two notices and close both, with full and reduced motion. They failed 10 of 10 runs with
  the fix's line taken out, and passed repeated runs in Chromium, WebKit and Firefox. A late spinner, and one a list draws before its
  placeholders, are each caught by every list's case, and slow page code by none. With the fixes: 6,068 component tests, types and lint;
  the notices' specs, `button-contrast`, `footer` and the lists' cases in Chromium; the footer's notice cases and the lists' in WebKit
  and Firefox.
- **Trend:** pass 4: 2 → 1 → 0. The fifth complete pass follows without another check, as approved.

## Code review, pass 5 (2026-12-31)

- **Scope:** the whole branch against `main`, 185 files outside `.arc/`, and the documents.
- **Runner:** independent, in six local sessions of another model on throwaway copies: five parts, then one over the seams, the documents
  and the five reports.
- **Findings by verified grade:** 7 minor; none unsupported. The reviewers graded 1 critical, 2 major and 4 minor. Graded down: a repeat
  press that opens a film as a whole stack of notices moves, since it takes two failed Undos, a phone held sideways, the end of Explore and
  three presses at two places in under 0.4 s, and `main` does the same at other sizes; a person's spinner under the bottom bar, since it
  takes a window under about 280px tall, or 320px with 24px text, and is covered less than on `main` at the usual text size; and an offline
  test that couldn't fail on its fault, as earlier test gaps were.
- **Dispositions:** 5 fixes, approved and made; 2 won't fix.
    - Fixed: a film's spinner stands in front of its empty poster at 320px with 24px text. Home's offline test covers each list it hasn't
      read. Signed-in cases that open a saved film give it its marks and log, and check for them. Saved films and early details match what
      the server answers. The stacked-notice case answers each save with that film's record.
    - Won't fix: the repeat press above, with three passages corrected that promised more; and the person's spinner, with the limit in
      the PRD's R3.
- **Shared causes:** presses around a leaving notice, for the fourth look running. The last round's entry says a leaving notice no longer
  moves once at rest. It keeps its place in the stack, but the stack can move. The Owner decided to stop there. A delay on the group's own
  `bottom` while a notice leaves held it at five window sizes on trial, if this is ever to go. Whether it makes other notices lag behind a
  scroll wasn't measured.
- **Checks after the fixes:** 6,069 component tests, types and lint; `page-opening`, `film-early`, `notice-fit` and `movie-detail` whole
  in Chromium; the changed cases in WebKit and Firefox. Each changed check was seen failing with its fault in place.
- **Trend:** majors by complete pass, as verified: 2, 2, 3, 2, 0. The Owner agreed that no sixth complete pass is due if a last independent
  check of these fixes finds nothing material.

## Code review, fix check, round 1 since pass 5 (2026-12-31)

- **Scope:** the fixes of pass 5.
- **Runner:** independent, in a local session of another model on a throwaway copy.
- **Findings by verified grade:** 5 minor, as the reviewer graded them; none unsupported. All are in tests or wording.
- **Dispositions:** 4 fixes, approved and made; 1 won't fix.
    - Fixed: Home's offline cases look for the film once back online, since a section whose read failed keeps its name. Every film the
      page-opening cases answer with leaves `genre_ids` empty, as the server does. The person's spinner limit is in the task note and
      stated for that page alone in the styling strategy. The comment and notes on a leaving notice say a second press is caught while
      the stack stays put, and name the open pop-up as a case where it moves.
    - Won't fix: the signed-in film check doesn't look at Next Up, the rating or the log's dates. Those cases are about opening, and the
      panel's and the log's component tests check what they draw.
- **Checks after the fixes:** each Home case failed with its read refused once back online, where the earlier check had passed. With the
  fixes: 6,069 component tests, types and lint; `page-opening` and `film-early` whole in Chromium.
- **Trend:** majors by complete pass, as verified: 2, 2, 3, 2, 0; none here. The reviews end here, as the Owner agreed.
