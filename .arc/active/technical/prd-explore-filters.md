# PRD: Explore's Filters

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
**Created:** 2026-12-24

**Related Work** (what each provides is in § 6):

- ✅ Builds on: the responsive finish (ADR-071 to ADR-073), for the look of what is on, the 48px press and the pages'
  words, merged 2026-12-29
- ✅ Builds on, in part: button text kept readable when hovered and pressed in every palette, which changed the contrast
  check first, merged 2026-12-30
- ✅ Builds on: loading and the footer (ADR-081, ADR-082), which changed some of the same files, merged 2026-12-31
- ✅ Builds on: the bottom bar for phones and tablets and its fold (ADR-068), merged 2026-12-22

---

## 1. Introduction/Overview

Explore's filters sit in a fixed bar under the top bar (`CollapsibleSubNav`). Its row (`QuickBrowseBar`) holds a Genre
menu, a Year menu, an icon button, a clear button and the sort menu. The icon button opens a panel under the row
(`AdvancedFiltersPanel`) with a second genre control, certification, language, and typed fields for a range of years
and of ratings. The row was laid out for a desktop:

- **On a phone it doesn't fit.** At 390px the row starts 51px left of the window and ends 131px past its right edge,
  so Genre and the sort menu are cut. With the panel open the filters take 499px of an 844px window. In a 568×320
  window the panel's last fields and its Collapse button can't be reached, and no result shows.
- **Nothing shows that a typed year or rating took.** It applies by itself half a second after the last digit
  (`YearSelector`, `RatingSelector`), under a keyboard and a panel that hide the results, and the page moves twice as
  it is typed.
- **Genre and Year each have two controls.** Two genres chosen in the panel disable the one in the row, which then
  reads "Multiple".
- **Names are cut or missing.** "Science Fiction" is cut to "Science…" at the usual text size. The year fields are
  named "1900" and the current year to a screen reader, and the genre picker is a dialog with no name.
- **A range can run backwards,** and nothing announces the new number of results.
- **A link's filters can show wrongly or not at all.** `minYear=2005&maxYear=2005` filters by 2005, but the row's list
  has no 2005, so Year reads "Year". `minYear=2025` alone and `maxYear=2025` alone both read "2025".
  `minYear=no&maxYear=1999` counts as a filter and sends no dates (`readYearBounds`). An unknown sort, with no other
  filter the panel holds, opens the panel again on every visit: `hasAdvancedFilterValues` counts it, and
  `getAdvancedFilterHash`, which remembers a closed panel, leaves it out.

This work gives the filters one set of parts in three forms: a sheet on phones, a pop-up on tablets, and one row in a
wide window, with each filter shown once and its value in view.

**Terms.**

- **Text size:** the browser's default text size, 16px unless the visitor changes it. Breakpoints are in `rem`, so
  they move with it.
- **Wide:** from the theme's `lg` breakpoint (64rem) up. **Phone:** narrower than `md` (48rem), or narrower than `lg`
  and under 30rem tall, as the shell has it (`isPhone` in `useShell`). **Tablet:** the rest.
- **Touch:** below `lg`, and at any width where the main pointer can't hover, as `touchTarget` has it.
- **The bar:** the fixed bar under the top bar. **The sheet:** the phone's filters. **A pop-up:** a panel joined to
  the control that opened it.
- **A list:** the films a choice of filters and sort finds. **Its first read:** the request for its first page, while
  none of it has been read.
- **Explore's three pages:** All films, In theaters and Coming soon.

## 2. Goals

1. Every filter can be seen and used at every width from 320px to 1920px, at every text size from 12px to 24px, and in
   a window as short as 320px, by touch, mouse and keyboard.
2. Each filter has one control, which shows the filter's value wherever that value came from.
3. A change shows at once: in its control, in the count, and to a screen reader.
4. Nothing can be chosen, or read from an address, that the filters can't show.
5. The panel goes, with the state, the timers and the stored key it needed.

## 3. User Stories

- As a phone user, I want to choose a genre and a year with my thumb and see how many films that leaves.
- As a visitor on a desktop, I want to see every filter that is on without opening anything.
- As someone who opens a shared link, I want the filters to say what the list was filtered by.
- As a keyboard or screen reader user, I want each control to say its name and value, and to hear the new count.
- As someone who reads with larger text, I want no genre or year cut short.

## 4. Requirements

Every requirement is a must-have. Sizes are at 16px text and grow with it unless a requirement says otherwise.

### The three forms

**R1.** The window decides the form. A wide window has every filter in the bar's row, each opening its own pop-up.
Below that the bar has a Filters button at its left and the sort menu at its right. Filters opens the sheet on a
phone, and on a tablet a pop-up with the same rows. A window that changes from one form to another closes what is
open; focus inside it goes to Filters, or to Genre's control where the row takes over.

