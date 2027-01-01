# Completion: Explore's Filters

**Completed**: 2026-12-31
**Branch**: technical/explore-filters
**Category**: Technical
**Context**: Make Explore's filters fit every window before launch. They were laid out for a desktop, so a phone cut them
off, and some of what was on showed only in a panel.

## Summary

Explore's filters are now one set of parts in three forms: a sheet on a phone, a pop-up on a tablet, and in a wide
window a row where each filter has a pop-up joined to its control. Each filter is there once, shows what is chosen, and
works by touch, mouse and keyboard, and a link's filters always show as they are applied. The panel with typed years and
ratings is gone.

## Key Deliverables

- **Three forms:** the bar picks one by the window and the visitor's text size. A window that changes form closes what is
  open and keeps focus in view (`FilterBar.tsx`, `FilterSheet.tsx`, `FilterPopover.tsx`, `WideFilterRow.tsx`). The sheet
  and the tablet's pop-up share their rows (`FilterRows.tsx`).
- **Choices:** every genre and certification in columns, any number at once; quick picks for years and ratings; and From
  and To lists that can't make a backwards range. Each is at least 48px from the next to a finger (`FilterChoices.tsx`,
  `RangeMenu.tsx`).
- **Values in words:** one source for what each control shows, names and counts (`filterValues.ts`, `filterBounds.ts`).
- **Strict links:** a damaged address is read once, corrected in place, and gives the same filters to the controls, the
  title and the request (`readBrowseParams` in `browseUrlSync.ts`).
- **The count:** the sheet's button and the tablet's pop-up say how many films a choice leaves, and a screen reader hears
  it once for each changed list (`shownFilms.ts`, `useAnnounceShownFilms.ts`).
- **An iPhone's page:** the films stay drawn behind the open sheet, and the visitor's place is kept until something
  changes (`pageHold.ts`).
- **What went:** the old row, the panel and its typed fields, its stored key and the line about it in the privacy policy,
  and what the shell did to keep a half-typed value.
- **Tests and records:** three browser specs at four text sizes (`filter-sheet.spec.ts`, `filter-popup.spec.ts`,
  `filter-row.spec.ts`), the filters' colors in the contrast check for every palette, ADR-079 accepted, ADR-065 and
  ADR-068 marked where it changes them, and the strategies and overview brought up to date.

## Implementation Highlights

- The wide row measures its own contents. How much fits depends on the values, and not on the window's width alone.
- A pop-up is drawn inside the bar, beside its control, and not in a portal. The bar is a layer of its own, so from
  outside it a pop-up would lie over the control and couldn't join it.
- Each press works from the latest filters asked for, not those last drawn. Before, a quick second press on a slow phone
  could undo the first.
- The menu library forgets typed text after 350ms, which marks a slowly typed year by its last digits. From and To find
  what is typed themselves.
- The checkbox library compares a press with what is drawn, and drops a second one that comes before the first is. Genres
  and certifications act on the checkbox's own click.
- A browser reports each media query by itself. A phone turned on its side changes two, and read one at a time they made
  it a tablet for a moment, which closed the sheet. The shell reads its queries together.
- A list is drawn only while it is open. Year's two hold about 250 rows, and drawing them with the pop-up could be felt.
- An open sheet fixes an iPhone's page, and the window then says it is at the top. Whatever needs the real place reads it
  through one module, or the grid draws the wrong films and the saved place is lost.
- Safari takes no color for its bottom bar from a fixed layer more than 1.05 times the window's height. Running every
  sheet 200px past the window's foot makes the color leave with the sheet.
- Firefox never matches `:focus-visible` on a control the mouse focused, whatever keys follow. WebKit can leave a library's
  own focus ring on after a tap.
- Playwright's iPhone profile doesn't pass for an iPhone in Chromium. The page has to report the platform as "iPhone" and
  no `userAgentData` before the library pins it.
- Breakpoints move with the browser's default text size, so a width alone doesn't say which form shows. The specs start
  Chromium with that size as the visitor's own setting.
- In a test, React's `act` can draw a cleared message and the same words after it as one change, which hides that they
  were announced twice.

## Related Documentation

- Draft: `draft-explore-filters.md`
- PRD: `prd-explore-filters.md`
- Tasks: `tasks-explore-filters.md`
- ADR-079: Give Explore's Filters Three Forms with Shared Parts

## Follow-Up Work

- The browser's own Back still opens Explore at its top. Returning to the same row is planned as a change of its own.
- Back to top stands further from a phone's right edge than the folded bottom bar does from the left. Moving it is planned.
- The film pop-up's sheet doesn't close by a tap outside it in WebKit. The filter sheet met the same fault and has a fix
  that could serve every sheet.
- The browse API still accepts some filters it ignores.
- Left as it is: on an iPhone, Safari's bottom bar doesn't move as one with a closing sheet.
