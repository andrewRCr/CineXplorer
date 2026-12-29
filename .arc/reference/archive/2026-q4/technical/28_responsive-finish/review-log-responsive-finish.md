# Review Log: responsive-finish

## 2026-12-22 — Design review — pass 1

- **Stage:** design draft (`draft-responsive-finish.md`), Class Heavy, pass cap 2.
- **Runner:** headless Codex (independent), on a disposable clone at `cc2b855e` (`main`) with the uncommitted draft
  copied in; no personal files supplied or loaded.
- **Rubric:** assess-draft-readiness (divergence and ADR dispositions), assess-design-proportionality, design-audit
  (draft point) and source-grounding (artifact scope).
- **Kept files:** `draft-pass1.md` (`8dd7ea647156bb2f`, reviewed version), `prompt-draft-pass1.md`
  (`76581e14af42d35d`, prompt), `report-draft-pass1.md` (`27cc8a95c52a117f`, report).
- **Findings, by verified grade:** 2 critical, 16 major, 2 minor; none unsupported. One grade changed on
  verification: the 1024px rule from major to minor, since the draft's Unknowns already said that breakpoints follow the
  text size.
- **Dispositions** (every finding's origin is the original draft):
  - FIX (new design): F1 Arrange keeps the ordinary notice, and an open dialog lets the keyboard into the notices, in
    place of Arrange's own Undo line; F3 (the line's width), F4 (an Undo that brings no row back), F5 (two removals, one
    line) and F6 (a second press that isn't a reversal) settled by F1; F17 "Search again" is a button that puts focus in
    the top bar's search with the failed words in it.
  - FIX (local correction): F2 no least width on a notice; F7 a failed Undo's three cases as they are today; F8 two
    lines for one change and three for anything longer, the button dropping sooner; F9 ADR coverage for ADR-054,
    ADR-055, ADR-061, the tap areas and the remaining layout fixes; F10 48px between neighbors' centers at every text
    size, 40px for Arrange's pair; F11 "Rating" and Clear above the log dialog's stars; F12 History's rows named and
    both fixed; F13 a person card's least width grows with the text; F14 a highlighted menu item drops its circle and
    takes the highlight's own text color; F15 a 1px gold edge on a selected filter; F16 the tablet pop-up and every
    filter in the shared style follow; F18 the two unmeasured surfaces measured; F19 the `lg` breakpoint in place of
    1024px; F20 named actors.
- **Shared cause:** giving Arrange a second place for feedback (F1, F3, F4, F5, F6 and part of F7).
- **Author fold-grounding corrections:** ADR-055 stands rather than being superseded in part, since none of its rules
  change (F9); a title in History can't wrap when it is one long word, so the day takes a line of its own (F12); a
  removal's focus returns to the control it came from once its notice leaves (F1); the button drops when less than 12rem
  would be left beside it (F8); the log dialog's failures and the tablet's pop-up named among the dialogs that stay
  open (F6); the words for a failed entry and a failed move added (F7).
- **Response-performance check:** all 20 landed in the draft; Markdown lint clean. The fix check was approved with the
  set; pass 2 is a separate decision, not yet asked for.
- **Stop reason:** not converged (approved fixes to findings above minor).

## 2026-12-22 — Design review — fix check, round 1 since pass 1

- **Stage:** design draft, Class Heavy; the 20 fixes of pass 1.
- **Runner:** headless Codex (independent), on a disposable clone at `cc2b855e` (`main`) with both versions copied in;
  phone-bottom-bar at `346458a0`, person-pages at `e4438cbd`; no personal files loaded.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Kept files:** `draft-pass1-round1.md` (`98009ed91b5a4e5e`, checked version), `prompt-draft-pass1-round1.md`
  (`011972dc8af51138`), `report-draft-pass1-round1.md` (`cb1f4c0f7cee7848`).
- **Findings, by verified grade:** 4 major, 7 minor (one, F11, found by the author while verifying); none unsupported.
  Grades changed on verification: F1 from critical to major (the newest notice always shows); F5, F6 and F7 from major
  to minor (the wording carries over; one word of over 20 letters at the largest text; nothing is lost).
- **Origins:** F1, F2 and F9 come from pass 1's F1 fix; F1 also from the 8 seconds D9 already gave; F3 from F18's; F4
  from F10's; F5 and F11 from F8's; F6 from F12's; F7 from F13's; F8 from F11's; F10 from F9's.
- **Dispositions:**
  - FIX (new design): F1 notices together take at most half the window's height, the oldest leaving first and the newest
    always showing.
  - FIX (local correction): F2 focus goes to the next film once the row has gone, then to the notice's button, with a
    return target when that film or the dialog has gone; F3 the log dialog's missing readings taken and the pop-ups
    covered named; F4 `BackToCollectionLink` and `MovieCard`'s own 3rem change with `touchTarget`, the phone's bars keep
    ADR-068's sizes; F5 the full-list words for both lists; F6 a word too long for the line breaks; F8 the 248px is a
    phone's; F9 a recent favorite's removal "can be" a reversal; F10 ADR-061 named for Explore's and Search's width; F11
    "Undo" beside the text from 9rem, the longer labels always under it.
  - REJECT: F7 "Cinematog-" breaking elsewhere at about 375px wide with a visitor's own letter spacing. Unusual, and the
    whole word still shows; the fix would cost everyone a person per row.
- **Shared cause:** the author's trial of the dialog's focus used a list that dropped its row at once (F2).
- **Author fold-grounding corrections:** notices that wait to be closed leave last, so the height limit doesn't take a
  failed Undo's notice first (F1); the Unknowns say what a second trial of D10 showed, with a list that drops its row
  late, and name the one case left for the build (F2).
- **Response-performance check:** 10 fixes landed; Markdown lint clean. Round 2 was approved with the set. The Owner
  also agreed with the recommendation of pass 2 once a check is clean.

## 2026-12-22 — Design review — fix check, round 2 since pass 1

- **Stage:** design draft, Class Heavy; round 1's ten fixes.
- **Runner:** headless Codex (independent), on the same disposable clone at `cc2b855e`, phone-bottom-bar at `914887a3`,
  person-pages at `e4438cbd`; no personal files loaded.
- **Rubric:** as round 1.
- **Kept files:** `draft-pass1-round2.md` (`e23ecd9792aca8d5`, checked version), `prompt-draft-pass1-round2.md`
  (`bd456317962d1a7b`), `report-draft-pass1-round2.md` (`6a4d0bd22a0c3f4d`).
- **Findings, by verified grade:** 1 major, 4 minor; none unsupported. Grades changed on verification: F2 from critical
  to minor (a window about 300px tall with 24px text); F3, F4 and F5 from major to minor (a stalled read; a window
  resized while a notice has focus; 36px at 12px text).
- **Origins:** F1 from the author's correction in round 1; F2 from round 1's F1; F3 and F4 from round 1's F2; F5 from
  round 1's F4.
- **Dispositions:**
  - FIX (new design): F4 while a notice has focus, the dialog treats focus as still on the control it came from, in
    place of the separate return rules.
  - FIX (local correction): F1 only notices on a timer leave to make room; F2 the newest notice always shows whole,
    lower down where the window is too short; F3 focus goes on to the notice's button only while the notice shows; F5
    back to top keeps the size the bottom bar's design gives it.
- **Shared cause:** the draft never said whose rules hold while a notice has focus, so each look found another case
  (pass 1's F1 and F6, round 1's F2, round 2's F3 and F4). F4's rule states it.
- **Author fold-grounding corrections:** ADR-068 joins the records superseded in part, for a notice's place in a window
  too short for it (F2); the Unknowns say that the trials of D10 held for a slow list and a closing dialog (F3, F4).
- **Response-performance check:** 5 fixes landed; Markdown lint clean. Round 3 was approved with the set.

## 2026-12-22 — Design review — fix check, round 3 since pass 1

- **Stage:** design draft, Class Heavy; round 2's five fixes.
- **Runner:** headless Codex (independent), on the same disposable clone at `cc2b855e`, phone-bottom-bar at `4994c71a`,
  person-pages at `beba9af5`; no personal files loaded.
- **Rubric:** as round 1.
- **Kept files:** `draft-pass1-round3.md` (`6173da03c5ad6f11`, checked version), `prompt-draft-pass1-round3.md`
  (`39fa4f63a003164b`), `report-draft-pass1-round3.md` (`7f4aa0727a53fa93`).
- **Findings, by verified grade:** 4 minor; none unsupported. Grades changed on verification: F1 and F2 from critical to
  minor (two failed Undos at the largest text; windows of 205px and 160px tall), F3 and F4 from major to minor
  (wording).
- **Origins:** all four from round 2's fixes.
- **Dispositions**, all FIX (local correction): F1 the half-height limit gives way to
  notices that wait to be closed; F2 the success condition names five windows, 320×640, 390×844, 844×390, 1280×800 and
  1920×1080; F3 the trial of D10 described as it was, and another notice's leaving doesn't move focus; F4 the bars and
  back to top keep their 3rem, which is 48px at 16px text.
- **Response-performance check:** 4 fixes landed; Markdown lint clean. No fourth round: the Owner agreed with declining
  it, since the fixes are wording and pass 2 reads the whole draft.
- **Stop reason of the rounds:** converged (minor findings only). Pass 2 follows.

## 2026-12-22 — Design review — pass 2 (limit reached)

- **Stage:** design draft, Class Heavy; the complete draft.
- **Runner:** headless Codex (independent), on the same disposable clone at `20d26cf6`, phone-bottom-bar at `4994c71a`,
  person-pages at `beba9af5`; no personal files loaded.
- **Rubric:** as pass 1.
- **Kept files:** `draft-pass2.md` (`57dda3e4171b3fba`, reviewed version), `prompt-draft-pass2.md`
  (`ecb00c76d960b08a`), `report-draft-pass2.md` (`7e8bf57ddbbcfd29`).
- **Findings, by verified grade:** 2 major, 14 minor; none unsupported. As reported: 1 critical, 11 major, 4 minor.
  Grades changed on verification: F1 from critical to major (the agreed place still helps, and only its wording promised
  too much); F3 to F8, F10, F11, F15 and F16 from major to minor (wording, or an unusual or contrived trigger).
- **Origins:** both majors were in the draft from the start. F6, F7 and F15 follow from pass 1's and the rounds' rules
  for notices, F3 and F4 from the polish list, and F16 from D11.
- **Dispositions**, 14 FIX (local correction):
  - F1 a card's touch menu lines up with its own poster's left or right edge, and may still cover a strip of the next
    film; one row kept over two. F2 the log dialog's "Change" drops under the title, and the buttons of "Discard your
    review?" wrap. F3 back to top clears the last column's menu buttons whatever the margin. F4 ADR-072 supersedes
    ADR-056 in part for a phone's sort line. F5 a title in a list has the 24px minimum, not the 48px area. F6 a notice
    can arrive while the log dialog is open. F7 the newest notice shows even past half the height. F8 "Clear rating"
    stops at the pop-up's edge. F9 the footer takes normal weight in place of a darker shade. F10 a rule in place of the
    list of three-line notices. F11 where the excluded work goes. F12 today's time for a log's notice. F13 Arrange's
    distances between centers. F14 components named.
  - REJECT (won't fix): F15 three failed Undos left open at 24px text on a sideways phone put the oldest "Try again" out
    of view; closing the newer ones brings it back. F16 at 24px text in a wide window the last 2px of "Watched" press
    Like; a second press undoes it.
- **Author corrections made with these:** the success condition's line count is stated by further effects (F10); ADR-071
  names ADR-060's "Clear rating" (F8); the dialogs measured since are named (F2).
- **Also approved then:** the edits that keep D2 and D11 in step with #363 (ADR-074), which builds the touch menu's
  circles.
- **Response-performance check:** 14 fixes landed; Markdown lint clean. F1 and F2 were tried on the site's own
  components at 12, 16, 20 and 24px text, at 320px and 390px (F1 at 820px too), in Chromium: both hold.
- **Stop reason:** cap-exhausted, with every fix a local correction, so the design holds; the Owner ended the design
  review here, without a further check. The requirements get their own review.
- **After the review:** two inbox entries that name this work joined the draft: room around a phone's dialogs (D13, new
  design) and the footer's side padding (item 17). Neither was reviewed independently here; the requirements' review
  covers them. The approved draft is `draft-final.md`.

## 2026-12-22 — PRD review — pass 1

- **Stage:** PRD, detailed form, Class Heavy; the complete PRD, with the approved draft as its upstream. D13 and the
  footer's side padding had their first independent look here.
- **Runner:** headless Codex (independent), on a disposable clone at `b79ae2f1`, with phone-bottom-bar at `4af57e15`,
  person-pages at `1027018e`, card-menu-dismiss at `73b0c2d8` and home-edge-arrows at `6af4f06e`; no personal files
  loaded.
- **Rubric:** assess-design-proportionality, design-audit at its spec point, spec-review at the detailed form.
- **Kept files:** `prd-pass1.md` (`534b468dd867ba99`, reviewed version), `prompt-prd-pass1.md`
  (`ccb8bdb628638d05`), `report-prd-pass1.md` (`e818a1cad3a902b5`), `account-prd-pass1.md` (the
  verification of each finding).
- **Findings, by verified grade:** 8 major, 10 minor; none unsupported. As reported: 1 critical, 14 major, 3 minor.
  Grades changed on verification: F1 from critical to major (it takes a touch-only window over 1440px wide); F9 to F16
  from major to minor (wording, a document's list, or an unusual trigger); F8 from minor to major (the requirement would
  have made most film pages uneven).
- **Origins:** all in the PRD's own text. F1, F8 and F15 come from what the PRD changed or added to the draft; F2, F3,
  F6, F11 and F17 were already in the draft; F5 is a case the draft didn't cover.
- **Dispositions**, all FIX: F1 back to top measured from the content's edge; F2 "liked"
  for a first favorite; F3 every deliberate cut named; F4 small controls covered by a rule with exceptions; F5 (new
  design) the film panel's stars pressed over 40px by 48px on a wide touch window; F6 "Search again" opens a tablet's
  search too; F7 the build order; F8 (changes an agreed detail) the space under Cast stays as it is; F9 how a notice's
  time is counted; F10 the locked Watched sentence is new; F11 a row's arrows keep 48px at small text; F12 what the
  dialog trial showed, after running it again on all six dialogs; F13 the timing's conditions; F14 a menu that fits from
  neither edge; F15 ADR-042 back among the records replaced; F16 the roadmap and the testing strategy; F17 a reversal is
  per film; F18 components named.
- **Response-performance check:** 18 fixes landed; Markdown lint clean. Tried for them: the six dialogs at four text
  sizes in four windows, the space between Cast and Crew on 14 films, and the first favorite's notice at 360px.
- **Author correction made with these:** Home's row arrows (#362) merged, so the PRD counts them as done and
  drops the rule for a pair left side by side.
- **Stop reason:** none; pass 2 followed.

## 2026-12-22 — PRD review — pass 2 (limit reached)

- **Stage:** PRD, detailed form, Class Heavy; the complete PRD.
- **Changes the Owner approved since pass 1**, after a one-off design read they asked for, which was advice
  and not part of this review: focus stays on the next film after a removal by keyboard, with Undo one Tab away and
  naming its film; two more breaks at large text; text in pixels that follows the setting; fields named for password
  managers (R41); gold marks on the film pop-up's button and full-strength stars for signed-out visitors; the log
  dialog's review box, star row and steady top edge; failed pages (R42); one set of words (R43). The requirements that
  were R41 to R44 became R44 to R47.
- **Runner:** headless Codex (independent), on a disposable clone of `b79ae2f1` with `main` at `3aa77742`,
  phone-bottom-bar at `8a0b89c2`, person-pages at `0619849a` and card-menu-dismiss at `4a601686`; no personal files
  loaded.
- **Rubric:** as pass 1.
- **Kept files:** `prd-pass2.md` (`8e158ddae090a368`, reviewed version), `prompt-prd-pass2.md` (`bb68c6307805c83f`),
  `report-prd-pass2.md` (`323c741c6eafbc16`), `account-prd-pass2.md` (the verification of each finding).
- **Findings, by verified grade:** 7 major, 8 minor; none unsupported. As reported: 11 major, 4 minor. Grades changed on
  verification: F8 to F11 from major to minor (a test's widths, a list's examples, a contrived trigger, a claim about a
  trial).
- **Shared cause:** F4 and F9, as pass 1's F3 and F4: lists stated as complete. The rule now binds and the list gives
  examples.
- **Origins:** F4, F7, F8, F9 and F11 from pass 1's fixes; F1 and F3 from the additions above; F2, F6, F12, F13, F14 and
  F15 from the PRD's first text; F5 and F10 were already in the draft.
- **Dispositions**, all FIX (local correction): F1 a second press counts once the row has gone; F2 a card's hover bar is
  exempt from 48px; F3 the poster line's exception named by content; F4 links in lists counted at 24px; F5 an Undo's
  notice names lists alone; F6 only the grid waits for the ranked list; F7 the build order; F8 the widths the press
  checks use; F9 no cut is added as text grows; F10 the two places for notices are apart; F11 what the dialog trial
  covered; F12 three lines for advice; F13 the words for a full list at 10 films; F14 reasons; F15 names.
- **Also approved then:** R39 without the Icons8 line, R16 and R39 after the wordmark and logo
  work, and ADR-068's status line shared with ADR-076.
- **Author correction made with these:** two links are under 24px at every text size, not up to 16px (R19).
- **Response-performance check:** the fixes landed; Markdown lint clean; the settled version is `prd-pass2-round1.md`
  (`e88f8540eac296af`). The fix check runs on it.
- **Stop reason:** cap-exhausted; the fix check follows.

## 2026-12-22 — PRD review — fix check, round 1 since pass 2

- **Scope:** the text changed between `prd-pass2.md` and `prd-pass2-round1.md`.
- **Runner:** headless Codex (independent), on a disposable clone of `b79ae2f1` with `main` at `8d78b22c`,
  phone-bottom-bar at `9b3b6ad8`, person-pages at `0619849a`, wordmark-logo at `0e108fd8` and sign-out-tabs at
  `ad5db786`; no session files loaded.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Kept files:** `prd-pass2-round1.md` (`e88f8540eac296af`), `prompt-prd-pass2-round1.md`
  (`d4c7a0d01cf20354`), `report-prd-pass2-round1.md` (`3bdbe8ca34e89f0d`),
  `account-prd-pass2-round1.md` (the verification of each finding).
- **Findings, by verified grade:** 1 major, 8 minor; none unsupported. As reported: 7 major, 2 minor.
- **Dispositions**, FIX (local correction) but for F9: F1 a full list's notice stays
  after an Undo that changes no list; F2 Undo by keyboard is tested while its notice shows; F3 "Clear rating" is checked
  at 320px; F4 the site name's link is held to 24px after the wordmark work; F5 a dated correction to ADR-056, and a
  check with the grid's read held; F6 every dialog's top edge is checked; F7 #367's second file; F8 `renderToast` named.
  F9 REJECT, won't fix: a password reset's notice over a film's needs 24px text on a phone held sideways and both within
  seconds, the older one leaves by itself, and preventing it takes a new rule.
- **Also approved then:** #363 marked merged, so R14 (but for a person's page), R18's touch menu and R32 can start at
  once; and no further round.
- **Corrections made while carrying these out,** seen by no reviewer: the site name's link is under 24px at 12px text
  alone (R19); #366 and the bottom bar also change files the first group edits, in other lines (§ 6); criterion 8 allows
  what R23 does, a dialog moving up to keep clear of the window's foot.
- **Response-performance check:** the fixes landed; the whole PRD reread; Markdown lint clean; every requirement has a
  place in the order and a success criterion; settled version `dd03a86e2bbee74d`.
- **Stop reason:** the Owner ended the checks at the cap (cap-exhausted).

## 2026-12-22 — Task-list review — pass 1

- **Scope:** the whole task list as first written (`tasks-pass1.md`, `dc128560ed912bb9`), with the PRD as upstream.
- **Runner:** a reviewer subagent (Fable, xhigh; independent), on a disposable clone of `00bad5f9` with `main` at
  `2f8beeb4`, phone-bottom-bar at `d2211b00`, person-pages at `8eec8eb2` and wordmark-logo at `0e108fd8`; no session
  files loaded. A second reader (headless Codex) ran the same brief on its own clone at the same time; its findings
  are marked as the second reader's and it is the same pass.
- **Rubric:** task-audit at full depth with source-grounding at artifact scope; the task-generation workflow's
  whole-list checks; the task-list format; test-first, testing-standards and plan segmentation; design
  proportionality.
- **Kept files:** `tasks-pass1.md` (`dc128560ed912bb9`), `prompt-tasks-pass1.md` (`b0e2a49179cbf1ab`),
  `report-tasks-pass1.md` (`2fadd728102a7e27`), `report-tasks-pass1-second-reader.md` (`596797518e199016`),
  `account-tasks-pass1.md` and `account-tasks-pass1-second-reader.md` (the verification of each finding).
- **Findings, by verified grade:** the reviewer's 15: 4 major, 11 minor, none unsupported. The second reader's 30: 6
  inside the reviewer's; of its own 24, 5 major, 19 minor, one of them supported in part. As reported by the second
  reader: 22 major, 8 minor.
- **Shared causes:** tests that pin words a task changes, named in part or not at all (the reviewer's F1, F3, F10; the
  second reader's on search's words, the legal pages' landmark, the bar's notice spec and the people branch's specs);
  focus between a dialog and its notices specified by outcome, without the interfaces (the second reader's two majors
  and the Undo's link to its removal); layout asked of component tests.
- **Dispositions**, 40 in one list, all FIX. New
  design: F3 every notice with an Undo has its film's title, the picker's and the log dialog's included; F4 the
  reading's target, its list of pages and where its script is kept; F7 the two owners of focus read the control a
  notice's focus came from; F8 a save can be given its notice's id. Local corrections: F1 each merge task searches
  again for the words changed so far and runs the merged branch's specs; F2 a sweep for capitals; F5 the large card's
  existing case inverted; F6 every dialog state; F9 a person's page is handed its read; F10 the focus-trap package
  declared (with the PRD's amendment below); F11 one-off readings repeated on the final code; F12 Phase 5's closing
  case; F13 layout moved to browser cases; F14 text sizes for the panel's stars and "Clear rating"; F15 the right
  test files and one search step for every task that changes words; F16 WebKit and Firefox after 4.3; F17 sized
  cases kept out of specs that run in three browsers; F18 no full suite in a check task; F19 the merge of `main`
  as the first task; F20 a task cited by its ID. The second reader's: F21 the closing case's Undo moves to the
  next task; F22 two words with no real transition checked in the formatter's table; F23 the search for small
  controls before their cases (the rest of that finding not supported); F24 one `test` per text size; F25 the
  touch fields' rule named; F26 the theme page's direct use; F27 a scrolled row for the middle poster; F28 the bar's
  notice spec changed by the tasks that move what it measures; F29 no case waits for a focused notice's time; F30
  eviction only on overflow; F31 Explore's inner widths dropped; F32 search's pinned words; F33 the legal tests'
  landmark; F34 one rule for a phase whose merge hasn't landed; F35 the stars' and arrows' presses in the spec that
  reruns; F36 the readings of "Add to Next Up" made in the first task; F37 the seeded account for the hand check;
  F38 text over text and unopened pop-ups; F39 the pre-merge runs as the strategy then reads; F40 `overlap` with
  paths.
- **PRD amendment, with these** (approved together): "Add to Next Up" with lists of 10 films merges before this work's
  notices and owns a full list's words after a press; the Owner shortened that notice. R2,
  R25 (a row of 10 films), R47, § 6 and the Related Work list follow,
  and § 6 declares `@zag-js/focus-trap`. Author check: coherence over the changed passages and what refers to them;
  no criterion changes. Amended PRD `prd-amendment1.md` (`86c0405a9c698585`).
- **Not taken up:** measuring Arrange's first draw again, raised from the reviewer's "not checked"; it wasn't in the
  approved set.
- **Response-performance check:** the fixes landed; Markdown lint clean on both documents; every requirement is on a
  parent task, every task reference points at a task that exists, and the criteria still match the PRD's word for
  word. The list is 1,388 lines (1,243 reviewed). Settled version `tasks-pass2.md` (`fc891cc2b97d499c`).
- **Stop reason:** none; pass 2 followed.

## 2026-12-22 — Task-list review — pass 2 (limit reached)

- **Scope:** the whole task list as fixed after pass 1 (`tasks-pass2.md`, `fc891cc2b97d499c`) and the PRD's amendment
  (`prd-amendment1.md`, `86c0405a9c698585`), with pass 1's reports, accounts and approved fixes as history.
- **Runner:** headless Codex (independent, the reviewer that counts), on a disposable clone of `00bad5f9` with `main`
  at `63119dee`, phone-bottom-bar at `db9636df`, person-pages at `8eec8eb2` and wordmark-logo at `0e108fd8`, and the
  "Add to Next Up" work's draft decision record copied in; no session files loaded. A second reader (a Fable reviewer
  subagent) ran the same brief on its own clone; its findings are marked as the second reader's.
- **Rubric:** as pass 1 for the task list; for the amendment, proportionality, design-audit at its spec point, and
  spec-review's coherence and grounding slices over the changed passages and what refers to them.
- **Kept files:** `prompt-tasks-pass2.md` (`a2d524e41821971e`), `report-tasks-pass2.md` (`dd60dc11167b4dc8`),
  `report-tasks-pass2-second-reader.md` (`8733891966c52025`), `account-tasks-pass2.md` (both readers' findings checked
  at source).
- **Findings, by verified grade:** 18 in one list, none unsupported: 4 major, 14 minor. The reviewer's 12, as reported
  10 major and 2 minor; the second reader's 9, three of them the reviewer's own, as reported 1 major and 8 minor.
- **Origins:** from the amendment, F2, F11, F13, F16, F18, and F1 where it met pass 1's fix for two conflicting rules;
  from pass 1's fixes, F6, F9, F15, and F7 in part; from the list's first text, F3, F4, F5, F8, F10, F12, F14, F17.
- **Shared causes:** the amendment's reach not followed through (the build order, a second press into a full list,
  the count of merges, the records): F1, F2 major. Inventories that claim to be whole (the small controls, the
  reading's pop-ups, the dialog's states, the words to change): F3, F4 major; this cause also had majors in pass 1.
- **Dispositions**, all FIX, local corrections but for F16: F1 the
  phases are built in order, and only Phases 2 and 3's free tasks go ahead of Phase 1; F2 a full list's words cover a
  second press; F3 the wide bar on a touch screen joins the sweep; F4 the password form with its errors, and room
  for an error that wraps; F5 "watched" checked in the formatter's table; F6 back to top at 360px with a mouse; F7
  three open menus join the reading; F8 the notices' own limit set out of the way; F9 a save's id is for its own
  notice; F10 a hover case for the filters; F11 R25's row back at 100 films, since a list already over ten keeps
  its films; F12 requirements on four check tasks; F13 four merges, and ADR-075 beside the new names on two status
  lines; F14 "logging in"; F15 the scripts' place in the pointer fields; F16 (new design) back to top stands in at
  every width, since every card gains an action at its corner; F17 the roadmap's icon; F18 the amendment's lead
  sentence and dispositions.
- **Response-performance check:** the fixes landed in the list and the PRD; Markdown lint clean on both; every
  requirement is on a parent task, every task reference points at a task that exists, and the criteria still match the
  PRD's word for word (none changed). The list is 1,416 lines. Settled versions `tasks-pass2-round1.md`
  (`8818324b79b66bdc`) and `prd-amendment1-round1.md` (`951371f539ad2291`).
- **Fix check, round 1** (a second reader joins full passes only):
  headless Codex alone (independent, no session files loaded), on a disposable clone of `00bad5f9` with `main` at
  `e5f24e2e` and the bar at `3b003c84`; it read the difference between `tasks-pass2.md`/`prd-amendment1.md` and the
  round-1 copies. Kept: `prompt-tasks-pass2-round1.md` (`d16645986a100c2e`), `report-tasks-pass2-round1.md`
  (`caafe8a720ca6e5f`), `account-tasks-pass2-round1.md`.
    - **Findings, by verified grade:** 7, none unsupported: 2 major, 5 minor (as reported, 3 major and 4 minor). All
      seven come from pass 2's fixes: G1 of F3, G2 of F7, G3 of F4, G4 of F1, G5 of F9, G6 of F12, G7 of F18.
    - **Shared cause, third look:** a list written by hand standing in for a rule the PRD states (every small control,
      every page and pop-up, each state). Material findings of it: pass 1's F2, F4 and F6; pass 2's F3 and F4; this
      round's G1 and G3. Reading: sustained non-convergence on that cause, so the set went to the Owner as a decision.
    - **The Owner's decision:** all seven FIX, G1 to G3 at the cause (new design), G4 to G7
      local corrections, and the PRD marked for the pages for people having merged (#369). The count of looks for
      this cause starts again here.
    - **What landed:** 8.2's sweep carries R21 out, counting choices in menus and lists, at 390px and 1600px, with
      8.2.b's lists as the least it finds; 7.1.b's reading sets up the named states, reads each page once more with
      its reads failed and each form with its longest messages, and opens what a page says can be opened; the shared
      field's room for an error follows the text size, fixed in 2.6 for every form that uses it, with 3.2 keeping the
      password dialog's two messages; one statement of the build order (7.1 to 7.5 may go ahead of Phase 4); 4.3 says
      which failure shows which notice, with a case; 5.8's and 8.7's titles; § 6's lead sentence.
    - **Grounding corrections made while writing them:** the shared field has four callers (the log dialog's files
      matched only by name); its fix keeps the fixed-height group, so a one-line error still moves nothing; the wide
      width is 1600px, since `lg` is 64rem; with the people pages on `main`, 1.1.a's merge brings them in and 7.1.a
      reads them; 8.6.a and 8.7 follow the reading's new shape.
    - **Response-performance check:** Markdown lint clean on both; every requirement on a parent task; every task
      reference resolves; criteria match the PRD's word for word (none changed). The list is then 1,456 lines.
    - **Another change approved before round 2:** "Add to Next Up" names the watchlist on no button, and its notice
      reads "Added to
      Next Up. Also on your watchlist." R1 gains the exception, R2 the words, § 6 whose they are; tasks 1.1.b, 1.2.a
      and 1.2.b follow. The list is 1,464 lines. Settled versions `tasks-pass2-round2.md` (`9efacab8145b6182`) and
      `prd-amendment1-round2.md` (`15f527590cd19ee2`).
- **Fix check, round 2:** headless Codex alone, on a disposable clone of
  `00bad5f9` with `main` at `c8c1e1b6` and the bar at `fe68ea9b`; it read the difference between the round-1 and
  round-2 copies. Kept: `prompt-tasks-pass2-round2.md` (`9b7b43007ff7999d`), `report-tasks-pass2-round2.md`
  (`1d55aed476fddbd5`), `account-tasks-pass2-round2.md`.
    - **Findings, by verified grade:** 9, none unsupported: 4 major, 5 minor (as reported, 6 major and 3 minor). H1
      comes from the Next Up notice's edit, H2 from the #369 marking, H3 to H7 from round 1's rule for the sweep and
      the reading (new design), H8 and H9 from round 1's wording. The report to the Owner ordered them by grade as
      F1 to F9: F1 is H1, F2 H3, F3 H4, F4 H5, F5 H2, F6 H6, F7 H7, F8 H8, F9 H9.
    - **Shared cause, first look since the decision after round 1:** what the reading and the sweep cover is
      given as lists (states, widths, roles, messages) beside a partial rule; H3, H4, H5, H7 and H9 are each one
      more member. Trend for the list: pass 1, 9 critical and major; pass 2, 4, then 2, then 4. Reading: sustained
      non-convergence, since most material findings come from round 1's new-design fold and need new design again.
      It was a design question: where the last reading's states end.
    - **The Owner's decision:** all nine FIX. R44's last reading is closed,
      as criterion 2's five windows are for the notices, a PRD amendment that takes back round 1's "every read
      failed" rule; the two sign-in flaws become named fixes; an Undo after "Add to Next Up" reads "Moved out of Next
      Up. Off your watchlist."; the log's "Retry" after a failed read is named in 8.2; the last row of search's
      suggestions counts for 48px at every width; criterion 7 stays as written. The count of looks for this cause
      starts again here.
    - **What landed:** R1 keeps its exception without calling it the one notice, and R2 gives the Undo's words (1.1.b,
      1.2.a, 1.2.b, 1.3.a follow); R18 gains a row for Register's alert, built in a new 3.11, so the phase's check is
      3.12; R44 says what the reading takes in, that the task list names each state and that the list is the whole
      promise, and reads the tablet's film pop-up at 50rem; 7.1.b drops "every read failed", names its states and
      closes; 8.2's sweep counts any `menuitem` role and reads the tablet's pop-up, its choices take the four
      presses at 390px and 320px, and "Resend verification" and the log's "Retry" are named; 2.6 describes the
      shared field as it is; 3.2 uses the longest message of each field; the search for old words covers
      `frontend/tests`, and 3.10 names `signInField`.
    - **Choices made while writing them, reported to the Owner:** the reading's named states include R42's failed and
      not-found pages and Register's alert, each one a state a requirement describes; the forms read with their
      errors showing are the four built on `FormField`; the alert keeps 16px from the window's sides; a choice takes
      all four of criterion 7's presses, not two; 3.2 names no pair of messages as the longest, since the confirm
      field's longer one is "Please confirm your password".
    - **Left out:** the alert's close button on Sign in (`size="sm"`) is not named in 8.2.b, being outside the
      approved set; the sweep reaches the same button through Register's alert.
    - **Response-performance check:** Markdown lint clean on both; every requirement on a parent task; every task
      reference resolves; criteria match the PRD's word for word (none changed). The list is 1,491 lines with 66
      parent tasks before verification, and the PRD 750. Settled versions `tasks-pass2-round3.md`
      (`740090ad844c81ed`) and `prd-amendment1-round3.md` (`d63cfddb548e55cc`).
- **Fix check, round 3:** headless Codex alone under
  the registry's `fix-check` work type (gpt-6.2-sol at xhigh; rounds 1 and 2 ran under `review`, gpt-6.3-astra), on a
  disposable clone of `00bad5f9` with `main` at `13498118`, the bar at `cb302928` and "Add to Next Up" at `f741088b`
  (its first commit, not merged); it reads the difference between the round-2 and round-3 copies. Prompt
  `prompt-tasks-pass2-round3.md` (`2a9a51a6aae5640b`).
    - **Findings, by verified grade:** 6, none unsupported: 3 major, 3 minor (as reported, 5 major and 1 minor), all in
      text written for round 2's fixes. J1 of H1, J2 and J6 of H4, J3 of H3, J4 of H5, J5 of H6. Kept:
      `report-tasks-pass2-round3.md` (`bdab095d4d505078`), `account-tasks-pass2-round3.md`. The report to the Owner
      ordered them by grade: F1 is J2, F2 J5, F3 J4, F4 J1, F5 J3, F6 J6.
    - **Trend told to the Owner:** pass 1, 9; pass 2, 4, then 2, 4 and 3 in its rounds (5 as round 3's reviewer
      graded, on a different model from rounds 1 and 2). Converging across the two complete passes; the repairs have
      held in none of three rounds. J2 is new design on a new-design fold; the rest are local corrections.
    - **The Owner's decision:** all six FIX. Register's alert sits in its
      card at every width, as Sign in's does, and the floating container goes; criterion 5 stays as written; 1.1.b's
      sentence on the merged full-list words, which is outside the round's scope, is corrected with them.
    - **What landed:** R1 and R2 name the press that put the film on both lists, 1.1.b says how its Undo merges and
      that 1.3 shortens it, and 1.3.a gains the full list's Undo; R18's row and 3.11 put the alert in the card, with
      8.5 taking the floating one out of the styling strategy; R21, 8.2.c and the press-area note say a choice in a
      list that opens grows too, film rows left out; R44 and 7.1.b read each state at the widths that show it, with
      what its controls open, and Phase 8's exit criterion names the tablet's width; 1.1.b's first bullet gives the
      full-list words as `f741088b` has them.
    - **Response-performance check:** Markdown lint clean on both; every requirement on a parent task; every task
      reference resolves; criteria match the PRD's word for word (none changed). The list is 1,503 lines with 66
      parent tasks before verification, and the PRD 754. Settled versions `tasks-pass2-round4.md`
      (`9d4b298972e7a274`) and `prd-amendment1-round4.md` (`4a6a66e5bbaa9822`).
- **Fix check, round 4:** headless Codex alone under the
  `fix-check` work type (gpt-6.2-sol at xhigh), on a disposable clone of `00bad5f9` with `main` at `13498118`, the bar
  at `cb302928` and "Add to Next Up" at `a71da5f6`; it reads the difference between the round-3 and round-4 copies.
  Prompt `prompt-tasks-pass2-round4.md` (`29641c1c49ef61c0`).
    - **Findings, by verified grade:** 5, none unsupported: 1 major, 4 minor (as reported, 2 major and 3 minor), all in
      text written for round 3's fixes, all local corrections. K1 of J2, K2 of J3, K3 of J5, K4 of 1.1.b's sentence,
      K5 of the amendment line. Kept: `report-tasks-pass2-round4.md` (`4d40dd6bb4a59f8e`),
      `account-tasks-pass2-round4.md`. The report to the Owner ordered them by grade: F1 is K2, F2 K1, F3 K3, F4 K4,
      F5 K5.
    - **The Owner's decision:** all five fixed, and the
      "Read more" button's missing `aria-expanded` captured in the inbox as its own errand, not made a requirement here.
    - **What landed:** K2, 7.1.b names "Your log" with over three entries before and after "Show all", and a review of
      over 280 characters before and after "Read more"; K1, 3.11's case checks that no letter of the message lies under
      the close button, `FloatingAlert.tsx` breaks a word too long for its line, and R18's row says so; K3, the
      press-area note leaves a film's row as it is; K4, 1.1.b gives the Undo's old full-list words for Next Up and
      Favorites, alone and as a second line; K5, the 2026-12-23 amendment line names the press that put the film on
      both lists. Four places in the task list and two in the PRD changed, by `diff` against the round-4 copies. Lint
      is clean on both, every requirement is on a parent, references resolve and the criteria match the PRD's; the
      task list is 1,511 lines and the PRD 755. Settled copies: `tasks-pass2-round5.md` (`5566e5214099a906`) and
      `prd-amendment1-round5.md` (`4bf350ed0cd8edbb`).
    - **Route for any further look:** headless Codex alone, with no second reader.
- **Fix check, round 5:** headless Codex alone under the
  `fix-check` work type (gpt-6.2-sol at xhigh), on a disposable clone of `00bad5f9` with `main` at `13498118`, the bar
  at `cb302928` and "Add to Next Up" at `0bee2f99` (one documents commit past `a71da5f6`; no notice's words changed);
  it reads the difference between the round-4 and round-5 copies. Prompt `prompt-tasks-pass2-round5.md`
  (`11068fd574e76c6b`).
    - **Findings, by verified grade:** 3, none unsupported: 3 minor (as reported, 1 major and 2 minor), all in text
      written for round 4's fixes, all local corrections. L1 and L2 of K1, L3 of K4. Kept:
      `report-tasks-pass2-round5.md` (`e55d74ce5ed50fd7`), `account-tasks-pass2-round5.md`. The report to the Owner kept
      the reviewer's order: F1 is L1, F2 L2, F3 L3.
    - **The Owner's decision:** all three fixed, with L1 graded minor.
    - **What landed:** L1, 3.11's browser case is answered by each of the server's two refusals in its own words (a
      taken username's and a taken email address's), and its check on the letters is seen to fail with the alert in
      its card before `FloatingAlert.tsx`'s change; the build bullet now says letters of each of those refusals run
      under the close button, where it said the last letters of a word. L2, the 2026-12-23 amendment line gains the
      long word's break. L3, 1.1.b puts the Undo's full-list sentence second after a list the Undo did change. Three
      places in the task list and one in the PRD changed, by `diff` against the round-5 copies. Lint is clean on both,
      every requirement is on a parent, references resolve and the criteria match the PRD's; the task list is 1,512
      lines and the PRD 755. Settled copies: `tasks-pass2-round6.md` (`198be995d4f6e0bd`) and
      `prd-amendment1-round6.md` (`497dac8b78e59d0d`).
    - **Convergence:** the round's approved set fixes no material finding, so the rounds converge and fix checking
      ends. Pass 2 itself found 4 major, so the review's bar, a complete pass with none, isn't met.
- **Stop reason:** cap-exhausted for passes; the rounds have converged, and a pass past the limit is the Owner's to
  approve or rule out.

## 2026-12-23 — Task-list review — pass 3 (over limit)

- **Why past the limit of two:** pass 2 found 4 major, and new design has landed since in R44, R18, R21
  and the reading that no complete pass has read.
- **Scope:** the whole task list as it stands after pass 2's fixes and five fix-check rounds (`tasks-pass3.md`,
  `198be995d4f6e0bd`) and the PRD's amendment (`prd-amendment1-pass3.md`, `497dac8b78e59d0d`), with both passes' and
  the five rounds' reports, accounts and approved fixes as history.
- **Runner:** headless Codex (gpt-6.3-astra at xhigh, the `review` work type; independent), on a disposable clone of
  `00bad5f9` with `main` at `aec1af62`, phone-bottom-bar at `cb302928` and wordmark-logo at `0e108fd8`. No second
  reader.
- **Rubric:** as pass 2.
- **State that moved before the run:** "Add to Next Up" merged as #371, so `main` has its code and
  ADR-075. The documents still call it being built; the prompt tells the reviewer so, and the wording goes to the Owner
  with this pass's dispositions.
- **Kept files:** `prompt-tasks-pass3.md` (`01b585ca9f96e9d4`), `report-tasks-pass3.md` (`ad52567a1fdd10b0`),
  `account-tasks-pass3.md` (each finding checked at source, with the primary's rerun of the layout probe).
- **Findings, by verified grade:** 9, none unsupported: 3 major, 6 minor (as reported, 7 major and 2 minor). The three
  major are in first text, at the edges of R21 (a card's corner action with a mouse below `lg`), R11 (a mark's button
  must grow to hold its circle) and R8 (what follows the Undo when the film's control is the dialog's last). The report
  to the Owner ordered them by grade: F1 is N3, F2 N5, F3 N6, F4 N1, F5 N2, F6 N4, F7 N7, F8 N8, F9 N9.
- **The Owner's decision:** all nine fixed; N3 by leaving the
  corner action out of R21 with the hover bar, N6 by the notices following in R7's order, N4 as a named fix; and the
  PRD's wording brought up to date for #371's merge. The Owner also asked whether shared causes need a step back.
- **What landed:** N3, R21 and 8.2.a leave out the action at a card's corner with a mouse. N5, R11 and 5.1 keep a
  mark's button no smaller than today's and let it grow for its circle. N6, R8 says the notices follow where the
  film's control is the dialog's last, with a case in 4.3.a that removes the bottom film. N1 and N2, § 6 and 1.1.b give
  the merged button (a row of its own, words that wrap) and the cards' corners (a Favorites card's and Home's large
  card left out); R31 and D15 no longer say every card has the action. N4, R18 gains a row for "Resend verification"
  (20px and up at 320px, 24px at 390px, by the rerun), 3.11 gains its case and build and a wider title, and 7.1.b and
  R44 name the state. N7, 3.11 says "two of the server's refusals". N8, the overlap note excuses a merge made before
  any edit. N9, 4.1.b and § 6 give back to top as 3rem. For #371: Related Work, § 6's lead and paragraph, Phase 1's
  note and the notes' "what waits for what" say it merged; the dated 2026-12-22 amendment entry stays as written and
  the 2026-12-23 entry records the merge and these changes. Fourteen places in the task list and twelve in the PRD
  changed, by `diff` against the pass-3 copies. Lint is clean on both, every requirement is on a parent, references
  resolve and the criteria match the PRD's; the task list is 1,524 lines. Settled copies: `tasks-pass3-round1.md`
  (`beb06a1e25df3653`) and `prd-amendment1-pass3-round1.md` (`ea14d257a23f2231`).
- **Shared causes** (the look the report to the Owner lacked, made after the Owner's question, over every finding the
  lane has dispositioned):
    - **What a universal rule's check covers** (R21's every small control; R17 and R44's reading), the cause the Owner
      decided on twice, after pass 2's rounds 1 and 2. Material instances since the second decision:
      round 3's J4 and J5, round 4's K2, this pass's N3; N4 is one more member, minor. That is three looks, so the
      reading for this cause is `sustained non-convergence`, not the `discovering` the report gave, and it goes to the
      Owner as a decision. Siblings of N3 checked on `main` (`aec1af62`) and the bar's branch (`cb302928`): the only
      controls that show only where the pointer can hover are a card's hover bar and corner action, one group in
      `MovieCardActions.tsx`, and "Clear rating" (`FilmRating.tsx`), which R22 covers; so the mouse's side is whole.
      Proposed at the cause: R21 says where its check ends, as R44 does for the reading.
    - **Another change's contract stated before it merged:** pass 2's F1, F2 and F13, rounds 3 to 5's J1, K4 and L3,
      this pass's N1, N2 and N9. The merge readings (1.1.b, 4.1.b, 7.1.a, 7.6) are its catch by design; #371's side
      is now read against `main`, and the bar's stays open until it merges. No decision needed.
    - **Whose rules hold around a notice's focus** (the draft's cause): N6 is one new instance, in ordinary use,
      settled by composing R7 and R8 with no new rule.
    - **Repairs that bring their own faults:** every finding of rounds 1 to 5, and N7 here; majors by round 2, 4, 3,
      1, 0. N5 stands alone.
- **Trend reading:** complete passes by verified grade 9, 4, 3, the three major in text both earlier passes read.
  `sustained non-convergence` on the first cause above; nothing found against the plan's order, phases or scope
  since pass 2.
- **The Owner's decision on the cause:** R21 says where its check ends, as
  R44 does for the reading (new design, a PRD amendment). Landed: a bullet in R21 (what the sweep finds with touch in
  the reading's states, and criterion 7's presses, are the whole promise; a small control outside them found while
  building goes to the Owner), a matching bullet in 8.2.a, a line under the notes' pitfalls, and a sentence in the
  2026-12-23 amendment entry. Two places in the task list and two in the PRD, by `diff` against the round-1 copies;
  lint clean, coverage and criteria as before. The count of looks for this cause starts again here. Settled copies,
  the ones the fix check reads: `tasks-pass3-round1b.md` (`2cbfa5fb55b3b65a`) and `prd-amendment1-pass3-round1b.md`
  (`0b269493879e97b0`).
- **Fix check, round 1:** headless Codex alone
  under the `fix-check` work type (gpt-6.2-sol at xhigh), on a disposable clone of `00bad5f9` with `main` at
  `bdeef976` and the bar at `48e9e1ea` (two commits past `cb302928`; back to top's size and place and the notices' gap
  are unchanged there); it reads the difference between the pass-3 copies and the round-1b copies. Prompt
  `prompt-tasks-pass3-round1.md` (`dded13909476b0cd`).
    - **Findings, by verified grade:** 7, none unsupported: 2 major, 5 minor (as reported, 4 major and 3 minor), all
      in text written for pass 3's fixes and the R21 closure. O1 of N2, O2 and O3 of N4, O4 of N5, O5 of N6, O6 of the
      closure, O7 of N9. Kept: `report-tasks-pass3-round1.md` (`4c0bc188590418fe`), `account-tasks-pass3-round1.md`,
      with the primary's probe of the alert's button. The report to the Owner ordered them by grade: F1 is O4, F2 O6,
      F3 O2, F4 O1, F5 O3, F6 O5, F7 O7.
    - **Shared causes:** repairs that bring their own faults (all seven; material in rounds 1 to 4 after pass 2 and
      here), read as `sustained non-convergence` on the primary's method of repair, changed for this round's proposals
      (remedies probed, every statement of a changed fact searched, claims removed over claims added); the coverage
      cause, O6, first look since the decision on the cause; the alert at 24px text on a 320px phone, K1, L1, N4 and O2.
    - **The Owner's decision:** all seven fixed. O4 by dropping R11's
      comparison with today's size; O2 by wrapping the button's words, with the button at 24px text on a 320px phone
      passing the alert's edge declined for good (won't fix: the largest text on the narrowest phone after an
      unverified sign-in; the loss is a button that stays whole and inside the window but 49px past its alert, and the
      probe found no wording that fits it better than 5 lines); the other failed reads' "Retry" buttons stay outside
      R21's check, as decided before.
    - **What landed:** O4, R11 and 5.1 say a mark stays one button, pressed anywhere on it, as tall as its circle and
      label need. O6, R21 covers every small control within its check, and the check takes in the presses the task
      list names; 8.2.a says an unnamed failed read's "Retry" is outside it, and the pitfall line matches 8.2.a's
      words. O2, R18's row and 3.11's case give the wrap and what it leaves. O1, R47, R31 and § 6 on which cards have
      the action, a part-shown ranked poster among those without. O3, 8.2.b says which of its two named buttons the
      reading sets up. O5, 4.3.a's case follows Tab through both notices to Arrange's first control. O7, § 6, 4.1.b
      and 8.1 give back to top's 3rem as below `lg`. The 2026-12-23 amendment entry is brought up to date for each.
      Lint is clean on both, every requirement is on a parent, references resolve and the criteria match the PRD's;
      the task list is 1,534 lines and the PRD 774. Settled copies: `tasks-pass3-round2.md`
      (`4fcad7a86e82d66d`) and `prd-amendment1-pass3-round2.md` (`ed497f6f68c63567`).
- **Fix check, round 2:** headless Codex alone under the
  `fix-check` work type (gpt-6.2-sol at xhigh), on a disposable clone of `00bad5f9` with `main` at `bdeef976` and the
  bar at `48e9e1ea`; it reads the difference between the round-1b and round-2 copies. Prompt
  `prompt-tasks-pass3-round2.md` (`331877545dec18a1`).
    - **Findings, by verified grade:** 3, none unsupported: 1 major, 2 minor (as reported, 2 major and 1 minor), all
      in text written for round 1's fixes. Q1 of O1, Q2 of O2, Q3 of O7. Kept: `report-tasks-pass3-round2.md`
      (`d10471ba1b229816`), `account-tasks-pass3-round2.md`, with the primary's grid probe of Sign in's alert (48
      cells) and a picture of it today and fixed, for the Owner. The report to the Owner
      ordered them by grade: F1 is Q2, F2 Q1, F3 Q3.
    - **Shared causes:** the primary's repairs again, all three. The alert's chain (K1, L1, N4, O2, Q2) was graded as
      one corner four times; the grid shows Sign in's alert broken from 18px text on the narrowest phone and from 22px
      on every phone, so this round's grade is major and the earlier reading is corrected.
    - **The Owner's decision:** all three fixed. Q2 by the three-part fix
      (the text column keeps to its width, the message breaks, the button's words wrap and it grows), with the button
      passing the alert's edge in 7 of 48 cells declined for good (won't fix: 21px and up at 320px, 23px and up at
      340px, 24px at 360px, after an unverified sign-in; the loss is a button whole and inside the window, 4px to
      49px past its alert). This replaces the one cell declined after round 1. A layout for narrow columns is
      captured in the inbox for after launch, not made part of this work.
    - **What landed:** Q2, R18's row gives where the alert breaks today and the fix by the grid; 3.11's goal, case
      (20px at 375px, 24px at 390px and at 320px) and build follow it, and its title names Sign in's alert. The
      primary also read the alert from 480px to 1920px wide: no break there today or fixed. Q1, § 6's clause on
      part-shown ranked posters is gone. Q3, R21's line gives back to top's 3rem as below `lg`. The 2026-12-23
      amendment entry follows. Lint is clean on both, every requirement is on a parent, references resolve and the
      criteria match the PRD's; the task list is 1,537 lines and the PRD 774. Settled copies:
      `tasks-pass3-round3.md` (`eb251afce8117f66`) and `prd-amendment1-pass3-round3.md`
      (`b70413060a201c31`).
- **Fix check, round 3:** headless Codex alone under the
  `fix-check` work type (gpt-6.2-sol at xhigh), on a disposable clone of `00bad5f9` with `main` at `bdeef976` and the
  bar at `48e9e1ea`; it reads the difference between the round-2 and round-3 copies. Prompt
  `prompt-tasks-pass3-round3.md`.
    - **Findings, by verified grade:** 2, none unsupported: 2 minor (as reported, 1 major and 1 minor), both from
      round 2's fix for Sign in's alert. S1 of Q2, S2 of the account's other change. Kept:
      `report-tasks-pass3-round3.md` (`feb6b8bd8fcfd7a3`), `account-tasks-pass3-round3.md`, with the primary's finer
      grid (429 cells). The report to the Owner kept the reviewer's order: F1 is S1, F2 S2.
    - **Shared cause:** the primary's repair again in S1, sample points written as the whole of a case.
    - **The Owner's decision:** both fixed, with S1 graded minor. The
      declined case is recorded as its region, in place of round 2's 7 cells: with the fix, at 21px text and
      up in a window under 375px wide, "Resend verification" can pass its alert's edge by up to 49px (22 of the 429
      cells read; won't fix, for good: the button stays whole and inside the window).
    - **What landed:** S1, R18's row gives the region. S2, § 5 names a layout of the sign-in pages' alert for the
      narrowest columns as following launch, and the 2026-12-23 amendment entry says so. The inbox capture's words
      follow the region. The PRD alone changed (three places); the task list is as round 3 left it. Lint is clean on
      both, every requirement is on a parent, references resolve and the criteria match the PRD's; the task list is
      1,537 lines and the PRD 777. Settled copies: `tasks-pass3-round4.md` (`eb251afce8117f66`) and
      `prd-amendment1-pass3-round4.md` (`2140c5d044f803d7`).
    - **Convergence:** the round's approved set fixes no material finding, so the rounds since pass 3 converge and
      fix checking ends. Pass 3 itself found 3 major (7 as reported), so the review's bar isn't met.
    - **Found on rereading, same cause as S1:** R18's row gives where
      Sign in's alert breaks today as points too (18px and up at 320px; 22px and up at 414px and under), and 3.11's
      case at 20px on 375px lies outside them. The primary's reading of today's alert over the same 429 cells: it
      breaks in 126, from 17px text at 330px wide and under to 24px at 460px and under; none at 16px or under, none
      at 480px.
    - **The Owner's decision on it:** corrected. R18's row gives where the alert
      breaks today as the region, with the message past the alert's edge from 19px and the button off the narrowest
      windows from 21px. One place in the PRD; lint clean, checks as before. Settled copy:
      `prd-amendment1-pass3-round4b.md` (`801a8f5caeda11b8`); the task list is still `tasks-pass3-round4.md`.
- **Shared causes, over every dispositioned finding of the lane** (before the fourth pass was put to the Owner):
    - What a universal rule's check covers (R44, R21): decided three times; one material
      finding since (round 1's on R21's own wording), none in rounds 2 and 3.
    - Another change's contract stated before it merged: #369 and #371 have merged; the bottom bar and the wordmark
      haven't, and each merge's reading is the catch.
    - Whose rules hold around a notice's focus: one major in pass 3 (Tab after Undo at a dialog's last control);
      the Owner's five window sizes bound the rest.
    - Sign in's alert at large text on narrow phones: six looks, read as one corner until the grid; decided in
      rounds 2 and 3 (fix, declined region, a narrow layout after launch). Its looks count afresh from there.
    - The primary's repairs: every fix-check finding of the lane. It raises what each pass costs in rounds, not what
      the documents promise; the practice now is to probe a remedy over its range, change every statement found, and
      add no claim.
