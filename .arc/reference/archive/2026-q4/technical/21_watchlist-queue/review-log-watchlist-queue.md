# Review Log: watchlist-queue

## 2026-11-24 — Design review — pass 1

- **Stage and rubric:** design draft (`draft`), Class Heavy, cap 2. assess-draft-readiness divergence,
  assess-design-proportionality, design-audit (draft), source-grounding (artifact).
- **Runner:** a fresh read-only Claude `reviewer` subagent; `independent`, no session files loaded. Its definition runs
  on Opus; the exact model was not recorded.
- **Kept:** `draft-pass1.md`, `prompt-draft-pass1.md`, `report-draft-pass1.md`.
- **Counts by verified grade:** 10 major, 7 minor, none unsupported. F1 was graded critical by the reviewer and
  re-graded major: adding, then renumbering in the row, still reached #1.
- **Origin:** all 17 in the original draft.
- **Shared cause:** F2, F3, F4 and F5 are instances of one cause: decision 10 stated what a quick reversal achieves and
  never defined a mark or a reversal. Fixed once, as one rule.
- **Dispositions (all fixed; approved by the Owner 3:26 pm CT, as recommended):**
  - F1 picker can't put a film at #1: new design (the row shows the film's editable number after an add).
  - F2 reversing a reversal erases History rows; F3 mark and reversal undefined; F4 taking a film out of Next Up
    takes it off the watchlist; F5 reversing before the first save returns: new design (one rule).
  - F6 the picker's hook drops marks: new design (this unit adds them in its last phase; the Owner's 3:13 pm CT
    decision, relayed by `draft-design.SS`, moved the marks out of the suggestions unit and was confirmed by this
    approval).
  - F7 Library focus target: local correction. F8 WebKit: local correction (the Owner: once before merge). F9 grid
    jump: new design. F10 policy list: local correction.
  - F11 locking: local correction. F12 100 cards: new design. F13 full-list Undo: local correction (changes a detail
    agreed the same day). F14 focus: new design. F15 desktop and phone: local correction. F16 ADR lists: local
    correction. F17 problem statement: local correction.
- **Re-entry offer:** returning decision 10 to shaping was offered with fixing it in place recommended; the Owner
  chose the fix.
- **Author's fold-grounding corrections:** a mark may come from the Favorites section's controls too; un-favoriting
  keeps the like except as a quick reversal; a join or move locks the film's own row in the same ID order; Log's
  problem wording narrowed; size table updated (Reversing a mark to 1 day and 800 lines, total 6.75 and 6,600).
- **Next looks approved:** fix check, then pass 2 ("approved as recommended", 3:26 pm CT), run by the host's
  headless Codex recipes.
- **Elapsed:** about 8 minutes.

### Fix check, round 1 since pass 1 — 2026-11-24

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone; `independent`, no session files loaded.
- **Kept:** `draft-pass1-round1.md`, `account-draft-pass1-round1.md`, `prompt-draft-pass1-round1.md`,
  `report-draft-pass1-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 4 major, 4 minor, none unsupported. Origin: F1 to F3 in pass 1's new-design fold of
  decision 10; F4, F5 and F7 in its fold of the picker's marks; F6 in its focus rule; F8 in text the grid fix left.
- **Shared cause:** F1 to F3, with pass 1's F2 to F5: the browser works out what a save changed, and only the server
  knows.
- **Dispositions (approved by the Owner 5:45 pm CT, as recommended):** F1, F2 and F3 fixed by returning decision 10 to
  shaping with the server doing the reversal (new design); F4 to F8 fixed as local corrections.
- **Re-entry:** offered for decision 10 and accepted. **Stop reason: re-entered.** The approved pass 2 is withdrawn with
  the loop. A fresh loop, with a fresh cap of 2, follows once decision 10 settles; this loop's findings, not its folds,
  go to its first pass as context.
- **Grounding while shaping:** a cache entry checked against the record's `updated_at` replaces the stored field the
  accepted option described; the Owner settles it with the other details.
- **Elapsed:** about 6 minutes.

## 2026-11-25 — Design review — pass 1 (fresh loop, cap 2)

- **Stage and rubric:** design draft (`draft`), Class Heavy. assess-draft-readiness divergence,
  assess-design-proportionality, design-audit (draft), source-grounding (artifact).
- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `29a8f665`; `independent`. It loaded the
  ended loop's two reports, named in its prompt as context.
- **Kept:** `draft-l2-pass1.md`, `prompt-draft-l2-pass1.md`, `report-draft-l2-pass1.md`.
- **Counts by verified grade:** 11 major, 1 minor, none unsupported.
- **Shared cause:** F3, F4 and F5 are instances of one: moves are a second way to write, and the draft never gave them the
  rules a film's saves follow. Fixed once, as one move contract.
- **Dispositions (all fixed; approved by the Owner 10:39 am CT, as recommended):** F3 to F5 new design; F1, F2 and F6 to
  F12 local corrections. F2 replaces "log entries keep their toast's Undo as it is", and F10 accepts search's limits,
  both agreed with the set.
- **Author's fold-grounding corrections:** listed in `account-draft-l2-pass1-round1.md`.
- **Re-entry:** none. Decision 10's shape held.
- **Next looks approved:** fix check, then pass 2 (the last under the cap). The branch was brought up to `main`
  (`66a19ca1`) first, with the Owner's approval.
- **Elapsed:** about 10 minutes.

### Fix check, round 1 since pass 1 (fresh loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `separation-failure`, because
  the account it was given said the author had tested the move rule. The report doesn't count; the Owner chose a rerun.
- **Kept:** `draft-l2-pass1-round1.md`, `account-draft-l2-pass1-round1.md`, `prompt-draft-l2-pass1-round1.md`,
  `report-draft-l2-pass1-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 4 major, 2 minor, none unsupported. F6 was graded major by the reviewer and re-graded
  minor: the test it names would fail visibly, and no visitor is affected. Origin: F1 to F3 in pass 1's new-design fold
  of moves; F4 in its fold of the log's Undo; F5 in its ADR note; F6 in its sweep of the old address.
- **Shared cause:** F1 to F3, instances of one: the browser infers from reads what the server did with a move. With pass
  1's F3 to F5 it is one locus, decision 6's browser side, in two looks.
- **Dispositions (all fixed; approved by the Owner 11:27 am CT, as recommended):** F1 to F3 new design, one rule smaller
  than the one it replaces (no read while moves wait; a failed move is "couldn't be confirmed"; no move while the film's
  save is on its way); F4 to F6 local corrections.
- **Re-entry:** returning decision 6 to shaping was offered, with fixing it in place recommended; the Owner chose the fix.
- **Author's grounding:** the new rule and its two halves removed one at a time, simulated against the query library:
  held in 60 runs, failed in 12 and 22. A sweep found decisions 1 to 9's note missing the same ADR-048 point as F5.
- **Elapsed:** about 5 minutes.

### Fix check, round 2 since pass 1 (fresh loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`, given the pass's
  report and the first check's findings. It spans everything since pass 1, in place of round 1.
