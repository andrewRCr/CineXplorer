# Review Log: film-cards

## Design review — pass 1

- **Date:** 2026-12-10. **Stage:** design draft. **Runner:** independent (headless Codex, gpt-6.2-astra). **Elapsed:** 11
  minutes.
- **Rubric:** draft readiness (divergence), design proportionality, design audit, source grounding (artifact scope).
- **Findings by verified grade:** 7 major, 6 minor. The reviewer graded 2 critical, 9 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-10:** 13 fixes. One is new design (F4); the rest are local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major (reviewer: critical) | Explore and Search have 32px less room than the sizes assume | Their second side padding goes |
| F2 | major | Sizes wrong past 1280px, and two ways to calculate "nearest" | 1440px sizes added; Home's calculation named |
| F3 | major | Explore's row positions go stale when only the card's width changes | Positions and height follow the width; tested |
| F4 | major | Home has nowhere to put focus when a card leaves | Next film, large card's link, or Home's heading (new design) |
| F5 | major | Two touch targets under the project's 48px minimum | 48px, the menu's items too; tested |
| F6 | major | Storing the still changes what the privacy policy lists | Policy text and effective date join the work |
| F7 | major | The Liked filter gives two answers for the heart | What is left out follows the list, not its filters |
| F8 | minor (reviewer: critical) | A laptop with a touch screen isn't covered | Recorded as accepted |
| F9 | minor (reviewer: major) | The return-to-results spec has too few films | More films, both cases kept |
| F10 | minor (reviewer: major) | Other browser specs assert the old card | Each affected spec named; 10.0 beside five stars added |
| F11 | minor (reviewer: major) | Stored films may not all gain a still the first night | Wording corrected |
| F12 | minor | One loading placeholder serves sections out of scope | Taken off the list |
| F13 | minor | A rejected alternative's request cost overstated | Wording corrected |

- **Shared causes:** sizes worked out for one window and one page's padding (F1, F2); consumers of the old card listed by
  what they do, not by what they assert (F9, F10, F12).
- **Changed in the same edit, approved by the Owner:** under the pointer, an outline with today's zoom; the title's size,
  fade and timing. The forecast grew by 100 lines to match.
- **Result:** not converged (material fixes). Fix check approved.

## Design review — fix check, round 1 since pass 1

- **Date:** 2026-12-10. **Stage:** design draft. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 6
  minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 1 major, 7 minor. The reviewer graded 6 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-10:** 8 fixes, all local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major | Home's focus rule missed a film removed by Log | The rule covers Log, in both orders of close and refresh |
| F2 | minor (reviewer: major) | A control's open tooltip skips the first title's wait | A control's name counts as a title having shown |
| F3 | minor (reviewer: major) | A still that fails could remove the link holding focus | The large card stays, over a plain field |
| F4 | minor (reviewer: major) | The resize check passes with stale positions | It asserts exact spacing and total height |
| F5 | minor (reviewer: major) | More old assertions in the ordering spec | Specs named by what they must prove; the inventory is the task list's |
| F6 | minor (reviewer: major) | When stills arrive, and the alternative's cost, stated too broadly | Both tied to a server read |
| F7 | minor | The menu's items aren't measured by touch | They are |
| F8 | minor | The sizing rule's first sentence contradicts its calculation | Reworded |

- **Shared cause:** the draft listed the browser specs' assertions, and each look found more (pass 1: F9, F10, F12, all
  minor; this round: F4, F5, F7, all minor). F5's fix moves that inventory to the task list.
- **Result:** not converged (one material fix). Round 2 approved.

## Design review — fix check, round 2 since pass 1

- **Date:** 2026-12-10. **Stage:** design draft. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 5
  minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 6 minor. The reviewer graded 4 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-10:** 6 fixes, all local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: major) | Home's focus rule missed a rating, like or undated review saved from Log's dialog | The rule follows the film leaving, whatever removed it |
| F2 | minor (reviewer: major) | Any tooltip in the app can skip the first title's wait | Recorded as accepted |
| F3 | minor (reviewer: major) | The ordering spec's summary took focus back from a visitor who moved on | It matches the design's rule |
| F4 | minor (reviewer: major) | Storing the still, and the alternative's cost, still too broad | "If TMDB has one"; the alternative's reason is its second read |
| F5 | minor | Home's hero keeps its space on a failed image but drops the film's credit | Cited for the space alone |
| F6 | minor | The sizing rule's first sentence gave a different count | The calculation is stated once |

- **Shared cause:** Home's focus rule was written as a list of what removes a film (pass 1: F4, major; round 1: F1, major;
  this round: F1, minor). It now follows the removal itself.
- **Also changed, approved by the Owner:** the phone check on Explore measures its cards, not the page.
- **Result:** converged with settled findings. A third round was declined; pass 2 approved.

## Design review — pass 2 (limit reached)

- **Date:** 2026-12-10. **Stage:** design draft. **Runner:** independent (headless Codex, gpt-6.2-astra). **Elapsed:** 10
  minutes.
- **Rubric:** draft readiness (divergence), design proportionality, design audit, source grounding (artifact scope).
- **Findings by verified grade:** 3 major, 8 minor. The reviewer graded 1 critical, 8 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-10:** 11 fixes, all local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major (reviewer: critical) | The large card cuts long titles, with no other way to read them | The title is never cut; the overview gives way |
| F2 | major | "Last watched" and its date overflow the narrower cards | The date alone under that sort; the label in its accessible name |
| F3 | major | The title closes when the pointer moves onto it (WCAG 1.4.13) | It stays open while the pointer is on it |
| F4 | minor (reviewer: major) | Home could move focus after the visitor moved on | Only when focus was on the film or lost with it |
| F5 | minor (reviewer: major) | Keyboard titles on a touch-first device had two readings | Keyboard focus shows the title on every device |
| F6 | minor (reviewer: major) | The personal pages' focus destinations only partly stated | Stated in full |
| F7 | minor (reviewer: major) | The line's 8px could sit inside or outside its 28px | Inside: a 160px card is 268px |
| F8 | minor (reviewer: major) | The open number field is 44px by 36px | It keeps a 48px touch area |
| F9 | minor (reviewer: major) | The keypad check could pass with focus after the tap | Focus within the tap's own event |
| F10 | minor | The alternative's wait only on a visit without cached details | Said so |
| F11 | minor | Scroll restoration's dependency misstated | It needs rows placed for the current width |

- **Shared cause:** the rejected alternative's cost sentence, corrected in four looks (pass 1: F13; round 1: F6; round 2:
  F4; this pass: F10), all minor. It is now one clause.
- **Also approved:** an inbox errand for the app's other tooltips, which close when the pointer moves onto them.
- **Result:** cap-exhausted (material fixes at the limit). Fix check approved; no pass over the limit recommended.

## Design review — fix check, round 1 since pass 2

- **Date:** 2026-12-10. **Stage:** design draft. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 6
  minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 7 minor. The reviewer graded 1 critical, 6 major.
- **Dispositions, approved by the Owner 2026-12-10:** 7 fixes, all local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: critical) | A title over about 150 characters overflows the whole panel on a phone | Cut at the panel's top; accepted |
| F2 | minor (reviewer: major) | The title closes under a still pointer when keyboard focus leaves | It stays; Escape closes it; checked |
| F3 | minor (reviewer: major) | A card made whole by focus would miss its title on that visit | It opens on that visit; checked |
| F4 | minor (reviewer: major) | With no film left, focus goes to the add button, not its field | Corrected, citing ADR-056 |
| F5 | minor (reviewer: major) | Home's tests don't check that a late refresh leaves focus alone | Added |
| F6 | minor (reviewer: major) | The Library check would run on a wide card with no dated viewing | A narrow card with a dated viewing |
| F7 | minor (reviewer: major) | The open number field's 48px isn't checked | Checked |

- **Grounding correction while folding:** Unknowns, "Tooltips add to each card's cost", said cards out of view stay
  without a tooltip; it now matches F3.
- **Result:** converged with settled findings. The Owner stopped the review here: no further pass or check.

## Close

- **Loop stop:** converged after pass 2 (the limit for `Heavy`) and its fix check, on the Owner's stop.
- **Critical and major by look:** Design pass 1: 7 → 1 → 0. Design pass 2: 3 → 0.
- **Post-settle reread:** the settled draft read against the readiness bar; one coherence correction (above). Readiness
  `ready`; proportionality `proportionate`. `**Class:** Heavy` stands.

## PRD review — pass 1

- **Date:** 2026-12-10. **Stage:** PRD (detailed · PRD). **Runner:** independent (headless Codex, gpt-6.2-astra).
  **Elapsed:** 13 minutes.
- **Rubric:** spec-review at the detailed form (reader independence, binding completeness, coherence, source grounding
  at artifact scope), design audit at its spec point, design proportionality; the draft as its upstream chain.
- **Findings by verified grade:** 6 major, 7 minor. The reviewer graded 1 critical, 9 major, 3 minor.
- **Dispositions, approved by the Owner 2026-12-10 (3:04 pm CT):** 13 fixes, and one sentence from the reviewer's
  notes. F1, F2, F5 and F6 settle a choice (recommended options taken); the rest are local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major (reviewer: critical) | Two titles can both claim the one tooltip | Newest wins; a hovered title survives focus leaving for no tooltip; the card holds its open state |
| F2 | major | An unrated film wanted again gets two mark outcomes | The bookmark shows in the Library and Favorites; table and tests |
| F5 | major | The stored still's path has no bound or failure rule | `poster_path`'s 255 characters and checks; boundary test |
| F6 | major | The shared image input's order rules conflict; two shared files unnamed | Either order works; `usePosterScroll`'s layout input kept |
| F8 | major | Home's checks pass with wrong title layout and image choice | Long title in the browser spec; a 1280px 1x case |
| F9 | major | Three strategies and the theme page still prescribe the old score | Added to R38 and criterion 16 |
| F3 | minor (reviewer: major) | The outline can vanish on a poster of its color | Recorded as accepted; no contrast floor in § 7 |
| F4 | minor (reviewer: major) | Focus lost when the focused film becomes the large card | Focus follows it to its link; tested |
| F7 | minor (reviewer: major) | The library's 150 ms is its close delay, not a grace period | R9 reworded |
| F10 | minor (reviewer: major) | A row in tiny space has no result; a sentence contradicts the table | At least one whole card; sentence corrected |
| F11 | minor | Goal 2 and the live check promise more than allowed | Exception named; live check picks a film with a still |
| F12 | minor | Two card decisions missing from ADR A | D18 and D19 added; later decisions renumbered |
| F13 | minor | A criterion asks for a fourth icon pair | Three pairs, the lock and Log's icon |

- **From the reviewer's notes:** the contrast checks read only solid colors, so R13's check blends `backdrop` over white.
- **Shared causes:** a library's behavior assumed from its settings rather than its source (F1, F7); a new or changed
  surface whose neighbors weren't swept (F5, F6, F9).
- **Kept:** `adversarial-review/prd-pass1.md` (as reviewed), `prompt-prd-pass1.md`, `report-prd-pass1.md`.

## PRD review — fix check, round 1 since pass 1

- **Date:** 2026-12-10. **Stage:** PRD (detailed · PRD). **Runner:** independent (headless Codex, gpt-6.2-sol).
  **Elapsed:** 7 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 7 minor. The reviewer graded 6 major, 1 minor.
- **Dispositions, approved by the Owner 2026-12-11 (7:30 am CT):** 7 fixes, all local corrections, and two additions
  from the film page redesign's finished build, relayed by project-manager.CX on 2026-12-10.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: major) | The outgoing title still fades as the next opens | A brief crossfade accepted; the browser check sees the first gone by its fade's end |
| F2 | minor (reviewer: major) | The card can't tell a blur to ignore from a close to honor | It overrides a blur while the pointer is on the title, honors Escape and another tooltip; a closing title finishes |
| F3 | minor (reviewer: major) | Log's return focus is lost if its film becomes the large card | Focus follows a film that opened a dialog, once it closes; tested |
| F4 | minor (reviewer: major) | R4 still rules out the bookmark R5 requires | Except where a list leaves the eye out |
| F5 | minor (reviewer: major) | More score guidance outside the named sections | R38 sweeps every passage, and both development-page sections |
| F6 | minor (reviewer: major) | The overlap notes assume the redesign lands first; the shared list is off | Builds on its versions if merged; list corrected from its branch at `d60f855c` |
| F7 | minor | The one-card fallback is untested | A 138px row in the component tests and criterion 3 |

