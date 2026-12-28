# Draft: Explore's Filters

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-24

**Purpose:** Give Explore's filters one set of parts that fits every window: a sheet on phones, a pop-up on tablets and
a single row on wide windows, with each filter shown once and its value in view.

---

## Problem / Motivation

Explore's filters sit in a fixed bar under the top bar (`CollapsibleSubNav`). Its row (`QuickBrowseBar`) holds Genre,
Year and an icon button (`ConnectedDropdowns`), a clear button and the sort menu. The icon button opens a panel under
the row (`AdvancedFiltersPanel`) with a second genre control, certification, language, and typed fields for a range of
years and of ratings. The row was laid out for a desktop and has no phone layout.

**On a phone.** At 390px the row starts 51px left of the window and ends 131px past its right edge, so Genre and the
sort menu are both cut. Open, the filters take 499px of an 844px window. In a 568×320 window they end 74px below its
foot, where the last fields and Collapse can't be reached, since the drawer clips what passes it, and the results start
below the window. A typed year applies by itself half a second after its last digit (`YearSelector`), under a keyboard
and a panel that hide the results, so nothing shows that it took. The page also moves twice as one is typed: Safari
scrolls it to show the field, and the changed list sends it to its top (`useScrollPersistence`).

**At every width.**

- Genre and Year each have two controls. Two genres chosen in the panel disable the one in the row, which then reads
  "Multiple".
- The controls' widths are in pixels. "Science Fiction" is cut to "Science…" at the usual text size, and at 24px text
  the year and rating fields cut their own numbers.
- The year fields' accessible names are their placeholders, "1900" and the current year (`YearSelector`), and the genre
  button's is "1 selected" (`GenrePopover`).
- The genre picker opens as a dialog with no name, which axe reports as serious. The browser specs can't see it: the
  one that scans the open filters (`phone-width.spec.ts`) leaves the picker shut, and `scanPage` runs only axe's WCAG
  rules, which leave out `aria-dialog-name`.
- A range can run backwards. Years from 2010 to 1990 are taken with no sign (`YearSelector`), and ratings from 8 to 5
  only turn a border red (`RatingSelector`).
- Nothing announces the new number of results.
- The panel closes by animating `max-height` from 800px (`CollapsibleSubNav`), so a panel 195px tall fades away before
  it has given its room back. Its Clear and Collapse take a line of their own, far from the fields.

**From an address.** Four flaws show when filters arrive by a link:

- `minYear=2005&maxYear=2005` filters by 2005, but the row's Year reads "Year", since its list has no 2005, and the
  filter button isn't lit, since `analyzeYearFilter` doesn't count a single year as advanced.
- `minYear=2025` alone and `maxYear=2025` alone both read "2025", while the page's title says "since 2025" and "through
  2025" (`catalogTitle`).
- An unknown `sortBy` leaves the sort menu reading "Sort by". With no other advanced filter on, it also opens the panel
  on every visit and every change of filter, however often it is closed: `hasAdvancedFilterValues` counts it, and
  `getAdvancedFilterHash`, which remembers a closed panel, leaves it out.
- `minYear=no&maxYear=1999` counts as a filter (`countActiveParams`) and sends no dates (`readYearBounds`).

## Alternatives

**Where the filters open on a phone.**

- **A sheet from the window's foot (chosen),** as the film page's controls open (`FilmControlsPopup`, ADR-060). The
  page behind stays still, the sheet scrolls inside itself, and in a short window it fills the screen.
- **A full screen:** the same thing in a short window. On a tall one it hides the results and gains nothing.
- **The panel, laid out again:** the least change, but the two bars above it leave no room for a field and a keyboard
  on a phone held sideways.

**What the sheet shows.**

- **One row per filter, opening in place (chosen).** Five rows, each with its filter's value, 394px tall at 390px wide.
  One is open at a time, so each has room for all its choices, the 19 genres included. It costs a tap per filter.
