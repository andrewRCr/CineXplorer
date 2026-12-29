# ADR-073: Say What a Press Did in One Line, and Let the Keyboard Reach It

## Status

Accepted (2026-12-26)

Supersedes [ADR-048](adr-048-expose-film-tracking-through-shared-controls.md) in part (a description of every further
effect), [ADR-054](adr-054-order-next-up-and-favorites-on-the-film-record.md) in part (naming each list a save takes a
film out of) and [ADR-068](adr-068-navigate-phones-and-tablets-from-a-bottom-bar-that-folds.md) in part (a notice's
place, in a window too short for it).

## Context

One press on a film can change several things: a first rating also marks it watched and takes it off the watchlist and
out of Next Up. The notice named each effect in a sentence of its own, so the longest filled a phone's width over three
or four lines. A notice had a least width, and ran past the side of a small phone at large text. Several could fill a
phone held sideways.

Most notices carry Undo, and two dialogs stay open while a press inside them raises one: Arrange, and the film pop-up
on a phone. Each holds keyboard focus. The notice was announced and out of reach: it had gone, or had moved on, by the
time a visitor closed the dialog. A film removed in Arrange has no row left to press again.

### Alternatives considered

- **What a notice says.** A title and a sentence for each effect is complete and long. The press alone is short, but
  hides that a rating also took the film off the watchlist. The press, then the other effects in as few words as they
  take (chosen), says both in a line or two.
- **How long it stays.** Keeping a notice with a button until it is closed gives everyone time, and makes every visitor
  who ignores it close it. Text this short is soon read, so what needs the time is the button (chosen).
- **What gives way when several show.** The library's own limit holds back the newest, the one the visitor just asked
  for. Letting the oldest leave (chosen) keeps the newest whole.
- **How the keyboard reaches a notice from a dialog.**
    - The library's shortcut, Alt+T, doesn't leave an open dialog, and nothing on the page mentions it.
    - Drawing the notices inside the dialog builds each one again, its timer included.
    - A line with Undo inside Arrange needs rules of its own for quick removals and full lists, and doesn't fit the
      smallest phones at large text.
    - Letting Tab go from the dialog to the notices and back (chosen) is one rule for both dialogs.
- **Where focus goes after a removal in Arrange.** On Undo, a second press meant for the next film would undo the last
  one. On the next film (chosen), several can be removed in a row.

## Decision

**A notice is one short line:** what the press did, in bold, then what else changed. An effect that plainly follows
from another isn't repeated. A failure says what failed, then what to do or the server's reason. The words come from
one place for each kind of save. [ADR-055](adr-055-reverse-a-films-last-mark-on-the-server.md)'s rules for when a
notice shows and what it offers stand, and so does the notice with Undo that ADR-054 asks for. To a screen reader,
"Undo" also names its film, since several can show at once.

**It stays 8 seconds with a button or an error, and 4 without.** The time stops while the pointer or the focus is in
the notices, and while the page is hidden. A failed Undo's notice stays until it is closed, but for
a log that can't be deleted and a Watched the server refuses to turn off, which are errors like any other.

**It is as wide as the window allows, up to 24rem.** "Undo" stands beside the text while the text keeps enough room,
and under it otherwise. A longer button always stands under it.

**The notices in one place take at most half the window's height.** As another arrives, the oldest of those on a timer
leave to make room. The newest always shows whole, even where that takes more than half. In a window too short for it
above the bottom bar, it sits lower, over the bar or the back-to-top button. Beside the log dialog it keeps clear of
Save, which a failed save's notice asks the visitor to press again.

**Arrange, and the film pop-up on a phone, let the keyboard into the notices at the window's foot.** Tab goes from the
dialog's last control to the notices, newest first, and from the last of them to the dialog's first control; Shift+Tab
goes the same way back. The dialog stays open. While a notice has focus, the dialog treats focus as still on the
control it came from:

- Escape goes back to that control and leaves the notice showing. Pressing the notice's button, closing it or its
  leaving goes back there too, whether or not other notices show.
- If that control's film leaves the list, the next film's control takes over.
- If the dialog closes, focus goes where closing it puts focus.

**After a removal by keyboard in Arrange,** focus stays on the next film, and the button of that removal's notice is
one Tab away. From there Tab goes on to the control after the film's.

Notices at the top of the page aren't reached from a dialog, and the log dialog and a tablet's film pop-up are as they
were: the first closes once its save succeeds, and the second doesn't hold focus.

## Consequences

### Positive

- What a press did, and what it did besides, is read at a glance on the smallest phone.
- Every Undo can be reached and pressed without a mouse, with the dialog still open.
- A visitor can remove several films in a row and still take the last one back.

### Negative

- A notice names effects in a few words and leaves out those that follow from others, so it is no complete record.
- An older notice can leave before its time when several arrive, and its Undo with it.
- The two dialogs replace the library's focus trap with one that spans the dialog and the notices, and take over where
  the notice library sends focus. The app declares `@zag-js/focus-trap`, which Chakra already brings, and has to keep
  it at the version Chakra resolves.
- The keyboard reaches a notice at the top of the page only once one of these dialogs closes, if it still shows.