- **From the film page's news:** A1, R11 and criterion 8 keep `FilmPanel`'s three marks in one row inside its bar at
  360px (the redesign's `phone-width.spec.ts`). A2, § 6 names ADR-061 and ADR-062, since 059 and 060 are taken.
- **Approval note:** the ask placed A1's check in criterion 6; it belongs in criterion 8 (Controls), where it went.
- **Shared causes:** each finding sat beside a pass-1 fix (F1 to F3 beside its F1 and F4; F4 to F7 beside F2, F9, F6
  and F10), and the redesign moved on after pass 1 (F6).
- **Kept:** `adversarial-review/prompt-prd-pass1-round1.md`, `report-prd-pass1-round1.md`.
- **Result:** settled findings. Critical and major, PRD pass 1: 6 → 0. Pass 2, the limit for `Heavy`, runs on the
  Owner's approval.

## PRD review — pass 2 (limit reached)

- **Date:** 2026-12-11. **Stage:** PRD (detailed · PRD). **Runner:** independent (headless Codex, gpt-6.2-astra).
  **Elapsed:** 17 minutes.
- **Rubric:** as pass 1, with pass 1's and its fix check's reports as prior findings.
- **Findings by verified grade:** 2 major, 8 minor. The reviewer graded 8 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-11 (8:01 am CT):** 10 fixes. F3's scroll rule is the Owner's choice
  (option A of two). Then a fix check; the Owner: "if we need another full pass after those settle, that's ok - I want
  your recommendation".

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F3 | major | Any scroll closes a title opened by keyboard focus | R8 lists the library's six closes; a focus-opened title survives scrolling, a pointer-opened one closes |
| F5 | major | The large card's genres fall below 4.5:1 over a dark still | `foreground` and `on-muted` only; § 6 names the panel; a test over black and white |
| F1 | minor (reviewer: major) | The first back-to-results case needs more films than one response holds | The condition stated: past the loading grid, within 39 films; the second serves more pages |
| F2 | minor (reviewer: major) | A slow pointer can lose the title crossing the gap | The gap counts as the title; a slow crossing tested |
| F4 | minor (reviewer: major) | No focus target when none of Home's shown films remain | The first film's link; tested |
| F6 | minor (reviewer: major) | A failed image can hide the next valid one on the same card | Failures remembered per path; tested for posters and the still |
| F7 | minor (reviewer: major) | More guidance describes the old card | R38 a search-based sweep, with today's sites |
| F8 | minor (reviewer: major) | The five-star check runs signed out, in Chromium only | Signed in; once each in WebKit and Firefox before merge |
| F9 | minor | Row space under 138px has no stated result | One 138px card that scrolls, as today; tested at 120px |
| F10 | minor | The live check asks a phone to hover | Hover at 1280px; the touch menu's title on the phone |

- **Verification notes:** F3 was wider than reported: the library's scroll listener includes the window, so any Tab
  that scrolls the page closes the title. F5's contrast was computed for all ten palette and mode pairs. F7's sites came
  from a search, not the reviewer's sample.
- **Draft correction:** F1 corrects the committed draft, which gave the first case "more films".
- **Shared causes:** a library's behavior assumed from its settings, the third round running (F2, F3); a new surface
  whose neighbors weren't swept (F5, F7).
- **Kept:** `adversarial-review/prd-pass2.md` (as reviewed), `prompt-prd-pass2.md`, `report-prd-pass2.md`,
  `prd-pass2-fixed.md`.

## PRD review — fix check, round 1 since pass 2

- **Date:** 2026-12-11. **Stage:** PRD (detailed · PRD). **Runner:** independent (headless Codex, gpt-6.2-sol).
  **Elapsed:** 6 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 7 minor. The reviewer graded 5 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-11 (8:12 am CT):** 7 fixes, all local corrections, then one last fix
  check; no third full pass (recommended: both majors settled, and the recurring tooltip findings were minor and inside
  R8's new list).

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: major) | `closeOnScroll` is read only as a tooltip opens, so a pointer reopen can keep a stale value | The card turns it off for titles and closes a pointer-opened title on scroll itself; tested |
| F2 | minor (reviewer: major) | The slow-crossing check can pass without a hoverable gap | Over 150 ms between leaving the poster and reaching the title |
| F3 | minor (reviewer: major) | Recovery tests skip a new path for the same film | Same film, same mounted card, for posters and the still |
| F4 | minor (reviewer: major) | `types.ts` lists movie cards on `layer-01` | Added to R38's sites |
| F5 | minor (reviewer: major) | R8's close list omits pointer lock | Six that matter here; the other two left to the library |
| F6 | minor | "Always one whole card" contradicts space under 138px | With at least 138px of space |
| F7 | minor | R33's 39-film bound has no named source | `apply_buffer_if_needed` named |

- **Shared cause:** a library's behavior assumed from its settings again (F1, F5), now in minor form.
- **Kept:** `adversarial-review/prompt-prd-pass2-round1.md`, `report-prd-pass2-round1.md`, `prd-pass2-round1-fixed.md`.

## PRD review — fix check, round 2 since pass 2

- **Date:** 2026-12-11. **Stage:** PRD (detailed · PRD). **Runner:** independent (headless Codex, gpt-6.2-sol).
  **Elapsed:** 5 minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 5 minor. The reviewer graded 4 major, 1 minor.
- **Dispositions, approved by the Owner 2026-12-11 (8:22 am CT):** 5 fixes, all local corrections, and the loop
  closes with no further check.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: major) | With the scroll close off, a title waiting to open no longer cancels on scroll | The card cancels it, as the library does by default |
| F2 | minor (reviewer: major) | The scroll test can miss the instant reopen and a row's own scroll | Reopen while another tooltip shows; page and row scroll each |
| F3 | minor (reviewer: major) | The poster recovery test can change more than the path | Path-only updates |
| F4 | minor (reviewer: major) | The drag example gives a movie card `layer-01` at rest | Added; R38 names its search and states the list complete as of today |
| F5 | minor | R20 repeats the whole-card promise without R19's condition | Condition carried |

- **Verification note:** an unfiltered search for "movie card" across the strategies, reference documents, theme and
  development pages found no further site outside file listings.
- **Kept:** `adversarial-review/prompt-prd-pass2-round2.md`, `report-prd-pass2-round2.md`, `prd-pass2-round2-fixed.md`.

## PRD close

- **Loop stop:** converged after pass 2 (the limit for `Heavy`) and its two fix checks, on the Owner's approval; no third
  full pass (recommended, 2026-12-11).
- **Critical and major by look:** PRD pass 1: 6 → 0. PRD pass 2: 2 → 0 → 0.
- **Post-settle reread:** spec-review's coherence slice over the settled PRD; three coherence corrections: § 6's list of
  shared code gains `PrivacyPolicy`, the theme's tokens and `contrast-checks.ts`; criterion 16 uses R38's full search;
  criterion 12 changes only the path, as R36 does. `**Class:** Heavy` stands. Lint clean, 742 lines.

## Task-list review — pass 1

- **Date:** 2026-12-11. **Stage:** task list (level `high`, `Heavy`). **Runner:** independent (headless Codex,
  gpt-6.2-astra), on a clone of the branch with `main` (`b6ca0a8d`) merged in. **Elapsed:** 16 minutes.
- **Rubric:** task-audit at full depth (grounding floor through source-grounding, and its eight categories),
  executability, and the task list's shape and planning rules (2_generate-tasks, task-list formatting, test-first,
  testing-standards), over the PRD and the whole list. No prior findings (first look).
- **Findings by verified grade:** 8 major, 9 minor. The reviewer graded 15 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-11 (11:23 am CT):** 17 fixes, all local corrections; none reopens
  design or the PRD. Then a fix check.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F2 | major | The controlled tooltip can't tell closes apart or cancel a waiting open; the gap isn't the title's | The card's own record decides; its blur handler prevents the library's blur close; `disabled` for one render cancels a wait; a band over the gap belongs to the title |
| F3 | major | Home's focus after Log has no contract with the dialog, which restores focus itself | A `returnFocus` resolver from Home's cards, with `preferReturnFocus`; `WatchlistSection` handles a later refresh |
| F5 | major | The 360px check passes with `FilmPanel`'s marks wrapped | A same-row check added to it |
| F6 | major | 5.3 says a title is never cut; R26 cuts one too long for the panel | R26 followed; tested in jsdom and at 390px |
| F7 | major | No browser proof of 48px touch areas for the badge and open field | In `card-layout.spec.ts`, taps near each edge |
| F9 | major | Deleting the numbered-join case drops a save-and-read race | Converted to a join at the end that changes Home's lead |
| F11 | major | Home's two rows can be wired to the wrong marks untested | Both rows tested; database-valid fixtures |
| F13 | major | The timing tests pass on the library's own 150 ms | A case 500 ms off the cards |
| F1 | minor (reviewer: major) | Tests that find a film by its title text are missing from 1.2 | Named, switched to the article or poster link |
| F4 | minor (reviewer: major) | One verification task spans the merge | 6.1 before, 6.2 on staging after |
| F8 | minor (reviewer: major) | The place field reports only a change of place | An editing-ended signal; each way out tested |
| F10 | minor (reviewer: major) | An old sizing case would keep its old count | Inputs kept, results from R18 and R19 |
| F12 | minor (reviewer: major) | The Home browser spec followed its implementation | Written in 5.3.a; 5.5 is the crop look alone |
| F14 | minor (reviewer: major) | Phase 1 claimed a title in the touch menu | Interim state stated |
| F15 | minor (reviewer: major) | Three existing bound matrices omit the still's path | Extended |
| F16 | minor | Log's icon unchecked on its three surfaces | Checked |
| F17 | minor | The plain field while the still loads is untested | Tested in jsdom and the browser |

- **Verification notes:** F2 checked against the tooltip machine: in controlled mode a pointer leaving a waiting title
  does close it (the library queues a `controlled.close`), but a scroll can't, since `open` is already false; the
  trigger's handlers merge with the card's first (`mergeProps`), and its blur close skips a prevented default.
- **Shared causes:** a library's behavior assumed from its settings, as in every PRD look (F2, F13); a check that can
  pass while the behavior fails (F5, F7, F11, F13); a removed surface whose tests weren't swept (F9).
- **Kept:** `adversarial-review/tasks-pass1.md` (as reviewed), `prompt-tasks-pass1.md`, `report-tasks-pass1.md`,
  `tasks-pass1-fixed.md`.

## Task-list review — fix check, round 1 since pass 1

- **Date:** 2026-12-11. **Stage:** task list. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 7
  minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 3 major, 1 minor, as the reviewer graded them. Thirteen of pass 1's fixes held.
- **Dispositions, approved by the Owner 2026-12-11 (11:54 am CT):** 4 fixes, then the second full pass (the limit for
  `Heavy`) in place of a second fix check, since a full pass also attacks these repairs (recommended).

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major | `Tooltip`'s `disabled` renders the bare link, so toggling it rebuilds the link and can't cancel a wait | The card refuses the library's open request after a scroll; the title stays shut until the pointer leaves, and a return starts a new wait |
| F2 | major | The band over the gap faces one way and falls short of the arrow's offset | On the side facing the poster (`data-side`), the whole distance; slow crossing tested in both placements |
| F3 | major | In one merge order the same-row assertion lands only on a temporary merge | It lands with whichever merges second; handed to the redesign if this work goes first; criterion 8 run on a tree holding both |
| F4 | minor | The Library's bookmark case can't run with a filter on | Filter states stated per case |