- **Kept:** `draft-l2-pass1-round2.md`, `account-draft-l2-pass1-round2.md`, `prompt-draft-l2-pass1-round2.md`,
  `findings-draft-l2-pass1-round1.md`, `report-draft-l2-pass1-round2.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 3 major, 1 minor, none unsupported. Origin: F1 and F2 in round 1's fold of moves; F3 in
  pass 1's fold of the empty page; F4 in the fold of the old address.
- **Shared cause:** F1 and F2, decision 6's browser side, with round 1's F1 to F3 and pass 1's F3 to F5 (the Owner decided
  on it at round 1, so this is its first look since). F4, with round 1's F6 and pass 1's F11: the draft listed files in
  place of a rule.
- **Dispositions (all fixed; approved by the Owner 11:42 am CT, as recommended):** F1 to F4 local corrections; F4 replaces
  the list with the rule.
- **Trend given:** pass 1: 11 → 4 (not counted) → 3; `discovering`. Returning decision 6 to shaping was offered again with
  fixing it in place recommended; the Owner chose the fix.
- **Author's grounding:** the failure rule simulated against the query library with failed moves, lost answers and failed
  reads together; no dropped move stayed on screen.
- **Next looks approved:** fix check round 3, then pass 2 as approved.
- **Elapsed:** about 6 minutes.

### Fix check, round 3 since pass 1 (fresh loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`.
- **Kept:** `draft-l2-pass1-round3.md`, `account-draft-l2-pass1-round3.md`, `prompt-draft-l2-pass1-round3.md`,
  `report-draft-l2-pass1-round3.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 2 major, 1 minor, none unsupported. Origin: F1 in round 1's and round 2's folds of moves;
  F2 in round 2's fold of the picker's number; F3 in round 2's rule for the old address.
- **Shared cause:** F1, decision 6's browser side (its second look since the Owner decided on it). F3, the old address's
  sweep.
- **Dispositions (all fixed; approved by the Owner 11:49 am CT, as recommended):** F1 to F3 local corrections; F1 removes
  a special case, and F2 applies the grid's failure state wherever the list shows.
- **Trend given:** pass 1: 11 → 4 (not counted) → 3 → 2; `discovering`.
- **Author's grounding:** the simpler failure rule simulated against the query library with the reviewer's case; a search
  of the repository for descriptions of History as the Library's.
- **Next looks approved:** fix check round 4, then pass 2 as approved.
- **Elapsed:** about 4 minutes.

### Fix check, round 4 since pass 1 (fresh loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`.
- **Kept:** `draft-l2-pass1-round4.md`, `account-draft-l2-pass1-round4.md`, `prompt-draft-l2-pass1-round4.md`,
  `report-draft-l2-pass1-round4.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 1 minor, none unsupported. Graded major by the reviewer and re-graded minor: the shipped
  grid keeps what it last read when a refresh fails, the page says so and offers Retry, and nothing stored is wrong.
  Origin: round 3's fold of failed reads.
- **Disposition (fixed; approved by the Owner 11:54 am CT, as recommended):** F1 local correction, accepting the behavior
  and stating it. The same approval covers two updates from search suggestions' approved draft: decision 18's shared
  files and the size line.
- **Trend given:** pass 1: 11 → 4 (not counted) → 3 → 2 → 0; `discovering`. The rounds converged; **stop reason:
  minor-only.**
- **Next look:** pass 2, approved 10:39 am CT, the last under the cap.
- **Elapsed:** about 4 minutes.

## 2026-11-25 — Design review — pass 2 (limit reached; second loop)

- **Stage and rubric:** as pass 1 of this loop, with search suggestions' approved draft (`e62111ac`) as context.
- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `66a19ca1`; `independent`, given this
  loop's reports and accounts.
- **Kept:** `draft-l2-pass2.md`, `account-draft-l2-pass2.md`, `prompt-draft-l2-pass2.md`, `report-draft-l2-pass2.md`.
- **Counts by verified grade:** 5 major, 2 minor, none unsupported. F5 was graded major by the reviewer and re-graded minor
  (a type check fails before any merge). F7, minor, is the author's own. Origin: F2 in rounds 1 to 3's folds of moves; F3
  in pass 1's fold of the answer's shape; F4 in round 2's fold of the picker's number; F1, F5, F6 and F7 in the original
  draft.
- **Shared cause:** F2, decision 6's browser side: moves are a second way to write. It is its third look since the Owner
  decided on it.
- **Dispositions (all fixed; approved by the Owner 12:10 pm CT, as recommended):** F2 new design (a move goes through the
  film's own queue of saves, in place of a queue of its own); F1 and F3 to F7 local corrections.
- **Trend given:** pass 1: 11 → 4 (not counted) → 3 → 2 → 0; pass 2: 5; `sustained non-convergence` for decision 6 alone.
- **Re-entry:** recommended for decision 6 and accepted, with the film's own queue settled as its rule. **Stop reason:
  re-entered.** A fresh loop, with a fresh cap of 2, follows; this loop's findings, not its folds, go to its first pass as
  context.
- **Author's grounding:** the new rule simulated against the query library through this loop's cases; it ended on the
  server's order except where a move and the read after it both fail, which is accepted. One correction while folding:
  renumbering changes no film's `updated_at`, the moved film's included (decision 10).
- **Elapsed:** about 10 minutes.

## 2026-11-25 — Design review — pass 1 (third loop, cap 2)

- **Stage and rubric:** design draft (`draft`), Class Heavy. assess-draft-readiness divergence,
  assess-design-proportionality, design-audit (draft), source-grounding (artifact).
- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `66a19ca1`; `independent`. It loaded the
  second loop's findings, named in its prompt as context.
- **Kept:** `draft-l3-pass1.md`, `prompt-draft-l3-pass1.md`, `report-draft-l3-pass1.md`.
- **Counts by verified grade:** 4 major, 1 minor, none unsupported. F4 was graded major by the reviewer and re-graded
  minor (display only, in a double failure that says so). Origin: F1 in the second loop's last folds; F4 and F5 in its
  folds of moves and failed reads; F2 and F3 in the original draft.
- **Shared cause:** none.
- **Dispositions (all fixed; approved by the Owner 12:38 pm CT, as recommended):** F1 to F5 local corrections.
- **Author's grounding:** every mark and reversal run through the real rules for F1: 36 reversals that restore something
  more; the old rule ended wrong in 2, the new one in none.
- **Trend given:** complete passes 11 → 5 in the second loop, 4 here.
- **Next looks approved:** fix check, then pass 2 (the last under the cap).
- **Elapsed:** about 10 minutes.

### Fix check, round 1 since pass 1 (third loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`.
- **Kept:** `draft-l3-pass1-round1.md`, `account-draft-l3-pass1-round1.md`, `prompt-draft-l3-pass1-round1.md`,
  `report-draft-l3-pass1-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 2 major, 1 minor, none unsupported. F3 was graded major by the reviewer and re-graded
  minor: the shipped cards do this in two tabs for every control, and moves don't cause it. Origin: F1 and F2 in pass 1's
  folds; F3 in its fold of a move's refresh.
- **Shared cause:** none.
- **Dispositions (all fixed; approved by the Owner 12:43 pm CT, as recommended):** F1 to F3 local corrections; F2's rule
  covers any Undo whose restore fails; F3 accepted and stated, with no errand.
- **Trend given:** pass 1: 4 → 2; `converging` so far.
- **Next looks approved:** fix check round 2, then pass 2 as approved.
- **Elapsed:** about 4 minutes.

### Fix check, round 2 since pass 1 (third loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`.
- **Kept:** `draft-l3-pass1-round2.md`, `account-draft-l3-pass1-round2.md`, `prompt-draft-l3-pass1-round2.md`,
  `report-draft-l3-pass1-round2.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 1 minor, none unsupported. Graded major by the reviewer and re-graded minor: the passage
  already says the pressed field stays, so only its wording conflicts. Origin: round 1's fold of "Don't restore".
- **Shared cause:** "Don't restore", described by its outcomes in place of what it saves, with pass 1's F1, round 1's F1
  and the second loop's F7.
- **Disposition (fixed; approved by the Owner 12:48 pm CT, as recommended):** F1 local correction, at the cause.
- **Trend given:** pass 1: 4 → 2 → 0; `converging`. The rounds converged; **stop reason: minor-only.**
- **Next look:** pass 2, approved 12:38 pm CT, the last under the cap.
- **Elapsed:** about 3 minutes.

## 2026-11-25 — Design review — pass 2 (limit reached; third loop)

- **Stage and rubric:** as pass 1 of this loop.
- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `66a19ca1`; `independent`, given this
  loop's reports and accounts.
- **Kept:** `draft-l3-pass2.md`, `account-draft-l3-pass2.md`, `prompt-draft-l3-pass2.md`, `report-draft-l3-pass2.md`.
- **Counts by verified grade:** 2 major, 2 minor, none unsupported. F1 was graded major by the reviewer and re-graded
  minor (two tabs and a moment's overlap; nothing stored is wrong). Origin: F2 in pass 1's fold of a failed Undo; F1, F3
  and F4 in the original draft.
- **Shared cause:** none.
- **Dispositions (all fixed; approved by the Owner 1:12 pm CT, as recommended):** F1 to F4 local corrections.
- **Trend given:** complete passes: second loop 11 → 5, third loop 4 → 2; `converging`.
- **Stop reason: cap-exhausted.** The Owner chose a fix check and then closing the review without a pass over the limit,
  as recommended: every fold of this loop was a local correction, and the PRD's own review reads the same decisions.
- **Elapsed:** about 9 minutes.

### Fix check, round 1 since pass 2 (third loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`.
- **Kept:** `draft-l3-pass2-round1.md`, `account-draft-l3-pass2-round1.md`, `prompt-draft-l3-pass2-round1.md`,
  `report-draft-l3-pass2-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 4 major, none unsupported. Origin: all four in pass 2's folds of F1 and F2.
- **Shared cause:** F2 to F4, instances of one: handling added for rare cases that was worse than accepting them.
- **Dispositions (all fixed; approved by the Owner 1:20 pm CT, as recommended):** F1 local correction; F2 to F4 local
  corrections that remove that handling and accept the cases.
- **Trend given:** complete passes 11 → 5, then 4 → 2 (fix check 4); `converging`.
- **Next look approved:** fix check round 2; the review closes after it, as decided.
- **Elapsed:** about 5 minutes.

### Fix check, round 2 since pass 2 (third loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`.
- **Kept:** `draft-l3-pass2-round2.md`, `account-draft-l3-pass2-round2.md`, `prompt-draft-l3-pass2-round2.md`,
  `report-draft-l3-pass2-round2.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 1 major, 2 minor, none unsupported. F3 was graded major by the reviewer and re-graded minor
  (the app can't delete a record, and today's Undo does the same). Origin: F1 and F2 in round 1's fold of the empty page;
  F3 in this loop's fold of "Try again".
- **Shared cause:** F1 and F2, one rule for when the empty page shows.
- **Dispositions (all fixed; approved by the Owner 1:32 pm CT, as recommended):** F1 to F3 local corrections; F3 accepted
  and stated.
- **Trend given:** complete passes 11 → 5, then 4 → 2 (fix checks 4 → 1); `converging`.
- **Next look approved:** fix check round 3; the review closes after it, as decided.
- **Elapsed:** about 5 minutes.

### Fix check, round 3 since pass 2 (third loop) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `66a19ca1`; `independent`. Two earlier
  starts reported nothing: the author stopped the first to correct a sentence, and a machine restart ended the second.
- **Kept:** `draft-l3-pass2-round3.md`, `account-draft-l3-pass2-round3.md`, `prompt-draft-l3-pass2-round3.md`,
  `report-draft-l3-pass2-round3.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 2 minor, none unsupported. Both were graded major by the reviewer and re-graded minor: F1
  needs one film, a new sort and a move in the same moment, and every page has the gap today; F2 needs a record deleted
  through the admin area or the API. Origin: round 2's folds.