- **Every filter showing:** no extra tap, but 791px tall, and genres past the first eight need a second step.
- **Genres in a row that scrolls sideways:** 96px shorter than that, but three or four of 19 show, and a chosen one can
  be out of sight.

**Years and ratings.**

- **Picked (chosen):** quick picks for the common choices, and two lists for a range of the visitor's own. No keyboard
  opens, so Safari has no field to scroll to, no half-typed value waits to apply, and a list can leave out what would
  run backwards. The rating lists go by halves, so a range such as 6.7 to 8.3, which the fields take, can't be picked.
  Tenths would make a list of 101.
- **Typed, as now:** shorter for someone who knows the year. It keeps the keyboard, the wait before a value applies,
  and the code that drops an unfinished one.

**When a change applies.**

- **At once (chosen),** as now. The button at the sheet's foot only closes it, and its count is always the list's own.
- **On the button:** a visitor could back out of several changes together, but every filter would need a pending value,
  and leaving any other way would lose it.

**On wide windows.**

- **Every filter in the row, each with a pop-up (chosen).** All five fit one line. What is on shows without opening
  anything, and results never move down.
- **A panel one line deep** for the filters the row leaves out: certification stays one click, but the panel keeps its
  own state: when it opens by itself, when a scroll closes it, and what it remembers.

**How a pop-up belongs to its control.**

- **Joined (chosen):** the open control and its pop-up share one outline and one surface.
- **A pointer** from the pop-up to a lit control: clear, but still two things, where the control looks like a menu as
  wide as itself.

**On tablets,** where the row doesn't fit.

- **The phone's bar, with the sheet's rows in a pop-up joined to Filters (chosen).** ADR-060 made the same choice for
  the film page: a sheet at a tablet's foot opens far from its button.
- **The sheet,** as on a phone: one form fewer to build, far from the button.
- **The row, wrapped to two lines:** the filters stay in view, and the bar takes twice the height of every page.

**The phone's bar as the results scroll.**

- **It folds away with the other bars (chosen),** as ADR-068 has it. The title names up to two genres, the language and
  the years in use, and one press or a scroll up brings the bar back.
- **It stays at the top:** the filters are always one tap away, but it takes 57px of every phone screen, which ADR-068
  turned down for this bar.

## Decisions

**D1. Three forms, chosen by the window as the shell chooses.** From the `lg` breakpoint, the row. Below it, a bar with
a Filters button and the sort menu. Filters opens a sheet where `useShell` says the window is a phone's (`isPhone`) and
a pop-up elsewhere. Those breakpoints are in rem, so a wide window with large text gets the narrower form before its
row runs out of room. For that to hold, the row's spacing, its icons and its width limit (`CONTENT_MAX_WIDTH`, 1200px
today) are in rem too. Where long values still leave it short, the space before Sort narrows, then the words "Sort by"
go, and stay in the menu's accessible name. A window that changes from one form to another closes what is open, and
focus inside it goes to Filters, or to Genre's control where the row takes over. On a touch screen every control in the
three forms has 48px to press, by the responsive finish's `pressArea` where it is drawn smaller. _ADR: a new one,
ADR-079._

**D2. Five filters, each once, in one order:** Genre, Year, Rating, Certification, Language. A filter's choices are the
same in all three forms, and so are its words. "Advanced" filters, the word and the idea, go. _ADR: ADR-079._

**D3. What each filter offers.**

| Filter | Choices |
| --- | --- |
| Genre | "Any" and all 19, any number at once |
| Year | Eight quick picks: this year, last year, and the 2020s back to the 1970s. Two lists, From and To, of every year from 1900 |
| Rating | Five quick picks, 5+ to 9+. Two lists, From and To, from 0 to 10 by halves |
| Certification | The six, any number at once, with today's note while NC-17 is on |
| Language | "Any" and the 23 |

