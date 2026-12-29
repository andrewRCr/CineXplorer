# PRD: Responsive Finish

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
**Created:** 2026-12-22

**Related Work** (what each provides, and what waits for it, is in § 6):

- ✅ Depends on, in part: the bottom bar for phones and tablets (#376, ADR-068), merged 2026-12-23
- ✅ Depends on, in small part: the new wordmark and logo (#385, ADR-076), merged 2026-12-23
- ✅ Builds on: "Add to Next Up" on a film's card and the film panel, with lists of 10 films (#371, ADR-075), merged
  2026-12-23
- ✅ Builds on: an edited log that sends only what changed (#375, ADR-078), merged 2026-12-23
- ✅ Builds on: the pages for people (#369, ADR-069 and ADR-070), merged 2026-12-22
- ✅ Builds on: the change that closes a card's touch menu after a mark (#363, ADR-074), merged 2026-12-22
- ✅ Builds on: Home's row arrows at the rows' edges (#362), merged 2026-12-22

---

## 1. Introduction/Overview

The site's pages were built one at a time, and each was checked at the browser's usual 16px text. Seen together, at
phone, tablet and desktop widths, seven things are unfinished:

- **Notices say too much, and sit too high in a wide window.** Marking a film Watched can read "Marked as watched. Also
  removed from your watchlist and Next Up." (`saveFeedback`). In a wide window notices rest 80px above the window's foot
  (`bottomOffset` in `toaster.tsx`), room kept for a footer that isn't fixed there. Their least width, 20rem (`minW` in
  `toastRecipe`), runs them off the left edge of a 320px phone. An Undo raised inside a dialog can't be reached by
  keyboard, since the dialog keeps focus to itself.
- **Large and small browser text breaks some layouts,** because text is sized in `rem` and many boxes in pixels. Some
  text is in pixels too, such as the sign-in forms', and never grows.
- **Many controls are small for a finger.** On a 390px phone the sort menus are 32px tall, most buttons 36px, "See all"
  24px and the log dialog's stars 20px.
- **A mark that is off can look on.** In four of the five palettes the tile of a mark that is off is a solid color,
  bolder than the tile of one that is on. A rated film's Watched shows a padlock that doesn't say why it is there.
- **The Watchlist and the Library open blank** until their ranked list has been read (`LibraryGrid`). In a wide window
  even the page's title is hidden (`FilmPageHeading`).
- **Dialogs crowd a phone.** The log dialog fills the screen, its lower part often empty.
- **Small flaws** that a first visit would show, listed in R30 to R43.

This work finishes the whole site before launch, phones first. The design was settled in `draft-responsive-finish.md`,
which holds the alternatives in full; every binding decision is stated here.

**Terms.**

- **Text size:** the browser's default text size, a visitor's own setting, 16px unless they change it.
- **Phone:** a window below the theme's `md` breakpoint (48rem). **Tablet:** from `md` up to `lg` (64rem). **Narrow:**
  below `lg`. **Wide:** from `lg` up. At 16px text `md` is 768px and `lg` 1024px. Breakpoints are in `rem`, so at 24px
  text `lg` is 1536px.
- **Touch sizes** apply below `lg`, and at any width where the main pointer can't hover, as `touchTarget` has it.
- **The film pop-up:** a film page's controls below `lg` (`FilmControlsPopup`), a sheet at the window's foot on a phone
  and a menu under its button on a tablet. **The film panel:** the same controls on the page from `lg` up.
- **Arrange:** the dialog that orders Next Up or Favorites (`ArrangeMovieListDialog`).
- **A notice:** a toast. **A further effect:** something a press changed besides what was pressed.

## 2. Goals

1. A notice says what a press did in one short line, stays inside every window, and its button can be reached by
   keyboard wherever it was raised.
2. Text follows the visitor's setting, and every page and pop-up holds at any text size from 12px to 24px, from 320px
   to 1920px wide.
3. A finger can press every small control over 48px, or over the most its place allows, with no control drawn heavier.
4. What is on stands out more than what is off, in every palette and both color modes.
5. The Watchlist and the Library show that they are loading, and dialogs on a phone have room around them.
6. None of the listed small flaws is left.

## 3. User Stories

- As a visitor who rates a film, I want to see at a glance what that changed, and to take it back in time.
- As a keyboard user arranging my list, I want to reach Undo without closing the dialog I'm working in.
- As someone who reads with larger text, I want every title, button and menu to stay on the screen.
- As a phone user, I want to press small controls without hitting their neighbors.
- As a new visitor, I want my password manager to fill the sign-in form, and a page that fails to let me try again.
- As a visitor to a film's page, I want to see which marks I've made without reading them twice.
- As a visitor opening my Library on a slow connection, I want to see that it is loading.

## 4. Requirements

Every requirement is **P0**.

### Notices

**R1.** A notice is one short line: the press in bold, a period, then what else changed in as few words as it takes, and
a period. An effect that plainly follows from another isn't repeated: a film in Next Up is always on the watchlist
(`user_movie_next_up_watchlist`), so "Off your watchlist" covers leaving both, and "Back in Next Up" covers returning to
both. A favorite is always liked too (`user_movie_favorite_liked`), but that is less plain, so both are named. Where
"Add to Next Up" put the film in Next Up and on the watchlist too, its notice says so as well, "Added to Next Up. Also
on your watchlist.", since no button says so before the press (§ 6). Which presses show a notice, and which button it
offers, stay as they are (ADR-055).

**R2.** The words.

- **The press:** "Watched", "Not watched", "Liked", "Like removed", "Rated", "Rating cleared"; for a list, "Added to
  watchlist", "Removed from watchlist", "Added to Next Up", "Moved out of Next Up", "Added to Favorites" and "Removed
  from Favorites"; from the log dialog, "Logged", "Review saved", "Entry updated" and "Saved".
- **What else changed,** named in this order, joined by commas, the first word capitalized:

  | | Now on | Now off |
  | --- | --- | --- |
  | Watched | "marked watched"; restored by a second press, "watched" | "not watched" |
  | Watchlist | "back on your watchlist"; after "Add to Next Up", "also on your watchlist" | "off your watchlist" |
  | Next Up | "back in Next Up", in place of the watchlist's words | "out of Next Up", when the film stays on the watchlist |
  | Like | "liked"; restored, "liked again" | "like removed" |
  | Favorites | "back in Favorites" | "favorite removed"; with the like, "like and favorite removed" |
  | Rating | "rating restored" | |

- **An Undo's own notice** uses the same words and names lists alone, as now (`undoFeedback`). The first list it changed
  is the press, taking Next Up, then Favorites, then the watchlist, and any other list is what else changed: "Added to
  Next Up. Favorite removed.", and after an "Add to Next Up" that put the film on both lists, "Moved out of Next Up.
  Off your watchlist." A mark it changes isn't named, the like that goes with a favorite included, and an Undo that
  changes no list shows a notice only where a full list kept the film out.
- **A full list, after an Undo or a second press that can't put a film back:** "Next Up is full. Not added back." or
  "Favorites is full. Not added back.", with the first sentence in bold. After another effect it is the first sentence
  alone.
- **A full list, after a press:** the words the "Add to Next Up" work gives it (§ 6), with R1's periods. A full
  Favorites refuses the film: "Favorites is full." in bold, then "Remove a film to make room." A full Next Up refuses
  nothing. A film not yet on the watchlist goes there: "Added to watchlist." in bold, then "Next Up is full.", with
  Undo. One already on it gets "Next Up is full." in bold, then "Move a film out to make room.", with no button.
- **Failures:** the first sentence in bold, then what to do or the server's reason. "Try again." is left out beside a
  "Try again" button.

  | When | Words |
  | --- | --- |
  | The watchlist couldn't be changed | "Couldn't update your watchlist. Try again." |
  | Any other mark, or an entry, couldn't be saved or deleted | "Couldn't save your changes. Try again." |
  | A film with a rating or an entry can't be unwatched | "Couldn't change Watched.", then the server's sentence, shortened here from today's (`movie_state_rules.py`): "Clear the rating first.", "Delete this film's entries first." or "Clear the rating and delete this film's entries first." |
  | An entry the server refuses for what it would become (#375) | "Couldn't save your changes.", then the server's sentence, shortened from today's (`user_movie_entry_service.py`): "Add a date or a review.", "A rewatch needs a date." or "The date can't be in the future." |
  | A review changed elsewhere since its form opened (`EntryForm`, #375) | Today's words: "This review was changed elsewhere.", then "Save again to replace it.", or "Your changes weren't saved." once the form is closed |
  | The server failed (`apiClient`) | "Something went wrong. Try again later." |
  | A log's outcome is unknown | "Couldn't confirm the save." and today's advice (`EntryForm`) |
  | A move in a list failed | Today's line (`useListMove`) |

- **Buttons** keep their words: "Undo", "Don't restore" and "Try again". To a screen reader, "Undo" also names its film,
  as in "Undo, Dune: Part Two", since several notices can show at once.
- **The sign-in pages' notices** keep their words, but for R43's.

Some examples:

| After | Today | New |
| --- | --- | --- |
| Watched, on a film in Next Up | **Marked as watched** Also removed from your watchlist and Next Up. | **Watched.** Off your watchlist. |
| A first rating, film on the watchlist | **Rated** Also marked as watched and removed from your watchlist. | **Rated.** Marked watched, off your watchlist. |
| A film from the watchlist, added to Favorites | **Added to Favorites** Also marked as watched and removed from your watchlist. | **Added to Favorites.** Marked watched, off your watchlist, liked. |
| Watched turned off, on a favorite | **Marked as not watched** Your like was removed. Also removed from Favorites. | **Not watched.** Like and favorite removed. |
| A first rating reversed by a second press | **Rating cleared** Also restored: not watched, on your watchlist and in Next Up. | **Rating cleared.** Not watched, back in Next Up. |
| An Undo that finds the list full | **Next Up is full, so this film wasn't added back.** | **Next Up is full.** Not added back. |

**R3.** The shape, at the top of the page and at its foot:

- A notice is as wide as the window less its margins, up to 24rem. It has no least width.
- "Undo" stands beside the text while the text keeps at least 9rem there, and drops under it otherwise. "Don't restore"
  and "Try again" always stand under it.
- The button's border is one color all round (`renderToast`). Today it takes the notice's accent on its left.

**R4.** How long a notice stays: 8 seconds with a button, 4 without, however many things changed; 8 for an error. The
log dialog's notices follow the same rule. A notice's time stops while the pointer or the focus is in the notices, and
while the page is hidden, as it does now, and R5 can end it sooner. An Undo that fails behaves as it does now:

- When a film's save fails, the notice stays until it is closed, with "Try again" (`useUserMovieState`).
- When a log can't be deleted (`useMovieEntries`), or the server refuses to turn Watched off, it is an error like any
  other.

**R5.** Together, the notices in one place take at most half the window's height. The top of the page and its foot are
apart in this and in R4's pauses, as they are now. As another arrives, the oldest of those on a timer leave to make
room. One that waits to be closed stays. The newest always shows whole, even where that takes more than half. In a
window too short for it above what it usually clears, it sits lower, over the bar or the back-to-top button, as a notice
beside the film pop-up already does (`noticeBottom`).

**R6.** From `lg` up, notices rest 24px above the window's foot, and 12px above the back-to-top button while that shows.
Below `lg` they keep the place the bottom bar gives them, but for R5's short window. Beside the log dialog they keep
clear of the row that holds Save, as they do of the film pop-up's controls. The few that show at the top of the
page (`PriorityToaster`) stay there.

**R7.** An open dialog lets the keyboard into the notices. This holds for Arrange at every width and for the film pop-up
on a phone, the two dialogs that hold focus and stay open while a press inside them brings a notice with a button. Tab
goes from the dialog's last control to the notices showing, and from the last of them to the dialog's first control.
Shift+Tab goes the same way back. By mouse or touch nothing changes. The notices are those at the window's foot: the few
at the top of the page (R6) aren't reached from a dialog.

Two other places need nothing. The log dialog closes once its save succeeds (`saved` in `EntryDialogHost`), and its
failures offer no button; a notice for an earlier press can still arrive while it is open, and the keyboard reaches that
one once the dialog closes, if it still shows. A tablet's film pop-up (`FilmControlsPopup`) doesn't hold focus.

**R8.** After a removal by keyboard in Arrange, focus goes to the next film once the row has gone, to the same control,
as it does now (`neighborAfterRemoval`), and stays there, so a visitor can remove several films in a row. If focus has
moved elsewhere by then, it stays there. A press made before the row has gone acts on the film it was made on, as it
does now. From the next film, the button of that removal's notice is one Tab away, if the notice still shows and has
one. Tab from the button goes on to the control that follows the film's, and Shift+Tab goes back to the film's. Where
the film's control is the dialog's last, what follows is the notices, in R7's order. Once focus has moved to another
control, the notice is reached as R7 has it.

The notice shows before the row goes, since the list is read again only after the save, and a slow read can outlast it.
The last film's removal closes Arrange, so its notice is reached as on any page. A favorite removed within two minutes
of being added can be a reversal, whose notice offers "Don't restore" or no button (ADR-055).

**R9.** While a notice has focus, the dialog treats focus as still on the control it came from.

- If that control's film leaves the list, the next film's takes over, as after any removal (`useMovieListVisibility`).
- If the dialog closes, focus goes where closing it puts focus. For a film pop-up closed by a change in the window's
  size, that is the controls that take its place (`FilmPanel`).
- Escape in a notice goes back to that control, and the dialog stays open. Focus goes back there too when the notice
  leaves while it has focus, as it does once Undo is pressed, whether or not other notices show.
- Another notice's leaving doesn't move focus.

### Marks and stars

**R10.** Watched keeps its eye when it can't be turned off. On the film page and on cards, a rated or logged film's
Watched (`isWatchedLocked`) shows the filled eye at full strength, not greyed and with no hover effect, in place of the
padlock. Pressing it says "Rated or logged films stay watched." (`WATCHED_LOCK_EXPLANATION`), a shorter sentence than
today's. On a card's hover bar, where a press does nothing, that sentence is the button's tooltip and its description,
as today's is.

**R11.** Where a mark's icon sits over its label, a circle sits behind the icon, and the tile behind both goes. The
circle is 28% gold with a gold icon when the mark is on (`imdb-gold/28`), and 6% of the text color with a text-colored
icon when it is off (`foreground/6`). The label is in the text color, with nothing behind it.

- The film panel's circles are 36px, and the film pop-up's 44px. A card's touch menu has them already, at 32px
  (`ActionCircle`). All three are one component, which takes a size.
- Log takes the off circle where it stands among the marks: in the pop-up and in the menu.
- The whole of a mark, icon and label, stays one button, pressed anywhere on it. It is as tall as its circle and label
  need.
- In a card's touch menu, a Watched that can't be turned off also shows its eye (R10). Its other behavior stands.

**R12.** With a mouse, the circle of a mark that is off deepens to 12% of the text color under the pointer, and one that
is on doesn't change. A focused mark draws the site's focus ring around the whole button. The touch menu keeps its own
highlight.

**R13.** On a card's hover bar, which has icons only, a mark that is on turns gold (`imdb-gold`) with nothing behind it.
Under the pointer an icon that is off takes `tertiary`, as today, and one that is on stays gold. The marks on the button
that opens the film pop-up turn gold too, beside its gold stars (`FilmPanel`).

**R14.** A filter in the shared selected style (a subtle button's `selected`, in `button.ts`) takes the same two colors
and keeps its shape: 28% gold when on, 6% of the text color when off, with its text in the text color. One that is on
also has a 1px gold edge, and turning one on or off doesn't change its size. Under the pointer it does as R12 says. This
covers the Library's Liked and Rated and the roles on a person's page. A subtle button that can't be selected, such as
"Clear filters", keeps its look.

**R15.** Where a visitor sets a rating (the film panel, the film pop-up and the log dialog), empty stars are outlines,
in `border-strong-01`, and in `border-strong-02` on the film pop-up's raised surface. In the pop-up the stars are drawn
at 40px in place of 48px, each still pressed over 48px. On a phone the pop-up's close button moves up, level with the
title. A signed-out visitor's stars are drawn at full strength, where they are at half today (`FilmRating`), too faint
for an outline.

**R16.** The contrast check (`contrast-checks.ts`) covers, in every palette and both modes: a gold icon on its circle
over the film panel and over the pop-up; an off icon on its circle there, at rest and under the pointer; a filter's text
on both its fills, over the page, and under the pointer; and a filter's gold edge, and a gold icon, on the page. Text
needs 4.5 to 1, and icons and edges 3 to 1. No color token is new.

### Text sizes

**R17.** The site supports text sizes from 12px to 24px. At each, from 320px to 1920px wide, no control or text runs
past the window, its dialog or its menu, no text lies over other text, and nothing is cut but by a limit the design sets
at every text size, such as a number of lines, with none added as the text grows. The limits today are on a film's title
on Home's large card, in Arrange and in Most anticipated; the tagline of Home's top film; a synopsis and a biography,
until opened; a character's name; a film's line on a person's page (`FilmCreditLine`); a review in History; a director
in search's suggestions; a review of over 280 characters under "Your log", until opened (`FilmLog`); the visitor's name
in the top bar; the site's own name there, which gives way to the controls and stays the link's name (`Wordmark`,
ADR-068); and the name of the page a wide window's back link goes to. If another is found, it stays too. Only the sort
menu's goes (R18). At 16px text the site also holds with WCAG's wider text spacing (1.4.12), at 200% page zoom in a
1280px window (1.4.4), and at 320px wide with nothing to scroll sideways but its rows of films and people (1.4.10).

All text follows the setting. Some is set in pixels today and stays small: the sign-in forms' (`FormField`, `Login`,
`Register`, `ForgotPassword`), the score chip on a film's page (`MovieUserScore`), a film's place number on its poster
(`OrderedMovieRow`), the Library's and the Watchlist's sort menu (`LibrarySortSelect`) and the credit on Home's top film
(`HeroCredit`). Each takes a size that is today's at 16px text. Where the pointer can't hover, a field's own text never
goes under 16px, since Safari zooms into a smaller one. The exceptions are the lines under a poster, whose fixed height
has to fit the narrowest one (ADR-061): the year, stars and compact score under a card (`MovieCard`), and a film's
caption on a person's page (`FilmCreditLine`).

**R18.** These break today inside that range, and are fixed as given:

| Where | At | What happens | Fix |
| --- | --- | --- | --- |
| Arrange's rows (`ArrangeFilm`) | 20px at 320px; 24px at 320px and 390px | A title is left 20px to 30px, or nothing, and runs over the next row | In a row too narrow for both, the title takes a line above the controls. Every row stays the same height, which `useDragOrder` measures once |
| The Library's Watched heading (`LibraryGrid`) | 20px and up on a phone | The sort menu runs off the right edge, and "Rated" with it at 320px and at 24px | The filters wrap. On a phone the sort menu has its own line at every text size, so its choice can be read |
| A card's touch menu (`MovieCardActions`) | 20px and up at 320px | "Log" is cut off | The four items wrap to two rows |
| The film pop-up's four marks (`FilmPanel`) | 24px at 320px | "Watched" and "Watchlist" are cut, and the labels meet | They wrap to two rows where the four don't fit |
| The log dialog (`EntryFormFields`) | 20px at 320px; 24px at 320px and 390px | "Rewatch", beside the date, is cut off, and at 24px and 320px so is "Clear", beside the stars | Rewatch drops under the date, and Clear stands over the stars (R22) |
| The log dialog's film, where it can be changed (`EntryForm`) | 20px at 320px; 24px at 320px and 390px | "Change", beside the title, runs off the edge | Change drops under the title where the two don't fit side by side |
| The buttons of "Discard your review?" and "Still saving your review" (`EntryDialogHost`) and "Delete this entry?" (`DeleteEntryConfirmation`) | 24px at 320px | "Keep editing" runs off the left edge, and with R23's room "Cancel" would too | The buttons wrap |
| The account menu (`AccountControl`) | 20px at 320px; 24px at 320px and 390px | "Sign out" runs off the edge | Checked again in the bottom bar's top row, which stops the page widening, and kept inside the window |
| Notices | 16px and up at 320px; 20px and up on any phone | They run off the left edge, and a button squeezes the text | R3 |
| Home's large card (`LargeFilmCard`) | 20px and up at every width; a very long title from 16px at 320px | The title's lines stay 28px or 38px apart while its letters grow, so at 24px they run into each other and the last is clipped. A long title loses its first lines | The lines' spacing and the card's height grow with the text: never under today's 260px, or 320px from `lg`, and 16.25rem or 20rem above that. A title past its line limit is cut at its end, never its start |
| The sort menu's text (`LibrarySortSelect`) | 12px and 14px at every width; 20px and up at 320px; WCAG's text spacing at nearly every width | Cut to "Date added: ne…" | The menu is as wide as its text needs |
| A logged film in History (`HistoryEntryRow`) | 20px and up at 320px | A long word in its title runs off the edge | The day takes a line of its own over the film where the two don't fit side by side, and a word still too long for the line breaks |
| A group's strip of up to eight posters in History (`HistoryChangesRow`) | 20px at 320px; 24px at 320px and 390px | It runs off the edge | The strip wraps |
| The Library's "Add a film" button | 24px at 320px | 15px off the edge | The heading's buttons wrap |
| The contact address on the legal pages | 20px and up at 320px; WCAG's text spacing at 320px | It runs off the edge, by up to 143px | It breaks where the line ends |
| Explore and Search (`MovieCollectionLayout`) | 20px at 1920px | Their width stops at 1400px while other pages grow with the text, so they show eight columns beside the Library's ten | The same width as the other pages (`pageContainerProps`), as ADR-061 asks |
| Register's alert after a refused sign-up (`FloatingAlertContainer`) | Every text size, in a window under 480px wide | It floats over the page, 480px wide whatever the window, so it runs off both edges, and at 390px and 320px its close button is off the screen. At 24px on a phone it reaches into the first field | It sits in the card above the form at every width, as Sign in's and "Forgot password?"'s do, and the form moves down for it. A word too long for the alert's line breaks |
| Sign in's alert with "Resend verification", after a sign-in with an address not yet verified (`FloatingAlert`) | From 17px text at 330px wide and under, to 24px at 460px and under | The button's words stay on one line and widen the text past its room. The message runs under the close button and, from 19px, past the alert's edge. From 21px the button runs off the narrowest windows, up to 370px wide at 24px | The text keeps to its column, the message breaks where it must, and the button's words wrap and it grows taller. Nothing lies under the close button or leaves the window. At 21px and up in a window under 375px wide the button can still pass the alert's edge, by up to 49px, which is left as it is |

**R19.** Every link and button outside running text is at least 24px tall at every text size, one in a list included.
Among those that aren't today:

- at every size, the footer's TMDB link, 18px like the logo in it, which keeps its size, and two links whose text is in
  pixels, the title of Home's top film (`HeroCredit`) and "Forgot password?";
- up to 16px, the footer's other links (`Footer`) and a film's title among History's changes (`HistoryChangeRow`);
- at 12px and 14px, the wide bar's links (`MainNavLinks`), the catalog's tabs (`CatalogWindowTabs`), "See all"
  (`FilmSection`), a film's link in Recently watched and in History's entries (`HistoryEntryRow`), a place number on a
  poster, "Explore films" on an empty list, signed-out Home's "Sign in" and a notice's close button (`renderToast`);
- at 12px, in a narrow window, the site's name in the top bar (`Wordmark`).

**R20.** The rest of the site is held to R17 as well. The page no reading covers yet is a person's page. It is measured
at 12, 16, 20 and 24px text, at 320px, 390px, 1280px and 1920px wide, and what breaks there or in R44's last reading is
fixed in the ways R18 uses: a row that wraps, a column that gives way, or a height that grows. A break that needs
another way is a question for the design, not for the build.

### Tap areas

**R21.** Where touch sizes apply, a small control keeps its look and takes a press over 48px each way, at every text
size. The extra area is an invisible layer on the control, one shared style beside `touchTarget`. It stops halfway to a
neighbor that is closer, and may reach further on one side than on another.

- `touchTarget` itself becomes 48px in place of 3rem, which is 36px at 12px text. The controls with a 3rem of their own
  change with it: the round back arrow on a film's or a person's page (`BackToCollectionLink`), the place number on a
  ranked card (`MovieCard`), and the round arrows at the edges of a row of films or people (`rowArrowProps`).
- The phone's bars keep their 3rem, and so does the back-to-top button below `lg`, which lines up with them once they
  fold.
- Two controls side by side get 48px each only if their centers are 48px apart, so the gap between them grows as the
  text shrinks.
- An item in a menu grows to 48px itself, since a menu cuts off what passes its edge. So does a choice in a list that
  opens, but for a film's row: "Retry" in "Add a film" and the last row of search's suggestions, the wide bar's
  included.
- Within its check, given below, it covers every button, link, checkbox and menu under 48px on the pages, in the pop-ups
  and in the notices, and Arrange's number fields. Among them are the sort menus, the Library's Liked and Rated, "See
  all", the catalog's tabs, "Arrange", "Add a film" and Arrange's "Done", an entry's edit and delete, the forms'
  buttons, the 404 page's buttons, the footer's links and controls, and a notice's buttons.
- It leaves out the controls R22 has rules for, the phone's bars' own, a card's hover bar and the action at its corner,
  which show only where the pointer can hover, Explore's filters, film titles in a list, links in running text, and the
  forms' text fields.
- **What its check takes in:** the small controls the task list's sweep finds with touch in the states of R44's last
  reading, the presses criterion 7 names, and the presses the task list names beside them. Those are the whole promise,
  as that reading's states are for R44: a small control outside them that is found while building is brought to the
  Owner, never met with a new rule.

**R22.** These have less room, or need a rule of their own. Each holds at every text size.

| Control | Rule |
| --- | --- |
| The log dialog's stars, 20px today with nothing between them | Drawn at 40px and pressed over 48px, on a line of their own. "Rating" and Clear share the line above. The five take 240px of the 256px the dialog has at 320px |
| The film panel's stars from `lg` up (`FilmPanel`), 32px today with nothing between them | Still drawn at 32px, each in a place of its own 40px across and 48px down, whose left half gives the half star. The five take 200px. The panel has 204px inside at 16px text and 196px at 24px, where they reach 2px into its padding on each side |
| Arrange's remove button and drag handle | Each takes 40px across and 48px down, with their centers never under 40px apart |
| "Forgot password?", 6px under its field | Its area grows downward |
| The log dialog's checkboxes and switch, 16px apart at 16px text | 36px down over their whole width, with their centers never under 36px apart |
| "Clear rating" in the film pop-up (`FilmRating`), which shows only where the pointer can hover | Its area stops at the pop-up's edge. In a 320px window it passes that edge by 12px today, and the pop-up slides sideways |
| "Sign out", a menu's only item | The item itself is 48px tall |

### Dialogs

**R23.** On a phone, the log dialog and the dialogs that discard a review (or say it is still saving), delete an entry,
verify an email address and reset a password have room around them:

- Each keeps 16px from the window's sides, and its own sides take 16px, so a 320px window leaves 256px for a form.
- Each is as tall as what it holds, and sits a little above the middle: the height left over is split two parts above to
  three below.
- One too tall for that stops 16px from the window's top and foot, and its form scrolls under its heading.
- While one is open its top edge stays where it was, whatever rows come and go inside, as when "Watched on" is turned
  off. It moves up only to keep clear of the window's foot.

From `md` up these dialogs keep their size and place. The page behind a dialog, Arrange's included, is blurred at every
width, as it is behind the email and password ones today (4px). Arrange still fills a phone (ADR-056). A phone's film
pop-up stays at the window's foot, and the page behind it isn't blurred.

**R24.** With the phone's on-screen keyboard open, the field being typed in and the dialog's Save can both be reached by
scrolling the dialog. This is checked by hand (R46).

### Loading, search and landmarks

**R25.** The Watchlist and the Library show the grid's loading cards (`GridSkeletonLoader`), named "Loading films" to a
screen reader, from the first moment, while the ranked list's first read is pending (`waitForFirstLoad` in
`LibraryGrid`) as well as while the grid's own is. The grid still waits for the ranked list, and the ranked row never
waits for the grid: read first, it shows above the loading cards.

This changes what is drawn before the ranked row, so the row's first draw is measured again, as its limit was set: from
Next Up's answer until a row of 100 films, with its films in view whole, and the grid of 20 under it are both drawn, the
grid's films having been read before Next Up answers; a production build in Chromium with the processor slowed four
times, on desktop-wsl with nothing else running; the median of five runs, each in a fresh browser context. It stays
within the 1,100ms it has now. The lists' new limit of 10 (§ 6) leaves a list already longer as it is, so a row of 100
can still be drawn. The script that measured it isn't in the repository, so it is written again.

**R26.** Below `lg`, where search opens from a button (`PhoneNavBar`), it opens with a short motion: the field grows
from the search button while the row's other controls fade, in the 240ms the phone's bars take to fold (`shellMotion`).
It closes at once. With reduced motion both are at once. The field has focus as soon as it opens, and the suggestions
and Escape behave as they do now (ADR-053).

**R27.** On a tablet the search field and its suggestions grow to 600px, where they stop at 300px today (`SearchField`).

**R28.** A search with no results has its own message in place of the one about filters (`GridEmptyState`):

- "No films match “{words}”." and under it "Check the spelling, or try fewer words.", then a "Search again" button.
- The button puts focus in the top bar's search with the failed words in it, ready to correct. Below `lg` it opens that
  search first, which today always opens empty (`PhoneNavBar` mounts a new `SearchField`).
- The quotation marks are curly here, in the page's heading (`routeConfigResolver`), in the suggestions' last row, and
  in the film pickers' "No films match".

Explore keeps a message about filters, in R43's words.

**R29.** Every page has one `main` landmark, around the page's content and outside the bars and the footer
(`BaseLayout`). The legal pages' own `main` (`LegalDocument`) becomes a plain box.

### Small flaws

**R30.** The rows of people on a film's page (`PeopleRow`, `PersonCard`):

- The row's arrow doesn't cover a face: the row leaves room for it beside the portraits.
- "Cinematography" breaks with a hyphen, "Cinematog-raphy". A person's card is never narrower than 5.75rem on a phone
  and 7rem from `md` up, nor than today's 92px and 112px (`peopleRowLayout`), which fits the word's first half at every
  text size. A card wide enough for the whole word would show two people across a phone, not three.
- Names and jobs wrap in full, and a character's name stays cut at two lines.

**R31.** The back-to-top button (`BackToTopButton`) never covers a card's menu button, nor the action at a card's
corner. At every width it stands in from the right edge of the page's content (`pageContainerProps`) by the menu
button's 48px and 8px more. That edge is not the window's: past 90rem, 1440px at 16px text, the content stops growing.
Its height, its motion and the rest of its place stay as the bottom bar sets them. With a mouse a card has no menu
button, but it can have an action at that corner (§ 6), so the button stands in there too.

**R32.** A card's touch menu lines up with its own poster: its left edge with the poster's left edge or, where there is
no room to the right, its right edge with the poster's right edge. Where it fits from neither, as a long title's can't
beside a middle poster, it moves only as far as staying in the window takes. It is wider than a phone's poster, so it
still covers a strip of the next film.

**R33.** A film's title in a History change stays beside its picture, under what was done to it, however long it is
(`HistoryChangeRow`). Today a longer one drops under the picture.

**R34.** In the log dialog, the stars stand clear of "Rating" (R22), in a row whose first star starts level with the
labels, and Rewatch is centered on the date's field, not level with its label. The review's box is four lines tall,
where it has two today, and grows with what is typed to ten lines, then scrolls.

**R35.** Sign in and Register (`Login`, `Register`) show their headings, "Sign in" and "Create an account", inside their
cards, in the style of the password reset card's heading (`ForgotPassword`). Each stays the page's one `h1`.

**R36.** Recently watched on Home (`RecentlyWatched`) has two columns from `md` up, newest first, read across.

**R37.** Most anticipated on Home (`ReleaseCalendar`) has two columns of weeks on a tablet, in order, read across.

**R38.** On Home from `lg` up, the space between the greeting and "Your watchlist" goes from 51px to 35px, by dropping
the greeting's own margin.

**R39.** The footer's (`Footer`) lines of plain text take the normal weight of its links in place of light. Its rows
take the page's own side padding, where on a phone the TMDB line runs from one edge of the window to the other. Its
colors stay: a darker one would fade the text further in a dark palette.

**R40.** The 404 message (`NotFound`) breaks into lines of even length, so no word stands alone on its last line.

**R41.** The sign-in forms work with a password manager and a phone's keyboard. Each field of Sign in, Register, "Forgot
password?" and the password dialog says what it holds (`autocomplete`: `username`, `email`, `current-password` or
`new-password`), which none does today, and a phone doesn't capitalize or correct a username or an email address.

**R42.** A page that fails says so in the notices' voice and offers a way on. For a film's page (`MovieDetail`),
"Couldn't load this film." with a "Try again" button that reads it again, in place of "Error Loading Movie" over the
error's own text; and "Film not found" for a film that isn't there. A person's page says the same of a person
(`PersonPage`). The Back link stays. Explore and Search (`GridErrorState`) say "Couldn't load these films.", as Home
does (`FilmSection`), in place of the error's own text, and their "Retry" becomes "Try again".

**R43.** The pages, dialogs and notices use one set of words:

- **"Sign in", "sign out" and "create account",** in place of "login", "log in", "logging in", "logged in", "logged
  out" and "register". So the buttons under R35's headings read "Sign in" and "Create account".
- **Sentence case** for every label, heading and button: "Email address", "Remember me", "New password", "Page not
  found", "Access denied", "Go back", "Search results for". The names of pages and lists keep their capitals.
- **"Film",** not "movie": in Explore's messages, "No films match your filters." over "Try fewer or different filters."
- The legal pages keep their words, and so do Explore's filters, TMDB's genre "TV Movie" and every page's address.

### Checks and documents

**R44.** A check of a text size sets the browser's own default, since breakpoints follow it and a size set on the page
doesn't move them.

- **Kept in the repository,** in Chromium: browser specs for each row of R18's table at a size and width where it broke;
  R19's height at 12px; R21's and R22's areas at 12px and 16px; R23's dialogs at 16px and 24px; and the newest of
  several notices in the five windows criterion 2 names, at 16px and 24px. The way from a dialog to a notice and back
  (R7 to R9) also runs in WebKit and Firefox before the change merges.
- **Once, at the end:** every page and pop-up at each size and width criterion 5 names, a new account's empty pages
  included, with a script that lists what leaves the window, is cut, is under 24px, unrounded and with links in lists
  counted, or has the same text size at 16px and 24px, and that fails on a page that drew nothing. Its result is
  recorded. The tablet's film pop-up shows only between `md` and `lg`, so it is read at 50rem wide at each size: 600px,
  800px, 1000px and 1200px.
- **What that reading takes in:** each page and pop-up with its reads answered and no form sent, and the further states
  these requirements describe: a page with nothing to show (a new account's lists, and filters or a search that match
  nothing), a page that failed or wasn't found (R42), each state of R23's dialogs, a form with its fields' errors
  showing, Register's alert and Sign in's with "Resend verification" (R18), and the notices. Each is read at the widths
  that show it, with what its controls open. The task list names each state, and those states with what they open are
  the whole promise, as criterion 2's five windows are for the notices: one outside them that is found broken while
  building is brought to the Owner, never met with a new rule.

**R45.** The records and references say what is now true:

- ADR-071, ADR-072 and ADR-073 are written (§ 8), and each record they replace in part says so on its status line. The
  changes in § 6 edit some of those lines too, so they are written from a `main` that has those merges.
- ADR-056 gets a dated correction. It says the grid waits for the ranked list "so the two appear together", but only the
  grid waits (R25).
- The strategies for component styling, color tokens, layout tokens and testing, `TECHNICAL-OVERVIEW.md` and
  `QUICK-REFERENCE.md` describe the marks, filters, stars, notices, dialogs, tap areas and text sizes as built.
- The roadmap lists page titles and link previews apart from this work, as work still due before launch, and the icon
  with them unless the wordmark and logo work has delivered it.

**R46.** By hand, on an iPhone, with each result recorded:

- Typing a long review in the log dialog with the on-screen keyboard open (R24).
- Creating an account and signing in, with the phone's password manager offered at each step (R41).
- With VoiceOver: a notice raised in Arrange and in the film pop-up, and the way to its button and back; the marks'
  names and states; the loading Watchlist; and a search with no results.

A failure is fixed here if a requirement covers it, and is otherwise a question for the design.

**R47.** Once the changes in § 6 have merged, what they leave is read again before it is built on: the narrow top row at
20px and up, where "Sign in" or the account button ran off the old one and both are expected to fit; the pages for
people (R20); a card's touch menu, for R32, and for its rows and words with "Add to Next Up" in it; the film
panel and both pop-ups with that work's button under the marks; and a full list's words, after a press and after an
Undo, with lists of 10 films.

## 5. Non-Goals

- **Explore's filters** on phones, tablets and short screens, their cut-off genre and their panel's alignment. They are
  a design of their own, which builds on the bottom bar. R17, R19 and R21 leave out that row and its panel.
- **Page titles, the site's description and its link preview,** and a new icon, wordmark and logo. They are separate
  work, still due before launch. A film's own link preview follows launch.
- **The badge a card's poster shows after a mark,** its words and its timing (ADR-074).
- **32px text,** which follows launch, and **following a phone's own text size:** with iOS's Larger Text turned up, the
  site's text in Safari doesn't change, so there is nothing to fix.
- **A field's keyboard focus border,** and a full-screen search on phones.
- **A layout of the sign-in pages' alert for the narrowest columns.** With R18's fix its message can break every few
  letters at the largest text on the narrowest phones. It follows launch.
- **Loading cards for the film page,** a button that shows a password, and a line on a signed-out phone's first screen
  that says what the site is. They follow launch.
- **A film's title in its notice.** Three quick removals do show the same line three times, but a title would take the
  one short line R1 asks for. "Undo" names its film to a screen reader (R2).
- **Which part of a film's still shows,** in Home's large card and on the film page (ADR-064).
- **The space between Cast and Crew** on a film's page. At 390px it is the 32px other sections have on 11 of 14 films
  read, and on the rest a longer name further along the row adds to it.
- **The bottom bar itself,** where it puts notices below `lg` but for R5's short window, and how the two bars fold.
- **Cutting a synopsis between words.** The browser places its ellipsis (`lineClamp`), and choosing the word would take
  a script that measures the text on every page that shows one.
- **Which presses show a notice, what its button does,** and moving focus to a notice by mouse or touch.

## 6. Technical Considerations

**What the other changes provide.** Each is an expected contract, checked again once it is on `main` (R47). The pages
for people merged on 2026-12-22 (#369) and "Add to Next Up" on 2026-12-23 (#371); the rest are still to merge:

- **The bottom bar.** Below `lg`, five page links in a floating bar at the window's foot, and a top row with the
  wordmark, search, Log and the account control that fits at every supported text size. Notices rest 12px above the bar,
  or above the back-to-top button. Below `lg` that button is 3rem square, 48px at 16px text; it is 24px from the right.
  On a phone the bars fold away on scroll.
- **The pages for people.** A page for each person with a row of role filters, and film pages whose people are links.
- **The wordmark and logo.** A footer without the credit for today's stock image, and contrast checks for the new
  wordmark. It starts once the bottom bar has merged.

**What waits for what.** In the source files the other branches change few of the first group's, and other lines in
each: #367 changes `useAuth`, which holds some of R43's words, and the bottom bar changes `LibraryFilms` and `Watchlist`.
In the browser specs they meet: the bottom bar rewrites the lines of `phone-width.spec.ts` that R43's words change, and
those are settled as the bar merges. The notices' words (R1, R2) are in `saveFeedback` and `useUserMovieState`, which
"Add to Next Up" changes, and in `apiClient`, `useMovieEntries`, `EntryForm` and `entryDialogFeedback`, which it leaves
alone. They change together, so all of them wait for it.

| When | Requirements |
| --- | --- |
| At once | R14 but for a person's page; R17's text in pixels; R18's rows but those named below and the one for notices; R19 but for what is named below; R22's log dialog, Arrange and "Forgot password?"; R23 to R25; R33 to R37; R40; R41; R42's Explore and Search; R43 but for the film and person pages |
| After "Add to Next Up" and the lists of 10 films | R1, R2 and R4 (the words and times); R18's touch menu; R32 |
| After the bottom bar | R3 and R5 to R9 (`toaster.tsx`); R10 to R13; R15; R18's film pop-up, Explore and account menu; R19's wide bar links, "See all" and close button; R22's film panel, "Clear rating" and "Sign out"; R26 to R29; R31; R38 |
| After the pages for people | R14's roles on a person's page; R18's legal pages; R21's row arrows; R30; R42 and R43's film and person pages |
| After the wordmark and logo, which follow the bottom bar | R16; R19's footer links and the site's name; R39 |
| After all of them | The rest of R21 |
| As each merges | R47's readings, before what builds on it |
| At the end | The rest of R17; R20 and R44 to R46 |

Every row from "After the bottom bar" down also comes after the row for "Add to Next Up": what they hold builds on the
notices' words, or on that work's button and corner action. R47's readings keep their own row: each comes before what
builds on its merge, the reading of "Add to Next Up" before everything in its row.

"Add to Next Up" on poster cards and on the film panel, for a signed-in visitor, and a limit of 10 films in Next Up and
in Favorites, merged on 2026-12-23 (#371), before the notices here are built. That work changes `saveFeedback` and
`useUserMovieState`, and it owns a full list's words after a press (R2) and its own notice's (R1). A poster card gains
the action at its corner with a mouse and as an item under the marks in its touch menu. A Favorites card keeps its
corner for "Remove from Favorites" and has both items in its touch menu. Home's large card has no controls (ADR-075). No
button, item or tooltip names the watchlist: the notice says it once, after the press. The film panel and both pop-ups
gain a full-width outline button, "Add to Next Up" or "Move out of Next Up", on a row of its own between the marks and
the stars; its words wrap at larger text. It takes neither R11's circles nor R14's colors, and R18's two rows of marks
leave it that row. A list already over ten keeps its films and takes no more.

**Libraries.** Three behaviors have to be written over what `@zag-js/toast` does by itself (`toast-group.machine`). It
sends focus to another notice as one is dismissed, and to the last control used as focus leaves the notices (R9). Its
own limit (`max` in `createToastStore`) holds the newest notice back, where R5 lets the oldest go; the stack's height is
already measured (`useToastsHeight`). `@zag-js/dialog` traps focus (`trapFocus`), which R7 opens to the notices alone.
One package is declared and none is installed: `@zag-js/focus-trap`, which Chakra already brings and the trial held
the dialog and its notices with, goes in `package.json` at the version Chakra resolves.

**What was measured.** The breaks in R18 and the small controls behind R21 and R22 were read on the site's own pages and
components in Chromium, at 12, 14, 16, 20 and 24px text. Signed-out Home, Coming soon, In theaters, an empty Explore,
the legal pages and a new account's four pages were read apart, at 320px, 390px and 820px: only the legal pages' address
breaks. R7 to R9 were tried with the site's own notices beside a stand-in for Arrange, at 390px and 1280px, in Chromium
only, but for R8's single Tab to a removal's notice, which is new. R23's dialogs, the password one with its form showing
and the email one waiting, done and failed, were measured, with R23's sizes laid over the site's own, at 12, 16, 20 and
24px in windows of 320×640, 360×780, 390×844 and 844×390, with their buttons wrapping: each kept 16px from the window's
top and foot, every control could be reached by scrolling, and nothing passed a dialog's edge but the log dialog's
"Change", which R18 moves. R18's large card was tried at 12, 16, 20 and 24px, and a title of three lines at 16px shows
whole at each. R12's fills were computed in all five palettes and both modes: an off icon on 12% has at least 7.2 to 1.
For the looks R11, R14 and R15 describe, the lowest contrasts are 7.3 to 1 for text, 3.4 to 1 for an icon on its circle,
3.0 to 1 for a star's outline and 5.8 to 1 for a filter's edge.

**What the late checks can change.** Three things couldn't be tried before the build:

- R7 to R9 in WebKit and Firefox, and R8's single Tab in Chromium too. If one of them can't hold, D10 reopens for that
  browser. Until then it would do as it does today: the notice is announced, and its button is reached once the dialog
  closes.
- The same way in and back with VoiceOver. If the moves of focus get in its way, D10 reopens.
- A phone's on-screen keyboard over the log dialog. If it hides the field or Save, the dialog takes its height from the
  part of the window the keyboard leaves, as search's suggestions do (`visualViewport` in `SearchField`).

**No stored state,** and the API changes only in the words of the six refusals R2 gives, so the privacy policy and
terms don't change.

**Size.** About 5,500 to 7,500 changed lines, in one pull request. It stays one piece of work: its parts change the same
components and are checked together at each text size, and it is under what one review of the whole can hold.

## 7. Design Considerations

- **Colors, type and spacing** come from semantic tokens in both color modes. The sizes named here are the design's own.
- **Motion.** The only new motion is R26's. Marks on the film page don't animate.
- **Accessibility.** WCAG asks 24px for a target (2.5.8, AA) and 44px at its strictest (2.5.5, AAA); 48px is this
  project's own floor. R41 is WCAG's 1.3.5 (AA). WCAG names no range of default text sizes; 12px to 24px is this
  project's own.
- **An automated accessibility scan** of the pages and pop-ups, on a phone and on a desktop, light and dark, found no
  WCAG failure, and one gap in good practice, which R29 closes.

## 8. Design Decisions

- **D1: 12px to 24px text** (R17 to R20), over 16px alone, and over 32px now, which waits until after launch. Each break
  is fixed where it is, over setting text in pixels, which ignores the visitor's setting, and over turning every pixel
  width into `rem`, which leaves a phone one column of films at 24px. Text set in pixels is given a size that follows
  the setting, over leaving small what a visitor asked to be larger. Home's large card grows with the text, over keeping
  its height, which would cut an ordinary title at 24px. _ADR:_ ADR-072.
- **D2: Watched keeps its eye when it can't be turned off** (R10), over the padlock, which doesn't say why it is there.
  _ADR:_ ADR-071.
- **D3: the small flaws are fixed one by one** (R27, R28, R30 to R43). The review's box shows four lines, since two hide
  most of what is being written, and stops at ten, so Save stays near. _ADR:_ `none`, tactical. The width of Explore and
  Search (R18) is covered by ADR-061. The Library's sort on a line of its own on a phone is in ADR-072.
- **D4: notices rest at the window's foot in a wide window** (R6), over room kept for a footer that isn't there. _ADR:_
  `none`, tactical.
- **D5: the grid's own loading cards** (R25), over a blank page or a second look for loading. _ADR:_ `none`, tactical.
- **D6: search opens with a motion and closes at once** (R26), so a visitor sees where the field came from and never
  waits to leave it. _ADR:_ `none`, tactical.
- **D7: one `main` on every page** (R29). _ADR:_ `none`, tactical.
- **D8: one short line, the press and then what else changed** (R1 to R3), over a title and a sentence for each effect,
  which is complete and long, and over the title alone, which hides that a rating also took the film off the watchlist.
  _ADR:_ ADR-073.
- **D9: the time follows the button, and notices share half the window** (R4, R5). With text this short, what needs the
  time is the button. Over keeping a notice with a button until it is closed, which every visitor who ignores it would
  have to do. At 16px text the fourth film removed in Arrange within 8 seconds would push the oldest off a phone held
  sideways. _ADR:_ ADR-073.
- **D10: the dialog lets the keyboard into the notices** (R7 to R9), one rule for both dialogs. Over the library's
  shortcut, Alt+T, which doesn't leave an open dialog and which nothing on the page mentions. Over moving the notices
  into the dialog, which rebuilds each one, its timer included. Over a line with Undo inside Arrange, which needs rules
  of its own for quick removals and full lists, and doesn't fit a 320px phone at 20px text. A second press can't stand
  in for the button: a film removed in Arrange has no row left to press, and elsewhere it reverses a mark only while
  nothing else was pressed on that film since, within two minutes (`MarkMemory`, ADR-055). After a removal, focus stays
  on the next film, over moving it to Undo, where a second press meant for the next film would undo the last one. _ADR:_
  ADR-073.
- **D11: gold on, quiet off** (R11, R13 to R16). Over gold alone with the off tile as it is, which stays the bolder one.
  Over square gold tiles, which are bulky and tight against each other. Over the same circles on a card's hover bar,
  which would have to grow for them, and where a gold icon alone has more contrast: 5.8 to 1 against 3.8. The pop-up's
  stars go from 48px to 40px to balance the marks above them, and keep their 48px press. A filter's edge is there
  because the pale fill alone hardly differs from the page. _ADR:_ ADR-071.
- **D12: a small control keeps its look and takes a larger press** (R21, R22), over drawing every control 48px on touch,
  which makes a sort menu or a row of filters heavy. The film panel's stars take 40px across, over a wider poster
  column, since five of 48px don't fit beside each other in it. _ADR:_ ADR-072, with the text sizes it holds at.
- **D13: room around a phone's dialogs** (R23), over filling the screen. Its top edge holds while it is open, since
  centering it again with each row that comes or goes would move the control just pressed. _ADR:_ `none`, tactical: no
  record sets these dialogs' size.
- **D14: only what is off answers the pointer** (R12), as a selected button does today. Over keeping the subtle button's
  hover color (`secondary-hover`), on which a text-colored icon falls to 1.6 to 1 in dark Material. Over deepening the
  gold, which takes its icon from 3.4 to 1 down to 3.0. _ADR:_ ADR-071.
- **D15: back to top moves in at every width** (R31), over narrow windows alone, where a menu button would still be
  covered on a large tablet held sideways, and over touch windows alone, since cards gain an action at the same
  corner for a mouse (§ 6). One rule replaces two. _ADR:_ `none`, tactical.

**The ADRs this work delivers:**

- **ADR-071, how a film's marks look on and off** (D2, D11, D14). It supersedes in part ADR-061 (the lock icon, and the
  touch menu's one row of marks, which wraps to two at large text), ADR-060 (the pop-up's 48px stars, and its 48px
  "Clear rating" where the edge is nearer), ADR-042 (gold for star icons only, which ADR-061 has replaced on cards
  alone) and ADR-012 (the colors of a subtle button that can be selected).
- **ADR-072, the text sizes the site supports, and its tap areas** (D1, D12, and D3's sort line). It supersedes in part
  ADR-056 (the grid's heading and count on its sort line) and ADR-062 (the large card's fixed height).
- **ADR-073, what a notice says, how long it stays and how the keyboard reaches it** (D8 to D10). It supersedes in part
  ADR-048 (a description of every further effect), ADR-054 (naming each list a save takes a film out of) and ADR-068 (a
  notice's place, in a window too short for it). ADR-076 replaces another part of ADR-068, whose status line names both.
  ADR-055's rules for when a notice shows and what it offers stand, and so does the notice with Undo that ADR-054 asks
  for.
- **ADR-075,** the "Add to Next Up" work's own record, replaces other parts of ADR-054 and ADR-061, whose status lines
  name both records. The amendment's other choices need no record of their own: the declared package is part of how
  ADR-073's keyboard path is built and is noted there, and a full list's words after a press are ADR-075's.

## 9. Success Criteria

### Implemented

1. **What notices say.** Component tests show each of R2's examples, each kind of failure and each word for what else
   changed. At 16px text from 360px wide, a notice's text takes at most two lines for a press with one further effect or
   none, and three for anything longer, or for one that ends in advice or the server's reason. (R1 to R3)
2. **Notices fit.** At 12, 16, 20 and 24px text, the newest notice shows whole in windows of 320×640, 390×844, 844×390,
   1280×800 and 1920×1080, however many arrive, and none runs past the window's side from 320px to 1920px wide. One with
   a button and an error each stay 8 seconds and any other 4, counted as R4 says, and a film's failed Undo stays until
   it is closed. (R3 to R6)
3. **Undo by keyboard.** In Arrange, at 390px and 1280px, and in the film pop-up at 390px, an Undo is reached and
   pressed by keyboard with the dialog still open, and focus then returns to the control it came from. In Arrange, two
   presses of Enter, the second once the first film's row has gone, remove two films, and Tab then reaches the second
   one's Undo while its notice still shows. Escape in a notice leaves the dialog open. It passes in Chromium, WebKit and
   Firefox, and with a list that is slow to read again. (R7 to R9)
4. **On stands out.** The contrast check passes R16's pairs in all ten palettes and modes. In each, a mark or a filter
   that is off has no fill stronger than 6% of the text color at rest, and one that is on is gold. No padlock is left on
   a film's marks, the film pop-up's button shows its marks in gold, and a signed-out visitor's stars are at full
   strength. (R10 to R16)
5. **Every text size.** At 12, 16, 20 and 24px text, at 320px, 390px, 1280px and 1920px wide, each row of R18's table
   holds, every link and button outside running text is at least 24px tall, all text but R17's exceptions is larger at
   24px than at 16px, and the pages R20 names pass the same readings, on a `main` that has the changes in § 6. (R17 to
   R20, R44, R47)
6. **Text spacing and zoom.** With WCAG's text spacing at 16px, and at 200% zoom of a 1280px window, nothing R17 covers
   runs off or is cut. (R17)
7. **A finger's press.** At each of those text sizes at 390px and 320px, with touch, a press 23px from the center of
   each kind of control R21 covers, up, down, left and right, reaches that control, or its nearer neighbor past the
   halfway line. Each control in R22 takes a press over the size given there. The film panel's stars, both halves of
   each, are pressed at 1600px, a row's arrows at 1180px, and "Clear rating" on a rated film with a mouse at 320px,
   where nothing in the pop-up passes its edge. (R21, R22)
8. **Dialogs.** At each of those text sizes at 320×640 and 390×844, each dialog R23 names, in each of its states, keeps
   16px from the window's sides, top and foot, nothing passes its edge, every control in it can be reached by scrolling,
   one that fits is no taller than what it holds, and none moves its top edge as what it holds changes, as when
   "Watched on" is turned off or a password is sent, except to keep clear of the window's foot. (R23)
9. **Loading.** With the ranked list's first read held, the Watchlist and the Library show "Loading films" and the
   loading cards. With the grid's read held in its place, the ranked row shows above the loading cards. The ranked row's
   first draw, measured as R25 says, is within 1,100ms. (R25)
10. **Search.** At 390px and 820px, search opens with its motion and with focus in the field, and at once with reduced
    motion. At 820px the field is 600px wide. A search with no results shows its own message, and "Search again" puts
    focus in the field with the words in it, at 390px, 820px and 1280px. (R26 to R28)
11. **Landmarks and scans.** Every page has exactly one `main`, and the browser specs' accessibility scans pass with no
    new exception. (R29)
12. **The small flaws.** At the widths each was seen at, and for R31 at 1600px with touch as well, none of the flaws R30
    to R43 describe shows, each shown by a browser or component test or by a before and after picture. (R30 to R43)
13. **By hand.** R46's list is done on an iPhone and each result recorded. (R24, R41, R46)
14. **Documents.** ADR-071 to ADR-073 are accepted, the status lines of ADR-012, 042, 048, 054, 056, 060, 061, 062 and
    068 name what is replaced, and a search of the current strategies and references finds no passage describing the
    padlock, the tiles, a notice's description of each effect or the footer's room under a notice. (R45)

### Proven live

15. **On staging after the merge,** on a phone and at 1280px: a film marked Watched from Next Up shows the short notice,
    and its Undo puts the film back; the log dialog has room around it on a phone; and with the browser's text size at
    24px, Home, a film's page and the Library hold.

## 10. Open Questions

None.

## Amendments

- **2026-12-22:** "Add to Next Up" with lists of 10 films is now being built and merges before this work's notices. The
  Owner shortened a full list's notice, and that work owns its words after a press. R2's full-list words and failures
  table, R47's readings, the Related Work list and § 6's order and its paragraphs on that work follow. Every card gains
  an action at its corner, so back to top stands in at every width (R31, D15). R25 says why its row stays at 100 films,
  R43 names "logging in", and R45's roadmap line allows for the icon arriving with the wordmark. § 6 also declares
  `@zag-js/focus-trap`, which Chakra already installs: R7's trap needs it, and the frontend imports no package it
  doesn't declare. § 8 says where ADR-075 meets this work's records. The pages for people merged the same day (#369),
  and Related Work and § 6 say so. That evening the Owner took the watchlist off the "Add to Next Up" buttons, so its
  notice names it once: R1 gains that exception, R2 the words, and § 6 says whose they are.
- **2026-12-23:** The task list's review found the last reading without an end: each look added states to it. R44 now
  says what the reading takes in and that the set is closed, and reads the tablet's film pop-up at a width that shows
  it. R18 gains a row for Register's alert, which leaves a phone's window and moves into its card, where a word too long
  for its line breaks. R1 no longer calls its exception the one notice that names both lists: it and R2 now name the
  "Add to Next Up" that put the film on both lists, and R2 gives the words of that press's Undo. R21 says a choice in a
  list that opens grows as a menu's item does, which the Owner had decided for search's last row. "Add to Next Up"
  merged that day (#371): Related Work and § 6 say so, and § 6 gives its button and its cards' corners as merged, with a
  Favorites card's corner and Home's large card left out; R31, R47 and D15 no longer say every card has that action. § 6
  gives back to top's size as 3rem below `lg`. A third review of the task list found three edges unstated, and the Owner
  settled each: R21 leaves out the action at a card's corner with the hover bar, R11 makes a mark's button as tall as
  its circle and label need, in place of the size it has today, and R8 says the notices follow where the film's control
  is the dialog's last. R18 gains a row for Sign in's alert with "Resend verification": its text keeps to its column and
  its button's words wrap, and the button still passes the alert's edge at the largest text on the narrowest phones,
  which is left as it is; § 5 names a layout of that alert for narrow columns as following launch. R44's reading takes
  that alert in. R21 now says where its check ends, as R44 does for the reading, and covers every small control within
  that check: every look had found one more control its lists missed. A fourth review found two more, and the Owner
  settled each: R2 gives the server's three sentences for a refused Watched, shortened and with their periods so the
  longest takes three lines at 360px, the one backend change in this work; and R7 says the notices a dialog reaches are
  those at the window's foot.
- **2026-12-23, after #375 merged:** An edited log now sends only what changed, and brings words this document didn't
  have. The Owner settled both. A refused edit gives the server's reason, so R2 gives three more of its sentences,
  shortened: a second backend file, and § 6 counts six refusals. The notice that a review was changed elsewhere keeps
  its words and joins R2's failures. "Still saving your review", which the dialog that discards a review can now ask,
  joins R18's row for its buttons and R23's dialogs, and so R44's reading. Wording only, so no independent review.
- **2026-12-29:** The code review found a failed save's notice over the log dialog's Save, which that notice asks a
  visitor to press again. R6 keeps the notices clear of it, in the way they already clear the film pop-up. One clause,
  so no independent review.