- **Shared cause:** none.
- **Dispositions (both fixed; approved by the Owner 1:46 pm CT, as recommended):** F1 and F2 local corrections, accepted and
  stated.
- **Author's grounding correction in round 2's fold:** the empty message needs the last read of each list to have
  succeeded empty with neither under way; enumerated over five cases, read orders and failures.
- **Trend given:** complete passes 11 → 5, then 4 → 2 (fix checks 4 → 1 → 0); `converging`.
- **Stop reason: cap-exhausted,** with the rounds converged. The Owner chose at 1:12 pm CT to close the review here.
- **Post-settle reread:** the whole settled draft (`draft-l3-settled.md`) against readiness's coherence check: nothing to
  correct, all four criteria clear. Markdown lint: 1 file linted, 0 issues (a broken copy fails). `main` unmoved at
  `66a19ca1`.
- **Elapsed:** about 5 minutes.

## 2026-11-25 — PRD review — pass 1 (cap 2)

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `81e28f60`; `independent`.
- **Kept:** `prd-pass1.md`, `prompt-prd-pass1.md`, `report-prd-pass1.md`.
- **Rubric:** design proportionality, design audit (spec), spec-review at detailed, source-grounding. Upstream: the draft.
- **Counts by verified grade:** 4 major, 11 minor, none unsupported. F1 and F2 were graded critical by the reviewer and
  re-graded (F1 minor: nothing shows the overwritten values and only an Undo still on screen could use them; F2 major:
  it needs 100 favorites). F3, F4, F5, F8 and F10 to F13 were graded major and re-graded minor.
- **Shared cause:** none.
- **Dispositions (approved by the Owner 2:55 pm CT, as recommended):** F1 to F3 and F5 to F15 fixed, local corrections; F4
  rejected, since `main`'s `44744736` (merged the same afternoon) gives the cache one-second timeouts.
- **Author's grounding:** F1 reproduced with the shipped `stamp_list_joins`. Fold correction: R15 says which join times and
  ranks go back.
- **Next looks approved:** fix check, then pass 2. `main` merged into the branch first (`717f9830`).
- **Elapsed:** about 9 minutes.

### Fix check, round 1 since pass 1 (PRD) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `717f9830`; `independent`.
- **Kept:** `prd-pass1-round1.md`, `account-prd-pass1-round1.md`, `prompt-prd-pass1-round1.md`,
  `report-prd-pass1-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 4 minor, none unsupported. F1 to F3 were graded major by the reviewer and re-graded: F1 is
  how every save behaves today and the toast says it failed; F2's requirement already corrects the failure; F3 is an
  ambiguity in a check by hand. Origin: pass 1's folds of F3, F10, F13 and F15.
- **Shared cause:** none.
- **Dispositions (all fixed; approved by the Owner 3:07 pm CT, as recommended):** F1 to F4 local corrections; F1 accepted and
  stated.
- **Trend given:** PRD pass 1: 4 → 0; `converging`.
- **Next look:** pass 2, as approved.
- **Elapsed:** about 6 minutes.

## 2026-11-25 — PRD review — pass 2 (limit reached)

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `717f9830`; `independent`.
- **Kept:** `prd-pass2.md`, `account-prd-pass2.md`, `prompt-prd-pass2.md`, `report-prd-pass2.md`.
- **Rubric:** as pass 1.
- **Counts by verified grade:** 1 major, 5 minor, none unsupported. F1, F2, F4 and F5 were graded major by the reviewer and
  re-graded: F1 and F2 are how every save behaves today after a lost answer, F4 needs one exact moment and saves have it
  today, and F5's two rules run in turn and end in one place. Origin: F1 and F2 in pass 1's fold of F3 and in Goal 5.
- **Shared cause:** F1 and F2: Goal 5 promised more than a read can show after a lost answer.
- **Dispositions (all fixed; approved by the Owner 3:22 pm CT, as recommended):** F1 to F6 local corrections; F1 removes the
  rule pass 1's F3 added, and accepts the case.
- **Trend given:** PRD pass 1: 4 → 0; pass 2: 1; `converging`.
- **Stop reason: cap-exhausted.** The Owner chose a fix check and then closing the review without a pass over the limit.
- **Elapsed:** about 11 minutes.

### Fix check, round 1 since pass 2 (PRD) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone at `717f9830`; `independent`.
- **Kept:** `prd-pass2-round1.md`, `account-prd-pass2-round1.md`, `prompt-prd-pass2-round1.md`,
  `report-prd-pass2-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 5 minor, none unsupported. All were graded major by the reviewer and re-graded: F1 is the
  shipped log form, which this work doesn't change; F2 and F3 tighten checks of explicit requirements; F4 is how saves
  behave today; F5 needs another tab to empty the list while Arrange is open. Origin: pass 2's folds.
- **Shared cause:** none.
- **Dispositions (approved by the Owner 3:31 pm CT, as recommended):** F2 to F5 fixed, local corrections; F1 rejected as a
  different concern and captured in the inbox ("Keep a retried log from recording twice").
- **Trend given:** PRD pass 1: 4 → 0; pass 2: 1 → 0; `converging`.
- **Stop reason: cap-exhausted,** with the rounds converged; closed by the Owner's decision of 3:22 pm CT.
- **Post-settle reread:** the whole settled PRD (`prd-settled.md`) against spec-review's coherence slice: nothing to
  correct. Markdown lint: 1 file linted, 0 issues. `main` unmoved at `33a861b5`.
- **Elapsed:** about 5 minutes.

## 2026-11-25 — Task-list review — pass 1

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone at `b8ab5711` with the uncommitted task
  list and PRD copied in; `independent`.
- **Kept:** `tasks-pass1.md`, `prd-tasks-pass1.md`, `prompt-tasks-pass1.md`, `report-tasks-pass1.md`.
- **Rubric:** task-audit at full depth with source-grounding at artifact scope; task generation and formatting rules;
  test-first and testing standards.
- **Counts by verified grade:** 6 major, 10 minor, 1 not supported. The reviewer graded all but one major; ten were
  re-graded minor: the rank-zero check (no path writes 0), Retry during a move (the next read corrects it), the move
  behind an add (not reachable from the page), the picker's hook, the post-add test and the first-load order (the PRD
  is clear on each), the fixtures (the tasks' own related tests catch them), the overlap paths (advisory), the Phase 1
  command, and the query count (graded minor by the reviewer).
- **Shared cause:** the list hook's contract in 3.1 (its Retry, its starting state, the page's readiness) was left to
  its callers: F8, F9 and F12, all minor.
