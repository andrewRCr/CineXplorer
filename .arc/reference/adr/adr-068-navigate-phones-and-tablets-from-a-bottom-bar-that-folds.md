# ADR-068: Navigate phones and tablets from a bottom bar that folds

## Status

Accepted (2026-12-22)

Superseded in part by ADR-076 (the contrast checks covering the whole wordmark; they cover what takes the text color),
ADR-073 (placing routine notices above the open pill or Back to top when the window is too short for that gap) and
ADR-082 (where Back to top and routine notices stand once the footer is in view).

Superseded in part by ADR-079 (a focused year or rating field holding the bars open, a fold closing the advanced filters
and dropping an unapplied edit, and the bottom bar's links going inert under them).

## Context

On a narrow screen the drawer put each destination two taps away and hid which page was current. The wordmark was
the only way to reach Home from the bars. Putting pages at the foot of the screen brings them within reach of a
thumb, but a bar at each edge takes room from the page, especially on a phone held sideways.

Three earlier records set parts of what this one changes. ADR-044 gave narrow windows a one-row bar with a drawer,
kept Home out of the links and underlined the current one in the accent color, and had the phone browser spec check
that drawer. ADR-048 put "Log a film" in the drawer, and ADR-056 listed its links. This record replaces those parts.
The rest of each stands, the wide bar included.

## Decision

Put Home, Explore, Watchlist, Library and History in that order in a floating pill below the `lg` breakpoint. Phones
and tablets share it. Keeping the drawer or adding a side rail at tablet widths would leave a second narrow layout
to maintain. Home gets a link of its own so all five destinations are in reach together. A central Log button would
put an action among pages and push History into a menu. Grouping the personal pages or adding a search link would
require a landing page of its own. Search, Log and the account control belong in the top row.

Keep all five links while signed out and while sign-in resolves. Showing only Home and Explore would change the
bar's shape at sign-in. A Sign in link in the pill would mix an action with pages. The three personal links go
through sign-in when needed and continue to the page asked for. The pill is a navigation landmark named Main, after
the footer so keyboard order follows its place on the screen. These are links to pages. Tabs would describe views
of one page. The same landmark is on sign-in, registration and password recovery so visitors can leave those pages.

Use a centered capsule up to 440px wide, lifted off the screen's foot and clear of the bottom safe area. Its
insets give it room to read as a floating bar. Labels under the icons would make the bar taller. Each link has its
page's accessible name. Library uses a stack because the eye already marks Watched on cards. The current link has a
filled icon on an accent tint and carries `aria-current="page"`. Explore is current on all three release windows.
Links for other pages have outlined icons, and on a film or search results page none is current.

Keep the top row full width and 65px tall. A floating pill at the top would move the edge that the filter bar and
priority notices measure from. The wordmark leads, then Search films, Log for signed-in visitors and the account
control. Signed-out visitors see Sign in. The wordmark gives up its visible text first and keeps its name. The
controls can then narrow as space runs out. Log opens the shared dialog and gives focus back to its own button on
close, matching the wide bar's direct trigger. The drawer opener used to take that focus. After a resize, the
dialog can return focus to Log in the other row, to the open search field, or to Show navigation if the bars are folded.

Use the same frosted `layer-01` surface for both narrow bars, with opacity set for each palette and mode. A solid
surface loses the floating effect. One opacity high enough for every palette would make the surface nearly solid
everywhere. Using the foreground color for the current icon would let more of the page through but lose the accent.
Contrast checks cover the icons, focus rings, wordmark and Sign in over black, over white and on the solid surface.
Use solid `layer-01` when the browser cannot blur the backdrop or the visitor asks for reduced transparency. The top
bar is also solid while the page is at its top. Nothing is behind it there, and Safari paints the area above the bar one
flat color, which matches only a solid bar.

Search films still replaces the row with the focused field and Close search. Closing it returns focus to Search
films. Close search uses the row's round-ended touch controls, 48px at default text size when there is room. The
top bar goes solid during search because the field border loses contrast on the translucent surface. Suggestions
can extend to the bottom of the visible screen, over the pill.

On a phone, scrolling down folds the bottom bar to one Show navigation button and slides the top and filter bars away
with it. Keeping the bars open would cover more of the page. Hiding them outright would leave no navigation in view.
Keeping the top bar or the filter bar pinned would still take room along the top edge. The button sits 12px from the
left. Putting it at the open pill's left edge would bring it toward the middle on a wider phone. Scrolling back up or
near the top opens the bars, as do Show navigation and Back to top. Search and open filter lists and pickers hold the
bars open. So does a year or rating field while it has focus: a phone's browser scrolls the page to show the field above
its keyboard, which would close the filters around it. The account menu closes on a scroll instead, since it would be
left over a page the visitor has moved on to, and the bars wait for its button to take focus back. A finger's tap
outside that menu only closes it, at every width, so a tap meant to put the menu away doesn't also open what is under
it. A mouse click goes on to what it presses. One press restores navigation, so a keep-open setting would add a stored
preference and a privacy policy entry for a choice the button already offers in place.

The pill narrows into the button as its links fade. All three bars move together and change at once with reduced
motion.

Treat a narrow window as a phone below 48rem wide or below 30rem tall, so a phone on its side still folds. A tablet
has room for both navigation bars. Its filter bar can hide on its own. Entering or leaving phone size clears the
fold. Starting a newly phone-sized shell folded because the filter bar was hidden could move focus without a scroll.

Move focus inside a folding bar to Show navigation before making the hidden controls `inert`. A visual hide would leave
them in the tab order. Opening on hidden focus would depend on knowing what moved it, which the page cannot always tell.
Pressing Show navigation restores focus to the current link or to Home, without scrolling or following a link. A fold
discards a year or rating edit still waiting to apply before moving focus and closing advanced filters. Otherwise the
edit could apply after the fold, reopen the filters and send the list to its top.

In any narrow window, the links also become `inert` while open advanced filters extend over the pill. Covered links
could otherwise take focus unseen. Closing the filters when a link receives focus would come too late to keep a field
from applying an edit and could close an open list that is holding the shell open. Hiding links whenever advanced
filters are open would take them away even when both bars fit.

Keep room for the open bars through a fold. Changing the room with the fold would move the page. Give the footer room
inside its own surface and set scroll margins on the content and footer for the top bar, the measured filter bar where
present, and in narrow windows the open pill and Back to top while it shows. Room for Back to top gives way first
in a short window, where margins too large for it can leave a control behind the bars. A shared margin covers
targets that individual margins missed. Scroll padding on the document can scroll the page when focus enters the
sticky top bar itself.

Place routine notices above the open pill or the open position of Back to top when it shows. Priority notices stay
below the open position of the top bar. This keeps a notice from moving with a fold. Beside a pop-up that leaves
the page available, the top and bottom bars have equal priority because both are navigation. Back to top moves
down beside Show navigation. A stationary button would hang above it when the bars fold.

## Consequences

### Positive

- The five destinations are one tap away when the bar is open, and the current destination is visible at a glance.
- Six Chromium specs, named `phone-*.spec.ts`, start at 360×800 and check signed-in and signed-out fit, link names and
  current marks, sign-in and return to the personal pages, inline search, the account menu and Log's focus return,
  including after resizing. They check folding and reopening, the controls that hold the bars open, focus leaving or
  skipping hidden and covered controls, and folding with advanced filters open. They check visible grid rows, space for
  focused content and the footer, notice and Back to top placement, reduced motion and transparency, and fit and
  behavior at small widths, larger text sizes, in landscape and at tablet widths.

### Negative

- While the account menu is open, a touch visitor's first tap on a page's link closes the menu, and a second opens the
  page.
- Icon-only links rely on recognizable shapes for sighted visitors. A folded bar takes a press or a scroll to
  bring every destination back.
- Open filters can leave too little space to show a tall control in full. The page reserves the open bars' room
  even while the bars are folded.
