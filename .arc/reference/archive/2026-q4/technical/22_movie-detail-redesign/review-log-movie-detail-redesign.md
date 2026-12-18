# Review Log: movie-detail-redesign

## 2026-12-09 — Design review — pass 1

- **Stage and rubric:** design draft (`draft`), Class Heavy, cap 2. assess-draft-readiness divergence,
  assess-design-proportionality, design-audit (draft), source-grounding (artifact).
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a disposable clone at
  `c2d01137` with the draft copied in; `independent`, no session files loaded.
- **Kept:** `draft-pass1.md` (sha256 `573d7efd29d3`…), `prompt-draft-pass1.md`, `report-draft-pass1.md`,
  `report-draft-pass1-probe.md` (the reviewer's own copy, same findings), `proposal-draft-pass1.md`.
- **Counts by verified grade:** 6 major, 7 minor, none unsupported. Re-graded: F1 critical to major (the phone layout
  is as designed; only the success sentence overpromised); F7, F8, F9 and F10 major to minor (wrapping is the default
  reading; the job names were already in the Unknowns; the suites fail on first run; motivation wording).
- **Origin:** all 13 in the original draft.
- **Shared cause:** F2, F3, F4 and F5 are instances of one cause: the page's contract with the app's shell and its
  images was never stated, since the design was settled on a mock outside the app. Fixed once, as a new decision
  group, "The frame and the images", with the test images in the Tests decision.
- **Dispositions (all fixed; approved by the Owner, 9:44 am CT, "approved", F3 as B):**
  - F2 the band's place in the page container: new design (the film route renders outside the container, as Home's
    does). F3 two image-size rules: new design (the Owner's choice B: the original on wide or 2x screens for the
    band, the 1280px image for the phone's whole still; measured 169 KB against 977 KB at the median on 24 films).
    F4 local runs never load images: new design (stand-in images and a desktop and a phone case). F5 missing or
    failed poster: new design (the 2:3 box with `PosterPlaceholder`).
  - F1 phone credits against the success sentence: local correction. F6 the person-link seam: local correction (one
    component owns address, tab, mark and name).
  - F7 title line overflow: new design (wraps between items). F8 Music job names: local correction. F9 tests the
    rename breaks: local correction. F10 entry points: local correction. F11 Home hero's portrait form: local
    correction. F12 the server read: local correction. F13 third-person sign-off: local correction.
- **Other changes the Owner approved at the same time:** the draft's remaining settled-alone choices confirmed
  (the `lg` split, the band's growth to 440px, 20 cast, edge arrows, three languages and studios then a count, links
  in a new tab).
- **Author's fold-grounding corrections:** poster sizes added (`w342`, `w500` on 2x screens from `lg` up) and
  headshots at `w185`; the success sentence also names a film without a poster; the Unknown on a stretched 1280px
  image removed; size 3,000 to 3,100 lines (page 950, browser specs 350).
- **Next look approved:** pass 2 (the cap), the Owner agreeing with the recommendation at 9:44 am CT.
- **Kept after folds:** `draft-pass2.md` (sha256 `28636700d469`…).
- **Elapsed:** about 8 minutes.

## 2026-12-09 — Design review — pass 2 (limit reached)

- **Stage and rubric:** as pass 1; pass 1's findings and fixes given as context.
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a fresh disposable clone at
  `c2d01137` with the draft copied in; `independent`, no session files loaded.
- **Kept:** `draft-pass2.md` (sha256 `28636700d469`…), `prompt-draft-pass2.md`, `report-draft-pass2.md`,
  `report-draft-pass2-final-message.md`, `proposal-draft-pass2.md`.
- **Counts by verified grade:** 2 major, 8 minor, none unsupported. Re-graded: F3 major to minor (the band case already
  proves the still loads; only the poster and headshots went unproven).
- **Origin:** pass 1's fixes for F1 (its F7), F3 (its F4), F6 (its F2), F7 and F8 (its F3), and F10 in part (its F10);
  the original draft for F2, F4, F5, F9 and the rest of F10.
- **Shared cause:** F2 (major) and F4, with pass 1's F8, are instances of one cause: which credits the page shows was
  stated in pieces. Fixed once, as a new decision, "Which credits show" (People, 1).
- **Dispositions (9 fixed, 1 rejected; approved by the Owner 2026-12-10, 7:57 am CT, "yes. agreed"):**
  - F1 a long genre list can't wrap on phones: local correction. F2 blank or repeated credits: new design (one credit
    rule, as `extract_directors` applies to directors).
  - F3 image cases pass on fallbacks, F4 the stars' count, F5 "beside" against "under" the title, F6 the footer's edge,
    F7 the cropped-only image rule, F8 the image decision's ADR disposition, F10 unnamed code: local corrections.
  - F9 `technical/` against `feature/`: rejected. The launch's other interface work this quarter is under
    `technical/`, and the branch was created there.
- **Author's fold-grounding corrections:** `ReleaseCalendar` named beside `LargeFilmCard`; the phone's director line
  counts directors past two; a repeated person stands at their first credit, and a person in several crew groups is
  placed by the first; the page's tests cover blank and repeated credits; the phone browser case runs on a 3x screen,
  since a 1x screen takes the 1280px image either way; the two cases' widths and the phone-width spec's 360px stated.
- **Stop reason:** `cap-exhausted`. Trend: converging (6, then 2 material findings).
- **Next look approved:** a fix check, round 1 since pass 2 (the Owner, 2026-12-10, 7:57 am CT).
- **Elapsed:** about 10 minutes.

## 2026-12-10 — Design review — fix check, round 1 since pass 2

- **Stage and rubric:** design draft (`draft`); pass 2's fixes against closure, behavioral grounding, propagation and
  completeness, and new failure.
