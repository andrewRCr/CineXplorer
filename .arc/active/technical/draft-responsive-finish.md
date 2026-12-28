# Draft: Responsive Finish

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-22

**Purpose:** Finish the whole site before launch, phones first: shorter notices, layouts that hold from 12px to 24px
text, controls a finger can press, and the small flaws a first visit would show.

---

## Problem / Motivation

The site's pages were built one at a time, and each was checked at the browser's usual 16px text. Seen together, at
phone, tablet and desktop widths, seven things are unfinished.

- **Notices say too much, and sit too high in a wide window.** Marking a film Watched can read "Marked as watched. Also
  removed from your watchlist and Next Up." (`saveFeedback`), and a reversal can list four restored fields
  (`reversalFeedback`). In a wide window they rest 80px above the window's foot (`bottomOffset` in `toaster.tsx`), room
  kept for a footer that isn't fixed there. On a 320px phone they start 16px past its left edge, and 184px past it at
  24px text, since their least width is 20rem (`minW` in `toastRecipe`). An Undo raised inside a dialog can't be reached
  by keyboard: the notice is announced, but the dialog keeps focus to itself (`trapFocus` in `@zag-js/dialog`).
- **Large and small browser text breaks some layouts.** Sizes in `rem` follow the browser's default text size, while
  many widths and heights are pixels. § Text sizes lists what was measured.
- **Many controls are small for a finger.** On a 390px phone the sort menus are 32px tall, most buttons 36px, "See all"
  and the catalog's tabs 24px, the footer's links 21px, and the log dialog's stars 20px.
- **A mark that is off can look on.** A film's marks are tiles, and in four of the five palettes the off tile is a solid
  secondary color (`button-subtle`), bolder than the on tile. In light Material, Carbon, Primer and Pajamas, and in dark
  Material, a film that isn't on the watchlist looks as if it is. A rated film's Watched also shows a padlock that
  doesn't say why it is there.
- **The Watchlist and the Library open blank.** While the ranked list's first read is pending, `LibraryGrid` draws an
  empty box (`waitForFirstLoad`), and from the theme's `lg` breakpoint (64rem, which is 1024px at 16px text) the page's
  heading is for screen readers only (`FilmPageHeading`).
- **Dialogs crowd a phone.** The log dialog fills the whole screen, its lower part often empty (`EntryDialogHost`), and
  the small dialogs touch the window's sides.
- **Fifteen small flaws,** in § The polish list.

**It worked when** each case in § Text sizes holds at 12, 16, 20 and 24px default text, at 320px, 390px, 1280px and
1920px wide; when at each of those text sizes the newest notice shows whole in windows of 320×640, 390×844, 844×390,
1280×800 and 1920×1080, however many arrive; when at 16px text from 360px wide a notice's text takes at most two lines
for a press with one further effect or none, and three for anything longer; when an Undo offered in Arrange or the
phone's film pop-up can be reached and pressed by keyboard with the dialog still open; when every control § Tap areas
names takes a press 48px across on a phone, or the size given there, at each of those text sizes; when in every palette,
light and dark, a mark or a filter that is on stands out more than one that is off; when every dialog but Arrange has
room around it on a phone; and when each item on the polish list no longer shows what it describes.

## Alternatives

**What a notice says.**

- **As now:** a title for the press and a sentence for each effect. Complete, and long.
- **The title alone:** shortest, but hides that a rating also took the film off the watchlist.
- **One short line, the press and then what else changed (chosen, D8).**

**How long it stays.** Today 4 seconds, or 8 when more than one thing changed (`durationFor`), but always 4 for a log or
an edited entry (`showEntryFeedback`). With the text this short, what needs the time is the button (D9).

**Reaching Undo from inside a dialog.** Two dialogs stay open while a press inside them brings a notice with a button:
Arrange, and the phone's film pop-up. The log dialog closes once its save succeeds (`saved` in `EntryDialogHost`), and
its failures offer no button. A notice for an earlier press can still arrive while it is open, as when Log follows
Watched before that save answers. The keyboard reaches that one once the dialog closes, if it still shows. A tablet's
film pop-up doesn't hold focus. In Arrange and the phone's pop-up, a second press can't stand in for the notice's
button. A film removed in Arrange has no row left to press, and in the pop-up a second press reverses a mark only while
nothing else was pressed since, within two minutes (`MarkMemory`).

