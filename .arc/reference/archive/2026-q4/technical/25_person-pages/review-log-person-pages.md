# Review Log: person-pages

## Design review — pass 1

- **Date:** 2026-12-18. **Stage:** design draft. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 13
  minutes.
- **Rubric:** draft readiness (divergence), design proportionality, design audit, source grounding (artifact scope).
- **Files:** `draft-pass1.md` (e743f83bbeb4), `prompt-draft-pass1.md` (810c7085245b),
  `report-draft-pass1.md` (fd062c32493e).
- **Findings by verified grade:** 10 major, 7 minor. The reviewer graded 3 critical, 13 major, 1 minor. All come from the
  original draft.
- **Dispositions, approved by the Owner 2026-12-18 (3:13 pm CT):** 17 fixes, 6 of them new design.

| # | Grade | Finding | Fix | Tag |
| --- | --- | --- | --- | --- |
| F1 | major (reviewer: critical) | One saved place per person loses the first of two visits | Each step back holds the link pressed and its height in the window | new design |
| F2 | major (reviewer: critical) | "Back" can't return to "Known for" or an opened biography | As F1; the row or the biography is opened to the link, with a fallback | new design |
| F3 | major (reviewer: critical) | The name pressed on a film can be three links | As F1; the step holds which of them it was | new design |
| F4 | major | An opened biography leaves the grid's rows wrong | The shared grid measures again when anything above it changes height | local correction |
| F5 | major | The role line's rule contradicts the Tarantino example | The line counts every film shown; ties go by number of films | local correction |
| F6 | major | No rule for which Wikipedia article to link | The article TMDB names, or a search for the name where it names none | new design |
| F7 | major | The rows' arrows lose their place to hand focus | To the first person in view; ADR-060's list focus superseded too | new design |
| F8 | major | The privacy policy's request counts miss person pages | Added, with the effective date, in the same pull request | local correction |
| F9 | major | Captions under a role filter can be read two ways | The character under Actor, none under a crew filter, whole in "known for" | new design |
| F10 | major | Choosing a role drops the way back; the role leaks into the collection's link | The list is passed on; both links leave the role out | local correction |
| F11 | minor (reviewer: major) | A title and year can match two films | The very year first; no link if two still fit | local correction |
| F12 | minor (reviewer: major) | Other wordings of reused recordings get through | "Archive", "archival" or "archived" as a whole word | local correction |
| F13 | minor (reviewer: major) | Comparisons counted with an earlier "Self" rule | Recounted with one rule | local correction |
| F14 | minor (reviewer: major) | The response's size omits fields | 15 KB and 322 KB | local correction |
| F15 | minor (reviewer: major) | The Pugh popularity example is wrong | Corrected | local correction |
| F16 | minor (reviewer: major) | Two descriptions of today's names are wrong | Corrected | local correction |
| F17 | minor | Claims without the code that does them | Named | local correction |

- **Shared causes:** "Back" held a page and not a place on it (F1, F2, F3, F10, all major); numbers and examples counted with
  an earlier version of a rule (F5, major; F12, F13, F14, F15, minor).
- **Corrections while grounding the fixes:** the counts of people with an adult film to leave out (7 and 8) and of people with
  a film that credits them twice (174 of 601); the read returns each film's characters, not a finished caption; the privacy
  policy also gains the list "Back" follows, as something the site keeps in the browser; the forecast grew by 100 to 200 lines.
- **Result:** not converged (material fixes). Fix check approved, and run below.

### Fix check, round 1 since pass 1

- **Date:** 2026-12-18. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 8 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Files:** `draft-pass1-round1.md` (a0280a59a82a), `prompt-draft-pass1-round1.md` (a8c3da055436),
  `report-draft-pass1-round1.md` (f6ca08c0c0e9).