Genre's and Language's "Any" clears the filter. A quick pick replaces its filter's whole range: a year's sets both
ends, and a rating's sets the lowest with no upper limit. It is on while the range is exactly its own, and pressing it
then clears the range.

The two lists are the site's own `Select`, as Sort is. "Any" heads each and clears that end alone. After it come the
years from this one back to 1900, or the ratings from 10 to 0 by halves. To offers nothing under From, and From nothing
over To. A value in use that a list lacks joins it: a rating in tenths from an old link, or 2029, where the 2020s'
quick pick ends, as now.

An open list has the whole window to open into, on the side with more room: it is drawn outside the sheet's or the
pop-up's scrolling rows, which would clip it, and still belongs to them, so using it closes neither. It is never taller
than that room and scrolls inside itself, by the `--available-height` that `FilmControlsPopup` uses, since `Select`
alone doesn't: in a window 320px high, today's Language list runs 74px past the top. No key changes a closed list's
value. Typing opens it at the match, and Home, End, Left and Right do nothing. `Select` alone would apply a value for
each of those four, and each match on the way as a year is typed, 2026, 2025 and 2009 before 2005. Nothing applies
until the visitor chooses.

Year is left out of In theaters and Coming soon, which set their own dates and already drop a chosen year (ADR-044);
today it shows there disabled. What a filter does and the API stay as they are, and so does its address but for D14.
_ADR: ADR-079._

**D4. A change applies as it is made,** at every width. _ADR: ADR-079._

**D5. A control shows its filter's value.** It is lit while its filter is on, with a 28% gold fill and a gold edge.

| Filter | Off | On |
| --- | --- | --- |
| Genre | "Genre" | "Science Fiction"; "Science Fiction +1" for two |
| Year | "Year" | "2005", "1990s", "Since 2025", "Through 2025", "1990–2005" |
| Rating | "Rating" | "7+", "Up to 5", "5–7" |
| Certification | "Certification" | "PG-13"; "PG-13 +1" for two |
| Language | "Language" | "Danish" |

Its accessible name is the filter and the whole value, such as "Genre: Science Fiction, Thriller". A row in the sheet
has room for every name chosen, on a second line where it needs one, and shows "Any" while its filter is off. The
Filters button is lit while any filter is on and counts them, one for each of the five (`countActiveParams`). Where it
and the sort menu don't fit side by side, as at 320px from about 20px text, it shows its icon and count alone and keeps
its name. _ADR: none, obvious from the code._

**D6. The phone's sheet.** A dialog named Filters, with Clear all and Close at its head, the five rows, and one button
across its foot. All rows are closed as it opens. Opening one closes the last. The button's words follow what the page
shows for the list, through a retry or a refresh too. With films there it reads "Show 1,970 films", even if a later
page has failed, with the number the page's heading gives (`total_results`, "10,000+" past that). While the list loads
it reads "Show films", offline too. With the page's error in their place (`GridErrorState`) it reads "Films didn't
load", and with its empty message (`GridEmptyState`), "No films match". The empty message waits for a read that
succeeded: offline, the page now says no films match before anything is read. The number is TMDB's own, before the
films this site leaves out, so it can be over what the list holds, as the heading's is today. Whatever it reads, the
button closes the sheet, as Close, Escape and a press outside do. All of them keep every choice. Focus goes back to
Filters.

A filter's choices sit in equal columns, fewer as the sheet narrows or its text grows, so no word is cut: genres three,
two or one across, years four or two, ratings five, certifications six or three, and languages three or two. Where From
and To don't fit beside their lists, they go above them. The rows scroll between the sheet's head and its button, which
stay in place: at 320px an open Genre needs it, and at 390 by 844px nothing drawn does. _ADR: ADR-079._

**D7. The row's pop-ups.** Each opens under its control, joined to it, and only one at a time. Each is a dialog named
for its filter that leaves the page in reach. Its choices sit on a grid whose every line reaches both edges. Year,
Rating and Certification are short enough at the usual text size to end above the first posters; Genre and Language
cover the top 44px of some. Sort stays a menu.

