# Review Log: search-suggestions

## 2026-11-24 · Draft · Design review — pass 1

- **Runner:** independent (fresh read-only `reviewer` subagent, `claude-opus-5-5`); about 8 minutes; no session files
  loaded beyond its named prompt.
- **Reviewed:** `draft-search-suggestions.md` (kept copy `draft-pass1.md`, sha256 `e5139111a48a`). Prompt
  `prompt-draft-pass1.md` (`e02a07069a22`), report `report-draft-pass1.md` (`2a9a0546a0a2`).
- **Rubric:** assess-draft-readiness, assess-design-proportionality, design-audit, source-grounding; gate: ready to
  formalize into a PRD. Cap 2 (`Heavy`).
- **Verified:** 5 major, 3 minor; none refuted or regraded. All originate in the original artifact.
- **Approved dispositions (all FIX; the Owner, 3:25 pm CT):**
  - F2 major, new design: earlier films are kept while loading only if one of the two texts begins with the other.
  - F3 major, new design: one rule for when the list opens; leaving the field or Escape before films arrive withdraws
    it.
  - F5 major, new design: the catalogue covers the local target only; one new browser spec runs on both targets.
  - F1 major, local correction: suggestion reads opt out of the global server-error toast.
  - F4 major, local correction: the 3-second wait worded as it works; the remaining thread risk accepted (the Owner).
  - F6 minor, local correction: the service uses search's validator, which doesn't log the text.
  - F7 minor, local correction: 400 added to the failure statuses.
  - F8 minor, local correction: the reason for keeping TMDB's order.
- **Shared causes:** the draft never said in one place when the list shows (F1, F2, F3); claims wider than their
  source (F4, F5, F6, F7).
- **Grounding corrections folded inline:** the pre-existing issues list names the two captured with F4 and F6; the
  trial note records what late films do; "most of its catalogue journeys" in decision 8.
- **Next looks approved:** fix check (round 1), then pass 2.
- **Trend:** Design pass 1: 5.

## 2026-11-24 · Draft · Design review — fix check, round 1 since pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone); about 8 minutes.
- **Reviewed:** the change from `draft-pass1.md` (sha256 `e5139111a48a`) to `draft-pass1-round1.md` (`44e83c96adef`).
  Prompt `prompt-draft-pass1-round1.md` (`3a0269ac5b87`), report `report-draft-pass1-round1.md` (`90fab10d4b91`).
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Verified:** 3 minor; the reviewer graded all three major. Regraded: F1's window is about 20 ms and costs one more
  Tab; F2 is the handling every read already has; F3 is a stale count that misleads no design choice.
- **Approved dispositions (all FIX; the Owner, 5:45 pm CT):**
  - F1 minor, local correction: a Tab in the instant the list opens leaves focus in the field; recorded as accepted.
    Origin: pass 1's F3 fix.
  - F2 minor, local correction: suggestion reads follow the existing renewal handling. Origin: the original artifact.
  - F3 minor, local correction: the quality-gates strategy joins the documents that list the specs. Origin: pass 1's F5
    fix.