- **Findings by verified grade:** 2 major, 10 minor. The reviewer graded 9 major, 3 minor. All come from pass 1's fixes.
- **Dispositions, approved by the Owner 2026-12-18 (4:45 pm CT):** 12 fixes, all local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major | The loading, error and not-found states' "Back" goes to a collection | The shared link reads the list itself |
| F2 | major | The role line's weight can be read per film or per role | Per role, by its own credit; the server works it out |
| F3 | minor (reviewer: major) | The text link and the film card pass on only an address | Both gain the state, made at the press |
| F4 | minor (reviewer: major) | A biography can link one film twice | Only the first mention that fits links |
| F5 | minor (reviewer: major) | The saved height can be out of view | The link goes just inside the window, clear of the bars |
| F6 | minor (reviewer: major) | A few Wikipedia credits can't be exact | Recorded as accepted limits |
| F7 | minor (reviewer: major) | Two reused recordings get through | Any word starting "archiv" but "archivist" and "archives" |
| F8 | minor (reviewer: major) | Focus on a partly shown person moves the row | The first person wholly in view, once the row settles |
| F9 | minor (reviewer: major) | The browser's Back isn't always at the top today | Said for another film or person only |
| F10 | minor | The count of films with two characters includes blanks and repeats | 25; blanks and repeats are skipped |
| F11 | minor | The response's size doesn't say what it measures | Popular films' people, signed out |
| F12 | minor | The search suggestions' component isn't named | Named |

- **Shared causes:** pass 1's fix for "Back" named the list but not every link that has to read or carry it (F1, major; F3,
  F4, F5, minor).
- **Corrections while grounding the fixes:** the recount with F7's rule moved four numbers (261 to 260 films the genres give
  back, 417 to 416 parts as oneself, 50 to 49 "Himself" or "Herself", 30 to 32 reused recordings in other words).
- **Result:** verified major findings, so a second round was recommended and approved.

### Fix check, round 2 since pass 1

- **Date:** 2026-12-18. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 7 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Files:** `draft-pass1-round2.md` (240ce0446014), `prompt-draft-pass1-round2.md` (be53f8c398f0),
  `report-draft-pass1-round2.md` (6fb32510ffc5).
- **Findings by verified grade:** 6 minor. The reviewer graded 4 major, 2 minor. F2, F4 and F6 come from pass 1's fixes; F1, F3
  and F5 from round 1's.
- **Dispositions, approved by the Owner 2026-12-18 (4:59 pm CT):** 6 fixes, all local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: major) | A poster can be taller than the room between the bars | Its top shows |
| F2 | minor (reviewer: major) | The place "Back" lands on can stay unused and act later | Taken as the page opens, loaded or not |
| F3 | minor (reviewer: major) | One recording credited as "(Footage)" still shows | Recorded as accepted; matching it would drop a real part |
| F4 | minor (reviewer: major) | Four Wikipedia biographies get no linked credit | The exception is dropped; they get the search link |
| F5 | minor | Three counts don't say what they count | Said in each place |
| F6 | minor | The largest response is slightly off | 324 KB |

- **Corrections while grounding the fixes:** the 416 parts as oneself counted six well-known people twice; with each person
  counted once they are 406, with 157 under the person's name and 49 "Himself" or "Herself". F1's top edge is the draft's
  own rule, since the app's focus handling shows whichever edge is nearer.
- **Result:** converged, with no material fix in the last look. Stopping here, with no third round or second pass, was
  recommended with the set.
- **Trend:** critical and major findings, design pass 1: 10, then 2, then 0.
- **Residual:** round 2's six repairs were read through by the author after they landed, and not checked independently.

## PRD review — pass 1

- **Date:** 2026-12-18. **Stage:** PRD. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 12 minutes.
- **Rubric:** design proportionality, design audit (spec point), spec review (detailed), source grounding (artifact scope).
- **Target:** the PRD over the film cards (`32a872b3`) merged with `main` (`d4e89c41`).
- **Files:** `prd-pass1.md` (ac7550e82e9e), `prompt-prd-pass1.md` (4b62c8141013), `report-prd-pass1.md` (ee9debb29ae6).
- **Findings by verified grade:** 3 major, 8 minor. The reviewer graded 8 major, 3 minor. All come from the original PRD.
- **Dispositions, approved by the Owner 2026-12-18 (8:48 pm CT, "yes, agreed"):** 10 fixes, 2 of them new design; 1 won't fix.