- **The notices' own shortcut, Alt+T** (`createToastStore` in `@zag-js/toast`): it reaches them once a dialog is closed,
  but focus doesn't leave an open one, and nothing on the page says the shortcut exists.
- **Move the notices into the open dialog:** reaches every dialog, but the library builds them in a layer of their own
  (`Toaster`'s `Portal`), so moving them rebuilds each one, its timer included.
- **Keep a notice with an action until it is dismissed:** a visitor who ignores it has to clear it, on every page.
- **Arrange shows its own line with Undo, in place of the notice:** it needs rules of its own for two quick removals, a
  list that has filled up and a removal that offers no Undo. It doesn't fit a 320px phone at 20px text, and it leaves
  the film pop-up as it is.
- **Let the keyboard go from the dialog into the notices (chosen, D10):** one rule for both dialogs, and each notice
  keeps its own words, button and time.

**Layouts at other text sizes.**

- **Fix the text in pixels:** every layout holds, and the visitor's setting is ignored.
- **Turn every pixel width into `rem`:** a card's poster and the grids would then grow with the text, which leaves a
  phone one column at 24px.
- **Fix the places that break (chosen).** Few do, and each fix is a row that wraps, a column that gives way or a height
  that grows.

**Small controls.**

- **Draw every control 48px on touch,** as `touchTarget` does on the film page: simple, and makes a sort menu or a row
  of filters heavy.
- **Keep the look and extend the tap area past it (chosen, D12).**

**How a mark that is on looks.** Drawn on the real pages in all five palettes, light and dark.

- **Gold alone, with the off tile as it is:** the off tile is still the bolder one.
- **Square gold tiles beside plain ones:** clear, but bulky, and tight against each other.
- **A round tint behind the icon (chosen, D11),** which leaves the label on the page and never meets its neighbor.
- **The same tint on a card's hover bar:** the bar is as tall as its 28px buttons, so it would have to grow for the
  circles to clear its edges, and a gold icon alone has more contrast there, 5.8 to 1 against 3.8.

## Decisions

**D1. The site supports default browser text from 12px to 24px.** 32px follows after launch. The range is this project's
own: WCAG asks that text grow to 200% by some means (1.4.4), which page zoom meets, that a page reflow at 320px
(1.4.10), and that it survive wider text spacing (1.4.12), and names no default-size range. Those three are checked
beside it. The size is a browser setting: with iOS's Larger Text turned up, the site's text in Safari doesn't change, so
a phone's own text size needs no work. _ADR:_ new, ADR-072.

**D2. Watched keeps its eye when it can't be turned off.** On the film page (`FilmPanel`) and on cards
(`MovieCardActions`), a rated or logged film's Watched (`isWatchedLocked`) shows the filled eye at full strength, not
greyed and with no hover effect, in place of the padlock. Pressing it says "Rated or logged films stay watched."
(`WATCHED_LOCK_EXPLANATION`). _ADR:_ new, ADR-071.

**D3. The polish list** below, each item with its fix, and the fixes in § Text sizes that no other decision names.
_ADR:_ `none`, tactical, but for two. The width of Explore and Search is what ADR-061 already asks for. The Library's
sort on a line of its own on a phone goes into ADR-072, which supersedes in part ADR-056 (the grid's heading and count
on its sort line).

**D4. Notices from `lg` up** rest 24px above the window's foot, and above the back-to-top button while it shows. Below
`lg` the phone bottom bar's design sets their place, and it stands, but for a window too short for one notice (D9). The
few that show at the top of the page (`PriorityToaster`) stay there. _ADR:_ `none`, tactical.

**D5. The held Watchlist and Library** show the grid's loading cards (`GridSkeletonLoader`), named "Loading films", from
the first moment, as `LibraryGrid` does once its own read starts. The ranked row's first draw is measured again, since
this changes what draws before it. _ADR:_ `none`, tactical.

**D6. Phone search opens with a short motion:** the field grows from the search button while the row's other controls
fade, and it closes at once. With reduced motion both are at once. Focus, the suggestions and Escape behave as ADR-053
sets them. _ADR:_ `none`, tactical.

**D7. Each page has one `main` landmark.** An automated accessibility scan of the pages and pop-ups, on a phone and on a
desktop, light and dark, found no WCAG failure, and this one gap in good practice: `BaseLayout` puts the page in a plain
box. The legal pages have a `main` of their own (`LegalDocument`), which becomes a plain box. The scan left out the
phone's menu, which the bottom bar replaces. A hand check with VoiceOver covers what a scan can't judge, D10's moves of
focus among it. _ADR:_ `none`, tactical.

**D8. A notice is one short line:** the press in bold, then what else changed, in as few words as it takes. An effect
that plainly follows from another isn't repeated: a film in Next Up is always on the watchlist
(`user_movie_next_up_watchlist`), so "Off your watchlist" covers both. A favorite is always liked too, but that is less
plain, so both are named. § What notices say has the words. A notice is as wide as the window less its margins, up to
today's 24rem, at the top of the page and at its foot: the least width goes. "Undo" stands beside the text while the
text has at least 9rem there, and drops under it otherwise; the longer "Don't restore" and "Try again" always stand
under it. The button's border is one color all round: today it takes the notice's accent on its left. _ADR:_ new,
ADR-073. It supersedes in part ADR-048 (a description of every further effect) and ADR-054 (naming each list a save
takes a film out of), and, for D9's short window, ADR-068 (a notice's place). ADR-055's rules for when a notice shows,
and what it offers, stand.