- **Runner:** headless Codex (the host's fix-check route, `gpt-6.2-sol` at xhigh) on a fresh disposable clone at
  `c2d01137` with the current draft and pass 2's reviewed copy; `independent`, no session files loaded.
- **Kept:** `draft-pass2-round1.md` (sha256 `c53f53af5d45`…), `prompt-draft-pass2-round1.md`,
  `report-draft-pass2-round1.md`, `proposal-draft-pass2-round1.md`.
- **Counts by verified grade:** 4 minor, none unsupported or re-graded. F3 corrects pass 2's record: the band keeps its
  full size while its still loads, so its presence never proved the image.
- **Origin:** pass 2's fixes for F1, F2 and F3; F4 a gap in the original draft that pass 2's F3 fix exposed.
- **Shared cause:** none among material findings.
- **Dispositions (all fixed, local corrections; approved by the Owner, 8:12 am CT, "yes"):** F1 the phone case checks
  the genres run onto a second line inside the title block. F2 the credit factory keeps order and copies names and IDs
  unchanged. F3 both browser cases wait for the still to decode. F4 below `lg` nothing overlaps or sits on the still;
  the back link, then the poster beside the title, come under it, and the phone case checks it.
- **Reread corrections:** below `lg` the genres' own line sits under the other facts; only the poster and the headshot
  keep their boxes when they fail; the settled dates run to 2026-12-10.
- **Loop:** converged round; trend 6, then 2, then 0 material findings. No second round and no pass over the limit, as
  recommended. The loop's stop reason stays `cap-exhausted`.
- **Elapsed:** about 7 minutes.

## 2026-12-10 — PRD review — pass 1

- **Stage and rubric:** PRD (`detailed · PRD`), Class Heavy, cap 2. assess-design-proportionality, design-audit (spec),
  spec-review (`detailed`), source-grounding (artifact), and the PRD workflow's form.
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a fresh disposable clone at
  `98695925` with the PRD copied in; `independent`, no session files loaded.
- **Kept:** `prd-pass1.md` (sha256 `7459f284bd1d`…), `draft-at-prd-pass1.md` (`38bf75bf3388`…),
  `prompt-prd-pass1.md`, `report-prd-pass1.md`, `report-prd-pass1-probe.md`, `proposal-prd-pass1.md`.
- **Counts by verified grade:** 2 major, 14 minor, none unsupported. Re-graded major to minor: F3 (needs the window to
  cross 1024px with the dialog open or within half a second of a keyboard rating), F4 (the app's own buttons are 36 to
  40px), F5 and F6 (test gaps; R1 already forbids the fault, and the staging journey would pass on fallbacks), F7 and F8
  (one-line conflicts with a governing document).
- **Origin:** all 16 in the PRD as written; F1, F14 and part of F15 dropped something the draft had.
- **Shared cause:** none among the material findings. F4, F7, F8 and F16 share one: the PRD wasn't checked against some
  of the project's written rules. A sweep of the rules that apply found one more miss, `QUICK-REFERENCE.md`'s account of
  the browser specs.
- **Dispositions (all fixed; approved by the Owner, 11:41 am CT, "yes, agreed"):**
  - F2 another film opens partway down the page: new design (the film page opens at its top on arrival and on a change
    of film). F1 a long name cut in both places: local correction (names and crew groups show in full in the people
    rows; only a character is limited to two lines).
  - F3 the bar's move on a resize, F4 touch targets, F5 the scrollbar check, F6 the fixture on staging, F7 the policy's
    date, F8 the ADR index, F9 one oversized genre, F10 the tagline and overview inputs, F11 the live check's film
    without a still, F12 unnamed code, F13 the footer's link, F14 crew order and the neutral field, F15 ADR dispositions,
    F16 priorities: local corrections.
- **Author's fold-grounding corrections:** § 7 names each control that becomes 48px in the narrow layout, and leaves the
  rating's stars (from `md` up), the rating sheet and the visitor's log as they are; standalone links keep a 24px
  minimum when wide; the browser's Back and Forward to a film count as arriving; the full film serves every ID in local
  runs, and its crew is also longer than a row; the scrollbar check waits for the still to decode, since a refused image
  removes its area; Home's featured film, its recent viewings and History's rows named among what opens the page; D19 to
  D21 added; `QUICK-REFERENCE.md` added to R27.
- **Next looks approved:** a fix check, round 1 since pass 1, then pass 2, the cap (the Owner, 11:41 am CT).
- **Kept after folds:** `prd-pass1-round1.md` (sha256 `068fd0142638`…).
- **Elapsed:** about 10 minutes.

## 2026-12-10 — PRD review — fix check, round 1 since pass 1

- **Stage and rubric:** PRD (`detailed · PRD`); pass 1's fixes against closure, behavioral grounding, propagation and
  completeness, and new failure.
- **Runner:** headless Codex (the host's fix-check route, `gpt-6.2-sol` at xhigh) on a fresh disposable clone at
  `98695925` with the current PRD and pass 1's reviewed copy; `independent`, no session files loaded.
- **Kept:** `prd-pass1-round1.md` (sha256 `068fd0142638`…), `prompt-prd-pass1-round1.md`, `report-prd-pass1-round1.md`,
  `report-prd-pass1-round1-probe.md`, `proposal-prd-pass1-round1.md`.
- **Counts by verified grade:** 7 minor, 1 unsupported. Re-graded major to minor: F1 (a test gap; R1 forbids the fault),
  F2 (needs Back between two films with the dialog open, and the page doesn't move), F5 (only the timing was wrong).
  F8, reported major, unsupported: § 1 claims no complete list, and R4 covers any arrival from another page.
- **Origin:** pass 1's fixes for F1 (its F5), F2 (its F3), F3 (its F2), F4 (its F4), F5 (its F7 and F8), F6 (its F12) and
  F7 (the author's sweep).
- **Shared cause:** none among material findings.
- **Dispositions (7 fixed, all local corrections; 1 rejected; approved by the Owner, 12:02 pm CT, "yes, agreed"):**
  - F1 the visible-scrollbar test can't catch a `100vw` still: the desktop and phone cases compare with the page's body,
    and the `page-width.spec.ts` addition goes. F2 dialog focus on another film's button after Back: the fallback gives
    the button only for the film the dialog was opened for, in the bar and the log. F3 two addresses for one film: the
    page stays where it is. F4 touch sizes: width and height, with the arrows at 800px and "Clear rating" by hand. F5
    criterion 13's timing: the policy's date moves to the check after the merge. F6 `FilmHero` named. F7
    `strategy-testing-methodology.md` added to R27.
  - F8 the return from sign-in in § 1's list: rejected.
- **Author's fold-grounding corrections:** R6's still is as wide as the page, as R1 has it.
- **Correction to pass 1's record:** its F5 held that hidden scrollbars would let a `100vw` still pass. Measured, the test
  browser keeps the scrollbar's space while hiding it, so a check against the page's body catches one.
- **Loop:** converged round; no second round, as recommended. Pass 2, the cap, follows (approved by the Owner, 11:41 am
  CT).
- **Kept after folds:** `prd-pass2.md` (sha256 `594e5b416fa5`…).
- **Elapsed:** about 8 minutes.

## 2026-12-10 — PRD review — pass 2 (limit reached)

- **Stage and rubric:** as pass 1; the earlier findings and fixes given as context.
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a fresh disposable clone at
  `98695925` with the PRD copied in; no session files loaded. The report names its runner `separation-failure`: the
  author's brief carried a probe result and the reason for one rejection. It doesn't count as independent evidence. The
  author verified every finding at source.
- **Kept:** `prd-pass2.md` (sha256 `594e5b416fa5`…), `prompt-prd-pass2.md`, `report-prd-pass2.md`,
  `report-prd-pass2-probe.md`, `proposal-prd-pass2.md`.
- **Counts by verified grade:** 1 major, 5 minor, none unsupported. Re-graded major to minor: F2 (the link works, with one
  extra Tab stop, as today), F3 (those sizes match the rest of the app), F4 and F5 (test gaps; the rules are stated).
- **Origin:** F1 the PRD as written (R3); F3 pass 1's fix for its F4; F4 the fix check's fix for its F3; F5 its fix for
  its F1; F2 and F6 the PRD as written.
- **Shared cause:** R3 let the action bar be rebuilt when the layout changes. Pass 1's F3, the fix check's F2 and this F1
  are its instances. Fixed at the cause: parts that show at both widths move and are never rebuilt. A trial in the
  project's Chromium kept focus, an open note and an unsaved rating when the bar moved, and lost all three when it was
  rebuilt.
- **Dispositions (all fixed; approved by the Owner, 12:15 pm CT, "yes, agreed"):** F1 resizing drops keyboard focus: new
  design. F2 the back link's two Tab stops, F3 wide touch screens, F4 choosing the same film again, F5 the phone case's
  emulation, F6 the band's growth: local corrections.
- **Author's fold-grounding corrections:** R3's rule covers every part that shows at both widths, not the bar alone, since
  each can hold focus; the bar no longer needs a `returnFocus`, and the log's film check moves to R22; a fourth browser
  case measures touch targets at 1280px; `phone-width.spec.ts` serves the stand-in images, since a refused still has no
  area; `BackToCollectionLink.test.tsx` named in R25.
- **Stop reason:** `cap-exhausted`. Trend: converging (2, then 1 material finding).
- **Next look approved:** a fix check, round 1 since pass 2 (the Owner, 12:15 pm CT).
- **Kept after folds:** `prd-pass2-round1.md` (sha256 `4df649e1cba7`…).
- **Elapsed:** about 10 minutes.

## 2026-12-10 — PRD review — fix check, round 1 since pass 2

- **Stage and rubric:** PRD (`detailed · PRD`); pass 2's fixes against closure, behavioral grounding, propagation and
  completeness, and new failure.
- **Runner:** headless Codex (the host's fix-check route, `gpt-6.2-sol` at xhigh) on a fresh disposable clone at
  `98695925` with the current PRD and pass 2's reviewed copy; `independent`, no session files loaded.
- **Kept:** `prd-pass2-round1.md` (sha256 `4df649e1cba7`…), `prompt-prd-pass2-round1.md`, `report-prd-pass2-round1.md`,
  `report-prd-pass2-round1-probe.md`, `proposal-prd-pass2-round1.md`.
- **Counts by verified grade:** 5 minor, none unsupported. Re-graded major to minor: F1 to F4 (wording and test coverage;
  none changes how the page works).
- **Origin:** pass 2's fixes for F1 and F2 (its F3), F3 and F4 (its F1) and F5 (its F2). F4 was the author's fold dropping
  half of an approved check.
- **Shared cause:** none among material findings.
- **Dispositions (all fixed, local corrections; approved by the Owner, 12:53 pm CT, "yes, agreed"):** F1 the touch rule
  says where touch is the main input; it is not widened to laptops that also have a touch screen. F2 "Read more" and
  "Clear rating" checked by hand at 1280px with touch. F3 focus outside the bar, an opened overview and a rating still
  waiting to save, each across the breakpoint. F4 Back from a dialog opened in the bar or the log, to a film already read;
  each film has its own bar. F5 the single back link's ADR disposition.
- **Reread:** the whole PRD, no further changes.
- **Loop:** converged round; trend 2, then 1 material finding on complete passes, 0 on both fix checks. The Owner ended
  the review here (12:53 pm CT): no second round, and no pass over the limit. The loop's stop reason stays
  `cap-exhausted`.
- **Kept after folds:** `prd-final.md` (sha256 `cf89754898bb`…).
- **Elapsed:** about 7 minutes.

## 2026-12-10 — Task-list review — pass 1

- **Stage and rubric:** task list, Class Heavy, cap 2. task-audit at full depth, with source-grounding (artifact),
  executability, and the task-generation workflow's methods and format.
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a disposable clone at `0a23efe1`
  with the task list copied in; `independent`, no session files loaded.
- **Kept:** `tasks-pass1.md` (sha256 `9b4b01ffa9dd`…), `prompt-tasks-pass1.md`, `report-tasks-pass1.md`,
  `report-tasks-pass1-probe.md` (the reviewer's own copy), `proposal-tasks-pass1.md`.
- **Counts by verified grade:** 2 major, 10 minor, none unsupported. Re-graded major to minor: F3 (CI checks the accepted
  record), F4 and F8 (criteria 1, 2 and 7 state the check), F5 (task 1.5 proves the page's key with a film already read), F6
  (the PRD gives the sizes), F7 (the testing standards already govern the build), F9 (CI runs every spec). Part of F6 did
  not hold: a `100vw` still with a real height does widen the page, and the check catches it.
- **Origin:** all 12 in the task list as written.
- **Shared cause:** F1 (major), F4, F5, F6, F7, F8 and F10 are instances of one cause: a test line said what it covers, not
  what it needs to be able to fail. Fixed at the cause: every test line read for its starting state and its break, with one
  rule in the notes. The sweep found two siblings: the release date's test needs a time zone behind UTC, and the missing
  still's and alt text's tests pass on today's page.
- **Dispositions (all fixed, local corrections; approved by the Owner, 1:37 pm CT, "yes, agreed"):** F1 the opened overview
  is checked whole. F2 the touch case is local only. F3 the ADR check moves to before the merge. F4 a photo's decode joins
  in 4.3. F5 the next-film tests use a film already read. F6 the poster's sizes and overlap are measured, with a break for
  each measure. F7 a new module's first run reaches an assertion. F8 both film links' addresses are checked on the page. F9
  covering specs named in 1.1, 1.4, 1.6 and 4.6. F10 1.1's expected failure. F11 the 40px check's reach. F12 criterion 14
  is proven after the merge.
- **Author's fold-grounding corrections:** none beyond the two siblings.
- **Next looks approved:** a fix check (round 1 since pass 1), then pass 2 (the Owner, 1:37 pm CT).
- **Kept after folds:** `tasks-pass1-round1.md` (sha256 `7e78c5f63609`…).
- **Elapsed:** about 12 minutes.

## 2026-12-10 — Task-list review — fix check, round 1 since pass 1

- **Stage and rubric:** task list; pass 1's fixes against closure, behavioral grounding, propagation and completeness, and
  new failure.
- **Runner:** headless Codex (the host's fix-check route, `gpt-6.2-sol` at xhigh) on a fresh disposable clone at
  `0a23efe1` with the current task list and pass 1's reviewed copy; `independent`, no session files loaded.
- **Kept:** `tasks-pass1-round1.md` (sha256 `7e78c5f63609`…), `prompt-tasks-pass1-round1.md`, `report-tasks-pass1-round1.md`,
  `report-tasks-pass1-round1-probe.md`, `proposal-tasks-pass1-round1.md`.
- **Counts by verified grade:** 4 minor, none unsupported. Re-graded major to minor: F1 (CI runs every browser spec on the
  pull request).
- **Origin:** F1 the list as written, partly closed by pass 1's fix for its F9; F2, F3 and F4 pass 1's fixes for its F12, F8
  and F7.
- **Shared cause:** none among material findings. F1 and pass 1's F9 (both minor) share one: each task kept its own list of
  browser specs. Fixed at the cause with one named set.
- **Dispositions (all fixed, local corrections; approved by the Owner, 1:46 pm CT, "yes, agreed"):** F1 "the film page's
  specs" defined once and run by every task that changes the page; the policy's task adds `page-width.spec.ts`. F2 a task
  of its own proves criterion 14 after the merge. F3 the film links' full addresses. F4 the deliberate break is for a test
  that passes before its code exists.
- **Loop:** converged round; trend 2 → 0. The Owner agreed to no second round, then pass 2 (1:46 pm CT).
- **Kept after folds:** `tasks-pass2.md` (sha256 `c7b264e88a4d`…).
- **Elapsed:** about 7 minutes.

## 2026-12-10 — Task-list review — pass 2 (limit reached)

- **Stage and rubric:** as pass 1; pass 1's and its fix check's findings and fixes given as context.
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a fresh disposable clone at
  `0a23efe1` with the task list copied in; `independent`, no session files loaded.
- **Kept:** `tasks-pass2.md` (sha256 `c7b264e88a4d`…), `prompt-tasks-pass2.md`, `report-tasks-pass2.md`,
  `report-tasks-pass2-probe.md`, `proposal-tasks-pass2.md`.
- **Counts by verified grade:** 1 major, 7 minor, none unsupported. Re-graded major to minor: F2 (the app reads a film again
  in place only on a refresh or a change of account; 1.5.b says how to keep the page in place), F3 (a still that fails is
  rare; 1.6.b says what the page does), F4 (a person repeated near the top of a cast is rare; R11 gives the order), F5 (the
  other cases measure the film page; it fails only if the film doesn't render).
- **Origin:** all 8 in the task list as written, none from a fix.
- **Shared cause:** pass 1's F1 and this pass's F1, with F2, F3 and F4: test lines were drawn from the success criteria and
  the main path, so a PRD clause that no criterion names got no check. Fixed at the cause: every clause of R1 to R27 and § 7
  traced to a check. Siblings found: the content's edge against the top bar's; the still's default crop, not mirrored; its
  area while it loads; standalone links at least 24px tall with a mouse.
- **Dispositions (all fixed, local corrections; approved by the Owner, 2:05 pm CT, "yes, agreed"):** F1 the people rows
  snap and hide their scrollbar, checked at 390px. F2 the same film read again leaves the page in place. F3 a failed still
  on desktop. F4 limits after repeats. F5 the 360px case waits for the film. F6 a new input is declared before its test. F7
  three directors and three writers in the test film. F8 one break at a time.
- **Stop reason:** `cap-exhausted`. Trend: falling (2, then 1 material finding).
- **Next look approved:** a fix check, round 1 since pass 2 (the Owner, 2:05 pm CT).
- **Kept after folds:** `tasks-pass2-round1.md` (sha256 `aaea332bd90b`…).
- **Elapsed:** about 14 minutes.

## 2026-12-10 — Task-list review — fix check, round 1 since pass 2

- **Stage and rubric:** task list; pass 2's fixes and their four siblings against closure, behavioral grounding,
  propagation and completeness, and new failure.
- **Runner:** headless Codex (the host's fix-check route, `gpt-6.2-sol` at xhigh) on a fresh disposable clone at
  `0a23efe1` with the current task list and pass 2's reviewed copy; `independent`, no session files loaded.
- **Kept:** `prompt-tasks-pass2-round1.md`, `report-tasks-pass2-round1.md`, `report-tasks-pass2-round1-probe.md`,
  `proposal-tasks-pass2-round1.md`; the reviewer's browser probes stay in the run folder.
- **Counts by verified grade:** 4 minor, none unsupported. Re-graded major to minor: F1 (4.3.c says to hide the scrollbar;
  only its check couldn't fail), F2 (1.6.a's test that a failed still has no area fails a wrong build), F3 (R6 and R7,
  which task 1.6 cites, give both areas' sizes).
- **Origin:** F1 and F2 pass 2's fixes for its F1 and F3; F3 and F4 the siblings found at its shared cause.
- **Shared cause:** none beyond pass 2's, whose new checks these four sharpen.
- **Author's fold-grounding corrections:** Playwright refuses `launchOptions` in a describe group, so the scrollbar case
  goes in `page-width.spec.ts`; the top bar's first item is the wordmark; the phone's 16:9 area had no build line.
- **Dispositions (all fixed, local corrections; approved by the Owner, 2:18 pm CT, "yes, agreed"):** F1 the cast row's
  scrollbar checked in `page-width.spec.ts`, which shows scrollbars. F2 the failed still: what to wait for, and an empty
  band caught. F3 the still's area measured while it's held, at both widths, with the phone's 16:9 area built. F4 the back
  link's edge against the wordmark at 1280px and 1600px.
- **Loop:** round-level numbers 4 then 4 minor; the reviewer's majors 1 then 3. Next look approved: a second fix-check
  round, limited to these four (the Owner, 2:18 pm CT).
- **Kept after folds:** `tasks-pass2-round2.md` (sha256 `7ebe391bf7f0`…).
- **Elapsed:** about 7 minutes.

## 2026-12-10 — Task-list review — fix check, round 2 since pass 2

- **Stage and rubric:** task list; round 1's four fixes against closure, behavioral grounding, propagation and
  completeness, and new failure.
- **Runner:** headless Codex (the host's fix-check route, `gpt-6.2-sol` at xhigh) on a fresh disposable clone at
  `0a23efe1` with the current task list and round 1's folded copy; `independent`, no session files loaded.
- **Kept:** `prompt-tasks-pass2-round2.md`, `report-tasks-pass2-round2.md`, `report-tasks-pass2-round2-probe.md`,
  `proposal-tasks-pass2-round2.md`; the reviewer's browser probe stays in the run folder.
- **Counts by verified grade:** 3 minor, none unsupported. Re-graded major to minor: F1 (1.6.a's component test catches a
  wrong build), F2 (1.4.c places the poster in the content grid; only the browser check missed a shifted frame), F3 (a
  documentation list; the spec and the notes' run list carry the case).
- **Origin:** all three from round 1's fixes (its F2, F4 and F1).
- **Dispositions (all fixed, local corrections; approved by the Owner, 2:27 pm CT, "yes, agreed"):** F1 the failed-still
  case waits for a still's request to fail. F2 the poster's edge also matches the wordmark, and the break moves the
  content frame. F3 Scope and 4.7.b carry the film case in `page-width.spec.ts`.
- **Loop:** round-level numbers 4, 4, then 3 minor; the reviewer's majors 1, 3, 3. Review ended on the Owner's approval
  (2:27 pm CT). Stop reason: `cap-exhausted`.
- **Kept after folds:** `tasks-final.md` (sha256 `13605ff7ceaf`…).
- **Elapsed:** about 6 minutes.

**Committed list (2026-12-10):** `7a95ce36` is `tasks-final.md` plus one note in Implementation Notes' "work in
progress elsewhere": the film cards' approved design changes the tracking icons and adds its own value to `sources`.
Approved with the commit by the Owner, 2:29 pm CT ("llgtm. yes, let's commit and activate, then handoff for impl").

## 2026-12-11 — Amendment review (three arrangements, the controls, the credits, names) — pass 1

- **Stage and rubric:** amendment at high depth; proportionality, design-audit, spec-review's reader checks, coherence
  and grounding, task-audit's grounding floor over Phases 5 and 6, the amendment rules and readiness criterion 4.
- **Runner:** headless Codex (the host's review route, `gpt-6.2-astra` at xhigh) on a disposable clone at `f700399f`
  with the amended PRD and task list copied in, no study code; `independent`, no session files loaded. 557 s.
- **Kept:** `prompt-amend-pass1.md`, `report-amend-pass1.md`, `prd-amend-pass1.md`, `tasks-amend-pass1.md`.
- **Counts as reported:** 10 major, 3 minor. Verified against source (ADR-048's signed-out clause, `FilmTitleBlock`'s `lg` switch, the specs' "Rate", visible label and narrow region, jsdom's non-matching media queries, the fixture's 322-character overview, R3's pop-up-only save, criterion 20's 1280px button, D5's "the Owner", both amendments dated 2026-12-11, R25's missing `MovieDetail.styles.test.tsx`): all 13 hold; F6's fix differs (the title stays
  24px below `lg`, as the renders the Owner approved show, since `FilmTitleBlock` switches at `lg`), and F10 is partly
  accepted (one sentence naming Phase 5's baseline; the original requirements' "today" describes `main` before the
  work).
- **Labels:** canonical, new-design folds first: the report's order, with its 5th (fixture) and 6th (tablet title)
  swapped, so F5 is the title and F6 the fixture.
- **Dispositions, all FIX, approved by the Owner 2026-12-14 7:14 am ("yes, go ahead"), with pass 2 next:** F1 crossing `lg` from desktop saves the panel's waiting
  rating, closes its note and moves focus to the button; 5.4 tests both ways and rewrites "saves a pending keyboard
  rating once"; the task list's crossing note corrected. F2 the merge decided from the credits before fitting; a merged
  line can still gain a count. F3 the phone promise bounded at 390 by 844 (all 27 sampled films: button bottom at most
  754px), checked on the test film. F4 ADR-048 superseded in part by ADR-060 (the signed-out panel, behind the button
  below `lg`), in 5.8; D9, D24 and the amendment entry name it. F5 R8 and D23 at `lg` (24px below), pinned at 800px.
  F6 "Read more" at 800px shows exactly when cut; the band's omission checked where it happens (name, count, return on
  widening), measured before any change to the shared test film. F7 each broken test assigned to the task that removes
  its UI (5.2: `movie-detail.spec.ts`, `rating-selection.spec.ts`; 5.4: `phone-width.spec.ts`,
  `tracking-journey.spec.ts`, `MovieDetail.change`, `.layout`, `MovieDetail.test`, `FilmPageWriteRefresh`), and 5.2's
  interim form stated. F8 browser checks of arrow-key scrolling and the 360px cast row. F9 criterion 20 split by width.
  F10 the amendment's wrong "today" lines fixed (`FilmDetail` keyed, not `FilmPanel`; R25's removed styles test), one
  baseline sentence; the original text stands. F11 crop shares by width. F12 D5's reason stated, D24 names
  `ArrangeMovieListDialog`, "the Owner" out of the amendment entries. F13 replacement notes name the amendment.
- **Folded 2026-12-14:** PRD (§ 1's "today" sentence, story 4, R3, R4, R8, R13, R22, R25, § 6, D2, D5, D9, D23, D24,
  D29, the ADR line, criteria 16 and 18 to 20, the replacement notes, both amendment entries) and task list (5.2 to
  5.8, the crossing note, criteria copies regenerated; all 21 copies match the PRD). Both lint clean. Pass 1's clone was
  removed without copying its `review-probes/`; the report carries its probe figures.
- **Next look:** pass 2 (the Heavy cap's last), running; no separate fix check.

## 2026-12-14 — Amendment review — pass 2 (limit reached)

- **Runner:** headless Codex (review route, `gpt-6.2-astra` at xhigh) on a fresh disposable clone at `f700399f` with
  the folded PRD and task list copied in; `independent`, no session files loaded. 510 s.
- **Kept:** `prompt-amend-pass2.md`, `report-amend-pass2.md`, `prd-amend-pass2.md`, `tasks-amend-pass2.md`,
  `probe-amend-pass2-font.py`.
- **Counts:** 8 major, 2 minor; all verified against source and all hold. Origins: mostly task grounding (callers and
  preconditions), several from pass 1's folds; their fixes are local corrections, so no sustained-non-convergence
  signal.
- **Dispositions, all FIX, approved by the Owner 2026-12-14 7:39 am:** F1 focus on the closed button moves to the
  panel's first mark on crossing `lg` (R3, criterion 19, 5.4); F2 fit measured with label, separators and count, and a
  line whose label and first name don't fit wraps between words (R12, R13, 5.5 browser case at 800px); F3 R26's
  overview cut at 390 and 800px and fitting at 1280px, "Read more" shown at 800px, 5.3 measures 1280px first; F4 5.1
  moves `MovieDetail.test.tsx`'s three text queries to the link's name, R25's back-link line corrected; F5 the ×
  measured after a touch rating in `rating-selection.spec.ts`; F6 5.3 updates the phone bar's order check, 5.6 retargets
  the whole-crew-name check to the visible name; F7 the caller inventory corrected (R25, 5.2, 5.4); F8 the 360px count
  on the local target only; F9 D10 restated; F10 review history out of both amendment entries.
- **Next looks (Owner):** a fix check on these folds until it settles, then pass 3 `(over limit)`, which the Owner
  approved because of the number of majors.
- **Folded 2026-12-14:** PRD (R3, R12, R13, R25, R26, criteria 16 and 19, D10, both amendment entries, which also name
  D10 now) and task list (5.1 to 5.7, criteria copies regenerated; all 21 match). Both lint clean.
- **Fix check, round 1 since pass 2:** headless Codex (fix-check route, `gpt-6.2-sol` at xhigh) on a fresh clone with
  both kept versions in `review-probes/kept/`; running. Kept: `prompt-amend-pass2-round1.md`,
  `prd-amend-pass2-round1.md`, `tasks-amend-pass2-round1.md`, `report-amend-pass2-round1.md`. 339 s. Counts: 5 major,
  1 minor, all verified and holding (one, 5.1.a rendering as code, from my own fold's doubled indent).
- **Round 1 dispositions, all FIX, approved by the Owner 2026-12-14 7:49 am:** F1 R3's intro covers every crossing and
  the closed button, and the tests start from states that exist (criterion 19, 5.4.a); F2 § 7 and 5.5.b carry the
  first-name exception with the count, and the 800px case uses a name that fits alone but not after the label; F3
  5.2.b and 5.4.b adapt `movie-detail.spec.ts`'s row checks and `rating-selection.spec.ts`'s state checks; F4 5.4.b
  reopens the pop-up for the journey's second Watchlist read; F5 5.5.b and 5.6.b carry the glance-row and
  linked-person checks; F6 5.1.a's indent. R25's browser bullet follows F3 to F5.
- **Fix check, round 2 since pass 2:** same route, fresh clone, round 1's versions kept. Kept:
  `prompt-amend-pass2-round2.md`, `prd-amend-pass2-round2.md`, `tasks-amend-pass2-round2.md`,
  `report-amend-pass2-round2.md`. Counts: 5 major, all verified and holding. Recurring cause named to the Owner:
  tests still finding markup a task removes or moves, across pass 2, round 1 and round 2.
- **Round 2 dispositions, all FIX, approved by the Owner 2026-12-14 8:04 am ("agreed as recommended"):** the count in
  the first-name rule and a count-forced browser case (§ 7, 5.5.b); the log dialog's own crossing setup (R3, criterion
  19, 5.4.a); the phone's control-row checks moved to the button and pop-up (5.4.a); the journey closes the sheet
  before the menu (R25, 5.4.b); the layout test's credit anchors (5.5.a). Structural fix for the recurring cause: the
  "Callers follow their markup" implementation note, search terms under 5.1 to 5.7, and R25's line on other callers.
  A third fix-check round declined on recommendation; pass 3 next.

## 2026-12-14 — Amendment review — pass 3 (over limit, approved by the Owner 7:39 am)

- **Runner:** review route (`gpt-6.2-astra` at xhigh) on a fresh clone at `f700399f`; `independent`, no session files
  loaded. Kept: `prompt-amend-pass3.md`, `prd-amend-pass3.md`, `tasks-amend-pass3.md`, `report-amend-pass3.md`.
- **Counts:** 2 major, 5 minor; all verified and holding. No missed-caller finding: the search rule held.
- **Dispositions, all FIX, approved by the Owner 2026-12-14 9:18 am:** F1 the "+1" case uses two different people
  (5.5.b); F2 the 800px scan added (5.3.c) and criterion 20's scan widths and modes named; F3 the log dialog's focus
  rule scoped to the controls and the log's Edit button, the navigation keeping its own return (R3, R22, criterion 19,
  5.4.a); F4 arrow-key scrolling checked in the browser for both rows, jsdom checking focus and name (criterion 18,
  5.6); F5 D20 `none`, tactical; F6 D26's icon wording; F7 § 9's added criteria after a lead-in, so each shows its
  number (checked with glow). Fix check next, then the coherence reread and the commit; no pass 4.
- **Fix check, round 1 since pass 3:** fix-check route (`gpt-6.2-sol` at xhigh), fresh clone, pass 3's versions kept.
  Kept: `prompt-amend-pass3-round1.md`, `prd-amend-pass3-round1.md`, `tasks-amend-pass3-round1.md`,
  `report-amend-pass3-round1.md`. Counts: 4 minor, all verified and holding.
- **Round 1 dispositions, all FIX, approved by the Owner 2026-12-14 9:32 am, no further round:** the "+1" case's two
  people are the film's only directors and writers, with the merged label (5.5.b); R26 and criterion 20 name each scan's
  width and mode; R22 names `NavDrawer`'s "Open menu"; D26 names `FilmPanel` and unlocked marks.
- **Converged:** minors only after pass 3's fix check. Majors by look: 10, 8, 5, 5, 2, 0.
- **Post-settle reread (spec-review coherence slice over the amended footprint, both reader checks):** no contradiction
  or gap. Presentation fixes from the folds: two paragraphs rewrapped (one had a line starting "21."), a stray blank
  line in § 8, § 6's and a task-list note's "amendment of 2026-12-11" named "three arrangements", R26's "(§ 9's
  criteria 9, 15 and 16)", 5.5.b's wrap, and the PRD's final newline. Both files lint clean; all 21 criteria copies
  match.

## 2026-12-14 — Amendment review (clearing a rating) — pass 1

- **Runner:** review route (`gpt-6.3-astra` at xhigh) on a fresh clone at `5db2899d` with the PRD and task list copied
  in; `independent`, no session files loaded. One pass offered and approved by the Owner (12:12 pm CT 12-14, "agreed as
  recommended, yes"). Kept: `prompt-clear-pass1.md`, `prd-clear-pass1.md`, `tasks-clear-pass1.md`,
  `report-clear-pass1.md`, `probes-clear-pass1/`.
- **Author checks before it:** grounding against `FilmRating`, `HalfStarRatingItem`, Zag's rating group and
  aria-hidden, the toast and the button recipe; the × fit measured (desktop 30px beside centred stars, padding
  included); a claim corrected and reported to the Owner (a screen reader on touch clears a half-star rating in two
  activations).
- **Counts:** 6 major, 2 minor; all verified at source and holding.
- **Dispositions, all FIX, approved by the Owner 2026-12-15 6:31 am ("yes, agreed"):** F1 a first rating cleared
  within two minutes is taken back (ADR-055), others offer Undo, each tested; F2 the amendment no longer leans on Undo
  inside the sheet, checks the notice is announced, and 6.1 checks Undo's reach by hand; F3 `FilmRating` resolves a
  press with no position as the whole star, tested after a touch move; F4 the clearing press is consumed whole and
  discards a waiting keyboard rating, tested to send only the clear; F5 the 360px floor stated, the × measured with a
  mouse at 360, 800 and 1280px, and reached by Tab with a focus outline; F6 a touch run at 1280px in the rating spec
  and real bounds in unit tests; F7 Phase 5's exit criteria, R25's line, 5.10's search terms and coverage account;
  F8 D30, D31 and the amendment entry reworded for a public reader. One fix check next, then the reread and commit.
- **Fix check, round 1 since pass 1:** fix-check route (`gpt-6.2-sol` at xhigh), fresh clone, pass 1's versions kept.
  Kept: `prompt-clear-pass1-round1.md`, `prd-clear-pass1-round1.md`, `tasks-clear-pass1-round1.md`,
  `report-clear-pass1-round1.md`, `probes-clear-pass1-round1/`. F3 to F6 and F8 closed; F1, F2 (major) and F7 (minor)
  open; new N1, N2 (major), N3 to N5 (minor). N2 verified at source (Zag sets the hover value from touch moves while a
  star has focus and paints from it).
- **Round 1 dispositions, approved by the Owner 2026-12-15 7:35 am ("yes, but let's put a ceiling on how much we
  update the plan"):** the plan changes only where the work changes. FIX in 5.10, 6.1 and the few words of R22 and
  criterion 22 that verification checks: F1 the 3½ → 4 → clear Undo case at 1280px touch; F2 the status checked in
  its live region, 6.1's hand check from saves that offer Undo; F7 the three coverage accounts; N1 both consumed
  branches discard; N2 touch moves don't set the hover value, the fill tested; N3 criterion 22's last bullet; N4 Tab
  before any hover, in each form. N5 (D30's wording) declined as bookkeeping. Round 2 next, briefed to report only
  what would change the work.
- **Fix check, round 2 since pass 1:** fix-check route (`gpt-6.2-sol` at xhigh), fresh clone, round 1's versions kept,
  briefed to report only what changes the work. Kept: `prompt-clear-pass1-round2.md`, `prd-clear-pass1-round2.md`,
  `tasks-clear-pass1-round2.md`, `report-clear-pass1-round2.md`, `probes-clear-pass1-round2/`. F2, F7, N1, N3, N4
  closed; F1 and N2 open (major); new: the fill rule against the keyboard preview (major), the Undo check before its
  save (minor), "in each form" on hover (minor).
- **Round 2 dispositions, all FIX, approved by the Owner 2026-12-15 7:46 am ("yes, agreed as recommended"), no
  further round:** R22 defers taking back and Undo to ADR-055 and the save feedback; the fill test focuses a star first
  and is seen failing without the guard; the fill rule is "never a value held over from a touch", keeping the keyboard
  and mouse previews; the Undo check waits for its save and a reload; "in each form" on the keyboard check only.
- **Converged:** majors by look 6, 4, 3, each of the last a test step or a phrase, left to the build's failing-first
  tests. Final reread of the amendment's diff before the commit: no contradiction; both files lint clean; criteria 7
  to 23 match their copies.

## 2026-12-15 — Criteria verification — author walk

- **Scope:** the whole work unit, `239ceafb` to `d81a449f` (5.11's head), against criteria 4 to 6, 8, 9, 11, 13, 15 to
  18, 22 and 23. Criteria 14 and 21 are proven on staging after the merge (6.3); 1, 2, 3, 7, 10, 12, 19 and 20 were
  replaced by amendments.
- **Gates at `d81a449f`:** frontend unit tests, 193 files and 4389 tests (arc-offload run `8b514d6b`); ESLint
  (`579a0d1e`); type check (`e0b70018`); contrast (`da541a2b`); markdown lint, no issues; ruff; pyright, no errors; the
  browser suite, 102 passed and 1 skipped (`content-security-policy.spec.ts`, which runs only against a deployed site;
  `0c49afc6`); the backend suite, 2092 passed.
- **Evidence:** a read-only lookup (headless Codex) mapped each clause to the test that carries it; its claims were
  spot-checked at source. The checks the criteria require from before this work (`OrderedMovieRow.test`,
  `list-order.spec`, `back-to-results.spec`, and the scans' baseline in `axe-baseline.ts`) are unchanged from the base.
- **Met:** 4, 5, 6, 8, 9, 11, 13, 15, 17, 18 and 23. For 23, touch sizes measured with touch emulation, not on a
  device: at 800px the controls button 167×48, "Read more" 104×48 and the pop-up's tiles 79×57; at 1280px with touch
  the panel's marks 65×57 and "Review or log" 204×48.
- **Not met:** 16 and 22, for missing browser checks: at 390px the tagline above the overview and the facts below the
  controls button; at 800px the credits band and the button under the overview; and the tablet menu's tiles. Fixed as
  task 6.2 (`d9be98a0`), approved by the Owner at 10:35 am CT ("Yes, agreed as proposed").
- **Hand checks:**
    - Undo with the sheet open at 390px: a tap reached it, but the keyboard couldn't, since the sheet holds focus, and
      the notice covered the sheet's tiles and close button. Fixed by the amendment below and 6.2: the notice rests
      16px above the sheet, and Escape, Alt+T and Tab reach Undo.
    - At 800px the menu doesn't hold focus; Alt+T then Tab reach Undo.
    - The back link at 1280px, signed in: drawn as a pill in 2 of 5 full-page screenshot runs, never in 20 viewport
      captures, with its computed style correct before and after each capture. Cause not found; captured in the inbox.
- **The 2026-12-15 amendment** (the panel's tiles, and the notices over the sheet; `32989e11`): no review of its own.
  The independent pass reads the amended plan, as agreed by the Owner at 12:06 pm CT.
- **Since the walk:** `movie-detail.spec.ts`'s only removed lines are the sheet's tile checks, moved whole into a
  helper that the 800px menu shares. The criteria are re-walked at the settled head before they're marked.

## 2026-12-15 — Criteria verification — pass 1

- **Stage and rubric:** verification of criteria 4 to 6, 8, 9, 11, 13, 15 to 18, 22 and 23 against the whole diff
  (`239ceafb` to `d9be98a0`), Class Heavy, cap 2. validate-criteria at work-unit scope and testing-standards: each
  clause carried by a check that can fail for it, and the product doing what the criterion and its requirements say.
- **Runner:** headless Codex (the host's review route, `gpt-6.3-astra` at xhigh) on a disposable clone at `d9be98a0`,
  with the task list's criterion marks removed; `independent`, no session files loaded, the author's walk withheld.
  792 s. Its focused runs: Vitest 134 and 299 tests across 35 files, and 28 Chromium cases across six specs plus two
  list-order cases, all passing; its probes reproduced the three product findings.
- **Kept:** `prompt-verify-pass1.md`, `report-verify-pass1.md`, `probes-verify-pass1/`.
- **Gates at `d9be98a0`, the same head:** frontend unit tests, 193 files and 4389 tests (arc-offload run `0c2c149d`);
  ESLint (`1561e9f0`); type check (`425fd46c`); contrast (`f23bddbe`); markdown lint, no issues; ruff; pyright, no
  errors; the browser suite, 102 passed and 1 skipped (`385292b0`); the backend suite, 2092 passed.
- **Counts by verified grade:** 14 minor, none unsupported. Re-graded major to minor: F1 (needs a desktop window
  about 360px wide with a scrollbar beside the page; phones overlay theirs, and the row still shows two people and part
  of a third), F2 (needs a tagline with one unbroken run of about 40 characters), F11 (a test gap; the reviewer's own
  held-response probe showed the stars clear at once).
- **Shared cause:** F4, F5, F6, F7, F8, F12, F13 and F14: a clause that names several widths, forms or a return trip
  got its check at one of them.
- **Dispositions (12 fixed, 2 rejected; approved by the Owner, 12:31 pm CT, "yes, agreed"):**
  - Product, both local corrections: F2 a long unbroken tagline widened the page (the tagline wraps anywhere, as the
    title and names do); F3 an overview or tagline of spaces kept an empty row (both trimmed before the page decides).
  - Checks: F4 the credit line under the title at 1280px; F5 the sheet's stars and the 1280px touch arrows measured;
    F6 the writers' count where the band first appears at 800px; F7 the phone's overview open after a round trip; F8
    the back link's label hidden at 800px; F9 Tab through the credit line and band; F11 a touch clear shown while its
    save is held; F12 Tab before any hover at 1280px; F13 the panel's icons and the pop-up's dimmed stars; F14 where
    the sheet and the menu sit.
  - Rejected: F1 (phones overlay their scrollbars; only a desktop window about 360px wide reaches it), F10 (Home's
    hero passes no source rule and isn't changed; the tests show what a caller passing none gets), and F12's ask for
    hover and the stars' steady box in each form (the criterion asks those once).
- **Fixes landed (task 6.3, uncommitted):** each new check seen failing against a break and restored after (unit
  run; browser runs `d15bd00a`, `cf1223bd`, `ce095002`); the texts case failed against the old code (`b9ae2e47`).
  Corrections made while building: a long word in the overview already wrapped, so its check was dropped and only the
  tagline changed; 6.2's menu tile checks were measuring mid-animation (one 1.9px failure on clean code; a probe read
  the menu at 348px opening and 360px at rest), so both pop-ups now wait out their opening before measuring, after
  which the case passed eight runs of eight (`ac05b56a`). F8's hidden label passed vacuously when the link wasn't
  found, so the link's full name is checked too. The eight specs then passed (`53181be5`).
- **Committed:** `8868f9d0` (task 6.3), on the Owner's "great. yes, go ahead" (1:28 pm CT), which also answered the
  report's ask to accept F3's check as a browser case, since jsdom can't measure the gap.
- **Fix check, round 1 since pass 1:** approved in the same reply. Headless Codex (the host's fix-check route) on a
  fresh clone at `8868f9d0`, the reviewed version `d9be98a0`, with pass 1's report copied in as the account's
  findings. Kept: `prompt-verify-pass1-round1.md`, `report-verify-pass1-round1.md`,
  `probes-verify-pass1-round1/`. About 9 minutes; its focused runs passed (Vitest 65 tests, Chromium 8 cases).
  - **Closure:** F2, F3, F5, F7, F8, F9, F11, F12 and F13 closed; F4, F6 and F14 partly closed (N1 to N3); F1 and
    F10 rejected, untouched.
  - **Counts by verified grade:** 4 minor, none unsupported. N1 the desktop credit line could sit below the title
    line (R8 puts it between the title and the year's line). N2 the phone-to-tablet path stops at 800px, so the
    writers' return at 1280px is checked only on a band first shown on desktop. N3 the sheet's left edge and the
    menu's place across, its width and its staying in the window go unchecked (R22: under the button, 360px or the
    window less 16px, inside the window). N4 two new lookups use CSS and XPath, against the testing strategy's E2E
    Test Structure rule.
  - **Origin:** N1 to N3 the fixes for F4, F6 and F14; N4 the fixes for F3 and F11. Shared cause for N4: this
    unit's specs use CSS or XPath in seven more places, from earlier tasks; six have a semantic route, and the
    seventh, the decorative still, is found inside the image fixture module, which the rule exempts.
  - **Dispositions (all 4 fixed, local corrections; approved by the Owner, 1:51 pm CT, "yes, agreed"):** N1 the
    desktop credit line ends above the year; N2 the phone case widens on to 1280px and finds both writers named; N3
    the sheet's left edge, and the menu under and across its button, 360px wide and inside the window; N4 the two new
    lookups and the six older ones made semantic, the closed sheet's scroll lock checked by behavior.
  - **Loop:** no second round, as recommended and approved. Trend: no critical or major finding at any look.
  - **Fixes landed (task 6.4, uncommitted):** N1 to N3 seen failing against breaks (`b64e111f`, `56eeeff8`); the new
    lookups measured equal to the old ones at 390, 800 and 1280px; the closed sheet's body check dropped as already
    covered by the button's role and focus, which failed on a page left hidden (`b484ca54`). Eight specs pass
    (`6b42d5db`). The blank-row gap and the held stars' fill seen failing in their new form (`c1c02623`, `7214633a`);
    the merged credit checked absent from the band. The menu's width and containment seen failing (`8446701a`). The
    scroll-lock check passed a lock left on under a programmatic scroll (`ac7450a6`), so it scrolls by wheel now,
    failing against it (`6f352056`). Final: type check `7b7613ee`, both specs `2b4b02af`, the wheel case 4 of 4
    `abcc89ce`. The fix check's loop ends here; the remaining residual is these folds, read once by the author.
  - **Found in the sweep, outside the approved set:** three DOM queries inside `evaluate()` from earlier tasks, also
    against the E2E Test Structure rule: the credit line's spans (clipping), the merged credit's `closest("p")`, and
    the panel mark's icon. Raised to the Owner with 6.4's report. Approved (2:33 pm CT, "yes, go ahead"): the
    first two rewritten in 6.4 (`8a4642a5` failing against a clipped name; the measure matching the old exactly,
    `44234bea`); the icon kept, having no role, label or text; 6.4 committed as one commit.

## 2026-12-15 — Criteria verification — close

- **Gates at `b4e87f5f`:** frontend unit tests, 193 files and 4398 tests (arc-offload run `ea8e631e`); ESLint
  (`9509305d`); type check (`da70c2bf`); contrast (`a6a4dbd7`); markdown lint over 144 files, no issues; ruff; pyright,
  no errors; the browser suite, 103 passed and 1 skipped (`2f3b9f46`); the backend suite, 2092 passed.
- **Re-walk at `b4e87f5f`:** 15, 16 and 22 met, carried by the checks 6.2 to 6.4 added; 23 met, its touch sizes
  measured again with touch emulation, now including "Read more" at 1280px (104×48), which the first walk didn't
  record: at 800px the button 167×48, "Read more" 104×48, the tiles 79×57; at 1280px the marks 65×57, "Review or log"
  204×48.
- **Marked:** 4, 5, 6, 8, 9, 11, 13, 15, 16, 17, 18, 22 and 23 `[x]` with evidence notes; 21 stays open for staging
  (6.5). ADR-060 `Accepted (2026-12-15)`; the task list's and PRD's status Complete; 6.1 `[x]`. Uncommitted, pending
  the Owner's approval.
- **Loop end:** converged after pass 1 and one fix-check round, under the cap of 2; no pass 2.
- **Evidence notes:** each cited file checked at source against its criterion's clauses, by test name; 4, 9, 17
  and 18 corrected from a first draft that named files from a keyword search. ADR-060's body: no planning IDs or
  history; it records D30, the one later decision the PRD gives this ADR.

## 2026-12-15 — Code review — pass 1

- **Author check** (code-review-author over `239ceafb...ab6717e3`): mechanical scans of every added line, with no
  finding. No debug output or markers; no `any`; the one new cast (`as MediaQueryListEvent` in the viewport helper)
  carries its comment; the bare `testing-library/no-node-access` suppressions follow the base's practice (11 there); the
  `test.skip` calls are target guards with reasons; `#333` fills a placeholder image in test data; no planning
  references in code. Cut at the scans on the Owner's direction for this diff's size (below).
- **Independent review: the Owner's call**, 3:36 pm CT: "at this diff size, I'd recommend chunking local delegated agent
  review (codex, astra)". Run as code-review-standard's chunked local-carrier mode: three fresh closure-chunk reviewers
  in parallel, then one fresh seam-and-aggregate reviewer. This repository's adversarial-review override lists the
  chunked modes as not used; the Owner's direction for this review overrides it.
- **Runner:** headless Codex (the host's review route), each on its own disposable clone at `ab6717e3`.
- **Partition** (73 files): A, the controls (13 files); B, the page frame, content and images, with ADR-060 and the
  documents (32); C, people and credits, with the page's browser coverage (25). The PRD, the draft and the task list
  are context, not targets, reviewed at their own boundaries.
- **Kept:** `prompt-code-review-chunk-{a,b,c}.md`; reports to follow.
- **Ran:** chunks 3:38 to 4:01 pm CT (C 10 min, B 13, A 23), the aggregate 4:02 to 4:16 pm. Coverage complete in
  every chunk; the aggregate carried all 13 chunk findings (the split finding raised in B and C, merged), dropped none,
  and added one seam finding. Kept: `report-code-review-chunk-{a,b,c}.md`, `report-code-review-aggregate.md`,
  `prompt-code-review-aggregate.md`, `probes-code-review-{chunk-a,chunk-b,chunk-c,aggregate}/`.
- **Counts by verified grade:** 2 major, 11 minor, none unsupported. Re-graded major to minor: the label lookup (only
  an address the app never writes reaches it), the failed image's flag (needs a refresh that changes the image's path
  in the same visit), and the 360px gutter (as verification's F1).
  - Major: the notice over the tablet menu's stars after a mark (R22 names only the sheet, so its fix needs an
    amendment); the back link's focus ring outside its backing, over the still.
  - Minor: the label lookup; the failed image's flag; the 360px gutter; focus moved below the window on a resize; a
    focused row arrow going inert; the pop-up's empty stars on `layer-02`; the poster's w500 below 2×; the roadmap's
    person links; the completion record's counted stars; DOM queries in the browser measurements; the spec's size.
- **Dispositions (approved by the Owner, 4:19 pm CT, "yes, agreed"):** 11 fixed as one batch, CR1 after an R22 and
  D32 amendment that the next pass reads; CR5 rejected (as verification's F1) and CR13 rejected (the criteria name the
  spec for its cases; the cases share their helpers; `list-order.spec.ts` merged at 1,431 lines). The ordered rows'
  arrow focus captured in the inbox. Next: a fix check of the batch, then a second complete pass, chunked.

- **Fix batch, pass 1** (uncommitted; checks done by the time below). Each new check was seen failing before its fix.
  - Unit, red then green: `from=constructor` names "Back to Results" (CR2); a same-film refresh with new paths shows
    both images again (CR3); a focused arrow at the row's end, and arrows leaving below `md`, hand focus to the list
    (CR7); the pop-up's empty stars resolve to `border-strong-02` in dark mode (CR8); the poster's `w500` sits in a
    `(min-resolution: 2dppx)` source (CR9). Red runs `13def94e`, `37502d72`, `f59742b2`.
  - Browser, red on `ab6717e3`'s code (`763ce1af`, `488a7e59`) then green: the tablet menu's notice rests above it,
    also after a wheel scroll, and the next press rates (CR1; the full movie routed under the tracking film's ID
    and title, as the reviewer's probe did; a first attempt that merged the saved record through `route.fetch` never
    showed the controls' button, cause not traced); the back link's halo at 1280px and 390px (CR4); the poster at 1.5× loads
    `w342` (CR9); focus moved by narrowing 1280px to 390px settles in view (CR6).
  - CR6 needed more than the finding's one-shot check: a trace showed the button in view at the hand-over and pushed
    out one frame later, when the credit line refits (`b66e0b8d`). `keepFocusInView` keeps the control in the window
    until the visitor's first input or focus moves on; the case now needs two equal readings in view, and passed 3 of
    3 (`0763a9a3`). The halo case first read the ring mid-transition; it now polls.
  - CR1 generalizes the sheet's property: `--notice-clearance`, the distance from the window's foot to the open
    pop-up's top, kept on resize, scroll and the menu's re-placement; a menu reaching above the window leaves notices
    at the foot.
  - CR12: the mark's icon and name, the crew name's lines and the cast cards are now read by ranges over, and
    `listitem`s inside, found elements; each matched the old reading exactly (`ae49ccb5`). Two queries in
    `page-width` and `phone-width` predate the branch and stay.
  - CR10 and CR11 corrected; the three coverage accounts name the four new browser checks.
  - Checks: ESLint (`641a503b`), type check (`bb4d2103`), related unit tests (112 files, 1581 tests, `937bf33a`), the
    film page's eight specs (41 passed, `cff81cd0`), markdownlint on the six changed documents.
- **Batch follow-up** (the advisor's look before the report, 5:00 pm CT on):
  - CR1, the menu high in the window: probed at 800×884 with the button just under the navbar, the notice sat at
    54–120px, over the navbar's foot (0–65) and the controls' button (80–128), not clipped. D32 says notices sit high
    with the menu; a rule that puts them on the side with more room is put to Andrew. The case now waits for the
    notice to rest, trial-presses each star within 1s, and checks the page really scrolled; the final press alone
    would have passed on the old code by waiting out the notice.
  - CR7: a probe on the browse stack showed a blank click then a wheel to the row's end pulling focus to the list
    (the blur's null `relatedTarget` kept the hand-over pending). The blur now clears it unless the arrow went inert or
    left the page; a unit case covers it.
  - CR6: `keepFocusInView` is past the approved one-shot check (reported as a deviation); it now also stops after a
    second, and has its own unit tests. Seven new unit tests and the CR7 case failed under breaks (`10b5d37b`), and
    pass restored (17, `b390d1bb`).
  - CR4: screenshots at 1280px and 390px show the page's color under the ring; the halo reads `rgb(242, 232, 206) 0px
    0px 0px 4px`, the background in light mode.
  - Records: the task list's 6.2.b and 6.4 notes and the completion record's notice lines carried forward.
  - CR1's case, corrected: on the fixed code its wheel never moved the page (already at its end, `8726ed1c`), so the
    earlier scroll passes proved nothing; and its trial presses passed on the old code (`2aa9cecb`), so they went.
    The case scrolled to the end had opened the menu high. Now two cases at 800×884: scrolled 180px as the reviewer's
    probe did, the menu low, the notice's foot 16px above it and still 16px after the page scrolls up 120px; scrolled
    to the end, the menu high, the notice below the menu, the button and the bar, inside the window.
  - **Andrew, 5:24 pm CT:** notices take the menu's roomier side ("More-room side"), and the two older lookups go to
    the inbox ("Inbox"; captured). R22, D32 and the amendment entry reworded to match before commit.
  - The high case failed on the always-above rule (`9acba99e`, notice over the bar, button and menu). Without the scroll
    listener the low case still passed (`b3296b82`): the menu's re-placement already tracks a scroll, so the listener
    went. Without the lift the low case fails at its first check (`8d4b27ed`, gap -665).
  - The low case first opened the menu high: pressing Watchlist while the menu still opened left the page at its end
    (a readout with waits held it at 180px, `9d3ca3af`; suspected Playwright's scroll into view catching the menu
    mid-placement, not proved). Both cases now wait for the menu to hold still. Break C (re-placement watched only
    for 0.5s) fails the low case at the follow check, 136 against 16 (`1ee0dfe9`); both pass twice (`42d6ba85`).
  - CR6 again: the eight specs failed the narrowing case once (`60cafae9`). Under 6× CPU throttling it failed bounded
    (3 of 4, `a3c069ca`) and unbounded (4 of 4, `4fe2d9da`): the observer's first report arrived 800ms late with the
    pre-shift ratio, and no fresh one came in time (`39ce8f57`). `keepFocusInView` now reads the control's box each
    frame for 60 frames (longer in time on a busy page), stopping on input or blur; a scrollbar press fires
    `pointerdown` in Chromium, so a drag stops it there (Firefox and WebKit not installed to check). Its seven unit
    tests failed under breaks (`01b8c13d`, `4a8bef00`) and pass (`1615cf9f`); the case passes 3 of 3 throttled
    (`83bb4679`) and plain (`44184470`).
  - **Final checks:** ESLint (`eec64108`), type check (`3b12055d`), related unit tests (113 files, 1589 tests,
    `d20cd07d`), the film page's eight specs (42 passed, `b73e7b1f`), markdownlint on the changed documents.
- **Batch follow-up, 2026-12-16** (the advisor's second look, then Andrew):
  - CR1: a probe showed the low menu's notice over its button (notice 374–440px, button 400–448px), so the 5:24 pm
    "clear of the button in both cases" was wrong; told Andrew plainly. **Andrew (answered by 7:30 am CT 12-16):**
    "Clear menu + button". The clearance now measures the menu with its button; R22, D32, the amendment entry, the
    task list's note and the coverage accounts say so.
  - The menu cases now wait for the menu's opening animation to end and for it to sit under its button before
    pressing; pressing earlier left the page at its end, which logged `scrollY` showed stopped once they waited
    (`d156b09b`). The low case failed on the menu-only rule (-40, the notice over the button, `d156b09b`) and with no
    lift (-410, `49833916`); both pass 6 of 6 under 6× CPU throttling (`a0d6b897`) and 4 of 4 plain (`b55997ce`).
  - CR7 in Chromium: paging to the row's end hands focus to the list; a blank click then a wheel to the end leaves it
    on the body. jsdom has no `inert`, so the unit cases don't reach that half of the blur rule.
  - CR6 widening: from a scrolled 390px page with the button focused, widening to 1280px lands Watched at 329–386px,
    below the bar (65px).
  - CR8: `verify-contrast` checks `border-strong-02` on `layer-02` at the 3:1 UI threshold in every palette, and passes
    (`7f8f29ab`, again `b778a2e5`).
  - **Final checks:** ESLint (`8695632c`), type check (`0bca790f`), the full frontend unit suite (194 files, 4412
    tests, `ed85cded`), contrast (`b778a2e5`), the film page's eight specs (42 passed, `08a44bd7`), markdownlint.
    Not run: the production build, Firefox and WebKit (the scrollbar press stopping the watch is checked in
    Chromium only), the backend (no backend change).
- **Committed** on Andrew's word (8:02 am CT 12-16, "yes, agreed"): `dcfc9237` the R22 and D32 amendment (planning),
  `f3ee163a` the fix batch (incidental - discovered during code review). Next: a fix check, then pass 2, chunked.
- **Code review — fix check, round 1 since pass 1** (Andrew, 8:06 am CT 12-16, "yes"). Runner: headless Codex, the
  host's fix-check route (`gpt-6.2-sol`, xhigh), on a disposable clone at `f3ee163a` with the aggregate report copied in
  as `review-probes/prior-report.md`. Target `git diff ab6717e3 f3ee163a`; the account lists CR1–CR13's approved
  actions and the corrections (CR1's two-step rule, CR6's frame watch, CR7's blur rule, the two lookups left out).
  Kept: `prompt-code-review-pass1-round1.md`; report to `report-code-review-pass1-round1.md`.
- **Ran:** 8:07 to 8:19 am CT, 722 s; `codex-run` gave the model's summary at the runner path and the full report under
  `review-probes/` (no path in the brief's text). Kept: `report-code-review-pass1-round1.md` (the full report),
  `report-code-review-pass1-round1.summary.md`, `probes-code-review-pass1-round1/`; clone removed.
- **Counts by verified grade:** 1 major, 5 minor, none unsupported. Held: CR2, CR3, CR7, CR8, CR9, CR10, CR11; CR4's
  product fix (its check is FC4); both rejections respected.
  - FC1 major: at 800×460 the menu's notice covered the bar or the button as the page scrolled; `menuClearance`
    compares raw room (the bar inside it) and ignores the notice's height and the foot's 80px inset, so in short
    windows the notice can land on the menu or its button. Short windows at these widths include phones turned
    sideways.
  - FC2 minor: `keepFocusInView` counts the window from y=0, so focus moved by widening (and by Escape from a scrolled
    menu, which predates the batch) can sit wholly under the sticky bar. Shared cause with FC1: the bar's 65px read as
    visible window.
  - FC3 minor: the high case checks only relations, not the foot's inset; neither case presses a star or Undo while
    the notice shows. FC4 minor: the halo check passes a halo the ring's own colour. FC5 minor: the mark measurement
    passes with the icon gone. FC6 minor: the completion record says four amendments; the PRD lists five.
- **Decision:** Andrew approved the set (9:12 am CT 12-16): FC1 with an R22/D32 amendment for short windows, FC2–FC6
  as proposed.
- **A design question in the fix:** the 844×390 sweep showed the menu opens above its button in short windows, so the
  approved fallback (just above, over the bar, whole) covered the menu's top tiles at 3 of 8 positions. Asked; Andrew
  chose "Never the menu": the usual sides first, then whole and clear of menu and button over the bar or below the
  usual foot, then over the button just past the menu, never the menu; stacked notices in the shortest windows remain
  a limit. PRD R22, D32 and the amendment entry carry it.
- **Fixes (uncommitted):** `noticePlacement.ts` (the rule and a store the open pop-up reports to, the menu's controls
  apart from its button) replaces `--notice-clearance`; the default toaster measures its notices' stacked height
  through the ref Chakra's types omit; the controls button and the marks take a scroll margin of the bar plus ring
  room, which `keepFocusInView` reads as covered; the specs gain the short-window sweep (800×460, 844×390), the low
  case unscrolled with a star pressed at its coordinates, the high case's foot inset and Undo, two focus cases
  (widening, Escape), the halo's colour and 3:1 contrast in both modes, the icon over its name; docs and the
  completion record (count dropped) follow.
- **Red runs:** short-window sweep on the old code `78bb1ae4`/`8f0be4ec`; breaks `fc098268` (FC2 both cases, FC5
  three marks, star press under a notice at the foot) and units `05fcd2d6` (7 of 9 placement, the margin test);
  FC4 with the halo in `{colors.ring}` `52ba2c28` (an earlier break with a missing token, `78824631`, only removed
  the halo). Sweep geometry logs `5933efb4`, `70e79a86` (rule 3 reached at 844×390 step 7).
- **Green runs:** changed cases ×2 `f3e613bd` (18); throttled 6× ×3 `132b14a8` (21); lint `6f955bfa`; type-check
  `4ba0b8eb`; full unit suite `4f9e26e1` (195 files, 4422 tests); eight specs `f835cc69` (46 passed).
- **Below before the bar:** the second tier first took the roomier side, which put the notice over the bar at
  800×460 while it fit whole below (against D32's cost of hiding navigation and the coverage wording); within Andrew's
  choice it now sits lower than the usual foot first, over the bar only where that fails. Red on the roomier order:
  units `4569f885`, the 800×460 sweep `0b54c6db` (with the high case's foot inset red under a 16px-low break). The
  Undo press was not seen red: a modal-menu break (`90f541ab`) failed earlier, at the placement check. Green: units
  `428668ff`, menu cases ×2 `b8fd9901` (8), eight specs `62635841` (46).
- **Committed** (Andrew, "yes, agreed", 2:20 pm CT 12-16): the amendment `b3024bca` "docs(arc): place notices in
  short windows", then the fixes `6fff3de2` "fix(movie): keep notices and focus clear of the bar". Next: offer fix
  check round 2 of the two.
- **Code review — fix check, round 2 since pass 1** (Andrew, 2:23 pm CT 12-16, "yes, go ahead"). Runner: headless
  Codex, the host's fix-check route, on a disposable clone at `6fff3de2` with round 1's report copied in as
  `review-probes/prior-report.md`. Target `git diff f3ee163a 6fff3de2`; the account lists FC1–FC6's approved actions
  and the corrections (the "Never the menu" rule with below before the bar, the store and measured height, the scroll
  margin, the hover hold and the sweep, the Tab before the light-mode halo). Kept:
  `prompt-code-review-pass1-round2.md`; started 2:24 pm CT.
- **Ran:** 2:24 to 2:36 pm CT, 713 s, `gpt-6.2-sol` xhigh (runs.jsonl). Kept: `report-code-review-pass1-round2.md`
  (the full report), `.summary.md`, the events, `probes-code-review-pass1-round2/`; clone removed.
- **Counts as reported:** 1 major, 6 minor. Held: FC2, FC3 (the 884px cases), FC6. Verified at source:
  - R2-1 major, confirmed: `noticeBottom`'s last return takes the button's edge without checking the other; a
    taller menu (long title) at 844×390 or the standard one at 800×300 puts one notice over the menu while the
    opposite edge holds it whole and clear (hand-computed through the rule: 844 → inset 324, notice 0–66 over menu
    36–318; the other edge 324–390 clears it).
  - R2-2 minor, confirmed: the usual-foot and lower-than-foot branches measure below from the pop-up's bottom only;
    where that sits under the bar the notice can cross it with room lower (one notice under ~211px, or four stacked
    at 390px).
  - R2-3 minor, confirmed: the sweep never requires a step to move the page or the menu.
  - R2-4 minor, confirmed: `luminance` drops the ring's alpha.
  - R2-5 minor, confirmed as described; a hidden-paint mutation, not a removed or misplaced icon.
  - R2-6 minor, confirmed in part: R22, today's amendment entry, the completion record and 6.2.b's new note state
    "never the menu" without D32's limit; 6.2.b's first bullet is the record of what 6.2.b first built.
  - R2-7 minor, confirmed: QUICK-REFERENCE claims both modes at 390px; the phone halo runs dark only.
- **Same defect elsewhere** (advisor, then a brute-force sweep of `noticeBottom` on `6fff3de2`: windows 200–900,
  menus 182/230/282px, both opener sides, 1–3 notices, every 3px of position, against the least a notice could cover
  in the order menu, button, bar, gap). Shared cause with FC1: the tiers hold the 16px gap above everything but the
  menu. The rule covers the bar where a closer spot covers nothing (one notice, 154 positions at 360px+ with the
  standard menu), the button likewise (66), and the menu where a spot clear of it exists (two notices, 302); one
  notice beside the standard menu never covers it needlessly at 360px+. A single notice has no spot clear of a menu
  taller than the window less two notices (a very long title at 390px). Kept as `author-oracle.mjs` with the probes.
- **Proposed** (to Andrew, before 2:44 pm CT): the order notices give up (usual foot, gap, bar, button; the menu last and
  least) as Andrew's call with an R22/D32 amendment carrying the single-notice limit; R2-1 FIX as a least-given-up
  choice with the sweep as a unit property test and the reviewer's 844×390 long-title and 800×300 windows in the
  browser; R2-2 FIX (falls out); R2-3 FIX (each step moves, room checks restated as invariants); R2-4 FIX
  (composite); R2-5 DECLINE recommended (paint is outside FC5's approved claim) or a pixel read; R2-6 FIX in part
  (6.2.b's first bullet is history); R2-7 FIX. Then fix check round 3.
- **Decision:** Andrew approved the set (2:44 pm CT 12-16, "yes, that works"): the give-up order with an R22/D32
  amendment (single-notice limit stated), R2-1–R2-4 and R2-7 fixed, R2-6 in part, R2-5 declined.
- **Fixes (uncommitted):** PRD R22, D32 and a new amendment entry; `noticeBottom` rewritten as the least-given-up
  choice among the places worth trying (the usual sides by room, lower than the foot, the window's foot, under the
  bar, beside each part with and without the gap, the window's top), costed menu overlap, button, bar, gap; the
  unit tests restated (gap before bar, the other edge, least of the menu) plus a grid property test against a
  1px brute-force scan; the browser sweep adds 844×390 under a long title and 800×300, ten steps from the button low
  to under the bar, each required to move the page and the menu, each reading judged against every whole place in the
  window (a pixel's slack on the measured notice only), and at least one reading past the usual sides; the halo check
  paints the ring over its halo before measuring; QR's phone halo wording; the coverage accounts, completion record
  and 6.2.b note carry the order and the limit. The wide author sweep (330,786 cases) leaves misses only in windows
  of 240px or less with the menu covered anyway, from the 7px gutter the rule counts as the button.
- **Red runs:** units on the old rule `e755145f` (5 of 13 failed: gap before bar, under the bar, the other edge, least
  of the menu, the grid); the final sweep on the old rule `f36c67eb` (844×390 long title and 800×300 failed); the sweep
  without its scroll `7abd6965` (all four, `moved`); the halo with a 6% red ring `d1b4d1e1` (`ringStandsOut`). An
  earlier sweep without slack failed the new rule at single steps on 1px rounding (`cb0e1780`, geometry in the
  scratchpad); the slack now applies to the measured notice only.
- **Green so far:** units `698d7b78`/`a4c0869e` (13), sweep `7dd25930` (4), lint `073865d1`, type-check `b888d66d`,
  related units `9d159196` (111 files, 1548 tests).
- **Green:** the menu cases under 6× CPU throttling ×3 `9533a388` (18 passed); the eight specs `db7d3d27` (48 passed);
  after a tidy (the room above written as top less gap and bar, two comments) units `a86c733b` (13) and type-check
  `9560338e`. Not run: the full unit suite after the rewrite (related only), the production build, Firefox and WebKit.
- **Advisor before the report, taken:** 6.2.b's "amended twice" count dropped; the gap is now graded (how much of it a
  place keeps, in the rule, the unit oracle and the sweep), since an all-or-nothing gap put a notice 1px from the
  button where 10px was free under the bar (`menu([141,323],[330,378],445)`); R2-2's own geometry (205px, the menu
  scrolled under the bar) is a named unit case; the sweep must end with the button under the bar. Red: units on the
  old rule `ac7529c0` (8 of 15), on the all-or-nothing gap `c59ea1de` (the graded case and the grid). The earlier 12-16
  amendment entry stays as dated history; the new entry supersedes it. Shared causes: CR1, FC1, R2-1 and R2-2 patched
  one tier each of a contract never stated; the PRD now states it (what notices give up, in order) and one function
  enforces it under a property test, so the fix sits at the cause.
- **Green:** units `86920e1f` (15), lint `cb6065d9`, type-check `101cb966`, full unit suite `6839e584` (195 files,
  4428 tests); the wide author sweep leaves misses only at 240px or less, where the menu is covered whole and the rule
  counts the 7px gutter as the button.
- **Green, final:** the menu cases under 6× CPU throttling ×3 `a49d54ac` (18 passed); the eight specs `0f4b3a07` (48
  passed). Not run: the production build, Firefox and WebKit; the Undo press is still not seen red.
- **Committed** (Andrew, "yes", 4:04 pm CT 12-16): the amendment `268e0ce6` "docs(arc): set what notices give up in
  short windows", then the fixes `a6c91e42` "fix(movie): give notices the place that covers least". Next: offer fix
  check round 3 of the two (R2-1 was major).
- **Code review — fix check, round 3 since pass 1** (Andrew, 4:04 pm CT 12-16, "yes"). Runner: headless Codex, the
  host's fix-check route, on a disposable clone at `a6c91e42` with round 2's report copied in as
  `review-probes/prior-report.md`. Target `git diff 6fff3de2 a6c91e42`; the account lists round 2's approved actions
  (R2-5 declined) and the corrections (the order, the graded gap, the places list, the grid and the sweep). Kept:
  `prompt-code-review-pass1-round3.md`.
- **Ran:** 4:05 to 4:21 pm CT, `gpt-6.2-sol` xhigh. Kept: `report-code-review-pass1-round3.md`, `.summary.md`, the
  events, `probes-code-review-pass1-round3/`; clone removed.
- **Counts as reported:** 1 major, 3 minor. Held: R2-1 and R2-2 at their geometries, R2-3's movement, R2-4's
  compositing, R2-5's decline, R2-6, R2-7. Verified at source:
  - R3-1 major, confirmed by reading: the sheet reports itself as all controls with no opener, so where it fills a
    short window every place covers it equally and the bar breaks the tie, sending the notice to the sheet's foot
    over the stars (390×205, long title); the old rule's last return put it at the top. The sheet is a Drawer with a
    backdrop, so the page and its bar are out of reach while it is open: the bar should not count there.
  - R3-2 minor, confirmed: the sweep's slack is subtracted from menu overlap, so 11 beats 12 and the button and bar
    are never compared where menu overlap is unavoidable.
  - R3-3 minor, confirmed: the three accounts read as a per-obstacle guarantee; the PRD does not say the gap is kept
    as far as the window allows.
  - R3-4 minor, confirmed: no permanent negative case for the halo helper (seen red once at a 6% ring, `d1b4d1e1`).
- **Same defect elsewhere** (advisor; `author-sheetdiff.mjs`, `6fff3de2` against `a6c91e42` over 48,146 sheet
  geometries, 1,526 differ). Shared cause: one rule serves the sheet and the menu, and its order, unit grid and
  sweep were written for the menu; the sheet's backdrop already covers the bar. Two bands: a sheet that fills the
  window (any height) sends notices from its top to its foot (R3-1); where the sheet leaves too little room above
  it clear of the bar (a 182px sheet in windows under 329px, one notice; taller for stacks), notices moved from just
  above it with the full gap to under the bar, 5–7px from it. A 390×205 probe (`f22d3b1c`, long title) measured the
  close button at 12–60, fixed; the tiles at 148–205 at open and the stars at 136–184 scrolled in: the foot covers
  the tiles, then the stars; the top covers the close button and the title.
- **Proposed** (to Andrew, 4:28 pm CT): R3-1 FIX: the sheet reports that it holds the page, so the bar does not count
  beside it (not inferred from a missing opener); the sheet's placements then match `6fff3de2`'s everywhere
  (zero-diff run), and the menu's match `a6c91e42`'s (zero-diff run); the top edge where a sheet fills the window as
  Andrew's call, with a PRD clause; unit cases, the sheet in the grid, the reviewer's 390×205 star press as a
  browser case. R3-2 FIX (exact least, 1px tie on menu overlap, then the rest; red/green on `notice-oracle.mjs`).
  R3-3 FIX (accounts by the order and the samples; PRD states the graded gap). R3-4 DECLINE recommended
  (`d1b4d1e1` is its red run, as for every other check here). Then fix check round 4 (R3-1 major).
- **Approved** (Andrew, 7:42 am CT 12-17, "yes, agreed"): the set as proposed, with the top edge where a sheet fills
  the window. Applying: tests first, seen red on `a6c91e42`; then the fix, the zero-diff runs, the PRD clause and
  the accounts. Commits wait for Andrew's yes, the PRD first.
- **Red on `a6c91e42`:** the three sheet unit cases (the 182px sheet in 320, the sheet filling 205, the sheet grid by
  the closed form `max(0, top − gap − notices)`), run `5cba46b2`; the 390×205 star press, the notice intercepting the
  pointer through a 1.8 s press (m4-mini, exit 1); the sweep's tie (`author-tie.mjs`: the top edge over the button and bar
  accepted against the least).
- **Fix:** `NoticeObstacle.modal` (required; the sheet true, the menu false; in the store's equality); beside a modal
  pop-up the bar is 0. Zero-diff: sheets against `6fff3de2`, 0 of 48,146; menus against `a6c91e42`, 0 of 362,952.
  The sweep compares menu overlap within 1px as a tie, then the rest; slack stays on the button, bar and gap; the
  clear filter is exact (see the throttled entry below). PRD: R22 (the sheet's clause, the graded gap), D32 (the bar costs nothing above the sheet; the
  window's top where the sheet leaves too little room, as the stated exception), the 12-17 amendment entry. Accounts:
  the order, the ten readings within a pixel, and the 390×205 sheet case.
- **Green:** units `96708fa6` (18); the tie probe; lint `02fbe571`; type-check `4aad64cb`; related `8c63cf12` (111
  files, 1553 tests).
- **Eight specs** `e392ae82`: 49 passed, with the 390×205 press.
- **Throttled ×3, first** `6ba34658` (desktop-wsl, CPU at most 31%): 2 of 21 failed, both in repeat 2. 800×300 at
  step 9 judged a notice as covering more than it must; 800×460 never read still within 5 s at one step.
  Instrumented, ×5 of the two sweeps (m4-mini): the 800×300 case again, 2 of 5; 100 readings, and in every one the
  app's inset equals the rule applied to the test's own measurement, and the measured notice equals the inset. Cause
  (the oracle): where the scroll leaves the menu at 53–235, the notice at the window's foot covers 1px of it,
  unavoidably; the slack's clear filter (`overlap <= slack`) counted that menu as clear with a negative distance, so
  the measured place took a full gap shortfall `[1,0,0,16]` against the exact least `[1,0,0,0]`; at 52–234 it passed.
  The old subtraction hid it. Fix: the clear filter is exact; the slack stays on the button, bar and gap and the
  menu's tie, so each favours the measured place. Replayed over the 100 readings: 2 false failures before, 0 after;
  `author-tie.mjs` adds both readings (accepted) and a needless gap shortfall (caught), 7 of 7. The 800×460 timeout did
  not recur in the 10 instrumented runs; unexplained so far.
- **Throttled ×3, with the oracle fix and the logging** `1a6d0d6f` (m4-mini): 21 passed; 120 readings, every one the
  rule's place on the test's measurement, none judged covering more than it must, none unsettled. The 800×460
  timeout has not recurred in 8 instrumented runs of that sweep; it stays unexplained (runner CPU at most 31%, so
  not shown to be load). Lint and type-check exit 0 on the final spec. PRD: a single notice covers only the sheet's
  close; a stack can reach its tiles (R22, D32, the entry).
- **Eight specs, final spec** `ec182eb6`: 49 passed. Not run: the production build, Firefox and WebKit, the full
  unit suite since `6839e584`. Ready for Andrew's yes on the two commits (PRD first).
- **After the advisor's last pass:** the sheet clause is worded as a comparison (the window's top, over the sheet's
  top where its close sits, rather than its foot where its stars sit), since an ordinary 182px sheet's tiles may
  start within 66px of its top; the sweep's test is renamed "gives up no more than any place in the window would, as
  the page scrolls" (the eight specs ran before the rename; lint after). Kept under
  `probes-code-review-pass1-round3/`: `author-tie.mjs`, `author-replay.mjs`, `author-menudiff.mjs`,
  `author-agree.mjs`, `author-sheetdiff.mjs` (now with `modal: true`), the instrumented spec and both readings files.
- **Committed** (Andrew, "yes, agreed", 10:06 am CT 12-17): the PRD `b26558c6`, the fixes `852334e7`. Before round
  4, as recommended: the logged 800×460 sweep ×10 at 6× throttle, pinned to desktop-wsl, where the timeout came.
- **Desktop ×10, throttled, logged** (arc-offload run `3d11af33`, desktop-wsl, CPU at most 52%, up to 3 jobs): 7 of
  10 failed, all "never read still"; 68 completed readings, every one judged right. Failing steps 4–7; the last
  reads show the notice past or sliding past the window's foot (414.98–480.98 in a 460 window; 346 → 392.68), and
  one step never completed a read. Suspected cause, from the toast library's source: a success notice lasts 4 s of
  unhovered time (`statusDurations`), the group resumes the timer on mouseleave, and the sweep rests the pointer on
  the notice only before each scroll, which carries the notice out from under it; on a slow runner the unhovered
  time passes 4 s mid-sweep, the notice closes, and `boundingBox` waits on an element that's gone. Test hold, not
  placement. Unfixed; to Andrew with options.
- **Timing run** `11164fd3` (desktop-wsl; first ten repeats at 6× throttle, last five normal): confirmed. Throttled,
  10 of 10 failed, each at the first read after the notice's time off the pointer passed 4,000 ms (last good reads
  at 4,016–4,428 ms); all completed readings judged right. Normal speed, 5 of 5 passed but spent 2,510–3,785 ms of
  the 4,000: too thin for hosted CI. Andrew approved the fix ("yes, agreed", 10:26 am CT).
- **Fix (uncommitted):** the sweep raises another notice by pressing Watchlist when the shown one has closed; a
  closing notice (`data-state` not open) or one gone between reads gives no reading; the pointer rests where the
  notice last held still; the read's poll allows 15 s for a raise. Lint `d91dbb90`, type-check `48497485`. Proof
  running: the logged 800×460 sweep on desktop-wsl (10 throttled, 5 normal), the notice grep throttled ×3 there,
  then the eight specs.
- **Proof of the fix:** the logged 800×460 sweep on desktop-wsl `b0b7ebd5`: 15 passed (10 at 6× throttle, 5
  normal); 9 of the 10 throttled runs raised another notice mid-sweep (steps 5–6), five reads met a closing notice
  and one a notice gone, each passed over; every reading judged right. Red before it: `3d11af33` 7 of 10,
  `11164fd3` 10 of 10. The notice grep at 6× throttle ×3 on desktop-wsl `9a980d07`: 21 passed. The eight specs
  `654cb581`: 49 passed. Uncommitted; awaiting Andrew's yes on the commit.
- **After the advisor's pass on the fix:** a run where every notice closed and was replaced would have passed, so
  each reading now records whether the notice it read showed before the step's scroll (`followed`), and the sweep
  asserts some later step's notice followed the menu. The hold's comment now says the pointer only stops the
  notice's time to close while over it. Lint `91a5bcaa`, type-check `52f615df`. Running: a scratch copy that parks
  the pointer off the notice for 4.5 s before every read, across the four sweeps ×2 (expected to fail only on the
  new assertion: its red, and the raise path at every step and window); the desktop 800×460 set on the final spec;
  the eight specs.
- **Second chain:** forced closes `986889d8` (desktop-wsl): 8 of 8 failed, each only on "A notice follows the menu
  as the page scrolls", so the raise path held every other check at every step in all four windows; that is the new
  assertion's red. Eight specs on the final spec `6ed8cef2` (desktop-wsl): 49 passed. Desktop 800×460 set on the
  final spec `09fa8519`: 13 passed, 2 failed, both throttled and both in sign-in (the home heading not visible within
  5 s; runner CPU up to 96% with three jobs), before the sweep began. Rerunning with the throttle after sign-in.
- **Rerun, throttle after sign-in** `ef5c44ff` (desktop-wsl, CPU at most 47%): 15 passed (10 throttled, 5 normal).
  The sweep's fix is ready for Andrew's yes on its commit (the spec only).
- **Committed** (Andrew, "yes", 11:51 am CT): the sweep's fix `88bf66ae`. Fix check round 4 covers `b26558c6`,
  `852334e7` and `88bf66ae`; offered.
- **Code review — fix check, round 4 since pass 1** (Andrew, 11:54 am CT 12-17, "yes"). Runner: headless Codex, the
  host's fix-check route, on a disposable clone at `88bf66ae` with round 3's report copied in as
  `review-probes/prior-report.md`. Target `git diff a6c91e42 88bf66ae` (three commits); the account lists round 3's
  approved actions (R3-4 declined), the exact clear filter and the sweep's replacement of closed notices. Brief's
  checks: full unit suite `958a6b76` (195 files, 4431 tests), lint, type-check, markdown lint, eight specs `6ed8cef2`
  (49). Kept: `prompt-code-review-pass1-round4.md`. Started 11:56 am CT.
- **Round 4 ran:** 11:56 am to 12:06 pm CT, 611 s, `gpt-6.2-sol` xhigh, exit 0. 1 major, 4 minor. Kept:
  `report-code-review-pass1-round4.md`, `.summary.md`, the events, `probes-code-review-pass1-round4/`; clone removed.
- **Verified:**
  - R4-1 major as reported, confirmed in part: a stack taller than the window spans it wherever it sits, so no
    placement keeps the stars free (the clamp aligns its foot with the window's, keeping the newest notice, index 0
    at offset 0, in view). R22/D32 state the stack limit for the menu only. Transient: notices close after 4 s.
  - R4-2 minor, confirmed: the oracle's least search is integer-only; a fractional height or edge can leave the
    exact least out (65.5px in 390: top edge [11.5,1,1,0] accepted against the exact foot [11.5,0,0,0]).
  - R4-3 minor, confirmed: the 390×205 case checks `toBeVisible()`, which ignores the viewport.
  - R4-4 minor, confirmed: `followed` records survival only; nothing requires a surviving notice to have moved from
    a place that no longer does.
  - R4-5 minor, confirmed for the three accounts ("the order notices give things up: the menu, then..." is the
    order they keep clear of); 6.2.b and the completion record describe earlier states without a false sentence
    about the current one except 6.2.b's "clear of the pop-up and the bar" for the sheet.
- **Proposed and approved** (Andrew, "yes, agreed as recommended", 12:27 pm CT): F1 (R4-1) re-graded minor, the
  stack limit stated in R22, D32 and a new 12-17 amendment entry, no code (two stacked notices reach the stars under
  about 217px, three under about 328px; stars about 21–69px above the foot; 16px stack gap); F2 exact edges in the
  search (`leastGivenUp`); F3 the 390×205 notice wholly in the window and at its top, before and after the press; F4
  `relocated` replaces `followed`: some step's surviving notice left a place that no longer does for one that does;
  F5 the three accounts reworded to what notices keep clear of, 6.2.b and the completion record declined under the
  ceiling. Then straight to pass 2, chunked (no round 5), since F1 landed as a stated limit.
- **Applied (uncommitted):** the PRD; the spec; the three accounts (markdown lint clean). F2 red then green: the
  committed integer search accepts the reviewer's 65.5px top edge; the fixed spec's own `leastGivenUp` (sliced and
  run) finds the foot `[11.5,0,0,0]` and rejects it; 0 of the 288 kept readings judged failing. Running: the
  reviewer's offscreen and frozen-notice mutations against the committed spec and the fixed spec.
- **F3 and F4 red:** the reviewer's mutations (the toaster serving a frozen obstacle, a frozen notice let close where
  it no longer does, at steps 3–5; the sheet's notice translated to y=−500), sweep at 800×460 only. Against the
  committed spec `c12f6c31`: both pass (the holes). Against the fixed spec `cfce5978`: the sweep fails at "A notice
  moves with the menu as the page scrolls"; the sheet case fails at its first `toBeInViewport`, before the press.
  Lint `bbd1aeef`, type-check `88806abd`. Running: the notice grep slowed ×3 on desktop-wsl (throttle after
  sign-in), then the eight specs.
- **Green:** the notice grep at 6× throttle ×3 on desktop-wsl `d5af7d57`: 21 passed; the eight specs `2042642b`: 49
  passed. Awaiting Andrew's yes on two commits: the PRD, then the spec and the three accounts.
- **Committed** (Andrew, "yes, go ahead, agreed", 1:43 pm CT): the PRD `24505b68`, the spec and accounts `aa787b2b`.
  Next, as approved: pass 2, chunked, no round 5.

## 2026-12-17 — Code review — pass 2

- **Approved:** straight after round 4's fixes, no round 5 (Andrew, 12:27 pm CT, "yes, agreed as recommended";
  "yes, go ahead, agreed", 1:43 pm CT). Chunked as pass 1: three fresh closure-chunk reviewers in parallel, then one
  fresh seam-and-aggregate reviewer, each on its own disposable clone at `aa787b2b`.
- **Runner:** headless Codex, the host's review route (`gpt-6.3-astra`, xhigh).
- **Partition** (77 files): pass 1's, with `noticePlacement.ts`, `keepFocusInView.ts` and their tests added to A (17);
  B 32; C 25; the PRD, draft and task list context. Prior findings: pass 1's and the four fix checks', summarized
  with their dispositions, the five reports copied in under `review-probes/prior/`.
- **Kept:** `prompt-code-review-pass2-chunk-{a,b,c}.md`. Started 1:52 pm CT.
- **Chunks ran:** 1:44 to 2:00 pm CT (C 682 s, B 818 s, A 925 s), exit 0 each; coverage complete (17, 32, 25).
  As reported: A 3 minor, B 4 minor, C 5 minor; no outside-chunk finding. Kept:
  `report-code-review-pass2-chunk-{a,b,c}.md` with events, `probes-code-review-pass2-chunk-{a,b,c}/`; clones removed.
- **Aggregate** started 2:02 pm CT on its own clone at `aa787b2b` with the chunk reports and prior reports copied in.
  Kept: `prompt-code-review-pass2-aggregate.md`.
- **Aggregate ran:** 2:02 to 2:13 pm CT, 668 s, exit 0. Carried all 12 chunk findings, none dropped, added two (a
  seam: clearing by keyboard drops focus before a breakpoint; the stars' 1px browser outline). Coverage 74/74 plus the
  three planning files. It notes the privacy policy's date, scheduled for merge day. Kept:
  `report-code-review-pass2-aggregate.md`, its events, `probes-code-review-pass2-aggregate/`; clone removed.
- **Counts by verified grade:** 14 minor, none unsupported, none critical or major: the pass ends the loop.
- **Verified at source:** F1 `noticeBottom` rebuilds the button as menu foot to button foot, gap included; F2 the
  loading branch and `FilmDetail` mount different back links; F3 genres and certificate untrimmed, blanks counted;
  F4 `listRef` discards `ref()`'s cleanup; F5 Watched focused with `preventScroll` inside a capped, scrolling menu;
  F6/F7/F9 focus kept or handed on across a breakpoint without a reveal (only the controls use `keepFocusInView`);
  F8 the toggle flips `expanded` only; F10 `focusVisibleRing="inside"` with no width; F11 name and comma in one
  `maxW="full"` inline-block; F12 the 1280px case reaches the two-name cap, not measured omission; F13 Clear unmounts
  while focused; F14 the rating recipe styles no focus (shared with the log dialog, as at the base).
- **Correction:** the aggregate's six probe files (`aggregate.md`, `aggregate.spec.ts`, `config.ts`, `entries.md`,
  `package.json`, `placement.mjs`) were lost: the copy used a path relative to the wrong directory and the clone's
  removal ran after it failed. The report and its events are kept; its probe runs are `608cf8a1`, `f9ae7788` and
  `bc82fe71`. No `probes-code-review-pass2-aggregate/`.
- **Dispositions approved** (Andrew, 2:40 pm CT 12-17, "yes, agreed as recommended, incl. the handoff"): F1–F10 and
  F12–F14 FIX as one batch, test-first with each new check seen failing; F11 REJECT (a threshold within a comma's
  width; moving the comma risks widening the phone column). F6, F7 and F9 as one change: `keepFocusInView` extended
  to the film page's focus across a breakpoint, and the Review or log fallback revealed on return. After the batch:
  one fix check (round 1 since pass 2), then § 5b and § 6. The batch goes to a fresh session.
- **Built (uncommitted), 12-17 afternoon:** F1 the obstacle carries the measured button (`opener`) beside the
  controls, `noticeBottom` taking the union itself; F2 `MovieDetail` hands focus from the loading state's Back to
  Results to the film's (the router merges refs without cleanups, so the link's ref takes `null`); F3 genres and
  certificate trimmed, blanks dropped; F4 the list ref returns the scroll hook's cleanup; F5/F7 Watched kept in view
  inside the pop-up while it sizes itself; F6/F9 `keepFocusInView` moved to `components/core`, scrolling the boxes
  that clip a control and leaving the window for a fixed layer or a dialog, `keepPageFocusInView` following the film
  page's focus across an arrangement change, the controls revealed when Review or log returns focus to them, and the
  page's links, buttons and focusable lists given the bar's scroll margin (`theme/scroll-margin.ts`); F8 Show less and
  Read more kept in view after a keyboard press; F10 the people lists' ring outside, 2px; F12 the fixture's third
  director and writer lengthened so the two don't share a 1280px line (916 and 811px in 949px), the third writer now
  the longest crew name; F13 Clear by keyboard hands focus to the first star; F14 the panel's and pop-up's stars draw
  the ring token 2px wide, 2px clear (the shared recipe and the log dialog untouched).
- **Red first:** units `ea9f3acb`: 20 new tests failed, 173 passed, each for its finding, after two reworks: F6's
  query now looks inside the open dialog, and F4's premise moved from StrictMode's double ref call (not made here) to
  the list leaving and returning. F3 was rewritten with queries after lint refused node access: red on the old block
  `6bbd7ac6` (3 failed), green `0cd4b767`. Browser `d9c67789`: the 10 new cases failed for their findings, F12's under
  a scratch omission in the credit line, where the old "desktop reserves and grows the still" passed, as F12 said. F9
  passed against the old code when focused by `.focus()`; reached by Tab from the top it failed (`56d8c42e`), as did
  F13 at all three widths, F14's ring made soft for that run and hard again after.
- **First green run of the eight specs** `38b3351c`: 7 failed, 50 passed. Traced with a scroll probe (`0a13bdea`): Zag
  holds the menu about 100vh above the window until it is placed, and the new reveal of Watched scrolled the window to
  it (424 to 0), breaking the menu cases' page positions (the menu open high, the four sweeps, Escape under the bar).
  Fixed by leaving the window for a control in a dialog (unit red `5e4ba2be`, green `324a1fed`); six of the seven then
  passed (`d8c0f052`). The seventh, the phone case's wheel after widening, found the page at its foot (655 of 655):
  the page's new scroll margin moves every scroll into view, Playwright's before a click included, so the page sat
  lower when it widened and came to rest at its foot as the tablet layout refit; no script scroll call was recorded
  for that move, so the browser's scroll anchoring is the likely mover, not an observed one. HEAD's source passed the
  current spec and fixture
  (`9333e9a2`); mine without the margin rule matched HEAD's trace and passed (`315b4bf9`); with HEAD's fixture
  (`9f9ba437`) or the page watcher off (`bba88a9c`) mine failed the same. The rule stays (focus scrolled into view
  lands below the bar); the case now turns the wheel toward the end with room. With a scroll lock left on (the page's
  overflow hidden before the wheel) it failed 3 of 3 (`8f42adf2`), each time on the upward branch, the page resting
  at its foot; the downward branch has not run since the change. The reveal also stops re-scrolling for
  less than a pixel: the button at its 73px margin was revealed again each frame (red `5df7523f`).
- **Green:** lint `385daab7`; Prettier on the touched files; type check `d0c36951`; related units `3ce28b3c` (116
  files, 1649 tests); the eight specs `dd97b093` (57 passed); markdownlint on the changed documents. Not run: the full
  unit suite, the production build, Firefox and WebKit.
- **Throttled** (the notice cases at 6× CPU ×3, desktop-wsl, up to 97% busy with three jobs): `8f42adf2` 19 of 21,
  `12ae156b` 20 of 21. Each of the three failures was setup's 5 s lookup of the controls button, before any notice,
  in the two short-window sweeps. A probe copy (`34e021eb`: those sweeps ×4 and the 800×300 keyboard case) found the
  page loaded and the button in it when the lookup gave up, visible at 6.8 to 7.5 s, against 5.0 to 5.3 s for the
  loads in time; with the wait lengthened, 12 of 12 passed. Every throttled case past setup passed.
- **Same defect elsewhere:** `LegalTableRegion` (`pages/legal/LegalDocument.tsx:156`), the privacy page's scrolling
  table, a tab stop with `focusVisibleRing="inside"`: F10's ring. Measured (`627d95bd`): Tab to it at 1280px draws a
  solid 1px outline at 0 offset.
- **Committed** (Andrew, "yes, agreed", 6:00 pm CT 12-17): the batch `4178058c`; the cookie table's ring captured
  to the inbox as an errand. Next: offer the fix check, round 1 since pass 2.

## 2026-12-17 — Code review — fix check, round 1 since pass 2

- **Approved** (Andrew, 6:01 pm CT, "yes, go ahead"; one fix check approved with the dispositions, 2:40 pm CT).
  Runner: headless Codex, the host's fix-check route (`gpt-6.2-sol`, xhigh), on a disposable clone at `4178058c` with
  pass 2's aggregate report copied in as `review-probes/prior-report.md`. Target `git diff aa787b2b 4178058c` (one
  commit); the account lists the approved actions (11 rejected) and the changes past the findings' own corrections:
  the focus helper's move and its dialog, fixed-layer and sub-pixel rules, the page's scroll margin, the phone case's
  wheel, the fixture's longer names, the shared settle helper and the accounts. Brief's checks: full unit suite
  `4c052f06` (195 files, 4455 tests), lint `385daab7`, type check `d0c36951`, the eight specs `dd97b093` (57). Kept:
  `prompt-code-review-pass2-round1.md`. Started 6:04 pm CT.
- **Round 1 ran:** 6:04 to 6:14 pm CT, 607 s, `gpt-6.2-sol` xhigh, exit 0. 5 minor, none worse. Held: 1, 2, 3, 5, 6,
  7, 9, 12 and 13, and 10 and 14 but for their checks. Kept: `report-code-review-pass2-round1.md`, `.summary.md`, the
  events, `probes-code-review-pass2-round1/` (its spec, config and package marker); clone removed.
- **Verified at source:** R1 the page's tab stops take a top scroll margin only, so a reveal at the window's foot
  leaves the 2px ring's outer 4px below it (the reviewer's probe: Show less 671.5 to 719.5 in 720, ring to 723.5;
  ours measures the box only); R2 finding 4's correction asked for a StrictMode attach, detach and reattach, and the
  test renders without StrictMode; R3 the task's note sends new page tests to new files, and two went into
  `MovieDetail.test.tsx` (918 to 978); the browser specs were 35 and 145 lines on `main`, 1931 and 1027 now, grown
  across the unit past the strategy's 800-line split; R4 task 5.6 still says inside ring, and 1.7.a's 916 and 811px
  read as current; R5 the star and list ring checks read no colour (`sign-in.spec.ts` compares one with the ring
  token), the check after the crossing uses `toBeInViewport`, which the bar doesn't fail, and the 800×300 case
  reserves 4px for the ring without reading it.
- **Dispositions approved** (Andrew, 6:30 pm CT, "ok, yes - agreed"): R1 FIX (normal use: a keyboard visitor at phone
  width opening the overview), the page's tab stops given a ring's room below as well, the Read more case measuring
  the ring; R2 FIX (unusual: StrictMode replays refs in development only), the test under StrictMode; R3 FIX for the
  two unit tests, moved to a new page test file, and accepted for the browser specs' size (grown across the unit from
  35 and 145 lines on `main`; the loss is navigability, splitting would re-prove 57 cases at completion); R4 FIX;
  R5 FIX, the star and list rings' colour against the ring token, the crossing through the below-the-bar helper, the
  short menu's ring read. One test-first batch; the loop stays closed (minor only), then § 5b and § 6.
- **Built (uncommitted):** R1 the film page's tab stops take a ring's room below (`ringRoom`) as well as the bar's
  clearance above; the settle helper reads a control with its drawn ring (`withRing`), so every settled-focus check
  counts it, and the Read more case reaches Read more by Tab and asserts the ring drawn. R2 the StrictMode test renders
  with StrictMode at the root and counts observers and scroll handlers: the render helper's providers keep a nested
  StrictMode from replaying refs (a probe: nested, attach only; at the root, attach, cleanup, attach). R3 the two
  loading-focus tests in `MovieDetail.loading.test.tsx`, `MovieDetail.test.tsx` back to its `aa787b2b` form. R4 the
  two task notes. R5 the star and list rings' colour against the ring token; the crossing through the settle helper;
  the 800×300 case reading Watched's ring.
- **Red first:** R2 with the cleanup dropped, `0b2858f7` (expected 4 to be 2: the replay's first pair left alive); an
  earlier form with a nested StrictMode failed only at unmount (`9eef4a6e`) and was replaced. Browser `5894d6f4`, on
  the source before R1's fix with both rings made transparent: 8 failed, each on its check: the Read more ring and,
  through the helper, three other settled-focus cases at the window's foot (the controls button after narrowing, the
  crew list, Log's return); the list ring's colour; the star ring's colour at all three widths. The crossing check was
  not reached there (the colour check stops those cases first), so it was not seen failing; the 800×300 case passed
  with its ring read.
- **Green:** related units `60b6e723` (17 files, 210 tests); the people row and loading files `152f839d`, `1d4a1a3e`;
  type check `cee36ba0`; lint `7fcd956a`; the eight specs `05287a77` (57 passed); markdownlint on the accounts. Not
  run since: the full unit suite, throttled runs, other browsers.
- **Committed:** `ccaf975a` (Andrew, 7:14 am CT 12-18, "yes, go ahead"), 11 files. The loop stays closed: this
  round found minor only.

## 2026-12-18 — Merge of `main` — targeted review

- **Merge** (Andrew, 7:18 am CT, "yes, go ahead"): `origin/main` `2274ae2e` (87 commits past the base `239ceafb`)
  merged as `375458bb`. One conflict, `AppLayout.tsx`: `main` moved `BaseLayout` to a route in `App.tsx`; kept that,
  with the film page skipping the width container. `retried-log.spec.ts` and `entry-like.spec.ts` press "Review or log".
  The privacy policy keeps both sides' text at `main`'s date until the merge day. The task list's notes and the
  completion record's follow-up updated. Checks on the merge: type check and lint (m4 mini), the full unit suite
  `2bebedf9` (203 files, 4730 tests), contrast `a6725f83`, the build `c6062051`, the full browser suite `08930e04`
  (162 passed, 1 skipped by its own condition, 15.8 min).
- **Approved** (Andrew, 7:19 am CT): "once the checks pass, don't open the PR yet - let's do a local delegated agent
  *targeted, incremental* review of the merge changes only; no full review pass should be necessary beyond that".
  Runner: the host's review route (headless Codex `gpt-6.3-astra`, xhigh) on a disposable clone at `375458bb`. Target:
  the merge's resolution (`git show --remerge-diff`) and wherever `main`'s incoming change meets the branch's; each
  side on its own merits out of scope. No author leads in the brief. Kept: `prompt-merge-review.md`. Started 7:38 am
  CT.
- **Ran:** 7:38 to 7:49 am CT, 693 s, `gpt-6.3-astra` xhigh, exit 0. 1 minor, none worse. Held: the resolution
  (`AppLayout`, one `BaseLayout` from the routes), `phone-width.spec.ts`'s automatic merge, the privacy policy's both
  texts, the two specs' renames, routing and focus through loading, sign-in drafts, lost saves across widths, React
  Router 8 and jest-dom 8, the CSP's hashes and image host, light-mode surfaces. Its checks: focused units `938bc1ae`
  and six browser probes `93023845` (desktop), both passed. Of 80 branch paths and 156 `main` paths, 3 overlap (ours
  agrees). Kept: `report-merge-review.md`, `.summary.md`, the events, `probes-merge-review/`; clone removed.
- **Verified at source:** M1 `main`'s comment rule (`833bca33`, DEVELOPMENT-RULES' comment style; root `AGENTS.md`'s
  review guidelines) wants no final period on a one-sentence comment and periods on one of several sentences. The
  seven loci hold as reported. Same defect elsewhere: a sweep of all 208 comment blocks the branch adds against
  `2274ae2e` found exactly these seven; its other hits hold under the rule (two comments open on a control's or key's
  name, "Clear" and "Tab"; `BackToCollectionLink`'s docstring ends in its example).
- **Disposition approved** (Andrew, 7:51 am CT, "yes - agreed"): M1 FIX (seen: the source breaks the merged rule),
  the seven comments only, as a comment-only commit and its `.git-blame-ignore-revs` entry; no further review before
  the PR draft (minor only, comments only).
- **Committed:** `67bd5dbd` (the seven comments; Prettier and ESLint clean on them, lines within 120) and `97e121c6`
  (its blame-ignore entry). The merge review closes.