- **Shared causes:** none.
- **Grounding corrections folded inline after the round:** `main` moved to `30be9693`, where people and keyword search
  no longer log the typed text (#263): decision 1 no longer contrasts with their error path, and the pre-existing
  issues list drops them.
- **Trend:** Design pass 1: 5 → 0 (converging).
- **Stop reason:** fixes approved; the Owner approved pass 2 (with pass 1's set) in place of a second round.

## 2026-11-24 · Draft · Design review — pass 2 (limit reached)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `main` `30be9693`); about
  8 minutes. It loaded the two earlier reports its prompt named, and no other session files.
- **Reviewed:** `draft-pass2.md` (sha256 `4a10bd16071e`). Prompt `prompt-draft-pass2.md` (`a92624fbee55`), report
  `report-draft-pass2.md` (`1105f1b2cccf`).
- **Rubric:** as pass 1.
- **Verified:** 2 major, 7 minor; the reviewer graded all nine major. Seven regraded: an unobserved failure (F3), a
  race of one Redis round trip (F4), overstated or unstated wording with one reading in the code (F5, F6), a case F2
  removes (F7), no repeat in 272 pages (F8), and an accepted capacity (F9).
- **Approved dispositions (the Owner, 2026-11-25 7:29 am CT):**
  - F1 major, FIX, new design: a film chosen in the bar opens with `from=search` and the typed text.
  - F2 major, FIX, new design: the bar's list is our own, in place of the installed combobox.
  - F3 minor, REJECT: a malformed TMDB page read as no films.
  - F4 minor, FIX, local correction: the counter sets a key's expiry again when a count starts at one.
  - F5 minor, FIX, local correction: when a newly blacklisted film goes.
  - F6 minor, FIX, local correction: the route follows `get_current_user_optional`; the authentication strategy gains it.
  - F7 minor, FIX, local correction: the accepted Tab case goes with the combobox.
  - F8 minor, FIX, local correction: repeated films on the page are dropped, as search does.
  - F9 minor, FIX, local correction: the Redis total stated and accepted (the Owner).
- **Origins:** F1, F3, F4, F5, F6, F8 and F9 the original artifact; F2 the original artifact (the combobox); F7 round 1's
  F1 fix.
- **Shared causes:** the combobox taking over the field (pass 1's F3, round 1's F1, F2 and F7 here), fixed at the cause.
- **Grounding corrections folded inline:** `main` moved to `bbe7ca7c`, where search no longer drops titles for the word
  "score" (#265), so the pre-existing issues list drops it and names the picker's caret instead; a highlight belongs
  to its film rather than its place.
- **Offers:** return to shaping the bar's list, declined by the Owner; a third pass (over the limit), declined, the
  new-design fixes accepted on the fix check.
- **Trend:** Design pass 1: 5 → 0; Design pass 2: 2.
- **Stop reason:** fixes approved; fix check approved (round 1 since pass 2).

## 2026-11-25 · Draft · Design review — fix check, round 1 since pass 2

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `bbe7ca7c`); about 5 minutes.
- **Reviewed:** the change from `draft-pass2.md` (sha256 `4a10bd16071e`) to `draft-pass2-round1.md` (`505ea854c64f`).
  Prompt `prompt-draft-pass2-round1.md` (`79bedcdba3cb`), report `report-draft-pass2-round1.md` (`77d549e475a9`).
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Verified:** 1 major, 3 minor; the reviewer graded all four major. Regraded: a second fault in a row (F2), wording
  that search's own behavior already bounds (F3), and a narrow keyboard case present on `main` (F4).
- **Approved dispositions (the Owner, 2026-11-25 11:26 am CT):**
  - F1 major, FIX, local correction: ADR-053 supersedes ADR-026's "small caches only" in part. Shown with ADR-026, the
    Owner kept the hour-long cache, replacing pass 2's F9 acceptance, which lacked it.
  - F2 minor, REJECT: a counter key left without an expiry when Redis also fails.
  - F3 minor, FIX, local correction: no times promised for the blacklist.
  - F4 minor, FIX, local correction: `PhoneNavBar` ignores an Escape the field used, or one that belongs to composition.
- **Origins:** F1 the original artifact (and pass 2's F9 fix); F2 pass 2's F4 fix; F3 pass 2's F5 fix; F4 pass 2's F2 fix.
- **Shared causes:** none.
- **Other changes approved with it:** the highlight follows its film rather than its place (made while landing pass 2).
- **Trend:** Design pass 1: 5 → 0; Design pass 2: 2 → 1 (narrowing).
- **Stop reason:** Owner-accepted. F1's fix isn't checked independently; no second round and no third pass.
- **Post-settle re-read:** done, with a sweep of every ADR for what the draft moves or adds (no other conflict; ADR-043
  named as extended, ADR-050's spec list as precedent). It changed: the settled dates; an unmeasured comparison dropped
  from decision 3's disposition; the query key's text form tied to decision 3 (inner spaces too); "atomic" narrowed to
  the increments; the prototype's size corrected from 45 to about 135 formatted lines; the size raised from 1,500 to
  1,800 lines and 1.5 to 1.75 days for the bar's own list and the added documents; the specs' count. Readiness set to
  formalization-ready.

## 2026-11-25 · PRD · PRD review — pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `e62111ac`); about 10
  minutes. It loaded no session files.
- **Reviewed:** `prd-pass1.md` (sha256 `7b3b61955e56`), with the draft as the upstream chain (`prd-pass1-draft.md`,
  `ed88ded8be33`). Prompt `prompt-prd-pass1.md` (`f0f4e793e8d8`), report `report-prd-pass1.md` (`bf98e639e25f`).
- **Rubric:** design proportionality, design audit (spec), spec review (detailed, RFC) with source grounding (artifact).
- **Verified:** 4 major, 11 minor; the reviewer graded 2 critical, 10 major, 3 minor. Regraded: a hung Redis already
  holds every cached read on the site (F1, critical to major); a second fault in a row (F5, critical to minor); wording
  with one reading in the code it cites (F6), search's own handling (F7), checks or lists left incomplete that fail
  loudly or have a stated rule (F8, F9, F10), a path the policy already describes (F11), and a tab that a reload fixes
  (F12), all major to minor.
- **Approved dispositions (the Owner, 12:38 pm CT):**
  - F1 major, FIX, local correction: the Redis promises are narrowed to errors; a hung Redis is recorded as accepted;
    two absolutes corrected with it (Goal 3, D3). A site-wide timeout is captured as an errand.
  - F2 major, FIX, local correction: a 401 isn't counted; two signed-out addresses count apart.
  - F3 major, FIX, local correction: caret, focus and scrolling checks at desktop width; criterion 14 is run by hand.
  - F4 major, FIX, local correction: the Redis sizes become estimates; evicted counts start again.
  - F5 minor, FIX, local correction: a key left by a second fault is recorded as accepted.
  - F6 minor, FIX, local correction: a failed cache write returns the films in hand.
  - F7 minor, FIX, local correction: the statuses cover requests TMDB fails; a malformed answer is handled as search does.
  - F8 minor, FIX, local correction: the hook is checked under the app's retry defaults, and cancellation observed.
  - F9 minor, FIX, local correction: the tests that pick a film in the log dialog are named.
  - F10 minor, FIX, local correction: the film's page and the results are scanned.
  - F11 minor, FIX, local correction: where the text goes is stated for the suggestions request alone.
  - F12 minor, FIX, local correction: a tab open across a rollback is reloaded; accepted.
  - F13 minor, REJECT: a supplementary-plane character counts as two in the browser.
  - F14 minor, FIX, local correction: what each bar's search field does with its text.
  - F15 minor, FIX, local correction: any other film picker is a non-goal.
- **Origins:** all the original artifact; F5 repeats a finding rejected in the draft's last fix check.
- **Shared causes:** claims wider than their source (F1, F4, F7, F11); checks that pass when the behavior is missing
  (F2, F3, F8, F10).
- **Grounding corrections folded inline:** D3 and criterion 4 follow search's handling of an answer with no results list,
  which reads as no films (so it is kept like any empty list; it narrows F7's approved "nothing is stored", confirmed by
  the Owner, 12:43 pm CT); the pickers' tests keep their assertions except where D6 and D7 change them; what a full
  Redis drops includes the films a catalog list has shown.
- **Trend:** PRD pass 1: 4.
- **Stop reason:** fixes approved; fix check (round 1) and pass 2 approved.

## 2026-11-25 · PRD · PRD review — fix check, round 1 since pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `e62111ac`); about 7 minutes.
- **Reviewed:** the change from `prd-pass1.md` (sha256 `7b3b61955e56`) to `prd-pass1-round1.md` (`7f3f319b0081`); the
  draft unchanged. Prompt `prompt-prd-pass1-round1.md` (`34a379cbf853`), report `report-prd-pass1-round1.md`
  (`b782e1a08b5b`).
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Verified:** 5 minor; the reviewer graded four of them major. Regraded: an accepted edge that `main` has after one
  fault (F1), wording beside search's own mapping (F2, F3), and a check of what the simple build already does (F4).
- **Approved dispositions (the Owner, 12:52 pm CT):**
  - F1 minor, REJECT: the stranded counter key against the policy's retention line.
  - F2 minor, FIX, local correction: D1's 502, 503 and 504 in the shared mapping's own terms.
  - F3 minor, FIX, local correction: only a valid page without its `results` field reads as no films.
  - F4 minor, FIX, local correction: criterion 8 checks that the other field keeps its request.
  - F5 minor, FIX, local correction: the rollback's 422 is for texts the tab doesn't already hold.
- **Origins:** F1 pass 1's F5 fix; F2 the original artifact and pass 1's F7 fix; F3 the correction landed with pass 1's
  F7 fix; F4 pass 1's F8 fix; F5 pass 1's F12 fix.
- **Shared causes:** pass 1's fixes paraphrased search's handling (F2, F3).
- **Grounding corrections folded inline:** D1's 504 covers TMDB answering 504 itself.
- **Trend:** PRD pass 1: 4 → 0 (converging).
- **Stop reason:** minor-only repairs; the Owner declined a second round (recommended) and pass 2 was already approved.

## 2026-11-25 · PRD · PRD review — pass 2 (limit reached)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `e62111ac`); about 9
  minutes. It loaded the two reports its prompt named, and no other session files.
- **Reviewed:** `prd-pass2.md` (sha256 `8bde578c50b4`); the draft unchanged (`prd-pass1-draft.md`). Prompt
  `prompt-prd-pass2.md` (`8fe83ff336a2`), report `report-prd-pass2.md` (`5e2e09724a98`).
- **Rubric:** as pass 1.
- **Verified:** 1 major, 7 minor; the reviewer graded the first six of its eight major and two minor. Regraded: the
  renewal's failure is one every read has today (F2), a field lifetime the code already gives (F3), wording with one
  reading beside the code it cites (F4, F5, F6).
- **Approved dispositions (the Owner, 1:09 pm CT):**
  - F1 major, FIX, local correction: criterion 8 fails a refetch of a text that already has an answer.
  - F2 minor, FIX, local correction: Goal 4 covers the suggestions endpoint; D6 names the renewal's failure.
  - F3 minor, FIX, local correction: what the field keeps when its bar is replaced.
  - F4 minor, FIX, local correction: D1 joins the reasons a picker test's assertion changes.
  - F5 minor, FIX, local correction: § 7 says what checks each criterion.
  - F6 minor, FIX, local correction: `MovieListResponseSchema`'s description, narrowed.
  - F7 minor, FIX, local correction: a resting pointer adds no highlight; an existing one follows its film.
  - F8 minor, FIX, local correction: the trial's account is qualified.
- **Origins:** F1, F2, F6 and F7 the original artifact; F3 pass 1's F14 fix; F4 pass 1's F9 fix; F5 the original and
  pass 1's F3 fix; F8 the original artifact.
- **Shared causes:** claims wider than their source (F2, F3, F5, F8, and pass 1's F1, F4, F7 and F11); a sweep of the PRD's
  other absolutes found no more. F1 joins pass 1's checks that pass when the behavior is missing.
- **Offers:** a third pass (over the limit), declined.
- **Trend:** PRD pass 1: 4 → 0; PRD pass 2: 1.
- **Stop reason:** fixes approved; fix check approved (round 1 since pass 2).

## 2026-11-25 · PRD · PRD review — fix check, round 1 since pass 2

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `e62111ac`); about 5 minutes.
  It loaded only the files its prompt named.
- **Reviewed:** the change from `prd-pass2.md` (sha256 `8bde578c50b4`) to `prd-pass2-round1.md` (`948ef5cb5f29`); the
  draft unchanged. Prompt `prompt-prd-pass2-round1.md` (`c561adef911a`), report `report-prd-pass2-round1.md`
  (`a09778fddda5`).
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Verified:** 3 minor, as the reviewer graded them.
- **Approved dispositions (the Owner, 1:20 pm CT):**
  - F1 minor, FIX, local correction: criterion 9's removals are checked by a search of the source.
  - F2 minor, FIX, local correction: the trial's Enter case is qualified with Escape's. The draft keeps its wording.
  - F3 minor, FIX, local correction: D6 names the renewal's limit and when the visitor is signed out.
- **Origins:** F1 pass 2's F5 fix; F2 the original artifact and pass 2's F8 fix; F3 pass 2's F2 fix.
- **Shared causes:** claims wider than their source (all three), as in passes 1 and 2; the sweep before pass 2's fixes
  missed F2.
- **Trend:** PRD pass 1: 4 → 0; PRD pass 2: 1 → 0 (converging).
- **Stop reason:** pass limit reached. This round converged on minor-only repairs, but pass 2 found a major, so the
  loop ends at the limit with the Owner declining a third pass and a further round (both recommended declined). Not
  checked independently: this round's three repairs and the reread's D9 rewording.
- **Post-settle re-read:** done; `prd-settled.md` (sha256 `987521d59f79`). It changed: D9's words for what replaces the
  bar on a sign-in page, and a stray blank line in the criteria.

## 2026-11-25 · Task list · Task-list review — pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `e8d5c150`); about 14
  minutes. It read its own thread's model metadata and no session notes or transcripts.
- **Reviewed:** `tasks-pass1.md` (sha256 `41d8413db2a4`), with the PRD and draft as the upstream chain
  (`tasks-pass1-prd.md`, `f1f312a3fd17`, which carries D6's amendment; `tasks-pass1-draft.md`, `ed88ded8be33`). Prompt
  `prompt-tasks-pass1.md` (`f6c3c6388f13`), report `report-tasks-pass1.md` (`7af7dcc17947`).
- **Rubric:** task audit (full depth) with source grounding (artifact); the task-generation workflow and task-list
  formatting; test-first and testing standards.
- **Verified:** 6 major, 13 minor; the reviewer graded 16 major, 3 minor. Regraded to minor: gaps that fail loudly when
  the task is run (F7, F9, F10, F13), tests of cases only an unlikely implementation gets wrong (F8, F11, F12), checks
  and documents left incomplete (F14, F15), and one the Owner had rejected (F19).
- **Approved dispositions (the Owner, 2:54 pm CT):**
  - F1 major, FIX, local correction: D6 keeps the films of the last text the field had an answer for (PRD amendment).
  - F2 major, FIX, local correction: the one-page and eight-film tests use pages that can tell the difference.
  - F3 major, FIX, local correction: the old hook test's debounce regression is ported.
  - F4 major, FIX, local correction: 3.2 owns the opening and closing keys; composition covers the arrows.
  - F5 major, FIX, local correction: focus moving on after a dismissed keyboard closes the list.
  - F6 major, FIX, local correction: criterion 14's runs repeat on the head that will merge; no exemption.
  - F7 minor, FIX, local correction: 1.3 normalizes and opens the route.
  - F8 minor, FIX, local correction: a short text bypasses the cache. The overlong cached list was left out: only this
    service writes the value.
  - F9 minor, FIX, local correction: the blacklist's own cache entry is cleared alone.
  - F10 minor, FIX, local correction: `exists` is patched on the client's class.
  - F11 minor, FIX, local correction: one account's two kinds of sign-in share one count.
  - F12 minor, FIX, local correction: the 422 names `query`; a rule for tests that something doesn't happen; two more
    cases from a sweep (a refused request, a resting pointer).
  - F13 minor, FIX, local correction: the shared row uses no combobox slots.
  - F14 minor, FIX, local correction: the list's edges and its fit in a short window are measured.
  - F15 minor, FIX, local correction: the domain-service example and the testing strategy's file tree.
  - F16 minor, FIX, local correction: the route's schema entry has no `security`.
  - F17 minor, FIX, local correction: the overlap command gets full paths.
  - F18 minor, FIX, local correction: 2.4 and 3.9 collapse.
  - F19 minor, REJECT: a supplementary-plane character counts as two in the browser (rejected in the PRD's review).
- **Origins:** F1 the Owner-approved D6 amendment; all others the original artifact. F6's exemption was the author's.
- **Shared causes:** tests that pass when the behavior is missing (F2, F8, F9, F11, F12), as in the PRD's review; every
  test line was swept for it. Work tested before the task that builds it (F4, F7).
- **Other change the Owner approved (2:54 pm CT):** A1, after the cache client's one-second timeouts merged (#267): § 6
  and D4's wording in the PRD, with an amendment entry, and the Redis note in the task list.
- **Grounding corrections folded inline:** F1's amendment and 2.1.b no longer say the hook keeps no films itself. A probe
  showed that in the pause after a failed first read, a query keyed by the paused text has none. D6's rule is as
  approved, and 2.1's test pins the pause.
- **Trend:** baseline.
- **Stop reason:** fixes approved; fix check approved (round 1 since pass 1).

## 2026-11-25 · Task list · Task-list review — fix check, round 1 since pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `e8d5c150` with `main` at
  `33a861b5` merged in); about 7 minutes. It read its own thread's model field and no session notes or transcripts.
- **Reviewed:** the change from `tasks-pass1.md` (sha256 `41d8413db2a4`) and `tasks-pass1-prd.md` (`f1f312a3fd17`) to
  `tasks-pass1-round1.md` (`e1ac1fc7d702`) and `tasks-pass1-round1-prd.md` (`0bdff2ed9e82`); the draft unchanged. Prompt
  `prompt-tasks-pass1-round1.md` (`ebea17b3efd2`), report `report-tasks-pass1-round1.md` (`7b4b34b566d5`).
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Verified:** 4 minor; the reviewer graded 3 major, 1 minor. Regraded to the grade of the findings they extend.
- **Approved dispositions (the Owner, 3:06 pm CT):**
  - F1 minor, FIX, local correction: the short-text test reads the log with Redis unreachable.
  - F2 minor, FIX, local correction: the list's top is checked against the field's bottom.
  - F3 minor, FIX, local correction: the `ReadOptions` passage and TECHNICAL-OVERVIEW's coverage list; 3.8's Goal
    narrowed.
  - F4 minor, FIX, local correction: D4 says nothing reads the key after its window.
- **Origins:** F1 pass 1's F8 fix; F2 pass 1's F14 fix; F3 pass 1's F15 fix and the original artifact; F4 the original
  PRD, carried through A1.
- **Shared causes:** F1 and F2 are tests that pass when the behavior is missing, as in pass 1.
- **Trend:** Task-list pass 1: 6 → 0 (converging).
- **Stop reason:** minor-only repairs; the Owner approved going straight to pass 2 (recommended).

## 2026-11-25 · Task list · Task-list review — pass 2 (limit reached)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `e8d5c150` with `main` at
  `33a861b5` merged in); about 12 minutes. It loaded the two reports its prompt named and its own thread's model field.
- **Reviewed:** `tasks-pass2.md` (sha256 `870cb27cfa5b`) and `tasks-pass2-prd.md` (`ce2626ef1ac5`); the draft unchanged.
  Prompt `prompt-tasks-pass2.md` (`cf2e377eff62`), report `report-tasks-pass2.md` (`f838e2088990`).
- **Rubric:** as pass 1.
- **Verified:** 3 major, 5 minor, 1 not supported; the reviewer graded 8 major, 1 minor. Regraded to minor: cases only an
  unlikely implementation gets wrong (F4, F5, F6, F7). Not supported: F9, since arc-offload has no runner for
  `npm run test:e2e` and allows only the local machine, as QUICK-REFERENCE says.
- **Approved dispositions (the Owner, 3:21 pm CT):**
  - F1 major, FIX, local correction: the pause is tested from the last change to the normalized text.
  - F2 major, FIX, local correction: a blur with no focus target before the list opens ends the wanting.
  - F3 major, FIX, local correction: eight films replaced by eight others are announced.
  - F4 minor, FIX, local correction: renewal through `apiClient`, tested.
  - F5 minor, FIX, local correction: suggestion keys apart from the saves', tested in one window.
  - F6 minor, FIX, local correction: the route's instance comes from the factory; the HTTP timeout is checked.
  - F7 minor, FIX, local correction: the stored form and an unlengthened expiry.
  - F8 minor, FIX, local correction: 1.2's and 1.5's Goals.
  - F9 not supported, REJECT.
- **Other change the Owner approved (3:21 pm CT):** S1, the author's sweep: search's parameters and the failed request's
  log (1.3.a), an unread sixty-first text (1.5.a), the form's own button (3.2.b).
- **Origins:** the original artifact, but F2's lesson line, which the author shortened from the prototype, and F8's 1.2
  Goal, which A1's wording reached.
- **Shared causes:** tests that pass when the behavior is missing (F1 to F3, F5 to F7, S1), as in pass 1; material in two
  looks of this review. The author's sweep after pass 1 missed these, so it was run again asking which likely wrong
  version would pass.
- **Trend:** Task-list pass 1: 6 → 0; Task-list pass 2: 3 (converging).
- **Stop reason:** fixes approved; fix check approved (round 1 since pass 2), then stop; a third pass (over the limit)
  declined.

## 2026-11-25 · Task list · Task-list review — fix check, round 1 since pass 2

- **Runner:** independent (headless Codex, run as `gpt-6.2-sol`, xhigh, in a disposable clone at `e8d5c150` with `main`
  at `33a861b5` merged in); about 6 minutes. It loaded the three files its prompt named.
- **Reviewed:** the change from `tasks-pass2.md` (sha256 `870cb27cfa5b`) to `tasks-pass2-round1.md` (`6142fbc71577`); the
  PRD and draft unchanged. Prompt `prompt-tasks-pass2-round1.md` (`bf3d7afc9473`), report `report-tasks-pass2-round1.md`
  (`6f3d399573fc`).
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Verified:** 4 minor; the reviewer graded 3 major, 1 minor. Regraded: only an unlikely implementation passes the tests
  as written.
- **Approved dispositions (the Owner, 3:29 pm CT):**
  - F1 minor, FIX, local correction: the timeout and failed-log tests keep the real client and fake the transport.
  - F2 minor, FIX, local correction: the renewal's repeat must carry the renewed token.
  - F3 minor, FIX, local correction: the sixty-first text is long enough, and not in the cache once normalized.
  - F4 minor, FIX, local correction: 1.5's Goal names the fixed minute and Redis answering.
- **Origins:** F1 and F3 S1; F2 pass 2's F4 fix; F4 pass 2's F8 fix.
- **Shared causes:** F1 to F3 are tests that pass when the behavior is missing, as in passes 1 and 2.
- **Trend:** Task-list pass 1: 6 → 0; Task-list pass 2: 3 → 0 (converging).
- **Stop reason:** pass limit reached. This round converged on minor-only repairs, but pass 2 found majors, so the loop
  ends at the limit with the Owner declining a third pass and a further round (both recommended declined). Not checked
  independently: this round's four repairs and the reread's edit to 1.1.
- **Post-settle re-read:** done; `tasks-settled.md` (sha256 `bc5e63a566be`), `tasks-settled-prd.md` (`ce2626ef1ac5`). It
  changed: 1.1's new test comes before the move it protects.

## 2026-11-27 · Code · Code review — pass 1, delegated agent (local)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `5a382af6`); about 11
  minutes.
- **Reviewed:** Phase 1, `62cde703..5a382af6` (tasks 1.1 to 1.6, six commits, 22 files).
- **Rubric:** the repository's `AGENTS.md` § Review guidelines (six dimensions).
- **Verified:** 13 minor (2 nits), one of them added here (F13); the reviewer graded 10 should-fix and 2 nits.
  Regraded: the code meets the PRD in every case; ten are tests that pass without the behavior. The limit tests,
  which the review didn't probe, were checked here and hold.
- **Approved dispositions (the Owner, 2:41 pm CT):**
  - F1 minor, REJECT: no movie route declares error responses; the frontend reads statuses through `axiosErrorUtils`,
    and declaring them for one route is a new API convention outside this change.
  - F2 minor, FIX: a test that suggestions leave an existing catalog session's shown films alone.
  - F3 minor, FIX: the first-eight test gets an early rejection, eight later eligible films, ratings out of order and
    distinct years.
  - F4 minor, FIX: the unvoted film has 0 votes and a 0.0 average.
  - F5 minor, FIX: two texts sharing a first word keep their own answers.
  - F6 minor, FIX: remove the cache read's length check, which D3 doesn't ask for.
  - F7 minor, REJECT: the TMDB client is the project's replaced boundary; its unchanged `search_movies` forwarding is
    shared with search. Not captured: a one-line merge every search exercises.
  - F8 minor, FIX: log tests capture every level production emits, mark the Redis read error, and assert on records
    as the production formatter renders them (it drops Django's `request`).
  - F9 minor, FIX: the counter test recreates the key mid-window and asserts the window's remaining seconds.
  - F10 minor, FIX: the same-page repeat test moves beside search's database-backed repeat test. The unit folder's
    blacklist stub is captured in the inbox (errand).
  - F11 minor, FIX: the service-layer strategy's helper table names `filter_non_visual_content`.
  - F12 nit, REJECT: an empty cached list reads the five-minute blacklist cache; a branch to skip it isn't warranted.
  - F13 nit, FIX: the counter's Redis-error log names the limit's class.
- **Origins:** all from the Phase 1 build; F10's placement from the run-1 brief.
- **Shared causes:** F2 to F9: each test was shown to fail against one chosen break, which proves it can fail, not
  that it tells plausible wrong implementations apart (uniform test data, time at a window's start, errors with no
  marker). Phase 2's briefs ask for data that rules out the wrong implementations, named.
- **Next looks approved:** fix check (round 1), scoped to the repairs; no second complete pass (none critical or
  major).
- **Trend:** Code pass 1: 0 critical or major.

## 2026-11-27 · Code · Code review — fix check, round 1 since pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, read-only review permissions, in a disposable clone
  at `3baa7ffa`); about 9 minutes.
- **Reviewed:** the repair, `5a382af6..3baa7ffa` (nine files), with Phase 1 `62cde703..3baa7ffa` for context.
- **Rubric:** closure of each approved disposition, propagation, new failure; the six dimensions of `AGENTS.md`
  § Review guidelines.
- **Closure:** F2 to F6, F9 to F11 and F13 closed; F8 not closed (its idea reached two of four log tests).
- **Verified:** 4 minor (1 nit); the reviewer graded 3 should-fix and 1 nit. The code is right in each case; three
  tests would still pass without the behavior.
- **Approved dispositions (the Owner, 4:12 pm CT):**
  - R1 minor, FIX: the cache write-failure test and the limit's Redis-down test capture every level production emits
    and assert on every record as the production formatter renders it; the error-type and limit-class assertions stay.
    Finishes F8.
  - R2 minor, FIX: the existing-session test's suggestions include a film page 1 already showed, beside the later
    film; both are suggested, and page 2 still shows the later film.
  - R3 minor, FIX: the first-eight test's full page gets an early repeat; eight distinct films in TMDB's order stay
    asserted.
  - R4 nit, FIX (this session): 1.3.a and 1.4.a name eleven and thirteen tests and the coverage the repair added.
- **Origins:** R1 F8's repair; R2 F2's; R3 F3's; R4 the repair commit.
- **Shared causes:** R1 to R3: each repair fixed the test its finding named, not the sibling tests of the same
  behavior. The fix brief and Phase 2's briefs ask the builder to carry each test idea to every test of that behavior
  and list them.
- **Next looks approved:** fix check round 2, scoped to these repairs.
- **Trend:** Code pass 1: 0 critical or major; fix check round 1: 0 critical or major (converging).

## 2026-11-27 · Code · Code review — fix check, round 2 since pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, read-only review permissions, in a disposable clone
  at `af733798`); about 6 minutes.
- **Reviewed:** the repair, `3baa7ffa..af733798`, with Phase 1 `62cde703..af733798` for context.
- **Rubric:** closure, grounding, propagation, new failure; the six dimensions of `AGENTS.md` § Review guidelines.
- **Closure:** R1 to R3 closed, and pass 1's F8 with R1; R4 not closed (1.4.a credits the write test with an address
  check it lacks).
- **Verified:** 1 minor; the reviewer graded it should-fix.
- **Approved dispositions (the Owner, 4:47 pm CT):**
  - F1 minor, FIX (this session): the cache write-failure and limit Redis-down log tests each check both the typed
    text and Redis's address in every record as production renders it; the limit test's text is distinctive and
    checked in any case. Closes R4 with 1.4.a's wording unchanged.
  - The fix run's save-limit changes (two save tests' rendered-log checks, beyond the approved scope through this
    session's brief) are dropped: Success Criterion 7 keeps the save-limit tests unchanged, and the counter's one
    log line is checked through the suggestion limit's test.
- **Origins:** F1 R1's repair; R4 this session's task-list edit.
- **Shared causes:** as in round 1, an idea carried part way: each log test checked only the value its own fault
  carries.
- **Next looks approved:** fix check round 3, scoped to this repair.
- **Trend:** Code pass 1: 0 critical or major; fix check rounds 1 and 2: 0 (converging, 12 → 4 → 1 minor).

## 2026-11-27 · Code · Code review — fix check, round 3 since pass 1

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, read-only review permissions, in a disposable clone
  at `f2287d29`); about 7 minutes.
- **Reviewed:** the repair, `af733798..f2287d29`, with Phase 1 `62cde703..f2287d29` (23 files) for context.
- **Closure:** F1 and round 1's R4 closed. Five injected leaks (exception text and Redis's address in the write log;
  typed and normalized text in the request log and Redis's address in the counter's, for the limit) each failed at
  its intended assertion; the unmodified tests passed.
