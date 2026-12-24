# Review Log: phone-bottom-bar

## 2026-12-15 — Design review — pass 1

- **Stage:** design draft (`draft-phone-bottom-bar.md`), Class Heavy, pass cap 2.
- **Runner:** headless Codex (independent), on a disposable clone at `e48e4588` (`main`) with the uncommitted draft
  copied in; no personal files supplied or loaded. 761 s.
- **Rubric:** assess-draft-readiness (divergence and ADR dispositions), assess-design-proportionality, design-audit
  (draft point) and source-grounding (artifact scope).
- **Kept files:** `draft-pass1.md` (`0383f73c0de1313c`, reviewed version), `prompt-draft-pass1.md`
  (`e35a8a975f45df7f`, prompt), `report-draft-pass1.md` (`75b4169175822ed3`, report).
- **Findings, by verified grade:** 14 major, 5 minor, none unsupported. Reviewer grades changed on verification: the
  success signal from critical to major (the signal misstated a sound design); the breakpoint units and the browser
  support claims from major to minor (true in substance).
- **Approved dispositions** (every finding's origin is the original draft):
  - FIX (local correction): F1 success signal restated per state; F2 ADR renumbered to ADR-068 (#327 took
    ADR-067) and ADR-044's current-link underline and no-Home-entry rules added to the
    supersession; F11 the sign-in return claim limited to direct sign-in; F12 D12 lists the touch journey's drawer
    navigation and focus check, the drawer's component tests, the technical overview and the backlog plan; F13 the
    platform comparison attributes three to five to Material; F15 the switches named as the `md` and `lg` breakpoints
    and the height rule in rem; F16 browser support qualified; F17 the suggestions list "can" reach the bar; F18 a
    near-identical pen; F19 named actors for the Home link, the account menu and search's focus return.
  - FIX (new design): F3 one shell state for the two bars and the filter bar, with press and focus outranking the
    held scroll direction until the next scroll down; F4 the folded button a named, exposed button ("Show pages",
    `aria-expanded`) while folded; F5 the filter bar stays while focus is inside it and honours reduced motion; F6
    Log's focus falls back to the search field when neither Log button shows; F7 `scroll-padding-top` at every width
    in place of three per-page scroll margins, the signal limited to Tab and scroll targets, and the hand check
    covering `preventScroll` focus moves; F8 48px controls (`touchTarget`); F9 contrast checks over black and white
    in every palette with the lowest passing opacity from 72%; F10 toasts above back-to-top while it shows; F14 a
    solid top bar on Safari if the hand check shows the tint.
  - Capture: F11's sign-up and recovery detour as its own inbox entry.
- **Shared causes:** the success signal promised more than the states deliver (F1, F7); the fold's opening rules were
  stated per bar, never as one state (F3, F5); research findings were carried into the draft without their
  qualifications (F13, F14, F16).
- **Author fold-grounding corrections:** WebKit bug 316769, cited by the reviewer, is resolved as a duplicate of a
  fixed bug and concerned radii near 200px, so the draft says so rather than citing it as an open slowdown.
- **Other change between reviews:** D2 ("Signed out, the bar is the same"), approved by the Owner earlier the same day,
  had been dropped from the draft by an editing error before pass 1 and was restored unchanged except for the ADR
  number; pass 1 did not review it.
- **Stop reason:** not converged (approved fixes to findings above minor); pass 2 approved by the Owner with the
  dispositions.

## 2026-12-15 — Design review — pass 2 (limit reached)

- **Stage:** design draft, Class Heavy, pass 2 of 2.
- **Runner:** headless Codex (independent), on a disposable clone at `2bc1d3f9` (`main`) with the revised draft copied
  in; pass 1's findings and fixes supplied as history; no personal files loaded. About 12 minutes.
- **Rubric:** as pass 1.
- **Kept files:** `draft-pass2.md` (`f0faf45ccba1ae9f`, reviewed version), `prompt-draft-pass2.md`
  (`5c72a894c8555d73`), `report-draft-pass2.md` (`42d41471a469b4da`).
- **Findings, by verified grade:** 2 critical, 7 major (one, P12, found by the author while verifying), 3 minor; none
  unsupported, no grade changed.
- **Origins:** P1 and P2 come from pass 1's F3 and F4 fixes (the new focus rules); P4 from F7's scroll padding; P5 from
  F3's wording; P6 from F8's 48px targets; P7 from F9's contrast checks; P8 from F1's signal; P9 from F10's toast rule;
  P11 from F7's text; P12 from F3's rule restated in D13; P3 and P10 from the original draft.
- **Approved dispositions:**
  - FIX (new design): P1 only keyboard focus (`:focus-visible`) opens or holds the shell; P2 focus on Show pages
    doesn't open the bar, a press opens it and moves focus to the current page's link; P6 the pill's height follows the
    rem-based target, its links share its width and narrow (never below 24px) once side insets go, the wordmark shows
    its mark alone when the top row would overflow, and the account control takes the 48px target.
  - FIX (local correction): P4 the top scroll padding adds the filter bar's height on the catalog's pages; P5 tablets
    keep the two bars open and the filter bar's own rule; P7 icons checked against what sits directly behind them; P8
    the signal limited to the five pages from the uncovered open bar and Log from the usual signed-in row; P12 D13
    defers to D5's focus rule; P9 toasts keep back-to-top's raised position while it shows; P10 the Safari tint report's
    `viewport-fit=cover` noted; P11 named actors.
  - DEFER: P3, the closed advanced filters' focusable controls (exempted in the axe baseline on `main`), captured as
    an errand; D12 adds `CollapsibleSubNav.test.tsx`.
- **Shared cause:** pass 1's repairs were written without re-checking how the new focus and sizing rules interact
  (P1, P2, P4, P6, P12).
- **Author fold-grounding correction:** the legal pages' scroll margin is set in `LegalHeading`, not `LegalDocument`.
- **Stop reason:** cap reached (pass 2 of 2). A fix check of these folds approved by the Owner with the dispositions.

## 2026-12-15 — Design review — fix check, round 1 since pass 2

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `59ac8637` (`main`) with both kept drafts copied
  in; pass 2's findings and approved actions supplied as the account; no personal files loaded. About 10 minutes.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-pass2-round1.md` (`ebf35199ccec0fd7`, reviewed version), `prompt-draft-pass2-round1.md`
  (`93084fc12135fe60`), `report-draft-pass2-round1.md` (`140bc10f3c7e7b03`).
- **Findings, by verified grade:** 1 critical, 6 major, 2 minor; none unsupported, no grade changed.
- **Origins:** R1 and R7 come from P1's fold (new design); R2 from P2's (new design); R5 and R6 from P6's (new design);
  R3 from P4's (local correction); R4 from P4, P5 and P12's (local corrections; on `main` already, outside phones); R8
  from P8's; R9 from P11's and the `LegalHeading` correction.
- **Approved dispositions:**
  - FIX (new design): R1 keyboard focus is focus that arrives by Tab or Shift+Tab, or that the folded button hands on
    after a key press or from keyboard focus, not focus the browser draws a ring for; focus from a tap, a click or the
    page's code never opens or holds the shell, and a swipe folds it with a tapped field focused; R3 the catalog's top
    scroll padding adds the filter bar's measured height (`onHeightChange`); R5 the top bar stays 65px at every text
    size, its controls never taller than it, and after the wordmark's text goes they narrow toward 24px.
  - FIX (local correction): R2 focus moves off Show pages whenever the bar opens while it has focus; R6 D1 separates the
    unchanged account menu from its phone target, D4 and D13 override `touchTarget`'s minimum width, D12 adds the colour
    tokens strategy's sizing section; R7 the shell's persistence limited to moves within the app's pages or within the
    sign-in pages; R8 the drawer's pages and the five pages counted; R9 `WatchlistPool` named.
  - DEFER: R4, by widening pass 2's captured errand to "Keep the filter bar's focused controls in view" (the quick row
    kept showing while keyboard focus is in it on tablets and wide screens); D13's scroll padding limited to controls in
    the page, and the Scope Boundary names the wider capture.
- **Shared causes:** the shell's focus rules, how focus arrives and what holds the shell (R1, R2, R7), recurring as a
  cause since pass 1 (F3, F4, F5; P1, P2, P12): the third look. Named to the Owner with the set; the Owner chose a
  second round (see the re-entry offer below).
  The top row's sizing (R5, R6), from P6's fold. Sustained non-convergence (most material findings from new-design folds
  and fixed by new design again) does not hold: two of seven (R1, R5).
- **Revised before round 2** (the author's check of the folds found two approved actions short, so they returned for
  approval): R1 keyboard focus becomes any focus while the latest input wasn't a pointer press (a
  tap, a click or a swipe's touch), the input tracking Chakra's components use (`@zag-js/focus-visible`) without its
  text-field exception, since arrival by Tab missed focus code returns after a key press (D9's Log, search and the
  account menu on Escape) and a screen reader's; R3 extended so the catalog page's top padding takes the measured height
  too, since scroll padding can't act at the page's top. R5's override of `touchTarget`'s minimum height named in D12
  and D13 (local).
- **Re-entry offer:** D5's focus rules needed new design at pass 1, pass 2 and round 1, one locus across three looks;
  offered re-entry at `high` for them. The Owner declined on the recommendation (the revised R1 composes an established
  input model); re-entry is to be recommended if round 2 still finds critical or major problems there.
- **Other changes with the folds:** D7 propagates R1: a field's focus neither moves nor hides the bar, which folds and
  opens by D5's rules as at any other time (in place of "nothing hides it while a field has focus"). D1's Sign in link
  takes the account control's 48px height with R6. The Unknowns' large-text check adds a 24px text size with R5.
- **Stop reason:** not converged (approved fixes to critical and major findings); round 2 approved by the Owner with the
  dispositions.