**D9. A notice with a button stays 8 seconds, and one without stays 4.** Errors keep 8. Together, notices take at most
half the window's height: as another arrives, the oldest of those on a timer leave to make room. One that waits to be
closed stays, and the newest always shows, even where that takes more than half. In a window too short for it above the
bar or the button it usually clears, it sits lower, over them, as one beside a pop-up already does (`noticeBottom`). In
8 seconds they can pile up: at 16px text the fourth film removed in Arrange would push the oldest notice off a phone
held sideways. `useToastsHeight` already measures the stack. The library's own limit (`max` in `createToastStore`) would
hold the newest back instead. An Undo that fails behaves as it does now: when a film's save fails, the notice stays
until it is closed, with "Try again" (`useUserMovieState`); when a log can't be deleted (`useMovieEntries`), or the
server refuses to turn Watched off, it is an error like any other and leaves after 8 seconds. _ADR:_ ADR-073.

**D10. An open dialog lets the keyboard into the notices.** This holds for Arrange and for the phone's film pop-up.

- **Tab** goes from the dialog's last control to the notices showing, and from the last of them to the dialog's first
  control. Shift+Tab goes the same way back.
- **After a removal by keyboard in Arrange,** focus goes to the next film once the row has gone, as it does now
  (`neighborAfterRemoval`), and on from there to the button of that removal's notice, if the notice still shows and has
  one. The notice shows first, since the list is read again only after the save, and a slow read can outlast it. Tab
  from the button goes back to that film, past any other notice. If focus has moved elsewhere by then, it stays there.
- **While a notice has focus, the dialog treats focus as still on the control it came from.** If that control's film
  leaves the list, the next film's takes over, as after any removal (`useMovieListVisibility`). If the dialog closes,
  focus goes where closing it puts focus. For a film pop-up closed by a change in the window's size, that is the
  controls that take its place (`FilmPanel`). Another notice's leaving doesn't move focus.
- **Escape** in a notice goes back to that control, and the dialog stays open. Focus goes back there too when the notice
  leaves while it has focus, as it does once Undo is pressed, whether or not other notices show.
- **By mouse or touch** nothing changes.
- **The last film's removal** closes Arrange, so its notice is reached as on any page.

Each removal keeps its own notice, whose words and button follow from the server's answer. A favorite removed within two
minutes of being added can be a reversal, which offers "Don't restore" or no button (ADR-055), and an Undo that finds
the list full says so. The notice with Undo that ADR-054 asks for stays as it is. _ADR:_ ADR-073.

**D11. A mark that is on is gold, and one that is off is quiet.**

- **Where an icon sits over its label,** a circle sits behind the icon in place of the tile: 28% gold with a gold icon
  when on, 6% of the text color when off. A card's touch menu gets these with ADR-074, at 32px (`ActionCircle`). The
  film page takes them at 36px, and its pop-up on phones and tablets at 44px, from the same component, which then takes
  a size. Log takes the off circle where it stands among them.
- **In that menu** two things are left to change: a Watched that can't be turned off shows its eye (D2), and the four
  items wrap to two rows at large text.