Focus goes into a pop-up as it opens. Escape closes it and returns focus to its control. A press outside or focus
moving on closes it too. Focus then stays on what took it, or returns to the control where nothing did, so it is never
on something the pop-up covers. A finger's tap outside only closes it, as with the account and card menus (ADR-068,
ADR-074), unless it lands on another of the bar's controls, which takes it. A mouse's click goes on to what it presses.

A pop-up starts at its control's left edge and slides left only as far as it must to stay 16px inside the window, still
joined to its control. Language's does below about 1400px: by 186px at 1024px. One taller than the room below it
scrolls inside itself. On a touch screen its choices take the sheet's height and gaps, so Genre and Language cover more
of the posters.

An open pop-up holds its bar in place through a scroll, as an open list does now. `isRowHeld`, and the watcher in
`BrowseControlsSection` that brings the row back, look only for `role="combobox"`, so both take in the pop-ups. _ADR:
ADR-079._

**D8. The tablet's pop-up** holds the sheet's five rows. Across its foot are the count and Clear all, since the pop-up
can cover the heading's count. The count reads "1,970 films", "Films didn't load" or "No films match", each when the
sheet's button would, and nothing while the list loads. It is joined to Filters and behaves as D7's do. It ends above
the bottom bar and scrolls inside itself past that. It has no button to close it, since the page stays in reach beside
it. _ADR: ADR-079._

**D9. From the keyboard,** Genre's and Certification's choices are checkboxes, as now. Genre's "Any", the quick picks
and the languages are buttons that say whether they are pressed. Each choice is its own stop for Tab, so the browser
brings it into view, and nothing applies until it is pressed. Chakra's `Listbox` would make the languages one stop,
with arrow keys and typing to a name, as today's menu does. It was turned down because it needs rules of its own for
"Any", for scrolling inside the sheet, for Space and for Escape. The cost is up to 24 stops to reach the last language,
much as Genre has. _ADR: ADR-079._

**D10. Clear all** clears the five and keeps the sort where it still applies, as now: Alphabetical needs a language in
Latin script, so it goes back to Most Popular (`needsSortReset`). In the row it shows while a filter is on, and its
room is kept while none is, so nothing moves. Below `lg` it is inside the sheet or the pop-up, which it leaves open.
_ADR: none, tactical._

**D11. The phone's bar folds with the other bars,** as now. _ADR: covered by ADR-068._

**D12. On an iPhone the results stay drawn behind the sheet, and a change returns the page to its top.**
`useScrollPersistence` sends the page to its top as a filter changes, with no check for an open dialog. On iPhones an
open dialog pins the page (`setBodyStyleIOS` in `@zag-js/remove-scroll`): its scroll position reads 0 until the dialog
closes, which puts back the one it had. On an emulated iPhone scrolled 5,200px down, opening a dialog left no film in
the window behind it, and a filter changed behind it left the page 2,848px down the new list. Log fills the screen of
an upright phone (`EntryDialogHost`), so neither shows there today; the sheet covers part of it.

So while the page is pinned the grid reads how far down it was pinned, beside `isPageHeldStill`. It needs that twice:
for the scroll position, and for its own place on the page, which `CardGrid` measures again when more films arrive
behind the sheet. `useScrollPersistence` saves the visitor's place from the same reading, where it now saves 0. A
change moves the pinned page to its top at once and tells the grid, which otherwise hears only of scrolls, and moves it
again as it is let go (`onPageReleased`). Elsewhere `useScrollPersistence` already does it. _ADR: ADR-079, since it
works around the dialogs' library._