- **Verified:** no new findings; converged. Checked here: the probe injects each leak through a real logging path
  (the request middleware's query sanitizer, structured error fields) and the clean run passed at `f2287d29`.
- **Trend:** Code pass 1: 0 critical or major; fix check rounds 1 to 3: 0 (converged, 12 → 4 → 1 → 0 minor).
- **Stop reason:** converged. Phase 1's code review ends here; the unit's completion review covers the whole change.

## 2026-11-27 · Code · Code review — Phase 2, pass 1, delegated agent (local)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `698f97a5` with its
  frontend packages installed); about 9 minutes.
- **Reviewed:** Phase 2, `f2287d29..698f97a5` (tasks 2.1 to 2.4, four commits, 16 files).
- **Rubric:** the repository's `AGENTS.md` § Review guidelines (six dimensions).
- **Verified:** 1 major, 10 minor (2 nits), one of them added here (F11); the reviewer graded 1 blocking, 10
  should-fix and 1 nit. Regraded F1 to major: the rows are real films for that text, held for the pause.
- **Approved dispositions (the Owner, 6:00 pm CT):**
  - F1 major, FIX: D6's rule on every path back to a failed text (clearing, shortening, extending, returning); kept
    films for other related texts stay.
  - F2 minor, FIX (the Owner's answer to the question, as recommended): a read waiting for the network counts as
    searching, so the picker shows "Searching…" until it is answered.
  - F3 minor, FIX: the pause restarts on a change to the normalized text (`al` → `ali` at 200 ms asks at 500).
  - F4 minor, FIX: under the app's defaults, a revisit inside five minutes makes no request and one after does.
  - F5 minor, FIX: after a failed read, a sibling related only to the successful text keeps its films.
  - F6 minor, FIX: a related empty answer clears the earlier rows.
  - F7 minor, FIX: a substring that isn't a prefix keeps nothing; under two characters shows nothing at once.
  - F8 minor, FIX: a 400 is an error, not the limit.
  - F9 minor, FIX: after an error or no match, typing another letter brings the new text's films (an assertion the
    rewrite dropped).
  - F10 minor, FIX: choosing a later row by keyboard and pointer chooses that film.
  - F11 minor, FIX: the timing tests check when each request was sent by the fake clock, not after a fixed real wait.
  - F12 nit, FIX: each row shows its own poster.
  - F13 nit, FIX (this session): the service-layer strategy's sentence on which reads keep the tab context and the
    global toast.