- **On a card's hover bar,** which has icons only, the icon turns gold with nothing behind it.
- **Filters in the same selected style** (`selected` on a subtle button, in `button.ts`) share its flaw: the Library's
  Liked and Rated, and the roles on a person's page. They keep their shape and take the same two colors, and one that is
  on also has a 1px gold edge, since the pale fill alone hardly differs from the page.
- **Empty stars are outlines** in `border-strong-01`, and in `border-strong-02` on the pop-up's raised surface.
- **In the pop-up,** on phones and tablets, the stars are drawn at 40px, not 48px, to balance the marks. Each is still
  pressed over 48px. On a phone the close button moves up, level with the title.

The two backgrounds are the menu's own, `imdb-gold/28` and `foreground/6`, so no token is new. Their pairs on the film
page, in its pop-up and on a filter join the contrast check, with the filter's gold edge. Across the palettes and modes
the lowest contrast is 7.4 to 1 for a label, 3.4 to 1 for an icon, 3.0 to 1 for a star's outline and 5.8 to 1 for a
filter's gold edge. _ADR:_ ADR-071, which supersedes in part ADR-061 (the lock icon, and the touch menu's one row of
marks, which wraps to two at large text), ADR-060 (the pop-up's 48px stars, and its 48px "Clear rating" where the edge
is nearer), ADR-042 (gold for star icons only) and ADR-012 (the colors of a subtle button that can be selected).

**D12. A small control keeps its look, and takes a press over 48px,** where `touchTarget` applies: below `lg`, or where
the main pointer can't hover. The extra area is an invisible layer on the control, one shared style beside
`touchTarget`, and stops halfway to a neighbor that is closer. It may reach further on one side than on another. Both
are 48px at every text size: `touchTarget` is 3rem today, which is 36px at 12px text. Two controls set their own 3rem,
and change with it: the round back arrow on a film's or a person's page (`BackToCollectionLink`) and the place number on
a ranked card (`MovieCard`). The phone's bars, and the back-to-top button that lines up with them once they fold
(`BackToTopButton`), keep their 3rem, which is 48px at 16px text. Two controls side by side have room for that only if
their centers are 48px apart, so the gap between them grows as the text shrinks. An item in a menu grows to 48px itself,
since a menu cuts off what passes its edge. WCAG asks 24px (2.5.8, AA) and 44px (2.5.5, AAA); 48px is this project's own
floor. The color token strategy called it WCAG's, which the phone bottom bar's branch already corrects. _ADR:_ ADR-072,
with the text sizes it holds at; the component styling strategy records the shared style.

**D13. A dialog on a phone has room around it.** Below `md` the log dialog keeps 16px from the window's sides, in place
of filling the screen, and so do the dialogs that delete an entry, discard a review, verify an email address and reset a
password. Each is as tall as what it holds and sits a little above the middle. One too tall for that stops 16px from the
top and the foot, and its form scrolls under its heading. Inside, its sides take 16px too, so a 320px window leaves
256px for the log dialog's form at every text size. The page behind a dialog is blurred at every width, as it is behind
the email and password ones today. Arrange still fills a phone, as ADR-056 has it, and the film pop-up stays at the
window's foot. _ADR:_ `none`, tactical: no record sets these dialogs' size.

### What notices say

| After | Today | New |
| --- | --- | --- |
| Watched, on a film in Next Up | **Marked as watched** Also removed from your watchlist and Next Up. | **Watched.** Off your watchlist. |
| A first rating, film on the watchlist | **Rated** Also marked as watched and removed from your watchlist. | **Rated.** Marked watched, off your watchlist. |
| Watched turned off, on a favorite | **Marked as not watched** Your like was removed. Also removed from Favorites. | **Not watched.** Like and favorite removed. |
| A first rating reversed by a second press | **Rating cleared** Also restored: not watched, on your watchlist and in Next Up. | **Rating cleared.** Not watched, back in Next Up. |
| An Undo that finds the list full | **Next Up is full, so this film wasn't added back.** | **Next Up is full.** Not added back. |
| A failed save | **Failed to update watchlist** Please try again. | **Couldn't update your watchlist.** Try again. |
| A server error | **Server error** Please try again later. | **Something went wrong.** Try again later. |

The rest follow from these:

- **The press.** "Watched", "Not watched", "Liked", "Like removed", "Rated", "Rating cleared", and today's words for a
  list: "Added to watchlist", "Moved out of Next Up", "Removed from Favorites". From the log dialog: "Logged", "Review
  saved", "Entry updated", "Saved".