**D13. A new list's count is spoken,** at every width. Once the list for a changed choice, or for a retry, has loaded
or failed, the site's own announcer says the count's words (`announce`), as it does for search suggestions. An open
sheet doesn't hide it (`LiveAnnouncer`), and it speaks the same words again when two lists' counts read alike. It
speaks for a server error too, whose own notice may still be showing from an earlier one and then says nothing new.
_ADR: none, tactical: it uses what the site has._

**D14. An address on Explore's three pages is read into what the site could have written.** `parseBrowseParamsFromUrl`
takes most text as it comes. A range that runs backwards, which the typed fields let a visitor make, is first put in
order: 8 to 5 reads as 5–8. Then the address keeps the site's own genres, certifications, languages and sorts, a From
year from 1900 to this one, a To year from 1900 to the end of this decade, and ratings from 0 to 10, rounded to one
decimal place. Anything else is left out, an unknown sort counting as Most Popular. So the controls, the title and the
request agree, and the address is corrected in place, as a year on In theaters is now. Search reads its address through
the same function, and the server ignores its filters (`search_movies`), so its reading stays as it is. _ADR: ADR-079._

**D15. What goes.**

- The panel, its drawer, and `advancedPanelOverride` with its browser-storage key. The privacy policy says that closing
  the panel stores a fingerprint of the filters, so its text changes in the same pull request.
- The typed fields and the code that drops their unfinished values.
- In the shell, the holds for a focused field and for links under open filters. The page's top padding then follows the
  bar alone.
- `GenreSelector`, which nothing renders, and the genre checkbox's own border color (`darkGenreCheckboxBorder`), since
  every choice is drawn as a cell. The palettes' contrast checks cover the new controls instead.
- The browser tests for advanced filters opened after a scroll. The testing and layout-token strategies describe the
  open panel, so both change.

_ADR: ADR-079 supersedes ADR-068 in part: a focused year or rating field holding the bars open, a fold dropping an
unapplied edit and closing the advanced filters, and the bottom bar's links going `inert` under them._

**D16. This stays one work unit.** The three forms share their parts, and none ships alone without leaving two sets of
filters. The forecast is 3,000 to 4,000 changed lines. _ADR: none. It meets none of the five tests for one: it decides
how the work is delivered, not how the site works._

**Open:** nothing. **Next:** the PRD.

## Unknowns and Assumptions

- **Safari on an iPhone:** where the sheet's foot sits as Safari's own bar comes and goes, and D12's two fixes. The
  faults were seen in Chromium set to act as an iPhone, and nothing has been tried on a phone.
- **Several quick changes** can each read the list, against a limit of 60 reads a minute for one account, or for one
  address signed out, counted apart for All films, In theaters and Coming soon (`MovieReadThrottle`). A visitor
  choosing a few filters is assumed to stay well under it.
- **The row's room** at the usual text size: 913px with nothing chosen but one genre, and 944px with every value at its
  longest, "Sort by" gone and the space before Sort at its least. A 1024px window has 992px, or 977px beside a 15px
  scrollbar. These are worked out from the drawings and the font, to be measured again when built.
- **The responsive finish** changes the colors of what is on, the phone's dialogs and the size of small controls. This
  work uses them, so it is built on a `main` that has them.

## Success

At every width from 320px to 1920px and text size from 12px to 24px, each filter's choices can be seen and used, by
touch with 48px to press, by mouse and by keyboard, in a window as short as 320px. A filter that is on shows its own
value wherever it came from. The filters pass axe while open, in each form, light and dark, each sheet's and pop-up's
name is checked directly, and every palette passes its contrast checks.

## Scope Boundary (Won't Do)

- **New filters,** and the browse filters the API accepts and ignores.
- **Filters on the search page.** The parts take a filter's value and report its change, so a page can use them later;
  nothing is built for it.
- **The Library's filters.**
- **An exact count** of the films a list holds. The heading's number stays TMDB's.
- **The browser's own Back returning to the same row.** It changes `useScrollPersistence` too, and follows this work as
  a change of its own, with its own tests.