- **Origins:** F1, F2 the 2.1 build; F3 to F8, F11 the 2.1 tests; F9, F10, F12 the 2.2 tests (F10 predates them);
  F13 a sentence beside 2.3's edit.
- **Shared causes:** F1 and F2 are states no test walked. F3 to F12: every wrong implementation the brief named was
  caught, and the misses were the other side of the same behaviors; Phase 3's briefs ask each test to pin both sides.
- **Next looks approved:** after the fix, the picker check again and Phase 2 pass 2 (complete), since F1 is major and
  the repairs change the hook's logic.
- **Trend:** Code (Phase 2) pass 1: 1 major.

## 2026-11-27 · Code · Code review — Phase 2, pass 2, delegated agent (local)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `3702a6a7` with its
  frontend packages installed); about 7 minutes.
- **Reviewed:** Phase 2 complete, `f2287d29..3702a6a7` (five commits, 16 files).
- **Rubric:** the repository's `AGENTS.md` § Review guidelines (six dimensions).
- **Verified:** 1 major, 5 minor (1 nit); the reviewer graded 1 blocking, 4 should-fix and 1 nit.
- **Approved dispositions (the Owner, 6:23 pm CT):**
  - F1 major, FIX: whether a text counts as failed follows its latest completed read in the shared query cache, so
    every field and a reopened picker agree; each field keeps its own last related answer.
  - F2 minor, FIX: a quick return to a failed text within the pause sends no request before the new pause ends.
  - F3 minor, FIX: when searching and the limit overlap, only "Searching…" shows.
  - F4 minor, FIX: each option shows its title on screen.
  - F5 minor, FIX: a request that fails without a response is an error, not the limit, not searching, with no films.
  - F6 nit, REJECT: `../` from `__tests__` to the subject is the test folders' convention (81 files); the import
    rule's example concerns modules in different folders. Not captured.