- **Dispositions (approved by the Owner 4:49 pm CT, as recommended):** F1 to F16 fixed, local corrections; F3 by a PRD
  amendment to R37 (WebKit's Arrange step by mouse, touch on the iPhone); F12 under R29's one-way reading. F17 (unknown
  JSON members in a press) rejected: every endpoint's schema drops them.
- **Next looks approved:** fix check, then pass 2.
- **Elapsed:** about 10 minutes.

### Fix check, round 1 since pass 1 (task list) — 2026-11-25

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone of `b8ab5711` with `main` at `654e9f82`
  merged in; `separation-failure`, as the reviewer reported: the account carried the reason for rejecting pass 1's
  finding 2. Its findings were verified and settled; the look does not count as independent.
- **Kept:** `tasks-pass1-round1.md`, `prd-tasks-pass1-round1.md`, `account-tasks-pass1-round1.md`,
  `prompt-tasks-pass1-round1.md`, `report-tasks-pass1-round1.md`.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Counts by verified grade:** 8 minor. Six were graded major by the reviewer and re-graded: the read in the gap
  before the list's read is disabled lasts until the move settles; the spec's setup matters only on a browsable stack
  someone used by hand; the lost service call and the fixtures would be shown by type-check and the tasks' own tests;
  the overlap path is advisory; and the WebKit amendment needed only its wording.
- **Shared causes (none material):** fixtures named one by one (pass 1 F13, F4); the spec's setup (pass 1 F2, F2); the
  overlap paths (pass 1 F14, F5).
- **Dispositions (approved by the Owner 5:02 pm CT, as recommended):** F1 to F7 fixed, local corrections (F6 the
  amendment's wording only; criterion 16 is not replaced, since its words still hold). F8 rejected: no count of specs
  remains for R50 to correct.
- **`main` moved during the look:** #269 and #270 (`654e9f82`); the list follows them (Scope, 3.7.b, 3.8.b, 5.6.c,
  5.7.a, Implementation Notes).
- **Trend given:** Task-list pass 1: 6 → 0; `converging`.
- **Next look:** pass 2, approved, with an account that carries no reasons.
- **Elapsed:** about 8 minutes.

## 2026-11-25 — Task-list review — pass 2 (limit reached)

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone of `b8ab5711` with `main` at `654e9f82`
  merged in; `independent`.
- **Kept:** `tasks-pass2.md`, `prd-tasks-pass2.md`, `account-tasks-pass2.md`, `prompt-tasks-pass2.md`,
  `report-tasks-pass2.md`.
- **Rubric:** as pass 1.
- **Counts by verified grade:** 7 major, 6 minor. Six were graded major by the reviewer and re-graded minor: the stale
  marks on reopening a search (pressing the add again changes nothing), the service's types and the old assertions
  and fixtures (type-check and the tasks' tests show them), the record scope of a reversal (the PRD states it), one
  save joining both lists (the transaction's rollback covers the ordinary case), and the navigation goal's wording.
  Origin: F1 and F6 in the fix check's folds (the list read's trigger, the spec's setup); the rest new classes in parts
  earlier looks read.
- **Shared cause:** the browser spec's account and setup, material in pass 1 (F2) and here (F6), minor in the fix
  check (F2); fixed at the cause with an account of its own.
- **Dispositions (approved by the Owner 6:06 pm CT, as recommended):** F1 to F13 fixed, local corrections.
- **Trend given:** Task-list pass 1: 6 → 0; pass 2: 7; `discovering`.
- **Next look approved:** pass 3, over the limit (Owner, 6:06 pm CT), with no separate fix check.
- **Elapsed:** about 15 minutes.

## 2026-11-25 — Task-list review — pass 3 (over limit)

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone of `b8ab5711` with `main` at `654e9f82`
  merged in; `independent`.
- **Kept:** `tasks-pass3.md`, `prd-tasks-pass3.md`, `account-tasks-pass3.md`, `prompt-tasks-pass3.md`,
  `report-tasks-pass3.md`.
- **Rubric:** as pass 1.
- **Counts by verified grade:** 2 major, 7 minor. Six were graded major by the reviewer and re-graded minor on
  consequence: the WebKit drag's fixture, the page tests' own handlers, the deletion before a join's lock, the
  Watched-then-Like test, the empty page during a refresh, and the document sweep. Origin: F1 in pass 2's repair of
  the list's read; F4 in the fixtures' class (pass 1 F13, fix check F4, pass 2 F10); the rest new.
- **Shared causes:** the list's read after moves, material in pass 2 and here, given one owner by F1; fixtures following
  new answers, material once (F2), fixed at the cause by F4's rule.
- **Dispositions (approved by the Owner 7:26 pm CT, as recommended):** F1 to F9 fixed, local corrections.
- **Trend given:** Task-list pass 1: 6 → 0; pass 2: 7; pass 3: 2; `converging`.
- **Next look approved:** fix check round 1 since pass 3, then close.
- **Elapsed:** about 13 minutes.

## 2026-11-25 — Task-list review — fix check round 1 since pass 3

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone of `b8ab5711` with `main` at `654e9f82`
  merged in; `independent`. The account listed findings, approved actions and loci only.
- **Kept:** `tasks-pass3-round1.md`, `prd-tasks-pass3-round1.md`, `account-tasks-pass3-round1.md`,
  `prompt-tasks-pass3-round1.md`, `report-tasks-pass3-round1.md`.
- **Counts by verified grade:** 5 minor. Four were graded major by the reviewer and re-graded minor on consequence:
  a previous account's move starting one read of the new account's own list, where the WebKit run's preview server
  runs, a scroll-return test's own handler, and the picker's context passage if this work merges first. Origin: all
  in pass 3's folds (F1, F3, F4, F9).
- **Withstood:** the settlement subscription (probed fast settlement and an unmounted refusal), the 2.1/2.4 split, the
  deletion-before-lock test, the Watched-then-Like test, the empty page's refresh test and the row's breakpoint.
- **Dispositions (approved by the Owner 7:36 pm CT, as recommended):** FC-F1 to FC-F5 fixed, local corrections.
- **Trend given:** Task-list pass 1: 6 → 0; pass 2: 7; pass 3: 2 → 0; `converging`.
- **Loop ended:** converged; closed by the Owner's approval, with no further look.
- **Elapsed:** about 6 minutes.

## 2026-11-25 — Task list settled

- **Suite coherence (Step 9) rerun** over the settled list. Two edits: 4.4.b runs `card-layout.spec.ts` with
  `stack-check` after adding its check, and 3.4.b's `touch-action: none` is rejoined on one line.
- **Checks:** the 17 success criteria match the PRD's word for word; every requirement R1 to R51 is named in a task
  title; markdown lint clean on the task list and the PRD; 967 lines, six phases.

## 2026-11-27 — Code review — Phase 2, the server's part (Task 2.9)

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone detached at `6e238959`; `independent`.
  Target `5ce2aaf6..6e238959` less the task list (56 files); the plan read from `5ce2aaf6`. Rubric: `AGENTS.md` §
  Review guidelines, with the PRD's R1 to R18 and D1 to D13.
- **Kept:** `prompt-code-phase2.md`, `report-code-phase2.md`, `probes-code-phase2/` (`press-contract.ts`, run;
  `test_mark_rollback.py`, not run: the routed stack collects nothing outside `backend/`).
- **Reviewer's checks:** 683 backend tests passed on a routed stack; no stack left behind.
- **Counts by verified grade:** 6 minor. Graded by the reviewer 1 critical, 3 major, 2 minor; re-graded on
  consequence: F1 (a leave from both lists counts each list in its own statement, so a deletion of the account's
  earlier film between them gives numbers from either side of it: one place apart after an Undo or a reversal, since
  the visitor deletes one film at a time; more only if the admin deletes several of that account's films then), F2 (a reversal that fails in the database
  has used up its memory: the retry is an ordinary save, as with a lost entry), F3 (an admin deletion of an account
  while its owner joins, moves or presses can deadlock: PostgreSQL aborts one, nothing half-done; read from Django's
  deletion order, not reproduced), F4 (pre-existing: the type
  generator makes every defaulted request field required, `user_watched` and `undo` before this change; the browser's
  service type is `Partial`). F5 (two wrapped save fixtures return a liked, unwatched film) and F6 (ADR-054's 100-row
  bound) stand as minor.
- **Shared cause:** none across all six. F1 to F3 sit at the edges of the lock and cache design: rare concurrent or
  failed writes, each ending in one failed request or one place off by one, with every constraint held.
- **Checked beyond the report:** an ordinary press can't fail capturing the state (the database's constraints hold
  every rule `MarkSnapshot` checks); entry creates and edits always save the record, so both end a mark. Missed: every
  press locks both lists' members, up to 200 rows (folded into F6). A press's cache calls run under those locks, as
  R16 has the memory written under the record's lock; the cache's 1-second timeouts bound a stalled Redis's hold.
- **Dispositions recommended:** F1 to F3 accepted as three lines in PRD § 6's accepted limits (an amendment; F1's fix,
  both counts in one statement with its own test, offered beside it); F4 declined as pre-existing (inbox capture
  offered); F5 and F6 fixed by this session. Approved by the Owner as recommended, 4:12 pm CT; done in `d39824a2`
  (F5, as 2.4.R), `66bd08d4` (F6, as 2.8.R) and `71ed7fc0` (the amendment). F4 not captured in the inbox.
- **Elapsed:** about 8 minutes.

## 2026-11-27 — Code review — Phase 2, fix check round 1

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone detached at `71ed7fc0`; `independent`.
  Target `6e238959..71ed7fc0` less the task list; the report and the account copied in.
- **Kept:** `prompt-code-phase2-round1.md`, `account-code-phase2-round1.md`, `report-code-phase2-round1.md`. The
  report cites two probes; `review-probes/` was empty when the clone was removed, so none was kept, and this session's
  own source reads carry FC1, FC3 and FC6.
- **Counts by verified grade:** 6 minor. Graded by the reviewer 3 major, 3 minor. FC1 (F1's limit is wider than
  stated: any film of the account leaving or being deleted between the two counts, and more than one place when
  several do; this session's description to the Owner understated it), FC2 (ADR-055's fallback covers a lost or
  failing cache, not a rolled-back reversal), FC3 (the admin's bulk deletion logs before it deletes, outside a
  transaction, so one that loses the deadlock leaves log entries for accounts that still exist; a single deletion is
  atomic), FC4 (ADR-054's counts name members, not the film's own row), FC5 (both History save handlers: the probe's
  watched `before`, and the film's viewing), FC6 (the first card save answers 200, not 201).
- **Shared cause:** FC1 to FC3 land on the amendment's dated summary ("one failed request or one place apart, with
  nothing stored wrong"), which claimed more than its three lines.
- **Withstood:** the corrected card fixtures' flags; the deadlock's lock order; the declined typing confined to the
  raw operation type.
- **Dispositions (approved by the Owner 4:47 pm CT, as recommended):** FC1 fixed at the cause (F1 reopened: both
  counts in one statement, `b6be0950`, as 2.3.R, its § 6 line removed); FC2 fixed (ADR-055, `0eee0cca`); FC3 accepted
  with a true line and the preamble naming the visitor's data (`343b85b1`); FC4 and FC6 declined; FC5 fixed
  (`7b75c028`). The dated amendment rewritten for two limits and one fix.
- **Elapsed:** about 5 minutes.

## 2026-11-27 — Code review — Phase 2, fix check round 2

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone detached at `343b85b1`; `independent`.
  Target `71ed7fc0..343b85b1` less the task list; both reports and both accounts copied in.
- **Kept:** `prompt-code-phase2-round2.md`, `account-code-phase2-round2.md`, `report-code-phase2-round2.md`; no
  probes (`review-probes/` empty). The reviewer's routed run: 122 tests passed in the three list and reversal modules.
- **Counts by verified grade:** 4 minor. Graded by the reviewer 1 major, 3 minor. RF1 (a third look at F2: R15 and
  ADR-055's Decision still read as promising a reversal once the memory is consumed; § 6 and ADR-055's Negatives state
  the fallback), RF2 (the new departure test accepts `(1, 1)` as well as `(2, 2)`, though its hook fixes the snapshot
  before the other write, so a count dropping the tied predecessor would pass), RF3 (the History test's probe starts
  without its viewing, and the refetched History omits the Like and changes a title), RF4 (§ 6's bulk-deletion line
  says "every bulk deletion" where Django's Delete selected action is the path; no symbol named for the shared count).
- **Withstood:** the one-statement count and its scope; the admin acceptance's two outcomes.
- **Pattern:** RF1 and RF3 restate earlier findings at a wider boundary (the reversal rule's text, History's
  fixtures); RF2 and RF4 tighten this round's own changes.
- **Dispositions (approved by the Owner 5:03 pm CT, as recommended):** RF2 fixed (the test asserts `(2, 2)`, seen
  failing `(1, 1)` against a dropped tie, `938d9516`); RF4 fixed (`85f4dfb4`); RF1 and RF3 declined.
- **Loop ended:** closed by the Owner's approval with no round 3; 2.9 complete.
- **Elapsed:** about 3 minutes.
- **Review in sum:** the review and two fix checks, 16 minutes of Codex. Six code fixes and records in nine commits
  (`d39824a2` to `85f4dfb4`), two accepted limits in PRD § 6, four findings declined over the three looks.

## 2026-11-30 — Criteria verification — pass 1

- **Runner:** headless Codex, `gpt-6.2-astra` at xhigh, on a disposable clone detached at `7602bafa`; `independent`.
  Rubric: the task list's 17 Success Criteria with their marks withheld; artifacts the PRD, the task list, the diff
  from `main` (`51b1ccd0`) and the ADRs; raw run outputs only for the criteria proven outside the repository.
- **Kept:** `prompt-verify-pass1.md`, `report-verify-pass1.md`, `account-verify-pass1.md`, `probes-verify-pass1/`
  (two probes ran, two failed to start).
- **Counts by verified grade:** 7 major, 3 minor, 2 rejected or deferred. Graded by the reviewer 5 critical, 7 major.
  Regraded: Favorites' row drag, Escape in Arrange and the last pool card's focus from critical to major (each a gap
  with a working path beside it); the picker's membership on a failed refresh from critical to minor (it needs a stale
  film state and a failed read); the Undo's refused un-mark from critical to minor (deliberate, `93d4e07f`, the PRD
  silent); the no-flash test from major to minor (reading shows no flash).
- **Withstood:** the storage, ordering, concurrency and reversal tests; the move hook's ordering tests; criterion 16's
  evidence as it stood.
- **Pattern:** the number field's rules wired separately in the row, Arrange and the picker (three findings); evidence
  where broken and correct outcomes coincide (three findings).
- **Dispositions (approved by the Owner 6:24 pm CT, "yes, agreed", with the recommended decisions):** F1 to F4 and F8
  fixed in task 6.2, F5 and F9 in task 6.3; F6 the timer's finish condition made strict, a diagnostic run on
  `7602bafa` first, then the count on the fixed code; F7 the Owner's check by hand on the fixed code; F10 R22 amended;
  F12 deferred to the pull request's CI; F11 rejected (set at 6.1's close). A fix check, scoped to the fixes, follows;
  both PRD amendments get the author's amendment check, with no independent pass.
