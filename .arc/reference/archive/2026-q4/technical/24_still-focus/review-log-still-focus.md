# Review Log: still-focus

## 2026-12-14 · Draft · Design review — pass 1

- **Artifact:** `draft-still-focus.md` (reviewed copy `draft-pass1.md`, sha256 `44ccaee4…5597d23`; settled after the
  folds, sha256 `19c9e87c…b4ad22`). Prompt `prompt-draft-pass1.md`, report `report-draft-pass1.md`.
- **Runner:** independent, a headless Codex reviewer (gpt-6.3-astra, xhigh) on a disposable clone of `main` at
  d8d90f9a with the draft copied in; no session files loaded.
- **Cap:** 2 (`Heavy`).
- **Rubric:** assess-draft-readiness (divergence and criteria 2 to 4), assess-design-proportionality, design-audit at
  the draft point, source-grounding at artifact scope.
- **Findings by verified grade:** 2 critical, 11 major, 4 minor (17 reported: reviewer graded 3 critical, 11 major and
  3 minor; F3 verified major, reviewer critical; F14 verified minor, reviewer major). None unsupported. Every finding's
  origin is the original draft.
- **Approved dispositions** (the Owner, 2026-12-14 9:22 am CT, "otherwise, agreed", with F2 as he directed):
    - F1, the record keeps TMDB's path past six months: FIX (new design). Records age out after five months in the
      nightly run; D13's caching bullet is corrected.
    - F2, TMDB's § 2.A lists validating an ML system on its content: FIX (local correction), as the Owner directed. D4
      keeps its added checks and re-check; D13 quotes § 2.A and records the Owner's reading that checking a web page's
      crop is not validating an AI system.
    - F3, low faces can't clear the phone's fade: FIX (local correction). D6 states the frame's limit; the Success
      Signal says "as high as the frame allows".
    - F4, the judged rule misstated (a sixteenth, not an eighth; existing score floors): FIX (local correction).
    - F5, the re-check had no fixed baseline: FIX (local correction). The re-check runs over the test's films at their
      pinned paths, kept with the test's evidence, and changed stills go to the Owner.
    - F6, the Alpine evidence was overstated: FIX (local correction), after a whole-chain run on Alpine (same source and
      aim within 1% on 139 of 139; 40 MB loaded, 187 MB peak).
    - F7, RetinaFace as fallback conflicts with its licence: FIX (local correction). The fallback is dropped; this
      reverses the Owner's 2026-12-11 choice.
    - F8, NanoDet files' provenance: FIX (local correction). The tested files stay, with their Apache 2.0 basis,
      source and hashes; NanoDet's own release aimed 12 of 139 stills differently.
    - F9, detection at row creation is the wrong trigger: FIX (local correction). It moves to watchlist and Next Up
      additions, before the save's transaction.
    - F10, the still's download has no limits: FIX (new design). Its own credential-free request with time, size and
      pixel limits; the lock covers detection only; the nightly run refreshes cards first.
    - F11, three processes can hold the models: FIX (local correction).
    - F12, the record allowed contradictory rows: FIX (local correction). The "what found it" field is dropped.
    - F13, ADR dispositions: FIX (local correction). D7 to D11 covered by ADR-064; D12 and D18 meet none of the five
      criteria; ADR-064 supersedes ADR-060's default crop in part.
    - F14, an overlong path on an unsaved film: FIX (local correction). Paths over 255 characters are skipped.
    - F15, 96 of the 135 hero films have points: FIX (local correction).
    - F16, D11 misdescribed the frames' image rules: FIX (local correction).
    - F17, the placement formula divides by zero on an uncropped axis: FIX (local correction).
- **Shared causes:**
    - D4's added, untested checks need a re-run over TMDB stills: F2, F4 and F5 (the Owner kept the checks; D13 records
      his reading).
    - The chosen chain hadn't run whole on Alpine with the files to ship: F6 and F8.
    - Detection's budget in the backend container is stated in one place, D9: F10 and F11.
- **Author corrections while folding:**
    - D14's detection time is about 35 ms, from the whole-chain run, not 40 ms.
    - Paprika's miss is "near the box's top".
    - The evidence section is regrouped by how much of each frame each film was placed in.
    - The Alternatives runtime bullet says what OpenCV would save: our YuNet decoding and box-merging, not NanoDet-Plus's
      decoding.
- **Response performance:** all 17 folds landed and were author-grounded. The Owner approved the fix check and pass 2
  (2026-12-14 9:31 am CT, "yes, go ahead"); pass 2 waits until the fix check's rounds settle. Fix check round 1
  started 2026-12-14 (kept versions `draft-pass1.md` and `draft-pass1-round1.md`; prompt
  `prompt-draft-pass1-round1.md`).
- **Stop reason:** not yet; the fixes include material ones, so the pass doesn't converge.
- **Elapsed:** about 9 minutes for the pass; verification and probes about an hour.

## 2026-12-14 · Draft · Design review — fix check, round 1 since pass 1

- **Target:** kept versions `draft-pass1.md` (reviewed) to `draft-pass1-round1.md` (settled after pass 1's folds,
  sha256 `19c9e87c…b4ad22`). Prompt `prompt-draft-pass1-round1.md`, report `report-draft-pass1-round1.md`.
- **Runner:** independent, a headless Codex reviewer (gpt-6.2-sol, xhigh) on a fresh disposable clone of `main` at
  d8d90f9a with the settled draft, both kept versions and the test's evidence copied in; no session files loaded.
- **Rubric:** the four fix-check axes (closure, behavioral grounding, propagation and completeness, new failure).
- **Findings by verified grade:** 6 major, 3 minor (reported 8 major, 1 minor; the mark-reversal and supersession
  findings verified minor). None unsupported. Labels are this round's own.