- **Trend put to the Owner:** complete passes 9, 4, 3 (7 as pass 3 was reported), read as `discovering`: pass 3's
  three majors were in text both earlier passes had read. The re-inspection test holds (R21's closure, R11's rule,
  R8's order and R18's new row have changed since pass 3 read them), so the recommendation is a fourth pass.
- **Stop reason:** the rounds converged; a fourth pass follows, and the review stops after it.

## 2026-12-23 — Task-list review — pass 4 (over limit; the last pass)

- **The Owner's stop, set ahead:** the review ends with this pass and its fix checks, whatever it finds. The stop
  accepts the remaining risk and is not convergence unless this pass finds no critical or major finding.
- **Scope:** the whole task list and the PRD's amendment as round 3's fixes and the row's correction left them
  (`tasks-pass4.md`, `eb251afce8117f66`; `prd-amendment1-pass4.md`, `801a8f5caeda11b8`), with all three passes and
  their eight fix checks as history.
- **Runner:** headless Codex alone under the `review` work type (gpt-6.3-astra at xhigh), independent, on a
  disposable clone of `00bad5f9` with `main` at `bdeef976`, the bar at `81b21e54` (`main` merged into it, nothing of
  its own changed) and the wordmark at `0e108fd8`. Prompt `prompt-tasks-pass4.md` (`f763f9073481ecd2`).
