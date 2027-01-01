# Task List: Explore's Filters

**PRD:** `prd-explore-filters.md`
**Created:** 2026-12-28
**Branch:** `technical/explore-filters`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-31

## Overview

**Purpose:** Give Explore's filters one set of parts in three forms, a sheet, a pop-up and a row, so each filter fits
every window, shows its value and can be used by touch, mouse and keyboard.

## Scope

### Will Do

- Read an address strictly, so the controls, the title and the request agree
- Build each filter's choices once, with years and ratings picked from lists in place of typed fields
- Open the filters in a sheet on a phone, over films that stay drawn on an iPhone too
- Show every filter in a wide window's row, each with a pop-up joined to it, and all five in one pop-up on a tablet
- Say the new number of films on the sheet's button and to a screen reader
- Remove the panel, its state, its stored key and what the shell did for it
- Write ADR-079, and bring the strategies and references up to date

### Won't Do

- Add a filter, or put these on the Search page or in the Library
- Give an exact count of the films a list holds
- Return the browser's own Back to the same row of films
- Change how the site's menus and buttons look under the pointer

---

## Tasks

### **Phase 1:** What a filter holds, offers and says

_Mode:_ `layer` — closes on the address reader, each filter's value in words and its choices, ready for all three forms.

_Exit criterion:_ every damaged address criterion 7 names gives the title and the one request R22 asks for, and each
filter's choices work by themselves in component tests. The controls show those addresses from Phases 2 and 3.

- [x] **1.1 Explore's addresses are read strictly — R22**

    **Goal:** Whatever an address holds, Explore's title and its request agree, and its controls are given the same
    values.

    - [x] **1.1.a Bring the responsive finish in, and check these tasks against it**
        - Merge `technical/responsive-finish`, on the Owner's go-ahead. Merge it again as its fixes land; never rebase,
          and never commit to it
        - Read what changed since `e6cea31d` in the files these tasks name. A task that has become wrong goes to the
          Owner before it is built
        - Merged at `9d812b17`. Since `e6cea31d` it changes only `phone-dialogs.spec.ts`, which no task here names

    - [x] **1.1.b Write the reader's tests in `browseUrlSync.test.ts`**
        - Each fault criterion 7 names, one case each, with what R22 keeps: `minYear=2005&maxYear=2005`, one bound
          alone, `minYear=no&maxYear=1999`, an unknown value of each kind, `28junk`, a repeated genre, a repeated key,
          7.12345678, 7.0, .5 and .35, 8 to 5, and years outside the bounds at both ends
        - 11 to 5: put in order first, then held to the bounds, so it reads as 5 and up
        - An address the filters would write comes back unchanged and counts as exact, whatever its keys' order or
          encoding
        - `parseBrowseParamsFromUrl`'s own cases stay as they are, since Search and `/browse/sequential` keep it

    - [x] **1.1.c Write the page's tests**
        - On Explore's own route with its requests served, as `grid-test-utils.tsx` does, since
          `useMovieCollectionState.test.tsx` replaces the address hook: each address criterion 7 names gives its title
          and one request, both with the corrected values. Each that isn't exact is replaced once. One year alone and
          one bound alone are exact: only the old controls showed them wrong
        - The year and sort resets of In theaters and Coming soon come in that same step, and so does Alphabetical's
          without a language in Latin script. An exact address that needs no reset is never replaced
        - The replacement carries `urlNormalization`'s state. Search reads its address, and resets its sort, as today
        - `catalogTitle.test.ts` reads its addresses through the new reader
        - In `ExploreAddress.test.tsx`, beside the grid's own tests

    - [x] **1.1.d Build the reader and use it on the three pages**
        - A second function beside `parseBrowseParamsFromUrl` returns the filters and whether the address was exact. An
          address is exact when each filter key holds just what `generateBrowseUrl` would write for those filters
        - `useMovieCollectionState` uses it where `releaseWindow` is set. `needsYearReset`, `needsSortReset` and an
          address that isn't exact share the one effect that calls `urlHandleBrowseParamsChange(…, "normalize")`
        - The last year To offers, the end of this decade, comes from one place that 1.2 and 1.3 read too
        - `readBrowseParams` in `browseUrlSync.ts`. Other keys in the address stay, repeated ones too. A replacement
          already on its way isn't sent again

    - [x] **1.1.e Check it in a browser**
        - `browse.spec.ts`: a damaged address shows the right title, sends one request, is corrected in place, and Back
          leaves the page
        - `sign-in-log-redirect.spec.ts`: beside its unsupported year, a return address with an unknown genre keeps the
          review opened as the sign-in ends
        - Run both, with `back-to-results.spec.ts`
        - With strict reading switched off, both new cases failed

- [x] **1.2 A filter's value reads the same wherever it shows — R3, R7**

    **Goal:** Every form shows, names and counts a filter from one source, whether it was chosen or came with a link.

    - [x] **1.2.a Write the tests**
        - Each row of R7's table: off, on, and for more than one choice the first in the filter's own order and how many
          more, with the whole list beside it
        - Years: one year, a whole decade, each end alone, a range, and 1990–1998, which is no decade. Ratings: each end
          alone, both, both the same, and 7.3 from a link
        - Each quick pick: the range it sets, when it counts as on, and that pressing it then clears the range
        - Which filters a page has: In theaters and Coming soon have no Year

    - [x] **1.2.b Write the values and the quick picks**
        - Plain functions in one file in `utilities/`; the contract is under "A filter's value" in the Implementation
          Notes
        - `browseOptions.ts` gives the choices: "Any" heads `genreOptions` and `languageOptions` in place of "Any Genre"
          and "All Languages". Their other readers look a name up by its ID
        - The quick picks are lists of their own, with the decades written "1990s". `yearOptions` keeps "1990's", which
          the old row and `yearFilterAnalysis.ts` read as a value, and `coreGenreOptions` stays too. Both go in 4.3,
          once 3.2 and 3.3 have replaced that row
        - `filterValues.ts` and `filterBounds.ts`. The six decades are counted back from this one, so the picks stay
          eight

- [x] **1.3 From and To apply only what a visitor chooses — R4, R5**

    **Goal:** No key on a closed list changes a filter, and an open one fits a window 320px high.

    - [x] **1.3.a Write the component tests**
        - The options: "Any" first, years from this one to 1900, ratings from 10 to 0 by halves; To without what is
          under From, and From without what is over To; and 2029 or 7.3 in its place while it is in use
        - "Any" clears its own end alone
        - With the list closed: Enter, Space, Up and Down open it; Home, End, Left and Right do nothing; typing 2005
          opens it with 2005 marked and changes nothing; Enter then applies 2005 once
        - Escape and a choice close the list alone, inside a dialog that stays open

    - [x] **1.3.b Build the range menu**
        - A `Select` with the four accessible names R4 gives. The contract is under "The range menu" in the
          Implementation Notes
        - It fills with `field-03` and takes `border-strong-02`, with `browseSelectTriggerProps`' focus; 2rem tall, or
          48px where touch applies, its rows too
        - `RangeMenu.tsx`. A closed list's keys are taken on the way down. It opens towards the side with more room
        - It finds what is typed by itself, and keeps it for a second between keys. The library forgets it after 350ms,
          so a year typed slowly, or on a slow phone, was marked by its last digits alone
        - A list is drawn only while it is open. Year's two lists hold about 250 rows, and drawing them with the pop-up
          made Year slower to open than the other filters

    - [x] **1.3.c Give the sort menu 48px rows and the same height rule**
        - `SortDropdown`'s rows take `touchTarget`, as `LibrarySortSelect`'s do. The responsive finish left Explore's
          own menu as it was
        - Its list is never taller than the room it opens into, and scrolls inside itself. Its keys stay as they are.
          `SortDropdown.test.tsx` keeps its cases
        - `LibrarySortSelect` shares `selectStyles.ts` and doesn't change
        - Check it in `browse.spec.ts` in a 1100×320 window with touch, with French on so that Alphabetical is there:
          each of the five rows is 48px tall, and the last can be scrolled to and pressed
        - Both menus take their height from `selectStyles.ts`