- **Origins:** F1 pass 1's F1 repair; F2 to F5 the 2.1 and 2.2 tests and pass 1's repairs; F6 the 2.1 test.
- **Shared causes:** F1's repair covered the paths within one field, not the shared read's other observers; F2 to F5
  are the residue of pass 1's cause (12 test findings then, 4 now).
- **Next looks approved:** after the fix, the picker check again and Phase 2 pass 3 (complete).
- **Trend:** Code (Phase 2) pass 1: 1 major; pass 2: 1 major (converging).
- **Fix:** `cf82536f`. The picker check's re-run waits for the box (a Steam game held local memory-heavy runs when it
  was due); the focused tests passed on the staged state.

## 2026-11-27 · Code · Code review — Phase 2, pass 3, delegated agent (local) (sustained non-convergence)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `cf82536f` with its
  frontend packages installed); about 8 minutes.
- **Reviewed:** Phase 2 complete, `f2287d29..cf82536f` (six commits, 16 files).
- **Verified:** 1 major, 6 minor (1 nit); the reviewer graded 1 blocking, 5 should-fix and 1 nit.
- **Reading:** sustained non-convergence: one major at each of three passes from one cause (D6's kept-films and
  failed-text rules enforced repair by repair). F1 came from a branch the pass 2 fix brief asked for beyond its
  disposition; F2 and F3 fell where D6 was silent. Stopped for the Owner's decision on D6.