- **Findings, by verified grade:** 5, none unsupported: 2 major, 3 minor (as reported, 3 major and 2 minor). T1 to
  T5 in the report's order. Kept: `report-tasks-pass4.md` (`5ea4e0d92b3bafcd`), `account-tasks-pass4.md`; probes and
  the primary's reruns under `tasks-review-probes-pass4/` in the runs folder. The report to the Owner ordered them by
  grade: F1 is T1, F2 T2, F3 T3, F4 T4, F5 T5.
- **Shared causes:** the bar's contract before its merge (T1; 4.1's reading is the catch); the server's own
  sentence tested with a made-up one (T2, with Register's alert in pass 2's rounds; no third site); the notices'
  focus (T3, a rare case).
- **The Owner's decision:** T1, T2, T4 and T5 fixed; T2 by the server's
  shorter sentences, which brings one backend file and its two tests into the work, chosen over allowing four lines
  in criterion 1. T3 declined for good (won't fix: a sign-in page's notice at the top of the page, met inside
  Arrange or a phone's film pop-up within its 4 seconds after arriving by a reset or verification link, is skipped
  by Tab; the loss is a message with no button that a screen reader has already read out), with a clause in R7 and
  4.2.b naming the notices at the window's foot.
- **What landed:** T1, 6.7 names the bar's `phone-width.spec.ts` case, which takes "Watchlist". T2, R2's row gives
  the three sentences; 1.4.a answers with them and changes the two backend tests, 1.4.b names `movie_state_rules.py`
  and the backend's checks, 4.5.a counts the longest at three lines. T3's clause in R7 and 4.2.b. T4, 1.3.b names
  `fullListNotices`. T5, 6.1 checks "Sign out" at 12px and 16px text in `press-areas.spec.ts`. The 2026-12-23
  amendment entry follows. Sibling look for T5: R22's other controls are already checked at 12px and 16px (3.3,
  5.5). Lint is clean on both, every requirement is on a parent, references resolve and the criteria match the
  PRD's; the task list is 1,553 lines and the PRD 781. Settled copies: `tasks-pass4-round1.md`
  (`73570e3013809c91`) and `prd-amendment1-pass4-round1.md` (`74c716e6cded33bd`).