- **Elapsed:** about 13 minutes.

## 2026-11-30 — Amendment review — author check (R38's count, R22's refused Undo)

- **Runner:** this session (author check, spec-review over each amendment's footprint); no independent pass, by the
  Owner's approval of the recommendation (6:24 pm CT): each states one rule.
- **R38** (`ed0c697d`): reads without planning history; criterion 15 ("the measurement R38 describes") and the limits'
  sentence agree with it. Grounding found the amendment entry mixing builds ("the same build's worst … 920 to 1,153");
  1,153 was the pre-merge head's. Corrected to one build's 1,113 and 954 (medians 946, 927) and Arrange's move 189 to
  227 across builds with the same Arrange code (`git diff 3fa989d6..d2535705` touches no row or Arrange file).
- **R22:** grounded in `movie_state_rules.apply_record_save` (a rating, entries, or both refuse the un-mark with a
  reason naming what to clear) and the save hook since `93d4e07f`; criterion 8's text still holds (a failed restore's
  Try again), so it stays unchanged.
- **Readiness:** both carry an ADR disposition (`none`).

## 2026-11-30 — Criteria verification — fix check, round 1 since pass 1

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone detached at `5fd5414e`; `independent`.
  Scope `7602bafa..5fd5414e` with the pass's findings and approved actions, the R38 and 6.4 changes, and the measuring
  kit's two versions and raw runs.
- **Kept:** `prompt-verify-fixcheck1.md`, `report-verify-fixcheck1.md`, `account-verify-fixcheck1.md`,
  `probes-verify-fixcheck1/`.
- **Counts by verified grade:** 2 major, 4 minor (one in part not supported). Graded by the reviewer 1 critical, 4
  major, 1 minor.
- **Withstood:** Favorites' drag, the Escape guard in both Arrange forms, the strengthened tests, the five-sample
  medians.
- **Pattern:** two fixes closed their findings in one direction or one timing only (the add button's two nodes; the
  picker's membership; the reveal's frame).