**R2.** The filters are Genre, Year, Rating, Certification and Language, each once, in that order, with the same
choices and words in all three forms. The word "Advanced" and the row's "Browse by" go. The bar keeps its place and
its name, "Film filters". Below the wide row its surface is the top bar's: solid at the page's top and while search is
open, and see-through over the same blur once the page has scrolled. Its controls keep a solid base there, so nothing
behind the bar shows through their words. The wide row's bar stays solid.

### What each filter offers

**R3.** The choices:

| Filter | Choices |
| --- | --- |
| Genre | "Any" and the 19 genres, any number at once |
| Year | Eight quick picks: this year, last year, and the six decades from the 2020s back to the 1970s. Two lists, From and To |
| Rating | Five quick picks: 5+, 6+, 7+, 8+ and 9+. Two lists, From and To |
| Certification | NR, G, PG, PG-13, R and NC-17, any number at once. Today's note shows while NC-17 is on |
| Language | "Any" and the 23 languages, one at a time, in today's order |

- "Any" under Genre and Language clears that filter, and is on while the filter is off.
- A quick pick replaces its filter's whole range. A year sets both ends to that year, a decade sets its first and last
  year, and a rating sets From with no To. A pick is on while the range is exactly its own, and pressing it then
  clears the range.

**R4.** From and To are menus like the sort menu (`Select`), named "From year", "To year", "From rating" and "To
rating". "Any" heads each and clears that end alone. Then come the years from this one back to 1900, or the ratings
from 10 down to 0 by halves. To leaves out what is under From, and From leaves out what is over To, so a range can't
run backwards. A value in use that a menu doesn't have is added in its place: a rating in tenths from a link, or 2029,
where the 2020s end.

**R5.** An open From or To list:

- opens on the side with more room, over whatever is there, and isn't clipped by the sheet's or the pop-up's scrolling
  rows;
- is never taller than that room (`--available-height`), and scrolls inside itself. `Select` doesn't do this by
  itself: in a window 320px high, today's Language list starts 74px above the top;
- belongs to what it was opened from. Choosing from it, or pressing Escape, closes the list alone.

No key changes a closed list's value. Enter, Space, Up and Down open it, typing opens it at the match, and Home, End,
Left and Right do nothing. `Select` by itself applies a value for each of those four, and each match on the way as a
year is typed: 2026, 2025 and 2009 before 2005. Nothing applies until the visitor chooses.

The bar's sort menu takes the same height rule, since its rows at 48px don't fit under the bar in a window 320px high.
Its keys stay as they are.

**R6.** In theaters and Coming soon have no Year control in any form, since they set their own dates and drop a chosen
year (ADR-044). What each filter does, its API parameters and its address stay as they are, but for R22.

### What a control shows

**R7.** A control in the row shows its filter's name while it is off, and its value while it is on:

| Filter | Off | On |
| --- | --- | --- |
| Genre | "Genre" | "Science Fiction"; with more than one, the first and how many more: "Science Fiction +1" |
| Year | "Year" | "2005", "1990s", "Since 2025", "Through 2025", "1990–2005" |
| Rating | "Rating" | "7+", "Up to 5", "5–7"; both ends the same, "7" |
| Certification | "Certification" | "PG-13"; "PG-13 +1" |
| Language | "Language" | "Danish" |

- "The first" is the first in the order the filter lists its choices.
- Its accessible name is the filter and what the control shows: "Genre: Science Fiction +1". Where that leaves choices
  out, the whole list is its description: "Science Fiction, Thriller". While it is off, the name is the filter's
  alone.
- The words come from the filters in use, so a value from a link shows as one chosen here does.
- The Filters button counts the filters that are on, one for each of the five (`countActiveParams`). Its accessible
  name says so: "Filters, 2 on".

**R8.** The look:

- **On:** the finish's selected button: a fill of 28% gold and a 1px gold edge (`imdb-gold`), with text in the text
  color. This holds for a control in the row, for Filters, and for a choice. A control whose pop-up is open takes the
  pop-up's surface and outline in place of these (R13, R16), and its text is gold while its filter is on.
- **Off:** a choice has a fill of 6% of the text color and no edge, and deepens to 12% under a pointer that can hover.
  A control in the bar has a field's fill and edge (`field-02`, `button-outline`), as the sort menu does.
- **The sheet and the pop-ups** are on `layer-02`. The outline of a pop-up and its control is `border-strong-02`, as
  are the edges of From and To, which fill with `field-03`. `border-strong-01` falls to 2.3 to 1 on that surface in
  dark mode.
- **Keyboard focus** on a button, a row or a choice is a 2px ring, 2px outside it, on the surface behind it. On the
  gold fill itself the ring's color falls to 2.3 to 1 in dark Pajamas. From, To and the sort menu keep a menu's own
  mark, a border in `tertiary` and no ring (ADR-017).
- **Sizes:** a control in the row is 2rem tall with .875rem text, and one in the narrow bar 2.5rem. A choice is 2rem
  tall with .375rem between. Where touch applies it is at least 2.5rem tall with at least .5rem between, and its
  center is never under 48px from a neighbor's, across or down, so each takes a 48px press at every text size. A
  pop-up grows wider where that needs it, as Year's and Certification's do by a few pixels at 12px text. The bar's
  controls take one there by the finish's `pressArea`. From and To are 2rem tall, or 48px where touch applies, and so
  is each row of their lists and of the sort menu's there.