- **Verification notes:** F1 checked against the wrapper (`disabled` returns the bare child) and the machine (in
  controlled mode the open delay's end only asks to open; the waiting state ignores pointer movement and closes on the
  pointer's leaving). F2's offset is the popper's gutter plus half the arrow's height.
- **Shared cause:** a library's behavior assumed from its settings again (F1, F2), here in the repair's own mechanism.
- **Kept:** `adversarial-review/prompt-tasks-pass1-round1.md`, `report-tasks-pass1-round1.md`, `tasks-pass2.md` (the
  list after these fixes, as pass 2 reads it).

## Task-list review — pass 2 (limit reached)

- **Date:** 2026-12-11. **Stage:** task list. **Runner:** independent (headless Codex, gpt-6.2-astra), on a clone of the
  branch with `main` merged in. **Elapsed:** 15 minutes.
- **Rubric:** as pass 1, with pass 1's and its fix check's reports as prior findings.
- **Findings by verified grade:** 3 major, 7 minor. The reviewer graded 9 major, 1 minor; it reproduced F1 and F2 in
  small React probes.
- **Dispositions, approved by the Owner 2026-12-11 (12:29 pm CT):** 10 fixes, one with an in-place PRD correction
  (F1: § 6's "gain their tooltip" becomes "gain their title", the tooltip wrapping every poster's link from its first
  draw). Then one fix check (recommended).

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major | Wrapping the poster link in the tooltip as a card becomes whole replaces the link and drops focus | The tooltip wraps every poster's link from its first draw; a `posterOnly` title stays closed; PRD § 6 corrected |
| F2 | major | After a scroll-cancelled wait, another tooltip opening lets a pointer move open the title despite refusal | The card refuses only the request ending the cancelled wait; the library's rules hold after its next close; both orders tested |
| F3 | major | A hovered card removed without a leave event keeps the timing warm | Removal counts as leaving; tested |
| F4 | minor (reviewer: major) | The same-row rule misses the redesign merging while this work's pull request is open | "Before this work merges", into the open pull request |
| F5 | minor (reviewer: major) | `verify-contrast` can't resolve `backdrop`'s `rgba` | `resolveColorStack` reads `rgba`; the registered pair tested |
| F6 | minor (reviewer: major) | The undated card is served from Explore, which drops undated films | Served in a personal list |
| F7 | minor (reviewer: major) | `SequentialMovieGrid.test.tsx` asked for geometry jsdom can't measure | Styles there; rows in the virtual grid's test and the browser |
| F8 | minor (reviewer: major) | The 200 ms fade and a long title's whole display are unproven | Both in `card-title.spec.ts` |
| F9 | minor (reviewer: major) | Reduced-motion hover is unproven | Both motion settings in `card-layout.spec.ts` |
| F10 | minor | The blur exception omits "of the same tooltip" | Qualified |

- **Verification notes:** F1 against PRD § 6, `MovieCard` and `OrderedMovieRow.test.tsx`'s identity check. F2 against the
  machine: `trackStore` closes waiting titles, and `closed` goes straight to `open` on a pointer move while another
  tooltip shows, under control too. F5: every palette's `backdrop` is `rgba(0, 0, 0, 0.7)`; `contrast.ts` parses hex.
- **Shared cause:** a library's behavior assumed from its settings, the third look running on this artifact (F1, F2).
- **Kept:** `adversarial-review/prompt-tasks-pass2.md`, `report-tasks-pass2.md`, `tasks-pass2.md` (as reviewed),
  `tasks-pass2-fixed.md`, `prd-tasks-pass2-fixed.md` (the PRD after F1's correction).

## Task-list review — fix check, round 1 since pass 2

- **Date:** 2026-12-11. **Stage:** task list. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 7
  minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure, over the task list and the
  PRD's § 6 correction.
- **Findings by verified grade:** 1 major, 6 minor. The reviewer graded 5 major, 2 minor. The ten pass 2 fixes held,
  F1's permanent wrapper confirmed by the reviewer's probe.
- **Dispositions, approved by the Owner 2026-12-11 (12:46 pm CT):** 7 fixes, then one last fix check, after which the
  loop closes whatever it finds, any minor finding fixed without another round (recommended).

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F2 | major | A `posterOnly` link under the pointer while another tooltip shows opens straight to open; refusing then leaves the title stuck | The card refuses only requests the library waits on; a `posterOnly` link's pointer handlers prevent their default; tested |
| F1 | minor (reviewer: major) | After a refused wait the library's pointer mark keeps the title shut; the task claimed a movement opens it | Both sides of the wait's end stated and tested |
| F3 | minor (reviewer: major) | The contrast pair has no fixed white base | A literal color as a layer; `backdrop` over fixed white |
| F4 | minor (reviewer: major) | No check at merge time for the redesign landing during review | Check `main` itself before asking to merge |
| F5 | minor (reviewer: major) | The hover check passes with the outline scaling | Frame's outline apart from the image's transform; a served `w342` poster |
| F6 | minor | A 200 ms check keeps the shared style's scale | Opacity alone, both motion settings |
| F7 | minor | The no-year fix names no actors | `filter_movies_by_year` and `get_library` named |

- **Verification notes:** F1 and F2 against the machine: the open delay's end sets the pointer mark before asking;
  `trackStore`'s close keeps it; `closed` checks it on every pointer path; under control, `closing` only asks after its
  delay. The trigger's pointer handlers skip a prevented default.
- **Shared cause:** a library's behavior under control assumed (F1, F2), narrowing to edge orders.
- **Kept:** `adversarial-review/prompt-tasks-pass2-round1.md`, `report-tasks-pass2-round1.md`,
  `tasks-pass2-round1-fixed.md`.

## Task-list review — fix check, round 2 since pass 2

- **Date:** 2026-12-11. **Stage:** task list. **Runner:** independent (headless Codex, gpt-6.2-sol). **Elapsed:** 6
  minutes.
- **Rubric:** closure, behavioral grounding, propagation and completeness, new failure.
- **Findings by verified grade:** 5 minor. The reviewer graded 3 major, 2 minor.
- **Dispositions:** 5 fixes, under the Owner's approval of 12:46 pm CT (the last check; minor findings fixed without
  another round), and the loop closes.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | minor (reviewer: major) | A return after a refused wait follows the usual timing, not always a new wait | The usual timing stated: the shared wait, none while warm, at once while another tooltip shows |
| F2 | minor (reviewer: major) | A card made whole under a still pointer opens its title only on the next movement | Stated and tested, as for any poster scrolled under a still pointer |
| F3 | minor (reviewer: major) | The redesign can land while the merge's approval waits | `main` checked again right before the merge |
| F4 | minor | The hover check can measure before the stand-in decodes | Measured after `image.decode()` |
| F5 | minor | The scaling style unnamed | `tooltipRecipe` named |

- **Grading note:** F1 and F2 describe what the library does for any card; the build matches it, and the tests now say
  so. F3 is a timing edge in the merge steps; the notes carry it.
- **Kept:** `adversarial-review/prompt-tasks-pass2-round2.md`, `report-tasks-pass2-round2.md`, `tasks-final.md` (the
  settled list).

## Task-list close

- **Loop stop:** pass 2, the limit for `Heavy`, and its two fix checks, on the Owner's approval; the last check's minor
  findings fixed without another round.
- **Critical and major by look:** pass 1: 8 → 3 (fix check). Pass 2: 3 → 1 → 0.
- **PRD correction:** § 6's "Tooltips on 100 cards" reads "gain their title", the tooltip wrapping every poster's link
  from its first draw (pass 2, F1); it rides the task list's commit.
- **Post-settle reread:** the suite-coherence pass over the settled list: every requirement (R1 to R38) and criterion
  reaches a task; interfaces agree (`markIcons`, `cardMark`, `cardLayout`, `cardTitleTiming`, Home's `returnFocus`,
  the place field's end signal); each segment's exit criterion is run by its check task. One wording correction
  (`PosterScroller`'s loading blocks take a card's size, not a 360px height), one stray period, and bullets rewrapped.
  The 17 criteria match the PRD word for word. Lint clean; 765 lines, five phases and verification, under the size
  marks. `**Class:** Heavy` stands.
- **Before the ask:** 1.2.b and 1.2.d name the tests holding ADR-056's limits on drawing 100 cards
  (`FilmPageRendering.test.tsx`, `OrderedMovieRendering.test.tsx`), since every poster now carries a closed tooltip; an
  unverified comparison with browser scrolling dropped from 1.1.a and 1.2.b; the draft's matching "gain their tooltip"
  sentence corrected as the PRD's was. 766 lines.

## Amendment review — pass 1

- **Date:** 2026-12-14. **Stage:** PRD amendment (the large card's panel and the film page's icons), with the task
  list's affected tasks. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 6 minutes.
- **Rubric:** the amendment rubric over its footprint: design proportionality, design audit, spec-review's coherence
  and grounding slices with both reader checks, task-audit's grounding floor over the affected tasks, and readiness
  criterion 4; the draft as its upstream chain, and the panel's measurements as evidence.
- **Findings by verified grade:** 4 major, 1 minor. The reviewer graded 1 critical, 3 major, 1 minor.
- **Dispositions, approved by the Owner 2026-12-14 (10:42 am CT):** 5 fixes. F1 widens an accepted exception (Goal 2)
  to the wide layout; the rest are local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| F1 | major (reviewer: critical) | Goal 2 excuses only a phone, but the wide card also cuts a very long title | Goal 2 and R26 name both thresholds, measured: about 130 characters wide, 175 on a phone; checked at both widths |
| F2 | major | Measuring at the panel's current width keeps a previous film's narrow panel on the reused card | Measured in the full 500px whenever the text changes; a short-to-long swap checked against a fresh card |
| F3 | major | Clipping overflowing genres can show part of one and keeps hidden ones in the link's name | Genres admitted by measurement, whole, in order; those left out not drawn; no line when the first doesn't fit |
| F4 | major | The amendment claimed the old panel sat at or above the drafted eye line; one-line titles sat just below | Figures stated as measured; the aim described as planned, its target as its draft's |
| F5 | minor | § 6 still called the crop unchecked | The twelve-still check and its outcome recorded |

- **Grading note:** F1's gap predates the amendment (the PRD's first version named the phone only), and it touches
  titles over about 130 characters; the amendment rewrote the line without closing it.
- **Shared causes:** the panel's width rule stated its result without how it is measured (F2, F3); measured results
  carried into the text without being read against it (F4, F5).
- **Kept:** `adversarial-review/amendment-prd-pass1.md` and `amendment-tasks-pass1.md` (as reviewed),
  `prompt-amendment-pass1.md`, `report-amendment-pass1.md`.

## Amendment review — fix check, round 1 since pass 1

- **Date:** 2026-12-14. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 8 minutes.
- **Rubric:** closure, behavioral grounding (fold scope, probe-backed), propagation and completeness, new failure; over
  the change from the reviewed versions to the settled ones.
- **Author's corrections in the account:** the title thresholds measured at about 130 characters wide and 175 on a
  phone (the phone's was 150); task 5.5's unverified sentence on subjects at 1280px replaced; D29 gained two
  alternatives.
- **Findings by verified grade:** 4 major, 1 minor. The reviewer graded the same.
- **Dispositions, approved by the Owner 2026-12-14 (10:56 am CT):** 5 fixes. R1-2 settles a choice (the recommended
  option); the rest are local corrections.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| R1-1 | major | Character limits from two sample titles; a 90-character title of long words overflows | The exception stated in lines: more than five wide, six on a phone; a short title of long words checked |
| R1-2 | major | An over-long title pushes out the label and the padding first | The title gives way at its top inside its own box; the label, facts line and padding stay (D32) |
| R1-3 | major | Balancing again in the narrowed panel changes the drawn lines | Width from the 500px layout, a few pixels' spare accepted, no second measurement; genres fitted to the set width; checked against the 500px reference |
| R1-4 | major | The drafted eye target is unverifiable, and coverage inferred from height alone | Measured figures only; the aiming work as planned, without its target |
| R1-5 | minor | The reuse explanation names Home, not `WatchlistSection` | Named and qualified to successive leads with stills |

- **Shared causes:** the over-long-title rule measured without the panel's other content (R1-1, R1-2); the fold's
  grounding of the measuring rule stopped at its first layout (R1-3).
- **Kept:** `adversarial-review/amendment-prd-pass1-round1.md` and `amendment-tasks-pass1-round1.md` (as checked),
  `prompt-amendment-pass1-round1.md`, `report-amendment-pass1-round1.md`; the round's result,
  `amendment-prd-pass1-round2.md` and `amendment-tasks-pass1-round2.md`.

## Amendment review — fix check, round 2 since pass 1

- **Date:** 2026-12-14. **Runner:** independent (headless Codex, gpt-6.3-astra). **Elapsed:** 12 minutes.
- **Rubric:** closure, behavioral grounding (fold scope, probe-backed), propagation and completeness, new failure; over
  round 1's folds.
- **Findings by verified grade:** 2 major, 2 minor. The reviewer graded the same.
- **Trend:** Amendment pass 1: 4 → 4 → 2. Reading: sustained non-convergence. The panel's measuring rule produced
  material findings in three looks (F2, R1-3, R2-1), and the over-long-title rule likewise (F1, R1-1 and R1-2, R2-2),
  so the loop stopped for the Owner's decision on both rules.
- **Dispositions, approved by the Owner 2026-12-14 (11:48 am CT):** 4 fixes, with the Owner's route on both rules:
  balance kept with a fallback, over plain wrapping; the title's limit stated as the room the card holds.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| R2-1 | major | Balancing in the narrowed panel can add a line (a Japanese title), cutting a title that fit at 500px | The panel goes back to 500px when narrowing adds a line; checked with that title, lines counted inside the title's box |
| R2-2 | major | A film with no facts line gives the title one more line than the fixed limit allows | The limit is the room between the label and the facts line, or the panel's foot; Goal 2 without numbers; a no-facts case checked |
| R2-3 | minor | The measured panel movement combined two changes | Both variants named: the overview and the padding |
| R2-4 | minor | D32 had the overflow's order reversed | The padding gives way before the label |

- **Shared causes:** the two rules the trend names.

## Amendment close

- **Loop stop:** the Owner's decision at the trend's stop: fold round 2 and end the loop, the spec of 5.9 now carrying
  every case the looks raised; no further fix check.
- **Critical and major by look:** pass 1: 4 → 4 (fix check 1) → 2 (fix check 2).
- **Post-settle reread:** spec-review's coherence slice over the amended footprint (Goal 2, R11, R25 to R27, R35, the
  non-goals, § 6, D28 to D32, criteria 8, 12, 18 and 19, the Amendments record; tasks 5.5, 5.6, 5.8, 5.9, 5.10 and
  6.1, the scope and notes). One fold had run the PRD's "Open Questions" heading into criterion 19's last line,
  restored. The two copies of the criteria match; every requirement and task heading other than those the amendment
  changes matches the version before it. Lint clean.
- **Kept:** `adversarial-review/prompt-amendment-pass1-round2.md`, `report-amendment-pass1-round2.md`, and the settled
  `amendment-prd-final.md` and `amendment-tasks-final.md`.

## Verification — criteria walk

- **Date:** 2026-12-15, on `aca53c23`, with Task 6.1.a's fix in `d7ab2cfa`. **Runner:** the author's walk (not
  independent). **Result:** 16 criteria met (1 to 7, 9 to 11, 13 to 16, 18, 19); 17 open for staging (Task 6.2); 8 and
  12 superseded by the amendment. The Owner counted criterion 5 as met (9:25 am CT) and accepted R32 as met with the
  menu's touch test skipped in WebKit (10:37 am CT).

### Gates (full run)

- Backend `stack-check backend apps/`: 2,117 passed (run `313196a5`, m4-mini)
- Vitest: 181 files, 4,566 passed (`752e4b43`); lint (`58a5130e`), type-check after typegen (`3e43ede9`), contrast
  (`ecc3b703`): pass
- Ruff check, ruff format --check, pyright (0 errors): pass. Markdown lint of tracked files: 148, clean; the documented
  command exits red on a gitignored `frontend/playwright-report/` file (not in the config's ignores)
- Type drift: schema exported from the worktree's test stack is byte-identical to `openapi.json`; `api.ts` generated
  from it identical
- E2E Chromium, full: 130 passed, 1 skipped (CSP, by design) (`17d01f4a`)
- WebKit (`d8c9b759`) and Firefox (`80f30ddf`), `card-layout` + `list-order`: list-order all pass (Firefox's 3
  emulated-phone skips by design); card-layout's line test (`:23`) passes in both
- Red, then fixed in Task 6.1.a: `card-layout.spec.ts`' touch targets failed 10 of 10 outside Chromium (WebKit
  `9ea936b4`, Firefox `3a201d0b`). Firefox's own touch selection handles took the field's taps, and the spec turns them
  off; Playwright's WebKit fires no click after a cancelled `pointerdown`, which iOS fires (the Owner's iPhone opens
  the menu on staging), so the menu's touch test skips in WebKit. After the fix: WebKit `4e3aa182` (4 passed, 1
  skipped), Firefox `13f0007e` (5 passed), Chromium `0dde4cac` (5 passed)

### Criteria evidence

- 1: `card-layout.spec.ts:23`, Chromium full run, WebKit `d8c9b759`, Firefox `80f30ddf`
- 2: `card-sizes.spec.ts` phone (Explore, Library, Watchlist two across, Explore wholly in view) and 1280 seven columns
- 3: `cardLayout.test.ts` (R20 table, 768 → 4 of 180, 138 row one card, 120 → 138); every list via `cardLayout`
  (VirtualizedMovieGrid [Explore, Search], SequentialMovieGrid, GridSkeletonLoader, LibraryGrid, useRowCardLayout
  [OrderedMovieRow, PosterRowSection, WatchlistSection]); old rules gone
- 4: `card-sizes.spec.ts` resize test; `back-to-results.spec.ts` both tests
- 5: `cardMark.test.ts` (order, each list's set); LibraryFilms (Liked filter heart; bookmark), LibraryFavorites
  (bookmark with Liked filter), Watchlist grid, Home row, MovieCard signed-out; `list-order.spec.ts:392` heart;
  `tracking-journey.spec.ts` stars alone. Gap for the Owner: Next Up's row wiring has no rendering test
- 6: `card-title.spec.ts` (cold delay, handoff, keyboard, blur, Escape, crossing 4×55 ms, Tab scroll Explore and Next
  Up); `MovieCardTitle.test.tsx` (wait back after a second, scroll closes, after keyboard visit)
- 7: `MovieCard.test.tsx` no poster ×2, error, new path same card, "No Image" on generic placeholder
- 9: `card-layout.spec.ts` touch tests and 138px separation test, Chromium (red in WebKit/Firefox, above)
- 10: `OrderedMovieRow.test.tsx` press in pointer/touch/Enter/Space; `WatchlistPlace.test.tsx` Enter, Escape, tab on;
  `card-layout.spec.ts:417` touch
- 11: `WatchlistSection.test.tsx` removal cases (next, previous, large link, replacement links, heading) after a mark
  and after Log before/after refresh, moves between row and large card, Log open, visitor's focus kept; menu stays open
- 13: core migration test; mapping 255/256; refresh, stored detail, save writers; library builder; response factory;
  `api.ts` carries `backdrop_path`
- 14: `library.spec.ts:26`
- 15: axe baseline unchanged; Chromium scans pass; contrast-checks panel test 4.5:1 over black and white
- 16: ADR-061, ADR-062 (unique; redesign holds 060); privacy policy lists "backdrop", date December 15, 2026 from
  #322 (a later merge must move it); three coverage accounts updated; `on-backdrop` listed; R38 search clean
- 18: `MovieCardControls.test.tsx` icon pairs hover and menu, lock both places, Log icon, corner action, lock reason
  on press, menu closes after Log; `WatchlistCardScope` no badge on grid; `WatchlistCardActions` joins end;
  `LibraryFavorites` menu closes after list action
- 19: `home-watchlist.spec.ts` (sources by width/density, panel width cases, fallback to 500px, fresh-card match,
  whole genres and link name, long titles at 1280 and 390); LargeFilmCard, WatchlistSection, HeroArtwork tests
- 17 open (6.2); 8 and 12 stay `[~]`

## Verification review — pass 1

- **Date:** 2026-12-15. **Runner:** independent (headless Codex, gpt-6.3-astra, xhigh) on a disposable clone at
  `d7ab2cfa`. **Elapsed:** 12 minutes. Brief: `adversarial-review/prompt-verify-pass1.md`; report:
  `adversarial-review/report-verify-pass1.md`.
- **Rubric:** validate-criteria, adversarially: whether HEAD meets each selected criterion (1 to 7, 9 to 11, 13 to 16,
  18 and 19) through its named evidence; 8, 12 and 17 out of scope.
- **Findings by verified grade:** 2 major, 7 minor. The reviewer graded 4 major, 5 minor: the long title on the
  placeholder (F3) and the stale card after a refresh (F4) verified minor, the first as rare in the catalog, the second
  as predating this branch.
- **Dispositions, approved by the Owner 2026-12-15 (12:14 pm CT):** 7 fixes, 1 defer, 1 reject.

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| F1 | major | Escaping a title under the pointer turns off the hover wait for good | Fix: the title releases its hold when it closes; component and browser tests |
| F2 | major | Removing a film with its place field open sends focus to the neighbor's poster | Fix: field and badge one control in the focus record; test beside the badge case |
| F3 | minor | A very long title runs off the poster placeholder | Fix: long titles step the text down; a 255-character title checked in the browser at 138px |
| F4 | minor | A card kept across a refresh keeps an old title, year and score | Fix: the card's re-render check compares them; test |
| F5 | minor | The 1280px size check measures the grids against each other, not the page | Fix: both grids checked against the page's content width |
| F6 | minor | No rendering test shows Next Up leaving out the bookmark | Reject: the Owner counted criterion 5 met on this evidence |
| F7 | minor | The poster recovery test stops before the new image loads | Fix: the replacement loads and stays in place of the placeholder |
| F8 | minor | The Home browser check doesn't show the still behind the panel | Fix: the still covers the card, at full opacity, with the panel over it |
| F9 | minor | The privacy policy's effective date isn't new in this change | Defer: set at the merge; criterion 17 checks it on staging |

- **Shared causes:** F5, F7 and F8 each check a step short of the criterion's outcome (a proxy width, a retry's
  `src`, a decoded image); F1 to F4 are separate.