- [x] **1.4 Each filter's choices work in columns, by touch and by keyboard — R3, R6, R8, R10, R19**

    **Goal:** One component per filter serves all three forms, and what is on can be seen, heard and turned off.

    - [x] **1.4.a Write the component tests**
        - Genre and Certification are checkboxes, any number at once. Genre's "Any", the quick picks and the languages
          are buttons that say whether they are pressed. Each set is a group with its filter's name
        - Each press gives the whole change once: a genre added and taken away, "Any" clearing its filter, a quick pick
          replacing a range and pressed again clearing it, and a second language replacing the first
        - The NC-17 note shows only while NC-17 is on
        - Tab stops at every choice, and Space or Enter presses a button

    - [x] **1.4.b Build the choices**
        - The contract is under "The choices" in the Implementation Notes. Buttons take the subtle variant's `selected`,
          and the checkbox cards the same fills from `theme/color/mark-fills.ts`
        - R10's columns come from the room the choices have, by container query, since a tablet's pop-up and a phone's
          sheet differ. R13's are fixed. Both are given by the form that draws them
        - The focus ring is 2px, 2px outside, and the scrolling area round the choices leaves room for it
        - Where touch applies, a choice is at least 2.5rem tall with its center at least 48px from a neighbor's, both
          ways, at every text size
        - `FilterChoices.tsx`. Built, some of R10's numbers had to move for a word to fit: genres go to 2 columns at
          15rem and to 3 at 22.375rem, years to 4 at 14rem and languages to 3 at 17.125rem. The room they measure
          includes the .25rem the choices keep inside their own edges for the focus ring
        - A checkbox's ring follows the browser's own `:focus-visible`. The library's rule took a tap for the keyboard in
          WebKit, and left the ring on
        - Each press works from the latest filters asked for, and `useMovieCollectionUrl` keeps those while the router
          draws an earlier change. Before, a quick second press on a slow phone could undo the first
        - Code review found two quick presses on one checkbox leaving it on. The library compares a press with what is
          drawn and dropped the second, so a choice now acts on its input's own click
        - Code review also found "Science Fiction" running over the next genre on some phones, and past its own edges in
          a tablet's pop-up, with the text spacing WCAG allows. Two words now take a second line there. In an ordinary
          window every choice keeps its size and place

### **Phase 2:** A phone's filters open in a sheet

_Mode:_ `slice` — closes on a phone's filters working whole in a sheet, over films that stay drawn.

_Exit criterion:_ `filter-sheet.spec.ts` passes at 320px and 390px and at 568×320, with the emulated iPhone's page
pinned, and the sheet has had its first look on an iPhone.

- [x] **2.1 The sheet has a row for each filter — R9, R10, R18, R19**

    **Goal:** A visitor on a phone can reach every choice of every filter with a thumb, and leaves with what they chose.

    - [x] **2.1.a Write the component tests, on the page's own filter state**
        - The dialog's name; focus on the first row as it opens, and back on its opener as it closes; and one row open
          at a time, each saying so
        - Each row's value: "Any", and all of R7's table with every choice that is on, for a filter chosen there and for
          one from an address. What only a link can hold, as 7.3, comes from an address
        - A choice applies at once with the sheet still open
        - Clear all empties the five, keeps the sort (Alphabetical goes back to Most Popular), leaves the sheet open and
          keeps focus
        - Close, Escape and a press outside each close it and keep every choice
        - No Year row on In theaters and Coming soon

    - [x] **2.1.b Build the rows and the sheet**
        - The five rows are one component, which 3.3's pop-up uses too. The sheet is Chakra's `Drawer` from the bottom
        - Its foot and its sides keep clear of the screen's safe areas by `env(safe-area-inset-*)`, as `BottomBar.tsx`
          does at the window's foot. The film pop-up's sheet has nothing for them to copy
        - With reduced motion the sheet and its rows come and go at once
        - Its button reads "Show films" until 2.3
        - No page draws it until 2.2
        - `FilterRows.tsx` and `FilterSheet.tsx`, with `clearedFilters` in `browseDefaults.ts`. From's and To's lists
          are drawn in the dialog, outside the rows that scroll, so neither those nor the sheet's edge cuts them

- [x] **2.2 A phone's bar opens the sheet — R1, R2, R7, R8, R9, R17, R26**

    **Goal:** Nothing in a phone's bar or its sheet is cut, and Filters says how many are on.

    - [x] **2.2.a Write `filter-sheet.spec.ts`, local only**
        - Its windows are the sheet's in the table under "Which form a window has" in the Implementation Notes
        - The bar: both controls whole and inside the window, 48px to a finger, and Filters without its word where the
          two don't fit
        - The sheet: each row opened, each choice scrolled to and pressed, From and To used, and nothing cut, with
          criterion 1's three sets of filters on. The head and foot stay in place while the rows scroll. It stops 3rem
          short of the window's top, or fills a window under 37.5rem tall
        - Criterion 6's presses for the bar, the head, the rows, the choices, From, To and their lists
        - The axe scan, light and dark: closed, with a genre row open, with two genres and two certifications on, and
          with a From list open. The sheet hides everything outside itself, so its lists have to be inside it for a
          screen reader
        - With reduced motion, the sheet and its rows are there, and gone, at once
        - **For all three browsers,** so at the browser's own text size: the sheet found by its name; opened and closed
          by keyboard, mouse and touch, by its button, Close, Escape and a press outside, with focus where R9 and R11
          put it; Tab through the rows and an open row's choices; and criterion 3 in Year's row, its closed list's keys
          and Escape in an open one among them
        - Every choice's fit and press area are measured in every window with each set of filters. Each is also tapped,
          and From and To used, once at each text size at 320px wide, which keeps the spec to a few minutes

    - [x] **2.2.b Write the tests of what each choice does**
        - Drawn as 1.1.c draws the page, on a phone, with the sheet still open after each. Each goes to a list that
          hasn't been read, and ends in the filters, the address and the one request criterion 12 asks for
        - Genre: one added and taken away, and "Any". Year: a decade and a year picked and pressed again. Rating: a
          quick pick on and off. From and To: chosen, typed, and "Any" in each end. Certification: two on, then one off.
          Language: one in place of another, and "Any" with Alphabetical on, which goes back to Most Popular. Then Clear
          all
        - On a closed list, typing 2005 sends nothing until Enter, and Home, End, Left and Right change neither the
          address nor the requests
        - Going back to a list just read sends nothing. That case takes the app's own five minutes from
          `queryClient.ts`, which `TestProviders` leaves out
        - Each address 1.1.c reads shows its corrected values in the sheet's rows
        - "Filters" with none on, "Filters, 2 on" with two; and a sort chosen on the page

    - [x] **2.2.c Bring the phone's own tests to the new controls**
        - `phone-fold.spec.ts`: "a fold at the end of a list" keeps its check that every row is drawn. The panel it
          loses gave its second scroll room to move, so that scroll starts more than 15px above the end. Its way back to
          a list from a film left folded expects Filters closed; its cases on focus take Filters in place of Genre; and
          the phone's case of links under open filters goes
        - `phone-fold-holds.spec.ts`: the sort menu is its one list, in its case of a list closed past the fold too, and
          its typed fields' case goes
        - `filter-row.spec.ts`'s case at 390px waits for Filters in place of "Advanced filters"
        - `ShellProvider.test.tsx`, on a phone: focus in the filter bar is tested with Filters. The sort menu is the
          list that keeps the bars open, that opens as they fold, and that is there in a bar mounted later. What only
          the old controls had goes: the other lists, a focused field, a dropped edit, a field emptied, filters closed
          by a fold or brought open by a page, and links under open filters. The tablet's links stay until 3.3
        - `phone-width.spec.ts` loses "at 390px wide the first film starts below the open advanced filters", and finds
          Filters where it finds Genre
        - `phone-notices.spec.ts`'s Back to top case takes the sheet: the button is out of reach behind it, and there as
          it closes
        - `field-text.spec.ts` counts no fields in Explore on a phone. What it says of fields elsewhere stays
        - `phone-shell.ts`: `filterDrawer` goes once nothing uses it, and `filterBarTransitions` follows the bar alone

    - [x] **2.2.d Build the bar**
        - One component picks the form in place of `QuickBrowseBar`. Until 3.2 and 3.3, wider windows keep the old row
          inside it
        - **The old panel goes with the old row:** where the bar has new controls, the layout draws no drawer and the
          panel's state opens nothing. Today a rating, a second genre, a language or a certification opens it by itself
        - `useShell` gains `isWide`, from the query `useIsPhone` already reads, so every part agrees on the form.
          Without its provider a window counts as wide, as it counts as no phone now
        - Filters is at the left and the sort menu at the right, with "Sort by" as its accessible name alone. Whether
          the word fits is a container query in `rem`
        - The count's badge is gold with its number in the bar's surface color
        - `FilterBar.tsx`. Filters loses its word where the bar is under 14.75rem wide
        - On a phone the bar takes the top bar's surface (`useNarrowBarSurface.ts`), as the PRD's amendment says, with a
          solid base under each control
        - The closed bar is scanned with filters on too. Its word and number ran together, so the button's name didn't
          hold the words on screen, which `back-steps.spec.ts` found