- **The count on Filters** sits in a gold badge, its number in the bar's surface color. The sheet's button is the
  site's solid one (`primary`), and Clear all is in `destructive`.
- No new color token is needed.

### On a phone

**R9.** The sheet is a dialog named "Filters" at the window's foot, over a backdrop, with the page held still behind
it.

- **At its head:** its name, Clear all and Close, each a 48px press.
- **Then a row for each filter,** at least 3.25rem tall and never under 48px, with the filter's name, its value and an
  arrow. The value lists every choice that is on, and the row grows by as many lines as that takes. It reads "Any"
  while the filter is off, in the muted color, and in the text color under a pointer that can hover. A row says whether
  it is open.
- **At its foot:** one button across the sheet (R11).
- Every row is closed as the sheet opens, and focus goes to the first. Opening a row closes the last.
- The rows scroll between the head and the foot, which stay in place. The sheet is as tall as what it holds, up to the
  window's height less 3rem, and in a window under 37.5rem tall it can fill the window. It keeps clear of the screen's
  safe areas.

**R10.** An open row's choices sit in equal columns, as many as fit with no word cut. "Room" is the sheet's width less
1rem on each side:

| Choices | Columns |
| --- | --- |
| Genres | 3 from 22rem of room, 2 from 14.5rem, otherwise 1 |
| Years | 4 from 12.5rem, otherwise 2 |
| Ratings | 5 |
| Certifications | 6 from 20.5rem, otherwise 3 |
| Languages | 3 from 16rem, otherwise 2 |

The words From and To stand beside their menus from 16rem of room, and above them otherwise. No word being cut is the
rule, and the numbers are where the drawings kept it: a number moves if the built page needs it to.

**R11.** The sheet's button closes the sheet, whatever it reads, and so do Close, Escape and a press outside. All of
them keep every choice, and focus goes back to Filters. The button's words follow what the page shows for the list,
through a retry and a refresh too:

| The page shows | The button reads |
| --- | --- |
| Films | "Show 1,970 films", or "Show 1 film", even while a later page or a refresh loads, waits or has failed |
| Films loading, a first read waiting for a connection included | "Show films" |
| Its error, in the films' place (`GridErrorState`) | "Films didn't load" |
| Its empty message (`GridEmptyState`) | "No films match" |

The number is the one the page's heading gives: TMDB's total, "10,000+" past ten thousand. It counts films this site
leaves out, so it can be over what the list holds.

### In a wide window

**R12.** The row is one line, centered: the five controls, Clear all, then "Sort by" and the sort menu. Every control
is as wide as its words, and none is cut. Clear all shows while a filter is on, and its room is kept while none is, so
nothing moves.

- Everything in the row is sized in rem, its spacing, its icons and its width limit (`CONTENT_MAX_WIDTH`) included, so
  it keeps its proportions as the text grows and `lg` moves with it.
- Where long values leave it short of room, the space before "Sort by" narrows first, down to the gap between
  controls. Then the words "Sort by" go, and stay in the menu's accessible name. If that isn't enough, as with the
  wider letter and word spacing WCAG lets a visitor set, the row wraps to a second line. No word is cut.

**R13.** Each control opens a pop-up under it, one at a time. The two share one outline and one surface, with no line
between them. A pop-up is a dialog named for its filter that leaves the page in reach, with .75rem inside its edges.
Its choices sit on a grid whose every line reaches both edges:

| Pop-up | Width | Columns |
| --- | --- | --- |
| Genre | 41.25rem | 5 |
| Year | 32.5rem | 8, then From and To sharing a line |
| Rating | 22.5rem | 5, then From and To sharing a line |
| Certification | 25rem | 6 |
| Language | 41.25rem | 6 |

- It starts at its control's left edge, and slides left only as far as it must to stay 1rem inside the window, still
  joined.
- One taller than the room under it scrolls inside itself.
- Where the pointer can't hover, its choices take the sheet's sizes (R8).
- Sort stays a menu.

**R14.** Focus and closing, for the row's pop-ups and the tablet's:

- Focus goes to the first choice as a pop-up opens, or to the first row of the tablet's.
- Escape closes it, and focus goes back to its control.
- A press outside closes it, and so does focus moving on. Focus then stays on what took it, or goes back to the
  control where nothing did.
- A mouse's click outside goes on to what it presses. A finger's tap outside only closes the pop-up, as with the
  account menu and a card's menu (`CloseMenuOnTapOutside`, ADR-068, ADR-074), unless it lands on another of the bar's
  controls, which takes it. A finger that scrolls closes nothing.

**R15.** An open pop-up, the tablet's included, keeps its bar in view while the page scrolls, as an open list does
now, and one that opens as the bar slides away brings it back. Today `isRowHeld` and the observer in
`BrowseControlsSection` know an open list only by `role="combobox"`. The row also stays while a control in it has the
keyboard's focus, and that doesn't change.