- **Dispositions:** approved 7:49 pm CT: F1 to F3 fixed (`0a8b787c`), the grid check in the kit, criterion 18
  (`49b61b91`); the picker's case accepted as a limit (`4ec85c4f`, Owner 8:23 pm CT).
- **Elapsed:** about 11 minutes.

## 2026-11-30 — Amendment author check: criterion 18 (R22's refusal)

- **Scope:** `49b61b91`'s criterion change in the PRD and the task list: 8 marked `[~]`, 18 appended, the R22
  amendment entry extended. The author's check only, as for R22's amendment itself (Owner, 6:24 pm CT).
- **Reader independence:** 18 reads alone; "a refused un-mark of Watched" names the case without the amendment.
- **Coherence:** 18 matches R22's added sentence (the server's reason in place of "Try again"); 8's other clauses are
  carried word for word; both copies agree.
- **Grounding:** `useUserMovieState.undo.test.tsx:156` shows the case; criteria walk updated.
- **Result:** no finding.

## 2026-11-30 — Amendment author check: the picker after a failed read (§ 6)

- **Scope:** the accepted limit and its dated entry (`HEAD` after `0a8b787c`); the Owner chose it over a build (8:23 pm
  CT). Fix check round 2 reviews it independently with 6.5.
- **Reader independence:** the limit names the case, what the row shows, and how it clears, without the review.
- **Coherence:** it fits § 6's opening (rare, no stored data wrong, the next read shows what's saved), sits beside the
  card's own-save limit, and the entry names R40's sentence it qualifies.
- **Grounding:** `OrderedListPickerRow.tsx`: `member` from the film's state when the order isn't confirmed; a member
  row shows `OrderedMovieListError` and no add buttons.
- **Result:** no finding.

## 2026-11-30 — Criteria verification — fix check, round 2 since pass 1

- **Runner:** headless Codex, `gpt-6.2-sol` at xhigh, on a disposable clone detached at `4ec85c4f`; `independent`.
  Scope `5fd5414e..4ec85c4f` with round 1's findings and approved actions, and the kit's two versions and raw count.
- **Kept:** `prompt-verify-fixcheck2.md`, `report-verify-fixcheck2.md`, `account-verify-fixcheck2.md`,
  `probes-verify-fixcheck2/`.
- **Counts by verified grade:** 4 minor. Graded by the reviewer 1 critical, 1 major, 2 minor.
- **Withstood:** focus in both refresh orders, the move painting before the scroll, the grid check, the picker's
  accepted limit, criterion 18's text.
- **Pattern:** both code findings are in Arrange's reveal, one each from 6.5's two changes (the second frame, the
  scale).
- **Dispositions:** all four fixed, as recommended (Owner, 8:32 pm CT): `3c60431e`, `52c2dd9a`. No round 3, the
  Owner declining it as recommended.
- **Elapsed:** about 6 minutes.

## 2026-12-01 — Amendment author check: the Owner's check by hand (R31, R37, R39, criterion 19)

- **Scope:** `4fcdb832`: R31's scroll when a number is left for no other control, R37's Firefox run, R39's single
  line, criterion 16 `[~]` with 19 appended in both documents, task 6.8. The Owner approved the set at 1:18 pm CT. The
  independent pass was offered, since the change is contained, and the Owner skipped it (1:35 pm CT, "skip it").
- **Reader independence:** each sentence states its rule without the hand check. R31 names the case (a phone's
  keyboard closing without Enter) and keeps "another control doesn't". R39 says when the line shows and that rows
  don't repeat it.
- **Coherence:**
  - R31's new clause sits beside "Leaving it for another control doesn't", which keeps R34's "focus stays where it
    went". R35's "editable number (as R31)" carries it into Arrange.
  - R37's "Outside Chromium" covers both WebKit and Firefox drags by mouse. CI stays Chromium, as ADR-039 decides.
  - 6.1's references now read 15, 17 and 19.
- **Grounding:**
  - `MoviePlaceInput.tsx` commits on blur with trigger `blur`. `OrderedMovieRow.tsx` reveals only on `enter`.
  - Probe runs `a5532082` and `fee54a44`: Firefox's row Enter stops short; the flash shows in Firefox and Chromium.
  - `OrderedListPickerRow.tsx` `filmStatus` holds the per-row lines.
- **Result:** no finding.

## 2026-12-02 — Amendment author check: Arrange's move and the row's first draw (R38)

- **Scope:** `8ebce501`: R38's row first draw 1,000 to 1,100 ms, a move's 200 ms split into the row's 200 and
  Arrange's 225, and the sentence on which limits the Owner set from measurements; the dated entry. The Owner set both
  as recommended (3:37 pm CT, "agreed, as recommended") and skipped the independent pass (3:48 pm CT, "agreed, skip
  it").
- **Reader independence:** the limits read as numbers, each with its list; the entry gives the count, the back-to-back
  run and the reading rule's 10 ms, so the change stands without the session.
- **Coherence:** criterion 15 asks every figure within its limit: the count on `253c5741` (986, 406, 179, 203, 16.8)
  passes under the new limits. The row's move and the drags keep limits fixed before measuring, as the paragraph says.
- **Grounding:** runs `5bd04a68` (the count), `24eae338` and `d68c5cef` (the back-to-back pair); the medians since the
  reveal was deferred (185, 189, 195, 203, 207, 215) span 185 to 215.
- **Result:** no finding.

## 2026-12-02 — Amendment author check: the picker's close (R40)

- **Scope:** `4f548f35`: R40's closing sentence gains the row's scroll to the last film the picker added to the row's
  list, as Enter's (R31), while the list holds it; the dated entry; task 6.9. The Owner approved the fix (3:48 pm CT,
  "yes"). The independent pass was offered, since the change is one sentence, and the Owner skipped it (4:10 pm CT, "yes,
  agreed as recommended").
- **Reader independence:** "the row's list" names Next Up or Favorites by page; "while the list still holds it" covers
  an Undo or removal; "as Enter does" carries R31's whole-in-view rule.
- **Coherence:** R40 still keeps the picker open after an add, and focus still returns to the add button: the scroll
  moves the row, not focus, so R34 is untouched. An "Add to watchlist" adds to the pool, not the row's list, so no
  scroll.
- **Grounding:** the phone's picker already has a header Done (`OrderedListPicker.tsx`); its close calls `onClose`,
  where the scroll would hook.
- **Result:** no finding.

## 2026-12-07 — Amendment author check: the picker as a search field, and the arrows (R28 to R44, R51)

- **Scope:** `4d27dfee`: R39 and R40 rewritten (a search field that sits ready in the list's header; a choice adds,
  clears, keeps focus and scrolls the row to the film; one choice per film; 16px on touch; nothing read until used);
  R28 (the arrows fade, out of reach while hidden); R30, R34, R35 and R42 to R44 follow the field; R51's scans; § 6's
  limit; § 7's recipe line; criteria 12 and 17; ADR-056's context, picker and header passages (Proposed); tasks 6.11
  and 6.12. The Owner approved the field and the fade (12-07 7:41 am CT, "yes, yes - agreed"). The independent pass was
  offered and the Owner skipped it (8:47 am CT, "skip, that's fine").
- **Reader independence:** "the picker's field" is defined in R39 and used by R34, R35 and R42 to R44; "one choice"
  says why "Add to watchlist" goes; "the list's read is current and holds it" carries 6.9's reveal condition.
- **Coherence:** every "add button" in R34, R35, R42 to R44 now names the field; R44's swap rule gains the field's
  focus hand-off and keeps the `h1` for other focus; R30's message and Retry move above the list's films, as § 6's
  limit says; R38's first draw is guarded by "reads nothing until it is used"; R41 is unchanged (the field reads what
  the picker read). ADR-056's context said a combobox couldn't hold two actions, the reason the earlier form was
  chosen: rewritten to the tried-by-hand reason for the change.
- **Grounding:** the add's toast exists for both lists (R19's "Added to Next Up", "Added to Favorites");
  `saveWithResult` and `revealFilm` (6.9) carry the reveal per add; the picker's search field measured 14px and every
  number field 16px at 390px with touch (run `e6010935`).
- **Result:** one finding, fixed before the build: ADR-056's context still gave the two-action reason (folded into
  `4d27dfee`).

## 2026-12-07 — Amendment author check: the picker's "+" (R34, R35, R39, R40, R42, R43, § 7)