## 2026-12-16 — Design review — fix check, round 2 since pass 2

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `fd492853` (`main`) with both kept drafts copied
  in; round 1's findings and approved actions, as revised, supplied as the account; no personal files loaded. 616 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-pass2-round2.md` (`23419dfcf3d97079`, reviewed version), `prompt-draft-pass2-round2.md`
  (`29d8ad3e5a64fb08`), `report-draft-pass2-round2.md` (`869b314fa7b68c5e`).
- **Findings, by verified grade:** 3 major, 2 minor; none unsupported, no grade changed.
- **Origins:** S1 and S2 come from R1's revised fold (new design); S3 and S4 from R3's (new design); S5 from R7's (local
  correction). S1 and S3 describe behaviour on `main` the folds kept.
- **Approved dispositions:**
  - FIX (local correction): S2 the shell keeps its own record of the latest press (a pointer press, a key press other
    than a lone modifier, or focus with no press before it, as a screen reader's) and doesn't read Zag's shared tracker,
    which Chakra's Select resets to virtual on opening and mouse movement changes; S4 the measured height includes the
    filter bar's 1px border; S5 a tapped link keeps focus unless the new page moves it, as sign-in does.
  - DEFER: S1 to the captured errand, widened to release focus from a field inside the panel when it closes, with D5 and
    the Scope Boundary naming it; S3 to the responsive finish (an "_Also_" on "Fit Explore's filters to a phone
    screen"), with the Unknowns' short-landscape bullet and the Scope Boundary naming the open panel taller than the
    screen.
- **Shared causes:** the focus rules again (S1, S2), the fourth look; neither fix is new design. The catalog's top
  clearance (S3, S4), from R3's fold.
- **Re-entry offer:** the trigger agreed at round 1 fired (major findings in the focus rules); offered again with a
  recommendation to decline, since S2 corrects the rule's input and S1 is `main`'s behaviour, captured. The Owner
  declined.
- **Stop reason:** not converged (an approved fix to a major finding); round 3 approved by the Owner with the
  dispositions. After the rounds converge, a third complete pass (over the cap) is the method's default recommendation,
  to be put to the Owner then.

## 2026-12-16 — Design review — fix check, round 3 since pass 2

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `fd492853` (`main`) with both kept drafts copied
  in; round 2's findings and approved actions supplied as the account; no personal files loaded. 534 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-pass2-round3.md` (`330d8bc056abd97a`, reviewed version), `prompt-draft-pass2-round3.md`
  (`738ea2efde4825ad`), `report-draft-pass2-round3.md` (`f09d19edbe933788`).
- **Findings, by verified grade:** 1 major, 2 minor; none unsupported, no grade changed.
- **Origins:** T1 from S2's fold (local correction); T2 from S5's (local correction); T3 from S3's wording.
- **Approved dispositions:**
  - FIX (new design): T1 the focus record changes only on presses (a pointer press, or a key press other than a lone
    modifier); focus never changes it, so focus code moves after a press counts as that press and focus after a swipe as
    pointer until the next press; before any press focus counts; the virtual case goes, and the Unknowns' VoiceOver
    check notes whether VoiceOver's double-tap records a pointer press.
  - FIX (local correction): T2 focus a tap leaves never holds the shell whether or not the link survives the page
    change, and across the sign-in boundary focus starts on the page's body unless the new page moves it (`Login`); T3
    the landscape note names `CollapsibleSubNav` and `MovieCollectionLayout`.
- **Shared causes:** the focus rules (T1, T2), the fifth look; T1's fix removes a case rather than adding one.
- **Re-entry offer:** offered a third time with a recommendation to decline (the rule shrinks to the latest press
  deciding); the Owner declined. If round 4 finds a major problem in the focus rules, the recommendation is to move the
  event-level rule into the PRD, with tests, rather than patch the draft.
- **Stop reason:** not converged (an approved fix to a major finding); round 4 approved by the Owner with the
  dispositions.

## 2026-12-16 — Design review — fix check, round 4 since pass 2

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `fd492853` (`main`) with both kept drafts copied
  in; round 3's findings and approved actions supplied as the account; no personal files loaded. 486 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-pass2-round4.md` (`09c713a6c036100f`, reviewed version), `prompt-draft-pass2-round4.md`
  (`2a12db6b3d143567`), `report-draft-pass2-round4.md` (`c167b6cde17af77a`).
- **Findings, by verified grade:** 1 major, 1 minor; none unsupported, no grade changed.
- **Origins:** U1 and U2 from T1's fold (new design).
- **Approved dispositions:**
  - FIX (new design): U1 D5's focus bullet restated as outcomes (keyboard and screen-reader focus never left hidden; a
    tap's or click's focus never keeps the shell from folding, a swipe always lets it fold; folded links usable), an
    arrival rule (focus landing on a control the shell hides opens it, whatever moved it, since nothing moves focus onto
    a hidden control after a tap) and a holding rule (focus inside holds the shell unless the latest press was a pointer
    press; when the shell can't tell, it holds, the Owner's tie-break); D12 gains a component test per focus case.
  - DEFER: U1's event model (which events the shell reads for a press and for focus arriving) to the PRD, with a test
    for each case the review found.
  - FIX (local correction): U2 the account menu's focus return named as `AccountControl`'s `Menu.Root`, and `Select` as
    a symbol.
- **Other changes with the folds:** project-manager.CX's queue news, without queue numbers: the closed
  filters' inert panel and focus return as separate work expected to land first (D5, Scope Boundary, Shared with work in
  flight), and the return-page fix as planned work (Alternatives, Unknowns, Scope Boundary). The captured errand's
  approach points at D5 instead of paraphrasing the rule.
- **Shared causes:** the focus rules (U1, U2), the sixth look. Each look since pass 2 flipped one default for focus
  whose origin the page can't see; the restatement separates arrival, which needs no origin, from holding.
- **Signals:** sustained non-convergence holds for this look (its one material finding comes from T1's new-design fold,
  and its fix is new design again), beside the one-locus signal; re-entry at `high` offered with a recommendation to
  decline. The Owner declined. Trend flat (1 major, then 1).
- **Stop reason:** not converged (an approved new-design fix to a major finding); round 5 approved by the Owner with the
  dispositions.

