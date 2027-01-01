# Review Log: explore-filters

## Design review, pass 1 (2026-12-24)

- **Stage and artifact:** the design draft, before its capture commit.
- **Rubric:** draft readiness, design proportionality, design audit and source grounding.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 2 critical, 10 major, 9 minor; none unsupported. The reviewer graded 2, 12 and 7: the
  sort kept by Clear all and the saved place on a pinned page were graded down to minor.
- **Shared causes:** one keyboard list used for every set of choices (F2, F5, F6); addresses read as they come (F7, F8).
- **Dispositions:** 21 fixes, approved and made. New design: F2, F5 and F6 (which choices are checkboxes and which a list),
  F7 and F8 (how an address is read), F11 (a status of its own, and the count on the tablet's pop-up). The rest are
  local corrections.
- **Corrections made with them:** "an exact range" became "a range of the visitor's own"; the reason the genre checkbox's
  border color goes; a problem bullet for a damaged year in an address.
- **Stop reason:** none yet; material fixes withhold convergence.
- **Elapsed:** 17 minutes.

## Design review, fix check, round 1 since pass 1 (2026-12-24)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** 14 of pass 1's 21 fixes resolved, 7 partly (F3, F7, F8, F9, F11, F18 and F19).
- **Findings by verified grade:** 2 major, 6 minor; none unsupported. The reviewer graded 5 and 3: the row's width beside a
  scrollbar, a lone future year in an address, and Space in the language list were graded down to minor.
- **Dispositions:** 8 fixes, approved and made, all local corrections. Made with them: a backwards range in an address is
  put in order before each end is checked.
- **Elapsed:** 9 minutes.

## Design review, fix check, round 2 since pass 1 (2026-12-24)

- **Rubric:** closure, grounding, propagation and new failure, over the change since round 1.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** of round 1's 8 fixes, 3 resolved (F1, F4, F6) and 5 partly (F2, F3, F5, F7, F8).
- **Findings by verified grade:** 2 major, 3 minor, 1 not supported. The unsupported one, graded major by the reviewer, took
  a page's root text size for the browser's own: at a browser's 24px text the wide form starts at 1536px, not 1024px.
- **Recurring cause:** Chakra's `Listbox` for the languages, in pass 1 (F2, F5, F6), round 1 (F5) and here (F2).
- **Dispositions:** 5 fixes, approved and made, and 1 reject. New design: F2 (the languages as buttons, without
  `Listbox`).
- **Elapsed:** 7 minutes.

## Design review, fix check, round 3 since pass 1 (2026-12-24)

- **Rubric:** closure, grounding, propagation and new failure, over the change since round 2.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** of round 2's 5 fixes, 2 resolved (F2, F4) and 3 partly (F1, F3, F5).
- **Findings by verified grade:** 3 major, 1 minor; none unsupported.
- **Dispositions:** 4 fixes, approved with pass 2's and made.
- **Elapsed:** 6 minutes.

## Design review, pass 2, limit reached (2026-12-24)

- **Rubric:** draft readiness, design proportionality, design audit and source grounding, over the whole draft.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 6 major, 3 minor; none unsupported. The reviewer graded 1 critical, 6 and 2: the range
  lists' room in a short window was graded down to major, and rating precision in an address to minor.
- **Shared causes across both looks:** the results' announcement (three findings) and what the count says before a list is
  known (two).
- **Dispositions:** 9 fixes, approved and made. New design: the announcement, through the site's own announcer. Made with
  them: a list opened from a sheet or a pop-up belongs to it; the tablet's foot uses the sheet's words for a failure.
- **Stop reason:** the limit was reached. One fix check followed, with no further pass or check.
- **Elapsed:** 13 minutes.

## Design review, fix check, round 1 since pass 2 (2026-12-24)

- **Rubric:** closure, grounding, propagation and new failure, over the change since pass 2.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Closure:** of the 10 fixes, 7 resolved (F1, F2, F3, F7, F8, F9, F10) and 3 partly (F4, F5, F6).
- **Findings by verified grade:** 1 major, 3 minor; none unsupported. The reviewer graded all four major. Graded down: keys on
  a closed list, since the draft already said nothing applies until a choice; the count's words after a retry, a matter
  of wording; and a count spoken within a tenth of a second of the next choice, which is corrected by the next one.
- **Dispositions:** 3 fixes, approved and made; 1 won't fix (the spoken count's timing).
- **Author's reread:** one ADR line named no category for its "none" (D13); corrected with the fixes.
- **Elapsed:** 6 minutes.

## PRD review, pass 1 (2026-12-24)

- **Rubric:** design proportionality, design audit, spec review and source grounding, over the whole PRD against the
  approved draft.
- **Runner:** independent, a separate session of another model on a throwaway copy; read-only.
- **Findings by verified grade:** 5 major, 9 minor; none unsupported. The reviewer graded 2 critical, 9 major and 3 minor.
  Graded down from critical: a sheet's row that must grow with its value (the PRD already gave the value more lines) to
  minor, and the 48px press at 12px text, short by about 1px in two pop-ups and 9px in the sheet's rows, to major.