| # | Reviewer's | Grade | Finding | Trigger class | Action | Tag |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | 4 | major | Choosing a role can leave the grid spaced for the wrong card height | normal use | The grid works out its rows again when the caption line comes or goes | local correction |
| F2 | 5 | major | Nothing tests the goal that 600 films are as quick as 30 | normal use | One comparison before merge, within 100 ms | new design |
| F3 | 6 | major | Only the film cards get the margin that keeps focus clear of the top bar | normal use | Every link and button on the page has the film page's margins | local correction |
| F4 | 1 | minor (reviewer: major) | The "Seen" count is described differently from the cards' marks | unusual | Said to be the marks the cards show, with a test | local correction |
| F5 | 2 | minor (reviewer: major) | "Up to thirty minutes behind" is wrong | normal use | Corrected; the delay is accepted | local correction |
| F6 | 3 | minor (reviewer: major) | A reply that is only `null`, a number or true/false gives 500, not 502 | contrived | Won't fix: no saved reply looked so, and the visitor sees the error page either way | none |
| F7 | 7 | minor (reviewer: major) | It doesn't say when landing after "Back" is finished | unusual | Landing happens once | new design |
| F8 | 8 | minor (reviewer: major) | Signing in or out doesn't reread a person page that isn't open | normal use | Said, with a test for the earlier visitor's marks | local correction |
| F9 | 9 | minor | No rule for two parts in one film with different billing | seen | The credit that gives most decides | local correction |
| F10 | 10 | minor | A few of the draft's reasons, and one ADR disposition, are missing | normal use | Added, with D27 under ADR-069 | local correction |
| F11 | 11 | minor | Some claims don't name the code behind them | normal use | Named; `TextLink`'s own comment is corrected too | local correction |

- **Shared cause:** the page was said to behave as an existing one without reading what that code does here (F1 and F3, major;
  F4, F5, F8, minor). Every other line of that kind was reread at source, with one correction.
- **Corrections while grounding the fixes:** R31 moves a row at once, where the rows' own `reveal` glides; § 6 says how the
  page's scroll margins and the phone bottom bar's planned ones fit together.
- **Result:** not converged (material fixes). Fix check approved with the set.

### Fix check, round 1 since pass 1

- **Date:** 2026-12-18. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 7 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Files:** `prd-pass1-round1.md` (afbca015b9de), `prompt-prd-pass1-round1.md` (1c30cbee4fec),
  `report-prd-pass1-round1.md` (4e88905ffe6d).
- **Findings by verified grade:** 5 minor. The reviewer graded 4 major, 1 minor. All come from pass 1's fixes.
- **Dispositions, approved by the Owner 2026-12-18 (8:59 pm CT, "ok, agreed, yes"):** 4 fixes, all local corrections; 1 won't
  fix.

| # | Grade | Finding | Trigger class | Action |
| --- | --- | --- | --- | --- |
| F1 | minor (reviewer: major) | A read during sign-out can still hold the old visitor's marks | unusual | Won't fix: leaving the page cancels the read, signed-out cards and the count show no marks, the next sign-in clears it, and every page works this way |
| F2 | minor (reviewer: major) | While a save is on its way, the card changes before the count | normal use | Said in R20 |
| F3 | minor (reviewer: major) | Very short windows can't keep a whole poster clear of the top bar | unusual | "Where the window has room" in R1 and criterion 14 |
| F4 | minor (reviewer: major) | The speed goal says "opens", but the check starts once the data arrives | normal use | Goal 8 starts once the films have arrived; § 6 says replies are sent uncompressed |
| F5 | minor | Nothing tests that landing happens only once | unusual | Added to R39 and criterion 14 |

- **Found while verifying:** the site sends every reply and script uncompressed. A separate concern; captured in the inbox on the
  Owner's approval.
- **Result:** converged, with no material fix. No second round, on the Owner's approval; pass 2 approved in the same answer.
- **Trend:** critical and major findings, PRD pass 1: 3, then 0.

## PRD review — pass 2 (limit reached)

- **Date:** 2026-12-18. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 13 minutes.
- **Rubric and target:** as pass 1, with pass 1's and its fix check's findings and what was done about them.
- **Files:** `prd-pass2.md` (f26662173579), `prompt-prd-pass2.md` (a1d9c8937865), `report-prd-pass2.md` (d170e1255a5a).
- **Findings by verified grade:** 1 major, 6 minor. The reviewer graded 4 major, 3 minor. F2 and F5 come from pass 1's or its
  fix check's fixes or the rules they touch; the rest from the original PRD.