- **Fix check, round 1:** headless Codex alone under the
  `fix-check` work type (gpt-6.2-sol at xhigh), on a disposable clone of `00bad5f9` with `main` at `bdeef976` and the
  bar at `81b21e54`; it reads the difference between pass 4's copies and the round-1 copies. Prompt
  `prompt-tasks-pass4-round1.md`.
    - **Findings, by verified grade:** 3, none unsupported: 3 minor (as reported, 2 major and 1 minor), all in text
      written for pass 4's fixes. U1 and U2 of T2, U3 of T3. T1, T4 and T5 withstood, and T2's sentences fit. Kept:
      `report-tasks-pass4-round1.md` (`c779f9f4fbbcece7`), `account-tasks-pass4-round1.md`.
    - **Shared cause:** the primary's repairs again: a search for one wording of a fact, not for the fact.
    - **The Owner's decision:** all three fixed, with U1 and U3 graded minor.
    - **What landed:** U1, 1.4.a names the three test files whose made-up refusals go, after a press and after an
      Undo. U2, § 6 says the API changes only in the words of R2's three refusals. U3, 4.2.a and the hook's line in
      the notes say the window's foot. Lint is clean on both, every requirement is on a parent, references resolve
      and the criteria match the PRD's; the task list is 1,555 lines and the PRD 782 (135 lines added and 47 removed
      against the committed PRD). Settled copies: `tasks-pass4-round2.md` (`54ba18b8dc4a112e`) and
      `prd-amendment1-pass4-round2.md` (`921029c1b2e1459e`).
    - **Convergence:** the round's approved set fixes no material finding, so the rounds since pass 4 converge and
      fix checking ends.