- [x] **2.3 The sheet's button says what the page shows — R11**

    **Goal:** A visitor knows how many films a choice leaves before closing the sheet.

    - [x] **2.3.a Write the tests**
        - `VirtualizedMovieGrid.test.tsx`: it reports films with their total, loading, failed and empty, for a first
          read, a later page that loads or fails, a refresh, a retry, and a list left for another
        - It also reports a visitor's retry once that has ended, for a list whose first read failed and for one that was
          read as empty and then failed to refresh
        - The button's words for each row of R11's table, "Show 1 film" and "10,000+" included, and a press on each
          closes the sheet
        - A page that reports nothing, as `/browse/sequential` does, reads "Show films"
        - `VirtualizedMovieGrid.test.tsx`, `shownFilms.test.ts` and `FilterSheetCount.test.tsx`, which presses the button

    - [x] **2.3.b Report the list to the layout, and write the button**
        - The contract is under "What the page shows" in the Implementation Notes. `useResultsText.ts`' own number
          format gives the total
        - The empty message still shows offline before a read until 5.1 brings `main`'s rule, so that case waits for 5.2
        - The report is `reportShown` in the outlet's context, and the words are in `shownFilms.ts`

- [x] **2.4 The films stay drawn behind the sheet, and a change takes them to the top — R23**

    **Goal:** On an iPhone, the films behind the sheet are the ones the visitor left, or the first of the new list.

    - [x] **2.4.a Write the emulated iPhone's cases in `filter-sheet.spec.ts`**
        - An init script reports `navigator.platform` as "iPhone" and `navigator.userAgentData` as undefined, which
          Playwright's own iPhone profile doesn't do in Chromium
        - First, 5,000px down, the open sheet pins the page: the body is fixed, as far up as the page was scrolled, and
          `window.scrollY` is 0
        - Then criterion 8's cases but for the saved place, which is 5.2's: films in view behind the sheet; the same
          films in view once it closes, with one more page having arrived meanwhile; and after a change the first films
          at the top, behind the sheet and once it has closed
        - The same change on a phone that isn't an iPhone

    - [x] **2.4.b Write `pageHold.ts`'s tests**
        - How far down the page is, pinned and not; a pinned page moved to its top says so to the grid at once, and
          stays there as it is let go; and a page let go unmoved goes back to its place

    - [x] **2.4.c Read and move a pinned page**
        - The contract is under "A pinned page" in the Implementation Notes. `CardGrid` reads both its scroll position
          and its own place on the page through it
        - The bar's change handler moves a pinned page to its top as a filter or the sort changes. Nothing in
          `useScrollPersistence` changes here
        - A person's page draws its films in the same grid, with a taller row and a way to a film of its own
          (`PersonFilms.tsx`). Run `person-page.spec.ts` and `back-steps.spec.ts` for it, with `card-layout.spec.ts` and
          `back-to-results.spec.ts`
        - `pageScrollY` and `movePageToTop`, with `CardGrid` reading both its places through the first. The four specs
          above pass. `useFoldOnScroll` needed no change

- [x] **2.5 The shell keeps nothing that only a phone's typed fields needed — R17, R24**

    **Goal:** A phone's bars fold as before, with less that can hold them open.

    - From `ShellProvider.tsx` and `holds.ts`: `hasFocusedField`, `isField`, the `focusout` that keeps the bars,
      `onFold`'s `discardEdits`, and both calls of `closeFilters`. Only a phone's fold calls these, so the tablet's old
      panel doesn't miss them, and `FilterBar` keeps only its element
    - Their tests went in 2.2. What `ShellProvider.test.tsx`, `phone-fold.spec.ts` and `phone-fold-holds.spec.ts` still
      hold should PASS unchanged

- [x] **2.6 Check the sheet, with a first look on an iPhone — R26, R27** (`filter-sheet.spec.ts`)

    **Goal:** The one part no one has tried on a real iPhone is known to work before the other forms are built.

    - Run `filter-sheet.spec.ts` with the specs 2.2 changed, and record the result
    - Publish this branch's own stack on the host's private network, as the responsive finish's 8.3.a did
    - The Owner looks, well down a list, in Safari: the films behind the open sheet; a genre chosen there, then the
      sheet closed; and the sheet's foot as Safari's own bar comes and goes. Each result is recorded here
    - If the page can't be held as R23 says, D9 reopens: the work stops for the Owner
    - The specs pass in Chromium, and `filter-sheet.spec.ts` in WebKit and Firefox too
    - On an iPhone, in Safari: the films stay behind the open sheet, and where they were as it closes; a genre chosen
      there shows its first films behind the sheet and once it has closed; and the sheet's foot is whole with Safari's
      bar full size and shrunk
    - Found there, and changed: the top bar could flicker as the sheet opened, and is now fixed in place of sticky; the
      solid filter bar stood out under it, and is see-through as the page scrolls; and Safari's fill behind its bottom
      bar outlasted the sheet, which now leaves in half the time

### **Phase 3:** Wider windows show every filter

_Mode:_ `slice` — closes on every width using the new filters alone, with the count spoken.

- [x] **3.1 A pop-up joins the control that opens it, and closes as it should — R8, R13, R14**

    **Goal:** A pop-up reads as part of its control, and nothing pressed by accident closes it or gets pressed under it.

    - [x] **3.1.a Write the component tests**
        - Its name; focus on the first choice as it opens, back on its control for Escape, and on what took it for a
          press or a Tab that leaves
        - One open at a time: pressing another control closes the first and opens the second
        - A list of From's or To's inside it: a choice, Escape and a press in the list leave the pop-up open

    - [x] **3.1.b Build the pop-up**
        - Chakra's `Popover`, anchored to its control, with R13's grid and widths given by the form. Its own way in and
          out goes with reduced motion, since neither Chakra nor the theme stops it
        - The listener in `CloseMenuOnTapOutside.tsx` becomes a hook that takes what is open, how to close it, and what
          a tap may still press. The menus keep their component, now built on it, with nothing else changed
        - Run `card-touch.spec.ts` and `card-menu-scroll.spec.ts`, which drive the menus' use of it
        - No page draws a pop-up until 3.2, so what needs a browser is tested there and in 3.3
        - `RangeMenu` keeps its list inside the dialog it finds round it. Only a modal one, the sheet, bounds where the
          list goes; in a pop-up, which is shorter than a list, the window alone does
        - The pop-up (`FilterPopover`) is drawn inside the bar, beside its control, and not in a portal. The bar is its
          own layer, so a pop-up outside it would lie over the control and couldn't join it. It also moves with the bar,
          and Tab goes on to the next control by itself