- **Dispositions, approved by the Owner 2026-12-21 (7:13 am CT, "yes, agreed"):** 6 fixes, all local corrections; 1 won't fix.

| # | Grade | Finding | Trigger class | Action |
| --- | --- | --- | --- | --- |
| F1 | major | The privacy wording says closing the tab clears the "Back" steps, and reopening it brings them back | normal use | R37 says so, with one sentence that covers the policy's other items kept until the tab closes |
| F2 | minor (reviewer: major) | Two rules disagree about focus when "Back" lands after a slow load | unusual | Focus on the loading state's back link stays, with the page at its top; anywhere else, the page goes to its place |
| F3 | minor (reviewer: major) | Narrowing the window can remove the name that has keyboard focus | unusual | Won't fix: it needs focus tracking for a rare case, and in Chromium the next Tab goes on from where the name was (not tried in Firefox or Safari) |
| F4 | minor (reviewer: major) | "No link carries the role" would break returning after sign-in | normal use | The rule covers links to films, people and collections; the sign-in link keeps the role |
| F5 | minor | The "Seen" rule doesn't cover logged viewings or failed saves | normal use | Both said and tested |
| F6 | minor | It doesn't explain how phone visitors can tell the cast cards are links | normal use | The chosen look stays, with its reason in D19 |
| F7 | minor | A few more claims don't name the code behind them | normal use | Named |

- **Result:** not converged (one material fix). Fix check approved with the set; no third pass, which would be over the limit,
  was recommended, since the one major finding is a wording correction.
- **Trend:** critical and major findings, PRD pass 1: 3, then 0; PRD pass 2: 1.

### Fix check, round 1 since pass 2

- **Date:** 2026-12-21. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 6 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Target:** as pass 2, with the film cards at `9d65ac79`.
- **Files:** `prd-pass2-round1.md` (ee17f4fb26df), `prompt-prd-pass2-round1.md` (00e40fc6d182),
  `report-prd-pass2-round1.md` (03e9d0189220).
- **Findings by verified grade:** 4 minor. The reviewer graded 2 major, 2 minor. All come from pass 2's fixes.
- **Dispositions, approved by the Owner 2026-12-21 (10:13 am CT, "yes, agreed"):** 4 fixes, all local corrections.

| # | Grade | Finding | Trigger class | Action |
| --- | --- | --- | --- | --- |
| F1 | minor (reviewer: major) | "Back" can still scroll focus out of sight if the visitor tabs to the footer while a page loads | unusual | One rule in place of the cases: once the visitor has moved focus, the page doesn't land |
| F2 | minor (reviewer: major) | "A new tab has no steps" isn't true of a duplicated tab | normal use | Said in R27; criterion 15 names search text and session restore |
| F3 | minor | The role's test forgets the "Back" that may carry it, and nothing tests that signing in ends the walk | normal use | Both in criterion 9 |
| F4 | minor | The "Seen" test checks the count and not the card | normal use | The card's Watched button is in criterion 10 |

- **Shared cause:** pass 2's F2 and this round's F1 are one gap, where focus may be when a delayed landing comes; the rule now covers
  every place.
- **Result:** no material fix in this round. **Stop reason for the PRD's review: `cap-exhausted`.** Pass 2, the last the Class allows,
  fixed one major finding, and only another full pass could call the PRD converged. The Owner ended the review here, with no
  further round or pass.
- **Trend:** critical and major findings, PRD pass 1: 3, then 0; PRD pass 2: 1, then 0.
- **Residual:** these four fixes were read through by their author after they landed, and not checked independently.

## Design audit on pickup, before the task list

- **Date:** 2026-12-21. **Runner:** independent (headless Codex, gpt-6.3-astra), beside the session's own source check.
- **Rubric:** design audit (spec point), focused on what merged since the PRD was checked, the work planned beside it, and the
  four fixes of pass 2's fix check. Asked for by the Owner (1:12 pm CT, "yes, go ahead"); it is not a third PRD review pass.
