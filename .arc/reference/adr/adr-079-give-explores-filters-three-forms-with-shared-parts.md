# ADR-079: Give Explore's Filters Three Forms with Shared Parts

## Status

Accepted (2026-12-31)

## Context

Explore's filters were a row of menus with a panel under it. The row held one genre and one span of years. Ratings, a
second genre, certifications and the language were in the panel, so a link could filter the films by something the row
didn't show. The panel pushed the films down, kept its own rules for opening and closing, and remembered being closed.
Years and ratings were typed, so on a phone a keyboard covered the films, and a half-typed value had to be kept or
dropped.

A phone has room for one thing at a time. A phone held sideways has little between its bars. A tablet has room beside a
control, but not for every control with its value. A wide window has room for all of them in one line.

### Alternatives considered

Where the filters open:

- **The panel laid out again at every width.** On a phone held sideways, two bars leave it no room. In a wide window it
  still needs rules for when it opens by itself, when a scroll closes it and what it remembers.
- **A full screen on a phone.** It is the same as a sheet in a short window, and in a tall one it hides the films.
- **On a tablet, a sheet, or the row wrapped to two lines.** The sheet opens far from its button
  ([ADR-060](adr-060-lay-out-the-film-page-around-a-still-a-credit-line-and-people-rows.md) chose a menu there for the
  same reason). Two lines make the bar twice as deep on every visit.
- **A pop-up with a pointer to its control.** It still reads as two things.
- **A sheet, a pop-up and a row, made of the same parts (chosen).**

What they hold:

- **Every choice showing at once in the sheet.** It is twice as tall at 390px wide, and still hides the genres past the
  first eight. Genres in a strip that scrolls sideways show three or four of 19, and a chosen one can be out of sight.
- **Typed years and ratings.** They allow a rating in tenths, and bring back the keyboard, the half-typed value and the
  range that runs backwards. Safari also scrolls the page to a focused field.
- **A button that applies several changes together.** A visitor could back out of them, but each filter would hold a
  value not yet applied, and leaving any other way would lose it.
- **Languages in a list box.** It is one stop for Tab, with typing to a name, but needs rules of its own for "Any", for
  scrolling inside the sheet, for Space and for Escape.
- **"Custom" for a value in a link that the filters don't have.** It hides what is filtering the films.

## Decision

**The window decides the form, as it decides the shell's.** From 64rem wide, each filter has its own control in the bar,
with a pop-up joined to it. Below that, a window under 48rem wide or under 30rem tall has a Filters button that opens a
sheet, and any other has the same button with a pop-up joined to it. The sheet and that pop-up hold one row for each
filter, with one open at a time. All three draw the same choices and say a filter's value in the same words.

**A pop-up is drawn inside the bar.** It shares its control's surface and outline. The bar is a layer of its own, so a
pop-up drawn outside it would lie over the control it has to join. Inside, it also moves with the bar, and Tab goes on
from it to the next control. An open pop-up keeps the bar in view through a scroll.

**A window that changes form closes what is open** before the new form is drawn. Focus that was inside goes to the new
form's first control, and focus elsewhere stays.

**Years and ratings are picked, and every choice applies at once.** From and To each offer only what doesn't pass the
other, and a quick pick sets a whole range. No key changes a closed list: typing opens it at the match, and Enter
applies it. Genres and certifications are checkboxes, and the rest are buttons that say whether they are pressed, each a
stop for Tab. A choice that is on has the gold fill and edge of a film's mark
([ADR-071](adr-071-turn-a-films-marks-gold-when-they-are-on.md)).

**Explore reads its addresses strictly.** It keeps the values its filters can hold, rounds a rating to a tenth, puts a
backwards range in order and drops an end outside the bounds. The controls, the title and the first request use what is
left, and the address is corrected in place. Search reads its addresses as before.

**On an iPhone, the page is read and moved while it is pinned.** The dialogs' library fixes the page's body in place
behind an open sheet, and the window then reports that it is at the top. The grid takes its place from the body instead,
so the films stay drawn. A changed filter moves the pinned page to its top, and moves the window there again once the
library has let go of it.

**Nothing of the panel stays:** not its state, its stored key, or what the bars did for it.

This supersedes [ADR-065](adr-065-put-marquees-pale-cream-on-the-page-and-fill-fields.md) in part: the fills and borders
of the genre boxes and the certification chips. Its light layers and its fill for each surface's fields stand, and
`field-03` now fills From and To.

It supersedes [ADR-068](adr-068-navigate-phones-and-tablets-from-a-bottom-bar-that-folds.md) in part: a focused year or
rating field holding the bars open, a fold closing the advanced filters and dropping an unapplied edit, and the bottom
bar's links going inert under them. The bars and their fold stand.

## Consequences

### Positive

- In a wide window, everything that filters the films shows without opening anything.
- Opening the filters never moves the films, and on a phone no keyboard covers them.
- A link's filters, the controls, the title and the request agree.
- A new filter is one set of choices and one way to say its value, and appears in all three forms.

### Negative

- On a phone and a tablet, each filter takes a tap to open.
- Reaching the last language by keyboard can take 24 presses of Tab.
- Ratings go by halves. A finer one can come only from a link.
- Several changes read several lists, one for each.
- A window that changes form closes what a visitor had open.
- A list that opens upwards in a short window needs the whole bar in front of the top bar while it is open.
- What an iPhone shows behind the sheet depends on how the dialogs' library pins the page, so an update to it can undo
  this. A browser check on an emulated iPhone covers it.