- **Stop reason:** the Owner's stop, set ahead: the review ends with pass 4 and its fix checks. Pass 4 found
  2 major findings (3 as reported), so the review's bar, a complete pass with no critical or major finding, isn't
  met: it is a stop that accepts the remaining risk, not convergence of the review. Counts by complete pass: 9, 4,
  3, 2. What carries the rest: each task's design stop, the readings at each merge (1.1, 4.1, 7.1, 7.6) and the
  verification review.
- **Stage close:** the task list approved; committed as `e7c40d5f`
  after the PRD's amendment (`051b4e62`). Not pushed.

## 2026-12-26 — Verification — the author's criteria walk

- **Scope:** the whole work unit at `3bd24f85`, `git diff main...HEAD`, against the task list's 15 Success Criteria.
- **Result:** 14 met, each with its evidence under it in the task list; 15 waits for staging after the merge. None
  superseded and none unmet.
- **Gates:** backend 2,708, frontend 5,702, Chromium 703 with 1 skipped, WebKit 92 with 8 skipped, Firefox 88 with 12
  skipped; types, ESLint, contrast, build, ruff, pyright and markdown lint clean.
- **Failed once, cause not proven:** three Chromium cases (9.1). They passed 12 repeats each and a rerun of both whole
  quarters. The runner's memory was stalled up to 96% of the time at its worst in both failing runs.