- **Target:** the PRD at `2d6bf05f`, the branch with `main` at `9bbe192e` merged in.
- **Files:** `prd-audit.md` (e82002035842), `prompt-prd-audit.md` (1b5b087bc773), `report-prd-audit.md`.
- **Result:** the design holds. The four fixes of pass 2's fix check are now checked independently, and hold but for F1's case.
- **Findings by verified grade:** 1 minor. The session's own check adds two wording corrections.
- **Dispositions, approved by the Owner 2026-12-21 (1:26 pm CT, "yes, agreed"):** 2 wording fixes; 1 won't fix.

| # | Grade | Finding | Trigger class | Action |
| --- | --- | --- | --- | --- |
| F1 | minor | Focus on the footer, reached while a page loads, is pushed out of view when the page arrives | unusual | Won't fix: the film page does the same today, and the next Tab or scroll brings focus back |
| S1 | minor | The header and § 6 say the cards and the paging fix are still to merge | seen | Fix the wording |
| S2 | minor | § 6 says replies are sent uncompressed, which #344 ends | normal use | Fix the wording |

## Task-list review — pass 1

- **Date:** 2026-12-21. **Stage:** task list. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 14
  minutes.
- **Rubric:** task audit at full depth (grounding through source grounding at artifact scope, and its eight categories),
  the task-generation workflow's Steps 2 to 9 and the task-list formatting strategy, testing standards and test-first.
- **Target:** the task list and the PRD with its wording fixes, uncommitted, on the branch at `2d6bf05f`.
- **Files:** `tasks-pass1.md` (4200d94df984), `tasks-pass1-prd.md` (0d8d26f3934a),
  `prompt-tasks-pass1.md` (afe44f05c3a3), `report-tasks-pass1.md` (e05cec9c8805).
- **Findings by verified grade:** 5 major, 10 minor. The reviewer graded 10 major, 5 minor. All come from the original
  task list.
- **Dispositions, approved by the Owner 2026-12-21 (2:06 pm CT, "yes, agreed"):** 15 fixes, all local corrections.

| # | Grade | Finding | Trigger class | Action |
| --- | --- | --- | --- | --- |
| F1 | major | The film page's browser spec changes a task after the code that breaks it (2.6), and Explore's check is a task of its own (2.3) | normal use | Each spec change and run lands with its code |
| F2 | major | Billing order is lost between the films (1.2) and the rankings (1.3) | normal use | 1.2 keeps each film's counted credits, inside the service |
| F3 | major | Nothing tests that biography links carry the collection's query | normal use | They use the shared rule, with a test |
| F4 | major | "Known for" is never tested beside the working filter, nor a role the header leaves out | normal use | A page test in 4.4 |
| F5 | major | The speed comparison has no defined end to its timings | normal use | Both timings watch "Films" alone, to a defined frame, with a role that changes what shows |
| F6 | minor (reviewer: major) | Two page tests that expect plain names change only after the task that breaks them | normal use | Both change in 2.5; one's check for person links could never fail, and gets a real one |
| F7 | minor (reviewer: major) | Null genres accepted on a credit fail the list item's own validation | normal use | Null becomes an empty list as the credit is read, with a test |
| F8 | minor (reviewer: major) | The route test named can't show the page container | normal use | `AppLayout.test.tsx`'s table |
| F9 | minor (reviewer: major) | R12's and R11's exceptions lack tests: "archives", other languages, a person flagged adult | normal use | Added |
| F10 | minor (reviewer: major) | The four-line cut and the 320px label are shown only in jsdom | normal use | Measured in the browser specs |
| F11 | minor | The fixtures send a runtime of 0, which the read wouldn't | seen | The read sends none, and the fixtures match |
| F12 | minor | No test presses a person's character or job | normal use | The browser spec presses it |
| F13 | minor | The walk can leave Explore before its position is saved | normal use | It waits for the save, as the return spec does |
| F14 | minor | The geometry helper can't move the grid down the page | normal use | 2.3 extends it; the note is corrected |
| F15 | minor | 3.6 has a single sub-task | seen | Folded into 3.6 |