- **Approved dispositions (the Owner, 6:52 pm CT):**
  - F1 major, FIX: remove the answer-during-the-pause branch; a field's films come from its own reads (D6 amended).
  - F2 minor, accepted with a D6 line: a failure is remembered while the browser keeps the read, 30 minutes after its
    last use; then the text is read afresh.
  - F3 minor, accepted with a D6 line: `isError` and `isLimited` describe the field's own reads.
  - F4 minor, FIX: the picker's films in an order year-sorting would change, with the shown order asserted.
  - F5 minor, FIX: the read after five minutes returns a changed detail, asserted.
  - F6 nit, FIX: the spacing test adds a tab and a non-breaking space.
  - F7 minor, FIX (last): split the hook's 1,001-line test file into three with shared helpers.
  - D6 amended (`f51b5983`); the email-link dialog test's one-off failure captured in the inbox (errand).
- **Next looks approved:** after the fix, Phase 2 pass 4 (complete); the count starts afresh from the D6 decision.
- **Trend:** Code (Phase 2) pass 1: 1 major; pass 2: 1 major; pass 3: 1 major.

## 2026-11-27 · Code · Code review — Phase 2, pass 4, delegated agent (local) (sustained non-convergence)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `d2ff8750` with its
  frontend packages installed); about 9 minutes.
- **Reviewed:** Phase 2 complete, `f2287d29..d2ff8750` (eight commits, 20 files).
- **Verified:** 1 major, 3 minor, 1 nit; the reviewer graded 1 blocking, 3 should-fix and 1 nit. A probe of the
  author's found two more instances of F1: a settled field takes another field's refetch
  of its text, and its own retry shows another field's failure in its flags.
- **Reading:** sustained non-convergence: F1 came from the D6 amendment (`f51b5983`), whose "own reads" lines went in
  without being traced to the code, and needed a design answer again. F2 and F3 share the cause: repairs named
  instances, not rules.
- **Approved dispositions (the Owner, 7:18 pm CT):**
  - F1 major: D6 corrected to the shared read the hook follows (`a field follows the text it last asked for until its
    next pause ends`); no hook change; tests pin all four instances, both sides.
  - F2 minor, FIX: the films' order matches no sort on any field, either direction.
  - F3 minor, FIX: each line `f51b5983` added, and the correction, gets a test for each side, the 30-minute line
    included.
  - F4 minor, FIX: the picker's retry test holds the retry and checks no films while it is pending.
  - F5 nit, FIX: a spacing test includes one of the four control separators.
- **Next looks approved:** after the fix, Phase 2 pass 5 (complete).
- **Trend:** Code (Phase 2) pass 1: 1 major; pass 2: 1 major; pass 3: 1 major; pass 4: 1 major.

## 2026-11-27 · Code · Code review — Phase 2, pass 5, delegated agent (local) (converging)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `863eb594` with its
  frontend packages installed); about 7 minutes.
- **Reviewed:** Phase 2 complete, `f2287d29..863eb594` (21 files).
- **Verified:** 2 minor, no critical or major (the review's bar); the reviewer graded both should-fix.
- **Approved dispositions (the Owner, 7:39 pm CT):**
  - F1 minor: D6 says the flags may be off while a read of the followed text is pending (`74cdd907`); no code
    change; a test pins both fields searching with no films through the pending read, then its answer.
  - F2 minor, FIX: the 30-minute test keeps the field on the failed text a minute past the failure, so it tells last
    use from failure time (`d9f8f5e9`).
- **Next looks approved:** a fix check of the two repairs.
- **Trend:** Code (Phase 2) pass 1: 1 major; pass 2: 1 major; pass 3: 1 major; pass 4: 1 major; pass 5: 0.

## 2026-11-27 · Code · Fix check — Phase 2, round 1 since pass 5, delegated agent (local) (converged)

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `d9f8f5e9` with its
  frontend packages installed); about 3 minutes.
- **Checked:** `863eb594..d9f8f5e9` (D6's flags sentence and two hook tests), with Phase 2 whole as context.
- **Result:** F1 and F2 closed; each new or changed test failed against a narrow break (stale films during the
  pending read, searching suppressed, expiry from the failure, retention of 31 minutes) and passed on the code
  (109 tests in eight suites). No new finding.
- **Phase 2 review closed:** pass 5 found no critical or major finding and its repairs converged.
- **Trend:** Code (Phase 2) pass 1: 1 major; pass 2: 1 major; pass 3: 1 major; pass 4: 1 major; pass 5: 0 → 0.

## 2026-11-27 · Code · Code review — Phase 3, pass 1, delegated agent (local) (baseline)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `737948e5` with its
  frontend packages installed); about 10 minutes. Told not to run browser specs (the routed browser runner is shared
  with another session's timing runs); the spec was judged from its source.
- **Reviewed:** Phase 3 complete, `40edc723..737948e5` (nine commits, 31 files).
- **Verified:** 1 major, 9 minor, 1 nit; the reviewer graded 1 blocking, 9 should-fix and 1 nit. Each code and test
  finding was confirmed on the target by the reviewer's probes.
- **Reading:** baseline. Three causes: code rules bound to the one event the task named, not every event that changes
  the condition (F1 to F3; F2's from the task text's "while open"); tests driving one event path or timing (F4 to
  F7, with F8 a locator by name alone); ADR-053's sentences not traced to D6 and D9 before committing (F9, F10).
- **Approved dispositions (the Owner, 11-28 10:47 am CT):**
  - F1 major, FIX: a keydown with key code 229 counts as composition in both key handlers (Safari's confirming Enter
    has `isComposing` false), tested in each.
  - F2 minor, FIX: focus moving elsewhere ends the wanting for as long as the field wants the list, not only while
    open.
  - F3 minor, FIX: the arrow-highlighted row stays in view when the list's height changes.
  - F4 minor, FIX: row checks wait for the expected answer's rows, not the listbox.
  - F5 minor, FIX: the resting-pointer cases also send the mouse's boundary events.
  - F6 minor, FIX: a test reopens the same films and hears the count again.
  - F7 minor, FIX: the browser Tab test watches until the field handles the arrow, and checks the first film is
    highlighted.
  - F8 minor, FIX: the spec finds the first film's row by position and checks its name and destination.
  - F9 minor, FIX (author): ADR-053 says touch chooses a row and only keys and a moving mouse highlight, and records
    why the bar has a list of its own.
  - F10 minor, FIX (author): ADR-053 says a failure hides a text's films while the browser keeps that read.
  - F11 nit, REJECT: the spec's relative import of the test helper is the browser specs' convention
    (`legal-pages.spec.ts` on `main`), and their config has only the `@/` alias.
- **Next looks approved:** after the fixes, focused tests and the spec, a commit, then Phase 3 pass 2 (complete).
- **Trend:** Code (Phase 3) pass 1: 1 major.

## 2026-11-28 · Code · Code review — Phase 3, pass 2, delegated agent (local) (converging)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `8814f8d7` with its
  frontend packages installed); about 13 minutes. Told not to run browser specs; the spec was judged from its source.