- **Read and accepted, for a reviewer to weigh:** what 8.6.b and 8.7 list as left.
- **Independent pass:** not run yet; recommended, cap 2 for `Heavy`.

## 2026-12-28 — Criteria verification — pass 1

- **Runner:** headless Codex under the `review` work type, on a disposable clone of `7fceb551`, over
  `07839137...7fceb551`, with the criterion marks and the author's results left out. Prompt
  `prompt-verification-pass1.md`, report `report-verification-pass1.md`; probes and the primary's reruns under
  `verification-p1-probes/` in the runs folder.
- **Rubric:** Success Criteria 1 to 14, each with the requirements it names.
- **Findings, by verified grade:** 12, none unsupported: 5 major, 7 minor (as reported, 9 major and 3 minor). In the
  report's order they are F6, F1, F8, F2, F5, F3, F7, F4, F9, F10, F11, F12. Regraded to minor: F6, the Undo is still
  reached by Tab; F7, a hint; F8, a second tap; F9, it is on `main` and no scan fails that runs.
- **Shared causes:** the site's reading had no long word in an empty search or on the 404 page (F3, F4), took a title
  cut through a line for one at its line limit (F5), and didn't open what only a hover shows (F1); a case that opens a
  dialog afresh before the change it checks (F2); a sweep of small controls that left out one the case itself uses (F8).