- **Approved dispositions** (the Owner, 2026-12-14 10:19 am CT, "agreed"), all FIX (local correction):
    - F1, the tested NanoDet-m files have no grant tied to them: switch to NanoDet's own ncnn release, which aims 12
      of 139 stills differently (a sheet went to the Owner). Approved; it reverses pass 1's approved F8 (keep the
      tested files).
    - F2, the large card crops top and bottom from about 478px windows, and its panel's clearance depended on its
      shape: limits stated by the frame's shape; clearance conditional, on the film cards' amendment of 2026-12-14.
    - F3, database backups keep records for 30 days past expiry: records expire after four months.
    - F4, the nightly command's stale-card error would skip expiry: expiry runs first; detection runs after the cards
      and before the stale-card report, each still admitted only while the time left covers its download limit and a
      detection.
    - F5, D13 said no data set is kept while the re-check keeps a list of 163 films' still paths: D4 and D13 state
      what is kept, where, for what and until when; the Owner's quoted reading is unchanged.
    - F6, the decoders can place an aim outside the still: boxes and eye points are clipped to the still first.
    - F7, a reversed mark can restore a watchlist place without detecting: D14 says so, since such a film keeps the
      record it had.
    - F8, ADR-064 doesn't name the large card's default place it replaces (the film cards' R28): named.
    - F9, "once per still" reads as permanent beside the expiry: reworded.
- **Other approved change:** the large card's new panel from the film cards' PRD amendment of 2026-12-14, reported by
  their session, folded into the Problem section and D6. The failed-backup gap F3 found, outside this work, went to the
  project's planning session as found work.
- **Author corrections while folding:**
    - The Evidence gains a probe of D4's added checks on NanoDet's release: the taller-than-wide check removes five
      person aims, the shark on Jaws among them, and a person floor of 0.5 removes Apocalypse Now's and no other, so
      both films keep today's place as the tested files left them.
    - The backups bullet names a failed backup's local copy as outside this work.
    - D14's nightly run is written as four numbered steps, and the Decisions introduction as two bullets.
- **Settled after the folds:** `draft-pass1-round2.md`. Fix check round 2 approved with the set (10:19 am CT).
- **Shared causes:**
    - D4's added checks need a re-run over TMDB stills (pass 1: F2, F4, F5): F5. Second look.
    - The chain to ship hadn't run whole with the files to ship (pass 1: F6, F8): F1 and F6. Second look.
    - The record's expiry, new in pass 1's F1 fold, reaches backups and the nightly command's failure path: F3, F4 and
      F9. First look.
- **Stop reason:** none yet; round 2 follows, since the repairs include material ones.
- **Elapsed:** about 9 minutes for the round (9:32 to 9:41 am CT); verification about 30 minutes.

## 2026-12-14 · Draft · Design review — fix check, round 2 since pass 1

- **Target:** kept versions `draft-pass1-round1.md` to `draft-pass1-round2.md`. Prompt `prompt-draft-pass1-round2.md`,
  report `report-draft-pass1-round2.md`.
- **Runner:** independent, the same headless Codex fix-check route on a fresh disposable clone of `main` at d8d90f9a,
  with the settled draft, both kept versions, the test's evidence and the film cards' amended PRD copied in; no session
  files loaded.
- **Rubric:** the four fix-check axes.
- **Findings by verified grade:** 3 major, 4 minor (reported 6 major, 1 minor; the save hook, nightly budget and
  NanoDet grant findings verified minor). None unsupported.
- **Verification notes:**
    - NanoDet: a fresh download of v0.4.0's `ncnn-nanodet-m.zip` and v0.3.0's `nanodet_m_ncnn_model.zip` gave one
      archive hash and the recorded file hashes. Both were published by the repository's owner in its Apache 2.0
      repository; the README names no separate terms for models. The grant rests on that reading, not on a file named
      in a licence.
    - The rule to ship, judged now: NanoDet's release, clipping, the 0.7 face floor, a 0.5 person floor and the
      taller-than-wide check against the judged rule over all 163 films changed 11 stills, among them Paprika's,
      Lost Highway's and Persona's wrong hits. Jurassic Park's false face scores 0.81, above at least 14 real faces
      (Seven Samurai's at 0.76), so no face floor removes it. A sheet of the 11 went to the Owner.
    - Test evidence holding TMDB stills or film data: the stills, the rendered sheets, `results.json` and the pinned
      list, in the work's scratch and run folders and the review clones' inputs, plus the sheets sent to the Owner.
- **Approved dispositions** (the Owner, 2026-12-14 10:41 am CT, "yes - agreed"):
    - F1, the large card's clearance is promised where the frame can't move the still: FIX (local correction), the
      placement rule stated once and every clearance claim made conditional on the frame's travel, D5 included.
    - F2, a restore and the next morning's backup can re-archive an expired record: FIX (new design), the work owns
      its live table; backup and restore copies are the project's backup retention, joining the found work already
      routed.
    - F3, the evidence keeps TMDB data D4 and D13 don't account for: FIX (new design), settle D4's rule now from the
      sheet, drop the build's re-check and its kept list, and delete every TMDB-derived test file when this review
      ends. It changes the Owner's pass-1 ruling on F2 and F5.
    - F4, the save hook can't tell an undo from an add: FIX (local correction), keyed on the request's own list
      fields, with the worst case stated.
    - F5, the nightly budget's claims: FIX (local correction), narrowed; the nightly run waits for the lock as a read
      does.
    - F6, NanoDet's grant: FIX (local correction), D8 states the basis precisely.
    - F7, the checks called untested after a probe: FIX (local correction), moot if F3 settles D4 now.
- **Shared causes, by look:**
    - The frames' reach, outcomes promised beyond the frame's travel: pass 1 F3, round 1 F2, round 2 F1. Third look.
    - TMDB data kept for D4's check: pass 1 F2 and F5, round 1 F5, round 2 F3. Third look.
    - Copies of the record outside the live table: pass 1 F1, round 1 F3, round 2 F2. Third look.
    - The chain to ship: pass 1 F6 and F8, round 1 F1 and F6, round 2 F6 (minor).
- **Stop reason:** re-entered. Sustained non-convergence (three named causes with material findings in three looks)
  stopped the loop for the Owner's decision, and he accepted a return to shaping for those causes (10:41 am CT). This
  loop ends here; its pass 2 and round 3 don't run. After shaping and readiness, a fresh loop with a fresh cap of 2 is
  offered, with this loop's findings as context. Looks for the three causes count afresh from this decision.
- **Elapsed:** about 9 minutes for the round (10:24 to 10:33 am CT); verification and probes about 40 minutes.

## Loop 2 (after re-entry to shaping, 2026-12-14)

The first loop ended as re-entered at its round 2; its findings were supplied to this loop as context only. Cap: 2
(`Heavy`).

## 2026-12-14 · Draft · Design review — pass 1

- **Artifact:** `draft-still-focus.md` as reshaped (kept as `draft-reentry-pass1.md`). Prompt
  `prompt-draft-reentry-pass1.md`, report `report-draft-reentry-pass1.md`.
- **Runner:** independent, a headless Codex reviewer (gpt-6.3-astra, xhigh) on a fresh disposable clone of `main` at
  d8d90f9a, with the draft, both sibling PRD amendments, the test's evidence, NanoDet's release record and the first
  loop's reports copied in; no session files loaded.
- **Rubric:** assess-draft-readiness, assess-design-proportionality, design-audit at the draft point, source-grounding
  at artifact scope.
- **Findings by verified grade:** 4 major, 7 minor, 1 unsupported (reported 9 major, 3 minor).
- **Verification notes:**
    - The box-mapping slip in the test's person decoder changes none of the 163 outcomes with the exact mapping.
    - The back link covers a third-of-the-way eye point on 1 of 140 aimed stills (Once Upon a Time in the West, at
      390px and 640px).
    - Package sizes re-measured: 124 MB (Alpine route) and 259 MB (slim route) without pip; OpenCV 5.1.0.95 publishes
      no musllinux wheel; ncnn, numpy and pillow publish x86-64 and ARM64 musllinux wheels.
    - The comparison's 2% tolerance hid eight moves of at most 1% of the still.
- **Approved dispositions** (the Owner, 2026-12-14 11:49 am CT, "yes to both, agreed as recommended"):
    - F1, detecting during a save can push an undo past its two minutes: FIX (local correction), the save detects
      after it commits, keyed on its result (a film newly on the watchlist or in Next Up), which also covers every undo
      that restores a place. An undone Like or rating that restores a place now detects.
    - F2, the detector settings live only in the test scripts: FIX (local correction), D3 states preprocessing,
      decoding, merging and the box mapping.
    - F3, D13 left out the test's detector comparisons on TMDB's stills: FIX (local correction). D13 names them; the
      Owner's reading covers them, and no detector check runs on TMDB's stills again.
    - F4, a large catalog could starve the nightly detection: FIX (local correction), the nightly run detects only for
      listed films and reports the count left; the scale limit is accepted.
    - F5 to F11 (minor), all FIX (local correction): the script's box mapping (folded into F2, outcomes unchanged);
      the back link over a left-edge face, accepted, and a clamp that leaves the eye line higher; Home's five-minute
      cache, accepted; Favorites undo (covered by F1); the 2% tolerance; "can be read with no Movie row"; D17's overlap.
    - F12, package sizes and platforms unshown: REJECT (the claims hold; the inventory goes to the next look).
- **Author corrections while folding:** D17 names D14's save and nightly hooks, not its three places, as readers of
  `Movie.backdrop_path`; D9's waiting rule names the save.
- **Shared causes:**
    - Detection inside the save path (F1, F8), whose instances also ran through the first loop (pass 1 F9, round 1
      F7, round 2 F4); fixed at the cause by keying the save's detection on its committed result. Material in two
      looks across both loops.
    - The settled rule living in throwaway scripts (F2, F5, F9). First look.
    - What repairs a missing aim on Home (F4, F7). First look.
- **Stop reason:** none; the fix check (approved 11:49 am CT) follows, then the pass-2 decision.
- **Elapsed:** about 15 minutes for the pass (10:46 to 11:01 am CT); verification and probes about 35 minutes.

## 2026-12-14 · Draft · Design review — fix check, round 1 since pass 1

- **Target:** kept versions `draft-reentry-pass1.md` to `draft-reentry-pass1-round1.md`. Prompt
  `prompt-draft-reentry-pass1-round1.md`, report `report-draft-reentry-pass1-round1.md`.
- **Runner:** independent, the headless Codex fix-check route (gpt-6.2-sol, xhigh) on the loop's disposable clone, with
  the settled draft, both kept versions and the new probes copied in; no session files loaded.
- **Rubric:** the four fix-check axes.
- **Findings by verified grade:** 2 major, 6 minor (reported 3 major, 5 minor; the save-path promise finding verified
  minor, since a film with no stored path shows no still on Home and the nightly run detects after filling it).
- **Approved dispositions** (the Owner, 2026-12-15 12:17 pm CT, "yes, agreed as recommended"), all FIX (local
  correction):
    - F1, decoding details still open: D3 states the inputs (BGR, zero padding, NanoDet's padding before normalizing),
      YuNet's box transform and NanoDet's distance decoding with the top 1,000 person scores per stride; the test's
      decoder code, which holds no TMDB content, is kept with the work's notes as the build's reference.
    - F2, the ban on detector checks against staging's checks: narrowed to testing or comparing the detector's results;
      the site's own detection on staging is timed and measured without checking what it finds.
    - F3 to F8 (minor): the save's real retry triggers and when Home is aimed; D13 names the 780px and benchmark runs;
      the band's back-link case qualified by crop axis; D4's 11 plus eight smaller moves; D14 names the second press
      and the toast's Undo separately (ADR-055); D17 records the mapper as a dependency and the shared generated files.
- **Author corrections while folding:** none beyond rewrapping.
- **Settled after the folds:** `draft-reentry-pass1-round2.md`. Fix check round 2 and then pass 2 approved with the set.
- **Shared causes:**
    - The settled rule living in throwaway scripts: the decoding details (major). Second look.
    - D13's account of the test and its boundary: staging and the ban on detector checks (major), the 780px and
      benchmark runs (minor). Second look since the Owner's 10:41 am decision.
    - What repairs a missing aim on Home: the save's promises (minor). Second look.
- **Elapsed:** about 8 minutes for the round (11:51 to 11:58 am CT).

## 2026-12-15 · Draft · Design review — fix check, round 2 since pass 1

- **Target:** kept versions `draft-reentry-pass1-round1.md` to `draft-reentry-pass1-round2.md`. Prompt
  `prompt-draft-reentry-pass1-round2.md`, report `report-draft-reentry-pass1-round2.md`.
- **Runner:** independent, the headless Codex fix-check route on the loop's disposable clone; no session files loaded.
- **Rubric:** the four fix-check axes.
- **Findings by verified grade:** 7 minor (reported 6 major, 1 minor). Verified minor because none changes what gets
  built or shown: dropping candidates below the floors before merging gives the same picks as the test (greedy
  merging keeps the highest score first), and the rest are wording: a page read that also fills a stored film's path,
  a joined list's wording, which files the cleanup deletes, D13's list of runs, two unqualified crop-axis sentences
  and the second press's conditions.
- **Approved dispositions** (the Owner, 2026-12-15 12:31 pm CT, "yes, agreed"): all 7 FIX (local correction), two at
  their cause (one recovery statement in D14 that D7 and the scale bullet refer to; D13's runs described by kind, not
  listed). Round 3 declined as recommended (wording-only fixes); pass 2 follows.
- **Author corrections while folding:** the kept code is the decoder code only; any test script that lists films is
  deleted with the TMDB content.
- **Shared causes:**
    - What repairs a missing aim on Home: two instances (minor). Third look, none material since pass 1.
    - D13's account of the test's runs: one instance (minor). Third look since the Owner's 10:41 am decision, none
      material since pass 1.
    - The settled rule in throwaway scripts: two instances (minor).
- **Stop reason (rounds):** converged; round 3 declined.
- **Elapsed:** about 7 minutes for the round (12:18 to 12:25 pm CT).

## 2026-12-15 · Draft · Design review — pass 2 (limit reached)

- **Artifact:** `draft-still-focus.md`, kept as `draft-reentry-pass2.md`. Prompt `prompt-draft-reentry-pass2.md`,
  report `report-draft-reentry-pass2.md`.
- **Runner:** independent, the headless Codex review route (gpt-6.3-astra, xhigh) on the loop's disposable clone, with
  this loop's earlier reports as context; no session files loaded.
- **Rubric:** as pass 1.
- **Findings by verified grade:** 2 major, 5 minor (reported 5 major, 2 minor).
- **Verification notes:**
    - `ncnn` 1.0.20261020 ships a compiled module with no `.pyi` files or `py.typed`; the type check fails only on
      errors, and `backend/stubs/` already holds stubs for other untyped packages.
    - `image.tmdb.org` answers a request carrying an `Origin` header with `access-control-allow-origin: *` (checked
      2026-12-15).
    - Two misses of one still detecting it twice costs one extra detection; the insert is race-safe by the project's
      rules.
- **Approved dispositions** (the Owner, 2026-12-15 1:00 pm CT, "yes, agreed on all"), all FIX (local correction):
    - F1, a cached film page can move its still after first paint: D6 states cached reads once (Home waits for a fresh
      list; the film page's still can move once), accepted by the Owner.
    - F2, waiting requests holding decoded images: D9, a waiting request holds only the capped download; Pillow
      decodes under the lock.
    - F3 to F7 (minor): the record re-checked under the lock and stored before release; ncnn's missing type files and
      the stub convention; the browser runtimes' WebAssembly qualified and TMDB's header dated; Persona credited to the
      release files; the actors named (`homeWatchlistQuery`, `staleTime`, `saveMutationOptions`, `MarkMemory.take`,
      `TMDBApiClient`).
- **Author corrections while folding:** none beyond rewrapping.
- **Stop reason:** cap-exhausted (pass 2 of 2, not converged). The fix check runs outside the cap (approved 1:00 pm
  CT); no pass past the limit, as recommended.
- **Shared causes:**
    - The client's caches can show a still without its aim: Home's list (pass 1, minor) and the film page's detail
      (this pass, major). Second look.
    - Concurrency around the detection lock: memory while waiting (major) and duplicate work (minor). First look.
- **Elapsed:** about 14 minutes for the pass (12:32 to 12:46 pm CT).

## 2026-12-15 · Draft · Design review — fix check, round 1 since pass 2

- **Target:** kept versions `draft-reentry-pass2.md` to `draft-reentry-pass2-round1.md`. Prompt
  `prompt-draft-reentry-pass2-round1.md`, report `report-draft-reentry-pass2-round1.md`.
- **Runner:** independent, the headless Codex fix-check route on the loop's disposable clone; no session files loaded.
- **Rubric:** the four fix-check axes.
- **Findings by verified grade:** 4 minor (reported 4 major). Verified minor because none changes what gets built:
  the accepted cached-read behavior also follows reads with no record yet (its scope, not its behavior); waiting
  downloads are bounded by a size cap the draft can state (the test's largest `w1280` still was 349 KB); the
  browser alternative's WebAssembly claim supports a rejection that stands on other grounds; Paprika's change belongs
  to the combined rule, since the probes that isolate the checks ran on the 139 Home films only.
- **Approved dispositions** (the Owner, 2026-12-15 1:14 pm CT, "yes, agreed"), all FIX (local correction): D6's
  statement covers every read without an aim; Alternatives and the Success Signal qualified; a 2 MB download cap
  (D11) bounds waiting requests at 16 MB (D9), counted in staging's headroom; the browser alternative rests on first
  paint, per-view cost and page weight; Paprika credited to the rule as a whole.
- **Stop reason (rounds):** converged; round 2 declined as recommended.
- **Shared causes:** the browser alternative's side claims (pass 2 and this round): fixed at the cause by resting the
  rejection on first paint, per-view cost and page weight alone.
- **Elapsed:** about 9 minutes for the round (1:01 to 1:10 pm CT).

## 2026-12-15 · Draft · Loop 2 closed, post-settle reread

- **Stop reason:** cap-exhausted at pass 2 of 2, not converged by pass 2's own verdict ("not formalization-ready");
  pass 2's fix check found no material finding, and the Owner declined a second round (1:14 pm CT). The last 4 fixes
  and the reread's corrections below were not independently checked.
- **Kept versions (sha256):** `draft-reentry-pass1.md` 6d603df4…c607e8; `draft-reentry-pass1-round1.md`
  6a3528f2…f9e2e7; `draft-reentry-pass1-round2.md` 5593c3fd…faad12c; `draft-reentry-pass2.md` 9f13b370…528851;
  `draft-reentry-pass2-round1.md` 796d9423…a7af8. Kept with prompts and reports until the workspace is swept at
  archive.
- **Finding origins:** each fix-check round's findings came from the previous look's repairs. Pass 2's came from the
  draft as loop 2 began (D6's first-paint promise, D9's lock, the Unknowns, the Alternatives, D4, D10, D11, D14).
- **Response performance:** every approved fold landed and was author-grounded; material findings fell 4 → 2 → 0 in
  pass 1 and 2 → 0 in pass 2. Consumption: the elapsed times in each entry above.
- **Three-look check:** "reads without an aim, and the first-paint promise" had looks in pass 1 (minor), pass 2
  (major), pass 2's fix check (minor) and this reread (two leftovers); material in one look only, so the stop for
  sustained non-convergence doesn't apply. Its leftovers were swept at the cause: every first-paint and aim-timing
  promise now defers to D6's "Reads without an aim".
- **Post-settle reread** (assess-draft-readiness over the settled draft, author-run): ready. Criterion 1, no open
  design decision; 2, the Success Signal; 3, the inbox holds no entry naming this work beyond the cross-reference in
  the hero-tooling entry; 4, D1–D18 each carry a disposition, ADR-064 delivered. Corrections, no decision changed:
    - D6's timing qualified to reads that carry an aim;
    - the Alternatives' first-paint line and D14's "When Home is aimed" defer to D6;
    - the Success Signal's first view names a failed decode; its memory line keeps 16 MB of room for waiting
      downloads;
    - Next reads "Write the PRD from this draft."; Readiness `formalization-ready`, Class `Heavy`.
  Lint clean. No consolidation rewrite: no review pass is left to check one.
- **Draft for commit:** sha256 aa77d57d…bb0890.

## 2026-12-15 · PRD · Stage entry and author checks

- **Readiness at entry:** ready (the draft's post-settle verdict, rechecked: inbox holds nothing new for this work).
- **Depth, Class, form:** `high`; Class Heavy confirmed (composed from existing detectors, not invented); detailed ·
  RFC, since nearly every decision is mechanism. Status Pending Dependencies (film cards, film page redesign).
- **Boundary:** stays one WU, as the draft recorded; PRD about 535 lines and a change set of about 2,500 to 3,500
  lines, under every size mark.
- **Alignment:** checked against META-PRD § 1 Purpose (the product principle: the app chooses and frames what it
  shows), § 2 Core Features (movie detail pages) and § 3 Out-of-Scope Features: passes. TECHNICAL-OVERVIEW: `ncnn`,
  `numpy` and `pillow` confirmed absent from `backend/requirements/`; chosen by the Owner in the draft's D2
  (2026-12-11), and the overview's update is a deliverable (PRD D11).
- **Moved since the draft's review:** main through #325, with the backup retention (#322) covering the draft's routed
  copy gaps; ADR-062 on the film cards records the 50%/28% place, so ADR-064 supersedes it in part; the cards' panel
  as built sits 44% to 62% down, as the draft used.
- **Owner decisions at this stage:** 2026-12-15 1:29 pm CT, "agreed on all, yes": the download's 3-second limit and the
  lock's 1-second wait, and the settled details (CSS container units, `flock`, names and caps).
- **Proportionality:** proportionate; each mechanism traces to a goal, the memory limit, TMDB's caching term or the
  download's trust boundary.
- **Spec review:** corrections made inline: the two frames and `Movie.backdrop_path` stated as expected contracts with
  their availability; D14's "When Home is aimed" and the nightly step's coverage restored; the retried log's fix
  dropped from the policy reread (merged on main as #315).
- **Draft check:** every binding obligation, Owner acceptance and decisive reason in the draft traced to the PRD
  (draft D1–D18 → PRD D1–D11 and § 5; the evidence's eight-film outcome added to § 5 D1).

## 2026-12-15 · PRD · Design review — pass 1

- **Artifact:** `prd-still-focus.md` (reviewed copy `prd-pass1.md`, sha256 98513425…6bae13). Prompt
  `prompt-prd-pass1.md`, report `report-prd-pass1.md`.
- **Runner:** independent, the registry's review route (headless Codex) on a fresh disposable clone at 91be5c77 with
  the PRD copied in; no session files loaded. Pass 1 of 2 (Class Heavy).
- **Rubric:** proportionality, design-audit at `spec`, spec-review at `detailed` with source-grounding and the draft
  check.
- **Findings by verified grade:** 7 major, 6 minor, 1 unsupported (reported 1 critical, 11 major, 2 minor).
- **Verification notes:**
    - The kept rule ranks faces by clipped box area (`ship_rule_mapfix.py`), not height: the PRD misstated it; major,
      not critical, since every pick is still a face above the floors.
    - The two kept benchmark files still held 30 films' IDs with outcomes; their per-film rows were removed at once,
      completing the approved deletion (no PRD change).
    - NanoDet's README (fetched 2026-12-15) names a licence only through the repository's Apache 2.0 badge: the PRD's
      claim holds; the input gap was ours (the release README wasn't supplied).
    - ADR-026's 2026-11-10 amendment records two queries for a Library page, and the cards' tests assert two.
    - The movie service's TMDB error log carries the film's ID (`movie_id`), not paths.
- **Approved dispositions** (the Owner, 2026-12-15 1:50 pm CT, "yes, agreed"): 13 FIX (local correction), 1 REJECT:
    - F1 faces ranked by clipped area (D4, § 5, criterion 2); F2 bench rows removed (done before approval, completing
      the approved deletion); F3 a revert or an unmerged staging deployment reverses the migration; F4 stills over
      1280×960 scaled to fit before YuNet, and staging measures a 1280×960 public-domain image; F5 a failed detection
      isn't stored; F6 the aim annotated into the Library page's query, two queries kept; F7 the card's browser check
      on both axes with an off-centre aim, and signed in, light and dark on criteria 15–17.
    - Minor: logs carry the TMDB ID, not the path; the 4 seconds scoped to the two waits; a 5-second nightly reserve;
      Goal 3 per record; criterion 7 at 120 s; `FilmHero` as Home's precedent.
    - REJECT F14 (NanoDet README): the claim holds on NanoDet's README fetched 2026-12-15; the next brief supplies it.
- **Author corrections while folding:** none beyond rewrapping.
- **Shared causes:** keeping TMDB data inside its retention (the bench rows, a revert's or an unmerged staging
  deployment's table, paths in logs); criteria weaker than the design they check (the card's horizontal aim, the
  download's total deadline, the nightly reserve, the second press at 120 s).
- **Elapsed:** about 10 minutes for the pass (1:36 to 1:46 pm CT); verification about 15 minutes.

## 2026-12-15 · PRD · Design review — fix check, round 1 since pass 1

- **Target:** kept versions `prd-pass1.md` to `prd-pass1-round1.md`. Prompt `prompt-prd-pass1-round1.md`, report
  `report-prd-pass1-round1.md`.
- **Runner:** independent, the registry's fix-check route (headless Codex) on the loop's disposable clone; no session
  files loaded.
- **Rubric:** the four fix-check axes, under the pass's rubric.
- **Findings by verified grade:** 2 major, 4 minor (reported 6 major).
    - Major: a post-merge revert deploys with untargeted `migrate` on the older image, so it can't drop the table
      unless the README's newer-image reversal runs first; and the 4-megapixel header cap admits decodes much larger
      than criterion 12's 1280×960 image (w1280 is never wider than 1280).
    - Minor: § 6 still logs the path; criterion 4's deadline must run from the request's start; § 6 and criteria 13
      and 16 use "no one has opened" for "has no record"; criterion 10's aim must be off-centre across, not only down.
- **Approved dispositions** (the Owner, 2026-12-15 2:00 pm CT, "yes, agreed"): all 6 FIX (local correction):
  rollback through the README's newer-image schema reversal; a 1280-pixel cap per side, and staging measures
  1280×960 and 1280×1280; § 6 logs the ID and the error's type; the deadline from the request's start; "has no
  record" throughout, confirmed before the staging views; an aim off-centre on both axes.
- **Stop reason (rounds):** converging (7 → 2); a second round declined as recommended, straight to pass 2.
- **Author corrections while folding:** none.
- **Shared causes:** keeping TMDB data inside its retention (second look: revert, logs); criteria weaker than the design
  (second look: deadline start, aim choice, miss condition).
- **Elapsed:** about 7 minutes for the round (1:51 to 1:58 pm CT).

## 2026-12-15 · PRD · Design review — pass 2 (limit reached)

- **Artifact:** `prd-still-focus.md` (reviewed copy `prd-pass2.md`, sha256 f177cb10…36ef50). Prompt
  `prompt-prd-pass2.md`, report `report-prd-pass2.md`.
- **Runner:** independent, the registry's review route (headless Codex) on the loop's disposable clone, with pass 1's
  and its fix check's reports as context; no session files loaded.
- **Rubric:** as pass 1.
- **Findings by verified grade:** 3 major, 6 minor (reported 5 major, 4 minor).
    - Major: the aim's whole post-commit step needs one failure boundary (a record write error would answer a durable
      save with a 500); D3 leaves out NanoDet's per-side softmax, its mean and scale values and YuNet's raw input,
      which only the off-repository decoder holds (`chain.py`: softmax over each side's eight bins, bins 0–7, mean
      103.53/116.28/123.675, scale 0.017429/0.017507/0.017125; YuNet on raw 0–255 BGR, scores clipped to 0–1); the lock
      checks never make two processes contend.
    - Minor: criterion 16's precondition (a fresh request, aimed or empty) and its modes; the deadline criterion's
      refusal time (third look, none material: fixed at the cause); the 9px example (23px by D9); the 139-still table's
      NanoDet files; the logging analogy (the handler logs `error_message`); the rollback's ADR disposition.
- **Approved dispositions** (the Owner, 2026-12-15 2:20 pm CT, "yes, agreed"): all 9 FIX (local correction): one
  failure boundary for the whole aim step, a save answering as it would have; D3's decoder numbers stated (softmax,
  mean and scale, YuNet's raw input, clipped scores, eye landmarks); two processes contending in criterion 5;
  criterion 16 on a fresh request, aimed or empty, light and dark, and D7's Home promise at the next fresh read; the
  deadline criterion fixed at the cause (refusal time from the request's start, three slow cases); 23px; the cost
  table's NanoDet files; the logging analogy dropped; the rollback's disposition in § 5 D1.
- **Conditional decision:** the Owner, same message: "if you think a third pass is warranted after the fix checks
  settle, that's fine" — a pass over the limit is pre-approved at the author's judgment once the fix checks settle.
- **Author corrections while folding:** none beyond rewrapping.
- **Three-look check:** "criteria weaker than the design" had material findings in pass 1 and pass 2 only (round 1's
  were minor): not three looks. No other cause reaches three material looks.
- **Elapsed:** about 11 minutes for the pass (2:00 to 2:11 pm CT).

## 2026-12-15 · PRD · Design review — fix check, round 1 since pass 2

- **Target:** kept versions `prd-pass2.md` to `prd-pass2-round1.md`. Prompt `prompt-prd-pass2-round1.md`, report
  `report-prd-pass2-round1.md`.
- **Runner:** independent, the registry's fix-check route (headless Codex) on the loop's disposable clone; no session
  files loaded.
- **Rubric:** the four fix-check axes, under the pass's rubric.
- **Findings by verified grade:** 1 major, 2 minor (reported 3 major).
    - Major: D3's YuNet score says "the square root of its class and object scores" without the product the decoder
      takes (`chain.py`: `sqrt(clip(cls) × clip(obj))`); a mean would cross the 0.7 floor for some faces.
    - Minor: criterion 13 lacks criterion 16's fresh-request precondition and an eligible still; the nightly step's
      own query failing has no stated outcome beside the per-film boundary.
- **Approved dispositions** (the Owner, 2026-12-15 2:34 pm CT, "yes, agreed"): all 3 FIX (local correction): the
  product named in YuNet's score with its example in criterion 2; criterion 13 on a fresh request for an eligible
  still with the log showing both steps ran; step 3 failing as a whole logged, the count unavailable and step 4 still
  run, in D7 and criterion 8.
- **Stop reason:** cap-exhausted at pass 2 of 2, converging (3 → 1); the pre-approved third pass not run, at the
  author's judgment with the Owner's agreement (repair-precision findings only), and no further round.
- **Author corrections while folding:** criterion 2 also gained the YuNet example.
- **Elapsed:** about 5 minutes for the round (2:21 to 2:26 pm CT).

## 2026-12-15 · PRD · Loop closed, post-settle reread

- **Kept versions (sha256):** `prd-pass1.md` 98513425…6bae13; `prd-pass1-round1.md` 424786d7…f486c2; `prd-pass2.md` f177cb10…36ef50;
  `prd-pass2-round1.md` d0c4bc0c…32a6b9. Kept with prompts and reports until the workspace is swept at archive.
- **Finding origins:** pass 1's from the PRD as written (F1's face ranking a misstatement of the draft's "largest"); each
  round's from the previous look's repairs; pass 2's from parts no earlier look examined (the post-commit failure
  boundary, the decoder's numbers, two-process locking) and two repairs.
- **Response performance:** every approved fold landed and was author-grounded; material findings fell 7 → 2 in pass 1
  and 3 → 1 in pass 2. Consumption: the elapsed times in each entry.
- **Three-look check:** no cause had material findings in three looks.
- **Post-settle reread** (spec-review's coherence slice over the settled PRD): two corrections, no decision changed:
  D7's Failure points to recovery "above"; criterion 15 rewrapped. Every section present; decisions, scope, criteria
  and the Proposed Design agree. Lint clean. Class line `Heavy` (written at creation, confirmed).
- **PRD for commit:** sha256 8801c455…8737af, 579 lines.

## 2026-12-21 · Task list · Stage entry and author checks

- **Level** `high`; **Class** `Heavy`, confirmed. Two segments: a `layer` (Phase 1) and a `slice` (Phases 2 and 3).
- **Proportionality** (the PRD's design with the list's 21 parents): proportionate. **Boundary:** stays one work unit;
  585 lines, four phases and about 3,500 changed lines, under every size mark.
- **PRD amendments at this stage,** each approved by the Owner on 2026-12-21: the film page's read limit and D11's
  document list (from a design audit of the merged dependencies), the image size limit of 350 MB, and § 6's two forced
  faults. None had a separate independent review.

## 2026-12-21 · Task list · Task-list review — pass 1

- **Artifact:** `tasks-still-focus.md` (reviewed copy `tasks-pass1.md`, sha256 f01df4f9…cc3b21), with the PRD as it stood
  (`tasks-pass1-prd.md`). Prompt `prompt-tasks-pass1.md`, report `report-tasks-pass1.md`.
- **Runner:** independent, the registry's review route (headless Codex) on a disposable clone; no session files loaded.
- **Rubric:** task-audit at full depth with source-grounding, over the PRD and the whole list; the task-generation
  workflow's steps, the formatting strategy, testing-standards and test-first.
- **Findings by verified grade:** 6 major, 14 minor (reported 11 major, 9 minor); all hold against source.
    - Major: a failed delete of old records left the nightly run successful, which a restore relies on; an `ncnn` call's
      failed status could be stored as "nothing found"; the input preparation's numbers untested; the 1280×960 limit
      inferred from matching aims; the real host never tested; detection outside the lock would pass the lock tests.
    - Minor: the image measured before its last files; YuNet's conversion command missing; the loaded worker not
      identifiable on staging; an exact watchlist response test; the overlong path of a stored film (502 today); the
      limit tests' stand-in; the limit's goal overstated; a retry rule tested where retries are off; the policy's date;
      the count of stills; the browser test's first failure made by its data; a backend command's paths; where the
      staging proof falls in the closing steps; the rollback's target commit.
- **Shared cause:** "a test that can pass without proving its claim" carries four of the six major findings.
- **Approved dispositions** (the Owner, 2026-12-21 12:43 pm CT, "yes, agreed"): all 20 FIX: one new design (a failed
  delete ends the run with an error; a sentence in the PRD's D7) and 19 local corrections. Within the input-preparation
  finding, a still one pixel tall is won't fix: TMDB serves none, and `ncnn` runs on one without error.
- **Author corrections while folding:** the lock test's second still is served whole on its next call.
- **Elapsed:** about 16 minutes for the pass (11:30 to 11:47 am CT).

## 2026-12-21 · Task list · Task-list review — fix check, round 1 since pass 1

- **Target:** kept versions `tasks-pass1.md` to `tasks-pass1-round1.md`, and `tasks-pass1-prd.md` to
  `tasks-pass1-round1-prd.md`. Prompt `prompt-tasks-pass1-round1.md`, report `report-tasks-pass1-round1.md`.
- **Runner:** independent, the registry's fix-check route (headless Codex) on the loop's disposable clone; no session
  files loaded.
- **Findings by verified grade:** 1 major, 7 minor (reported 6 major, 2 minor); all hold against source.
    - Major: the forced `ncnn` failure raised, which `ncnn` never does, so code that ignores its status would pass.
    - Minor: a square oversized still can't show distortion; the real address's path unseen by either address test;
      nothing shows the client reads the header alone; the goal of the request limit silent on a Redis outage; no route
      from 4.1 into the closing steps; a repeated staging proof could overwrite the rollback commit; the policy's date
      if the merge slips a day.
- **Approved dispositions** (the Owner, 2026-12-21 1:03 pm CT, "yes, agreed"): 7 FIX (local corrections), with § 6 of the
  PRD now saying the call reports failure; 1 REJECT, the Redis outage: won't fix, since every film read limit allows
  requests while the counter is down, on purpose.
- **Elapsed:** about 7 minutes (12:45 to 12:52 pm CT).

## 2026-12-21 · Task list · Loop closed, post-settle reread

- **Stop reason:** the Owner ended the review with the fix check's dispositions; pass 2 was not run. The last 7 fixes
  were checked against source by the author, not independently.
- **Major findings by look:** 6, then 1.
- **Reread** of the whole list against the PRD: criteria identical to the PRD's; every criterion has a task; order and
  shared names agree. Two wording corrections: 2.2's goal no longer says a malformed image never reaches the decoder,
  since a cut-off one does, under the lock; 4.1's pointer to the closing steps reworded.
- **Settled copy:** `tasks-settled.md`, sha256 24dbbcb5…830a6c.

## 2026-12-22 · Completion · Criteria verification and code review — pass 1, delegated agent (local)

- **Target:** the whole branch, `cc2b855e` to `6077e1da`, 74 files. One pass covered both questions on the Owner's
  approval (8:24 am CT, "ok, agreed on both"). Prompt `prompt-verification-pass1.md`, report
  `report-verification-pass1.md`; the task list was given as `tasks-unmarked.md`, its criterion marks and evidence
  removed.
- **Runner:** independent, the registry's review route (headless Codex) on a disposable clone; no session files loaded.
- **Rubric:** criteria 1 to 11 and 18, then implementation-audit and code-review-standard over the complete diff.
- **Findings by verified grade:** 3 minor (reported the same); all hold against source.
    - F1, the slow-download test passes with the shared deadline replaced by a fresh one for each read (criterion 4;
      unusual).
    - F2, the stills' log lines can push the card totals out of the 20 lines kept from a failed nightly run, and the
      deploy guide said every run's output is kept (criteria 8 and 11; unusual).
    - F3, a waiter can take the lock up to one retry past its second (criterion 5; contrived).
- **Approved dispositions** (the Owner, 2026-12-22 8:43 am CT, "yes, agreed"): F1 and F2 FIX (local corrections); F3
  REJECT. Won't fix: the lock must free within about 10 ms of the limit, and the visitor then waits about a tenth of a
  second longer and gets the placed still.
- **Fixes checked** by the author with focused tests: the totals' order failed before its fix, and the slow-download test
  fails with the deadline broken.
- **Stop reason:** converged, with minor findings only. The Owner took the recommendation to run no further pass.
- **Elapsed:** about 10 minutes for the pass (8:25 to 8:35 am CT).