### On a tablet

**R16.** Filters opens a pop-up joined to it, 26.25rem wide, with the sheet's five rows, arranged by R10's rules. It
opens and closes as R14 has it and keeps its bar in view as R15 does. It ends above the bottom bar, scrolling between
its edges past that. Across its foot are the count and Clear all, since the pop-up can cover the heading's count. The
count reads "1,970 films", "Films didn't load" or "No films match" when the sheet's button would, and is empty while
the films load. It has no close button, since the page stays in reach beside it.

### In every form

**R17.** Below `lg`, Filters shows its icon, its name and its count. Where it and the sort menu don't fit side by
side, as at 320px from about 20px text, it shows its icon and count alone, and keeps its accessible name. On a phone
the bar folds with the other bars, as now (ADR-068).

**R18.** A change applies as it is made, in every form. Clear all clears the five filters and keeps the sort where it
still applies, as now: Alphabetical needs a language in Latin script, and without one goes back to Most Popular
(`needsSortReset`). In the sheet and the tablet's pop-up it always shows, and leaves them open, with focus on itself.
In the wide row a press on it closes an open pop-up, as any press outside does (R14), and since it then goes, focus
goes to Genre's control.

**R19.** Genre's and Certification's choices are checkboxes. Genre's "Any", the quick picks and the languages are
buttons that say whether they are pressed. Each set of choices is a group named for its filter. Each choice is its own
stop for Tab, so the browser brings it into view, and Space or Enter presses a button.

**R20.** The new count is spoken in every form. Once the list for a filter or sort the visitor changed has loaded or
failed, the site's announcer (`announce`) says "1,970 films", "Films didn't load" or "No films match". It speaks for a
list shown at once because it was read before, for a retry of a list that had nothing to show, again when two lists'
words are the same, and for a server error too, whose own notice says nothing new while an earlier one still shows. It
speaks once for each. It says nothing as a page opens, for a later page of films or its retry, for a refresh in the
background, or for a list the visitor has since changed for another.

**R21.** Three things around the filters follow from them:

- The page's empty message waits for a read that succeeded. A first read waiting for a connection counts as loading,
  with the page's loading cards. Today, offline, a new choice says that no films match before anything is read. A list
  already read keeps what it shows, and its count, while it is read again, online or not.
- A notice raised while the sheet or a pop-up is open keeps clear of it where there is room, as beside the film pop-up
  (`setNoticeObstacle`). As there, it may lie over Back to top while it shows.
- Back to top stays while the filters are open, and a pop-up lies over it where the two meet. Today it goes while a
  narrow window's panel is open (`filtersOpen`).

### Links

**R22.** An address on Explore's three pages is read into what the filters could have written, before the first
request.

- **Each value is read whole,** the first where a key is repeated, as now. Genres, certifications, languages and sorts
  are kept if they are the site's own, each once, so "28junk" isn't Action. A year is four digits. A rating is digits
  with at most one decimal point, rounded to the nearest tenth, a half upward, and written as the filters write it:
  7.0 is 7, .5 is 0.5 and .35 is 0.4. Anything else is left out, and an unknown sort counts as Most Popular.
- **One bad end leaves the other.** `minYear=no&maxYear=1999` reads as "Through 1999".
- **A range that runs backwards is put in order,** once what isn't a year or a rating is gone: 8 to 5 reads as 5 to 8.
  The typed fields let a visitor make one.
- **Then each end keeps to its bounds:** From year from 1900 to this one, To year from 1900 to the end of this decade,
  and ratings from 0 to 10. One outside them is left out.
- **The address is corrected in place,** as a year on In theaters is now and by the same means (`urlNormalization`),
  so the controls, the title and the request agree, and a review opened as a sign-in ends stays open. A corrected
  address makes no new step for the browser's Back.
- **Search keeps its reading.** It uses the same function (`parseBrowseParamsFromUrl`), and the server ignores its
  filters (`search_movies`).

### On an iPhone

**R23.** The results stay drawn behind the open sheet, and a change made in it returns the page to its top, as a
change does everywhere else (`useScrollPersistence`).

An open dialog pins the page there (`setBodyStyleIOS` in `@zag-js/remove-scroll`): its scroll position reads 0 until
the dialog closes, which puts back the one it had. On an emulated iPhone scrolled 5,200px down, opening a dialog left
no film in the window behind it, and a filter changed behind one left the page 2,848px down the new list. So, while
the page is pinned:

- The grid reads how far down it was pinned, beside `isPageHeldStill`, both for the scroll position and for its own
  place on the page, which `CardGrid` measures again when more films arrive behind the sheet.
- `useScrollPersistence` saves the visitor's place from the same reading. Today it saves 0.
- A change moves the pinned page to its top at once and tells the grid, which otherwise hears only of scrolls. The
  page is moved again as it is let go (`onPageReleased`).
- With nothing changed, closing the sheet leaves the page where it was, with its films drawn.

### What goes

**R24.** These go, with their tests:

- The panel, its drawer and its state, which Back to top reads too, and `advancedPanelOverride` with its
  browser-storage key. The privacy policy says that closing the panel stores a fingerprint of the filters, so that
  line goes and the policy takes the merge's date.
- The typed year and rating fields, and the code that waits on or drops an unfinished value, in the filters, in
  `useMovieCollectionUrl` and in the shell.
- In the shell, the holds for a focused field and for links under open filters (`areLinksCovered`), and what closes
  the filters as the bars fold. The page's room for the bar then follows the bar alone.
- `GenreSelector`, which nothing renders, and what only the old controls used: their year analysis, the short genre
  list, and their contrast exceptions (`browse-filter-contrast`), where nothing else uses them by then.

### Checks and documents

**R25.** The contrast check covers R8's pairs in every palette and both modes, over the bar and over the pop-ups'
surface: a choice's and a control's text on both fills and under the pointer, the gold edge, an open control's gold
text, a row's value and "Any", Clear all, the outlines, the text and resting edges of From and To, and the focus ring.
Text needs 4.5 to 1, and edges and rings 3 to 1. The pairs name no palette, so a new one is covered as it is added.

**R26.** Browser checks kept in the repository, in Chromium. A check of a text size sets the browser's own default
(`atTextSizes`), since a size set on the page, as `setTextSize` does, doesn't move the breakpoints.

- Each form's fit and use at the sizes criterion 1 names.
- The accessibility scan with each form open, light and dark, with a genre row or pop-up open, and with two genres and
  two certifications on. The name of the sheet and of each pop-up is checked directly, since the scan's rules leave
  out a dialog without a name.
- Closed lists' keys, focus and outside presses by mouse and touch, and the change from one form to another.
- R23 on an emulated iPhone, with films arriving behind the open sheet and with a changed filter. The library knows an
  iPhone by the platform the browser reports, which the browser tool's stock iPhone profile doesn't set in Chromium.
  So the check sets it, and first shows that the open sheet pins the page.
- The specs of today's row, panel and fold (`filter-row`, `filter-drawer`, `browse`, `phone-fold`, `phone-fold-holds`,
  `phone-notices`, `phone-width`, `field-text`, and their shared steps in `phone-shell.ts`) follow the new controls.
  Those of the panel, its fields and its opening after a scroll go.
- Before the merge, the checks of keys, focus and outside presses run once in WebKit and in Firefox.

**R27.** By hand, on an iPhone, with each result recorded: the sheet's foot as Safari's own bar comes and goes; the
results behind the sheet, well down a list; a filter changed there, and the page's place as the sheet closes; the
phone turned with the sheet open; and, with VoiceOver, a filter's name and value and the spoken count. A failure is
fixed here if a requirement covers it, and is otherwise a question for the design.

**R28.** The records and references say what is now true:

- ADR-079 is written, and ADR-065 and ADR-068 say on their status lines which parts it replaces (§ 8).
- The strategies for testing, layout tokens, component styling and color tokens, and `TECHNICAL-OVERVIEW.md`, describe
  the new bar, its checks and what `field-03` holds, and no longer describe the panel or its fields.

## 5. Non-Goals

- **New filters,** and the browse filters the API accepts and ignores.
- **Filters on the search page.** The parts take a filter's value and report its change, so a page can use them later,
  but nothing is built for that.
- **The Library's filters.**
- **An exact count** of the films a list holds.
- **A count on the development page.** `/browse/sequential`, which only a development build has, shares Explore's
  layout and so gets the new filters. Its button says "Show films", and no count is spoken there.
- **The browser's own Back returning to the same row.** It changes `useScrollPersistence` too, and follows as a change
  of its own.
- **The site's button colors when hovered and pressed.** They are the contrast work's (§ 6).
- **A menu's edge under the pointer.** It falls to between 2.7 and 2.9 to 1 in three light palettes, in every menu on
  the site, and From, To and the sort menu keep the site's look (ADR-065).
- **Ratings in tenths,** except from a link: such a menu would hold 101 choices.
- **Typing to a language or a genre.** Today's Language menu allows it (R19, D7).
- **A way for the keyboard into the notices from the sheet.** A filter's only notice is a failed read's (`apiClient`),
  with nothing to press but its Close.

## 6. Technical Considerations

**What the other changes provide.** Each is an expected contract, read again once it is on `main`:

- **The responsive finish.** The selected look of a subtle button, 28% gold with a gold edge and 6% of the text color
  when off (`selected` in `button.ts`); `pressArea`, an invisible layer that gives a small control a 48px press, and
  `touchTarget` at 48px; menu rows 48px tall where touch applies, but not Explore's own sort menu's, which R8 adds here;
  Explore's "No films match your filters." and "Couldn't load these films."; and Explore's width following the text. It
  leaves the filters themselves alone. It also changes `ShellProvider`, `useShell`, `VirtualizedMovieGrid`,
  `GridEmptyState`, `GridErrorState`, `MovieCollectionLayout` and the browser specs' `page-geometry.ts`, so all of this
  work is built on a `main` that has it.