- **Scope:** `d044b6d8`: R39 opens with a "+" button that opens in place into the field, focused in the same tap
  (open 16rem on desktop; on a phone the header's line after the heading, "Arrange" hidden); it closes to the button
  when left empty or by Escape with no text; R40 keeps it open after a choice; R34, R35, R42, R43 name the button; the
  empty page keeps its field open; criterion 12; ADR-056; task 6.13. The Owner approved the shape (11:06 am CT, "go,
  sound good"). The independent pass wasn't offered: the morning's amendment pass was skipped and this one changes how
  the same field opens, not what it does.
- **Reader independence:** "the picker's button, or its field if open" (R34) covers focus whichever is shown; R39's
  Escape bullet orders its three steps by state, not count.
- **Coherence:** R44's message keeps an open field, and R40's hand-off lands in the header's field "open", so the
  rapid adds survive the swap; R35's Arrange can't be open while the phone's field hides it, since opening Arrange
  needs its button; R38's guard reads "until it is opened".
- **Grounding:** the room on the header's line at 390 and 360px (205 and 175px beside "Next Up", 194 and 164 beside
  "Favorites"), measured on the tailnet stack; the site's search uses a magnifier in the phone header and the bar.
- **Result:** one finding, fixed before commit: R39's Escape wording first counted presses ("a third"), wrong when
  nothing is typed; now by state.

## 2026-12-07 — Amendment author check: the "+" at the re-check (R39, R40, criterion 12)

- **Scope:** `a2e3c9ee`: R39's field laid out at full width and revealed from the button, its list after; Escape's
  return to the button without its tooltip; R40's touch close after a choice; criterion 12; ADR-056's picker passage;
  task 6.14. The Owner approved the three changes (1:01 pm CT, "as recommended, agreed"). Not logged when written:
  this entry was written after 6.14's build, from the committed text.
- **Coherence:** R40's touch close and R44's always-open empty-page field don't meet: the empty page's field never
  closes, and its first add hands focus to the header's button on a touch screen, so no keyboard rises on the swap;
  the quiet return covers each place R34 and R35 send focus to the button.
- **Grounding:** the shift seen at the re-check came from the field's width transition (6.13's 0.2s); the tooltip
  opens on focus as the app's tooltip does; Safari keeps its keyboard while a field has focus.
- **Result:** no finding.

## 2026-12-07 — Code review: author check (`archive-completed.md` § 5)

- **Scope:** `git diff bdb692cb...f218eb73`, the whole branch after `main`'s fourth merge (162 files): scope,
  consistency, debug artifacts and dead code, documentation drift, unresolved markers, planning IDs in code, `any`
  and raw colors, unimported new files.
- **Findings:** 2 minor. A1, a probe's `console.log` left in `list-order.spec.ts` (from 6.8; an annotation keeps the
  value). A2, `strategy-service-layer.md` saying the picker adds to the watchlist, which it hasn't since 6.12.
- **Dispositions:** both fixed (Owner, 4:12 pm CT, "yes to all, incl the review"), `b1e6087d`.

## 2026-12-07 — Code review — pass 1 (chunked)