- **During the fixes:** clearing F1's stale state exposed a race in the keyboard handover between titles (criterion 6):
  closing the first title in the render that opens the next let the library close the next too. On the committed
  code, focus moved forward by script in Explore signed in lost both titles 5 of 5 (`d2425824`); the spec's handover
  step had passed only on the stale state. The Owner approved fixing it in this round (1:15 pm CT); it lands in 6.1.b.
- **Stop reason:** dispositions approved; the fixes land as Tasks 6.1.b (F1 to F4, the handover) and 6.1.c (F5, F7,
  F8). Next look, for the Owner: a fix check, then pass 2 (the cap).

## Verification review — fix check, round 1 since pass 1

- **Date:** 2026-12-15. **Runner:** independent (headless Codex, gpt-6.2-sol, xhigh, the fix-check route) on a
  disposable clone at `af76235a`. **Elapsed:** 11 minutes. Brief: `adversarial-review/prompt-verify-fixcheck1.md`;
  report: `adversarial-review/report-verify-fixcheck1.md`.
- **Rubric:** closure, behavioral grounding (probe-backed), propagation and completeness, new failure; over
  `d7ab2cfa..af76235a`, with pass 1's findings and approved actions, the author's corrections (F1's card hold, F3's
  steps, F5's width) and the handover change as the account.
- **Findings by verified grade:** 1 major, 4 minor. The reviewer graded the same.
- **Trend:** Criteria pass 1: 2 → 1. One complete pass, so no reading across passes; the round shows three of pass 1's
  repairs fixed a site rather than its rule (F1's hold, F3's length rule, F8's element-level check).
- **Author grounding before presenting:** the card's hold on the page's own pointer events passed four sequences and
  every existing title test in Chromium, 15 of 15 (`c9118fff`); the fading-title and card-year sequences fail on
  `af76235a` (`d1553aa4`). Fitting the placeholder's title by measurement fit every reviewed shape at 36px, 30px or
  24px except 255 wide glyphs, 20px over at 24px (`ea11a9a4`), hence a 20px step.
- **Dispositions, approved by the Owner 2026-12-15 (2:37 pm CT):** 5 fixes; R1-3 by measurement, over an exception to
  Goal 2.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| R1-1 | major | Moving onto a fading title can leave the hover wait off (a gap in F1's fix) | The card takes its hold from the page's own pointer events, not React's tree, which counts the portaled title as the card's; F1's card-hold plumbing comes out; three browser tests |
| R1-2 | minor | Moving from a closing title to its card's year ends the warm spell early (new, from F1's card-hold release) | R1-1's fix |
| R1-3 | minor | Titles still run off the placeholder: wide words, an all-caps subtitle, Japanese, wide glyphs | The title takes the largest of 48, 36, 30, 24 and 20px that fits, refit when fonts load; the browser check covers each shape at 138px |
| R1-4 | minor | The refresh test changes four fields at once | One case per field, each seen failing with only its comparison removed |
| R1-5 | minor | The Home still check passes a letterboxed image | A screenshot pixel beside the panel shows the stand-in still |

- **Shared causes:** the card's hold rides React's tree, which counts the portaled title as part of the card (pass 1's
  F1, R1-1, R1-2: two looks); checks a step short of the outcome (pass 1's F5, F7, F8; R1-4, R1-5: two looks).
- **Stop reason:** dispositions approved; the fixes landed as Tasks 6.1.d (R1-1 to R1-3, `24b1f225`) and 6.1.e (R1-4,
  R1-5, `eea0b2a8`). R1-1's scroll-close sequence held in every version tried, the one before pass 1's fixes included
  (`858a12f6`), so two of its three browser tests are kept. Next look, for the Owner: fix check round 2, then pass 2
  (the cap).

## Verification review — fix check, round 2 since pass 1

- **Date:** 2026-12-15. **Runner:** independent (headless Codex, gpt-6.2-sol, xhigh, the fix-check route) on a
  disposable clone at `eea0b2a8`. **Elapsed:** 11 minutes. Brief: `adversarial-review/prompt-verify-fixcheck2.md`;
  report: `adversarial-review/report-verify-fixcheck2.md`.
- **Rubric:** closure, behavioral grounding (probe-backed), propagation and completeness, new failure; over
  `af76235a..eea0b2a8`, with round 1's findings and approved actions, and the author's corrections (two of three
  browser tests kept, the `xl` step, the still's sample point) as the account.
- **Findings by verified grade:** 1 minor. The reviewer graded the same. Withstood: R1-1 and R1-2 (14 Chromium title
  tests), R1-4 (each comparison removed skips its update), R1-5 (letterboxing caught at each width and density).
- **Trend:** Criteria pass 1: 2 → 1 → 0. Reading: converging; the one finding left is minor, a sibling of R1-3's repair
  (the fit held at usual text, not larger), and the card's hold held.
- **Author grounding before presenting:** at 32px default text five of the placeholder check's six titles overflow on
  `eea0b2a8`, and at 24px the reviewer's widest-letter title (`4f106b4b`); with the title shrinking on past the last
  step, all fit at 16, 24 and 32px, 5 of 5 (`d91c16f0`).
- **Dispositions, approved by the Owner 2026-12-15 (3:16 pm CT):** 1 fix.

| # | Grade | Finding | Fix |
| --- | --- | --- | --- |
| R2-1 | minor | Larger default text still clips long titles on the placeholder (a gap in R1-3's fix) | Past the smallest step the title shrinks a tenth at a time until it fits; the false comment goes; the placeholder check also runs at 32px default text |

- **Stop reason:** disposition approved; the fix landed as Task 6.1.f (`8e309424`). R2-1 is minor, so fix checking
  ends with it. Pass 2 (the cap) is due by the
  re-inspection test, since round 1's fix changed the card's hold after pass 1 read it, and waits for the Owner's
  separate approval.

## Verification review — pass 2 (limit reached)

- **Date:** 2026-12-15. **Runner:** independent (headless Codex, gpt-6.3-astra, xhigh, the review route) on a
  disposable clone at `8e309424`. **Elapsed:** 17 minutes. Brief: `adversarial-review/prompt-verify-pass2.md`; report:
  `adversarial-review/report-verify-pass2.md`.
- **Rubric:** the selected success criteria as written (1 to 7, 9 to 11, 13 to 16, 18, 19), applied adversarially by
  `validate-criteria`, over `origin/main...8e309424`, with pass 1's and both fix checks' findings and fixes as prior
  findings.
- **Findings by verified grade:** 1 major, 6 minor. The reviewer graded the same. Four (P2-1, P2-4 to P2-6) need a
  changed browser default text size; none fails a criterion as written, which all hold at the usual 16px.
- **Author verification:** all six behavioral findings reproduced in Chromium (`9735eba4`, `4e6329b0`). The menu needs
  both a long title and 24px text (320px wide at 16px). At 390px with 24px text the untouched header pushes "Sign in"
  off `/login` too, so the cause is app-wide. Candidates grounded: the title's `overlap` keeps a 156px title inside a
  460px window, and the placeholder's reserved bands leave no letter under a visible corner control; the title and
  layout specs passed, 27 (`b88ddd89`).
- **Trend:** Criteria pass 1: 2 → 1 → 0; Criteria pass 2: 1. Reading: discovering, a new class (rem-sized parts
  against pixel budgets under a changed default text size; looks: fix check round 2, pass 2); with it deferred as
  app-wide, what remains for the cards is two minor local corrections.
- **Dispositions, approved by the Owner 2026-12-15 (4:02 pm CT):** 2 fixes, 5 defers.

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| P2-1 | major | Long title plus 24px default text pushes part of the touch menu off-screen | Defer: inbox, browser text sizes |
| P2-2 | minor | A long title can open partly above a short window (R8: never cut) | Fix: the title may overlap its poster when neither side has room; a short-window browser test |
| P2-3 | minor | A long placeholder title runs under the persistent corner controls | Fix: bands kept clear above and below the title; a touch-card browser test; the 32px test comment reworded |
| P2-4 | minor | Larger default text pushes the line below the card | Defer: inbox, browser text sizes |
| P2-5 | minor | Smaller text shrinks the badge's target; larger text widens the hover bar | Defer: inbox, browser text sizes |
| P2-6 | minor | Larger default text clips Home's label | Defer: inbox, browser text sizes |
| P2-7 | minor | The privacy policy's date is unchanged | Defer, as F9: set at the merge |

- **Inbox:** "Decide which browser text sizes the app holds up under", Work Unit, starting from prior art and best
  practice (the Owner's direction).
- **Stop reason:** converged with settled findings (the major deferred) at the cap; no third pass. P2-2 and P2-3
  landed as Task 6.1.g (`8d339ab5`); a fix check of them is recommended and waits for the Owner's approval.

## Verification review — fix check, round 1 since pass 2

- **Date:** 2026-12-15. **Runner:** independent (headless Codex, gpt-6.2-sol, xhigh, the fix-check route) on a
  disposable clone at `8d339ab5`. **Elapsed:** about 11 minutes. Brief: `adversarial-review/prompt-verify-fixcheck3.md`;
  report: `adversarial-review/report-verify-fixcheck3.md`.
- **Rubric:** closure, behavioral grounding (probe-backed), propagation and completeness, new failure; over
  `8e309424..8d339ab5`, with pass 2's findings and approved actions as the account.
- **Findings by verified grade:** 3 minor. The reviewer graded the same. Withstood: P2-2's containment (the 15 title
  cases in Chromium, the 255-character title whole at 1040×460) and P2-3's clearance at rest.
- **Author verification:** the reviewer's probe, rerun from the worktree (`6439a864`): at 1040×340 the slid title
  (y 176 to 332) covers the hover bar, a hit test on Watched reaches the title, and a press on Review or log opens no
  dialog until Escape closes the title; by keyboard, Tab from the poster reaches the badge, the list action and each of
  the bar's controls, none under the title, and Enter opens Review or log (`1495dd3e`); with the place field open on a 138px touch card, 13 to 15 letters lie under it,
  and under the hover zoom a few lie under the list action and the bar, none at rest. R8 and ADR-061 named no slide
  over the poster, and the three coverage accounts named neither the placeholder checks nor the short-window check.
- **Trend:** Criteria pass 1: 2 → 1 → 0; Criteria pass 2: 1 → 0. Reading: converged; the round's two behavioral
  findings are costs of P2-2's and P2-3's fixes in rare or transient states, and the third is documentation.
- **Dispositions, approved by the Owner 2026-12-16 (7:43 am CT):** 1 fix, 2 rejects.

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| P2R1-1 | minor | The slid title blocks the hover bar in a 340px-high window | Reject: accepted trade-off, written into R8 (the amendment of 2026-12-16, D33) and ADR-061 |
| P2R1-2 | minor | The open place field and the hover zoom cover placeholder letters | Reject: transient, while the control is in use; the title stays in the field's name and the hover title |
| P2R1-3 | minor | R8, ADR-061 and the coverage accounts omit the slide and the new checks | Fix: R8 amended with D33, ADR-061 updated, the three accounts describe the checks |

- **Stop reason:** converged; P2R1-3 is documentation only and minor, so fix checking ends with it. It landed as Task
  6.1.h (`a18fcc43`); the amendment's independent pass was offered and declined (Owner, 2026-12-16). The verification
  review ends here, and Task 6.1 closed (`a60d1286`).

## Code review — pass 1

- **Date:** 2026-12-16. **Runner:** independent (headless Codex, gpt-6.3-astra, xhigh, the review route), on
  disposable clones at `bae97a2d`, the target `c54667ee...bae97a2d` less the work unit's own records. Chunked on the
  Owner's choice (the methods list chunked review as not used here): three group reviewers in parallel (A, the card,
  its title and its line, 28 files; B, the controls, 35 files; C, sizing, Home's large card and the stored still, 60
  files), then one seam and aggregate reviewer over their reports, the interfaces between the groups and the four files
  that span them. **Elapsed:** about 25 minutes (10 to 13 for the groups, 12 for the aggregate). Briefs:
  `adversarial-review/prompt-code-pass1-{a,b,c,aggregate}.md`; reports: `adversarial-review/report-code-pass1-*.md`.
- **Rubric:** code-review-standard, applying implementation-audit's five dimensions and the root `AGENTS.md` review
  guidelines (repository contract coherence); the PRD's § 5 as the scope boundary.
- **Author check:** 2 minor (F27, F28), from the aggregate diff; the mechanical scans found no debug code, markers,
  planning references, stale names or comment-style breaks.
- **Findings by verified grade:** 6 major, 22 minor (26 from the review, 2 from the author check). The reviewers graded
  10 major; four were graded minor on verification (F7, a 150 ms window; F8, 8px past a 320px window; F9, a 43px
  window at 320px under a long query; F10, a jump between two widths 16px apart). None refuted.
- **Author verification:** each finding against source and `main`; five by Chromium probes: the title closes with the
  pointer resting 2px from the poster and stays at 6px and 10px (F1); axe fails `aria-required-children` on the open
  touch menu at 320px and 390px (F2); the menu runs x 8 to 328 at 320px and fits at 390px (F8); the first grid row stays
  mounted while visible on Explore (top 244px) and Search with a 75-character query (top 332px) at 320px and 390px, but with a 107-character query (top 392px) it unmounts while up to 43px of it shows at the
  usual text size, which the first probe's 20px steps missed (F9, found while building the fixes);
  a focused Next Up poster sits flush with the row's clip box, its ring gone at top and left (F11).
- **Shared causes:** type and spacing in `rem` inside layouts budgeted in pixels: F4 to F6, F12 to F15 and F8's
  larger-text part, the app-wide cause the text-size inbox entry holds. The new specs measuring by DOM queries and
  unchecked boxes: F21, F22 and F25, fixed at one geometry helper.
- **Dispositions, approved by the Owner 2026-12-16 (10:08 am CT):** 18 fixes, 9 defers, 1 reject.

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| F1 | major | A 4px strip of the gap between poster and title closes the title (R34, criterion 6) | Fix: the band covers the whole gap; a browser step resting 2px from the poster |
| F2 | major | The touch menu owns a status region (`aria-required-children`; criterion 15) | Fix: the announcement outside the menu; the open menu scanned before and after a locked Watched |
| F3 | major | The privacy policy keeps December 15 | Defer: the merge day, at the merge with `main` |
| F4 | major | A long title can be taller than the window at 32px default text | Defer: text-size inbox entry |
| F5 | major | Next Up's badge targets follow the text size (42px at 14px; overlap the menu's at 32px) | Defer: text-size inbox entry; the 6px inset is R16's |
| F6 | major | The large card clips a short title at 32px default text | Defer: text-size inbox entry |
| F7 | minor | Keyboard focus arriving in the title's closing delay loses it | Fix: focus keeps the title through the delayed close; a component test |
| F8 | minor | The touch menu runs past a 320px window with a long title | Fix: capped at the window's width; a 320px browser step; the larger-text part deferred |
| F9 | minor | The catalog grid's virtualizer has no scroll margin | Fix (changed from Defer, below): the grid's offset as its scroll margin, `LibraryGrid`'s pattern; a 320px Search step |
| F10 | minor | The large card keeps the other layout's panel after a jump across 1024px | Fix: measure on any size change; a browser resize test (it fails in WebKit and Firefox; Chromium re-measures) and a component test |
| F11 | minor | Rows clip the poster's focus ring | Fix: room for the ring in the rows; a browser step |
| F12 | minor | The line's padding grows with text size | Defer: text-size inbox entry |
| F13 | minor | The Last watched date overruns a 138px card at 32px | Defer: text-size inbox entry |
| F14 | minor | The hover bar outgrows a 138px poster at 32px | Defer: text-size inbox entry |
| F15 | minor | The catalog's 1400px ceiling binds at larger text | Defer: text-size inbox entry |
| F16 | minor | Next stays enabled at the last card in a row narrower than a card | Fix: end state agrees with the arrow's last stop; a test at 120px |
| F17 | minor | The signed-out mark test checks before the session resolves | Fix: await the signed-out state |
| F18 | minor | The journey presses Watched and Like by touch only | Reject: as on `main`; the hover bar's marks are component-tested |
| F19 | minor | The dated Library view isn't scanned | Fix: scan once ready; the 138px point rejected |
| F20 | minor | The new Library test stubs reads on staging | Fix: skip on staging |
| F21 | minor | New specs use lookups the testing strategy prohibits | Fix: accessible lookups; geometry and paint in one helper |
| F22 | minor | The placeholder check passes with a corner control missing | Fix: each control checked by name |
| F23 | minor | Control tests build records the database refuses | Fix: matching ids, implied marks |
| F24 | minor | `WatchlistSection.test.tsx` is 978 lines | Fix: focus and dialog cases in their own file |
| F25 | minor | Unchecked boxes and uncommented casts in the new tests | Fix: checked helper; a faithful fake or a comment |
| F26 | minor | New cross-directory imports skip `@/` | Fix: `@/` into `src`; `../tests` stays |
| F27 | minor | `boxShadow="none"` left on the card | Fix: removed |
| F28 | minor | The card's comment says the title opens "above" | Fix: over the poster, above when there's room |

- **F9 changed from Defer to Fix** (Owner, 2:19 pm CT 2026-12-16), once finer steps showed it at the usual text
  size: 19 fixes, 8 defers, 1 reject.
- **Inbox:** F4, F5 with its overlap, F6, F13 and F15 added to "Decide which browser text sizes the app holds up under".
- **Fixes:** landed as one commit, `9d58b2c3` (Task 6.3; amended from `415ed835` on the Owner's approval to skip the new
  Search check on staging and correct the message's count): three Codex batches, then F10 by hand after it passed in
  Chromium and failed in WebKit and Firefox, then F9 with a failing-first Search step at 320px.
- **Next:** the fixes land as Task 6.3, built by headless Codex in three batches (the Owner's approval), with one
  commit; a fix check is recommended (F1 and F2 material; F7, F8, F10, F11 and F16 behavioral). Criteria 6 and 15
  hold once F1 and F2 land.

## Code review — fix check, round 1 since pass 1

- **Date:** 2026-12-16. **Runner:** independent (headless Codex, the fix-check route, gpt-6.2-sol, xhigh; the run records no model, and its exit 0 rules out the
  fallback) on a
  disposable clone at `9d58b2c3`. **Elapsed:** about 20 minutes. Brief: `adversarial-review/prompt-code-pass1-fixcheck1.md`;
  report: `adversarial-review/report-code-pass1-fixcheck1.md`; probes: kept outside the repository.
- **Rubric:** closure, behavioral grounding (probe-backed), propagation and completeness, new failure; over
  `bae97a2d..9d58b2c3`, with pass 1's findings and approved actions as the account; the code review's standing rules.
- **Findings by verified grade:** 5 minor, the reviewer's grades. Withstood: the eight changed Chromium specs (68 cases)
  and 11 component files (247 cases) in its runs; F9's first row at 320px against a zero-margin virtualizer; F16 at
  120px.
- **Author verification:** C1R1-1 at source (the focus handoff runs only on focus, and neither leave handler hands
  over) and by the reviewer's probe rerun from the worktree: Tab while the pointer is on the poster, then the pointer
  leaves, and the title is gone in 450 ms; the other order keeps it (`6aa8f9eb`). C1R1-2: § 6 of
  the PRD says the panel measures again when "the card's width changes"; ADR-062, the completion document and the
  code's comments don't state the trigger. C1R1-3: the three `.and()`
  lookups in `card-title.spec.ts` are new (none on `main`), and the narrowing list omits `and`; also new and missed by
  F21, `card-layout.spec.ts` reads `document.activeElement` in a click listener. Each `.and()` can be a state read on the found element. The remaining reads (the card's
  screenshot paint, the balanced reference lines, the padding bounds, the grid's rectangles) read found elements or
  their own measuring elements, which the rule allows; the approved action's "in one helper" is narrowed to the
  reads that needed lookups. C1R1-4: `paintedBoxes` filters on background
  only; `compositeOpacity` is in the same helper; the two controls checked (the touch menu button, the badge) are
  opaque at rest on touch. C1R1-5: 810 and 802 lines (785 and 767 before). R32 and criteria 1 and 9 name `card-layout.spec.ts` for the line
  and the touch targets; criterion 7 (the placeholder) and 19 (the panel) name no spec.
- **Shared cause:** C1R1-3 and C1R1-5: the new specs weren't checked against the testing strategy's structure rules.
  Swept: no other `.and()` or new focus read; on file size, `list-order.spec.ts` (1,431 on `main`, now 1,491),
  `MovieCard.test.tsx` (1,005, now 1,248), `WatchlistArrange.test.tsx` (815, now 822) and `MovieDetail.test.tsx` (918,
  unchanged) were already past 800 on `main`; the branch added 60 lines to `list-order.spec.ts`, 243 to
  `MovieCard.test.tsx` and 7 to `WatchlistArrange.test.tsx`. The backend tests it changed are all under 800.
- **Trend:** code pass 1: 6 major, 22 minor → round 1: 0 major, 5 minor.
- **Dispositions, approved by the Owner 2026-12-16 (3:33 pm CT):** 4 fixes, 1 fix in part (C1R1-3's narrowing
  approved with it).

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| C1R1-1 | minor | Keyboard focus that arrives while the pointer is on the poster or title loses the title when the pointer leaves (F7) | Fix: hand over on either pointer leave while the poster has `:focus-visible`; a `card-title.spec.ts` step for both orders, then blur and Escape, failing first |
| C1R1-2 | minor | The PRD's § 6 still says the panel measures again only on a width change (F10) | Fix: "size" for "width", with a dated amendment line (wording-level, no independent pass) |
| C1R1-3 | minor | `.and()` lookups outside the strategy's narrowing list; geometry reads left in the specs (F21) | Fix in part: the three `.and()` as state reads on the found element, `hovered` dropped; the click listener's focus read into the helper. Narrow the rest: reads of found elements stay, as the rule allows |
| C1R1-4 | minor | `paintedBoxes` counts a fully transparent control as painted (F22) | Fix: leave out boxes with zero composite opacity; the reviewer's transparent case checked |
| C1R1-5 | minor | `card-layout.spec.ts` and `home-watchlist.spec.ts` pass the 800-line split rule | Fix: the placeholder title checks into `card-placeholder.spec.ts`, the wide panel's into `home-watchlist-panel.spec.ts`; the accounts, the spec counts and the merge-day WebKit and Firefox list follow, with one WebKit and one Firefox run of the placeholder spec now. The four files over the limit on `main`: inbox |

- **Fixes:** `fe878038` (Task 6.4). C1R1-1 also covers a title keyboard focus opened, which closed once the pointer
  crossed its poster and left (failed first, `1247d7ad`); the library's leave handlers run after the card's, so the
  handover waits for them. Checks: `9435c3bf`, `afbbdbfe`, `b2739f27`, `c48aa49a`, `7304c20e`, `ac23e580`,
  `eae625a5`; the full Chromium run (`b92383e9`) failed once at a `list-order.spec.ts` sign-in, before any card, and
  that spec alone passed 20 of 20 (`393236a3`): load suspected, cause unproven, captured in the inbox (the Owner,
  2026-12-17, 7:38 am CT).
- **Next:** a round-2 fix check over `9d58b2c3..fe878038`, approved by the Owner 2026-12-17 (7:38 am CT) on the
  recommendation that changed from pass 2 first: the title's handover rests on the library's handler order, and F7's
  repair came back incomplete. Then pass 2.

## Code review — fix check, round 2 since pass 1

- **Date:** 2026-12-17. **Runner:** independent (headless Codex, the fix-check route; the ledger records gpt-6.2-sol,
  xhigh, exit 0) on a disposable clone at `fe878038`. **Elapsed:** about 12 minutes. Brief:
  `adversarial-review/prompt-code-pass1-fixcheck2.md`; report: `adversarial-review/report-code-pass1-fixcheck2.md`;
  probes: kept outside the repository.
- **Rubric:** closure, behavioral grounding (probe-backed), propagation and completeness, new failure; over
  `9d58b2c3..fe878038`, with round 1's findings, their approved actions and C1R1-3's narrowing as the account.
- **Exposure:** the brief excluded the task list, but `git diff 9d58b2c3..fe878038` includes it, and the reviewer says
  it saw that patch (Task 6.4's record: the handover's mechanism and the runs). Its findings rest on source and its own
  probes. Round 1 did not see it: its events hold only the file's name, from `--stat` and `--name-status`. The Owner counts round 2 as independent, with this noted. Pass 2's brief gives its diff with exclusion pathspecs.
- **Findings by verified grade:** 2 minor, the reviewer's grades. Withstood: the title kept in all three orders at
  `fe878038` and closed at `9d58b2c3`, a newer tooltip taking over, Escape under the pointer (a two-revision Chromium
  probe); the PRD's size amendment against both same-width resizes in Chromium and WebKit; `paintedBoxes` at zero and
  partial opacity; the split's cases and the three accounts; 46 focused Chromium cases and eight WebKit spot checks.
- **Author verification:** C1R2-1: R8's list of closes says "The pointer leaves the poster and the title: it closes
  after 150 ms (R9)", with no exception for keyboard focus, which F7 (pass 1) and C1R1-1 approved and the code and the
  testing strategy's account hold; no ADR or other document states the close. C1R2-2: `card-sizes.spec.ts:67` reads
  `document.documentElement` inside the grid's `evaluate()`, outside both the allowed lookups and C1R1-3's narrowing
  (the round-1 verification counted the grid's rectangles and missed this read). A read of all 28 `evaluate` calls
  the branch added to its changed specs, and the 11 in `home-watchlist-fixture.ts`, found three more of the kind:
  `back-to-results.spec.ts:94,126` (the root's scroll height; one more at 162-166 predates the branch),
  `tracking-journey.spec.ts:99` (`parentElement?.parentElement` from the card to the grid, which `ancestor` does),
  and `card-title.spec.ts:443` (the fade test's listener finds the tooltip by its role attribute and text). The rest
  read found elements, the window, or the spec's own measuring elements, or set the page up.
- **Shared cause:** the lookup rule's sweeps went by pattern (pass 1: selectors; round 1: `.and()` and focus reads)
  instead of reading each `evaluate`; this round's sweep read them all.
- **Trend:** code pass 1: 6 major, 22 minor → round 1: 0 major, 5 minor → round 2: 0 major, 2 minor.
- **Dispositions, approved by the Owner 2026-12-17 (10:11 am CT, "yes, agreed"):** 2 fixes as proposed, the lookup
  line as a narrowing, the predating read included, no independent amendment pass, round 2 counted independent with
  its exposure noted, and no round-3 fix check: pass 2 follows Task 6.5.

| # | Grade | Finding | Proposed |
| --- | --- | --- | --- |
| C1R2-1 | minor | R8 still closes a keyboard-focused title on pointer exit (C1R1-1) | Fix: R8's close bullet (line 167) gains the keyboard-focus exception, with an Amendments line dated 2026-12-17; the author's amendment check (assess-draft-readiness); the independent amendment pass offered, declining recommended (it records behavior already approved and built, and pass 2 reads the PRD against the code); no ADR (a tactical close rule); no criterion changes (criterion 6 states no close on pointer exit). The PRD's other close statements (R8's other bullets, R9, the test lists, § 9) were swept and hold |
| C1R2-2 | minor | `card-sizes.spec.ts` looks up the document root inside `evaluate()` (C1R1-3) | Fix, with a line for the rule approved as a narrowing: inside a spec's `evaluate()`, reads and actions on the element it was called on, the window's own state (scroll, size, frames), elements the spec creates to measure with, and setup that writes the page before the test and reads nothing back (the injected styles, the root's default text size) stay; any other element reached (the document root's measurements, a walk to a parent, a listener finding an element by attribute) goes through `page-geometry.ts`. So: helpers for the page's width and scroll extent (`card-sizes.spec.ts:67`, `back-to-results.spec.ts:94,126`), `ancestor` at `tracking-journey.spec.ts:99` (the redesign's hunks are at 279-319, clear of it), the fade sampler (`card-title.spec.ts:443`), and the strategy's list of what the helper holds. Separately, the predating read at `back-to-results.spec.ts:162-166` through the same helper (recommended) |

- **Verification scope:** neither fix is at the `full` scope (no behavior, authority or contract changes: a PRD
  sentence recording approved behavior, and test lookups moved into a helper).
- **Not proposed:** the strategy's e2e tree lists no new helper module, but it also omits five that predate the branch
  (`list-order-account.ts`, `login.ts`, `suggestion-rows.ts`, `tracking-fixture.ts`, `tracking-input.ts`), so the tree
  lists helpers selectively and the two new ones follow it.
- **Fixes:** built as Task 6.5, uncommitted; checks `28a08a48` (type-check), `3611a5db` (four specs in Chromium, 27
  passed).
- **Next:** a round-3 fix check is offered after the batch, declining recommended (minor fixes below the `full` scope;
  `review-model.md`'s local adaptation); then pass 2 (complete), recommended on pass 1's 6 major.

## Code review — pass 2

- **Date:** 2026-12-17. **Runner:** independent (headless Codex, gpt-6.3-astra, xhigh, the review route; each run's
  ledger line records the model, all exit 0), on disposable clones at `0079bc79`, the target `c54667ee...0079bc79` less
  the task list, the completion record and the draft (by pathspec in the briefs). Chunked as pass 1, on the Owner's
  choice for this review: groups A (28 files), B (37) and C (64) in parallel, then the seam and aggregate reviewer over
  their reports and its five files (`page-geometry.ts` added). **Elapsed:** about 25 minutes (8 to 13 for the groups,
  12 for the aggregate). Briefs: `adversarial-review/prompt-code-pass2-{a,b,c,aggregate}.md`; reports:
  `adversarial-review/report-code-pass2-*.md`; probes: kept outside the repository.
- **Rubric:** as pass 1, with pass 1's findings, both fix-check rounds and the two approved lookup narrowings as prior
  findings; the PRD's § 5 as the scope boundary.
- **Author check:** none. No debug code, markers, planning references or comment-style breaks in the target's added
  lines (frontend, backend, e2e).
- **Findings by verified grade:** 3 major, 13 minor (labels P2-1 to P2-16, in the aggregate's order; its origin in
  brackets). The reviewers graded 4 major; P2-3 is graded minor on verification. None refuted.
- **Author verification:** the aggregate's probe, run from the worktree as a temporary spec (arc-offload
  `d4dc3c4d`, Chromium), reproduced P2-1 (after Tab to Movie 7 under a parked pointer, scrollY 392, no title open),
  P2-2 (an overlapping title open again 850 ms after Escape, at 460px and 340px), P2-3 (the last line at y 335 to 349
  in a 340px window), P2-4 (a 5px wheel closes the keyboard title after a crossing), P2-11 (9 refused requests in 1.7 s
  at scrollY 0), P2-12 (focus on BODY, Retry shown), P2-13 (focus at x 3610 in a row spanning 28 to 1237; the other
  order stays in view), P2-14 (Movie 29 unmounted, `boundingBox` times out; a wheel mounts it) and P2-8 (`display:none`
  gives a zero box, `visibility:hidden` the full box). At source: zag's trigger sends `pointer.move` on `pointerover`
  unless the event is prevented, and from `closed` opens at once while another tooltip shows, at the card's shared
  delay (0 right after a title) otherwise, so a scroll or a vanishing title under a resting pointer opens a title
  (P2-1, P2-2); `onOpenChange` copies the last cause into `openedBy` when the pointer's return cancels the close
  (P2-4); `openList` gives signed-out journeys personal records (P2-5); `validatePair` resolves the foreground over the
  theme background, and the new `parseColor` accepts translucent foregrounds (P2-6); the refresh test flips
  `user_watched` with like, rating and entries (P2-7); `MoviePlaceInput` keeps the unranked mode and an unused third
  `onPlace` argument with both callers numeric (P2-9); the component styling strategy has no `on-backdrop` (P2-10).
  P2-11 on `main` (`c54667ee`, a disposable clone) against the branch, the same probe: a first page of 20, then 429s,
  gave 9 refused requests at scrollY 0 on `main` and 10 on the branch; a first page of 28 gave 0 on `main` and 11 on
  the branch. The loop is live on `main` on arrival; the branch adds the longer first page. P2-14's `boundingBox` wait,
  P2-15's cursor arithmetic and P2-16's `moviePage` records are on `main` too, the branch's denser grid or new checks
  newly reaching them. P2-9: `main` and the redesign still pass `position={null}` from `MovieCardActions`, which the
  redesign leaves as on `main`, as it does `MoviePlaceInput`, `WatchlistSection`, `VirtualizedMovieGrid` and
  `MovieCardTitle`; after the merge no caller passes a null position.
- **Regrade:** P2-3 to minor: it takes a title of 255 of the widest capitals (348px tall at the title's 288px width);
  the 255-character title in ordinary capitals that the amendment was written for is 156px tall and fits a 340px
  window.
- **Same defect elsewhere:** the card's control names use the same library trigger, so a control coming under a parked
  pointer opens its name and displaces a keyboard title the same way (P2-1's fix covers them). The other branch-added
  specs give no signed-out journey personal records (swept at the build).
- **Shared causes:** (1) the title's record follows events, not what the visitor did: a `pointerover` from a scroll or
  a vanishing title counts as the pointer arriving (P2-1, P2-2), and the last event's cause overwrites a keyboard
  visit's (P2-4); the same component as F1, F7 and C1R1-1. (2) Browser fixtures in shapes the server never sends
  (P2-5, P2-15, P2-16; F23 for component tests). (3) The painted check, a third time (F22, C1R1-4, P2-8). (4) The denser
  grid reaches the next page's threshold on arrival, exposing older assumptions (P2-11, P2-14).
- **Trend:** code pass 1: 6 major, 22 minor → round 1: 0, 5 → round 2: 0, 2 → pass 2: 3 major, 13 minor. Falling, not
  converged. The title is the one component in every look (F1, F7, C1R1-1, C1R2-1, P2-1, P2-2, P2-4): the card keeps
  its own record over the library's machine and reads the library's events as the visitor's intent. A rework, the card
  deciding from real pointer movement and focus and the library only placing and showing the title, would retire that
  class; it is a larger change this late. Recommended: the local rule now (P2-1), and the rework proposed if pass 3
  finds another title case.
- **Verification scope:** `full` for P2-4, P2-9, P2-12 and P2-13 (behavior or a shared component's contract); P2-1 and
  P2-2 are material. The rest are below it.
- **Dispositions, approved by the Owner 2026-12-17 (11:04 am CT, "yes, agreed"):** 12 fixes, P2-3 accepted as a stated
  limit, P2-11 an errand from `main`, P2-15 and P2-16 one captured errand.

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| P2-1 (A-1) | major | A parked pointer displaces the title of a poster reached by Tab | Fix, with a PRD rule (R9, a design decision with ADR `none`, a dated amendment): a poster or a control that comes under a pointer at rest, as the page or a row scrolls or as a title over it closes, opens nothing until the pointer moves. A `pointerover` with no movement since the last pointer event is prevented before the library reads it, for titles and the card's control names; a browser step tabbing across a row under a parked pointer, failing first |
| P2-2 (A-2) | major | Escape reopens a title that overlaps its poster under a resting pointer | Fix: P2-1's rule; a browser step, Escape with the pointer in the overlap, closed after the fade, failing first |
| P2-3 (A-3) | minor (reviewer: major) | The longest title of the widest letters runs 9px past a 340px window | Accept the limit: R8 states it and a dated amendment records it, over widening the title, a new rule for every long title; no code change |
| P2-4 (A-4) | minor | A crossing back to the poster makes a keyboard title close on scroll | Fix: the pointer's return keeps a keyboard visit's origin; a browser step, failing first |
| P2-5 (A-5) | minor | Signed-out title journeys get personal records | Fix: `openList` gives them none |
| P2-6 (B-1) | minor | The contrast check can pass invisible touch-menu dots | Fix: the foreground resolved over its backing; a translucent case that fails |
| P2-7 (B-2) | minor | Refresh tests can miss a stale Like or a locked Watched | Fix: those cases start watched and change only their field, checked before and after |
| P2-8 (B-3) | minor | Hidden corner artwork passes the paint check | Fix: `paintedBoxes` leaves out hidden elements and empty boxes; the two hidden cases checked |
| P2-9 (B-4) | minor | The place field keeps the removed numbered join's mode | Fix: the unranked mode and the third argument removed |
| P2-10 (B-5) | minor | The component styling strategy omits `on-backdrop` | Fix: documented with its backing |
| P2-11 (C-1) | major | Explore repeats a refused next page with no input | Errand from `main`, captured for project-manager.CX to order: live on `main` on arrival with an ordinary first page; stop automatic pagination after a failure until Retry, as `LibraryGrid` does, test red first. This branch's merge carries the fix in from `main` |
| P2-12 (C-2) | minor | A failed refresh after a save leaves Home's focus on the page | Fix, with a PRD rule (R15, a dated amendment): focus lost with a film when the section can't load the list goes to the section's Retry (`FilmSection`'s, as on `main`); tests for a mark and for Log |
| P2-13 (C-3) | minor | Log can return focus to a control out of the row's view | Fix: the restored control is brought into view; a browser step for both refresh orders |
| P2-14 (C-4) | minor | The Browse journey can wait for an unmounted card | Fix: it checks the card is mounted before measuring and keeps scrolling while it isn't |
| P2-15 (C-5) | minor | The restoration fixture's cursor is a film offset | Capture with P2-16 as one errand: the browser specs' catalogue fixtures as the server sends them (the fixture predates the branch) |
| P2-16 (C-6) | minor | Catalogue checks serve films the pipeline rejects | Capture: as P2-15; the errand moves the placeholder checks to lists that allow a missing poster |

- **Next:** the fixes as Task 6.6, the PRD's three amendments with their readiness check; a fix check (recommended:
  material fixes); pass 3 recommended on pass 2's 3 major, on its own approval (the code review's loop has no pass cap:
  `archive-completed.md` § 5).
- **Fixes (Task 6.6, `7dc726c5`, 2026-12-17):** all 12, each test failing first except two named in the task
  list (the close-first Home order, written after the fix as a guard, and the probe's `visibility: hidden` case, which
  the red run never reached). The control props of P2-1 were shown needed by removing them: with the poster fix alone the
  keyboard's title is gone once the scroll settles, with no name showing (`99bcffbb`, `1a85c8cc`, sampled in
  `e7351a03`); controls crossing under the pointer mid-scroll are the suspected cause. Every red was a title lost or
  reopened; none saw a name open under a resting pointer. The PRD's three amendments: readiness ready; a sweep of R8, R9, the title
  test list and criteria 6 and 11 found nothing contradicted. Found, not fixed: Retry pressed by keyboard unmounts
  while the list refetches (as on `main`), dropping focus to the page; captured as an inbox errand on the Owner's
  approval (12:01 pm CT).

## Code review — fix check, round 1 since pass 2

- **Date:** 2026-12-17. **Runner:** independent (headless Codex, the fix-check route; the ledger records gpt-6.2-sol,
  xhigh, exit 0) on a disposable clone at `7dc726c5`. **Elapsed:** 15 minutes. Brief:
  `adversarial-review/prompt-code-pass2-fixcheck1.md`; report: `adversarial-review/report-code-pass2-fixcheck1.md`;
  probes: kept outside the repository; clone removed.
- **Rubric:** closure, behavioral grounding (probe-backed), propagation and completeness, new failure; over
  `0079bc79..7dc726c5` without the task list (exclusion pathspec), with pass 2's findings, their approved actions and
  the approved deferrals as the account.
- **Exposure:** none found: the reviewer's events name the task list only inside exclusion pathspecs, and `.arc/user/`
  only as text in the documents it read.
- **Findings by verified grade:** 5 minor, the reviewer's grades. Withstood: the four new title steps at HEAD, each
  failing when the browser probe restored the old behavior; the four focused Vitest files; Log's control in view in
  both refresh orders under a stricter probe; transparent dots 8.52:1 before, 1:1 after; the paint probe's hidden and
  empty boxes; the Browse and list-order journeys in Chromium.
- **Author verification:** C2R1-1 reproduced from the worktree (arc-offload `8258574b`, the reviewer's probe ported):
  with the resting-pointer rule active the keyboard title closes as a wheel scroll brings its own poster under the
  pointer parked on the title; with the rule bypassed it stays. A regression of Task 6.6. C2R1-2: the dialog hides the
  page from the default role lookup (`hideContentBelow`), so `card(second.title)` counts 0 while Log is open whether or
  not the refresh landed. C2R1-3: Goal 2 names Home's large card as the only exception, and R8's first bullet says
  "never cut". C2R1-4: `validatePair` resolves the foreground over the backing, so a missing backing leaves `fg`
  undefined and the reason names `pair.fg`. C2R1-5: the reads are as stated; the breach is not. The strategy moves
  only reads that reach past a found element into `page-geometry.ts`, and round 2's sweep classed reads of the window
  as allowed; `card-title.spec.ts` read `window.scrollY` before Task 6.6, as `main`'s specs do.

| Label | Grade | Finding | Proposed disposition |
| --- | --- | --- | --- |
| C2R1-1 | minor (new) | A keyboard title closes when a scroll brings its own poster under the parked pointer | Fix: a resting pointer arriving on a poster whose title keyboard focus holds open reaches the library, which cancels its close; posters and controls without an open title still open nothing; a browser step, failing first. No PRD change (R9 governs opening; R8 keeps the keyboard's title) |
| C2R1-2 | minor (P2-13) | The refresh-before-close step can miss the refresh | Fix: while Log is open, the step checks the card's removal through lookups that include hidden elements; in the close-first order it checks focus is back on the opener before releasing the refresh |
| C2R1-3 | minor (P2-3) | Goal 2 and R8's first bullet omit the accepted limit | Fix: Goal 2 and the bullet name it, and P2-3's amendment line says so |
| C2R1-4 | minor (new) | A missing backing is reported as a missing foreground | Fix: the reason names the first backing layer that doesn't resolve, before the foreground; a test, failing first |
| C2R1-5 | minor (new) | New title steps read the scroll position outside `page-geometry.ts` | Decline: no rule is broken (see the verification); moving page-level reads would be a repository-wide rule change |

- **Trend:** pass 2: 3 major, 13 minor → round 1: 0 major, 5 minor (one a regression of the fixes).
- **Rework stance:** C2R1-1 is another title case, this time from P2-1's rule meeting D34's keep. The stance was to
  propose the rework if pass 3 finds another; recommended: the narrow fix now, and the rework proposed if pass 3 finds
  one more.
- **Dispositions, approved by the Owner 2026-12-17 (12:42 pm CT, "yes, agreed"):** C2R1-1 to C2R1-4 fixed as Task 6.7,
  C2R1-5 declined, the narrow fix for C2R1-1 with the rework stance kept for pass 3, and pass 3 next with no round-2
  fix check.
- **Fixes (Task 6.7, `481f9ae3`, 2026-12-17):** C2R1-1 to C2R1-4, each test failing first (`a8bcff4c`, `e78a6ce8`);
  C2R1-2's refresh-first step shown to fail without P2-13's scroll into view (`4fcaef05`). Pass 3 started on
  `481f9ae3`.

## Code review — pass 3

- **Date:** 2026-12-17. **Runner:** independent (headless Codex, the review route; the ledger records gpt-6.3-astra,
  xhigh, exit 0 for all four) on disposable clones at `481f9ae3`: three scoped groups (A the card and title, B the
  controls, C sizing and Home) and the seam aggregate. **Elapsed:** about 22 minutes. Briefs:
  `adversarial-review/prompt-code-pass3-{a,b,c,aggregate}.md`; reports beside them; probes kept outside the repository; clones removed.
- **Rubric:** the code review's standard, the five implementation-audit dimensions and repository contract coherence,
  over `c54667ee...481f9ae3` without the task list, completion record and draft; pass 1, its two fix checks, pass 2 and
  its fix check as prior findings, with the lookup rule's approved narrowings.
- **Exposure:** none: no reviewer printed the task list, the completion record or anything under `.arc/user/`.
- **Findings by verified grade:** 2 major, 8 minor (P3-1 to P3-10, the aggregate's order). Withstood: the marks,
  card heights and row estimates, the stored still's path, the menu's live region, the paint and contrast checks, the
  ADRs and accounts, and the limit's statement across Goal 2, R8 and D37.
- **Author verification:** the aggregate's probes run from the worktree (arc-offload `213ac9cd`, Chromium): P3-1 (the
  field kept 3 after Escape and Tab sent the move), P3-2 (mouse parked before the scripts ran; after Tab, Movie 7
  focused with no title), P3-3 (Movie 7's title open under the pointer; after Tab, focused and hovered, gone), P3-4
  (the focused field at x 323 to 371 in a row ending at 356, both `isMobile` runs), P3-7 (Log's control at y 20 and
  Retry at y 0, under the header by `elementFromPoint`), P3-8 (the focused opener at x 3813) and P3-9 (8 films at
  332px: 1635 of 1635 with Next disabled; at 616px, 544 of 849 with Next enabled). The run exited 1 on one probe, the
  non-mobile touch case, which found no badge without `isMobile` and timed out; P3-4 rests on the other two. P3-1 on
  the ordinary path (`ddae893f`): with the pointer left on the badge, Escape cancels and nothing moves; with it drifting
  onto the card's own poster, or its Watched control, while typing, the title or name opens, Escape is swallowed and
  Tab sends the move. The library's `trackEscapeKey` stops Escape in document capture, ahead of React. The control-name
  route is on `main` too (`main` has the controls' tooltips and the field's Escape); the poster's title is the
  branch's. P3-5, P3-6 and P3-10 confirmed in source (`createMockMoviePage` gives 0 pages for none, as
  `backend/apps/core/pagination.py` does; `moviePage(1, 0, null)` gives 1). `main` comparisons: P3-9's write-then-read
  order is on `main` (`usePosterScroll.ts`), though the branch's resize test claims the final page holds; P3-7 and P3-8
  are in focus handling the branch adds (`main`'s `WatchlistSection.tsx` has none).
- **Title class:** P3-1 to P3-3 are the title again (with F1, F7, C1R1-1, C1R2-1, P2-1, P2-2, P2-4 and C2R1-1). The
  stance's trigger has fired: the rework is proposed. P3-2 shows a global last-position record can't tell a pointer
  parked since load from a moving one; P3-3 is R8's scroll rule going by who opened the title rather than who holds it.

| Label | Grade | Finding | Proposed disposition |
| --- | --- | --- | --- |
| P3-1 (A-1) | major | Escape with a title or control name open leaves a Next Up move pending | The title rework (below), with titles and the card's control names closing on Escape without swallowing it |
| P3-2 (A-2, B-2) | major | A mouse parked since load displaces the title reached by Tab | The title rework: only a pointer move the poster or control receives, at a changed position, opens anything; arrivals never do |
| P3-3 (A-3) | minor | Tab closes the title of a poster already under the pointer as it scrolls | The title rework: R8's scroll rule goes by who holds the title (keyboard focus on its poster keeps it), a PRD rewording |
| P3-4 (B-1) | minor | Tapping a partly shown Next Up card opens a clipped field | Fix: opening the field brings its card whole into the row, focus and selection kept; a 360px touch step, failing first |
| P3-5 (B-3) | minor | Favorites' number-absence tests check only the old field | Fix: the absence checks include the number badge |
| P3-6 (B-4) | minor | Empty personal-list fixtures report a page the server wouldn't | Extend the catalogue-fixtures errand to every fixture the branch added that its producer can't send; deferred in pass 4's brief |
| P3-7 (C-1) | minor | Home can return focus under the sticky header | One Home rule with P3-8 (R15 amended): focus that R15 moves, keeps or returns is shown inside the row and clear of the header; browser steps for a lost lead and a failed read, failing first |
| P3-8 (C-2) | minor | A late reorder can move the focused Log opener out of the row's view | As P3-7: a reorder that moves the focused control brings it back into view; a browser step, failing first |
| P3-9 (C-3) | minor | Widening a row can move it back from its last page | Fix: the position is read before the card width changes; a test double that clamps as the browser does, failing first. On `main` too |
| P3-10 (C-4) | minor | New Home tests serve now-playing films the endpoint can't return | As P3-6: the extended errand |

- **The rework (P3-1 to P3-3):** the card alone decides when a title opens and closes and who holds it, from what its
  poster and title receive: a pointer move at a changed position (never an arrival), keyboard focus, Escape, a press
  and scrolling. The library only places and draws the title and keeps one tooltip at a time. The card's control names
  follow the same move rule. Escape closes a title or a control's name without stopping the key, so the focused
  field also sees it. PRD: R8's scroll bullet by who holds the title, R8's Escape sentence, R9's resting bullet to
  include a pointer resting since the page loaded; one design decision (ADR `none`: how the card drives D5's tooltip;
  ADR-061 states only behavior, which holds) and dated amendments. Every existing title unit test and `card-title.spec.ts`
  step stays as the contract, with new steps failing first for P3-1 to P3-3. The Owner's call: one Escape closes the
  title and cancels the edit (recommended), or two presses.
- **Trend:** pass 1: 6 major, 22 minor → pass 2: 3, 13 → pass 3: 2, 8. Falling; the title holds both majors.
- **Dispositions, approved by the Owner 2026-12-17 (2:37 pm CT, "yes, agreed, that's fine"):** as proposed: the title
  rework as Task 6.8 (P3-1 to P3-3), with one Escape closing the title and cancelling the edit; P3-4, P3-5, P3-7, P3-8
  and P3-9 fixed as Task 6.9; P3-6 and P3-10 added to the catalogue-fixtures errand. Then a fix check of both and pass
  4, each on its own approval.
- **Escape's fix, moved by the Owner 2026-12-17 (2:48 pm CT, "Field catches it"):** the list picker's button in Next
  Up's header also stops Escape while a number is being edited, which a card-side fix wouldn't reach. The number field
  takes Escape on the document while it has focus instead, and the tooltips keep the library's own Escape. The approved
  behavior stays: one press closes any open tooltip and cancels the edit. This replaces "titles and the card's control
  names close on Escape without stopping it".
- **Fixes (Task 6.8, `a1eda704`, 2026-12-17, the Owner's approval 5:59 pm CT):** P3-1 to P3-3, the title rework; four
  browser steps failing first (`7927a966`). WebKit showed the move rule needed a starting point (`973371b7`), and a
  component test now fails without it (`a66d6258`). Firefox's Next Up Tab step fixed (test only, approved 4:43 pm CT).
  The Escape-closing step's intermittent Firefox timeout, also at `481f9ae3`, is an inbox errand (approved 5:59 pm CT).
  Task 6.9 (P3-4, P3-5, P3-7, P3-8, P3-9) next.
- **Fixes (Task 6.9, `130259db`, 2026-12-18, the Owner's approval 7:15 am CT, D39 included):** P3-4 (the cut card
  brought whole as its field opens; red in Chromium and WebKit, `51ec9772`, `d042ea69`), P3-5 (badge checks, `c9bc263e`),
  P3-7 and P3-8 (Home's links, buttons and Retry stop clear of the sticky header; a focused film moved along the row
  comes back into view; four steps red without them, `f42ec5e3`), P3-9 (offset read before the width lands,
  `96898b9c`; the reviewer's probe green, `5cf36fcd`). D39 reaches every link and button in Home's watchlist and every
  film section's Retry, Tab included. Two focus reveals and one Home case were dropped as unneeded. Next: the fix check
  of 6.8 and 6.9, then pass 4, each on its own approval.

## Code review — fix check, round 1 since pass 3; Amendment review (D38, D39) — pass 1

- **Date:** 2026-12-18. **Runner:** independent, headless Codex on disposable clones at `130259db`: the fix check on
  the fix-check route (gpt-6.2-sol, xhigh, exit 0, 814 s), the amendment review on the review route (gpt-6.3-astra,
  xhigh, exit 0, 662 s). Briefs `adversarial-review/prompt-code-pass3-fixcheck1.md` and `prompt-amendment2-pass1.md`;
  reports beside them; probes in the runs' own folders; clones
  removed.
- **Rubric:** the fix check: closure, grounding, propagation and new failure over `481f9ae3..130259db` against pass 3's
  approved actions, without the task list; the amendment review: the amendment rubric over D38's and D39's footprint
  with Tasks 6.8 and 6.9, the review log through pass 3's dispositions as context.
- **Exposure:** none: the fix check read no task list or `.arc/user/` file; the amendment review read only its
  supplied copy of the log.
- **Findings by verified grade:** 1 major, 7 minor, as F1 to F8; three were found by both (F2, F3, F4). The fix check
  graded its four minor; the amendment review graded five of its seven major. Withstood: P3-1 to P3-5 and the lost
  lead, failed read and ordinary reorder steps in Chromium and WebKit; the first-seen pointer rule; the field's
  document Escape; D38's and D39's ADR dispositions.
- **Author verification:** the reviewers' probes rerun from the worktree in Chromium (`32e9b1d1`): F1 (Movie 2
  focused, Movie 4's title in its place 1.8 s later), F2 (the focused heading 1x1, clipped), F3 (376px to 490px:
  scroll 1029 of 1171, Next enabled), F4 (y 473 to 809 in an 800px window; y 356 to 20 under the 65px header). F1 at
  `481f9ae3` (`53a239ea`): Movie 2's title stays, so the rework introduced it. F4's real triggers: a stored still is
  rewritten when the film's page is read or by the nightly refresh. F5 to F8 confirmed in source.

| # | Grade | Finding | Disposition |
| --- | --- | --- | --- |
| F1 | major | A hover's wait can take a later keyboard title away (the rework's) | Fix: a title or a name that shows ends every other poster's wait; R8 says so; a component test, failing first |
| F2 | minor (amendment: major) | Removing the last film can focus a heading no one sees | Fix (new design): the hidden heading shows while focused, clear of the header, without moving the page; R15 and D39; a browser step, failing first |
| F3 | minor (amendment: major) | Widening a row on its last page still moves it off: P3-9 not closed | Fix: a row at its last stop before the resize realigns to the new one; the stand-in clamps the wider scrollport first; a browser step at 376px to 490px; 6.9's record corrected |
| F4 | minor (amendment: major) | A change of lead can hide a focused film that keeps its place in the list | Fix: the reveal also fires when the lead changes; a browser step, the first film gaining its still, failing first |
| F5 | minor (amendment: major) | Success criterion 6 still goes by what opened a title | Fix: `[~]` with the amendment named, a replacement appended in both copies with its Met line |
| F6 | minor | `card-layout.spec.ts` at 801 lines, past the must-split mark | Fix: the touch group moves to its own spec; R32 and the accounts name it |
| F7 | minor | D38 misstates the library's part | Fix: D38 names the closes the library still asks for and the card accepts |
| F8 | minor | R32's whole card can't hold in a row narrower than a card | Fix: R32's clause, the card shown from its start |

- **Classes (real-use triage):** F1 normal use (mouse and keyboard together, a 1.5 s window); F2 normal use (a keyboard
  visitor back on Home removing the last film); F3 normal use (a window resized or a device rotated on a last page);
  F4 unusual (TMDB adding or dropping the first film's still between reads, or two list changes in another tab that
  leave the film's place), fixed as one condition; F5 and F7 wording; F6 the repository's split rule, as this file was
  split at pass 1's fix check; F8 unusual (a row under 138px), wording.
- **Shared cause:** new or amended rules each stated an outcome for every case while the code covered the cases they
  named (F2, F4, F7, F8); a fix checked at one width pair (F3).
- **Trend:** code pass 1: 6 → 0 → 0; pass 2: 3 → 0; pass 3: 2 → 0 (this round, 4 minor). Amendment (D38, D39) pass 1:
  1 major.
- **Dispositions, approved by the Owner 2026-12-18 (7:53 am CT, "yes, approved"):** as proposed, F2 by showing the
  heading while it has focus; the fixes as Task 6.10, then its fix check, then pass 4, each on its own approval.
- **F2 refined by the Owner 2026-12-18 (answered by 10:51 am CT, "Keyboard focus only"):** a mouse probe showed a click
  on the last film's Watched leaving "Home" shown at the page's top until the next click (`1e4c917e`); the heading now
  shows only under keyboard focus (`:focus-visible`), as the app's other focus rings do, over "while it has focus".
- **Fixes (Task 6.10, `33fce296`, 2026-12-18, the Owner's approval 11:55 am CT):** F1 (a title that shows ends other
  posters' waits; red `61460a9d`, `6bb172e9`), F2 (the hidden heading shown under keyboard focus only; red `ff0520bb`,
  mouse `d01fd7f3`), F3 (a row on its last page stays there as it resizes; red `61460a9d`, `b9595e9c`, `b9de65f8`),
  F4 (the reveal also on a change of lead; red `ff0520bb`), F6 (`card-touch.spec.ts`, 401 and 353 lines), F5, F7, F8
  in the PRD and criteria. A control's waiting name was already ended by the library (a guard test). Next: its fix
  check, then the merge of `main`, then pass 4, each on its own approval.

## Code review — fix check, round 2 since pass 3; Amendment review (D38, D39) — round 1 since pass 1

- **Runners (2026-12-18, approved 11:58 am CT, "yes"):** headless Codex on disposable clones at `33fce296`; the code
  fix check (gpt-6.2-sol, 745 s, brief `adversarial-review/prompt-code-pass3-fixcheck2.md`) and the amendment fix check
  (gpt-6.2-sol, 591 s, brief `prompt-amendment2-pass1-round1.md`, with this log through F1 to F8 as context). Reports
  and probes in the runs' own folder (`report-code-pass3-fixcheck2.md`, `report-amendment2-pass1-round1.md`); clones
  removed. Withstood: F1 in both (a real pending timer ended, the hover opening on the next move), F2's keyboard-only
  refinement, F4, D38 against the pinned `@zag-js/tooltip` 1.47.0, the focused unit and browser runs.
- **Findings, verified at source (the two reports merged; G for this round):**

| # | Finding | Reported | Verified | Trigger and class | Proposed |
|---|---|---|---|---|---|
| G1 | Focus on Home's hidden heading scrolls the page to its top, though D39 says "without moving the page" (F2) | minor; major | True; the step expects the scroll | Every keyboard removal of the last film from a scrolled page; normal use. The scroll is the browser's own move to a focused element, which keeps focus in view | FIX the words, not the behavior: D39, the comment and TECHNICAL-OVERVIEW say the heading overlays the page's top without pushing its content, the page scrolling to it as to any focus |
| G2 | A resize that changes the count at exactly the same card width leaves a last-page row on its old first card (F3) | minor; major | True: the realignment runs only when the stride changes | A one-step resize between two widths giving the same card width; cards fill the row, so nearly every change alters their width. Unusual to contrived (uncertain: which window pairs land equal) | FIX: one condition (a change of count too), and a unit case; it completes F3's approved rule |
| G3 | Criterion 9 (both copies) and criterion 10's Met line still name `card-layout.spec.ts` for touch checks; TECHNICAL-OVERVIEW counts six card and watchlist specs, now seven (F6) | minor; minor | True | none (documents) | FIX: criterion 9 names both specs, recorded in the amendment; 10's Met line notes the move; "seven" |
| G4 | R32 places the narrow-row case in `card-touch.spec.ts`, which checks only a whole card at 360px (F8) | minor; minor | True; the amendment runner's probe at a 120px row showed it working | A row under 138px, which no supported width (320px up) makes; contrived | FIX R32's words to claim only what the spec checks. Won't fix: a browser case for a row narrower than a card, which no supported width makes; likelihood nil; loss none, the reveal works by probe |
| G5 | Two specs build a reference span in `evaluate()` to resolve a theme token, outside `page-geometry.ts` (new) | minor | Pre-existing (12-11, 12-15) and outside this change; the strategy bars DOM queries in `evaluate()`, not built references, and `sign-in.spec.ts` and the shared fixtures do the same | none (contract) | REJECT: not a breach of the strategy's rule |
| G6 | The "Implemented, replacing criteria 8 and 12" headings stand over criterion 20, which replaces 6; the completion summary still says scroll closes a title the pointer opened (F5) | minor | True | none (documents) | FIX the two headings; the summary in the completion update at the review's close, already planned |

- **Classes:** G1 normal use (words only); G2 unusual to contrived, fixed as one line; G3, G5 and G6 documents or
  contract; G4 contrived. Shared cause: F2 and F3's words promised more than the fixes or their checks pinned. Trend:
  1 major and 7 minor in round 1; now 0 major by verification (the amendment runner's two majors verify as a wording
  gap and an equal-width resize).
- **Dispositions, approved by the Owner 2026-12-18 (12:29 pm CT, "yes, agreed as proposed"):** as proposed above.
- **Handling, approved with them:** G1 to G4 and G6 as Task 6.11 (the code change is G2's condition; the rest documents), then the
  merge of `main`, then pass 4 over the reconciled head, which also reviews 6.11, so 6.11 takes no fix check of its own.
- **Fixes (Task 6.11, `420b7dd7`, 2026-12-18, the Owner's approval 12:41 pm CT):** G2 (the realignment also on a change
  of count; red `b14ef9b9`, green `c45d3ce1`), G1, G3, G4 and G6 in the PRD, the criteria and the three coverage
  accounts. Next: the merge of `main`, then pass 4.
- **The merge of `main` (`b4f25179`, the Owner's approval 1:31 pm CT):** `073acadb`, with the film page's redesign;
  logs kept outside the repository.
- **Task 6.12 (`297bc4c5`, the Owner's approval 2:22 pm CT):** Home's links, buttons and Retry take the redesign's
  shared scroll margins, so the whole focus ring shows; red `f22f78ad`. Not a review finding: it came from reading the
  merge. Pass 4 reviews 6.11, the merge and 6.12.
- **Pass 4 (approved 2:22 pm CT, "ok, agreed"), the last complete pass:** started on `297bc4c5` over
  `073acadb...297bc4c5`; briefs `adversarial-review/prompt-code-pass4-{a,b,c,aggregate}.md`.

## Code review — pass 4 (the last complete pass)

- **Date:** 2026-12-18, approved 2:22 pm CT. **Runner:** independent (headless Codex, the review route, gpt-6.3-astra,
  exit 0 for all four) on disposable clones at `297bc4c5`: groups A (the card and title), B (the controls) and C (sizing
  and Home), then the seam aggregate. **Elapsed:** about 32 minutes. Briefs `prompt-code-pass4-{a,b,c,aggregate}.md`,
  reports beside them, probes kept outside the repository; clones removed.
- **Target:** `073acadb...297bc4c5`, 140 files, all covered: 6.11, the merge `b4f25179` and 6.12 included.
- **Author verification (Chromium, from the worktree):** the aggregate's probes `bf00021c`, all reproduced; my variants
  `290f8a24` (the shared margins alone bring both corner controls clear, in the row and in the grid) and `0138d600`
  (without Escape, a press that drifts 3px opens the film at 460px and 800px, though the title shows again while held).
- **Findings (the aggregate's order):**

| # | Finding | Reported | Verified | Trigger and class | Proposed |
|---|---|---|---|---|---|
| P4-1 (C-1) | Explore keeps asking for a refused next page (11 requests in 1.9 s) | major | major, pass 2's P2-11; live on `main` with a 20-film first page too (`ba670caa`) | A 429 on the next page; normal use | DEFERRED, as approved 12-17, to its inbox errand, recommended next in order: the fix needs a Retry at the grid's foot, not only a guard, and `main` needs it now |
| P4-2 (A-1) | A title reopens during a press and takes the click | major | minor: ordinary windows open the film (`0138d600`) | A window short enough that the title overlaps its poster, Escape, a press on the uncovered part and a drift of the mouse before release; unusual | The Owner's design question (the stop: a title major): no title opens while a mouse button is down. One condition |
| P4-3 (B-1) | The sticky header hides the corner controls as Tab reaches them | major | major; the row and the grids, new with this work's corner controls | Tab through cards whose tops lie under the header; normal use | FIX: cards' links and controls take the shared scroll margins |
| P4-4 (B-2) | Clicking another badge to commit an edit doesn't open it | minor | True; new here (`main`'s field was always there to take the press) | Numbering several films by mouse without Enter; normal use | FIX: with a mouse the badge opens its field as the button goes down |
| P4-5 (B-3) | The badge's focus ring can vanish against its poster | minor | True | Keyboard focus on a badge over art near the ring's color; normal use | FIX: a halo of the page's color behind the ring, as the film page's back link has |
| P4-6 (C-2) | Home's heading takes focus behind the header on a slightly scrolled page | minor | True; 6.10 dropped the margins after testing only a heading scrolled past | Keyboard removal of the last film with the page scrolled a little; normal use | FIX: both headings take the shared margins; a step at that scroll |
| P4-7 (C-3) | A refresh can snap Home's row away from a focused film that keeps its place | minor | True | Two changes to the queue elsewhere between reads, one moving the film at the row's left edge, while a later film has focus; contrived | Won't fix: likelihood very low; the loss is focus out of view until the next key |
| P4-8 (C-4) | A refresh can carry an open touch menu off the row | minor | True | A phone menu open while a save is pending and the queue is reordered elsewhere; contrived | Won't fix: likelihood very low; the loss is closing the menu and swiping to the film |
| P4-9 (C-5) | The still step can pass before the still arrives | minor | True | none (a check) | DEFERRED to the browser specs' fixtures errand, extended |
| P4-10 (C-6) | Home's return journey doesn't scan Explore with axe | minor | True | none (a check) | DEFERRED, the same errand |
| P4-11 (seam) | The placeholder checks would pass with its title invisible | minor | True | none (a check) | DEFERRED, the same errand |

- **Trend:** pass 1: 6 major, 22 minor; pass 2: 3, 13; pass 3: 2, 8; pass 4: 2, 9 (one major already deferred).
- **Dispositions, approved by the Owner 2026-12-18 (3:12 pm CT, "yes, agreed"):** as proposed, with P4-2's rule: no title
  opens while a mouse button is held down.
- **Handling, approved with them:** P4-2 to P4-6 as Task 6.13; then the one
  fix check the stop allows, on its own approval; then no further rounds.
- **Fixes (Task 6.13, `32a872b3`, 2026-12-18, the Owner's approval 7:44 pm CT):** P4-2 to P4-6, each test failing
  first (`7fe200c2`, `972eb075`, `6c114dfd`). Frontend suite 4,886 passed (`4b27b058`), Chromium 237 passed and 1 skipped
  (`3ace05ec`), `card-layout` 7 passed in each of the three browsers. Not green: Firefox's intermittent title step, left
  to its inbox errand with the same approval.

### Pass 4 — fix check round 1 (the last the stop allows)

- **Approved by the Owner 2026-12-18 (7:44 pm CT, "yes"), with the commit.** Brief `prompt-code-pass4-fixcheck1.md`,
  report `report-code-pass4-fixcheck1.md`; target `297bc4c5..32a872b3`, on a disposable clone. **Runner:** headless
  Codex (`codex-run fix-check`, exit 0). **Elapsed:** about 12 minutes. Probes kept outside the repository; clone removed.
- **Author verification:** the reviewer's three probes fail in Chromium too (`7ba22e3e`). Labels H1 to H4 are mine.

| # | Finding | Reported | Verified | Trigger and class | Proposed |
|---|---|---|---|---|---|
| H1 | Tab away and back while a press on the poster is held reopens the title, which takes the click | minor | True (P4-2's rule covers the pointer's way of opening only) | A short window, Escape, then Tab and Shift+Tab with the mouse button held; contrived | Won't fix: likelihood close to none; the loss is one click. R8 and D38 name the exception |
| H2 | Escape returns focus to a badge the header covers | minor | True, in every browser by the source (`preventScroll`) | Scrolling the page with a place field open until the header covers it, then Escape; unusual | Won't fix: focus stays where the visitor scrolled it and the next Tab comes clear; scrolling back to it would pull the page from where they went |
| H3 | A field opened by a press that ends another edit scrolls out of the row | minor | True and wider: by tap as well as mouse, at 390px and 700px, 28 of 28 presses (`a5ff1745`); a tap ran the same code before 6.13 | Under 768px, moving a film past the card the row's edge cuts, then pressing that card's number; normal use on a phone | FIX: the open field's card is revealed at its new place, and a reveal that finds its film in view stops a scroll still under way |
| H4 | The coverage accounts say each control Tab reaches is checked, and leave out the click after Escape | minor | True | none (documents) | FIX with H3, whose new step changes the same accounts |

- **H3's fix, tried in the clone** (the trial patch, not kept here): revealing the new place alone
  fails 8 of 8 at ordinary speed with smooth scrolling, the old scroll having begun before the reorder (`8c316c9f`); with
  the stop, 28 of 28 presses show the field in Chromium (`88448988`), WebKit (`467ec6c2`) and Firefox (`35e6c0ac`), the
  movie, Home and personal pages' component tests pass (1,347, `27066726`), and five browser specs in Chromium (61,
  `d4da4fbb`).
- **Under the stop:** H3 is a behavior failure in normal use. No fix check or pass follows its fix.
- **Dispositions, approved by the Owner 2026-12-18 (8:46 pm CT, "ok, agreed"):** as proposed; H3 and H4 as Task 6.14,
  with H1's exception named in the PRD. The commit keeps its own approval; then the code review closes.
- **Fixes (Task 6.14, `9d65ac79`, the Owner's approval 2026-12-21, 7:13 am CT):** H3 and H4, each test failing first
  (`4d9f2f54`, `d992dbac`). Frontend suite 4,889 passed (`07818115`), Chromium 238 passed and 1 skipped (`6b0508e7`),
  four specs in WebKit 49 passed (`242bf022`) and in Firefox 48 (`271be225`).
- **The code review is closed, 2026-12-21,** under the Owner's stop: four passes, no open finding. It rests on the
  accepted residual risk, not on convergence. `9d65ac79` itself had no independent review.

## Code review — the Owner's stop

- **Set ahead by the Owner 2026-12-18 (7:53 am CT, "agreed, pass it along", in project-manager.CX's session; relayed
  by project-manager.CX):** pass 4 is the last complete pass. Before it: Task 6.10 (the eight findings of the fix check
  round 1 since pass 3 and the D38/D39 amendment review, once their dispositions are approved), then its fix check.
  After pass 4: fix on the branch only critical or major findings and behavior failures with a normal-use trigger;
  everything else is won't fix, or deferred to its home (wording updated with working memory's rule, the Owner, 10:56 am CT 2026-12-18, relayed by project-manager.CX); at most one fix check after those fixes, then no further
  rounds or passes. A title major in pass 4 goes to the Owner as a design question (a stated rule for which visit holds
  the title), not another fix round. The later merge of `main` gets a targeted review of the merge only.
- **Counts at the stop (critical and major by look):** code pass 1: 6 → 0 → 0; pass 2: 3 → 0; pass 3: 2 → 0 (fix check
  round 1, 4 minor); amendment review (D38, D39) pass 1: 1 major, 6 minor (verified; three shared with the fix check).
- **Reading:** the stop accepts the residual risk; it is not convergence. Each fix check and pass 4 still take their
  own approval.
- **Order, approved by the Owner 2026-12-18 (11:55 am CT, "yes, agreed"; project-manager.CX's proposal):** the
  merge of `main` (the redesign merged as `c2b793e4`) comes after 6.10's fix check and before pass 4, so pass 4 reviews
  the reconciled head and replaces the separate review of the merge.