- **Reviewed:** Phase 3 complete, `40edc723..8814f8d7` (12 commits, 31 files).
- **Verified:** no critical or major (the review's bar); 6 minor, 3 nits; the reviewer graded 8 should-fix and 1 nit.
  Probes confirmed F1, F2 and F6 to F8 on the target.
- **Reading:** converging. Tests checking one signal of a state with several (F5 to F8); the list's open state
  standing for "shown" (F1); ADR-053's third finding (F9), passed by a PRD trace because Goal 4 says the same.
- **Approved dispositions (the Owner, 11:55 am CT):**
  - F1 minor, FIX: the list announces only while it is displayed; a hidden list stays silent and a visible one with
    focus on the page still announces.
  - F2 minor, REJECT: Escape with focus on the page; D9 takes keys in the field, and Tab or a press outside dismisses
    the list (since `80816e04`). A page-level Escape would have to respect composition, the phone's two-step and
    dialogs.
  - F3 minor, CAPTURE: forced colors erase the highlight in the bar's list and the menu, select and combobox recipes
    it copies (D10); one inbox errand for all four.
  - F4 nit, REJECT: the second search's films; the form and the last row navigate the same way and Phase 3 changed
    nothing on the results page.
  - F5 minor, FIX: the resize test checks the same row stays selected and the active descendant.
  - F6 minor, FIX: every highlight assertion checks the active descendant too, mouse highlights included.
  - F7 minor, FIX: the color test runs where each asserted token differs from every other.
  - F8 nit, FIX: the row test checks the poster's and placeholder's displayed size.
  - F9 nit, FIX (author): ADR-053's bound holds while Redis answers; Negative gains the outage and hang costs.
- **Next looks approved:** after the fixes, the four specs and a commit, a fix check of the repairs.
- **Trend:** Code (Phase 3) pass 1: 1 major; pass 2: 0.

## 2026-11-28 · Code · Fix check — Phase 3, round 1 since pass 2, delegated agent (local) (converged)

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `d3da8a61` with its
  frontend packages installed); about 6 minutes. Told not to run browser specs.
- **Checked:** `8814f8d7..d3da8a61` (pass 2's repairs, the picker's test split and the shared style resolver), with
  Phase 3 whole as context.
- **Result:** F5, F7 and F9 closed; the split keeps every test body and the helper's other users pass. Verified: 1
  minor, 3 nits; the reviewer graded F1 and F6 should-fix. Probes confirmed F1 and F8 on the target.
- **Reading:** F6 incomplete because my brief scoped it to the unit tests' shared helper, though the disposition said
  every highlight assertion: the instance-for-rule gap again, in the brief.
- **Approved dispositions (the Owner, 3:46 pm CT):**
  - F6 minor, FIX (author): the spec's three highlight checks and the colour test also check the field's active
    descendant, or its absence (`9752af7b`). Each failed against the descendant never set, or naming the last row
    with nothing highlighted.
  - F1 nit, REJECT: a count queued in the announcer's 100 ms gap still publishes if the bar hides inside it; closing
    it would change the shared `LiveAnnouncer` for that race.
  - F8 nit, REJECT: a CSS clamp passes the row test, and jsdom can't lay out; the 3.1.b record now says "width and
    height tokens".
  - Record nit, FIX (author): 3.6.a's record gives 379 lines and the resize and descendant checks.
- **Next looks:** none. The fixes are minor and below `full` scope (tests and records), so the look converges; a
  second fix check was offered and declined.
- **Phase 3 review closed.**
- **Trend:** Code (Phase 3) pass 1: 1 major; pass 2: 0 → 1 minor, 3 nits → closed.

## 2026-11-29 · Verification · Criteria verification — pass 1, delegated agent (local) (baseline)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `9255ca8f` with its
  frontend packages installed); 669 s. Routed checks pinned to m4-mini; told not to run browser specs, so criteria 1
  and 14 were judged from the spec's source.
- **Rubric:** Success Criteria 1 to 14 of `tasks-search-suggestions.md`, read through D1 to D13. The reviewer got the
  PRD, the committed task list (no criterion marks) and `18d13250...9255ca8f`, never the author's walk. The Owner's
  settled points were listed as not criterion gaps. Cap 2 (`Heavy`).
- **Verified:** 6 minor; the reviewer graded all six critical. None refuted. The reviewer's two probes confirmed on
  the target in my own runs: the escape break passes the bar's 78 tests (`00d16340`), and so does the last row's
  handler removed (`9f5c2914`).
- **Approved dispositions (the Owner, 9:12 am CT):**
  - F3 minor, FIX (author): criterion 4. Only a 500 and a malformed page were followed by the cache check and a second
    request; every failure the status and transport tests use now is.
  - F4 minor, FIX (author): criterion 10. No test pressed Escape on an open list with films still to come; added with
    the last row chosen by click, tap and highlighted Enter in the same case (found here).
  - F5 minor, FIX (author): criterion 11. The mouse highlight was tested on film rows only; the last row joins the
    mouse, resting-pointer and touch and pen tests (touch found here).
  - F6 minor, FIX (author): criterion 13. ADR-053 said the last row "searches as Enter does" and never that Enter
    opens the highlighted row.
  - F1 minor, REJECT: a cached list of nine films; the service's only writer caps the list at eight, and the key is
    this service's own.
  - F2 minor, REJECT: the results page's request after "Back to Results"; that page's request is unchanged code,
    tested by `routeConfigResolver.search.test.ts`, and the Owner settled that the form and the last row navigate the
    same way.
- **Shared cause:** a rule tested on some of its cases (every failure, every way the list closes with films to come,
  every row); my criteria walk mapped clauses to the tests that existed and didn't try each case. The ADR's summary of
  D9 dropped one of Enter's two outcomes.
- **Next looks approved:** after the fixes, the checks and a commit, a fix check (round 1 since pass 1).
- **Trend:** Criteria pass 1: 0.

## 2026-11-29 · Verification · Fix check — criteria verification, round 1 since pass 1, delegated agent (local) (findings)

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `fd2b29fc` with its
  frontend packages installed); 378 s. Routed checks pinned to m4-mini; told not to run browser specs.
- **Checked:** `9255ca8f..fd2b29fc` (pass 1's repairs), with `18d13250...fd2b29fc` as context, against criteria 1 to
  14.
- **Result:** F4, F5 and F6 closed; F3 open, through F1 below. Verified: 3 minor, at the reviewer's grade. The
  reviewer's break clearing the highlight on a backward touch or pen move passed the bar's 139 tests (`d5dbe3ef`);
  with the old assertion restored, both cases failed (`bdef1cbe`).
- **Reading:** two of the three (F2, F3) are assertions my repair dropped when it folded and rewrote the old tests.
  F1 is the absence check itself: `get` returns `None` for a stored `None` and for a missing key alike.
- **Approved dispositions (the Owner, 12:44 pm CT):**
  - F1 minor, FIX (author): criterion 4, "neither … stores anything". The helper checks that no key exists
    (`has_key`), not that `get` returns `None`.
  - F2 minor, FIX (author): `none`, since no criterion asks for one TMDB call on a failed request, but the old test
    checked it. The status and refused-page tests check exactly one TMDB call after the failure; the transport test
    already checks one transport call.
  - F3 minor, FIX (author): criterion 11, D9's "touch never highlights". Touch and pen moving back over the rows
    leave the last row highlighted.
- **Next looks approved:** after the fixes, the checks and a commit, a second fix check (round 2 since pass 1). I
  recommended closing without one; the Owner chose round 2.
- **Trend:** Criteria pass 1: 0 → round 1: 3 minor.

## 2026-11-29 · Verification · Fix check — criteria verification, round 2 since pass 1, delegated agent (local) (converged)

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `30fc4faa` with its
  frontend packages installed); 400 s. Routed checks pinned to m4-mini; told not to run browser specs.