- **Shared cause:** F1, F6 and F8 name tests and checks by where a part is built, not by what already checks the page it
  changes. F3, F4, F10 and F12 test parts apart where the criterion lives in their meeting.
- **Result:** not converged (five material fixes). A fix check was approved with the set; no second pass was
  recommended, since every fix is a contained edit to the list.
- **Trend:** critical and major findings, task-list pass 1: 5.

### Fix check, round 1 since pass 1

- **Date:** 2026-12-21. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** about 8 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Target:** the task list after pass 1's fixes, uncommitted, on the branch at `2d6bf05f`; the PRD unchanged since pass 1.
- **Files:** `tasks-pass1-round1.md` (b8c75cf8bf6f), `prompt-tasks-pass1-round1.md` (4d2ae75369d6),
  `report-tasks-pass1-round1.md` (0961cc5d0ab9).
- **Findings by verified grade:** 1 major, 5 minor. The reviewer graded 4 major, 2 minor. F1 and F5 come from pass 1's
  fixes (F12 and F10), F3 and F4 from fixes that went partway (F4 and F9), and F2 from the original list.
- **Dispositions, approved by the Owner 2026-12-21 (2:49 pm CT, "yes, agreed"):** 5 fixes, all local corrections; 1
  won't fix.

| # | Grade | Finding | Trigger class | Action |
| --- | --- | --- | --- | --- |
| F1 | major | 2.6's spec presses a character, which opens a person's page before 2.7 gives the specs people | normal use | The press moves to 2.7's spec; 2.6's component test shows the character inside the link |
| F2 | minor (reviewer: major) | 2.3's run leaves out `browse.spec.ts`, which checks Search's grid under a tall heading | normal use | Added to 2.3's run |
| F3 | minor (reviewer: major) | 4.4's page test can pass with the filter applied to "Known for" | unusual | The row holds a released film the person directed, which stays |
| F4 | minor | The adult-flagged person's reply needn't include an adult film | normal use | One passing film and one flagged, and which one shows |
| F5 | minor | 3.6 caps the whole "Back" link at 320px, where the PRD caps its name | normal use | The name is measured |
| F6 | minor (reviewer: major) | No test that a genre list of the wrong type fails the read | contrived | Won't fix: TMDB never sends one, and an implementation would have to take it for null; the loss is one film left off instead of a failed read |

- **Result:** converging; one material fix, which came from a pass 1 fix. The Owner approved the set with no further
  round or pass, so the review ends here. **Stop reason:** the Owner stopped it, after the session rechecked the fixes.
- **Trend:** critical and major findings, task-list pass 1: 5, then 1.
- **Residual:** these five fixes are checked by their author, not independently. The author's sweep after them, on the
  shared cause, named the browser specs each task that changes shipped code runs, and kept the geometry helper's defaults
  for its other suites; that too is unreviewed. The settled list is `tasks-final.md`.

## Verification

### Author criteria walk

- **Date:** 2026-12-22. **Target:** the branch at `0c6f1bb9` (with `main` at `3e328dde`), plus the uncommitted ADR
  statuses and effective dates.
- **Result:** criteria 1 to 15 met, each with its evidence beside it in the task list. Criterion 16 waits for staging.
- **Gates:** backend 2,336 tests; frontend 5,077; types, lint, format, pyright, ruff, build, contrast, dependency audit,
  session hooks, markdown and generated types all pass. Browser suite: 295 passed and 3 failed in two shards, each of the
  3 on a missing trace file (`ENOENT`) after a second browser run was started on the same machines; the three spec files
  then passed whole, alone. The walk back passed in WebKit (alone) and Firefox.
- **Independent pass:** recommended, and approved by the Owner (11:10 am CT, "yes, agreed"). Cap 2 (`Heavy`).

### Criteria verification, pass 1