- **What else changed.** "Marked watched", "off your watchlist", "out of Next Up" when the film stays on the watchlist,
  "like removed", "favorite removed". For a reversal: "watched", "not watched", "back on your watchlist", "back in Next
  Up", "off your watchlist", "liked again", "back in Favorites", "rating restored".
- **A full list** has the same words whichever it is: "Next Up is full. Not added back." or "Favorites is full. Not
  added back.", and after another effect the first sentence alone.
- **Failures.** "Couldn't save your changes. Try again.", for a film's marks or an entry, and, in the server's words
  after them, "Couldn't add to Next Up.", "Couldn't add to Favorites." and "Couldn't change Watched." A failed log keeps
  "Couldn't confirm the save" and its advice, and a failed move its line (`useListMove`).
- **Buttons** keep their words: "Undo", "Don't restore" (ADR-055) and "Try again".
- The sign-in pages' notices keep theirs.

With these words, no least width and the button placed as D8 says, no notice leaves the window at 12, 16, 20 or 24px
text, from 320px to 1280px wide. At 16px from 360px wide, none takes more than three lines, and three only for one with
more than one further effect, or one that ends in advice or the server's reason. Today the four longest take three to
five lines beside their button. Larger text takes more, up to six lines at 24px on a 320px phone.

### Text sizes