- **Readable button text in every palette.** The contrast check takes its palette lists from the theme registry, and
  button fills that fail move. R25's pairs are added after it.
- **Loading and the footer.** It makes a paused first read count as waiting on every page, which is the first part of
  R21, and it changes `useScrollPersistence` first. What these filters need in the files they share comes after it.

**Libraries.** Nothing is added. The sheet is Chakra's `Drawer` and the pop-ups its `Popover`, as in the film pop-up
(`FilmControlsPopup`); From, To and Sort are `Select`; Certification's choices are checkboxes already
(`CheckboxCard`). Three behaviors have to be written over what they do by themselves: a closed `Select`'s keys and its
list's height (R5), a tap outside a pop-up, for which `CloseMenuOnTapOutside` serves only menus today (R14), and the
pinned page (R23).

**What was measured.** Today's faults were read on the running site in Chromium. The new forms were drawn and measured
at 16px text at 320, 390, 568, 768, 1024, 1280 and 1440px, and the sheet at 24px text at 320px: no label is cut, and
nothing passes the window. The row takes 913px with one genre on, and 944px with every value at its longest, "Sort by"
gone and the space before the sort menu at its least. A 1024px window has 992px for it, or 977px beside a 15px
scrollbar. That is worked out from the drawings and the font. At a browser's 24px text the row starts at 1536px. R8's
pairs were computed with the site's own contrast code in all ten palettes and modes: the lowest text is 4.6 to 1, and
the lowest edge or ring 3.0 to 1.

**What the late checks can change.**

- **The row's room.** If the built row is wider than the drawn one at `lg`, the controls' inner space gives way first,
  never a word.
- **Safari.** Nothing here has been tried on an iPhone. If the sheet's foot goes under Safari's bar, the sheet takes
  its height from the part of the window that shows. If R23 can't hold there, D9 reopens.

**Limits.** Every new selection can read a list, against 60 reads a minute for one account, or for one address signed
out, counted apart for each of Explore's three pages (`MovieReadThrottle`). Results stay fresh in the page for five
minutes (`queryClient`) unless a read of them fails, so going back to an earlier choice usually reads nothing. After a
failure it reads the pages it had again. A visitor choosing a few filters is assumed to stay well under the limit, and
one over it sees the same words as for any failed read.

**No API change and no new stored state.** One browser-storage key goes (R24).

**Size.** About 9,700 lines added and 9,000 removed, in one pull request, not counting these planning papers. That is
nearly twice the project's mark of about 10,000 changed lines for one piece of work, and it stays one. One review can
hold it: about 13,200 of the changed lines are tests, and about 5,800 of those removed are whole files, most of them the
old controls and their tests. The code itself is about 2,400 lines added and 2,900 removed. The three forms share their
parts, and none can ship alone without leaving two sets of filters on the site.

## 7. Design Considerations

- **Colors, type and spacing** come from semantic tokens in both color modes. The sizes named here are the design's
  own.
- **Motion.** The sheet slides up as the film pop-up's does, and the pop-ups open as the site's do. Every sheet leaves
  in 200ms, gathering speed, and runs on under the window's foot with its dimming. Otherwise Safari fills the area behind
  its bottom bar with a sheet's color and keeps it until the sheet has left the page. It takes no color from a layer
  clearly taller than the window. With reduced motion both come and go at once.
- **Accessibility.** WCAG 2.2 AA throughout. 48px for a press is this project's own floor. Year, Rating and
  Certification's pop-ups end above the first posters at the usual text size; Genre's and Language's cover the top
  44px of some, and more with touch.

## 8. Design Decisions

- **D1: three forms, chosen as the shell chooses** (R1, R16). On a phone, a sheet over a full screen, which is the
  same in a short window and hides the results in a tall one, and over the panel laid out again, which two bars leave
  no room for on a phone held sideways. On a tablet, a pop-up at its button over a sheet, which would open far from it
  (as ADR-060 found for the film page), and over the row wrapped to two lines, which doubles the bar on every page.
  _ADR:_ ADR-079.
- **D2: one row per filter in the sheet, one open at a time** (R9, R10). It costs a tap for each filter. Over every
  filter showing at once, which is twice as tall, 791px against 394px at 390px wide, and still hides the genres past
  the first eight. Over genres in a row that scrolls sideways, where three or four of 19 show and a chosen one can be
  out of sight. _ADR:_ ADR-079.
- **D3: every filter in the wide row, with its own joined pop-up** (R12, R13). What is on shows without opening
  anything, and the results never move down. Over a panel one line deep, which keeps a state of its own: when it opens
  by itself, when a scroll closes it and what it remembers. The pop-up shares its control's outline, over a pointer
  from one to the other, which still reads as two things. _ADR:_ ADR-079.
- **D4: years and ratings are picked, not typed** (R3 to R5). No keyboard covers the results, Safari has no field to
  scroll to, no half-typed value waits, and a menu can leave out what would run backwards. It costs ratings in tenths.
  _ADR:_ ADR-079.