- **Date:** 2026-12-22. **Runner:** independent (headless Codex, GPT-6). **Elapsed:** about 15 minutes.
- **Target:** the branch at `2ace6410`, the commit before the criteria were marked, in a clone without the marks.
- **Files:** `prompt-verification-pass1.md`, `report-verification-pass1.md`.
- **Findings:** 6. The reviewer graded 1 critical, 3 major, 2 minor. Each was checked at source by the author.
- **Dispositions** (the Owner, 11:29 am CT, "ok, agreed"): FIX the row that loses focus on narrowing (`2cd9bbea`), the
  landing after focus is moved and dismissed (`f32b3dee`), the bracketed credits (`9a21f50a`), the clipped ring
  (`2ce5db83`) and the check on credited names (`c104f001`). DEFER the marks left in another tab after sign-out
  (inbox: "Clear every open tab when any tab signs out"; the reviewer graded it critical, but every signed-in page
  does it on `main`). Home's rows on narrowing went into the inbox's film-row errand.

### Fix check on pass 1

- **Date:** 2026-12-22. **Runner:** independent (headless Codex), approved with the dispositions.
- **Target:** the reviewed tree with the five fixes, without the documents commit (`prompt-fixcheck-pass1.md`).
- **Raised by the author while fixing, for the Owner:** at 390px, Tab leaves every other "Known for" film partly in
  view, so its ring isn't whole (R1). There before the fixes; criterion 7 is open for it.
- **Files:** `report-fixcheck-pass1.md`. **Elapsed:** about 29 minutes.
- **Result:** the clipped ring and the credited names fixed; the other three fixed as reported, with four edges left:
  a date read as license 3.0 (caused by `9a21f50a`), a spaced closing colon, focus moved and dismissed before the
  page's code loads, and a poster that leaves the window's bottom as the page reflows. Checked at source by the author.
- **Dispositions** (the Owner, 1:22 pm CT, "yes, agreed"): FIX the "Known for" focus (`8c76bd28`), the date read as a
  license and the spaced colon (`47e48018`). Won't fix: focus moved and dismissed before the page's code loads, and a
  poster carried below the window by a reflow. No further pass, as recommended. Those three fixes were checked by their
  author only.
- **Stop reason:** converged, with no major finding left. One of two passes used.

### Code review, pass 1 (chunked)

- **Date:** 2026-12-22, approved by the Owner at 3:00 pm CT, who asked for the independent review in chunks.
- **Target:** `0619849a` against `main` at `3aa77742`, as one commit, without the task list and completion document.
- **Shape:** five fresh reviewers (headless Codex), each with one contract-closed chunk: A the server's read, B the
  person page, C "Back", D the film page and shared parts, E browser specs, legal texts and documents. Then a sixth
  over the seams and the whole. Briefs: `prompt-code-review1-{A..E}.md`. This repository's vendored methods leave out
  the chunking method, so its rules here follow `code-review-standard.md` § Chunked local-carrier mode.
- **Author's check:** done by the session itself, `author-check-code-review1.md`; five small findings.
- **Chunks:** all five back, every file covered (`report-code-review1-{A..E}.md`). Verified by the author: "Back" loses
  its place below a long biography on a phone, caused by `2ce5db83` (the fix for the clipped ring: the uncut first
  layout is measured by the grid); a mouse press on a half-shown person moves the row; a second click on a row's arrow
  that has just gone opens what is beneath. The sixth reviewer confirmed all 26
  chunk findings and merged them into 23 (`report-code-review1-F.md`).
- **Verdict:** not ready to merge.
- **Author's trials** (in review clones, nothing in the branch): cutting the biography from its first drawing, moving
  the people rows only for keyboard focus, and Home's guard behind both rows' arrows. 15 of 15 probes pass in
  Chromium, WebKit and Firefox; `back-steps` 15 in WebKit and 15 in Firefox; `back-steps`, `person-page` and
  `movie-detail` 63 in Chromium; 413 related component tests. With sign-out's reset removed, 8 of the sign-in
  hook's own tests fail, so F11 is minor. No saved credit (44,419) has F19's shape, no saved biography (994) F10's.
- **Dispositions, approved by the Owner 2026-12-22 (4:56 pm CT, "yes, agreed as proposed"):** 14 fixes, 3 deferrals, 6
  won't fix, and one fix check.