- [x] **3.2 A wide window has every filter in its row — R1, R2, R7, R8, R12, R13, R14, R18**

    **Goal:** Everything that is on can be read in the row without opening anything, at every text size.

    - [x] **3.2.a Write the component tests**
        - The row's order, and no Year on In theaters and Coming soon
        - Each control's words, name and description: all of R7's table, for a filter chosen on the page and for one
          from an address, and each address 1.1.c reads
        - One choice, and Clear all, each end in the filters, the address and one request, as in 2.2.b. The rest is the
          same component
        - Clear all is there while a filter is on and keeps its room while none is. A press closes an open pop-up,
          clears the five, keeps the sort and moves focus to Genre's control

    - [x] **3.2.b Rewrite `filter-row.spec.ts` for the row**
        - Its cases for the row's folding, holding and reach stay, driven through the new controls. Those of an open
          list take the sort menu, since an open pop-up holds the row only from 3.4. Those for the panel and its opening
          after a scroll go, "a scroll closes the advanced filters" among them
        - Two change what they expect. After Clear all, focus is on Genre's control and keeps the row, which slides away
          once focus leaves it. With reduced motion, a pop-up is there, and gone, at once
        - Its windows are the row's in the table under "Which form a window has"
        - The row fits from 1024px at 16px text and from 1536px at 24px, beside a scrollbar, with each of criterion 1's
          three sets of filters on. The longest values take R12's steps in order: the space before "Sort by", then its
          words, whose name stays. With WCAG's text spacing the row wraps and no word is cut
        - Each control's pop-up opened, each choice scrolled to and pressed, and From and To used
        - Criterion 6's presses with touch, in the row and in each pop-up
        - The axe scan, light and dark: closed, with Genre open, and with two genres and two certifications on
        - Joined: one outline round control and pop-up with no line between, under the control's left edge where there
          is room. Otherwise it is moved left only as far as leaves 1rem inside the window, as Language's is at 1024px,
          and is still joined. It scrolls inside itself where the room is short
        - The control's drawn colors while open, with its filter on and off, against R8, and its colors while closed
        - **For all three browsers,** so at the browser's own text size: each pop-up found by its name; opened and
          closed by keyboard, mouse and touch, with focus where R14 puts it; Tab through its choices and out; and
          criterion 3 in Year's pop-up. A click outside closes it and presses what it lands on. A tap outside only
          closes it, a tap on another control in the bar opens that one, and a scroll closes nothing
        - At 12px text with touch, Year's pop-up is 398px wide and Certification's 302px, for a 48px pitch. R13's widths
          come to 390px and 300px there, and R8 lets them grow

    - [x] **3.2.c Bring the other tests to the row**
        - `BrowseControlsSection.test.tsx`: its case of an unfinished edit goes, its open list is the sort menu, and its
          keyboard stops are the new controls
        - `browse.spec.ts` finds Genre and Year as buttons, and Sort by as a menu
        - `filter-drawer.spec.ts` goes, since a wide window no longer has the panel it opens. Three of its cases aren't
          the panel's and move: the two on "Loading results..." to `browse.spec.ts`, and Tab's way from the row to the
          page's windows to `filter-row.spec.ts`
        - `field-text.spec.ts` counts no fields in Explore where the pointer hovers either

    - [x] **3.2.d Build the row, with no old panel under it, as 2.2.d has it**
        - `CollapsibleSubNav`'s `CONTENT_MAX_WIDTH` and the row's sizes go to `rem`
        - A pop-up stays open while its control's words change, and its place follows
        - The row (`WideFilterRow`) measures its own contents, since R12's steps depend on how long the values are and not
          on the window's width

- [x] **3.3 A tablet's Filters opens the five rows — R1, R16, R17, R18**

    **Goal:** A tablet has the phone's rows beside its films, with the page still in reach.

    - [x] **3.3.a Write the tests**
        - Component: the same rows as the sheet; the count at the foot for each state, and nothing while loading; Clear
          all leaving it open with focus on itself; and no close button
        - One choice, and Clear all, each end in the filters, the address and one request, as in 2.2.b
        - `filter-popup.spec.ts`, new and local only, in the tablet's windows in the table under "Which form a window
          has": 26.25rem wide, ending above the bottom bar; every choice reached and nothing cut, with criterion 1's
          three sets of filters on; criterion 6's presses, its Clear all among them; and the axe scan
        - For all three browsers: found by its name, opened, used and closed as 3.2's are, with focus on its first row
          as it opens
        - `phone-fold.spec.ts` and `ShellProvider.test.tsx` lose the tablet's cases of links under open filters, since a
          pop-up adds nothing to the bar's height

    - [x] **3.3.b Build it from 2.1's rows and 3.1's pop-up**
        - No window uses the old row or the panel after this
        - A tablet's bar takes the top bar's surface too, as a phone's does, now that no field or bare word is on it
        - In a short window From's and To's lists open upwards, over both bars. The bar comes in front of the top bar while
          one is open, in the wide row too, where part of the list was hidden
        - The pop-up leaves .5rem above the bottom bar at its tallest

- [x] **3.4 An open pop-up keeps its bar, and a window that changes form closes it — R1, R15, R26**

    **Goal:** A pop-up never hangs from a bar that has slid away, and a turned tablet leaves nothing open or lost.

    - [x] **3.4.a Write the tests**
        - `BrowseControlsSection.test.tsx` and `filter-popup.spec.ts`: an open pop-up keeps its bar through a scroll,
          wide and on a tablet; one that opens as the bar slides away brings it back; and keyboard focus in the row
          still keeps it
        - Each form changed for each other, once with its filters open and once with the sort menu open: nothing stays
          open, the page isn't held, and focus that was inside is on Filters, or on Genre's control in a wide window.
          Focus elsewhere stays

    - [x] **3.4.b Hold the bar for a pop-up, and close what a new form leaves behind**
        - `isRowHeld` and its observer count an open pop-up's control as they count an open list's
        - `FilmPanel` does the same as its form changes, and is the pattern: close before the new form paints, then move
          focus. `SortDropdown` leaves it to `Select` whether it is open, so that has to come to the bar
        - Run `phone-fold.spec.ts`, whose window that becomes a phone's under a dialog is close to this
        - `FilterBar` keeps the old form until its controls have closed and focus is known, then draws the new one before
          the page paints. Whether the sort menu is open is the bar's to say now
        - Code review found the sheet closing as a phone at least 48rem wide on its side was turned. The shell heard its
          three media queries one at a time, and took the phone for a tablet in between. It now reads them together
          (`ShellProvider`), and the sheet stays open with its row and focus

### **Phase 4:** Only the new filters are left

_Exit criterion:_ `filter-row.spec.ts` and `filter-popup.spec.ts` pass at the widths criterion 1 names, and no code or
test names the old panel, its fields or its stored key.

- [x] **4.1 A screen reader hears the new count — R20**

    **Goal:** Someone who can't see the films change knows how many there are after each choice.

    - [x] **4.1.a Write the tests**
        - Once for each changed list, for a filter and for a sort, with the sheet open and closed: films, one film,
          none, and a failure
        - Also for a list read before, for two in a row that say the same, as two totals past ten thousand do, for two
          server errors in a row, and for a retry of a list that had nothing to show, one that fails again among them
        - Silent as a page opens, for a later page and its retry, for a refresh, one that fails on an empty list among
          them, for a list left before it loaded, and for an address corrected on arrival

    - [x] **4.1.b Announce from what 2.3 reports**
        - One hook in the layout, through `announce`. Its words are the tablet's count's (R16)
        - A case in `filter-sheet.spec.ts` and one in `filter-row.spec.ts` read the live region after a choice