- **Checked:** `fd2b29fc..30fc4faa` (round 1's repairs and 4.3's rewritten record), with `18d13250...30fc4faa` as
  context, against criteria 1 to 14; the touch and pen loop's move over the highlighted row named as in scope.
- **Result:** round 1's F1 and F2 closed, F3 closed for the moves it made; pass 1's F3 closed, F4 to F6 still closed.
  The reviewer's four breaks of the new loop each failed at its assertions. Verified: 1 minor, at the reviewer's grade.
  Its break (a highlighted film cleared by a backward touch or pen move) passed the bar's 139 tests in its run
  (`e1d1d083`) and mine (`74987635`).
- **Reading:** the third look in a row where my repair of this test took the reviewer's instance (here, the last row
  highlighted) for the rule (any row highlighted, or none, and touch over every row).
- **Approved disposition (the Owner, 1:30 pm CT):**
  - F1 minor, FIX (author): criterion 11, D9's "touch never highlights". The old film-to-film backward move was gone.
    The test now moves touch or pen over every row with nothing highlighted, then with each row highlighted by the
    mouse in turn, each move checked by the selected state and the active descendant.
- **Fixed:** round 1's three in `30fc4faa`, this one in `0c69899b`; each new assertion failed against its break first
  (the runs in the session notes' Trial Log).
- **Next looks:** none. The fix is minor and below `full` scope (one test), so the look converges; a third fix check
  was offered and declined.
- **Criteria verification closed.**
- **Trend:** Criteria pass 1: 0 → round 1: 3 minor → round 2: 1 minor → closed.

## 2026-11-29 · Code review · Code review — pass 1, delegated agent (local) (findings)

- **Runner:** independent (headless Codex, `gpt-6.2-astra`, xhigh, in a disposable clone at `7edbac80` with its
  frontend packages installed); 755 s. Routed checks pinned to m4-mini; told not to run browser specs.
- **Reviewed:** the whole branch, `18d13250...7edbac80` (53 commits, 75 files; all read in full).
- **Rubric:** the repository's `AGENTS.md` § Review guidelines (six dimensions), through the adversarial-review
  prompt and schema; PRD § 3 as the scope boundary; the Owner's settled points listed; the author's records in the
  target named as claims to check.
- **Verified:** 4 minor; the reviewer graded F1 and F2 major. Regraded: the code meets the PRD in both (the reviewer's
  own probe opens the clicked film; the route passes only the text), so each is a test that passes without the
  behavior.
- **Approved dispositions (the Owner, 3:37 pm CT):**
  - F1 minor, FIX (author): D9, "a click or tap opens its row". A click with the pointer held still and a tap on a
    row while the keyboard highlights another open the pressed row: a film while another film is highlighted, and the
    last row while a film is highlighted, each checked by where it goes. The reviewer's break (a press opens the
    highlighted row) passed the 49 choosing, dismissal and phone-bar tests (`1f6dc96f`).
  - F2 minor, FIX (author): Goal 1, "signed in or out". A signed-in visitor, by bearer token and by session, gets an
    eligible title's films; a signed-out visitor then gets the same films for its normalized equivalent with no
    second TMDB request.
  - F3 minor, FIX (author): D1, a short text "answers an empty list without reading the cache". The short request
    logs no Redis error but the limit counter's, so a blacklist read before the length check fails it.
  - F4 minor, FIX (author): ADR-053 bounds a visitor's TMDB demand while Redis answers and keeps the visitor's count,
    since `allkeys-lru` can evict a live count.
- **Shared cause:** a rule tried only on the cases its test's setup made easy (the click hovers first, the signed-in
  tests send one character, one log family watched): the "rule tested on some of its cases" of every earlier phase.
  All minor, so no three-look stop.
- **Next looks approved:** after the fixes, focused checks and a commit, a fix check (round 1 since pass 1), as
  recommended. No successor pass: none critical or major.
- **Trend:** Code pass 1: 0.

## 2026-11-30 · Code review · Fix check — code review, round 1 since pass 1, delegated agent (local) (converged)

- **Runner:** independent (headless Codex, `gpt-6.2-sol`, xhigh, in a disposable clone at `502aa749` with its
  frontend packages installed); 365 s. Routed checks pinned to m4-mini; told not to run browser specs.
- **Checked:** `7edbac80..502aa749` (pass 1's repairs), with `18d13250...502aa749` as context, against the four
  fix-check axes; each repair's rule spelled out for propagation (every press on every row under another highlight,
  every credential, every cache a short text reaches, every statement of the limit's bound).
- **Result:** F3 closed; F1, F2 and F4 reported open. 4 findings (FC1 graded major, FC2 to FC4 minor). Verified: 3
  minor, 1 not supported.
  - FC1 (taps pass a break that opens the highlighted row): not supported. A touch leaves the list on release, and
    the list clears the highlight before the click arrives (the reviewer's own trace, `44dc09cd`), so that break can't
    change what a tap opens. Against a break that keeps the highlight through a tap, the tap cases fail (`27397e1a`).
  - FC2 (no film pressed while the last row is highlighted): real. The reviewer's break, a film's row searching
    whenever the last row is highlighted, passed the 174 navbar and App tests (`6d2b34c4`).
  - FC3 (the signed-in film requests don't show the account recognised): the account is resolved by the optional
    sign-in and the limit before the handler, which takes only the text; the limit tests show each credential and the
    invalid-token fallback counted against the account.
  - FC4 (ADR-053's Decision and the task's Goal line state the limit without eviction): the Decision states the limit
    as configured and, in its own text, that an evicted count starts again; the Negative consequences state eviction
    apart from the window's boundary; Goal lines stay as written.
- **Reading:** FC2 is pass 1's F1 action naming two of the three pressed-versus-highlighted pairs: the instance for
  the rule again, in my approved action this time.
- **Approved dispositions (the Owner, 11-30 7:40 am CT, "yes; close as recommended after"):**
  - FC2 minor, FIX (author): D9, "a click or tap chooses its row". A click with the pointer held still and a tap on a
    film while the keyboard highlights the last row open the film.
  - FC3 minor, REJECT: covered by the limit tests and F2's test.
  - FC4 minor, REJECT: the Decision and Consequences already state it; the Goal line stays.
  - FC1 not supported, REJECT.
- **Fixed:** `b5ac05f1`. The two new cases passed on the code (the bar's 145, `5ae5c5f4`) and failed at the page they
  open against the reviewer's break with the list's leave limited to a mouse, the other 143 passing (`9af65989`). Lint
  (`8fa4ced6`), type-check (`6c0c9449`) and format passed.
- **Next looks:** none, as recommended. The fix is minor and completes the pairs; the review closes.
- **Code review closed.**
- **Trend:** Code pass 1: 0 → round 1: 1 minor (3 rejected) → closed. No critical or major finding at any look.