- **D5: a change applies at once** (R11, R18), over a button that applies several together. That would let a visitor
  back out of them, but every filter would hold a value not yet applied, and leaving any other way would lose it.
  _ADR:_ ADR-079.
- **D6: a control shows its value, and its name says what it shows** (R7, R8), with the whole list as its description.
  Over a name that lists every choice, which a visitor who speaks what they see couldn't use, and which the
  accessibility scan refuses. The colors are the finish's (ADR-071). The outline and the ring take the pairs that hold
  in every palette. _ADR:_ `none` for what a control says, obvious from the code. The choices' look, in place of the
  genre boxes' and the certification chips', is in ADR-079.
- **D7: the languages are buttons, each a stop for Tab** (R19), over Chakra's `Listbox`, one stop with arrow keys and
  typing to a name, as today's menu has. `Listbox` needs rules of its own for "Any", for scrolling inside the sheet,
  for Space and for Escape. The cost is up to 24 stops to reach the last language, much as Genre has. _ADR:_ ADR-079.
- **D8: the site's announcer speaks the count** (R20), over a live region in the page, which an open sheet hides from
  a screen reader, and which says nothing when two counts read the same. If a visitor chooses again within a tenth of
  a second of a list loading, the old count can still be spoken, and the new one follows. _ADR:_ `none`, tactical: it
  uses what the site has.
- **D9: the pinned page is read and moved on an iPhone** (R23), over leaving it, where the results behind the sheet go
  blank and a changed list opens 2,848px down. It works around the dialogs' library. _ADR:_ ADR-079.
- **D10: Explore's addresses are read strictly** (R22), over showing "Custom" for a value the filters don't have,
  which is what hides a link's filter today. Search is left alone. _ADR:_ ADR-079.
- **D11: Clear all keeps the sort where it applies, and leaves the sheet and the tablet's pop-up open** (R18). _ADR:_
  `none`, tactical.
- **D12: the phone's bar folds with the others** (R17). The page's title names up to two genres, the language and the
  years in use, and one press or a scroll up brings the bar back. Over keeping it at the top, which takes 57px of
  every phone screen. _ADR:_ covered by ADR-068.
- **D13: the panel, its stored key and its holds go, rather than stay beside the new parts** (R24). _ADR:_ ADR-079,
  which supersedes ADR-068 in part.
- **D14: smaller choices.** Notices keep clear of the filters by the film pop-up's own means, a read waiting for a
  connection counts as loading (R21), and focus starts on the first row or choice rather than on Clear all (R9, R14).
  _ADR:_ `none`, tactical.
- **D15: one work unit** (§ 6). _ADR:_ `none`: it decides how the work is delivered, and meets none of the criteria
  for one.

**The ADR this work delivers:** ADR-079, Explore's filters in three forms (D1 to D7, D9, D10, D13). It supersedes
ADR-068 in part: a focused year or rating field holding the bars open, a fold dropping an unapplied edit and closing
the advanced filters, and the bottom bar's links going `inert` under them. The bars and their fold stand. It
supersedes ADR-065 in part: the fills and borders of the genre boxes and the certification chips, which are now
choices with R8's look. `field-03` stays the fill of a field on `layer-02`, now From's and To's.

## 9. Success Criteria

### Implemented

1. **Every form fits and works.** At 12, 16, 20 and 24px text, at 320, 390, 768, 1024, 1280 and 1920px wide, and in
   windows of 568×320 and 1100×320, each filter in the form that window has can be opened, each of its choices
   scrolled to and pressed, and its lists used, with nothing on, with all 19 genres and six certifications on, and
   with the row's longest values at once: "Science Fiction +4", "Through 2000", "Up to 8.9", "Portuguese" and "Highest
   Rated". Those are also checked where the row begins, at 1024px with 16px text and at 1536px with 24px: they fit
   beside a scrollbar, giving up room in R12's order, and with WCAG's text spacing the row wraps. No control, choice
   or word is cut or passes the window, the sheet or its pop-up. (R1 to R5, R9, R10, R12, R13, R16, R17)
2. **What is on shows.** Component tests show each of R7's values and names, in the row and in the sheet, for a filter
   chosen on the page and for the same one from an address. The sheet's rows list every choice that is on. In theaters
   and Coming soon have no Year in any form. (R2, R3, R6, R7, R9)
3. **Ranges.** To never offers less than From, nor From more than To. "Any" clears its own end alone. With a closed
   list focused, typing 2005 opens it with 2005 marked and sends no request; Enter then applies 2005, in one. Home,
   End, Left and Right change nothing. Choosing from a list, and Escape in one, leave the sheet or the pop-up open.
   (R4, R5)
4. **The count.** The sheet's button and the tablet's count read as R11 and R16 say with films, while loading,
   offline, after a failed first page, after a failed later page, after a retry, with nothing found, and as a list
   already read is read again offline, and the page's empty message never shows before a read has succeeded. The
   announcer speaks once for each changed list, with the sheet open and closed, for a list read before, for two lists
   in a row past ten thousand, and for two server errors in a row. It is silent as the page opens, for a later page
   and its retry, and for a slow list left for another. (R11, R16, R20, R21)