- [x] **4.2 Notices and Back to top make room for open filters — R21**

    **Goal:** A notice never covers a choice while there is room beside it.

    - [x] **4.2.a Write the tests**
        - `phone-notices.spec.ts` and `filter-popup.spec.ts`: a server's error raised with the sheet, the tablet's
          pop-up and a wide one open sits clear of it where there is room, and goes back to its place as that closes
        - `BackToTopButton.test.tsx`: it stays while filters are open. In the browser, a pop-up that meets it lies over
          it

    - [x] **4.2.b Tell the notices where the filters are**
        - `usePlaceForNotices` and its two places move out of `FilmControlsPopup.tsx` into `components/core/`, so both
          use them
        - `BackToTopButton` loses `filtersOpen`
        - Run `notice-fit.spec.ts` and `notice-keyboard.spec.ts`, and `rating-selection.spec.ts`, which checks where a
          notice sits beside the film pop-up
        - The sheet holds the keyboard through `useNoticeFocus`, as the film pop-up's does, so Tab goes on from its last
          control to a notice over it
        - Back to top has a layer of its own, 8, between the bottom bar, now 7, and the filter bar's 9

- [x] **4.3 The panel, its state and its holds are gone — R24**

    **Goal:** Someone reading this code meets one set of filters, and nothing kept for the old one.

    - [x] **4.3.a Take out the old controls and their tests**
        - `AdvancedFiltersPanel`, `advancedFiltersIds`, `CertificationFilter`, `ClearBrowseParamsButton`,
          `ConnectedDropdowns`, `GenrePopover`, `GenreSelector`, `QuickBrowseBar`, `RatingSelector`, `YearSelector` and
          `useBrowseFilterContrast`, each with its tests, `FilterDrafts.test.tsx` and `FilterDraftPageClose.test.tsx`
        - One case in `FilterDrafts.test.tsx` isn't the filters': it moves to a test file of its own for
          `ExpandableSearchInput`. Nothing draws that search box, and it is kept for later on purpose, as is the
          `useInputDraft` it uses
        - `selectStyles.ts` keeps what `SortDropdown` and `LibrarySortSelect` use. `browse-filter-contrast.ts` stays
          until 5.3, since the contrast check reads it

    - [x] **4.3.b Take out the panel's state and what waited for typed values**
        - `useMovieCollectionState`: the panel's state, its override and `enableAdvancedFilters`; and what its tests say
          of them. `advancedPanelOverride.ts` goes
        - `useMovieCollectionUrl`: `discardFilterDrafts`, its `popstate` listener and their test. What lets two changes
          made before the router draws both hold (`pendingUpdate`) stays, with its tests
        - `browseParamUtils.ts` loses `hasAdvancedFilterValues`; `yearFilterAnalysis.ts`, `CORE_GENRE_IDS`,
          `coreGenreOptions` and `yearOptions` go

    - [x] **4.3.c Take out the shell's part**
        - `ShellProvider`, `useShell` and `holds.ts`: `setFiltersOpen`, `areLinksCovered` and `filterDrawer`.
          `areLinksOutOfReach` is then `isOutOfReach`, so it goes too, and `BottomBar.tsx` reads that one. `isFolded`
          can't stand in: it changes before focus has moved off the links
        - `CollapsibleSubNav` loses its drawer, and `useFoldOnScroll` its `onScrollDown`, which only the panel used
        - The page's room for the bar follows the bar alone: no open filter moves the first film

    - [x] **4.3.d Correct the privacy policy**
        - The line on the panel's fingerprint goes from `PrivacyPolicy.tsx`, and the date becomes December 28, the day of
          the change. 5.6 sets it to the day this merges. Home's own disclosure never named it
        - Run `legal-pages.spec.ts`

    - [x] **4.3.e Search for what is left**
        - No code or test names the advanced filters, the typed fields, the drawer or the stored key. Comments and
          tokens too: `layout-subnav`'s notes in `theme/layout/` name `QuickBrowseBar`
        - Run every spec these tasks name, once
        - The old menu look of `SortDropdown` went too, with what else only the panel read in `browseParamUtils.ts`
        - What a search still finds is the API's own description of its query options, and a case about the entry form's
          fields. Every spec these tasks name passes, with those of the bars, press areas, page titles and suggestions

- [x] **4.4 The decision and the new bar are written down — R28**

    **Goal:** Someone changing the filters later can see why there are three forms and what the old records still hold.

    - [x] **4.4.a Write ADR-079, reading `Proposed`**
        - D1 to D7, D9, D10 and D13, with what each was chosen over. ADR-065 and ADR-068 name it on their Status lines,
          for the parts the PRD's § 8 lists

    - [x] **4.4.b Bring the documents up to date**
        - `strategy-testing-methodology.md`: the three filter specs, and the emulated iPhone
        - `strategy-layout-tokens.md`: the bar's room. `strategy-component-styling.md`: the choices' look, the joined
          pop-up and the range menu. `strategy-color-tokens.md`: `field-03` now fills From and To
        - `TECHNICAL-OVERVIEW.md` describes the filters in three forms, and `QUICK-REFERENCE.md`'s notes on the phone
          specs follow 2.2
        - The layout strategy has the layers as they are now, with Back to top's own

- [x] **4.5 Check every form at every width — R1, R12, R16, R26** (`filter-row.spec.ts`, `filter-popup.spec.ts`)

    **Goal:** The segment's exit criterion is shown in a browser, on the code as it stands.

    - Run the two with `filter-sheet.spec.ts` and `browse.spec.ts`, and record the result for every window and text size
      in the table under "Which form a window has"
    - Every window in that table passes at its text size, with nothing on, with all genres and certifications, and with
      the longest values. The responsive finish is merged in as far as `84f90c93`
    - In each of those windows every choice is opened, scrolled to and measured. Each is also pressed: in the sheet at
      320px and in the tablet's pop-up once at each of the four text sizes, and in the wide row at 768px and 1180px with
      12px text, at 1180px with 16px and at 1536px with 24px

### **Phase 5:** It holds together on `main`

_Mode:_ `slice` — closes on the filters working with the responsive finish and loading and the footer both in.

_Exit criterion:_ criteria 4 and 8 hold on this branch with `main` merged in, its keys, focus and presses pass in three
browsers, and R27's list is recorded.

- [x] **5.1 Bring `main` in, with the work these filters share files with — R21**

    **Goal:** Nothing the other two pieces of work brought is lost in the merge.

    - [x] **5.1.a Merge loading and the footer's branch, with `main` in it**
        - `technical/loading-and-footer` holds `main` with the responsive finish, and is brought in before it reaches
          `main` itself. It is merged again as its code review's fixes land, and never rebased or committed to from here
        - Six files conflicted. The grid keeps its report, and reads as empty only once a read has succeeded. Back to top
          is theirs, without the advanced filters it hid for, and stays under an open pop-up. `noticePlacement.ts` holds
          the one `usePlaceForNotices`, theirs, with the two places the filters and the film pop-up share.
          `yearFilterAnalysis.ts` stays deleted. Both strategies keep both texts, and the styling one names the filters
          among what a notice keeps clear of
        - Merged again with those fixes in. Seven files conflicted, in imports, comments and documents alone. Notices now
          stand above the footer on every page, and beside open filters they still go by the filters' own place
        - Merged from `main` once that work was in it, with the fixes of its later reviews. Eight files conflicted, most
          over the old panel, which could lie on the bottom bar. No filters can now: the sheet covers the page and the
          tablet's pop-up ends above the bar, so the bar's cut and its tests are left out. Two of its browser cases that
          drove the panel follow the new controls, in `footer.spec.ts` and `page-opening.spec.ts`
        - Merged from `main` once more with the demo accounts in it, as the last of what the pull request is built on. One
          file conflicted, `PrivacyPolicy.test.tsx`, where each side had added tests in one place, and both are kept. On
          the merged code every frontend check and unit test passes, as do the three filter specs in Chromium, WebKit and
          Firefox, and in Chromium the specs nearest to what both sides changed. A search finds nothing new of the panel

    - [x] **5.1.b Read what the merge changed under these tasks**
        - `isLoading` means "neither films nor an error yet", so a first read waiting for a connection counts, and the
          grid no longer counts its own measuring as loading. 2.3's report rests on both and holds
        - A page fades only as its path changes, so a filter never fades it
        - Ran the whole unit suite, and in Chromium `page-opening.spec.ts` and `footer.spec.ts` with the filter specs, the
          phone specs and the others that open Explore