- **Confirmed by running it:** the site's own accessibility scan refuses a control that shows "Science Fiction +1" and is
  named "Genre: Science Fiction, Thriller"; the browser tool's standard iPhone profile doesn't set off the iPhone path.
- **Dispositions:** 14 fixes, approved and made. New design: a control's name, and its look while open.
- **Elapsed:** 13 minutes.

## PRD review, pass 2 (2026-12-24)

- **Rubric and runner:** as pass 1, over the whole PRD with its 14 fixes; pass 1's report was given as history.
- **Findings by verified grade:** 1 major, 9 minor, once four of the reviewer's 13 that are one gap (checks that would
  miss something the PRD requires) are taken together; none unsupported. The reviewer graded 9 major and 4 minor.
- **Confirmed by running it:** the longest legal row takes 941px of the 977px it has at 1024px beside a scrollbar, and
  about 1,098px with WCAG's text spacing; a hovered menu's edge falls to 2.69 in Carbon light, 2.72 in Pajamas light and
  2.90 in Primer light over the bar, and to 2.95 in Carbon light over a pop-up. The site's menus do this today.
- **Dispositions:** 9 fixes in the PRD, approved and made, and 1 deferred to an inbox line with a clause in the PRD. No
  fix check: the fixes were a few lines each, and the whole PRD was reread before its commit (`66b22c91`). New design:
  the wide row wraps as a last resort.
- **Stop reason:** limit reached (2 passes at Heavy).

## Task-list review, pass 1 (2026-12-28)

- **Rubric and runner:** task-audit at full depth, source-grounding and executability, over the whole list with the PRD
  and the draft, against `technical/responsive-finish` at `e6cea31d`; independent (headless Codex, gpt-6.3-astra).
- **Findings by verified grade:** 18, none unsupported: 8 major and 10 minor. The reviewer graded 2 critical, 14 major
  and 2 minor. No requirement lacks a task; the gaps are in what tests show, and when.
- **Corrected while checking:** the search box in the test file a task deletes isn't on the Search page. Nothing renders
  it, and it is kept on purpose, so its test is kept too. Checking the shared grid's readers also showed that
  `library.spec.ts` doesn't drive it.
- **Dispositions:** 18 fixes, approved and made, with one clause in the PRD. The reread after them found two more points of
  the same kind, fixed with them. No separate check of the fixes: pass 2 reads the whole list with them in its brief.

## Task-list review, pass 2 (2026-12-28)

- **Rubric and runner:** as pass 1, over the whole list with its 18 fixes, at the same commit; pass 1's report and the
  list it read were given as history.
- **Findings by verified grade:** 10, none unsupported: 2 major and 8 minor. The reviewer graded 8 major and 2 minor. All
  are local corrections: the order of two subtasks, specs to run, and cases to name. None opens the design.
- **Regraded:** the second place that can save a pinned page as 0 needs a press that spans a returning list's arrival, on
  an iPhone, and a visitor who then leaves with the sheet open. It is fixed in a clause, since the PRD already asks both
  saves to use the pinned reading, with no case of its own.
- **Dispositions:** 10 fixes, approved and made. No separate check of them: each is a line or a few, and the whole list was
  reread before its commit.
- **Stop reason:** limit reached (2 passes at Heavy).

## Verification, the author's walk (2026-12-31)

- **Rubric:** the 13 Success Criteria against the whole change from `main` (`40e2bc7b`) to `1c559423`.
- **Gates, each run once on `1c559423`:** backend lint, format, types and 2,678 tests; frontend lint, format, types, 6,631
  tests and the production build; markdown; and the contrast check. All passed.