5. **Focus and closing.** By keyboard, mouse and touch, the sheet and each pop-up open, close and hand focus on as R9,
   R11 and R14 say, in Chromium, WebKit and Firefox. Tab reaches every choice in turn, and each says whether it is
   checked or pressed. Clear all keeps the sort, but for Alphabetical, which goes back to Most Popular, and leaves
   things open or closed as R18 says. An open pop-up keeps its bar in view through a scroll. A window changed from
   each form to another leaves nothing open and focus where R1 puts it. (R1, R9, R11, R14, R15, R18, R19, R26)
6. **A finger's press.** With touch at 320, 390, 768 and 1180px, at 12, 16 and 24px text, a press 23px up, down, left
   and right of the center reaches each control in the bar, each row and choice, From, To and the rows of their lists,
   the sheet's Close and button, and Clear all in the sheet and in the tablet's pop-up. The centers of neighboring
   choices and rows measure at least 48px apart, across and down. (R8, R9, R16)
7. **Links.** Each address fault § 1 names, a backwards range, an unknown value of each kind, `28junk`, a repeated
   genre, a repeated key, ratings of 7.12345678, 7.0, .5 and .35, and years outside the bounds are read as R22 says:
   the controls, the title and the only request sent agree, the address is corrected in place, a review opened as a
   sign-in ends stays open through it, and Back leaves the page. Search sends what it sends today. (R22)
8. **On an emulated iPhone,** 5,000px or more down a list, the open sheet is first shown to pin the page: the body is
   fixed, as far up as the page was scrolled, and the window's scroll position reads 0. Then films show behind the
   open sheet; with nothing changed, closing it leaves the same films in view, one more page having arrived; the place
   saved for the visitor is never 0 on the way; and after a changed filter the page is at its top, with its first
   films drawn, both behind the sheet and once it has closed. (R23)
9. **Accessibility and contrast.** The scan passes with each form open and closed, light and dark, with two genres and
   two certifications on and with no new exception. The sheet, every pop-up and every set of choices have their names,
   and a control that leaves choices out has the whole list as its description. An open control is drawn as R8 says,
   with its filter on and off. The contrast check passes R25's pairs in all ten palettes and modes. (R8, R19, R25)
10. **The panel is gone.** No code, test or policy text, and no document R28 names, mentions the advanced filters,
    their fields, their stored key or the holds R24 lists, and ADR-079 is accepted, with the status lines of ADR-065
    and ADR-068 naming it. The privacy policy has the merge's date, and the strategies and the overview R28 names
    describe the new bar and its checks. (R24, R28)
11. **By hand.** R27's list is done on an iPhone and each result recorded, and each failure a requirement covers is
    fixed and tried again. (R27)
12. **Every behavior has a test of its result.** For each thing R2 to R6, R9, R18 and R19 say a choice, a quick pick,
    "Any", a list's key or Clear all does, a test does it and finds the filters, the address and the request as the
    requirement says, at once and with the sheet or pop-up still open where it should be. (R2 to R6, R9, R18, R19)

### Proven live

13. **On staging after the merge,** on a phone and at 1280px: two genres and a decade are chosen, the count and the
    title follow, and the same address opened afresh shows the same filters.

## 10. Open Questions

None.

## Amendments

- **2026-12-28, as the task list was written.** The size in § 6 now counts the old code that goes, which passes the
  project's mark for one piece of work, with the reason it stays one. Loading and the footer joins the work this one
  waits for, R26 names the helper that sets a browser's text size, and § 6 says that the finish leaves Explore's sort
  menu out of its 48px rows. No requirement, decision or criterion changes.
- **2026-12-28, after the sheet's first look on an iPhone.** R2: below the wide row, the filter bar takes the top bar's
  surface in place of a solid one, since the two looked like separate bars once the page had scrolled. It was kept solid
  while it held menus and typed fields with thin edges. The two controls it holds now keep a solid base, without which
  text on the gold fill falls to 3.3 to 1 over a white page in dark mode. No decision or criterion changes.
- **2026-12-28, from the same look.** § 7: every sheet leaves in 200ms, in place of 400ms with a slow end, since Safari's
  fill behind its bottom bar outlasted the sheet. Its own short fade after that stays. No requirement, decision or
  criterion changes.
- **2026-12-29, once the filters were built.** The size in § 6 is now the measured one, with what it is made of, in place
  of a forecast of about 4,000 lines added and 6,700 removed. It stays one pull request. No requirement, decision or
  criterion changes.
- **2026-12-30, after the iPhone checks.** § 7: every sheet and its dimming run on under Safari's bottom bar, so the color
  there goes with the sheet and not after it. No requirement, decision or criterion changes.
- **2026-12-30, from the contrast check.** R9: "Any" takes the text color under the pointer. On the pointer's tint the
  muted color falls to 4.06 to 1 in GitHub Primer's dark mode, and text needs 4.5. No decision or criterion changes.