- [x] **5.2 A visitor's place and an offline list hold with both changes in — R11, R20, R21, R23**

    **Goal:** Closing the sheet never costs a visitor their place, and being offline never reads as "no films".

    - [x] **5.2.a Write the tests**
        - `useScrollPersistence.test.tsx`: a pinned page saves how far down it was pinned, never 0, both as the browser
          reports the pin as a scroll and as a visitor's press ends a return
        - `filter-sheet.spec.ts` reads criterion 8's saved place once the pin has been saved, after one more page has
          arrived, as the sheet closes and after a film is opened. Going back to the results then finds the same films
        - Offline, in `MovieCollectionAnnouncements.test.tsx` and `FilterSheetCount.test.tsx`: a new choice shows loading
          cards, "Show films" and an empty count, and says nothing; once back online, the films, their count and one
          announcement. A list already read keeps its films and its count while it waits to be read again
        - The saved place failed first, on the emulated iPhone alone. The offline cases passed at once, since the merge
          brought their rule; the two for a new choice fail with the old rule put back

    - [x] **5.2.b Save the place from the page's own reading**
        - Both places in the hook that saved `window.scrollY` read `pageScrollY` from `pageHold.ts`: `handleScroll`, and
          `visitorTookOver`, for a visitor who moves the page before a return has ended. Nothing else in the hook
          changed
        - `back-to-results.spec.ts` and `library.spec.ts` pass with it

- [x] **5.3 The contrast check covers the filters in every palette — R24, R25**

    **Goal:** A new palette or a changed color can't make a filter hard to read without a check failing.

    - [x] **5.3.a Wait for the button text fix, then add R25's pairs**
        - That fix takes the check's palettes from the theme registry, so these pairs came after it and name none
        - Each pair over `layer-01` or `layer-02`, whichever it is drawn on. The edges of From, To and the sort menu are
          checked at rest. The number on Filters and the marked row of a list over the sheet are checked too
        - `browse-filter-contrast.ts`, its flag in the registry and the pairs that read it are gone, as are the old
          panel's active-filter text and the comments that said `field-03` holds only checkboxes
        - `contrast-checks.test.ts` lists each pair, and shows in every palette and mode that one below its limit fails

    - [x] **5.3.b Run the check**
        - A pair that fails in some palette goes to the Owner with the color that would pass
        - One did: a row's "Any" under the pointer, 4.06 to 1 in GitHub Primer's dark mode, where even a 2% tint falls
          short. It takes the text color there, 8.9 to 1 at the least (`FilterRows`), as R9 now says, with a case in
          `filter-popup.spec.ts`. Every pair passes in all five palettes, light and dark