## 2026-12-16 — Design review — fix check, round 5 since pass 2 (loop ended: re-entered)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `fd492853` (`main`) with both kept drafts copied
  in; round 4's findings and approved actions, and the approved neighbouring-work rewording, supplied as the account; no
  personal files loaded. 528 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-pass2-round5.md` (`8fcf41647b9cdd4d`, reviewed version), `prompt-draft-pass2-round5.md`
  (`165ebfbfd34b80c9`), `report-draft-pass2-round5.md` (`9b760d54ac675a42`).
- **Findings, by verified grade:** 4 major, 1 minor; none unsupported, no grade changed. V3 (TalkBack's reading cursor
  apart from input focus) is plausible but its outside sources were not checked by the author; a device check settles
  it.
- **Origins:** V1, V2, V3 and V5 come from U1's fold (new design); V4 from D13's filter-bar wording, on `main` already.
- **Author correction:** round 4's disposition said nothing on `main` moves focus onto a hidden control after a tap; it
  had covered the app's own focus calls but not the Chakra components inside the bars, and Zag's Select returns focus to
  its trigger after an outside tap (V2).
- **Approved disposition:** re-entry accepted. The loop ends as `re-entered`; V1 to V5 carry
  into the reshaping as this loop's findings, not folded.
- **Shared cause:** every look since pass 1 patched one premise never offered as a choice: hidden controls stay
  focusable and exposed, and focus reveals them, which needs the origin of focus the page often can't see (the browser's
  controls, a screen reader's reading cursor, a component's delayed focus return).
- **Signals:** sustained non-convergence (all four majors from U1's new-design fold, their fixes new design again) and
  one locus across seven looks; trend rising (1 → 1 → 4).
- **Stop reason:** re-entered. The draft stage re-enters at `high` for the shell's focus and accessibility model; Class
  confirmed Heavy (the candidate models compose existing patterns). A fresh review loop with a fresh cap follows
  readiness, with this loop's findings as context; it replaces a sixth round and an over-cap third pass.

## 2026-12-16 — Design review — pass 1 (fresh loop, after re-entry)

- **Stage:** design draft, Class Heavy, pass cap 2 (a fresh loop after the re-entry at `high`; the first loop's record
  stands above).
- **Reshaping before it:** the Owner chose hidden means hidden, with the hidden filter bar `inert` on phones only and
  the inbox entry rewritten to match; the draft's author checks (proportionality, readiness, source-grounding on `main`)
  ran before the pass.
- **Runner:** headless Codex (independent), on a disposable clone at `3af0e05a` (`main`; the closed-filters change
  still in progress, not merged), with the draft copied in and the neighbouring branches at the clone's refs (the film
  page redesign at `6fff3de2`, the film cards at `415ed835`, since moved to `9d58b2c3`); the
  first loop's findings supplied as that loop's, as context; no personal files loaded. 918 s.
- **Rubric:** assess-draft-readiness, assess-design-proportionality, design-audit (draft point) and source-grounding
  (artifact scope).
- **Kept files:** `draft-loop2-pass1.md` (`28dc96bc18412996`, reviewed version), `prompt-draft-loop2-pass1.md`
  (`af27ec8a7cd8ba36`), `report-draft-loop2-pass1.md` (`83dda6c4b38ef062`). The kept probes hold the report only; the
  geometry figures are the reviewer's Chromium model, the mechanisms the author's reading of source.
- **Findings, by verified grade:** 4 major, 3 minor; none unsupported. Two graded down from major on verification: F5
  (the rule is a class that covers the missed list, and an unwired list only closes with its panel) and F6 (a
  rationale clause overstated focus return; the rule it explains stands).
- **Approved dispositions:**
  - FIX (new design): F1 the page moving itself in answer to the shell or a dialog isn't a scroll (the top padding
    shrinking as a fold closes the advanced filters, at the end of a short result set; a dialog's iPhone scroll
    restore), held as `forceExpand` holds the filter bar, with a Chromium check; F4 toasts beside the film page's open
    pop-up follow the redesign's `noticePlacement.ts`, with the open bar added to what they clear, and where they can't
    clear both, the pop-up's controls win and a toast may sit over the bar (the Owner's choice, as recommended).
  - FIX (local correction): F2 the film grid re-measures `scrollMargin` when the padding changes, with a Chromium check;
    F3 the scroll padding replaces `FilmPanel`'s `clearOfTheBar` and `keepFocusInView` tests both edges' scroll padding;
    F5 the pop-up inventory completed (Language); F6 the focus-return sentence reworded; F7 named actors.
- **Origins:** F1 from D13's measured padding with the re-entry's focus hand-off (on `main` already for the filter bar
  alone); F2 from D13's measured padding; F3 and F4 from the redesign's newer code; F5 and F6 from the reshaped D5; F7
  from the return-page rewording and earlier text.
- **Author corrections:** the author checks grounded the draft on `main` only, while both neighbouring branches had
  moved since the draft cited them (`OPEN_SHEET_HEIGHT` gone; `FilmPanel`'s scroll margins new); every citation of
  either branch was re-grounded at its tip while verifying. The author's sweep of the bars' pop-ups used a pattern that
  could not match a bare `Select.Root`, which missed Language (F5).
- **Shared causes:** D13's measured padding moving the page under code that assumed the fixed estimate (F1, F2); work
  in flight changing under the draft (F3, F4). The focus model withstood.
- **Stop reason:** not converged (approved fixes to major findings, two of them new design); pass 2 approved by the
  Owner with the dispositions, the last under the cap.

## 2026-12-16 — Design review — pass 2 (limit reached; fresh loop)

- **Stage:** design draft, Class Heavy, pass 2 of 2 in the fresh loop.
- **Runner:** headless Codex (independent), on a disposable clone at `4cca7291` (`main`, a CI-only change past
  `3af0e05a`; the closed-filters change still unmerged), the film page redesign at `6fff3de2` and the film cards at
  `9d58b2c3`; pass 1's findings and fixes supplied as history; no personal files loaded. 852 s.
- **Rubric:** as pass 1.
- **Kept files:** `draft-loop2-pass2.md` (`aad9c55286d924b2`, reviewed version), `prompt-draft-loop2-pass2.md`
  (`01acb8bb40fc9702`), `report-draft-loop2-pass2.md` (`3f020e2d79c9a765`). The author's two Chromium probes (focus in
  a sticky header under document scroll padding against content scroll margin; blur when a focused field's container
  turns `inert`) are kept with the run's probes.
- **Findings, by verified grade:** 5 major, 2 minor; none unsupported. Two graded down from major on verification: F6
  (the redesign's own D32 already allows stacked notices to reach its menu; the draft's sentence overstated it) and F7
  (`main`'s behaviour across `BaseLayout`'s rebuild, unchanged here; D10's wording overstated it).
- **Approved dispositions,** with another full pass left to the author's judgment:
  - FIX (new design): F1 folding drops an advanced-filter edit that isn't yet valid instead of letting `YearSelector`
    clamp it on blur (a valid value waiting on its debounce applies), the Owner's choice as recommended over a focused
    field holding the shell; F2 a scroll margin on everything outside the bars, at both edges with 8px for a focus ring,
    replaces the document's scroll padding, which scrolls the page when focus enters the sticky top bar (Chromium:
    1500px to 1116px), and `keepFocusInView` reads the margin at both edges; F3 the top bar is solid while search is
    open, its field's border being 2.42:1 at 90% over black, and D4's checks add that border.
  - FIX (local correction): F4 the 8px ring room (into F2); F5 D12 carries the redesign's three checks tied to the old
    offsets; F6 D6 states D32's exception; F7 D10 states focus after a search submitted from a sign-in page.
- **Origins:** F1 from the reshaped D5's focus hand-off; F2 and F4 from D13's scroll padding (the first loop's F7 and
  R3 folds) and pass 1's F3 fold; F3 from D4's checks (the first loop's F9 fold), which never covered the search field;
  F5 from pass 1's F3 and F4 folds; F6 from pass 1's F4 fold; F7 from D10's original text.
- **Other:** project-manager.CX told that the closed filters' `inert`, in progress separately, fires
  `blur` on a focused year field the same way, applying a clamped year at every width.
- **Shared causes:** clearance and contrast around the shell (F2, F3, F4), and the redesign's code reached by the
  previous folds (F4, F5, F6). The focus model withstood again; F1 is the one finding from its hand-off.
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5.
- **Stop reason:** cap reached (pass 2 of 2). A fix check of these folds approved by the Owner with the dispositions;
  a full pass over the limit after it is left to the author's call by the Owner.

## 2026-12-16 — Design review — fix check, round 1 since pass 2 (fresh loop)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `66ae91b6` (`main`, with the closed filter
  drawer's `inert` merged as #333), the redesign at `6fff3de2` and the film cards at `9d58b2c3`, with both kept drafts
  copied in; pass 2's findings and approved actions, and the author's other changes (the merged drawer change, the
  separate unfinished-edit work), supplied as the account; no personal files loaded.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-loop2-pass2-round1.md` (`5c89062914cc8065`, reviewed version),
  `prompt-draft-loop2-pass2-round1.md` (`4fe0b203b2412b5a`), `report-draft-loop2-pass2-round1.md`
  (`f8f89897f4794ea7`).
- **Findings, by verified grade:** 3 major, 4 minor; none unsupported. One graded down from major: F4 (the redesign's
  placement lets stacked notices reach its sheet as well as its menu; carried over unchanged, the draft's sentence
  only named the menu).
- **Approved dispositions** (a fold drops every unapplied edit), with a second round:
  - FIX (new design): F2 revises pass 2's approved F1 action (mutation guard): a fold drops every unapplied edit,
    valid or not, in the year and rating fields, since applying a valid one reopens the panel
    (`useMovieCollectionState`) and resets the list to its top, opening the shell; `RatingSelector` clamps on blur as
    `YearSelector` does; D12 checks both fields with valid and invalid edits.
  - FIX (local correction): F1 the bottom room and scroll margin run from the screen's foot to the pill's top (60px, its
    12px lift, the safe-area inset) plus 8px; F3 D12 carries `legal-pages.spec.ts`'s gap and the redesign's 800×680 and
    390×844 checks, with an unknown for the film page's first screen; F4 D6's exception names the sheet; F5 the search
    border's measured ratios only; F6 Log dropped from the focus examples; F7 the Collapse button's focus guard named.
- **Origins:** F1 and F3 from pass 2's F2 and F5 folds; F2 from pass 2's F1 fold; F4 from pass 2's F6 fold; F5 and F6
  from pass 2's F3 and F2 folds' wording; F7 from the author's rewording of the landed drawer change.
- **Author corrections:** the author told project-manager.CX that `RatingSelector` has no blur
  handler (a truncated search); corrected soon after, with Q151 held until the Owner's ruling was relayed.
  The fix check's account carried the author's Chromium probe result, which source-grounding treats as a
  separation failure; later accounts leave the author's own results out.
- **Other:** project-manager.CX queued Q151 for the unfinished-edit rule at every width; the relay carried the Owner's
  first ruling, then the revision.
- **Shared causes:** the clearance geometry (F1, F3) and the unfinished-edit rule (F2), both from pass 2's folds.
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5; round 1: 3.
- **Stop reason:** not converged (approved fixes to major findings); round 2 approved by the Owner with the
  dispositions.

## 2026-12-16 — Design review — fix check, round 2 since pass 2 (fresh loop)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `66ae91b6` (`main`), the redesign at `a6c91e42`
  (moved since round 1: the order in which notices give things up in short windows) and the film cards at `9d58b2c3`,
  with both kept drafts copied in; round 1's findings and approved actions, and the author's other changes, supplied as
  the account, without the author's own probe results; no personal files loaded.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-loop2-pass2-round2.md` (`2c79ee9b552d6f80`, reviewed version),
  `prompt-draft-loop2-pass2-round2.md` (`8dff5f385cbb5035`), `report-draft-loop2-pass2-round2.md`
  (`d457812e4391efbc`).