| ID | From | Grade (reviewers') | Finding | Trigger | Proposed |
|---|---|---|---|---|---|
| F1 | W1 | critical | "Back" loses its place below a long biography on a phone, or lands on the same film in "Known for" | normal use | FIX: cut from the first drawing; browser test; from `2ce5db83` |
| F2 | W2 | critical, older | Another tab keeps the visitor's marks after sign-out | normal use | DEFER: #367, and its follow-up errand |
| F3 | W3 | major (critical) | A mouse press on a half-shown person slides the row and the click misses | normal use | FIX: move the row for keyboard focus only |
| F4 | W4 | major (critical) | A second click on an arrow that has just gone opens the card beneath | normal use | FIX: Home's guard, shared |
| F5 | W9 | major | "Back" walks press only at the window's middle, so a lost height passes | test | FIX |
| F6 | W10 | major | The 200-film test's biography is too short to show a stale grid | test | FIX: longer text, shared with F1's test |
| F7 | W11 | major | The arrow test checks focus before it could move | test | FIX |
| F8 | W7 | major, older | A TMDB reply that stalls partway is called a connection failure (502), not a timeout (504) | normal use | DEFER: inbox |
| F9 | W6 | major, older in Explore | Resizing to another number of columns drops keyboard focus from the grid | unusual | Won't fix, as a name removed by narrowing, 2026-12-21 |
| F10 | W5 | minor (critical) | A space before the credit's last period hides it, and beside a second credit shows license 4.0 for 3.0 | unusual | FIX: the closing pattern; not an opening "Wikipedia:" run into the text |
| F11 | W8 | minor (major) | The person page's sign-out test reads the cache, not the page | test | FIX |
| F12 | W18 | minor | Landing tests don't check that the row had moved before focus arrived | test | FIX |
| F13 | W19 | minor | The "no detail line" test looks for text it never supplies | test | FIX |
| F14 | W20 | minor | Browser test people leave out `backdrop_aim` | test | FIX the field; not film 2's names |
| F15 | W21-W23, author 2-4 | minor | Documents, docstrings and a comment are out of date | maintainer | FIX |
| F16 | author 1 | minor | "Known for" is the one row still a Tab stop in Firefox, with no name | normal use | FIX: `listLabel`; drops the errand's part |
| F17 | W14 | minor, older on films | `/person/0x1` opens person 1, and a blank ID says "Not Found", not "Error" | unusual | FIX on the person page: one line |
| F18 | W12 | minor | Biography opens though its film is no longer named | unusual | Won't fix |
| F19 | W13 | minor | An uppercased name with "ß" isn't seen as oneself | unusual | Won't fix |
| F20 | W15 | minor, older | A hand-edited address with a repeated filter loses one | unusual | Won't fix |
| F21 | W16 | minor, older | A reply that is only `null` or a number gives 500 | contrived | Won't fix, as decided 2026-12-18 |
| F22 | W17 | minor | Prose after a credit that also ends in "Wikipedia" goes with it | contrived | Won't fix |
| F23 | author 5 | minor | Both new rows copy what Home's rows now share | maintainer | DEFER: note on the row-arrows errand |

- **Fixes:** `0b9853e4` (F3, F4, F7, F16), `1992dbca` (F1, F5, F6), `20912180` (F10), `59b8d4fd` (F17), `69261561` (F11 to
  F13), `530d96ab` (F15); F14 in `1992dbca`. Each new test was seen failing on the old code, or with what it protects undone.
- **Fix check, round 1 since pass 1:** 2026-12-22, one fresh headless Codex reviewer, 21 minutes
  (`report-fixcheck-code1.md`). 13 of 14 repairs hold; F15 in part. No critical or major finding; 4 minor, each checked at
  source by the author. Dispositions approved by the Owner 2026-12-22 (6:08 pm CT, "yes, agreed"): 3 fixes, 1 won't
  fix, checked by their author only; no further pass.

| ID | From | Grade | Finding | Trigger | Proposed |
|---|---|---|---|---|---|
| F1 | N1 | minor | The new second-click test checks focus before the row hands it over, and can fail in WebKit | seen, in a test | FIX: wait for it |
| F2 | N3 | minor | The people service's docstrings leave out a refused request and a reply of the wrong shape | maintainer | FIX |
| F3 | N4 | minor | Two rules in the credits table run over two rows | maintainer | FIX: one row each |
| F4 | N2 | minor, older | On a film's page, "Show less"'s focus ring can pass the window's foot by a quarter pixel | seen | Won't fix |