- [x] **5.4 Check in three browsers and on an iPhone — R26, R27**

    **Goal:** What was built in Chromium is known to work where visitors are, Safari on a phone above all.

    - [x] **5.4.a WebKit and Firefox**
        - The cases of `filter-sheet`, `filter-popup` and `filter-row` on keys, focus and presses outside, through
          `stack-check`'s `--browser`. 2.2, 3.2, 3.3 and 3.4 wrote them at the browser's own text size, since those at a
          set size skip themselves outside Chromium
        - The 58 cases pass in both. One failed in Firefox first ("a keyboard change after a mouse choice keeps the filter
          row in view"), as it did before this work: Firefox never matches `:focus-visible` on a control the mouse
          focused, whatever keys follow, so the row let go. A key pressed in the row now counts as the keyboard's focus
          until the next mouse press there (`BrowseControlsSection`), with a component test
        - Run again on the code with loading and the footer in, and once more after the last merge of `main`. Every case
          passes in both each time

    - [x] **5.4.b R27's list, as a table to fill in**
        - Done once, with the fixes from loading and the footer's code review in, on Safari 27.2
        - A phone opened this branch's stack as in 2.6. The Owner made the checks

          | Check, on an iPhone | What should happen | Result |
          | --- | --- | --- |
          | The sheet open, as Safari's own bar comes and goes | Its button stays in view and can be pressed | As it should |
          | Well down a list, the sheet open | The films behind it are the ones that were there | As it should |
          | A filter changed there, then the sheet closed | The new list is at its top, with its films drawn | As it should |
          | The phone turned with the sheet open | The sheet fits, or closes with Filters in view | As it should |
          | VoiceOver: a filter that is on | Its name and its value are read | As it should |
          | VoiceOver: a choice made in the sheet | The new number of films is read once | As it should |

    - [x] **5.4.c Settle what a result changes**
        - A failure a requirement covers is fixed in a revision task and tried again. Any other goes to the Owner as a
          question for the design
        - Every check passed. What was left from 2.6 was Safari's fill behind its bottom bar, which still went after the
          sheet had gone. Safari takes no color from a fixed layer over 1.05 times the window's height, so every bottom
          sheet, its holder and its dimming now run on 200px under the window's foot (`theme/recipes/drawer.ts`). On the
          iPhone the color then left with the sheet, though Safari's bar still doesn't move as one with it. A case in
          `filter-sheet.spec.ts` checks the layers in three browsers

- [x] **5.5 Check the count and an iPhone's page with everything in — R11, R16, R20, R23** (`filter-sheet.spec.ts`)

    **Goal:** The phase's exit criterion is shown on the code that will merge.

    - Both criteria hold with `main` and loading and the footer in. `filter-sheet.spec.ts` and `filter-popup.spec.ts`
      ran whole in Chromium, with the component tests of 2.3, 3.3, 4.1 and 5.2
    - The iPhone's case opened the sheet 4,960px down a list, short of the criterion's 5,000px, and now opens it there

      | Criterion 4 | Shown by |
      | --- | --- |
      | The sheet's button: films, one film, past ten thousand, loading, failed, none | `FilterSheetCount.test.tsx` |
      | The tablet's count: the same | `FilterSheetCount.test.tsx`, `filter-popup.spec.ts` |
      | A later page that fails, and a retry | `VirtualizedMovieGrid.test.tsx`, `shownFilms.test.ts` |
      | Offline: a new choice, and a list already read | `MovieCollectionAnnouncements.test.tsx`, `FilterSheetCount.test.tsx` |
      | No empty message before a read has succeeded | `VirtualizedMovieGrid.test.tsx`, `MovieCollectionAnnouncements.test.tsx` |
      | Spoken once for each changed list, and silent otherwise | `MovieCollectionAnnouncements.test.tsx` |

      | Criterion 8, on an emulated iPhone | Shown by, in `filter-sheet.spec.ts` |
      | --- | --- |
      | The open sheet pins the page 5,000px down | Both cases of "well down a list on an iPhone" |
      | The same films behind it and once it closes, one more page having arrived | "the films stay behind the sheet…" |
      | The saved place is never 0, and leads back to those films | "the films stay behind the sheet…" |
      | After a change, the first films at the top, behind it and once it closes | "a change shows the new list…" |

- [x] **5.6 Give the privacy policy the merge's date — R28**

    **Goal:** The policy takes effect on the day visitors get it.

    - On the day of the merge, as the last change before it: `effectiveDate` in `PrivacyPolicy.tsx`. If the merge slips
      to another day, it is set again
    - Run `PrivacyPolicy.test.tsx` and `legal-pages.spec.ts`
    - The policy reads January 1, 2027, which came with the last merge of `main`. Both files pass on the merged code

### **Phase 6:** Verification

- [x] **6.1 Verify the work** (load `archive-completed.md` § 1; criterion 13 is proven after the merge)
    - `filter-row.spec.ts` measured the row's choices in every window, but found what a press lands on in only four of
      them, and opened the lists in those alone. It now does both in every window, for criterion 1
    - What shows each criterion is under it, in Success Criteria. Two were left open, and met since: 10 for the privacy
      policy's date (5.6), and 13 for staging (6.2)

    - [x] **6.1.a Fix what the independent review found**
        - **An iPhone's place:** Clear all or "Any" with nothing on moved the pinned page to its top. `FilterBar` now moves
          it only when a press changes the filters or the sort
        - **An open control's press:** at 12px text with touch, its press area stopped at its foot, so a press 23px under
          its center landed on the first choice. The area now passes the foot, with room for it in both pop-ups
          (`FilterPopover`)
        - **A year typed again:** what was typed outlived a closed list by a second, so "20", Escape and "2005" marked
          2020. `RangeMenu` forgets it as the list closes
        - **Tests that could pass wrongly or left a case out:** choices followed to the request with other filters on, in
          threes and by keyboard; how often the announcer speaks, and a failed first list that a retry brings; an open
          Genre scanned with both pairs on; films drawn behind the pinned sheet, with every place saved on the way; the
          row's room at 24px text; and a tablet's pop-up without Year
        - **Five of those tests made stricter** after an independent check of the fixes: words said twice within the wait
          are seen however close together; a quick pick replaces a range that began elsewhere; the scan finds its two
          choices in Genre itself; the page is still pinned as the next films are drawn; and the row stays on one line,
          with the sort menu's words, until its gap is used up. Each fails on a fault planted for it

- [x] **6.2 Prove criterion 13 on staging** (after the merge; load `archive-completed.md` § 9)
    - Criterion 13 has what was seen
    - The first run of the browser tests on staging failed one of them, which counts the lists asked for while a year is
      typed. Staging's lists load their second page by themselves, where the local stack's are too short to. It now counts
      only each list's first page

## Implementation Notes

**What this was built on.** The tasks were written against `technical/responsive-finish` at `e6cea31d`, and the build
started on that branch before it merged, then took in loading and the footer's before that merged too. `main` holds both
now and is merged in here. File names are given short where only one file has the name.

**Shared with loading and the footer** (`tasks-loading-and-footer.md`, 2.3 and 2.4). That work goes first in
`useScrollPersistence`, `useInfiniteMovies` and the grid's empty message, so what these filters need there is in 5.2. The
report in 2.3 is one call of its own, which leaves the merge two separate changes.

**Interfaces the tasks share.** Names can change as the code is written; what each side can rely on can't.

- **A filter's value** (1.2; used by 2.1, 2.2, 3.2 and 3.3): for each of the five filters, given `BrowseParams`, nothing
  while it is off, and while it is on the words a control shows and the whole list. A form decides which it draws. A
  quick pick is the range it sets and whether the range is its own. A change is always whole, so both
  ends of a range change in one step. It is a `Partial<BrowseParams>`, or, where it depends on what is on, a function of
  the latest filters asked for (`BrowseParamsChange`)
- **The range menu** (1.3; used by 1.4) is given its end's value, the other end's, and what to call with a choice. The
  library skips a closed list's key whose event is already cancelled, so those keys are taken on the way down. What is
  typed before the list opens has to count with what follows: "2" opens the list, and "005" after it still finds 2005
- **The choices** (1.4; used by 2.1, 3.2 and 3.3) are given the filter, `BrowseParams`, what to call with a change, and
  a layout: R10's by room or R13's grid. They hold no state of their own
- **What the page shows** (2.3; used by 3.3, 4.1 and 5.2): the grid reports one of films, loading, failed or empty, the
  total beside films, which list it speaks of, and how many of a visitor's retries with nothing to show have ended. A
  list read as empty reads as failed all through such a retry, so without that number it can't be told from a refresh
  (`fetchState` in TanStack Query keeps the state while there is data). The report goes to the layout by a function in
  the outlet's context, and the layout gives it to the bar. It follows what is drawn: films beside a failed later page
  or a refresh are still films. A page that never reports leaves the button at "Show films"
- **A pinned page** (2.4; used by 5.2) is `pageHold.ts`'s. How far down the page is comes from the body's `top` while it
  is fixed and `data-scroll-lock` is on it, and from `window.scrollY` otherwise. Moving it sets that `top`, tells those
  who listen, and moves the window again once the page is let go, since the library then scrolls back to where it was.
  `useWindowVirtualizer` takes an `observeElementOffset`, which is how the grid hears of it. `useFoldOnScroll` reads the
  page as it is let go too, and has to end with the bars open after a move to the top

**Which form a window has** moves with the visitor's text size, so a width alone doesn't say. These are the windows of
criteria 1 and 6 by the form each one has, and the spec that owns them. A window is at least 45rem tall unless its
height is given.

| Text | `filter-sheet.spec.ts` | `filter-popup.spec.ts` | `filter-row.spec.ts` |
| --- | --- | --- | --- |
| 12px | 320, 390, 568×320 | 600 | 768, 1024, 1180, 1280, 1920, 1100×320 |
| 16px | 320, 390, 568×320 | 768 | 1024, 1180, 1280, 1920, 1100×320 |
| 20px | 320, 390, 768, 568×320, 1100×320 | 1024 | 1280, 1920 |
| 24px | 320, 390, 768, 1024, 568×320, 1100×320 | 1180, 1280 | 1536, 1920 |

600px at 12px text is in no criterion, and is there so that a tablet is checked at the smallest text too. 1536px at 24px
is where the row begins. Criterion 6's four widths are checked with touch at 12, 16 and 24px.

**Checks at a text size** use `atTextSizes` (`e2e/text-size.ts`), which starts Chromium with that size as the visitor's
own setting. They run only on the local stack. `setTextSize` moves no breakpoint, so it can't stand in.

**A tap and a click are different tests.** A context with `hasTouch` and `tap()` sends the pointer events the tap rule
reads; `click()` never does.

**Tests these tasks don't name** can still find Genre or Year as a menu, or open "Advanced filters". Each follows the
new control, and what it checks is never loosened or dropped, but where the PRD's R26 says it goes.

**One Playwright run at a time in a checkout.** Two at once write to the same results folder, and both fail.

## Success Criteria

### Implemented

- [x] 1. **Every form fits and works.** At 12, 16, 20 and 24px text, at 320, 390, 768, 1024, 1280 and 1920px wide, and
  in windows of 568×320 and 1100×320, each filter in the form that window has can be opened, each of its choices
  scrolled to and pressed, and its lists used, with nothing on, with all 19 genres and six certifications on, and with
  the row's longest values at once: "Science Fiction +4", "Through 2000", "Up to 8.9", "Portuguese" and "Highest Rated".
  Those are also checked where the row begins, at 1024px with 16px text and at 1536px with 24px: they fit beside a
  scrollbar, giving up room in R12's order, and with WCAG's text spacing the row wraps. No control, choice or word is
  cut or passes the window, the sheet or its pop-up. (R1 to R5, R9, R10, R12, R13, R16, R17)
    - _Met:_ `filter-sheet.spec.ts`, `filter-popup.spec.ts` and `filter-row.spec.ts`, in every window of the table
      under "Which form a window has", each with nothing on, everything on and the longest values. In each, every
      choice and every row of a list is scrolled to, measured, and found to be what a press there would land on. Each
      choice is also pressed for real in the windows 4.5 names. `filter-row.spec.ts` has the two windows where the row
      begins, at 16 and 24px text: beside a scrollbar, the order in which the row gives up its room, and WCAG's text
      spacing.
- [x] 2. **What is on shows.** Component tests show each of R7's values and names, in the row and in the sheet, for a
  filter chosen on the page and for the same one from an address. The sheet's rows list every choice that is on. In
  theaters and Coming soon have no Year in any form. (R2, R3, R6, R7, R9)
    - _Met:_ `filterValues.test.ts` for each value and name; `FilterSheet.test.tsx` for the sheet, with every choice
      that is on; and `ExploreAddress.test.tsx` for the row and the tablet's rows, from a choice and from an address,
      and for one exact rating chosen in the sheet. In theaters and Coming soon have no Year in the sheet, the row or
      the tablet's pop-up.
- [x] 3. **Ranges.** To never offers less than From, nor From more than To. "Any" clears its own end alone. With a
  closed list focused, typing 2005 opens it with 2005 marked and sends no request; Enter then applies 2005, in one.
  Home, End, Left and Right change nothing. Choosing from a list, and Escape in one, leave the sheet or the pop-up open.
  (R4, R5)
    - _Met:_ `RangeMenu.test.tsx`, with a year typed again just after its list was closed, and
      `FilterChoices.test.tsx`; `ExploreAddress.test.tsx` for the requests; and the Year cases of the three filter
      specs, in Chromium, WebKit and Firefox.
- [x] 4. **The count.** The sheet's button and the tablet's count read as R11 and R16 say with films, while loading,
  offline, after a failed first page, after a failed later page, after a retry, with nothing found, and as a list
  already read is read again offline, and the page's empty message never shows before a read has succeeded. The
  announcer speaks once for each changed list, with the sheet open and closed, for a list read before, for two lists in
  a row past ten thousand, and for two server errors in a row. It is silent as the page opens, for a later page and its
  retry, and for a slow list left for another. (R11, R16, R20, R21)
    - _Met:_ 5.5's first table. `MovieCollectionAnnouncements.test.tsx` compares all that is said with what should be,
      so words said twice fail it, and has a first list that fails and is then retried.
- [x] 5. **Focus and closing.** By keyboard, mouse and touch, the sheet and each pop-up open, close and hand focus on as
  R9, R11 and R14 say, in Chromium, WebKit and Firefox. Tab reaches every choice in turn, and each says whether it is
  checked or pressed. Clear all keeps the sort, but for Alphabetical, which goes back to Most Popular, and leaves things
  open or closed as R18 says. An open pop-up keeps its bar in view through a scroll. A window changed from each form to
  another leaves nothing open and focus where R1 puts it. (R1, R9, R11, R14, R15, R18, R19, R26)
    - _Met:_ The keyboard, mouse and touch cases of the three filter specs in Chromium, WebKit and Firefox, and
      `filter-popup.spec.ts` from each form to each other. `FilterSheet.test.tsx`, `FilterPopover.test.tsx` and
      `BrowseControlsSection.test.tsx` hold the rest.
- [x] 6. **A finger's press.** With touch at 320, 390, 768 and 1180px, at 12, 16 and 24px text, a press 23px up, down,
  left and right of the center reaches each control in the bar, each row and choice, From, To and the rows of their
  lists, the sheet's Close and button, and Clear all in the sheet and in the tablet's pop-up. The centers of neighboring
  choices and rows measure at least 48px apart, across and down. (R8, R9, R16)
    - _Met:_ The three filter specs, with touch in the form each width has at 12, 16 and 24px text: the sheet at 320
      and 390px, and at 768px with 24px text; the pop-up at 768px with 16px and at 1180px with 24px; and the row at
      768px with 12px and at 1180px with 12 and 16px. A pop-up's own control is pressed with the pop-up open too.
- [x] 7. **Links.** Each address fault § 1 names, a backwards range, an unknown value of each kind, `28junk`, a repeated
  genre, a repeated key, ratings of 7.12345678, 7.0, .5 and .35, and years outside the bounds are read as R22 says: the
  controls, the title and the only request sent agree, the address is corrected in place, a review opened as a sign-in
  ends stays open through it, and Back leaves the page. Search sends what it sends today. (R22)
    - _Met:_ `browseUrlSync.test.ts` and `catalogTitle.test.ts` for the reading, `ExploreAddress.test.tsx` for the
      controls, the title and the one request, with Search's. `browse.spec.ts` has the address corrected and Back, and
      `sign-in-log-redirect.spec.ts` the review that stays open.
- [x] 8. **On an emulated iPhone,** 5,000px or more down a list, the open sheet is first shown to pin the page: the body
  is fixed, as far up as the page was scrolled, and the window's scroll position reads 0. Then films show behind the
  open sheet; with nothing changed, closing it leaves the same films in view, one more page having arrived; the place
  saved for the visitor is never 0 on the way; and after a changed filter the page is at its top, with its first films
  drawn, both behind the sheet and once it has closed. (R23)
    - _Met:_ 5.5's second table. "The films stay behind the sheet…" also presses "Any" and Clear all with nothing on,
      finds the page still pinned once the next films are drawn, and reads every place saved on the way.
- [x] 9. **Accessibility and contrast.** The scan passes with each form open and closed, light and dark, with two genres
  and two certifications on and with no new exception. The sheet, every pop-up and every set of choices have their
  names, and a control that leaves choices out has the whole list as its description. An open control is drawn as R8
  says, with its filter on and off. The contrast check passes R25's pairs in all ten palettes and modes. (R8, R19, R25)
    - _Met:_ The scans in the three filter specs, light and dark, with no exception added, and with Genre open while
      two genres and two certifications are on; the names and descriptions in `filterValues.test.ts` and
      `ExploreAddress.test.tsx`; an open control's colors in `filter-row.spec.ts`; and the contrast check, which passes
      every pair in all five palettes, light and dark.
- [x] 10. **The panel is gone.** No code, test or policy text, and no document R28 names, mentions the advanced filters,
  their fields, their stored key or the holds R24 lists, and ADR-079 is accepted, with the status lines of ADR-065 and
  ADR-068 naming it. The privacy policy has the merge's date, and the strategies and the overview R28 names describe the
  new bar and its checks. (R24, R28)
    - _Met:_ the policy reads January 1, 2027, the day of the merge (5.6). The overview names the new checks and what
      `field-03` fills, which code review found missing. ADR-079 is accepted, and ADR-065 and ADR-068 name it on their
      Status lines. No code, test, policy text or document R28 names mentions the panel. A search still finds the API's
      description of its query options as "advanced filtering", and examples in the strategy on task lists, which R28
      doesn't name.
- [x] 11. **By hand.** R27's list is done on an iPhone and each result recorded, and each failure a requirement covers
  is fixed and tried again. (R27)
    - _Met:_ 5.4.b's table. Every check was as it should be.
- [x] 12. **Every behavior has a test of its result.** For each thing R2 to R6, R9, R18 and R19 say a choice, a quick
  pick, "Any", a list's key or Clear all does, a test does it and finds the filters, the address and the request as the
  requirement says, at once and with the sheet or pop-up still open where it should be. (R2 to R6, R9, R18, R19)
    - _Met:_ `ExploreAddress.test.tsx` makes each change in the sheet, by pointer and some by keyboard, and reads the
      filters, the address and the request. In the row and the tablet's pop-up it makes one choice and presses Clear
      all, since all three forms share the same choices. `FilterChoices.test.tsx`, `RangeMenu.test.tsx` and
      `FilterSheet.test.tsx` hold each choice, list key and quick pick.

### Proven live

- [x] 13. **On staging after the merge,** on a phone and at 1280px: two genres and a decade are chosen, the count and
  the title follow, and the same address opened afresh shows the same filters.
    - _Met:_ on staging at `6bf09f1d`, by touch in a window the size of a phone's and by mouse at 1280px. Comedy, Drama
      and the 1990s gave "Popular comedy and drama films, 1990s" and 1,796 results, with the sheet's button and the page's
      count following each choice, and the address opened afresh in a new browser showed the same filters, title and
      count. On an iPhone, two genres and a decade did the same, and the sheet stayed open as the phone was turned.
