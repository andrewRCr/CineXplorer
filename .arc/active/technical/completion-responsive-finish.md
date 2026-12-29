# Completion: Responsive Finish

**Completed**: 2026-12-29
**Branch**: technical/responsive-finish
**Category**: Technical
**Context**: Finish the whole site before launch, phones first, where each page had been built and checked alone at 16px
text.

## Summary

Every page and pop-up but Explore's filters now holds at browser text sizes from 12px to 24px, in windows from 320px to
1920px wide, and every small control on them takes a finger's press. A notice says what a press did in one short line,
fits its window and can be reached by keyboard from an open dialog. A film's marks, the filters and the stars read on or
off at a glance.

## Key Deliverables

- **Notices:** short words for every press, failure and further effect, 8 seconds with a button and 4 without, never
  past the window's side and together no more than half its height. In Arrange and a phone's film pop-up, Tab reaches
  Undo and comes back (`saveFeedback.ts`, `toaster.tsx`, `useNoticeFocus.ts`).
- **Text sizes:** the layouts that broke at large or small text wrap, grow or scroll, and text that was set in pixels
  follows the visitor's setting. A browser spec can start the browser at any text size (`text-size.ts`).
- **Presses:** small controls keep their look and take a press over 48px, through one shared style (`touch-target.ts`).
- **Marks, filters and stars:** gold when on, quiet when off, and outlines for empty stars. The padlock is gone: a rated
  film's Watched keeps its eye and says why when pressed. The contrast check holds the new colors in all five
  palettes, light and dark.
- **Dialogs and loading:** a phone's dialogs keep 16px from every edge and hold their top edge still
  (`DialogFrame.tsx`). The Watchlist and the Library show loading cards from the first moment.
- **Search and landmarks:** search opens from its button with a short motion, is 600px wide on a tablet, and says when
  it finds nothing. Every page has one `main`.
- **The small flaws:** headings and field names on the sign-in forms, one set of words across the site, arrows clear of
  faces, back to top clear of a card's actions, and pages that say what failed and offer a way on.
- **Records:** ADR-071, ADR-072 and ADR-073 accepted, nine earlier records marked where they are replaced, and the
  strategies and references brought up to date.

## Implementation Highlights

- `rem` breakpoints follow the browser's own text size, and not a size set on the page's root. A test that sets the root
  checks a layout no visitor sees.
- Playwright gives Chromium its mouse through the same launch flag as the text size, and a second one replaces it whole.
  The helper repeats the mouse, or every case takes the touch layout.
- A browser moves a tap to a nearby control by itself, so a tap that works doesn't prove a press area. The specs read
  what lies under the point.
- A press area is an invisible layer, so it can lie over text or a neighbor. A field draws no layer, and a menu's item
  grows instead, since its list cuts off what passes its edge.
- The dialogs' own focus trap keeps the keyboard from the notices. One trap over both answers the notices' focus moves
  within the same event, with no timer, and holds in Chromium, WebKit and Firefox.
- A failure answered by a gateway doesn't say whether the server saved. A new log treats it as unknown, as it does a lost
  connection, and tells the visitor to check first.
- WCAG's text spacing adds room under paragraphs. A title, a year or a label that isn't one is a plain box, or it is
  pushed out of a fixed row.
- An icon's own fill can beat a recipe in a browser where a component test can't see it.
- A notice that asks for another press can lie over the button it means. The log dialog tells the notices where its
  buttons are, as the film pop-up does.
- A browser case that uses the local film catalogue has to skip staging itself. Running the specs with staging's
  settings against an address nothing answers shows which ones would run there.
- What a date field draws can't be measured from the page. Chromium's own tools can read it.

## Related Documentation

- Draft: `draft-responsive-finish.md`
- PRD: `prd-responsive-finish.md`
- Tasks: `tasks-responsive-finish.md`
- ADR-071: Turn a Film's Marks Gold When They Are On
- ADR-072: Support Browser Text Sizes and Enlarge Tap Areas
- ADR-073: Say What a Press Did in One Line, and Let the Keyboard Reach It

## Follow-Up Work

- Criterion 15, on staging after the merge: the short notice and its Undo, the log dialog on a phone, and Home, a film's
  page and the Library at 24px text.
- Explore's filters laid out for phones, tablets and short screens, a design of their own.
- After launch: 32px text, a layout of the sign-in alert for the narrowest columns, loading cards for the film page, and
  a button that shows a password.
- Separate work: the film pickers' message inside their list of choices, which `main` has too; and the last 15px of a
  full-width drawer, hidden behind the scrollbar's room in a narrow window with a mouse.
- Separate work too: splitting the two long browser specs this work adds, once the branches that also edit them have
  merged; and back to top over the TMDB credit at a page's end on a tablet, which goes with the footer's new layout.
- Left as they are: the rare cases listed in tasks 9.3.f, 9.4.d, 9.4.e and 9.4.g.