Measured on every page a visitor can open but the legal ones and In theaters, and in the pop-ups (the log dialog,
Arrange, the film pop-up, a card's touch menu, the account menu, search's suggestions and Explore's filters), at 12, 14,
16, 20 and 24px default text, from 320px to 1920px wide, and at 16px with WCAG's text spacing. The dialogs that delete
an entry, discard a review, verify an email address and reset a password were measured on a phone at 12, 16, 20 and
24px. At 320px the top bar's overflow widened the page, so those cases are measured again once the bottom bar's top row
replaces it. What breaks inside the range, and its fix:

| Where | At | What happens | Fix |
| --- | --- | --- | --- |
| Arrange's rows (`ArrangeFilm`) | 20px at 320px; 24px at 320px and 390px | A title is left 20px to 30px, or nothing, and runs over the next row | In a row too narrow for both, the title takes a line above the controls. Every row stays the same height, which `useDragOrder` measures once |
| The Library's Watched heading (`LibraryGrid`) | 20px and up on a phone | The sort menu runs off the right edge, and "Rated" with it at 320px and at 24px | The filters wrap, and the sort menu has its own line |
| A card's touch menu (`MovieCardActions`) | 20px and up at 320px | "Log" is cut off | The four items wrap to two rows |
| The log dialog (`EntryFormFields`) | 20px at 320px; 24px at 320px and 390px | "Rewatch", beside the date, is cut off, and at 24px and 320px so is "Clear", beside the stars | Rewatch drops under the date, and Clear stands over the stars (§ Tap areas) |
| The log dialog's film, where it can be changed (`EntryForm`) | 20px at 320px; 24px at 320px and 390px | "Change", beside the title, runs off the edge | Change drops under the title where the two don't fit side by side |
| The buttons of "Discard your review?" (`EntryDialogHost`) and "Delete this entry?" (`DeleteEntryConfirmation`) | 24px at 320px | "Keep editing" runs off the left edge, and with D13's room "Cancel" would too | The buttons wrap |
| The account menu (`AccountControl`) | 20px at 320px; 24px at 320px and 390px | "Sign out" runs off the edge | Checked again in the bottom bar's top row, which stops the page widening |
| Notices | 16px and up at 320px; 20px and up on any phone | They run off the left edge, and a button squeezes the text | D8 |
| Home's large card (`LargeFilmCard`) | 24px at 390px | A very long title loses its first line | A long title is cut at its end, never its start |
| The sort menu's text (`LibrarySortSelect`) | 12px and 14px at every width; 20px and up at 320px; WCAG's text spacing at nearly every width | Cut to "Date added: ne…" | The menu is as wide as its text needs |
| A logged film in History (`HistoryEntryRow`) | 20px and up at 320px | A long word in its title runs off the edge | The day takes a line of its own over the film where the two don't fit side by side, and a word still too long for the line breaks |
| A group's strip of up to eight posters in History (`HistoryChangesRow`) | 20px at 320px; 24px at 320px and 390px | It runs off the edge | The strip wraps |
| The Library's "Add a film" button | 24px at 320px | 15px off the edge | The heading's buttons wrap |
| Explore and Search (`MovieCollectionLayout`) | 20px at 1920px | Their width stops at 1400px while other pages grow with the text, so they show eight columns beside the Library's ten | The same width as the other pages, as ADR-061 asks |
| The wide bar's links (`MainNavLinks`), the catalog's tabs (`CatalogWindowTabs`), "See all" (`FilmSection`), and a film's title in History (`HistoryChangeRow`) | 12px and 14px, and the title at 16px too | 16px to 21px tall, under WCAG's 24px | A minimum height of 24px for every link and button outside running text |
| The narrow top bar | 20px and up | "Sign in" or the account button runs off | None here: the phone bottom bar's top row fits both |

Explore's filter row breaks too, and belongs to its own work (§ Scope Boundary). A long character's name and a long
synopsis are cut by design, at any size. The synopsis can end mid-word: the browser places its ellipsis (`lineClamp`),
and cutting between words would take a script that measures the text on every page that shows one.

### Tap areas

Measured on a 390px phone at 16px text, outside the bars and Explore's filters, nearly every small control reaches 48px
without meeting a neighbor: the sort menus, the Liked and Rated filters, "See all", the catalog's tabs, an entry's edit
and delete, Arrange's number fields, the forms' buttons, and the footer's links and controls. At smaller text D12's rule
for two controls side by side holds for them too. The rest, each at every text size:

- **The log dialog's stars** are 20px with nothing between them. They take the pop-up's sizes, drawn at 40px and pressed
  over 48px, on a line of their own. "Rating" and Clear share the line above, which also gives the clear gap item 9 asks
  for. The five stars take 240px, and the dialog has 256px for them on a 320px phone (D13).
- **A row's arrows** on Home are 4px apart, in the section's heading (`PosterScrollButtons`). The change that moves them
  to the row's edges (#362) ends that. If any pair is left, its gap grows until the centers are 48px apart.
- **Arrange's remove button and drag handle** have centers 40px apart at 16px text, and 30px at 12px: each takes 40px
  across and 48px down, and the gap between them grows at smaller text, so their centers are never under 40px apart.
- **"Forgot password?"** is 6px under its field: its area grows downward.
- **The log dialog's checkboxes and switch** are 16px apart at 16px text: 36px down, over their whole width, with their
  centers never under 36px apart.
- **"Clear rating"** in the film pop-up (`FilmRating`) shows only where the pointer can hover. Its area stops at the
  pop-up's edge: in a 320px window it passes that edge by 12px today, and the pop-up slides sideways.
- **"Sign out"** is a menu's only item: the item itself is 48px tall.

Film titles in a list and links in running text get no 48px area. A title that stands alone still gets the 24px every
link outside running text has (§ Text sizes).

### The polish list

Numbers are kept from the reviewed list; 11 went to Explore's filters, and 14 is answered by the phone bottom bar's top
row.

1. The cast row's arrow covers the last face (`PeopleRow`): leave room for it beside the portraits.
2. "Cinematography" breaks mid-word on a phone (`PersonCard`): break it with a hyphen, "Cinematog-raphy". Its first half
   needs 101px at 20px text and 121px at 24px, so a card's least width grows with the text: 5.75rem on a phone and 7rem
   on a desktop, never under today's 92px and 112px (`peopleRowLayout`). A card wide enough for the whole word shows two
   people across, not three. Names and jobs wrap in full, and a character's name stays cut at two lines.
3. The back-to-top button covers a card's menu button: in a narrow window, move it in from the right edge until it
   clears the last column's menu buttons, whatever the page's margin, which grows with the text (`pageContainerProps`).
   This changes the 24px the phone bottom bar's design gives it, and nothing else there.
4. A card's touch menu looks like the next film's (`MovieCardActions`): opened on a film at the left, it lies mostly
   over its neighbor. Line it up with its own poster's left edge, or with its right edge where there is no room to the
   right. It is wider than a phone's poster, 249px against 179px at 390px and 16px text, so it still covers a strip of
   the next film.
5. A search with no results talks about filters (`GridEmptyState`), and its heading's straight quotation marks both look
   like closing ones: its own message, curly marks and a "Search again" button. The button puts focus in the top bar's
   search with the failed words in it, ready to correct, and on a phone it opens that search first. Today a phone's
   search always opens empty (`SearchField` keeps its own words).
6. Search uses 300px of a tablet's width (`SearchField`): let the field and its suggestions grow to 600px.
7. The Library's sort is cut to "Date …" on a phone: its own line.
8. A longer title in History drops under its picture (`HistoryChangeRow`): keep both lines beside it.
9. The log dialog's stars touch "Rating", and Rewatch sits level with the date's label (`EntryFormFields`): a clear gap
   (§ Tap areas), and Rewatch centered on the field.
10. Sign in and Register hide their headings from sight (`Login`, `Register`): show "Sign in" and "Create an account" in
    the card, in the password reset card's style.
12. Recently watched leaves most of a wide row empty (`RecentlyWatched`): two columns on tablets and desktop.
13. Most anticipated runs down a tablet's left side (`ReleaseCalendar`): two columns of weeks.
15. Empty stars look filled: outlines (D11).
16. Large gaps between Cast and Crew on phones, and under Home's greeting on desktop: tighten both to the space between
    other sections.
17. The footer's copyright and TMDB lines are faint (`Footer`), and the 404 message leaves one word on its second line
    (`NotFound`): the normal weight of the footer's links, in place of light, and rebalanced lines. On a phone the TMDB
    line also runs from one edge of the window to the other: the footer's rows take the page's own side padding
    (`pageContainerProps`). A darker color would fade the footer further in a dark palette, where text is lighter than
    what is behind it.

### Resolved, open and next

- **Resolved:** the scope and D1 to D13.
- **Open:** none.
- **Next:** the requirements (PRD).

## Unknowns and Assumptions

- **Merge order.** The phone bottom bar, the pages for people and the change that closes a card's touch menu after a
  mark (#363, ADR-074) all change files named here. Items 1 and 2 follow the pages for people; D2, D11 and item 4 follow
  #363; items 3 to 6, D4, D6, D7, D10 and the narrow bar's text sizes follow the bottom bar. Home's row arrows move to
  the rows' edges first (#362). "Add to Next Up" on every card's touch menu, and the limit of 10 films in Next Up and
  Favorites, are on their way too: the menu's fit and the words for a full list are checked against them. Everything
  here is checked again on what those leave. ADR-048, ADR-060 and ADR-061 are being edited there too, and ADR-068
  arrives with the bottom bar, so their status lines are written from a `main` that has those merges.
- **The 24px case** changes more than the text. Breakpoints are in `rem`, so at 24px the wide bar starts at 1536px, and
  a check has to set the browser's default size; a size set on the page's root doesn't move them.
- **D10 was tried** with the site's own notices in a stand-in for Arrange, whose list drops a film only after its notice
  shows, at 390px and 1280px, in Chromium only. Tab, Escape, the returns, a slow list and a dialog closing under a
  focused notice all went as D10 says. The film pop-up's closing was tried on `FilmPanel` by itself. Each had to be
  written over what the library does by itself (`toast-group.machine` in `@zag-js/toast`): it sends focus to another
  notice as one is dismissed, and to the last control used as focus leaves the notices.
- **D13 was drawn** on the real page at 390px, light and dark, and the dialogs measured at 12, 16, 20 and 24px text in
  windows of 320×640, 360×780, 390×844 and 844×390, in Chromium: with the fixes above, nothing passes a dialog's edge.
  The phone's on-screen keyboard can't be tried that way, so typing a review is checked by hand on an iPhone.
- **Not measured yet:** D10 in Firefox and WebKit, D11's colors on hover, and 200% page zoom as a check of its own.

## Scope Boundary (Won't Do)

- **Explore's filters** on phones, tablets and short screens, their cut-off genre and their panel's alignment: a design
  of its own, which builds on the bottom bar.
- **Page titles, the site's description and its link preview,** and a new icon, wordmark and logo: work of their own,
  still due before launch. The roadmap lists them apart from this once this is activated. A film's own link preview
  follows launch.
- **The badge a card's poster shows after a mark,** its words and its timing, which ADR-074 sets.
- **32px default text,** and following a phone's own text size.
- **A field's keyboard focus border,** and a full-screen search on phones.
- **Which part of a film's still shows,** in Home's banner and on the film page.
- **The bottom bar itself,** where notices sit below `lg` but for D9's short window, and the folding of the two bars.