- **Findings, by verified grade:** 3 major, 2 minor; none unsupported. One graded down from major: the single-notice
  case (the redesign's own rule, which its PRD names after `a6c91e42`; the draft restated its exception narrowly).
- **Trend reading:** sustained non-convergence. Two causes each produced a major in three looks (pass 2, round 1,
  round 2): unfinished filter edits on a fold (pass 2 F1, round 1 F2, round 2's discard order) and tests bounded by
  the old offsets (pass 2 F5, round 1 F3, round 2's `phone-width.spec.ts`). Per-site repairs had not closed either;
  the design question each raises was put to the Owner before another round, with the boundary move for the first and
  the rule form for the second.
- **Approved dispositions** (as revised with project-manager.CX's input):
  - FIX (new design): the bottom bar joins the redesign's notice order at the top bar's rank (a toast gives up its gap
    before covering either bar, and a bar before the opener or the controls), and D6 no longer restates the
    redesign's exceptions; the unfinished-edit mechanism leaves the draft: the page-made close in #336 stays as merged,
    and the separate work queued after it (a typed value cancelled by a re-render) gains one panel-level discard,
    called by the page's own close and by the fold before focus leaves the panel, while D5 keeps the outcomes.
  - FIX (local correction): D12 states the rule (below `lg`, checks that a page control can be seen or reached measure
    against the open bars), lists the known instances with `phone-width.spec.ts`'s film button added, and leaves the
    sweep on `main` after both branches merge to the PRD's task list; the single-notice case closes by D6's deletion;
    "would reopen" becomes "could reopen" (a completed decade becomes a preset).
- **Origins:** the notice rank from pass 1's F4 fold; the discard order from round 1's F2 fold; the missed spec from
  round 1's F3 fold; the single-notice case from the redesign moving; the reopen wording from round 1's F2 fold.
- **Author corrections:** the author told the Owner the draft's notice text still held after the
  redesign moved, though its PRD diff named the single-notice case.
- **Other:** project-manager.CX told the facts Q151's build needed (text reset, a left field's pending edit, the fold's
  order); #336 already covered the first. It proposed keeping #336 and widening Q152; the Owner
  approved. #336 merged (`6a2fcb68`); the Success signal now
  bounds the toast promise by D6, a propagation of the notice rank.
- **Shared causes:** unfinished edits and tests bounded by the old offsets (both recurring), and notices against the
  redesign.
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5; round 1: 3; round 2: 3.
- **Stop reason:** not converged (approved fixes to major findings); round 3 approved by the Owner with the
  dispositions.

## 2026-12-17 — Design review — fix check, round 3 since pass 2 (fresh loop)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `6a2fcb68` (`main`, with #336's page-made close
  merged), the redesign at `a6c91e42` and the film cards at `fe878038`, with both kept drafts copied in; round 2's
  findings and approved actions, and the author's other changes, supplied as the account, without author probe
  results; no personal files loaded.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-loop2-pass2-round3.md` (`b117add4e4f31df4`, reviewed version),
  `prompt-draft-loop2-pass2-round3.md` (`8214d1818e81d6b5`), `report-draft-loop2-pass2-round3.md`
  (`bfe7d7156c08af07`).
- **Findings, by verified grade:** 0 major, 2 minor; none unsupported. One graded down from major: the Success
  signal's toast promise (priority notices at 81px over the open filter row, and a stack of 13 or more routine notices
  taller than the room between the bars, both as on `main`; D6 and D13 place them explicitly, and only the summary
  sentence overreached).
- **Approved dispositions** (with the minor grade stated), and a third pass:
  - FIX (local correction): the Success signal promises what D6 places for routine toasts and keeps priority toasts
    where they are, as on `main`, which D13 now says; D5, D12 and the Scope Boundary say reopened fields show what they
    showed before the edit (the 2020s preset applies 2029 and the field shows the current year).
- **Origins:** the toast promise from the Success signal's earlier wording, reached by round 2's bounding clause; the
  reopened-field wording from round 2's F2 fold.
- **Shared causes:** none new; the two recurring causes produced no finding.
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5; round 1: 3; round 2: 3; round 3: 0. The rounds
  converged.
- **Stop reason:** converged (minor findings only). A full pass over the limit approved with the dispositions (the
  Owner first left it to the author, then asked for it), since pass 2 found major
  findings and the folds since rewrote D5, D6, D12 and parts of D13.

## 2026-12-17 — Design review — pass 3 (over limit; fresh loop)

- **Stage:** design draft, Class Heavy, pass 3 past the cap of 2, approved by the Owner.
- **Runner:** headless Codex (independent), on a disposable clone at `6a2fcb68` (`main`), the redesign at `852334e7`
  (moved since round 3: a pop-up that holds the page makes covering the top bar cost notices nothing, which the brief
  stated) and the film cards at `fe878038`; this loop's findings and fixes supplied as history, without author probe
  results; no personal files loaded. 801 s.
- **Rubric:** assess-draft-readiness, assess-design-proportionality, design-audit at the draft point, source-grounding
  at `artifact` scope.
- **Kept files:** `draft-loop2-pass3.md` (`edb9266cca60559d`, reviewed version), `prompt-draft-loop2-pass3.md`
  (`5de91935cf4f0b3e`), `report-draft-loop2-pass3.md` (`180f109fe77c7e30`).
- **Findings, by verified grade:** 2 major, 1 minor; none unsupported. One graded down from critical: Tab clearance
  with Explore's advanced filters open on a phone (the reviewer's Chromium reconstruction put the open filter bar's
  foot at about y=558 at 360×800, leaving about 170px under the pill's top for a 246px card; the bar's purpose holds and
  the failure is confined to that state, which a fold past 200px ends; not measured in the live app).
- **Approved dispositions:**
  - FIX (new design): the Tab clearance is bounded while the advanced filters are open, nothing giving way for it here
    (folding the bar frees too little); the Unknowns name the open filters on a phone held upright; D12's Tab checks
    run with the filters closed; fitting the filters stays the responsive finish's.
  - FIX (local correction): behind a pop-up that holds the page, both bars cost notices nothing, as the redesign has
    it, and the bars stay under dialogs and their backdrops; Android's guard is touch exploration, usually on with
    TalkBack.
- **Origins:** the open-filters clearance from the Success signal's Tab promise (pass 2's F2 fold made it measurable
  with the filter bar's height); the modal case from the redesign moving; the Android wording from the first loop's
  research.
- **Shared causes:** clearance around the shell and notices against the redesign, both named before; no new class.
- **Trend:** critical and major findings by complete pass, pass 1: 4; pass 2: 5 (fix checks 3, 3, 0); pass 3: 2.
  Converging.
- **Stop reason:** not converged (approved fixes to major findings); a fix check approved with the dispositions.

## 2026-12-17 — Design review — fix check, round 1 since pass 3 (fresh loop)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `6a2fcb68` (`main`), the redesign at `852334e7`
  and the film cards at `0079bc79`, with both kept drafts copied in; pass 3's findings and approved actions supplied as
  the account; no personal files loaded. 409 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-loop2-pass3-round1.md` (`786930ba3ded5736`, reviewed version),
  `prompt-draft-loop2-pass3-round1.md` (`0c26703f87f5e63c`), `report-draft-loop2-pass3-round1.md`
  (`1a565f1e23a8a3b6`).
- **Findings, by verified grade:** 1 major, 1 minor; none unsupported. On verification the major ran wider than its
  title (the open-filters exception reached only part of the draft): the misfit isn't tied to the open filters, since
  on Explore on a phone on its side the margins (125px and 80px) leave 185px of a 390px screen against a poster link of
  at least 207px.
- **Trend reading, with a correction:** clearance around the shell produced a major in pass 2, round 1 since pass 2,
  pass 3 and this round, so it already met the three-look rule at pass 3, whose entry above reads "Converging"; the
  reading there should have been sustained non-convergence for this cause. This round's finding comes from pass 3's
  new-design fold and needs new design again; the return to shaping for the locus was offered, with a recommendation
  to settle it in place, and the design question put to the Owner.
- **Approved dispositions** (a control reached by Tab is never entirely hidden), with a second round:
  - FIX (new design): D13 states one rule keyed to fit: the margins clear both bars wherever the room between them
    holds the control; where it can't, a control reached by Tab is never entirely hidden (WCAG 2.4.11), with no added
    mechanism, the browser deciding which part shows; D6, D12 (a short-window check), the Success signal (for Tab only)
    and the Safari note point to it. The re-entry offer was declined in favour of settling here.
  - FIX (local correction): the poster link is 246px and the card 274px; the modelled room figures are dropped.
- **Origins:** the major from pass 3's F1 fold (the open-filters exception) and the Success signal's Tab promise; the
  minor from the same fold's measurement.
- **Shared causes:** clearance around the shell (recurring across four looks; the rule keyed to fit answers it).
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5 (fix checks 3, 3, 0); pass 3: 2 (fix check 1).
- **Stop reason:** not converged (approved fix to a major finding); round 2 approved by the Owner with the
  dispositions.

## 2026-12-17 — Design review — fix check, round 2 since pass 3 (fresh loop)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `6a2fcb68` (`main`), the redesign at `852334e7`
  and the film cards at `0079bc79`, with both kept drafts copied in; the previous round's findings and approved actions
  supplied as the account; no personal files loaded. 463 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-loop2-pass3-round2.md` (`a0b1a0fab17f5b35`, reviewed version),
  `prompt-draft-loop2-pass3-round2.md` (`92cde3a642c5a7cc`), `report-draft-loop2-pass3-round2.md`
  (`fcf664900730350a`). The author's Chromium probe of the fit rule is kept with the run's probes.
- **Findings, by verified grade:** 2 major, 2 minor; none unsupported. The author's probe swept starting scroll
  positions: wherever the bars and margins leave any room, Tab never left a control entirely hidden; where they leave
  none (the open advanced filters on a short screen, which open on arrival with an advanced filter in the address),
  the control was entirely hidden, and equally so with `main`'s settings (no pill, no margins).
- **Trend reading:** sustained non-convergence, stricter form: clearance around the shell has a major in five looks
  (pass 2 through this round), and a new-design fold here drew a major needing new design again twice running. The
  previous round's recommendation to settle in place did not hold; the boundary was offered beside a fold made by
  focus and the return to shaping.
- **Author corrections:** the previous report and the draft's Unknowns said a fold wouldn't free enough room with the
  filters open, counting only the pill; a fold closes the filters and slides both bars away. The previous round's
  option C was weighed against that misstated cost; corrected in this report and the draft.
- **Approved dispositions:**
  - FIX (new design, a boundary): where the open advanced filters leave no room between the bars, a control reached by
    Tab behind them can be entirely hidden, as on `main`, and that state is the filters' responsive finish's (D13, the
    Unknowns, the Scope Boundary); the never-entirely-hidden rule holds wherever the bars leave room.
  - FIX (local correction): the Chromium edge example deleted and D12's check naming no edge; D13's worked arithmetic
    removed; 246px sourced to `cardLayout` and `MovieCard` on the film cards' branch at 360px; the fold's effect
    corrected in the Unknowns.
- **Origins:** both majors from the previous round's new-design fold (the fit rule and its example); the minors from
  the same fold's figures.
- **Shared causes:** clearance around the shell (five looks; the boundary hands its remaining state to the filter-fit
  work).
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5 (fix checks 3, 3, 0); pass 3: 2 (fix checks 1, 2).
- **Stop reason:** not converged (approved fixes to major findings); round 3 approved by the Owner with the
  dispositions.

## 2026-12-17 — Design review — fix check, round 3 since pass 3 (fresh loop)

- **Stage:** design draft, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `6a2fcb68` (`main`), the redesign at `852334e7`
  and the film cards at `0079bc79`, with both kept drafts copied in; the previous round's findings and approved actions
  supplied as the account; no personal files loaded. 405 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `draft-loop2-pass3-round3.md` (`a242663326050a5e`, reviewed version),
  `prompt-draft-loop2-pass3-round3.md` (`0f72faf24326ecde`), `report-draft-loop2-pass3-round3.md`
  (`b788dfb130d3687a`).
- **Findings, by verified grade:** 0 major, 2 minor; none unsupported. One graded down from major: the boundary's
  threshold (4px between the bars, less than the ring's 8px at each edge, left a link entirely hidden; the approved
  boundary gives the open filters' no-usable-room state to their responsive finish, and only where it starts was
  misstated; the author's previous probe shows the same threshold). Convergence rests on that grade, which the Owner
  approved knowing so.
- **Approved dispositions** (later planning stages can absorb some of this):
  - FIX (local correction): the boundary applies where the room between the bars is no more than the ring's 8px at each
    edge (D13, D6, D12, the Success signal, the Scope Boundary); the auto-open is qualified by a saved close for the
    same filters in the session (`advancedPanelOverride`).
- **Origins:** both from the previous round's boundary fold.
- **Trend:** critical and major findings, pass 1: 4; pass 2: 5 (fix checks 3, 3, 0); pass 3: 2 (fix checks 1, 2, 0).
- **Stop reason:** Owner-accepted. The rounds converged on the minor grade; the engineering default was a fourth
  complete pass, since pass 3 found two majors. The author recommended stopping (every finding since pass 3 sat in
  focus clearance, now bounded and checked over three rounds; the rest of pass 3's reading held); the Owner stopped,
  accepting that a further pass would likely find more, and that later planning stages absorb some of it. The sustained
  non-convergence signal at the clearance locus was answered by the boundary, not by the design holding.

## 2026-12-21 — PRD review — pass 1

- **Stage:** PRD (`prd-phone-bottom-bar.md`), form detailed, Class Heavy, pass cap 2. A new loop; the ended design
  loop's findings were supplied as context, without their fixes.
- **Runner:** headless Codex (independent), on a disposable clone at `86a4e729` (the work branch with `main` merged in)
  with the uncommitted PRD copied in; no personal files supplied or loaded. 1,120 s.
- **Rubric:** assess-design-proportionality, design-audit (spec point), spec-review at full depth with source-grounding
  (artifact scope), and the draft against the PRD.
- **Kept files:** `prd-pass1.md` (`1bc342e92e7b0c03`, reviewed version), `prompt-prd-pass1.md` (`fdc8db49cf220e41`),
  `report-prd-pass1.md` (`a7fad773b44a0e9e`).
- **Findings, by verified grade:** 7 major, 5 minor, none unsupported. Reviewer grades changed on verification: F3 from
  critical to major (closing the filters brings the bar back, and focus reaches the covered links only by an unusual
  path); F8 from major to minor (cosmetic); F9 from major to minor (a development page only).
- **Approved dispositions:**
  - FIX (new design): F1 back to top isn't shown while the advanced filters are open in a narrow window (R26, D20);
    F2 a window that becomes a phone's starts with the whole shell open (R13, R16, D10).
  - FIX (local correction): F3 covered links stated as a limit, with goals 1 and 4 and a user story narrowed; F4 both
    bars count at their open positions and browser checks take the top bar's height token; F5 the focus hold limited to
    the filter bar's row; F6 the draft's dropped checks restored; F7 ADR dispositions for the foot's room, back to top
    and the discard before a fold; F8 the Safari check compares a blurred and a solid bar; F9 the development pages'
    section jumps left out of the margin rule; F10 the notices' 64px and 16px; F11 the sign-in return's actors named;
    F12 ADR text left out of the document search.
- **Origins:** the original PRD for all twelve. F1 and F3 follow from its own additions to the draft (the back-to-top
  button's place, the bar's place under the filter bar); F6, F7 and part of F8 are draft content it had dropped.
- **Shared causes:** open filters in a short window (F1, F3); draft content lost in the PRD's rewording (F6, F7, F8).
- **Author fold-grounding corrections:** the report to the Owner said open filters cover the whole bar on a sideways
  iPhone. Measured, they cover all but its last 19px at 750×340, and all of it at 375×553; the PRD states the measured
  figures. The disposition is unchanged.
- **Stop reason:** not converged (approved fixes to major findings).

## 2026-12-21 — PRD review — fix check, round 1 since pass 1

- **Stage:** PRD, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `86a4e729` with the current PRD and pass 1's
  reviewed version copied in; pass 1's findings and approved actions, and the author's corrections, supplied as the
  account; no personal files loaded. 440 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `prd-pass1-round1.md` (`ad5b449836bf4167`, reviewed version), `prompt-prd-pass1-round1.md`
  (`32ef769db9c2fbb2`), `report-prd-pass1-round1.md` (`6ea485d524c2ef69`).
- **Findings, by verified grade:** 1 major, 6 minor, none unsupported. One graded down from major: F2, one explanatory
  sentence beside rules that are right.
- **Approved dispositions:**
  - FIX (new design): F1 on a phone, focus reaching one of the bar's links closes the open filters (R20, D20, R29,
    criterion 5), in place of pass 1's stated limit. A probe with a stand-in bar over the running site showed one
    Shift+Tab reaching a wholly hidden link at 375×553 and 320×256; forward Tab closed the filters first.
  - FIX (local correction): F2 what each way of closing the filters leaves; F3 the measured heights given their state,
    as examples; F4 the archive left out of the document search; F5 `Register` and `ForgotPassword` named; F6 the
    notices' spacing named by its token.
  - DEFER: F7 the theme debug page's section jumps land under its own header (inbox capture).
- **Origins:** F1 to F3 and F6 from pass 1's folds; F4 and F5 from pass 1's folds, incomplete; F7 older than this work.
- **Shared causes:** open filters over the bar in a short window (pass 1's F1 and F3, and F1 and F2 here), its second
  look.
- **Trend:** critical and major findings, pass 1: 7 → 1.

## 2026-12-21 — PRD review — fix check, round 2 since pass 1

- **Stage:** PRD, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `86a4e729` with the current PRD and the version
  round 1 reviewed copied in; round 1's findings and approved actions supplied as the account; no personal files
  loaded. 328 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `prd-pass1-round2.md` (`f37ac58900c319c2`, reviewed version), `prompt-prd-pass1-round2.md`
  (`4545b8e709b54ff2`), `report-prd-pass1-round2.md` (`43b3b68718cb91d6`).
- **Findings, by verified grade:** 1 major, 3 minor, none unsupported. Two graded down from major: F2 (a press on a bar
  link leaves the page, and the site already applies the edit then) and F3 (either outcome is harmless).
- **Approved dispositions:**
  - FIX (new design): F1 to F3, one change. Round 1's rule that focus on the bar closes the filters is removed; on a
    phone the bar's links are `inert` while the open filters cover them (R18, D20). Chosen over hiding the bar whenever
    the filters are open and over accepting a stated limit. A probe with a stand-in bar over the running site showed
    one Shift+Tab passing over the covered links at 375×553, 750×340 and 320×256.
  - FIX (local correction): F4 R24 points to the measured case.
- **Origins:** F1 to F3 from round 1's new-design fold; F4 from its F3, incomplete.
- **Shared causes:** open filters over the bar in a short window, its third look. The Owner decided the design question
  with these dispositions, and declined a return to the draft stage as recommended; its looks count afresh from here.
- **Trend:** critical and major findings, pass 1: 7 → 1 → 1. Sustained non-convergence at that one cause.

## 2026-12-21 — PRD review — fix check, round 3 since pass 1

- **Stage:** PRD, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `86a4e729` with the current PRD and the version
  round 2 reviewed copied in; round 2's findings and approved actions supplied as the account; no personal files
  loaded. 304 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `prd-pass1-round3.md` (`7a2784842e04a898`, reviewed version), `prompt-prd-pass1-round3.md`
  (`f0fbc261d1f8756b`), `report-prd-pass1-round3.md` (`4ae0653c347181ce`).
- **Findings, by verified grade:** 0 major, 3 minor, none unsupported. Two graded down from major: F1 (a link can have
  focus unseen for at most the filters' 220 ms close, and the PRD's fold already counts a part as shown from the moment
  it starts to show) and F2 (background to a decision; nothing is built from it).
- **Approved dispositions,** with a second pass:
  - FIX (local correction): F1 the links come back as the filters start to close (R18); F2 the remembered close bounded
    to what the tab still remembers (D20); F3 a field left behind may have applied its edit (D20).
- **Origins:** all three from round 2's new-design fold.
- **Trend:** critical and major findings, pass 1: 7 → 1 → 1 → 0.
- **Stop reason:** the rounds converged. Pass 2, the last within the limit, approved by the Owner with the dispositions.

## 2026-12-21 — PRD review — pass 2 (limit reached)

- **Stage:** PRD, form detailed, Class Heavy, pass 2 of 2.
- **Runner:** headless Codex (independent), on a disposable clone at `86a4e729` with the uncommitted PRD copied in; this
  loop's findings and fixes, and the ended design loop's findings, supplied as history; no personal files loaded. 864 s.
- **Rubric:** as pass 1.
- **Kept files:** `prd-pass2.md` (`52775aecc099a4e5`, reviewed version), `prompt-prd-pass2.md` (`40b02335b8036683`),
  `report-prd-pass2.md` (`bd1b5412c9767a81`).
- **Findings, by verified grade:** 2 major, 7 minor, none unsupported. Four graded down from major: F3 (Firefox leaves
  part of a control under a bar and never hides one), F4 and F5 (their triggers) and F6 (two success criteria already
  hold most of it).
- **Approved dispositions:**
  - FIX (local correction): F1 phone search's Close button is the bar's 48px, and its field and inner button are stated
    exceptions (R6, R8, R11, § 7, D24); F2 the unreachable end-of-list case removed (R17, R29, criterion 6); F3
    Firefox's focus behaviour stated as a third limit (R23, § 6, R30, criterion 8); F4 the Language list and genre
    picker count only while the filters are open (R15); F6 the footer's, notices' and back to top's places added to the
    phone spec (R29); F7 what leaving a filter field applies (R20, D8); F8 section headings at least 8px below the bar
    (R23, R30); F9 today's drawer described accurately (§ 1).
  - REJECT: F5 won't fix: back to top meets the filter row only in windows about 150px to 245px tall; an unusual window,
    shorter than any phone measured, and a mistaken tap only scrolls to the top.
- **Author's probes for this pass:** the running site for F2, F4, F5 and F8; Firefox and Playwright's WebKit for F3.
- **Origins:** F2 and F7 from this loop's folds; F1, F3 to F6, F8 and F9 from the original PRD.
- **Shared causes:** none named across the two majors.
- **Trend:** critical and major findings, pass 1: 7 → 1 → 1 → 0; pass 2: 2. Converging.
- **Stop reason:** cap-exhausted; every fix is a local correction. The Owner approved a fix check, with no third pass
  recommended.

## 2026-12-21 — PRD review — fix check, round 1 since pass 2

- **Stage:** PRD, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `86a4e729` with the current PRD and the version
  pass 2 reviewed copied in; pass 2's findings and approved actions supplied as the account; no personal files loaded.
  482 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `prd-pass2-round1.md` (`af5fabb139e2f54e`, reviewed version), `prompt-prd-pass2-round1.md`
  (`ed32e1d9f471e858`), `report-prd-pass2-round1.md` (`bbbc2974d2738f65`).
- **Findings, by verified grade:** 0 major, 3 minor, 1 unsupported. Graded down from major: F1 (a wide window with
  no films, and the filter bar showing near the top is harmless) and F3 (outside this change, already captured). F4,
  graded major, unsupported: in the reviewer's own case, the site's footer at 800×680 in Firefox with a stand-in pill
  and the planned margins, 64 Tab presses left no control hidden (the least shown, 12 of 18px).
- **Approved dispositions:**
  - FIX (local correction): F1 R17's figure corrected to 214px with the filters closed, and the wide window's nearer
    end stated, where the filter bar shows by R14 (R17); F2 the search field's own button is 36px at the default text
    size (R11).
  - DEFERRED: F3 the search field's focus border changes by less than 3:1, as every text field's does under ADR-015;
    already in the inbox as "Make a field's keyboard focus change its border clearly enough".
  - REJECT: F4 won't fix: Firefox scrolled every control that was mostly hidden in the reviewer's own case.
- **Author's probes for this round:** the running site for F1; Firefox, on the site's footer, for F4.
- **Origins:** F1 from pass 2's F2 fold, which carried a figure measured with the filters open; F2 from pass 2's F1
  fold; F3 from the original PRD's stance on search; F4 from pass 2's F3 fold.
- **Trend:** critical and major findings, pass 1: 7 → 1 → 1 → 0; pass 2: 2 → 0. Converged.
- **Stop reason:** converged; the Owner approved stopping with these dispositions, with no further fix check.
- **Post-settle reread:** spec-review's coherence slice over the settled PRD found R17's lead ("don't change the
  state") at odds with F1's wide-window clause. Corrected before the closing stop, and shown to the Owner there: the
  pull doesn't count as a turn upward and R14's 200px still holds where it stops; a dialog's pin isn't read at all;
  D11 says such a move is told apart by where it ends. Markdown lint passes; 667 lines.

## 2026-12-21 — Task-list review — pass 1

- **Stage:** task list (`tasks-phone-bottom-bar.md`), Class Heavy, pass cap 2.
- **Runner:** headless Codex (independent), on a disposable clone at `40ddcc75` with the uncommitted task list copied
  in; no personal files supplied or loaded. 1026 s.
- **Rubric:** task-audit at full depth with source-grounding at artifact scope; executability; coverage against the PRD;
  the repository's task-list rules.
- **Kept files:** `tasks-pass1.md` (`60d7ab0cef9c8d48`, reviewed version), `prompt-tasks-pass1.md`
  (`3972d811e4872e10`), `report-tasks-pass1.md` (`704f27be63e4055a`).
- **Findings, by verified grade:** 9 major, 11 minor, none unsupported. Reviewer grades lowered from major to minor on
  verification: F10 (an unusual window change), F12 (the way used before, an IP address, already works), F13 (the
  button is the obvious reporter), F15 (component tests already check the address), F16 (today's layers already put the
  suggestions on top), F17 (most specs should need little).
- **Approved dispositions** (every finding's origin is the original task list):
  - FIX (new design): F6 the filter bar registers with the shell as it mounts and clears as it unmounts; F13 back to top
    reports whether it shows to a store the notices read.
  - FIX (local correction): F1 component tests render narrow parts without their `lg` box, and narrow styles are checked
    in a browser; F2 the "Sort by" list left out of the scroll-margin rule; F3 `expectInsideViewport` keeps the window's
    edges, and the film page's button gets its own check; F4 the hand check's focus moves completed; F5 browser checks
    written before the code they cover, and the two spec audits moved ahead of the bar and the fold; F7 the open
    filters' height and opacity change at once with reduced motion; F8 the missing browser cases added; F9
    `card-layout`, `card-touch` and `card-placeholder` join `list-order` in WebKit and Firefox; F10 what holds the shell
    is named; F11 the card menu note corrected; F12 the IP address stated; F14 the search field's 36px button excepted;
    F15 what the dropped-edit check looks at; F16 titles long enough to reach the bar; F17 each audit in three groups;
    F18 full paths for the overlap check; F19 "one percentage point less"; F20 an outcome each for 2.6 and 3.8.
- **Shared causes:** browser checks that came too late or proved too little (F1, F5, F8, F15 to F17); lists written as
  complete that weren't (F2 to F4, F9, F18); the shell's contract with the parts around it never stated (F6, F10, F13).
- **Corrections while landing them:** F2's keyboard check in a short window could never fail: the list's ten options
  take about 330px of a list that scrolls past 384px, so it doesn't scroll. The options' computed margin is checked
  instead. F2 would grade minor on that evidence.
- **Author's probes for this pass:** jsdom hides the narrow row whatever width is mocked (F1); a DevTools session makes
  Chromium report reduced transparency (F8).
- **Stop reason:** not converged; the Owner approved a fix check.

## 2026-12-21 — Task-list review — fix check, round 1 since pass 1

- **Stage:** task list, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `40ddcc75` with the current task list, the version
  pass 1 reviewed and pass 1's report copied in; pass 1's approved actions supplied as the account; no personal files
  loaded. 508 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `tasks-pass1-round1.md` (`0cd3c47de458e4df`, reviewed version),
  `prompt-tasks-pass1-round1.md` (`4909c61350d8591a`), `report-tasks-pass1-round1.md`
  (`4bd7bb2d93991167`).
- **Findings, by verified grade:** 3 major, 7 minor, none unsupported. Graded down from major: F4 (today's notices
  already use CSS lengths, and the pop-up is measured again on every resize), F5 (component tests cover it, and 3.8
  compares the cases with R29) and F6 (component tests cover the choice of button).
- **Approved dispositions:**
  - FIX (local correction): F1 the bar's room comes before the bar (2.3), the scroll-margin rule and the margins it
    replaces are one step (1.3), so are the fold's state and drawing (3.2), and 2.4 marks its checks where they pass; F2
    the shell observes the narrow row and looks the account button up each time; F3 the audits hold only the page's own
    controls to the bar's edge; F4 usual notice places are CSS lengths, and the bar is measured only beside the film
    page's pop-up; F5 the reopened filters' values added to the browser cases; F6 Log's focus across 1024px, and the
    folded button's, checked in a browser; F7 every pop-up drawn inside the page left out of the scroll-margin rule; F8
    the rating stars added to the hand check; F9 the certificate stated; F10 2.6's goal corrected.
- **Also landed, as approved with them:** tasks 4.1 and 4.2: an agent runs the Android list on an emulator without a
  screen, and the Owner runs the iPhone's list and judges TalkBack from a recording.
- **Origins:** F1 from the original list and pass 1's F5 fold; F2 from pass 1's F10 fold; F3 from its F3 and F17 folds;
  F4 from its F13 fold; F5 from its F15 fold; F6 from its F1 fold; F7 from its F2 fold; F8 from its F4 fold; F9 from
  its F12 fold; F10 from its F20 fold.
- **Shared causes:** a fix made in one place and not carried to its siblings (F1 to F3, F5 to F7).
- **Trend:** critical and major findings, pass 1: 9 → 3.
- **Stop reason:** not converged; the Owner approved round 2.

## 2026-12-21 — Task-list review — fix check, round 2 since pass 1

- **Stage:** task list, Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `40ddcc75` with the current task list, the version
  round 1 reviewed and its report copied in; round 1's approved actions supplied as the account; no personal files
  loaded. 481 s.
- **Rubric:** as round 1.
- **Kept files:** `tasks-pass1-round2.md` (`c939f440ccc703fb`, reviewed version),
  `prompt-tasks-pass1-round2.md` (`7656af533c90b972`), `report-tasks-pass1-round2.md`
  (`b081144eddb43560`).
- **Findings, by verified grade:** 0 major, 5 minor. Graded down from major: F1 (only spare space at the footer for one
  step) and F2, supported in part: the wording was open, but the sign-up page's error message scrolls with the page and
  should take the margin, against the reviewer's reading.
- **Approved dispositions:**
  - FIX (local correction): F1 the bar and the room for it are one step (2.3); F2 the scroll-margin rule skips what is
    attached to a control, and layers that scroll with the page keep it; F3 the notice's resize check runs with no
    pop-up open and back to top not showing; F4 the edited fields start with an applied value; F5 why the old margins
    can win over the page's rule.
- **Origins:** all five from round 1's folds: F1 its F1, F2 and F5 its F7 and F1, F3 its F4, F4 its F5.
- **Trend:** critical and major findings, pass 1: 9 → 3 → 0.
- **Stop reason:** the rounds since pass 1 converged. The Owner approved pass 2, with no third fix check.

## 2026-12-21 — Task-list review — pass 2 (limit reached)

- **Stage:** task list, Class Heavy, pass cap 2.
- **Runner:** headless Codex (independent), on a disposable clone at `40ddcc75` with the current task list copied in;
  the findings and fixes of pass 1 and its two fix checks supplied as history; no personal files loaded. 1102 s.
- **Rubric:** as pass 1.
- **Kept files:** `tasks-pass2.md` (`2e8a72320c535d40`, reviewed version), `prompt-tasks-pass2.md`
  (`f58ce22e9d2f57ec`), `report-tasks-pass2.md` (`bf0b9883ff4d2979`).
- **Findings, by verified grade:** 3 major, 6 minor, 1 unsupported. Graded down from major: F4 (whoever writes the test
  finds out at once, and a browser check covers it), F5 (keyboard focus, then a scroll, and a short window for the
  bottom bar), F6 (documents) and F7 (fails at once, and plainly).
- **Approved dispositions:**
  - FIX (local correction): F1 the three Log specs join the first audit and `phone-width` the second; F2 back to top
    ignores the page's movement while a dialog holds it; F3 the pill's height and clearance are layout tokens, by
    ADR-007, in place of a constants file, and the PRD's § 7 says four new tokens, not two; F4 the shell's context
    comes before the grid test, whose helper learns to place the grid; F5 the list skip link drops to the page's layer;
    F6 the component styling strategy and the layout debug page take the new tokens; F7 the allowed hosts repeat the
    defaults; F8 the pill's width, centering and equal links stated and checked; F9 4.1 and 4.2 split by who does the
    work and when.
  - REJECT: F10 ADR-068 is reserved for this work in the project's shared list, and `main` stops at ADR-067.
- **Corrections while landing them:** the notes said a script can't work out `env()` from a custom property. Chromium
  resolves it and returns the whole `calc()`, so the note now says that. The bar's box is still what is read.
- **Origins:** F2 to F5, F8 and F9 from the original list; F1 from pass 1's F5 and F17 folds; F6 and F7 from the
  original list; F10 none.
- **Shared causes:** none new. F1 is another instance of a rule not carried to every place it governs, named at pass
  1's first fix check.
- **Trend:** critical and major findings, pass 1: 9 → 3 → 0; pass 2: 3.
- **Stop reason:** cap-exhausted; every fix is a local correction. The Owner approved a fix check, with no third pass
  recommended.

## 2026-12-21 — Task-list review — fix check, round 1 since pass 2

- **Stage:** task list, and the PRD's § 7 sentence changed with it; Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `40ddcc75` with the current task list and PRD, the
  version pass 2 reviewed and its report copied in; pass 2's approved actions supplied as the account; no personal
  files loaded. 392 s.
- **Rubric:** closure, behavioural grounding (source-grounding at `fold` scope), propagation and completeness, new
  failure.
- **Kept files:** `tasks-pass2-round1.md` (`630694de95474b7f`) and `prd-tasks-pass2-round1.md`
  (`543fb0bbffff609f`), reviewed versions; `prompt-tasks-pass2-round1.md`
  (`df19a00fb253b483`); `report-tasks-pass2-round1.md` (`e894fd148ea81868`).
- **Findings, by verified grade:** 0 major, 3 minor. Graded down from major: F1 (the spec is in the audit already and
  would fail visibly) and F2 (only on the fallback path).
- **Approved dispositions:**
  - FIX (local correction): F1 the second audit looks for the bottom bar's links too (3.1); F2 who runs, judges and
    records Android's list if it falls back to the Owner's laptop (4.2); F3 the layout debug page shows the filter bar's
    level and the pill's sizes (2.3).
- **Origins:** F1 from pass 2's F1 fold, F2 from its F9 fold, F3 from its F6 fold.
- **Trend:** critical and major findings, pass 1: 9 → 3 → 0; pass 2: 3 → 0. Converged.
- **Stop reason:** converged; the Owner approved the commit with these dispositions, with no further fix check.
- **Post-settle reread:** the whole list, before the closing ask, with nothing else to change.

## 2026-12-22 — Amendment review — pass 1

- **Stage:** the six PRD amendments of 2026-12-22, with the task list, ADR-068 and the documents that carry them; Class
  Heavy, pass cap 2.
- **Runner:** headless Codex (independent), on a disposable clone at `9b3b6ad8`; the PRD before the amendments is at
  `14803447`; no personal files loaded. 768 s.
- **Rubric:** design-audit, spec-review, source-grounding and task-audit, over what the amendments changed.
- **Kept files:** `prd-amendment-pass1.md` (`8f4ed64a1a4a8601`, reviewed version), `prompt-amendment-pass1.md`
  (`235601019bafb9d3`), `report-amendment-pass1.md` (`373b1f8fe316c81a`).
- **Findings, by verified grade:** 3 major, 7 minor. Graded down from major: F2 (documents; the code is right), F3 (a
  tap in the moment between signing in and leaving the sign-in page, on an iPhone), F4 (the check catches a page left
  scrolled; only a passing jump escapes it), F5 (an empty page in a short window, as on `main`), F7 (documents) and F9
  (one phrase).
- **Verification:** each read at its source. F5 was measured in Chromium with empty lists: at 844×390 and 320×480 a
  second visit to Watchlist and Library, from Explore scrolled down, opens at the page's end, 119px to 159px down. At
  360×640 neither page scrolls. History opens at its top.
- **Approved dispositions:**
  - FIX (local correction): F1 the mid-edit fold leaves R20, R29, ADR-068 and the technical overview; F2 a focused year
    or rating field joins the exceptions in R23, D8, the layout strategy and the task list's notes; F4 the browser check
    watches Home from its first moment; F5 R34 says what the other pages do; F6 the PRD says why two iPhone moves aren't
    checked; F7 the tap outside the menu goes in goal 2, D29 and ADR-068; F8 R3 and the task list's scope name the
    account menu, and criterion 26 replaces 2; F9 D29 drops "the site's other menu"; F10 R15 names `CloseMenuOnScroll`.
  - REJECT: F3, won't fix.
- **Origins:** F1, F2, F7, F8, F9 and F10 from the amendments; F3, F4 and F5 from the Home amendment; F6 from merging
  `main` after the iPhone's check.
- **Shared causes:** a rule not carried to every place that states it (F1, F2, F7, F8), as at the task list's passes.
- **Landed:** `8ed6ed3a` (the phone spec split into six, approved with these), `05facd5b` (F4) and `d2211b00` (the
  rest). The Home check now reads each frame from the first Home draws. It fails without the scroll to the top and with
  a late one. The loading screen before Home can rest 93px down, and isn't Home's.
- **Stop reason:** every fix is a local correction. The Owner approved stopping here, with no fix check: the criteria
  verification and the code review read the same text.

## 2026-12-22 — Criteria verification — pass 1

- **Stage:** the finished unit against its Success Criteria; Class Heavy, pass cap 2.
- **Runner:** headless Codex (independent), on a disposable clone at `db9636df`; the task list's marks and the author's
  walk were withheld; no personal files loaded. 1,074 s.
- **Rubric:** adversarial review of each criterion against the code, the specs and the runs.
- **Kept files:** `prompt-criteria-pass1.md` (`20be02330acb823b`), `report-criteria-pass1.md` (`6e2853951d39d116`).
- **Findings, by verified grade:** 2 major, 8 minor, 2 not supported. One of the ten is the author's own, from the full
  run in Firefox.
- **Approved dispositions,** in the presented labels:
  - FIX (local correction): F1 filters a page brings open close while the bars are folded; F2 Home's check uses a film
    that exists; F3 seven phone cases allow for Firefox, and R23 gives what was measured; F4 to F8 five checks
    tightened.
  - REJECT: F9 and F10, won't fix. F11 and F12 were not supported: the runs were still going, and passed.
- **Origins:** F1 from folding on phones meeting the filters' own reopening; F2 to F8 from the specs.
- **Shared causes:** checks that read a page before it had settled, or a part of it that wasn't the last.
- **Landed:** `1d9c94aa`, `dd96e153`, `00935b21`, `b3d9d9bd` and `3b003c84`.
- **Stop reason:** every fix is a local correction; the Owner approved a fix check of just those changes.

## 2026-12-22 — Criteria verification — fix check, round 1 since pass 1

- **Stage:** the five commits `db9636df..3b003c84`; Class Heavy; outside the pass cap.
- **Runner:** headless Codex (independent), on a disposable clone at `3b003c84`, with pass 1's report and the approved
  responses; no personal files loaded. 730 s.
- **Kept files:** `prompt-criteria-pass1-round1.md` (`e8c060a8f9236ce1`), `report-criteria-pass1-round1.md`
  (`d8ec6939fa78099d`).
- **Findings, by verified grade:** 6 minor. F1 to F3 are the reviewer's (its N1 to N3); F4 to F6 are the author's, from
  one WebKit and two Firefox failures in the run on `3b003c84`.
- **Approved dispositions:**
  - FIX (local correction): F1 filters stay open where the page starts at its top, with R20's sentence; F2 the
    end-of-list check loads the whole list first; F3 Firefox's check waits for the control to hold still; F4 the
    page-links check waits for sign-out to end; F5 Home's check signs in by the keyboard; F6 the notice's check waits
    for the page and for the notice to rest.
  - REJECT: F2's second half (one film missing from a row) and the press lost before sign-out's reload, both won't fix.
- **Origins:** F1 from pass 1's F1 fix; F2 and F3 from its F6 and F3 fixes; F4 to F6 from the specs.
- **Trend:** critical and major findings, pass 1: 2 → 0. Converged.
- **Landed:** `01c9bb11`, `2f3b30d2` and `fe68ea9b`. The end-of-list check failed once more in WebKit before landing,
  over films unloaded far above the window; it now compares what is in view.
- **Stop reason:** converged; the Owner approved committing with no further fix check, as the code review reads the
  whole change next.

## 2026-12-23 — Code review — pass 1 (chunked)

- **Stage:** the whole branch at `cb302928` against `main` at `c8c1e1b6`, as one commit, without the task list and
  completion document; Class Heavy; code review has no pass cap. 107 files, 7,018 changed lines, with the PRD and the
  draft as context.
- **Shape:** delegated local review in parts, the Owner's choice for a change this large. This
  repository's adversarial-review override lists the chunked modes as not used; the Owner's direction for this review
  overrides it. Its rules follow `code-review-standard.md` § Chunked local-carrier mode: four fresh reviewers, each with
  one contract-closed chunk, then a fifth over the seams and the whole.
- **Partition:** A the fold, the scroll rule and the filter bar (15 files); B the two bars, Log, the account menu, phone
  search and Home's opening place (27); C the room the page keeps for the bars and the specs that measure it (33); D
  notices, back to top, the surface, its contrast checks and the documents (32).
- **Runner:** headless Codex (independent), the host's review route, each on its own disposable clone; no personal files
  and no author conclusions supplied.
- **Rubric:** implementation-audit's dimensions and AGENTS.md's review guidelines.
- **Kept files:** `prompt-code-review1-A.md` (`c6f1a6cd746af39b`), `-B.md` (`3613901c440a6d05`), `-C.md`
  (`83e6a5b60e266188`) and `-D.md` (`5808bfa0bcdb6cd8`), and `-E.md`; reports `report-code-review1-A.md`
  (`ec8e390dfb1f6091`), `-B.md` (`7803b2c159a9d5e5`), `-C.md` (`a1c87309ffd5611d`), `-D.md` (`4b7eca4129f8ad00`) and
  `-E.md` (`3eb82b969c910989`).
- **Author's check:** three small findings, held back from the reviewers.
- **Runs:** the four chunks took 15 minutes, the fifth reviewer 20. Verdict of all five: not ready.
- **Result:** 22 findings in the fifth report, which merged the chunks' and added two; none refuted. Presented as F1 to
  F23: 17 to fix, 5 won't fix, 1 deferred. Each was checked at its source. The behavioral fixes were tried on throwaway
  copies in Chromium, the page let go by a dialog in WebKit too: the browser probes then passed, and so did the 70
  existing phone and back-step tests. Two cases of a hook probe still fail; they let the page go before putting it back,
  which the library doesn't do. Four existing component tests describe the old behavior and change with the fixes.
- **Regraded:** F1 to F5 from critical to major (each has a way out, and none loses data).
- **Real films:** every browser spec has now run on them once: `filter-row`'s case fails (F2), and the security policy's
  fails only because the development server sends none.
- **Contrast, all ten measured in Chromium:** GitLab Pajamas light needs 89%; Material Design 3 light draws 3.003:1 at
  82%.
- **Approved dispositions** (the whole set, with the PRD amendments and one fix check):
  - FIX (new design): F1 the page's place is read once more as a dialog lets it go; F3 focus stops clear of back to top
    in narrow windows.
  - FIX (local correction): F2 a staging-only failure in a test; F4 links covered by open filters, on tablets too; F5
    and F10 notices that stay whole; F6 focus rings at large text; F7 contrast as a browser rounds it; F8 the
    pending-edit tests; F9 the account button's name; F11 the search field at doubled text; F12 the PRD's size for
    Log's pen; F13 and F14 tests that check less than they say, and their lookups; F15 and F16 the color guide and
    ADR-068; F17 tidy-ups.
  - REJECT, won't fix: F18 to F22.
  - DEFER: F23, back to top over a focused control in wide windows, to the inbox.
- **Changed in the doing:** F17 named twelve relative imports; seven are corrected. The other five are in the palette
  files, which the contrast script also loads, outside Vite, where `@/` isn't resolved.
- **Shared causes:** state read only on a scroll (F1); room measured for some of what floats over the page and not the
  rest (F3, F4, F5, F6, F10, F11); tests written from the code and not from what a visitor meets (F2, F8, F13).
- **Seen failing first:** each new test for a fix failed on the code before it. The rewritten pending-edit and
  once-a-frame tests, whose code was right, were each shown to fail with their own fault put in.

## 2026-12-23 — Code review — fix check, round 1 since pass 1

- **Source:** delegated agent (local), headless Codex on a disposable clone of `48e9e1ea`, over `cb302928..48e9e1ea`;
  20 minutes. Rubric: `AGENTS.md` § Review guidelines.
- **Landed before it:** pass 1's 17 fixes, in `0d819eac` and `48e9e1ea`.
- **Counts as reported:** 1 major, 4 minor, and notes on tests it held partly fixed.
- **Verified:** 1 major, 5 minor, 1 not supported.
  - F1 (major; the reviewer graded it minor): the foot margin for back to top leaves too little room in a short window,
    so Tab can leave a control behind the top bars. Of 51 stops at 800×300 with 24px text, in WebKit, 26 were wholly
    hidden, against 2 with the margin before. At 320×256 with 16px text, which is 1280×1024 at 400% zoom, more were
    under half shown than before in WebKit, and in Chromium more were part hidden. With the filters open, no
    stop was hidden at 360×800, 800×600 or 800×700, in either browser. Shorter tablet windows were not measured.
  - F2 (minor; the reviewer graded it major): notices too many for the window push the newest one below its foot. At
    16px text in 844×340 three failed saves still fit and a fourth would not. The same holds in a short wide window.
    Graded minor for what is lost: the notice hidden says what those above it say.
  - F3 (minor): a link of the opening pill is under 24px tall for about three frames, at 6% opacity or less.
  - F4 (minor): R4 gives the pill's height as 12px over its links', which no longer holds at large text.
  - F5 (minor): the PRD says nothing else changes in a wide window, but the notices' and the search field's limits
    apply there too.
  - F6 (minor): the test of the bars' motion passes with the top bar's own motion taken out.
  - F7 (not supported): its notes on fixes it held partly done. The pending-edit tests read the address and not the
    list, which is asked for by the address. The Cast test returns by a click, which draws no ring, and the link rests
    over 90px clear of either bar. The focus test's `nav` can only make it stricter. The card geometry read in
    `phone-width.spec.ts` starts from a role, as the lookup rule asks. One notice taller than its window keeps its title
    and Close, as approved. Log's pen grows with the text, as R7 says.
- **Origin:** F1, F2 and F3 come from pass 1's fixes F3, F5 and F6; F4 and F5 from their PRD text; F6 was left in the
  test by F13's fix.
- **Approved dispositions** (five fixes with their PRD changes, after `main` was merged in):
  - FIX (local correction): F1 room for back to top only where the window can spare it; F2 the newest notice stays in
    view; F4 and F5 the PRD's R4, R25, § 5 and D24; F6 the motion test names the bars.
  - REJECT, won't fix: F3. REJECT, not supported: F7.
- **Changed in the doing:** the report said F1's test would cover a tablet window with the filters open. Back to top
  isn't shown while they are (R26), so it covers two short windows with them closed. The merge of `main` needed one
  repair Git didn't show: the film page's new button used a margin this work had removed.
- **Seen failing first:** the new Tab and notice tests failed on the code before the fixes. The motion test failed with
  the top bar's own motion taken out.
- **Landed:** `main` merged in at `81b21e54`; the five fixes in `9c4a6939`.
- **Two tests repaired besides:** back to top's test ran past its 30 seconds on a busy runner, so it is now one test for
  each window. The bar's sign-in test failed once in WebKit: it took the words left in the live region by an earlier
  sign-out for the end of the next one. With the sign-out slowed by 150 ms the old wait fails and the new one passes.
- **Checks on the fixed code:** 5,331 component tests; all 45 browser specs in Chromium; the phone, card, person and
  Next Up specs in WebKit and Firefox; every spec on real films, where only the security policy's fails, since the
  development server sends none. `rating-selection.spec.ts`, which isn't on the list for those two browsers, fails
  there in cases that need Chromium's own touch control and in three others that fail on `main` too.
- **Next look:** a second full review on the pull request, asked for separately; no further fix check.

## 2026-12-23 — Code review — pass 2, Codex (hosted)

- **Source:** Codex on pull request #376, asked for once, at `9c4a6939`, the whole target in one
  pass; about two and a half minutes. Its receipt names that commit.
- **Counts:** no findings: no review body, no inline comments, no threads.
- **Weight:** 118 files in about two and a half minutes, so its silence says less than pass 1's five reviewers did. The
  five fixes in `9c4a6939` have had no other independent look.
- **Trend:** critical and major findings, pass 1: 10 → 1; pass 2: 0. A complete pass has found none.

## 2026-12-23 — Code review — fix check, round 1 since pass 2

- **Source:** delegated agent (local), headless Codex on a disposable clone of `afb2fabd`, over `9c4a6939` and the film
  page's repair in `81b21e54`; 22 minutes. Rubric: `AGENTS.md` § Review guidelines.
- **Verified:** 3 minor.
  - F1: the motion test credits the pill with its links' and button's own fades, so a pill that jumps still passes.
  - F2: R3 and D16 leave out exceptions that R11 and R23 now state.
  - F3: R25 says the newest notice stays whole, which one taller than its window can't.
- **Held up:** the notices, the short-window margin and the film page's button in every case tried; 54 tests in the four
  changed specs and six probes of the reviewer's own, in Chromium.
- **Origin:** F1 comes from the last round's F6; F2 and F3 from its PRD text.
- **Trend:** critical and major findings, pass 1: 10 → 1; pass 2: 0 → 0.
- **Approved dispositions:** FIX (local correction) F1, F2 and F3.
- **Landed:** `0ada9f9f`, with `main` (#373, #375, #377) merged in at `19c3a4be`. The motion test passes as the bars
  are, and fails with the top bar, the filter bar, the bottom bar or its width made to jump.
- **Next look:** none. These are one test and wording. Stop reason: a complete pass found no critical or major finding.