- **Criteria marked met that aren't:** 5, 6, 7 and 8, and 3 in R8's one-Tab rule.
- **Dispositions:** eleven fixed (F1 to F8, F10 to F12), as task 9.3; F9 deferred to the inbox, "Keep the film pickers'
  messages out of their list of choices".
- **What landed:** `382a3a5a` (F1, F3, F4, F5, F7), `ee6320da` and `9d812b17` (F2, F8), `e3619d83` (F6), `e6cea31d`
  (F10 to F12). Two fixes differ from what was proposed. F5: a title of six full lines was still cut, so the card also
  grows. F6: the newest notice with a button is the one a Tab away, since keeping the first would lose the Undo of a
  removal made again after a failure.
- **Checked again:** the five criteria, on `9d812b17`; the evidence is under each in the task list. No reviewer has read
  the fixes.

## 2026-12-28 — Criteria verification — fix check, round 1 since pass 1

- **Runner:** headless Codex under the `fix-check` work type, on a disposable clone of `60bcbe1e`, over
  `7fceb551..60bcbe1e`. Prompt `prompt-verification-pass1-round1.md`, report `report-verification-pass1-round1.md`; its
  probes and the primary's reruns from `verification-p1-fixcheck1-probes/` in the runs folder.
- **Findings, by verified grade:** 5, none unsupported: 5 minor (as reported, 3 major and 2 minor). In the report's
  order: G1, the log dialog stays high after its date is turned on and off in a window made shorter for a time; G2,
  "moved." can stand alone on the 404 page; G3, turning wide spacing on after Home has drawn cuts the card's facts; G4,
  Enter and then a click on the same button loses the one-Tab Undo; G5, the hint's case fails at 22px, and the record
  gives the wrong width.