- **Runner:** headless Codex (the registry's review route), one fresh reviewer per scope, each on its own clone at
  `b1e6087d`, then a fresh aggregate reviewer over the five reports. Chunked at the Owner's direction (4:13 pm CT, "at
  this diff size, I'd suggest chunking with local delegated agents"), in place of this repository's single-reviewer
  default. Scopes: A the backend and API schema (30 files), B the client data layer (31), C the components (43), D the
  pages and browser specs (38), E the seams between them and the living documents (17); the four planning documents
  are the spec and the author's record, not the target. Rubric: `implementation-audit`'s five dimensions and
  `AGENTS.md`'s review guidelines. Launched 4:15 pm CT.
- **Kept:** under `runs/watchlist-queue/code-review/`: `brief-common.md`, a brief per scope and `brief-aggregate.md`,
  `partition.json`, `report-<scope>.md` and `report-aggregate.md`, each scope's probes in `probes-<scope>/`. Every run
  exited 0 on `gpt-6.2-astra` at xhigh; the scopes finished by 4:26 pm CT, the aggregate (launched 4:27) at 4:35.
- **Coverage:** 163 files in `bdb692cb...b1e6087d`; the five scopes hold the 159 target files once each, the four
  planning documents excluded. The aggregate merged 24 scope findings into 20 and added one (R5).
- **Reviewers' checks:** focused probes only: Chromium runs `4862bd0c` (C1, C2), `5e0bbbe0` (D1), `49cc1b4f` (E1),
  `713a471a` (the aggregate's join path for R3), B's `c6c791a1` and `b0ab81a8`, A's `ebcd578a`; vitest `df2353c5`
  (C5), `f167d93b` and `4da4d6e3` (the stale-number tests, D6's status); backend `36f20e4b` (D2).
- **Counts by verified grade:** 2 critical, 6 major, 13 minor. The aggregate graded 3 critical, 10 major, 8 minor.
  Labels F1 to F21 (aggregate R): F1 R3 (B1, E1), F2 R2 (C1), F3 R6 (D1), F4 R8 (C2), F5 R9 (B2), F6 R10 (B3), F7
  R11 (D2, E2), F8 R12 (D5, E3), F9 R16 (C5), F10 R15 (B4), F11 R17 (C4), F12 R13 (D4), F13 R19 (E4), F14 R20 (E5),
  F15 R21 (E6), F16 R7 (C3, D3), F17 R18 (D6), F18 R14 (A3), F19 R1 (A1), F20 R4 (A2), F21 R5. Re-graded: F3 critical
  to major (the aggregate's own reduction); F12 major to minor (a test's rerun with supplied credentials, no product
  path); F16 major to minor (R30's wording, not the code: the 12-07 rewrite moved "where they take the number's place"
  from the picker onto the row and Arrange, which 3.7 built and tested with the numbers kept); F19 critical, F20 and F21
  major to minor and rejected (below).
- **Shared causes:** (1) a write's invalidation reusing a first read already in flight: F1 on Home, the case the save
  path has handled for the ordered list's own read since 5.2. (2) The empty page's hand-off to the header's picker,
  a new instance that neither carries the field's text nor knows why the page filled: F3 and F9. (3) Living text not
  kept with the change: F7, F13, F14, F15, and F16; F16 and F9 are this session's own, from the 12-07 rewrite of R30
  and the 6.14 brief's touch hand-off, never written into R40.
- **Checked beyond the reports:** F20 and F21: the save, an entry's create and its edit each take their time after
  the film's row lock, which an earlier write holds to its commit, so a later write's `created_at` and `updated_at`
  are later unless the clock steps back; the tied-time test the reviewer cited builds its rows directly. F19's reach:
  presses serialize on the user's row, and no single control makes one film leave both lists in an ordinary save, so
  it takes two tabs, or an entry write and an Undo, crossing; both kept numbers were true when counted, and nothing
  shown is wrong.
- **Dispositions (approved by the Owner 4:42 pm CT, "approved", with the recommendations):** F1 to F7 and F9 to F16
  fixed: the code by one Codex build, F7's policy text, F13 to F15's documents and F16's R30 by this session; F8 at
  the merge, in the pull request's last commit. F17 deferred to the inbox's phones-first polish item (a loading status
  for the held page changes what R38's first draw measures); F18 deferred as an errand capture (pre-existing, as Phase
  2's F4). F19 rejected with a § 6 accepted limit (and ADR-054's consequence); F20 and F21 rejected. R40 gains the
  touch hand-off's rule (F9). Recommended next: a fix check of the batch, not a second full pass; the Owner's
  call. Landed: `c1b84c2e` (spec), `2cefb649` (documents), `1c4c5939` (policy), `372633fb` (code, 6.15).

## 2026-12-07 — Amendment author check: the code review's R30, R40 and § 6

- **Scope:** R30's wording restored (the row and Arrange show the message and Retry beside their films, numbers kept;
  the picker's list above its films); R40's hand-off carrying the typed text and open list, to the header's button on
  a touch screen only after the field's own choice; § 6's limit for two films leaving the same lists at once, with
  ADR-054's consequence; task 6.15. Approved within the review's dispositions (Owner, 4:42 pm CT, "approved").
- **Coherence:** R30 now agrees with R31's "always carry an editable number" and § 6's picker limit; R40's touch rule
  meets R44's always-open field as 6.14 built it; the new limit follows from § 6's "a leave locks only the film's own
  row" and keeps the preamble true: each kept number was true when counted.
- **Grounding:** R30 before `4d27dfee` and the draft's passage; 3.7.a's "a later failure beside the ranked films";
  `apply_list_leaves`' single-statement counts; scope C's touch probe for R40.
- **Independent pass:** omitted for R30 (wording); offered for R40 and § 6 (contained), with skipping recommended,
  since the fix check reads R40 against the build.
- **Result:** no finding.

## 2026-12-07 — Code review — fix check, round 1 since pass 1, delegated agent (local)

- **Runner:** headless Codex (the registry's fix-check route, `gpt-6.2-sol` at xhigh) on a disposable clone detached
  at `372633fb`; target `b1e6087d..372633fb`, the approved fixes listed by label with pass 1's reports and probes
  copied in, none of the author's verification. Approved by the Owner, 6:01 pm CT ("yes"). Launched 6:02 pm CT.
- **Kept:** `brief-fixcheck-round1.md`, `report-fixcheck-r1.md`, probes in `probes-fixcheck-r1/`. Finished 6:10 pm CT,
  exit 0.
- **Reviewer's checks:** focused vitest runs `0a81ddfa` (172 passed) and `b513c043`, probes `1a5a66c5` and
  `ba1e6bb4` (WebKit, the journey twice), Chromium `574ecdf2` and `d89f18e9` (Arrange focus, edge drags held).
- **Per fix:** F1, F3 to F7, F10 to F13, F15 and F16 made and holding; F2, F9 and F14 partly.
- **Counts by verified grade:** 1 critical, 2 minor, as the reviewer graded. FC1 (critical): after Tab commits a
  pool card's number and that save fails, Enter or Space on "Add to Next Up" sends a join with no number; the mouse
  path was guarded, the keyboard only while pending. FC2 (minor): the empty page records a touch choice's film only
  when its save answers, so a read showing the film first opens the header's field. FC3 (minor): this session's
  scripted edit of the feature plan cut § 3's ADR line and rule with stale offsets (`ADR-05### 4.`), and § 7 still
  said no Liked filter exists.
- **Shared cause:** FC1 and FC2 are timing the first fixes left open: each guarded the common ordering (a save still
  pending, a save answering first) and not the other.
- **Dispositions (approved by the Owner 6:16 pm CT, "yes, agreed", with the recommendations):** all three fixed:
  FC1 and FC2 by a Codex build, FC3 by this session; then fix check round 2 scoped to FC1 and FC2, and `list-order`
  again in Firefox and WebKit.
- **Landed:** `e1549364` (FC3), `ebc45c2d` (FC1, FC2; 6.16).

## 2026-12-07 — Code review — fix check, round 2 since pass 1, delegated agent (local)

- **Runner:** headless Codex (fix-check route) on a disposable clone detached at `ebc45c2d`; target the frontend in
  `e1549364..ebc45c2d`, FC1 and FC2 as approved, round 1's report and probes copied in. Within the Owner's "yes,
  agreed" (6:16 pm CT) to round 1's recommendations. Launched 6:27 pm CT.
- **Kept:** `brief-fixcheck-round2.final.md`, `report-fixcheck-r2.md`, probes in `probes-fixcheck-r2/`. Finished
  6:30 pm CT, exit 0.
- **Reviewer's checks:** vitest `0b61bf11` (77), `e55fc2a9`, `fdd3ae38` (40); Chromium `f4c4ce67` (eight add-button
  cases); WebKit stopped at preflight on a runner without its libraries (`9e620d81`, `5621184f`).
- **Per fix:** FC1 and FC2 made and holding.
- **Counts by verified grade:** 2 minor. FC4: a fresh press on "Add to Next Up" while the card's numbered join is
  pending is dropped, and lost if that join then fails. FC5: on a touch screen, another tab adding the same film
  while the first choice saves, and that save then failing, drops the next search's text.
- **Shared cause:** none beyond round 1's: both sit inside the windows the first fixes guard.
- **Dispositions (approved by the Owner 7:30 pm CT, "yes, approved"):** FC4 rejected (a press while that film's add
  is on its way should do nothing; a failure says so, and the next press adds last); FC5 rejected (two rare events in
  one save's flight, the film listed anyway, only unsent text lost). The fix checks converged; pass 2 recommended as
  the pull request's hosted review.

## 2026-12-07 — Owner's check by hand after the fixes (iPhone and laptop, tailnet stack, `ebc45c2d`)

- **Passed:** Arrange's held edge drag, Home after a move, the picker's search, a touch choice closing to the "+",
  and a pool card's number then Tab joining once.
- **H1 (no change):** after Tab from a number, a card's controls showed with its X focused. The Owner's card was in
  the Next Up row, where Tab from the number reaches that card's "Move out of Next Up", and focus shows the card's
  controls (6.9); a pool card's Tab sends focus on to the next card's "+" (Chromium probe `75f7f7ed`).
- **H2 (fix):** on the iPhone, a choice after typing a search left the "+" with its focus ring: Safari shows a ring
  for focus moved by code after keyboard input, and the return showed no tooltip but kept the ring. Approved 7:30 pm
  CT: on a touch screen the code's return of focus to the "+" shows neither; R40 amended.

## 2026-12-08 — Code review — pass 2, Codex (hosted)

- **Requested:** on PR #310 at `9aaa82c5`, Codex and CodeRabbit together as one pass (Owner, 7:32 am CT, "sure,
  that's fine"). CodeRabbit declined: 164 files over its 150-file limit; unavailable, not clean. Codex completed
  7:36 am CT on the exact head (review 6241642483, receipt "Reviewed commit: 9aaa82c5e5"), one inline finding.
- **Counts by verified grade:** 1 major. P1 (Codex P2): the save path cancels the ordered list's in-flight first read
  only when the save sends a join, so a departure (Watched, a watchlist removal, an unlike), a reversal, a logged
  viewing or a move's 409 can fill Next Up or Favorites with an answer from before the write, kept until the next
  write or refetch. Verified at `useUserMovieState.ts:84`, `useMovieEntries.ts:73`, `useListMove.ts:60` and
  `movieReadInvalidation.ts`. Graded major, not critical: the visitor must open the page for the first time while a
  press is saving; the effect is pass 1's critical F1.
- **Shared cause:** pass 1's (1), a write's invalidation reusing a first read in flight; its second look. Each look
  was fixed at one site; P1's fix moves the guard into the helper every such write calls.
- **Dispositions (approved by the Owner 7:42 am CT, "yes, agreed"):** P1 fixed by a Codex build (6.18), then a local
  fix check scoped to it, a push, and a reply to and resolution of its thread. A further complete pass, which the
  method recommends after a major, is its own ask.

### Fix check, round 1 since pass 2, delegated agent (local) — 2026-12-08

- **Runner:** headless Codex (fix-check route) on a disposable clone detached at `70b643c8`; target the frontend in
  `9aaa82c5..70b643c8`, P1 as approved. Launched 7:50 am CT, finished 7:57 am CT, exit 0.
- **Kept:** `brief-fixcheck-pass2.md`, `report-fixcheck-p2.md`, `disposition-fixcheck-p2.md`, probes in
  `probes-fixcheck-p2/` (the reviewer's `library-first-reads.test.mjs`, this session's `separate-tasks.test.mjs`).
- **Reviewer's checks:** probe run `bad06b0d` (18 of 20; the two failures PC1's), vitest `164021c0` (65), `87a7219d`
  (117).
- **Per fix:** P1 made and holding for every read under the Library's key, mounted or not.
- **Counts by verified grade:** 1 minor, 1 unsupported. PC1 (reviewer: critical): a read's answer that has arrived
  but not reached the cache is reused by the invalidation; real in TanStack Query's code (`retryer.ts:190`,
  `query.ts:877` to `890`), but reachable only when the save's and the read's answers arrive in one task. Run
  `8fbd7cf3`: each answer in its own task, both orders, Next Up fresh; both in one task, stale. Nothing after a response
  is shared between a save and a read. PC2: this branch's page tests import the pages with `../`.
- **Shared cause:** PC1 would be pass 1's (1) at its third look; as verified it is not material, so the stop did not
  apply; the Owner was told it would if PC1 were weighed as the reviewer did.
- **Dispositions (approved by the Owner 8:07 am CT, "yes, agreed"):** PC1 rejected (no browser produces the order;
  awaiting the cancellations was offered and not recommended); PC2 fixed in three test files this branch adds,
  `main`'s `Watchlist.test.tsx` left. The fix checks converged. Then push, reply to and resolve the thread.

## 2026-12-08 — Code review — pass 3, Codex (hosted)

- **Requested:** `@codex review` on PR #310 at `f6719c50` after `ci-ok` passed (Owner, 8:10 am CT, "yes, agreed as
  recommended, one more"). Completed 8:24 am CT on the exact head (receipt "Didn't find any major issues", summary
  state completed with no findings); no inline comments; the pass 2 thread resolved.
- **Counts by verified grade:** none.
- **Result:** the first complete pass with no critical or major finding; the review converged.