- **The browser suite in Chromium, 1,075 cases in eight parts:** 1,059 passed, 15 failed and one was skipped (the security
  policy's, which needs a served site), so five of the parts failed. Each of the 15 reported only a missing trace file,
  and no failed check. The likely cause is that the parts were started together from one checkout, so pairs of them
  shared one results folder: a run empties it as it starts, and removes its workers' parts of it as they stop. Eight of
  the 15 fall on such a moment; the other seven, one after another in the sign-in cases, were not matched to one. Run
  again with nothing beside them, all 15 passed, in a run of 34 cases. The parts themselves were not run again.
- **Criteria:** 11 met. Two are open by design: 10 waits for the privacy policy's date, set on the day of the merge, and 13
  is proven on staging after it.
- **Found and corrected:** for criterion 1, `filter-row.spec.ts` showed what a press lands on in four of the row's 15
  windows. The rest had been shown by a check that wasn't kept. That check is now in the spec.
- **The filter specs after that change:** `filter-row.spec.ts` in Chromium, 47 passed; it and `filter-sheet.spec.ts` in
  WebKit and in Firefox, 30 passed in each, with the 46 cases at a set text size skipped there. `filter-popup.spec.ts`
  last ran in those two on `e5316913`, and neither it nor the code it drives has changed since. With the last choice in
  each list made unpressable, the new check fails and names those choices.

## Criteria verification, pass 1 (2026-12-31)

- **Rubric:** Success Criteria 1 to 12, each clause for the code that does it and the test that would fail without it, with
  the criteria's marks and the author's walk withheld.
- **Runner:** independent (headless Codex, gpt-6.3-astra) on a throwaway copy of `85c94763` with ADR-079 accepted; it ran its
  own probes in Chromium and WebKit.
- **Findings by verified grade:** 1 major, 8 minor; none unsupported. The reviewer graded 1 critical, 6 major and 2 minor.
  Graded down: a lost scroll place from critical to major, since it costs no saved data; a press that takes 12px text and
  a tap under the open control, and a year typed again within a second, to minor; and four gaps in tests over behavior
  that is right today, to minor.
- **What it corrected:** the author's walk had eight of the criteria as met that weren't shown to be. Three failed in the
  code (3, 6 and 8), and five had a clause no test held (1, 2, 4, 9 and 12). All eight are open again.
- **Dispositions:** 9 fixes, all local corrections, approved. One half of a finding is left out of its fix: pressing every
  choice for real in every window, since each is already found under a press there, and pressed at each text size.
- **Elapsed:** 16 minutes.

## Criteria verification, fix check, round 1 since pass 1 (2026-12-31)

- **Rubric:** closure, behavioral grounding, propagation and completeness, and new failure, over the nine fixes
  (`9ce9daf9`, read against `85c94763`), with the criteria's marks withheld.
- **Runner:** independent (headless Codex, gpt-6.2-sol) on a throwaway copy, with its own probes in Chromium and in the
  component tests.
- **Findings by verified grade:** 5 minor, none unsupported, and all in the tests. The reviewer graded 1 major and 4 minor.
  Graded down: a count said twice that a test can miss, since the site says it once today.
- **Closure:** four fixes resolved, among them all three to the code; five resolved in part (the actions, the count, the
  scan, the pinned page and the row's room). No new fault for visitors.
- **Found at source too:** the author's own planted fault, a count said twice, had got past cases that should have failed,
  which the author's first report of it missed.
- **Dispositions:** 5 fixes, all local corrections to tests, approved and made. Each passes on the code as it is and fails
  on a fault planted for it.
- **Stop reason:** converged. No second round: the fixes are minor, in tests alone, and each was shown to catch its fault.
- **Elapsed:** 12 minutes.

## Code review, pass 1 (2026-12-31)

- **Rubric:** intent and scope, correctness, compatibility, verification quality, maintainability and the repository's own
  rules, over the whole change (`7c76ef1e` to `02e32f05`), with the commit messages, the task list and the completion
  document withheld.
- **Runner:** independent (headless Codex, gpt-6.3-astra) on a throwaway copy, with its own probes in Chromium, Firefox and
  WebKit. The author's own read of the change ran beside it.
- **Findings by verified grade:** 1 major, 11 minor, none unsupported. The reviewer graded 4 major and 6 minor. One more came
  from a case it saw and left unexplained, and one from the author's read.
- **Graded down, each reproduced by the author:** WCAG's text spacing, which puts the end of Science Fiction 2 to 4.5px over
  the next genre in a sheet 382 to 397px wide, as on many phones; a notice over one to three choices of an open rating list, after a failed request
  in a window 1024 to 1280px wide and 550 to 640px tall; and focus hidden after a phone 320px wide is turned with a list
  open, by keyboard.
- **Harmless where it happens:** Alphabetical kept after two quick language choices. The last language is in Latin script,
  where the sort still applies.
- **What the author's read missed:** two quick presses on one checkbox leave it on. `main` does the same.
- **Dispositions:** 8 fixes and 4 won't fix, approved.
- **Found while fixing:** the turned phone closes the sheet in all three browsers, and the same text spacing cuts Science
  Fiction in a tablet's pop-up too. The fixes cover both. The spacing's widths were first given 15px too high, since desktop
  Chromium keeps that much of the window for a scrollbar.
- **Elapsed:** 17 minutes.

## Code review, fix check, round 1 since pass 1 (2027-01-01)

- **Rubric:** closure, behavioral grounding, propagation and completeness, and new failure, over the eight fixes (`3cd7b5c7`,
  read against `02e32f05`), with the author's account of them withheld.
- **Runner:** independent (headless Codex, gpt-6.2-sol) on a throwaway copy, with its own probes in all three forms.
- **Findings by verified grade:** 2 minor, none unsupported, as the reviewer graded them: the overview gives `field-03` to the
  open From and To lists, where only their closed controls have it; and a test that compares films by name would compare
  nothing if the cards were ever named another way.
- **Closure:** six fixes resolved, and two in part (the film lookups and the overview). No new fault for visitors.
- **Found by the author beside it:** one more cast without a comment, in `useMovieCollectionUrl.test.tsx`. The search for more
  had listed it and the author passed over it.
- **Pass 1's grades, looked at again:** the text spacing stays minor with its corrected widths, which take in common phones,
  since it needs a visitor who sets wider spacing.
- **Dispositions:** 2 fixes and 1 won't fix, approved and made (`9e59076e`).
- **Stop reason:** set ahead with pass 1's approval, which stops the code review here if this check finds nothing major. It
  isn't convergence by a clean second pass: pass 1 had one major, now fixed.
- **Elapsed:** 12 minutes.