- **Regraded to minor:** G1, the dialog keeps its new place, as R23 has it, and nothing is lost; G2, a lone word, which
  the earlier layout left for some addresses too; G3, two letters of a genre until the window or page changes, on `main`
  too.
- **Settled by the primary:** the draft had the hint cut in Firefox at 24px text. Measured there, it fits from 320px up.
- **Dispositions:** G2, G3 and G5 fixed; G1 and G4 won't fix. G1: the dialog only moves up while it is open, as R23 has
  it, and closing it resets its place; the case needs a turned phone and two presses. G4: Enter and then a click within
  the moment before a slow list updates; the loss is a few more Tabs.
- **What landed:** `9de0ccab`, with the record of G1 and of the hint's width corrected.
- **Convergence:** minor fixes only, so the rounds since pass 1 end here. The review's bar, a complete pass with no
  critical or major finding, isn't met yet: pass 1 found 5 major.

## 2026-12-28 — Criteria verification — pass 2, the last under the cap

- **Runner:** headless Codex under the `review` work type, over `07839137...9de0ccab`. Three reviewers side by side, by
  criteria (1 to 3; 5 to 8; 4 and 9 to 14), each with its own clone and every changed file owned by one part, then a
  closing reviewer on a fourth clone with the three reports. The split departs from this repository's usual single
  reviewer. Prompts and reports `*-verification-pass2-part1` to `3` and `*-verification-pass2-closing`; account
  `account-verification-pass2.md`; probes in `verification-p2-*-probes/` in the runs folder.
- **Rubric:** Success Criteria 1 to 14, each with the requirements it names.
- **Findings, by verified grade:** 22: 3 major, 15 minor, 4 not faults here (as reported by the closing read, 2
  critical, 11 major and 9 minor). Numbered in the closing report's order.
  - Major: H1, a log the server saved but a gateway reports as failed is offered again as new; H8, a long username
    squeezes the wide bar's search; H11, the date's last digit is cut with wide spacing at 320px.
  - Minor: H3, a new date can change the film's rating unsaid; H4, a failed Undo names the watchlist; H6, Tab reaches
    Undo before Remove after a move to Place during a refresh; H7, Watched says "off" while a first rating saves; H9,
    "100" is cut in Arrange at 12px on a list from before the limit of 10; H10, the featured title is cut in a small
    sideways window at large text; H12, a tap 23px below "Clear" sets two stars; H13, the featured title misses taps
    just above and below; H14, "Save again" stays after Discard; H15, a late sign-up notice is all bold; H16 and H17, a
    line each in the styling guide and ADR-073; H18, turning the phone drops focus from Undo; H19, no hover on
    signed-out marks; H21, the card menu is 2px off its poster at 12px.
  - Not faults here: H2, H5 and H20 are cases declined for good in the PRD's and the task list's reviews; H22 has its
    before and after pictures (6.8).
- **Corrected by the closing read:** F8's note that the star under "Clear" is the nearer. It isn't, at 27.7px to 23px.
- **Dispositions:** nine fixed (H1, H7, H8, H11 to H13, H16, H17, H19), as task 9.4. Nine won't fix (H3, H4, H6, H9,
  H10, H14, H15, H18, H21): each needs an unusual moment or setting, and costs a few keys, a misleading line or a
  cosmetic slip. Four need nothing.
- **What landed:** `3b62e0b9` (H1), `6dc3cefb` (H7, H19), `0a368e09` (H8, H11 to H13) and `84f90c93` (H16, H17).
  Different from what was proposed: H7 is fixed in the film's own state, not at each mark.
- **Stop reason:** the cap. This pass found major problems, so the review's bar wasn't met, and no further full pass
  runs.

## 2026-12-28 — Criteria verification — fix check, round 1 since pass 2

- **Runner:** headless Codex under the `fix-check` work type, over `9de0ccab..84f90c93`, in two parts side by side (H1,
  H7, H16, H17, H19; and H8, H11 to H13), each on its own clone. Prompts and reports
  `*-verification-pass2-round1-part1` and `2`; probes in `verification-p2-fixcheck1-part*-probes/` in the runs folder.
- **Findings, by verified grade:** 6, all minor (as reported, 1 critical, 3 major and 2 minor). In the reports' order:
  J1, a log saved from a new form before the slow second read arrives is still saved twice; J2, search's hint is cut on
  a touch screen beside a long name with 12px text or wide spacing; J3, the date's last digit is partly cut again at
  326px to about 339px with wide spacing; J4, the featured title's press covers the top 6px of the director's line; J5,
  for "8½" that press passes the window's left edge by 2px to 6px; J6, "Try again later." shows beside "Check the film's
  log before you log it again."
- **Regraded to minor:** J1, the notice now says to check the log first, and a dropped connection has the same gap on
  `main`; J2, only the hint is cut, and typed words fit; J3, no phone in the project's sizes is that wide; J5, nobody
  can press outside the window.
- **Held:** H7, H12, H16, H17 and H19, and the reported cases of the rest.
- **Dispositions:** J2, J3 and J6 fixed. J1, J4 and J5 won't fix: J1 needs a server error just after a save, a slow
  read and a quick second log; J4 opens the film the line belongs to; J5's lost strip is outside the window.
- **What landed:** `60d36212`.
- **Convergence:** minor fixes only, so the rounds since pass 2 end here.
- **After the merge of `main`:** the reading found that J2's fix cut a 14-letter name at 1024px with a mouse. `b27feca4`
  keeps the larger room to touch screens.

## 2026-12-29 — Code review — pass 1

- **Runner:** headless Codex under the `review` work type, over `d84202f6...4cdaaf7f`, 300 files. Three reviewers side
  by side, each with its own clone and every changed file owned by one part (113, 132 and 55 files): saving, notices,
  dialogs and accounts; styles, layout and pages; browser specs, documents and how the whole fits together. Prompts and
  reports `*-code-review-pass1-part1` to `3`; probes in `codereview-*-probes/` in the runs folder.
- **Rubric:** the root `AGENTS.md` review guidelines over `implementation-audit`, with the PRD and the project's rules.
- **Findings:** 20 reported (7 major, 13 minor), 17 once the same fault is counted once. By verified grade: 4 major, 13
  minor.
  - Major: K1, four new film-page cases need the local film catalogue and would fail the staging run after the merge;
    K2, a failed save's notice covers the log dialog's Save, so the second press does nothing; K3, a refused sign-up or
    sign-in at large text shows above the window; K4, `text-size.spec.ts` (2,068 lines) and `press-areas.spec.ts`
    (1,647) pass the 800-line limit.
  - Minor: K5, back to top covers part of the TMDB credit on a tablet; K6, "Try again" on a failed film or person page
    can pass focus above the window; K7, the people-row check passes with no portraits, and with no two-line limit; K8,
    three cases fail when 12px is added to them; K9, the greeting's gap is cited to a test and is shown by pictures;
    K10, the Library's layout cases wait on the sign-in limit; K11, a few lookups by CSS selector; K12, turning a phone
    leaves the notices over half its height; K13, two details of the notice library are relied on; K14, a removal by
    keyboard can leave focus under the notice; K15, Shift+Tab from a notice skips the last film's removal button where
    it is out of view; K16, a row of people keeps an arrow it doesn't need after a resize; K17, "100" is cut in Arrange
    at 12px.
- **Checked by the primary:** K1, by running both branches' specs in staging mode: 15 cases are new there, and four of
  them need the local catalogue. K2, at six phone windows: the second press is lost at three, and at one on `main`. K3's
  sign-up is new, since `main` floats that alert over the page; sign-in's place is `main`'s. K14 regraded from major:
  `main` has it too at phone widths, and it doesn't happen in a wide window.
- **Dispositions:** seven fixed (K1 to K3, K6 to K9). Four deferred: K4, K10 and K11 to the inbox's entry on splitting
  long test files, and K5 to the footer's new layout. Six won't fix (K12 to K17): each needs an unusual moment or
  setting and passes by itself, is on `main` too, or would be caught by a test.
- **What landed:** `15febd21` (K2), `b1801362` (K1, K3, K6, K7), `8ec379fd` (K8, K9), and `c7448342`, a race in the log
  form's tests that the checks brought up. It was there before: 10 of 1,008 runs failed without these fixes, 16 with
  them, and none once the tests wait longer than the form does.
- **Stop reason:** the Owner's choice, on the primary's recommendation: no second pass. This pass found major problems,
  so it didn't end on a clean one.
