# Completion: Phone Bottom Bar

**Completed**: 2026-12-23
**Branch**: technical/phone-bottom-bar
**Category**: Technical
**Context**: Put the site's pages in reach of a thumb on phones and tablets, in place of a drawer that hid them.

## Summary

Below 1024px, the site's five pages are now one tap away in a floating bar at the foot of the screen, with search, Log
and the account control in a restyled top bar. On a phone both bars fold to one button as the page scrolls down, and
come back on a scroll up or a press. The drawer is gone, and what a visitor scrolls or tabs to comes to rest clear of
both bars.

## Key Deliverables

- **The bottom bar:** Home, Explore, Watchlist, Library and History, the same signed in or out, with the current page
  marked. Signed out, a personal page goes through sign-in and on to the page asked for (`BottomBar.tsx`).
- **The top bar:** the wordmark, Search films, Log and the account control, or Sign in. Log opens the shared dialog and
  takes focus back as it closes (`PhoneNavBar.tsx`, `useLogDialog.ts`).
- **The fold:** one state drives the two bars, the filter bar, back to top and Log's focus (`ShellProvider.tsx`). What a
  fold hides can't take focus, focus moves to the folded button first, and phone search, the filters' lists and a year
  or rating field being typed in keep the bars open.
- **One scroll rule:** the shell and the filter bar share it (`useFoldOnScroll.ts`), 64px down a phone's page and 200px
  on wider screens. The filter bar no longer comes back by itself when closing the filters shortens the page.
- **The frosted surface:** a `bar-surface` token for each palette and mode, set to the lowest opacity that passes the
  contrast check over black and over white. The top bar is solid at the page's top and during phone search, and both
  are where a browser can't blur or the visitor asks for less transparency.
- **Room for the bars:** the filter bar's height is measured, so the first film starts below open filters at every
  width. One rule for scroll margins (`scroll-margin.ts`) replaces those set component by component, person pages
  included. In a narrow window it keeps focus clear of back to top too, unless the window is too short for both.
- **Around the bars:** notices rest above the open bar, back to top moves with the fold, and a scroll or a finger's tap
  outside closes the account menu.
- **Home opens at its top** on each visit, but for the browser's Back and Forward.
- **Browser coverage:** six specs, `phone-*.spec.ts`, check the shell from 360×800, and run in WebKit and Firefox
  before a merge. The other narrow specs measure against the room the bars leave.
- **Records:** ADR-068 accepted; ADR-044, ADR-048 and ADR-056 superseded in part. The technical overview, the quick
  reference and the strategies for testing, layout, color and component styling describe the shell.

## Implementation Highlights

- A fold and an opening each take two renders before the browser paints. In the first, the button and the parts a fold
  hides can both take focus, which moves; the second hides one or the other.
- A dialog holds the page still, and a window that changes size meanwhile can leave the page elsewhere with no scroll to
  say so. `pageHold.ts` tells what follows the page's place when the dialog lets it go.
- A browser rounds each blend of see-through layers down to whole channels, which took an icon just past 3:1 under it.
  The contrast check now counts the lesser of the exact and the rounded sums.
- The shell reads `aria-expanded` to know what is open, so no list or picker has to report to it.
- A page keeps room for the open bars while they are folded. Room that followed the fold would move the page.
- Closing the filters at the end of a list makes the browser pull the page up. The scroll rule tells that from a
  visitor's scroll by where it ends: a visitor's scroll up leaves the page's end.
- A page can bring its filters open while the bars are folded, as Explore does on the way back from a film. They close,
  unless the page starts at its top, which opens the bars.
- Safari doesn't know `prefers-reduced-transparency`, so a style asked for only when it is off never applies there. Ask
  for the setting, and undo the style under it.
- Safari scrolls the page to show a tapped field above its keyboard, which is why a year or rating field holds the bars
  open. It also paints the strip behind the clock one flat color, which matches only a solid bar.
- WebKit scrolls the page to reach a control on a bar still sliding in, and Firefox leaves a focused control partly under
  a bar. Browser checks wait for the bars to settle, and allow for the second.
- An address already on the page asked for, or a control that is there but hidden, makes a wait in a browser test pass
  before anything has happened. Wait for what the visitor would see change.
- A browser test that scrolls once and then measures waits for the site's font first. Chromium keeps its place when text
  above the screen changes height, not when a paragraph further down the screen does, and which paragraphs do depends
  on the machine's stand-in font.

## Related Documentation

- Draft: `draft-phone-bottom-bar.md`
- PRD: `prd-phone-bottom-bar.md`
- Tasks: `tasks-phone-bottom-bar.md`
- ADR-068: Navigate Phones and Tablets From a Bottom Bar That Folds

## Follow-Up Work

- Explore's filters laid out for a phone: open, they still take most of its screen, and a value typed in a field sends
  the list to its top while the keyboard is up.
- On a film's page at 320px wide with 24px text, the "Watched" and "Watchlist" labels are cut off in their tiles, as
  they were before this work.
- Left as they are: how smoothly a real Android phone scrolls under two blurred bars is unknown, since none was to hand.
  With TalkBack or VoiceOver, a scroll that folds the bars under the reader's cursor drops the cursor to the page.
